/* MercaFabrick · navegación (navegacion.js)
   --------------------------------------------------------------------------
   Navegador paso a paso hacia un local, con motor de rutas abierto
   (rutas.js → OSRM / OpenStreetMap, sin clave):

     · Tiempos REALES para auto, bicicleta y a pie (no estimados por
       distancia en línea recta): los calcula la red vial de OSM.
     · «Iniciar recorrido»: sigue el GPS, recalcula la ruta desde donde
       estás y muestra la maniobra siguiente con su distancia.
     · Hora de llegada proyectada y tiempo restante, ambos del motor.
     · Al llegar, avisa.

   Todo el dibujo va por MercaCanvas.ruta (canvas, no DOM).

   API:
     MercaNav.montar({ contenedor, mapa, capaRuta, origen, destino,
                       alTerminar }) -> { trazar, seguir, destruir }
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  var LIMA = "#C8FF00";
  var MARGEN_LLEGADA = 35;      // metros para dar por llegado
  var RECALCULO_MS = 20000;     // recalcular aunque no te muevas mucho
  var RECALCULO_M = 120;        // o cada tantos metros recorridos

  /* Flechas de maniobra (svg 24×24, rotadas según el modificador). */
  var FLECHAS = {
    straight: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
    left: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
    right: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    slightleft: '<path d="M19 19 8 12"/><path d="M8 12h7"/><path d="m11 8-3 4 3 3"/>',
    slightright: '<path d="M5 19 16 12"/><path d="M16 12H9"/><path d="m13 8 3 4-3 3"/>',
    sharpleft: '<path d="M18 19 9 12"/><path d="M9 12V6"/><path d="m5 10 4-4 4 4"/>',
    sharpright: '<path d="M6 19l9-7"/><path d="M15 12V6"/><path d="m11 10 4-4 4 4"/>',
    uturn: '<path d="M8 20V9a4 4 0 0 1 8 0v6"/><path d="m12 12 4 4 4-4"/>',
  };

  function flecha(mod) {
    var k = String(mod || "straight").replace(/\s+/g, "").toLowerCase();
    var p = FLECHAS[k] || FLECHAS.straight;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + p + "</svg>";
  }

  /* ── formato ─────────────────────────────────────────────────────────── */
  function reloj(seg) {
    if (!isFinite(seg) || seg < 0) seg = 0;
    var m = Math.round(seg / 60);
    if (m < 1) return "ahora";
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60);
    return h + " h " + (m % 60 ? (m % 60) + " min" : "");
  }

  function horaLlegada(seg) {
    var d = new Date(Date.now() + seg * 1000);
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function metros(m) {
    if (m >= 1000) return (m / 1000).toFixed(m >= 10000 ? 0 : 1) + " km";
    return Math.max(1, Math.round(m)) + " m";
  }

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ── geometría ───────────────────────────────────────────────────────── */
  function aRad(d) { return (d * Math.PI) / 180; }

  function metrosEntre(a, b) {
    var R = 6371000;
    var dLat = aRad(b[0] - a[0]), dLon = aRad(b[1] - a[1]);
    var la1 = aRad(a[0]), la2 = aRad(b[0]);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /* Distancia del punto a un segmento + su avance proporcional. */
  function proyectar(p, a, b) {
    var lat0 = aRad((a[0] + b[0]) / 2);
    var sx = Math.cos(lat0) * 111320, sy = 110540;
    var ax = a[1] * sx, ay = a[0] * sy;
    var bx = b[1] * sx, by = b[0] * sy;
    var px = p[1] * sx, py = p[0] * sy;
    var dx = bx - ax, dy = by - ay;
    var l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    var cx = ax + t * dx, cy = ay + t * dy;
    return { d: Math.hypot(px - cx, py - cy), t: t };
  }

  /* Avance acumulado (en metros) de un punto sobre la polilínea. */
  function avanzado(coords, p) {
    var mejor = { d: Infinity, i: 0, av: 0 };
    var acum = 0;
    for (var i = 0; i < coords.length - 1; i++) {
      var a = coords[i], b = coords[i + 1];
      var pr = proyectar(p, a, b);
      var seg = metrosEntre(a, b);
      if (pr.d < mejor.d) {
        mejor = { d: pr.d, i: i, av: acum + seg * pr.t };
      }
      acum += seg;
    }
    mejor.total = acum;
    return mejor;
  }

  /* ── módulo ──────────────────────────────────────────────────────────── */
  function montar(cfg) {
    var mapa = cfg.mapa;
    var capaRuta = cfg.capaRuta;
    var origen = cfg.origen;
    var destino = cfg.destino;
    var panel = cfg.contenedor;

    var perfil = "auto";
    var rutas = {};              // perfil -> resultado ya pedido
    var pedidas = {};
    var activo = false;          // ¿recorrido en marcha?
    var pasos = [];              // pasos del perfil activo
    var coords = [];
    var distTotal = 0, durTotal = 0;
    var avance = 0;
    var relojGps = null;
    var relojRecalculo = 0;
    var ultimoPunto = null;
    var ultimoRecalculo = 0;
    var vista = false;           // sigue la posición
    var destruido = false;
    var aviso = "";

    /* ── pedir una ruta ───────────────────────────────────────────────── */
    function pedir(perfil2) {
      if (pedidas[perfil2]) return pedidas[perfil2];
      if (!window.MercaRutas) return Promise.reject(new Error("sin motor"));
      pedidas[perfil2] = MercaRutas.ruta(origen, destino, perfil2)
        .then(function (r) { rutas[perfil2] = r; return r; })
        .catch(function (e) {
          delete pedidas[perfil2];
          throw e;
        });
      return pedidas[perfil2];
    }

    /* ── pintar el panel ──────────────────────────────────────────────── */
    function pintar() {
      if (destruido) return;
      var r = rutas[perfil];
      if (!window.MercaRutas) {
        panel.innerHTML = '<div class="mf-nav__asa"><i></i></div>' +
          '<p class="mf-nav__aviso" role="alert">El motor de rutas no está disponible.</p>' +
          '<div class="mf-nav__acc"><button class="mf-btn mf-btn--sm" type="button" data-cerrar>Cerrar</button></div>';
        panel.classList.add("mf-nav--visible");
        var bc = panel.querySelector("[data-cerrar]");
        if (bc) bc.onclick = function () { terminar(true); };
        return;
      }
      var modos = MercaRutas.perfiles.map(function (p) {
        var rr = rutas[p];
        var t = rr ? reloj(rr.dur) : "…";
        return '<button type="button" class="mf-nav__modo' + (p === perfil ? " activo" : "") +
          '" data-perfil="' + p + '" aria-pressed="' + (p === perfil) + '">' +
          '<b>' + esc(t) + "</b><small>" + esc(MercaRutas.nombre(p)) + "</small></button>";
      }).join("");

      if (!activo) {
        panel.innerHTML =
          '<div class="mf-nav__asa"><i></i></div>' +
          '<div class="mf-nav__tit"><b>Cómo llegar</b><span>' +
            (r ? metros(r.dist) : "calculando…") + "</span></div>" +
          '<div class="mf-nav__modos">' + modos + "</div>" +
          (aviso ? '<p class="mf-nav__aviso" role="alert">' + esc(aviso) + "</p>" : "") +
          '<div class="mf-nav__acc">' +
            '<button class="mf-btn mf-btn--pri" type="button" data-iniciar' +
              (r ? "" : " disabled") + '>Iniciar recorrido</button>' +
            '<button class="mf-btn mf-btn--sm" type="button" data-cerrar>Cerrar</button>' +
          "</div>";
      } else {
        var paso = pasoActual();
        var restante = Math.max(0, distTotal - avance);
        var durRest = durTotal * (distTotal ? restante / distTotal : 1);
        var llegado = restante <= MARGEN_LLEGADA;
        panel.innerHTML =
          '<div class="mf-nav__asa"><i></i></div>' +
          (llegado
            ? '<div class="mf-nav__llegada"><span>✓</span><div><b>Llegaste</b>' +
              "<small>" + esc(destino.nombre || "destino") + "</small></div></div>"
            : '<div class="mf-nav__man">' +
                '<span class="mf-nav__flecha">' + flecha(paso && paso.mod) + "</span>" +
                "<div><b>" + esc(paso ? paso.texto : "Sigue derecho") + "</b>" +
                "<small>" + (paso ? metros(paso.dist - Math.max(0, avance - paso.avance)) : "") +
                " · " + esc(MercaRutas.nombre(perfil)) + "</small></div></div>" +
              '<div class="mf-nav__eta"><b>' + reloj(durRest) +
              "</b><span>llegas " + horaLlegada(durRest) + " · " + metros(restante) +
              " restantes</span></div>") +
          '<div class="mf-nav__acc">' +
            (llegado
              ? '<button class="mf-btn mf-btn--pri" type="button" data-cerrar>Terminar</button>'
              : '<button class="mf-btn mf-btn--sm" type="button" data-fin>Terminar</button>') +
          "</div>";
      }

      panel.classList.add("mf-nav--visible");

      var bIn = panel.querySelector("[data-iniciar]");
      if (bIn) bIn.onclick = iniciar;
      var bFin = panel.querySelector("[data-fin], [data-cerrar]");
      if (bFin) bFin.onclick = function () { terminar(true); };
      panel.querySelectorAll(".mf-nav__modo").forEach(function (b) {
        b.onclick = function () {
          perfil = b.dataset.perfil;
          pintar();
          pedir(perfil).then(aplicar).catch(function (e) {
            aviso = "No pude calcular la ruta (" + (e.message || e) + ")";
            pintar();
          });
        };
      });
    }

    /* ── aplicar la ruta activa al mapa ───────────────────────────────── */
    function aplicar(r) {
      if (destruido || !r) return;
      coords = r.coords || [];
      pasos = r.pasos || [];
      distTotal = r.dist;
      durTotal = r.dur;
      avance = 0;

      /* marcas de acumulado sobre cada paso, para saber en cuál vas */
      var acum = 0;
      pasos.forEach(function (p) { p.avance = acum; acum += p.dist; });

      if (capaRuta) capaRuta.trazar(coords);
      else if (window.L) {
        grupoRutaFallback(coords);
      }

      if (coords.length > 1 && !activo) {
        try {
          var b = L.latLngBounds(coords.map(function (c) { return [c[0], c[1]]; }));
          mapa.fitBounds(b.pad(0.3), { animate: true });
        } catch (e) {}
      }
      pintar();
    }

    function grupoRutaFallback(pts) {
      if (!cfg.grupoRuta) return;
      cfg.grupoRuta.clearLayers();
      L.polyline(pts, { color: LIMA, weight: 5, opacity: 0.95, lineCap: "round" })
        .addTo(cfg.grupoRuta);
    }

    function pasoActual() {
      if (!pasos.length) return null;
      for (var i = 0; i < pasos.length; i++) {
        if (avance < pasos[i].avance + Math.max(pasos[i].dist, 1)) return pasos[i];
      }
      return pasos[pasos.length - 1];
    }

    /* ── GPS ──────────────────────────────────────────────────────────── */
    function alMover(pos) {
      if (destruido || !activo) return;
      var p = [pos.coords.latitude, pos.coords.longitude];
      ultimoPunto = p;

      if (coords.length > 1) {
        var a = avanzado(coords, p);
        avance = a.av;
        if (a.d > 400) {
          /* te saliste de la ruta: se recalcula desde donde estás */
          recalcular();
          return;
        }
      }

      if (vista) mapa.panTo(p, { animate: true, duration: 0.4 });

      var ahora = Date.now();
      var movido = ultimoRecalculo ? metrosEntre(ultimoRecalculo, p) : 1e9;
      if (movido > RECALCULO_M || ahora - relojRecalculo > RECALCULO_MS) {
        recalcular();
      } else {
        pintar();
      }
    }

    function recalcular() {
      if (!ultimoPunto) return;
      ultimoRecalculo = ultimoPunto.slice();
      relojRecalculo = Date.now();
      var perfil2 = perfil;
      if (!window.MercaRutas) return;
      MercaRutas.ruta({ lat: ultimoPunto[0], lon: ultimoPunto[1] }, destino, perfil2)
        .then(function (r) {
          if (destruido || perfil2 !== perfil) return;
          rutas[perfil2] = r;
          pedidas[perfil2] = Promise.resolve(r);
          aplicar(r);
        })
        .catch(function () { pintar(); });
    }

    function seguirPosicion() {
      if (!navigator.geolocation) { aviso = "Este dispositivo no tiene GPS"; pintar(); return; }
      if (relojGps != null) return;
      relojGps = navigator.geolocation.watchPosition(alMover, function () {
        aviso = "No pude leer tu ubicación";
        pintar();
      }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 });
    }

    function pararPosicion() {
      if (relojGps != null && navigator.geolocation) {
        try { navigator.geolocation.clearWatch(relojGps); } catch (e) {}
      }
      relojGps = null;
    }

    /* ── acciones ─────────────────────────────────────────────────────── */
    function iniciar() {
      activo = true;
      vista = true;
      aviso = "";
      if (typeof cfg.alIniciar === "function") cfg.alIniciar();
      pedir(perfil).then(aplicar).catch(function (e) {
        aviso = "No pude iniciar (" + (e.message || e) + ")";
        activo = false;
        pintar();
      });
      seguirPosicion();
      pintar();
    }

    function terminar(cerrar) {
      activo = false;
      vista = false;
      pararPosicion();
      if (capaRuta) capaRuta.limpiar();
      if (cfg.grupoRuta) cfg.grupoRuta.clearLayers();
      panel.classList.remove("mf-nav--visible");
      panel.innerHTML = "";
      if (cerrar && typeof cfg.alTerminar === "function") cfg.alTerminar();
    }

    /* ── arranque ─────────────────────────────────────────────────────── */
    pintar();
    ["auto", "bici", "pie"].forEach(function (p) {
      pedir(p).then(function (r) { if (p === perfil) aplicar(r); else pintar(); })
        .catch(function () { pintar(); });
    });

    return {
      perfil: function () { return perfil; },
      activo: function () { return activo; },
      iniciar: iniciar,
      terminar: terminar,
      refrescarOrigen: function (o) {
        origen = o;
        pedidas = {}; rutas = {};
        pintar();
        ["auto", "bici", "pie"].forEach(function (p) {
          pedir(p).then(function (r) { if (p === perfil) aplicar(r); else pintar(); })
            .catch(function () {});
        });
      },
      destruir: function () {
        destruido = true;
        pararPosicion();
        panel.classList.remove("mf-nav--visible");
        panel.innerHTML = "";
      },
    };
  }

  window.MercaNav = { montar: montar, reloj: reloj, metros: metros };
})();
