/* MercaFabrick · mapa interactivo (mapa.js)
   --------------------------------------------------------------------------
   Mapa oscuro (Esri Dark Gray, sin clave) + Leaflet, con:
     · capas (locales, mi ubicación, ruta)
     · acercar / alejar / centrar
     · GPS en vivo (watchPosition) y coordenadas al día
     · tiempo de recorrido estimado a pie y en auto
     · selección de local con ficha y botón «Ver productos»
     · modo 3D (perspectiva) para mirar el mapa inclinado

   API:
     MercaMapa.montar(contenedor, {
       locales, ubicacion, alElegir, alVerCatalogo
     }) -> { destruir, centrar, setUbicacion, setLocales, modo3D }

   Por qué Leaflet: maneja teselas, capas, marcadores y zoom con un peso bajo
   (147 KB) y sin claves. Las teselas son oscuras (Esri Dark Gray).
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  /* Esri Dark Gray: mapa oscuro real y sin clave. (CARTO exige API key desde
     2025 y devuelve una tesela con la marca «API KEY REQUIRED».) La capa
     `Reference` son las etiquetas transparentes, encima de la base. */
  var TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
  var TILE_ETIQ = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
  var TILE_SAT = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
  var CREDITO = '© <a href="https://www.esri.com/" target="_blank">Esri</a>, HERE, Garmin, OpenStreetMap contributors';

  /* ── caché de teselas en el dispositivo ────────────────────────────────
     Cada tesela descargada queda guardada en IndexedDB. La próxima vez que
     se abre el mapa se sirve desde ahí: el mapa arranca pintado, sin red y
     sin esperar. Tope acotado (LRU por fecha) para no llenar la memoria. */
  var Caché = (function () {
    var NOMBRE = "mf-mapa";
    var TABLA = "teselas";
    var TOPE = 2000;            // ~2000 teselas ≈ 8-12 MB
    var mem = new Map();        // acceso instantáneo + respaldo sin IndexedDB
    var db = null;              // se abre una sola vez
    var pendiente = null;
    var guardadas = 0;
    var cola = [];              // puts esperando lote
    var enCola = new Set();     // claves ya en cola (evita repetir)
    var volcando = false;

    function crear(ev) {
      var b = ev.target.result;
      if (!b.objectStoreNames.contains(TABLA)) {
        var st = b.createObjectStore(TABLA, { keyPath: "k" });
        st.createIndex("ts", "ts");
      }
      return b;
    }

    function abrir() {
      if (db) return Promise.resolve(db);
      if (pendiente) return pendiente;
      pendiente = new Promise(function (ok, mal) {
        try {
          if (typeof indexedDB === "undefined") return mal(new Error("sin indexedDB"));
          var req = indexedDB.open(NOMBRE, 1);
          req.onupgradeneeded = crear;
          req.onsuccess = function (ev) {
            var b = ev.target.result;
            /* Si la base existe pero sin la tabla (se creó desde otro
               lado), se reabre una versión arriba para repararla: si no,
               el caché quedará mudo para siempre. */
            if (b.objectStoreNames.contains(TABLA)) { db = b; ok(db); return; }
            b.close();
            var v = (b.version || 1) + 1;
            var r2 = indexedDB.open(NOMBRE, v);
            r2.onupgradeneeded = crear;
            r2.onsuccess = function (e2) { db = e2.target.result; ok(db); };
            r2.onerror = function () { mal(r2.error || new Error("db2")); };
          };
          req.onerror = function () { mal(req.error || new Error("db")); };
        } catch (e) { mal(e); }
      });
      return pendiente;
    }

    function leer(k) {
      if (mem.has(k)) return Promise.resolve(mem.get(k));
      return abrir().then(function (b) {
        return new Promise(function (ok) {
          try {
            var r = b.transaction(TABLA, "readonly").objectStore(TABLA).get(k);
            r.onsuccess = function () {
              var f = r.result;
              if (f && f.blob) { mem.set(k, f.blob); ok(f.blob); } else ok(null);
            };
            r.onerror = function () { ok(null); };
          } catch (e) { ok(null); }
        });
      }).catch(function () { return null; });
    }

    function podar() {
      abrir().then(function (b) {
        try {
          var t = b.transaction(TABLA, "readwrite");
          var idx = t.objectStore(TABLA).index("ts");
          var c = idx.count();
          c.onsuccess = function () {
            var exceso = (c.result || 0) - TOPE;
            if (exceso <= 0) return;
            var cur = idx.openCursor();
            cur.onsuccess = function (ev) {
              var p = ev.target.result;
              if (!p || exceso <= 0) return;
              p.delete(); exceso--;
              p.continue();
            };
          };
        } catch (e) {}
      }).catch(function () {});
    }

    /* Los puts viajan en lote: una sola transacción por tanda en vez de una
       por tesela. Medido, 84 transacciones sueltas tardan ~6 s en vaciarse
       (se serializan); en tanda de 64 se resuelven en una pasada y no dejan
       transacciones encoladas que frenen las lecturas siguientes. */
    function volcar() {
      if (volcando || !cola.length) return;
      volcando = true;
      var lote = cola.splice(0, 64);
      var datos = lote.map(function (f) { return { k: f.k, blob: f.blob, ts: f.ts }; });
      abrir().then(function (b) {
        try {
          var tx = b.transaction(TABLA, "readwrite");
          var st = tx.objectStore(TABLA);
          datos.forEach(function (d) { st.put(d); });
          var fin = function () {
            volcando = false;
            lote.forEach(function (f) { enCola.delete(f.k); });
            if (cola.length) volcar();
          };
          tx.oncomplete = fin;
          tx.onerror = fin;
          tx.onabort = fin;
        } catch (e) {
          volcando = false;
          lote.forEach(function (f) { enCola.delete(f.k); });
        }
      }).catch(function () {
        volcando = false;
        lote.forEach(function (f) { enCola.delete(f.k); });
      });
    }

    function guardar(k, blob) {
      if (!blob || !blob.size) return;
      mem.set(k, blob);
      if (mem.size > TOPE) {                    // LRU aproximado por inserción
        var vieja = mem.keys().next().value;
        mem.delete(vieja);
      }
      if (enCola.has(k)) return;                // ya está esperando su lote
      enCola.add(k);
      cola.push({ k: k, blob: blob, ts: Date.now() });
      guardadas++;
      if (guardadas % 80 === 0) podar();
      if (cola.length >= 32) volcar();
      else setTimeout(volcar, 400);
    }

    function contar() {
      return abrir().then(function (b) {
        return new Promise(function (ok) {
          try {
            var r = b.transaction(TABLA, "readonly").objectStore(TABLA).count();
            r.onsuccess = function () { ok(r.result || 0); };
            r.onerror = function () { ok(mem.size); };
          } catch (e) { ok(mem.size); }
        });
      }).catch(function () { return mem.size; });
    }

    return { leer: leer, guardar: guardar, contar: contar };
  })();

  /* Semáforo de descargas: a lo sumo 6 teselas en vuelo. Sin esto, abrir el
     mapa dispara ~90 peticiones de golpe y el navegador las encola todas
     detrás de la primera, con lo que ninguna termina a tiempo. */
  var MAX_EN_VUELO = 6;
  var enVuelo = 0;
  var colaBajar = [];

  function bajar(url) {
    if (enVuelo >= MAX_EN_VUELO) {
      return new Promise(function (ok, mal) {
        colaBajar.push({ url: url, ok: ok, mal: mal });
      });
    }
    enVuelo++;
    return fetch(url, { mode: "cors", credentials: "omit" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(
      function (b) { soltar(); return b; },
      function (e) { soltar(); throw e; }
    );
  }

  function soltar() {
    enVuelo = Math.max(0, enVuelo - 1);
    var p = colaBajar.shift();
    if (p) bajar(p.url).then(p.ok, p.mal);
  }

  /* Capa Leaflet que pasa por la caché: si la tesela ya está en el
     dispositivo la pega al instante (URL de blob) y si no, la baja, la
     guarda y la pega. Sólo cambia createTile; todo lo demás es Leaflet. */
  function capaConCache(url, opciones, nombre) {
    var capa = L.tileLayer(url, opciones);
    capa.createTile = function (coords, done) {
      var capa2 = this;
      var tile = document.createElement("img");
      L.DomEvent.on(tile, "load", L.Util.bind(this._tileOnLoad, this, done, tile));
      L.DomEvent.on(tile, "error", L.Util.bind(this._tileOnError, this, done, tile));
      if (this.options.crossOrigin) {
        tile.crossOrigin = this.options.crossOrigin === true ? "" : this.options.crossOrigin;
      }
      if (typeof this.options.referrerPolicy === "string") tile.referrerPolicy = this.options.referrerPolicy;
      tile.alt = "";
      tile.decoding = "async";

      var k = nombre + "|" + coords.z + "|" + coords.x + "|" + coords.y;
      var clave = this._tileCoordsToKey ? this._tileCoordsToKey(coords) : null;
      var vivo = true;

      /* Leaflet puede abortar la tesela (zoom/paneo rápido) mientras la
         caché responde: en ese caso no hay que tocarla. */
      function sigue() {
        if (!vivo) return false;
        if (clave && capa2._tiles) {
          var reg = capa2._tiles[clave];
          if (!reg || reg.el !== tile) return false;
        }
        return true;
      }
      function pegar(blob) {
        var u = URL.createObjectURL(blob);
        tile.src = u;
        setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 6000);
      }
      function desdeRed() {
        return bajar(capa2.getTileUrl(coords)).then(function (b) {
          if (!sigue()) return;
          Caché.guardar(k, b);
          pegar(b);
        }).catch(function () {
          if (!sigue()) return;
          try { tile.src = capa2.getTileUrl(coords); } catch (e) {}
        });
      }

      Caché.leer(k).then(function (b) {
        if (!sigue()) return;
        if (b) { pegar(b); return; }
        return desdeRed();
      }).catch(function () {
        if (!sigue()) return;
        try { tile.src = capa2.getTileUrl(coords); } catch (e) {}
      });

      tile.addEventListener("load", function () { vivo = false; });
      return tile;
    };
    return capa;
  }

  function montar(contenedor, opts) {
    if (!contenedor || typeof L === "undefined") return null;
    opts = opts || {};

    var locales = Array.isArray(opts.locales) ? opts.locales : [];
    var ubicacion = opts.ubicacion || null;

    /* ── construcciones auxiliares ─────────────────────────────────── */
    function haversine(a, b) {
      var R = 6371;
      var dLat = ((b.lat - a.lat) * Math.PI) / 180;
      var dLon = ((b.lon - a.lon) * Math.PI) / 180;
      var la1 = (a.lat * Math.PI) / 180;
      var la2 = (b.lat * Math.PI) / 180;
      var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.sqrt(h));
    }

    function minutos(km) {
      var aPie = Math.round((km / 4.8) * 60);
      var auto = Math.round((km / 28) * 60) + 2;
      return { pie: Math.max(1, aPie), auto: Math.max(2, auto) };
    }

    function conCoordenadas(l) {
      return l && l.lat != null && l.lon != null && isFinite(Number(l.lat)) && isFinite(Number(l.lon));
    }

    /* ── mapa ──────────────────────────────────────────────────────── */
    /* La última vista (centro y zoom) se guarda: al volver a abrir el mapa
       arranca exactamente donde se quedó, en vez de saltar al GPS. */
    var VISTA = "mf.mapa.vista";
    var guardada = null;
    try { guardada = JSON.parse(localStorage.getItem(VISTA) || "null"); } catch (e) {}
    var hayVista = guardada && isFinite(Number(guardada.lat)) && isFinite(Number(guardada.lon)) &&
      isFinite(Number(guardada.z));

    var zoomInicial = 15;
    var centro = hayVista
      ? [Number(guardada.lat), Number(guardada.lon)]
      : (ubicacion && conCoordenadas(ubicacion)
          ? [Number(ubicacion.lat), Number(ubicacion.lon)]
          : (function () {
              var c = locales.filter(conCoordenadas)[0];
              return c ? [Number(c.lat), Number(c.lon)] : [-33.45, -70.66];
            })());
    if (hayVista) zoomInicial = Math.min(19, Math.max(3, Number(guardada.z)));

    /* Lienzo interno: es lo que se inclina en modo 3D, así los controles y
       la ficha no se deforman. */
    var lienzo = document.createElement("div");
    lienzo.className = "mf-mapa__lienzo";
    contenedor.appendChild(lienzo);

    var map = L.map(lienzo, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      minZoom: 3,
      maxZoom: 19,
    }).setView(centro, zoomInicial);

    var capaBase = capaConCache(TILE_URL, {
      maxZoom: 19,
      detectRetina: true,
      opacity: 0.95,
      crossOrigin: true,
      fadeDuration: 260,
    }, "base").addTo(map);
    var capaEtiq = capaConCache(TILE_ETIQ, {
      maxZoom: 19,
      detectRetina: true,
      opacity: 0.85,
      crossOrigin: true,
      fadeDuration: 260,
    }, "etiq").addTo(map);
    var capaSat = null;

    /* Crédito propio (atención: las teselas son de OSM/CARTO). */
    var credito = L.control.attribution({ position: "bottomright", prefix: false }).addTo(map);
    credito.addAttribution(CREDITO);

    /* Los locales no son marcadores DOM: se dibujan en un canvas propio
       (mapa-canvas.js), con logo o iniciales, anillo vivo si están abiertos
       y etiqueta con el nombre. Un <img> por local deja el mapa a tirones. */
    var capaPines = (window.MercaCanvas ? MercaCanvas.pines : null) &&
      MercaCanvas.pines(map, {
        locales: function () { return locales; },
        alElegir: function (l) { elegir(l); },
        alAbrir: function (l) {
          if (typeof opts.alVerCatalogo === "function") opts.alVerCatalogo(l);
        },
      });

    /* Ruta dibujada en canvas: doble trazo y flujo animado. */
    var capaRuta = (window.MercaCanvas ? MercaCanvas.ruta : null) && MercaCanvas.ruta(map);

    var grupoPines = L.layerGroup();             // respaldo si no hay canvas
    var grupoRuta = L.layerGroup().addTo(map);
    var marcadorUsuario = null;
    var circuloUsuario = null;
    var seleccion = null;
    var modo3D = false;

    function pintarLocales() {
      if (capaPines) { capaPines.refrescar(locales); return; }
      grupoPines.clearLayers();
      locales.forEach(function (l) {
        if (!conCoordenadas(l)) return;
        L.circleMarker([Number(l.lat), Number(l.lon)], {
          radius: 9, color: "#fff", weight: 2,
          fillColor: l.abierto === false ? "#5A6068" : "#C8FF00", fillOpacity: 1,
        }).addTo(grupoPines);
      });
      if (!map.hasLayer(grupoPines)) grupoPines.addTo(map);
    }

    function pintarUsuario() {
      if (marcadorUsuario) { map.removeLayer(marcadorUsuario); marcadorUsuario = null; }
      if (circuloUsuario) { map.removeLayer(circuloUsuario); circuloUsuario = null; }
      if (!ubicacion || !conCoordenadas(ubicacion)) return;
      var p = [Number(ubicacion.lat), Number(ubicacion.lon)];
      circuloUsuario = L.circle(p, {
        radius: 26, color: "#0A84FF", weight: 1, fillColor: "#0A84FF", fillOpacity: 0.18,
      }).addTo(map);
      marcadorUsuario = L.circleMarker(p, {
        radius: 7, color: "#fff", weight: 2.5, fillColor: "#0A84FF", fillOpacity: 1,
      }).addTo(map);
    }

    /* ── ficha del local ───────────────────────────────────────────── */
    var ficha = document.createElement("div");
    ficha.className = "mf-mapa__ficha mf-oculto";
    contenedor.appendChild(ficha);

    /* Panel de navegación (tiempos reales + recorrido paso a paso). */
    var nav = document.createElement("div");
    nav.className = "mf-nav";
    contenedor.appendChild(nav);
    var navActivo = null;

    function pintarFicha(l) {
      if (!l) { ficha.classList.add("mf-oculto"); return; }
      var km = (ubicacion && conCoordenadas(ubicacion)) ? haversine(ubicacion, l) : null;
      var t = km != null ? minutos(km) : null;
      var datos = [
        l.rubro || "Local",
        l.direccion || l.comuna || "",
        l.abierto === false ? "Cerrado" : "Abierto",
      ].filter(Boolean).join(" · ");

      var logo = l.logo
        ? '<img class="mf-ficha__logo" src="' + l.logo + '" alt="">'
        : '<span class="mf-ficha__logo mf-ficha__logo--vacia">' + iniciales(l.nombre) + "</span>";

      ficha.classList.remove("mf-oculto");
      ficha.innerHTML =
        '<button class="mf-ficha__x" type="button" data-cerrar aria-label="Cerrar">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
        'stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
        '<div class="mf-ficha__top">' + logo +
        '<div class="mf-ficha__txt"><b>' + (l.nombre || "Local") + "</b>" +
        "<small>" + datos + "</small></div></div>" +
        (t ? '<div class="mf-mapa__tiempos">' +
          "<span>" + (km).toFixed(1) + " km</span>" +
          "<span>~" + t.pie + " min a pie</span>" +
          "<span>~" + t.auto + " min auto</span></div>" : "") +
        '<div class="mf-mapa__acciones">' +
        '<button class="mf-btn mf-btn--pri mf-btn--sm" type="button" data-ver>Ver productos</button>' +
        '<button class="mf-btn mf-btn--sm" type="button" data-ruta>Cómo llegar</button>' +
        "</div>";

      ficha.querySelector("[data-ver]").onclick = function () {
        if (typeof opts.alVerCatalogo === "function") opts.alVerCatalogo(l);
      };
      ficha.querySelector("[data-ruta]").onclick = function () { trazarRuta(l); };
      ficha.querySelector("[data-cerrar]").onclick = function () {
        if (capaPines) capaPines.elegir(null);
        elegir(null);
      };
    }

    /* Iniciales para el logo cuando el local no tiene imagen. */
    function iniciales(nombre) {
      var p = String(nombre || "?").trim().split(/\s+/);
      return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
    }

    /* Abre el navegador real: pide la ruta a OSRM/OpenStreetMap (sin clave)
       y ofrece auto, bicicleta y a pie con el tiempo que calcula la red
       vial, más el recorrido paso a paso. */
    function trazarRuta(l) {
      if (!ubicacion || !conCoordenadas(ubicacion)) {
        if (typeof opts.alSinUbicacion === "function") opts.alSinUbicacion();
        return;
      }
      if (!conCoordenadas(l)) return;
      ficha.classList.add("mf-oculto");
      /* Las tarjetas flotantes viven fuera del mapa y quedarían encima del
         panel de ruta: se pliegan mientras dure la navegación. */
      if (typeof opts.alNavegar === "function") opts.alNavegar(true);
      if (navActivo) { navActivo.destruir(); navActivo = null; }
      if (!window.MercaNav) return;

      navActivo = MercaNav.montar({
        contenedor: nav,
        mapa: map,
        capaRuta: capaRuta,
        grupoRuta: grupoRuta,
        origen: { lat: Number(ubicacion.lat), lon: Number(ubicacion.lon) },
        destino: { lat: Number(l.lat), lon: Number(l.lon), nombre: l.nombre },
        alIniciar: function () {
          ficha.classList.add("mf-oculto");
          if (typeof opts.alNavegar === "function") opts.alNavegar(true);
        },
        alTerminar: function () {
          if (navActivo) { navActivo.destruir(); navActivo = null; }
          if (typeof opts.alNavegar === "function") opts.alNavegar(false);
          /* Vuelve la tarjeta del local si había uno elegido; si no, la lista. */
          pintarFicha(seleccion);
          if (typeof opts.alElegir === "function") opts.alElegir(seleccion || null);
        },
      });
    }

    function cerrarNavegacion() {
      if (navActivo) { navActivo.destruir(); navActivo = null; }
      if (capaRuta) capaRuta.limpiar();
      grupoRuta.clearLayers();
      nav.classList.remove("mf-nav--visible");
      nav.innerHTML = "";
      if (seleccion) pintarFicha(seleccion);
    }

    function elegir(l) {
      seleccion = l;
      pintarFicha(l);
      if (l && window.dispatchEvent && window.CustomEvent) {
        try {
          window.dispatchEvent(new CustomEvent("mf:local", { detail: { id: l.id } }));
        } catch (e) {}
      }
      if (typeof opts.alElegir === "function") opts.alElegir(l);
    }

    /* ── controles ─────────────────────────────────────────────────── */
    var controles = document.createElement("div");
    controles.className = "mf-mapa__controles";
    controles.innerHTML =
      '<button class="mf-mapa__btn" type="button" data-mas aria-label="Acercar">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>' +
      '<button class="mf-mapa__btn" type="button" data-menos aria-label="Alejar">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg></button>' +
      '<button class="mf-mapa__btn" type="button" data-centrar aria-label="Mi ubicación">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
      '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button>' +
      '<button class="mf-mapa__btn mf-mapa__btn--3d" type="button" data-3d aria-label="Vista 3D" aria-pressed="false">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg></button>';
    contenedor.appendChild(controles);

    /* Capas: el panel vive detrás de un botón. siempre visible, tapaba el
       mapa de entrada; ahora sólo se abre cuando se pide. */
    var btnCapas = document.createElement("button");
    btnCapas.type = "button";
    btnCapas.className = "mf-mapa__btn mf-mapa__btn--capas";
    btnCapas.setAttribute("aria-label", "Capas del mapa");
    btnCapas.setAttribute("aria-expanded", "false");
    btnCapas.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3 3 7.5 12 12l9-4.5L12 3z"/><path d="M3 12.5 12 17l9-4.5"/><path d="M3 17.5 12 22l9-4.5"/></svg>';
    contenedor.appendChild(btnCapas);

    var capasBox = document.createElement("div");
    capasBox.className = "mf-mapa__capas mf-mapa__capas--off";
    capasBox.innerHTML =
      '<label><input type="checkbox" data-capa="locales" checked> Locales</label>' +
      '<label><input type="checkbox" data-capa="usuario" checked> Mi ubicación</label>' +
      '<label><input type="checkbox" data-capa="ruta" checked> Ruta</label>' +
      '<label><input type="checkbox" data-capa="satelite"> Satélite</label>';
    contenedor.appendChild(capasBox);

    btnCapas.onclick = function () {
      var off = capasBox.classList.toggle("mf-mapa__capas--off");
      btnCapas.setAttribute("aria-expanded", off ? "false" : "true");
      btnCapas.classList.toggle("mf-mapa__btn--on", !off);
    };

    /* Coordenadas + cuánto del mapa ya vive en el dispositivo */
    var coords = document.createElement("div");
    coords.className = "mf-mapa__coords";
    coords.innerHTML =
      '<span class="mf-mapa__coord"></span>' +
      '<span class="mf-mapa__cache" hidden></span>';
    contenedor.appendChild(coords);
    var cajaCoord = coords.querySelector(".mf-mapa__coord");
    var cajaCache = coords.querySelector(".mf-mapa__cache");

    function pintarCoords() {
      var c = map.getCenter();
      cajaCoord.textContent = c.lat.toFixed(5) + ", " + c.lng.toFixed(5) + " · z" + map.getZoom();
    }

    function pintarCache(n) {
      if (!n) { cajaCache.hidden = true; return; }
      cajaCache.hidden = false;
      cajaCache.textContent = n + " en caché";
    }
    map.on("move zoom", pintarCoords);

    /* Al tocar el mapa con el panel abierto, se cierra: no debe estorbar. */
    map.on("dragstart click", function () {
      if (!capasBox.classList.contains("mf-mapa__capas--off")) {
        capasBox.classList.add("mf-mapa__capas--off");
        btnCapas.setAttribute("aria-expanded", "false");
        btnCapas.classList.remove("mf-mapa__btn--on");
      }
    });

    controles.querySelector("[data-mas]").onclick = function () { map.zoomIn(); };
    controles.querySelector("[data-menos]").onclick = function () { map.zoomOut(); };
    controles.querySelector("[data-centrar]").onclick = function () {
      if (ubicacion && conCoordenadas(ubicacion)) map.setView([Number(ubicacion.lat), Number(ubicacion.lon)], 16, { animate: true });
      else if (typeof opts.alCentrar === "function") opts.alCentrar();
    };
    controles.querySelector("[data-3d]").onclick = function () {
      modo3D = !modo3D;
      contenedor.classList.toggle("mf-mapa--3d", modo3D);
      this.setAttribute("aria-pressed", modo3D ? "true" : "false");
      setTimeout(function () { map.invalidateSize(); }, 320);
    };

    capasBox.addEventListener("change", function (ev) {
      var k = ev.target && ev.target.dataset ? ev.target.dataset.capa : "";
      if (!ev.target.checked) {
        if (k === "locales") {
          if (capaPines) capaPines.ocultar(); else map.removeLayer(grupoPines);
        }
        if (k === "ruta") {
          if (capaRuta) capaRuta.ocultar(); else map.removeLayer(grupoRuta);
        }
        if (k === "usuario") {
          if (marcadorUsuario) map.removeLayer(marcadorUsuario);
          if (circuloUsuario) map.removeLayer(circuloUsuario);
        }
      } else {
        if (k === "satelite") {
          if (capaSat) map.removeLayer(capaSat);
          if (capaBase) capaBase.setOpacity(0.95);
          if (capaEtiq) capaEtiq.setOpacity(0.85);
          contenedor.classList.remove("mf-mapa--satelite");
        }
        if (k === "locales") {
          if (capaPines) capaPines.mostrar(); else grupoPines.addTo(map);
        }
        if (k === "ruta") {
          if (capaRuta) capaRuta.mostrar(); else grupoRuta.addTo(map);
        }
        if (k === "usuario") pintarUsuario();
        if (k === "satelite") {
          if (!capaSat) {
            capaSat = capaConCache(TILE_SAT, { maxZoom: 19, detectRetina: true, crossOrigin: true, fadeDuration: 260 }, "sat");
          }
          capaSat.addTo(map);
          if (capaBase) capaBase.setOpacity(0);
          if (capaEtiq) capaEtiq.setOpacity(0.25);
          contenedor.classList.add("mf-mapa--satelite");
        }
      }
    });

    /* ── GPS en vivo ───────────────────────────────────────────────── */
    var relojGps = null;
    function iniciarGps() {
      if (!navigator.geolocation) return;
      try {
        relojGps = navigator.geolocation.watchPosition(function (pos) {
          ubicacion = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          pintarUsuario();
          if (seleccion) pintarFicha(seleccion);
        }, function () {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
      } catch (e) { relojGps = null; }
    }

    /* ── vista persistente + precarga del anillo vecino ───────────────── */
    var relojVista = null;
    map.on("moveend", function () {
      clearTimeout(relojVista);
      relojVista = setTimeout(function () {
        var c = map.getCenter();
        try {
          localStorage.setItem(VISTA, JSON.stringify({
            lat: c.lat, lon: c.lng, z: map.getZoom(),
          }));
        } catch (e) {}
        precalentar();
      }, 900);
    });

    /* Cuando el mapa queda quieto, baja las teselas del anillo que rodea lo
       visible y las guarda. Al panear después salen del dispositivo y el
       desplazamiento es continuo, sin parpadeos. */
    var relojPre = 0;
    function precalentar() {
      if (document.hidden) return;
      if (navigator.connection && navigator.connection.saveData) return;
      var z = map.getZoom();
      var n = Math.pow(2, z);
      var borde = 256;
      var nw, se;
      try {
        nw = map.project(map.getBounds().getNorthWest(), z).divideBy(borde).floor();
        se = map.project(map.getBounds().getSouthEast(), z).divideBy(borde).floor();
      } catch (e) { return; }
      if (!isFinite(nw.x) || !isFinite(se.x)) return;

      var celdas = [];
      for (var x = nw.x - 1; x <= se.x + 1; x++) {
        for (var y = nw.y - 1; y <= se.y + 1; y++) {
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          celdas.push({ x: x, y: y });
        }
      }
      if (!celdas.length) return;
      if (celdas.length > 36) return;   // zoom muy abierto: no precargar tanto

      var capas = [capaBase, capaEtiq];
      capas.forEach(function (capa) {
        if (!capa || !capa.getTileUrl) return;
        var prefijo = capa === capaBase ? "base" : "etiq";
        celdas.forEach(function (celda) {
          var k = prefijo + "|" + z + "|" + celda.x + "|" + celda.y;
          Caché.leer(k).then(function (ya) {
            if (ya || document.hidden) return;
            var url;
            try { url = capa.getTileUrl({ x: celda.x, y: celda.y, z: z }); } catch (e) { return; }
            if (!url) return;
            return bajar(url).then(function (blob) { Caché.guardar(k, blob); });
          }).catch(function () {});
        });
      });
      Caché.contar().then(pintarCache).catch(function () {});
    }

    /* ── arranque ──────────────────────────────────────────────────── */
    pintarLocales();
    pintarUsuario();
    pintarCoords();
    iniciarGps();
    Caché.contar().then(pintarCache).catch(function () {});
    setTimeout(precalentar, 1200);

    var ro = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(function () {
        /* Al salir de la pantalla el nodo queda suelto: no invalidar con
           tamaño cero, o Leaflet cree que el mapa se achicó. */
        if (!contenedor.isConnected) return;
        map.invalidateSize();
      });
      ro.observe(contenedor);
    }

    var oculto = false;

    return {
      contenedor: contenedor,
      /* Pausa (GPS + observer) sin destruir: el mapa vuelve tal cual,
         con las teselas ya pintadas. */
      ocultar: function () {
        if (oculto) return;
        oculto = true;
        try { if (relojGps != null && navigator.geolocation) navigator.geolocation.clearWatch(relojGps); } catch (e) {}
        relojGps = null;
        if (ro) { try { ro.disconnect(); } catch (e) {} }
        clearTimeout(relojPre);
        /* La navegación sigue en vivo sólo si se está guiando: si sólo se
           cambió de pantalla, se suelta el GPS para no gastar batería. */
        if (navActivo && !navActivo.activo()) { navActivo.destruir(); navActivo = null; }
        if (capaPines) capaPines.ocultar();
        if (capaRuta) capaRuta.ocultar();
      },
      mostrar: function () {
        if (!oculto) return;
        oculto = false;
        if (ro && contenedor.isConnected) { try { ro.observe(contenedor); } catch (e) {} }
        if (capaPines) capaPines.mostrar();
        if (capaRuta) capaRuta.mostrar();
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (oculto || !contenedor.isConnected) return;
            map.invalidateSize();
            Caché.contar().then(pintarCache).catch(function () {});
          });
        });
        iniciarGps();
      },
      destruir: function () {
        oculto = true;
        try { if (relojGps != null && navigator.geolocation) navigator.geolocation.clearWatch(relojGps); } catch (e) {}
        if (ro) { try { ro.disconnect(); } catch (e) {} }
        clearTimeout(relojPre);
        if (navActivo) { try { navActivo.destruir(); } catch (e) {} navActivo = null; }
        if (capaPines) { try { capaPines.ocultar(); } catch (e) {} }
        if (capaRuta) { try { capaRuta.ocultar(); } catch (e) {} }
        try { map.remove(); } catch (e) {}
        ficha.remove(); nav.remove(); controles.remove(); capasBox.remove();
        btnCapas.remove(); coords.remove();
      },
      centrar: function (lat, lon, z) {
        if (lat != null && lon != null) map.setView([Number(lat), Number(lon)], z || 15, { animate: true });
      },
      setUbicacion: function (u) {
        ubicacion = u;
        pintarUsuario();
        if (u && conCoordenadas(u)) map.setView([Number(u.lat), Number(u.lon)], 16, { animate: true });
      },
      setLocales: function (l) { locales = l || []; pintarLocales(); },
      /* Selecciona un local por id y abre su ficha (también sirve para
         llegar desde la lista de Inicio: el mapa se centra y lo resalta). */
      seleccionar: function (id) {
        var l = null;
        for (var i = 0; i < locales.length; i++) {
          if (String(locales[i].id) === String(id)) { l = locales[i]; break; }
        }
        if (!id) { if (capaPines) capaPines.elegir(null); elegir(null); return true; }
        if (!l || !conCoordenadas(l)) return false;
        if (capaPines) capaPines.elegir(l);
        elegir(l);
        map.setView([Number(l.lat), Number(l.lon)], Math.max(map.getZoom(), 16), { animate: true });
        return true;
      },
      modo3D: function (on) {
        modo3D = on !== false;
        contenedor.classList.toggle("mf-mapa--3d", modo3D);
        setTimeout(function () { map.invalidateSize(); }, 320);
      },
      mapa: map,
    };
  }

  window.MercaMapa = { montar: montar };
})();