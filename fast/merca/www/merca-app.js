/* MercaFabrick · lógica de la app (merca-app.js)
   --------------------------------------------------------------------------
   Datos reales: `/api/mercado` (locales, catálogo y pedidos) y `/api/auth`
   (cuenta, en auth.js). La sesión es la MISMA del panel web (`fcore.nube`).

   Pantallas: Inicio · Mapa · Catálogo (lista o 3D) · Carrito · Compra ·
   Confirmación · Cuenta.

   Reglas que no se rompen:
   · Los precios y el stock los manda la nube; acá no se inventan.
   · El pedido se crea en la nube ANTES de avisar por WhatsApp.
   · Si la red falla, se dice y se ofrece avisar igual (sin registrar).
   · El carrito es de una sola tienda.
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  var API = "https://fabri-api.vercel.app/api/mercado";
  var WHATS = "https://wa.me/";

  var S = {
    tab: "inicio",
    vista: "app",        // "app" | "compra" | "exito"
    locales: [],
    tienda: null,
    productos: [],
    cargando: false,
    error: "",
    q: "",
    cat: "",
    idem: "",
    ultimo: null,
    enviando: false,
    vistaCatalogo: "lista",
    vista3d: false,
    chatLocal: null,
    ubicacion: null,
    /* Tienda emparejada por el enlace (25): token acotado + secreto del chat.
       Vive en localStorage y sobrevive reinicios; no es la clave del dueño. */
    enlace: null,
  };

  var UI = window.MercaUI || {};
  var mapaActivo = null;

  function esc(t) { return UI.esc ? UI.esc(String(t == null ? "" : t)) : String(t == null ? "" : t); }

  /* Iniciales para el logo de una tarjeta sin imagen. */
  function iniciales(nombre) {
    var p = String(nombre || "?").trim().split(/\s+/);
    return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
  }
  function clp(n) { return UI.clp ? UI.clp(n) : "$" + Number(n || 0); }

  /* ── sesión y dispositivo ─────────────────────────────────────────── */
  function sesion() {
    try {
      var d = JSON.parse(localStorage.getItem("fcore.nube") || "null");
      return d && d.token && (!d.exp || Number(d.exp) > Date.now()) ? d : null;
    } catch (e) { return null; }
  }

  function dispositivo() {
    try {
      var v = localStorage.getItem("fcore.dispositivo");
      if (v && /^[A-Za-z0-9_-]{16,64}$/.test(v)) return v;
      var b = new Uint8Array(16);
      if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
      else for (var i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
      var id = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem("fcore.dispositivo", id);
      return id;
    } catch (e) { return "navegador"; }
  }

  /* ── API ──────────────────────────────────────────────────────────── */
  function api(cuerpo) {
    var s = sesion();
    var cab = { "Content-Type": "application/json" };
    if (s && s.token) {
      cab.Authorization = "Bearer " + s.token;
      cab["x-dispositivo"] = dispositivo();
    }
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 18000);
    return fetch(API, {
      method: "POST",
      headers: cab,
      body: JSON.stringify(cuerpo),
      signal: ctrl ? ctrl.signal : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { ok: r.ok && d.ok !== false, status: r.status, d: d || {} };
      });
    }).catch(function (e) {
      return { ok: false, status: 0, d: { codigo: "SIN_RED", error: e.message } };
    }).then(function (r) { clearTimeout(t); return r; });
  }

  function motivo(r) {
    var d = r.d || {};
    if (r.status === 0 || d.codigo === "SIN_RED") return "Sin conexión. Revisa tu internet.";
    if (r.status === 401) return "Tu sesión venció. Entra otra vez desde Cuenta.";
    if (d.codigo === "CERRADO") return "El local está cerrado justo ahora.";
    if (d.codigo === "SIN_STOCK" || d.codigo === "NO_CATALOGO" || d.codigo === "BAJO_MINIMO" ||
        d.codigo === "PAGO_CORTO" || d.codigo === "SIN_DIRECCION" || d.codigo === "SIN_COMUNA" ||
        d.codigo === "SIN_NOMBRE" || d.codigo === "SIN_TELEFONO") {
      return d.error || "Revisa los datos del pedido.";
    }
    return d.error || ("La nube respondió " + r.status + ".");
  }

  /* ── carrito (una sola tienda) ────────────────────────────────────── */
  function carritoLeer() {
    try {
      var c = JSON.parse(localStorage.getItem("mf.carrito") || "null");
      if (c && typeof c === "object" && c.items) return c;
    } catch (e) {}
    return { local_id: "", items: {} };
  }

  function carritoGuardar(c) {
    try { localStorage.setItem("mf.carrito", JSON.stringify(c)); } catch (e) {}
    pintarBadge();
  }

  function carritoLimpiar() { carritoGuardar({ local_id: "", items: {} }); }

  function carritoTotal() {
    var c = carritoLeer(), t = 0, n = 0;
    Object.keys(c.items || {}).forEach(function (k) {
      var it = c.items[k];
      t += (Number(it.precio) || 0) * (Number(it.cantidad) || 0);
      n += Number(it.cantidad) || 0;
    });
    return { total: t, unidades: n, items: c.items || {}, local_id: c.local_id || "" };
  }

  function carritoAgregar(p, tienda) {
    var c = carritoLeer();
    if (c.local_id && c.local_id !== tienda.id && Object.keys(c.items).length) {
      if (!window.confirm("Tu carrito tiene productos de «" + c.items[Object.keys(c.items)[0]].tienda +
        "». Para comprar en «" + tienda.nombre + "» hay que vaciarlo.\n\n¿Continuar?")) return;
      c = { local_id: tienda.id, items: {} };
    }
    c.local_id = tienda.id;
    var k = (p.sku || p.codigo || p.nombre);
    var it = c.items[k] || {
      sku: p.sku || "", nombre: p.nombre, precio: Number(p.precio_efectivo || p.precio) || 0,
      cantidad: 0, tienda: tienda.nombre, stock: p.stock == null ? null : Number(p.stock),
    };
    it.precio = Number(p.precio_efectivo || p.precio) || it.precio;
    var max = it.stock == null ? 999 : it.stock;
    if (it.cantidad + 1 > max) {
      if (UI.toast) UI.toast(it.stock === 0 ? "Está agotado" : "Sólo quedan " + it.stock);
      return;
    }
    it.cantidad += 1;
    c.items[k] = it;
    carritoGuardar(c);
    if (UI.toast) UI.toast("Agregado · " + clp(it.precio));
  }

  function carritoCambiar(k, delta) {
    var c = carritoLeer();
    var it = c.items[k];
    if (!it) return;
    var max = it.stock == null ? 999 : it.stock;
    var n = (Number(it.cantidad) || 0) + delta;
    if (n <= 0) delete c.items[k];
    else if (n > max) { if (UI.toast) UI.toast("Sólo quedan " + it.stock); return; }
    else it.cantidad = n;
    if (!Object.keys(c.items).length) c.local_id = "";
    carritoGuardar(c);
    pintar();
  }

  function pintarBadge() {
    var b = document.getElementById("mfBadge");
    if (!b) return;
    var n = carritoTotal().unidades;
    b.textContent = n > 99 ? "99+" : String(n);
    b.hidden = n <= 0;
  }

  /* ── datos ────────────────────────────────────────────────────────── */
  function cargarLocales() {
    S.cargando = true; S.error = "";
    pintar();
    return api({ accion: "locales", con_catalogo: true }).then(function (r) {
      S.cargando = false;
      if (!r.ok) { S.error = motivo(r); pintar(); return; }
      var lista = Array.isArray(r.d.tiendas) ? r.d.tiendas : [];
      S.locales = lista.map(function (t) {
        return {
          id: t.id, nombre: t.nombre || "Local", rubro: t.rubro || "",
          logo: t.logo || "", descripcion: t.descripcion || "",
          telefono: t.telefono || "", direccion: t.direccion || "",
          comuna: t.comuna || "", horario: t.horario || "",
          abierto: t.abierto !== false, minimo: Number(t.minimo) || 0,
          envio: Number(t.envio) || 0,
          entrega: Array.isArray(t.entrega) && t.entrega.length ? t.entrega : ["retiro"],
          lat: t.lat, lon: t.lon,
          catalogo: Array.isArray(t.catalogo) ? t.catalogo : [],
        };
      });
      if (S.tienda) {
        var viva = S.locales.filter(function (x) { return x.id === S.tienda.id; })[0];
        if (viva) { S.tienda = viva; S.productos = viva.catalogo; }
      }
      pintar();
    });
  }

  function abrirTienda(id) {
    var t = S.locales.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    S.tienda = t;
    S.productos = t.catalogo;
    S.q = ""; S.cat = ""; S.vistaCatalogo = "lista";
    ir("catalogo");
  }

  function esOferta(p) {
    return Number(p.precio) > Number(p.precio_efectivo != null ? p.precio_efectivo : p.precio);
  }

  function filtrados() {
    var q = S.q.trim().toLowerCase();
    var lista = S.productos.filter(function (p) {
      var okQ = !q || String(p.nombre || "").toLowerCase().indexOf(q) >= 0 ||
        String(p.sku || "").toLowerCase() === q;
      var okC = !S.cat || String(p.categoria || "") === S.cat;
      return okQ && okC;
    });
    /* Destacados primero, después ofertas, después por nombre. */
    lista.sort(function (a, b) {
      var da = a.destacado ? 1 : 0, db = b.destacado ? 1 : 0;
      if (da !== db) return db - da;
      var oa = esOferta(a) ? 1 : 0, ob = esOferta(b) ? 1 : 0;
      if (oa !== ob) return ob - oa;
      return String(a.nombre || "").localeCompare(String(b.nombre || ""));
    });
    return lista;
  }

  /* ── pedido ───────────────────────────────────────────────────────── */
  function itemsDelCarrito() {
    var c = carritoTotal();
    return Object.keys(c.items).map(function (k) {
      var it = c.items[k];
      return { sku: it.sku || "", nombre: it.nombre, precio: it.precio, cantidad: it.cantidad };
    });
  }

  function mensajePedido(d) {
    var L = [];
    L.push("*Pedido " + (d.codigo || "") + "* · " + (d.tienda || ""));
    L.push("");
    L.push("Cliente: " + d.nombre);
    L.push("Teléfono: " + d.telefono);
    L.push("Entrega: " + (d.entrega === "delivery" ? "Delivery" : "Retiro en tienda"));
    if (d.entrega === "delivery") {
      L.push("Dirección: " + d.direccion + (d.comuna ? ", " + d.comuna : ""));
      if (d.referencia) L.push("Referencia: " + d.referencia);
    }
    L.push("Pago: " + (d.pago === "transferencia" ? "Transferencia" : "Efectivo"));
    if (d.pago === "efectivo" && d.pagoCon) {
      L.push("Paga con: " + clp(d.pagoCon));
      if (d.vuelto) L.push("Vuelto: " + clp(d.vuelto));
    }
    if (d.clave) L.push("Clave de entrega: " + d.clave);
    L.push("");
    L.push("*Productos*");
    d.items.forEach(function (i) {
      L.push("• " + i.cantidad + " × " + i.nombre + " — " + clp(i.precio * i.cantidad));
    });
    L.push("");
    L.push("Subtotal: " + clp(d.subtotal));
    if (d.envio) L.push("Envío: " + clp(d.envio));
    L.push("*Total: " + clp(d.total) + "*");
    if (d.ahorro) L.push("Ahorro en ofertas: " + clp(d.ahorro));
    if (d.nota) L.push("Nota: " + d.nota);
    L.push("");
    L.push("_Pedido registrado en MercaFabrick. Confirmo el envío y el pago por acá._");
    return L.join("\n");
  }

  function telefonoWa(tel) {
    var n = String(tel || "").replace(/[^0-9]/g, "");
    if (!n) return "";
    if (n.indexOf("56") === 0) return n;
    if (n.length === 9) return "56" + n;
    return n;
  }

  function abrirWhatsApp(d) {
    var texto = mensajePedido(d);
    var url = WHATS + telefonoWa(d.telefonoLocal) + "?text=" + encodeURIComponent(texto);
    try { window.location.href = url; } catch (e) {}
    return texto;
  }

  /* ── boleta PDF (generador propio, sin librerías) ─────────────────── */
  function pdfTexto(lineas) {
    var limpias = lineas.map(function (t) {
      return String(t == null ? "" : t)
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\x20-\x7E]/g, " ")
        .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    });

    var porPagina = 46, paginas = [];
    for (var i = 0; i < limpias.length; i += porPagina) paginas.push(limpias.slice(i, i + porPagina));
    if (!paginas.length) paginas.push([""]);

    var objetos = [];
    var total = 2 + paginas.length * 2 + 1;
    var idsPagina = [];
    var base = 3;
    paginas.forEach(function (_, idx) { idsPagina.push(base + idx * 2); });

    objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objetos[2] = "<< /Type /Pages /Kids [" + idsPagina.map(function (id) { return id + " 0 R"; }).join(" ") +
      "] /Count " + paginas.length + " >>";

    paginas.forEach(function (ls, idx) {
      var idPagina = base + idx * 2;
      var idCont = idPagina + 1;
      var cuerpo = "BT\n/F1 11 Tf\n16 TL\n40 800 Td\n";
      ls.forEach(function (t, j) {
        cuerpo += "(" + t + ") Tj\n";
        if (j < ls.length - 1) cuerpo += "T*\n";
      });
      cuerpo += "ET\n";
      objetos[idPagina] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] " +
        "/Resources << /Font << /F1 " + total + " 0 R >> >> /Contents " + idCont + " 0 R >>";
      objetos[idCont] = "<< /Length " + cuerpo.length + " >>\nstream\n" + cuerpo + "endstream";
    });
    objetos[total] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

    var salida = "%PDF-1.4\n";
    var offsets = [];
    for (var n = 1; n <= total; n++) {
      offsets[n] = salida.length;
      salida += n + " 0 obj\n" + (objetos[n] || "<< >>") + "\nendobj\n";
    }
    var inicioXref = salida.length;
    salida += "xref\n0 " + (total + 1) + "\n0000000000 65535 f \n";
    for (var m = 1; m <= total; m++) {
      salida += ("0000000000" + offsets[m]).slice(-10) + " 00000 n \n";
    }
    salida += "trailer\n<< /Size " + (total + 1) + " /Root 1 0 R >>\nstartxref\n" + inicioXref + "\n%%EOF\n";
    return salida;
  }

  function lineasBoleta(d) {
    var L = [];
    L.push("MercaFabrick - lista de pedido");
    L.push(d.tienda + (d.comuna ? " - " + d.comuna : ""));
    L.push("Pedido: " + (d.codigo || ""));
    L.push("Fecha: " + new Date().toLocaleString("es-CL"));
    L.push("");
    L.push("Cliente: " + d.nombre);
    L.push("Telefono: " + d.telefono);
    L.push("Entrega: " + (d.entrega === "delivery" ? "Delivery" : "Retiro en tienda"));
    if (d.entrega === "delivery") {
      L.push("Direccion: " + (d.direccion || "") + (d.comuna ? ", " + d.comuna : ""));
      if (d.referencia) L.push("Referencia: " + d.referencia);
    }
    L.push("Pago: " + (d.pago === "transferencia" ? "Transferencia bancaria" : "Efectivo"));
    if (d.clave) L.push("Clave de entrega: " + d.clave);
    L.push("");
    L.push("Detalle");
    L.push("----------------------------------------------");
    d.items.forEach(function (i) {
      L.push(i.cantidad + " x " + i.nombre);
      L.push("      " + clp(i.precio) + " c/u = " + clp(i.precio * i.cantidad));
    });
    L.push("----------------------------------------------");
    L.push("Subtotal: " + clp(d.subtotal));
    if (d.envio) L.push("Envio: " + clp(d.envio));
    L.push("TOTAL: " + clp(d.total));
    if (d.ahorro) L.push("Ahorro en ofertas: " + clp(d.ahorro));
    if (d.nota) { L.push(""); L.push("Nota: " + d.nota); }
    L.push("");
    L.push("Documento de pedido. No es boleta ni factura fiscal.");
    L.push("MercaFabrick - solucionesfabrick.com");
    return L;
  }

  function b64(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes.charCodeAt(i));
    return window.btoa(bin);
  }

  function compartirBoleta(d) {
    var pdf = pdfTexto(lineasBoleta(d));
    var nombre = "pedido-" + (d.codigo || "mercafabrick") + ".pdf";
    if (window.MercaPuente && window.MercaPuente.compartirPdf) {
      try {
        var r = window.MercaPuente.compartirPdf(nombre, b64(pdf));
        if (UI.toast) UI.toast(r && r.indexOf("ok") === 0 ? "Boleta guardada en Descargas" : "No se pudo guardar la boleta");
        return;
      } catch (e) { reportar("compartirBoleta", e); }
    }
    try {
      var blob = new Blob([pdf], { type: "application/pdf" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = nombre;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      if (UI.toast) UI.toast("Boleta descargada");
    } catch (e2) {
      if (UI.toast) UI.toast("Este equipo no permite generar el PDF");
    }
  }

  /* ── navegación ───────────────────────────────────────────────────── */
  function ir(tab) {
    S.vista = "app";
    S.tab = tab;
    pintar();
  }

  window.addEventListener("popstate", function () {
    if (S.vista !== "app") { S.vista = "app"; pintar(); }
  });

  function reportar(donde, e) {
    if (window.mfMostrarError) window.mfMostrarError(donde + ": " + ((e && e.stack) || e));
  }

  /* El mapa no se destruye al salir de la pantalla: se pausa (GPS y
     observer) y se guarda su nodo. Al volver se reinserta tal cual, con las
     teselas ya pintadas, en vez de reconstruirlo desde cero. */
  var mapaVivo = null;

  function destruirVisores() {
    if (mapaVivo && mapaVivo.api && mapaVivo.api.ocultar) {
      try { mapaVivo.api.ocultar(); } catch (e) {}
    }
    mapaActivo = null;
  }

  var TITULOS = {
    inicio: ["MercaFabrick", "tu barrio, en stock"],
    mapa: ["MercaFabrick", "mapa del barrio"],
    carrito: ["MercaFabrick", "tu pedido"],
    cuenta: ["MercaFabrick", "cuenta"],
    "nueva-tienda": ["MercaFabrick", "crear mi tienda"],
    favoritos: ["MercaFabrick", "favoritos"],
    resenas: ["MercaFabrick", "mis reseñas"],
    chat: ["MercaFabrick", "chat"],
    conectar: ["MercaFabrick", "conectar mi tienda"],
  };

  function pintarTabs() {
    UI.pintarTabs(S.tab);
    if (S.tab === "catalogo" && S.tienda) {
      UI.pintarTop(S.tienda.nombre, S.tienda.rubro || "catálogo");
    } else {
      var t = TITULOS[S.tab] || TITULOS.inicio;
      UI.pintarTop(t[0], t[1]);
    }
  }

  function pintar() {
    var main = document.getElementById("mfMain");
    if (!main) return;
    if (S.vista === "compra") return pintarCompra();
    if (S.vista === "exito") return pintarExito();
    destruirVisores();
    pintarTabs();
    pintarBadge();
    document.body.classList.toggle("mf-chat-open", S.tab === "chat");

    var html = "";
    if (S.tab === "inicio") html += vistaInicio();
    else if (S.tab === "mapa") html += vistaMapa();
    else if (S.tab === "catalogo") html += vistaCatalogo();
    else if (S.tab === "carrito") html += vistaCarrito();
    else if (S.tab === "nueva-tienda") html += vistaNuevaTienda();
    else if (S.tab === "favoritos") html += vistaFavoritos();
    else if (S.tab === "resenas") html += vistaResenas();
    else if (S.tab === "chat") html += vistaChat();
    else if (S.tab === "conectar") html += vistaConectar();
    else html += vistaCuenta();

    /* El aviso (error o cargando) vive dentro del cuerpo de la página:
       ahí es donde hay scroll. Se inyecta recién cuando la vista ya existe,
       porque es el único momento en que está el contenedor. */
    var aviso = "";
    if (S.error) aviso += '<p class="mf-error" role="alert">' + esc(S.error) + "</p>";
    if (S.cargando) aviso += '<div class="mf-cargando" aria-live="polite">Cargando tu barrio…</div>';
    if (aviso) {
      html = html.indexOf('<div class="mf-pag__cuerpo">') >= 0
        ? html.replace('<div class="mf-pag__cuerpo">', '<div class="mf-pag__cuerpo">' + aviso)
        : html;
    }

    main.innerHTML = html || UI.vacio("Sin datos", "Todavía no hay nada que mostrar.");
    enganchar();
    vigilarScroll();
    montarMapa();
  }

  /**
   * pag() — cada pantalla es una página completa e independiente: su propio
   * encabezado (con botón de volver cuando es una subpágina) y su cuerpo con
   * scroll propio. Sólo se pinta una a la vez.
   */
  function pag(o) {
    o = o || {};
    var izq = "";
    if (o.atras) {
      izq = '<button class="mf-volver" type="button" data-volver="' + esc(o.atras) +
        '" aria-label="Volver">' + UI.icono("atras") + "</button>";
    } else if (o.ico !== false) {
      izq = '<span class="mf-pag__ico" aria-hidden="true">' + UI.icono(o.ico || "local") + "</span>";
    }
    return '<section class="mf-pag' + (o.cls ? " " + o.cls : "") + '">' +
      '<header class="mf-pag__top' + (o.flota ? " mf-pag__top--flota" : "") + '">' +
      '<div class="mf-pag__izq">' + izq +
      '<span class="mf-pag__id"><span class="mf-pag__kick">' + esc(o.kick || "MercaFabrick") + "</span>" +
      '<h1>' + esc(o.titulo || "") + "</h1></span></div>" +
      (o.acc ? '<div class="mf-pag__acc">' + o.acc + "</div>" : "") +
      "</header>" +
      '<div class="mf-pag__cuerpo">' + (o.cuerpo || "") + "</div>" +
      "</section>";
  }

  function accUbicacion() {
    return '<button class="mf-chip--ubi" type="button" data-ubi aria-label="Centrar en mi ubicación">' +
      UI.icono("ubicacion") + "<span>Mi ubicación</span></button>";
  }

  function pedirUbicacion() {
    if (!navigator.geolocation) { if (UI.toast) UI.toast("Sin GPS en este equipo"); return; }
    if (UI.toast) UI.toast("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      S.ubicacion = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      if (mapaActivo) mapaActivo.setUbicacion(S.ubicacion);
      cargarLocales();
    }, function () {
      if (UI.toast) UI.toast("No pudimos obtener tu ubicación");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  /* ── vistas ───────────────────────────────────────────────────────── */
  function vistaInicio() {
    var abiertas = S.locales.filter(function (l) { return l.abierto; }).length;
    var conCatalogo = S.locales.filter(function (l) { return l.catalogo.length; }).length;

    if (!S.locales.length) {
      return pag({ kick: "MercaFabrick", titulo: "Tu barrio, en stock", ico: "local",
        cuerpo: UI.vacio("Sin locales todavía",
          "Cuando las tiendas publiquen su catálogo van a aparecer acá.") });
    }

    var cuerpo =
      '<div class="mf-portada">' +
      '<p class="mf-kicker">Compra en tu comuna</p>' +
      "<h2>Los locales de tu barrio, con precio real</h2>" +
      '<div class="mf-portada__stats">' +
      "<div><b>" + S.locales.length + "</b><span>locales</span></div>" +
      "<div><b>" + abiertas + "</b><span>abiertos</span></div>" +
      "<div><b>" + conCatalogo + "</b><span>con catálogo</span></div>" +
      "</div>" +
      '<div class="mf-portada__acts">' +
      '<button class="mf-btn mf-btn--pri" type="button" data-ir="mapa">Ver mapa</button>' +
      '<button class="mf-btn" type="button" data-ir="cuenta">Mi cuenta</button>' +
      "</div></div>" +

      '<div class="mf-seccion"><h2>Cerca de ti</h2><span>' + S.locales.length + " locales</span></div>" +
      '<div class="mf-grid mf-grid--tiendas">' +
      S.locales.map(function (t) { return UI.tarjetaTienda(t); }).join("") +
      "</div>";

    return pag({
      kick: "MercaFabrick", titulo: "Tu barrio, en stock", ico: "local",
      acc: accUbicacion(), cuerpo: cuerpo,
    });
  }

  function vistaMapa() {
    if (!S.locales.length) {
      return pag({ kick: "Cerca de ti", titulo: "Mapa del barrio", ico: "mapa", acc: accUbicacion(),
        cuerpo: UI.vacio("Sin locales", "No hay tiendas publicadas todavía.") });
    }

    var tarjetas = S.locales.map(function (t) {
      var d = t.dist_km != null ? Number(t.dist_km).toFixed(1) + " km" : "";
      var logo = t.logo
        ? '<img class="mf-mcard__logo" src="' + esc(t.logo) + '" alt="" loading="lazy">'
        : '<span class="mf-mcard__logo mf-mcard__logo--vacia">' + iniciales(t.nombre) + "</span>";
      return '<button class="mf-mcard' + (t.abierto ? " on" : "") + '" type="button" ' +
        'role="listitem" data-tienda-mapa="' + esc(t.id) + '">' +
        '<span class="mf-mcard__top">' + logo +
        '<span class="mf-mcard__id"><b>' + esc(t.nombre) + "</b>" +
        "<small>" + esc(t.rubro || "Local") + "</small></span>" +
        '<span class="mf-mcard__estado' + (t.abierto ? " on" : "") + '">' +
        (t.abierto ? "Abierto" : "Cerrado") + "</span></span>" +
        '<span class="mf-mcard__pie"><span>' + esc(t.direccion || t.comuna || "") + "</span>" +
        (d ? "<em>" + d + "</em>" : "") + "</span>" +
        "</button>";
    }).join("");

    var cuerpo =
      '<div class="mf-mapa mf-mapa--full" id="mfMapa" aria-label="Mapa de los locales"></div>' +
      '<section class="mf-cards" id="mfCards" aria-label="Locales cerca">' +
      '<header class="mf-cards__head">' +
      '<div class="mf-cards__tit"><span>Cerca de ti</span><b>' +
      S.locales.length + (S.locales.length === 1 ? " local" : " locales") + "</b></div>" +
      '<button class="mf-cards__x" type="button" data-cards-cerrar aria-label="Ocultar la lista">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
      'stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      "</header>" +
      '<div class="mf-cards__pista" role="list">' + tarjetas + "</div>" +
      "</section>" +
      '<button class="mf-cards-pill" id="mfCardsPill" type="button" data-cards-abrir ' +
      'aria-label="Ver los locales">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M3 12h18M3 18h12"/></svg>' +
      "<b>" + S.locales.length + "</b> locales</button>";

    return pag({
      cls: "mf-pag--mapa", flota: true,
      kick: "Cerca de ti", titulo: "Mapa del barrio", ico: false,
      acc: accUbicacion(), cuerpo: cuerpo,
    });
  }

  function vistaCatalogo() {
    if (!S.tienda) {
      return pag({ kick: "Catálogo", titulo: "Elige una tienda", ico: "local",
        cuerpo: UI.vacio("Sin tienda activa", "Toca un local en Inicio o Mapa para ver su catálogo.") });
    }
    var t = S.tienda;
    var abierto = t.abierto !== false;

    var acciones =
      '<button class="mf-iconbtn" type="button" id="mfChatLocal" aria-label="Chat con el local">' +
      UI.icono("whatsapp") + "</button>" +
      '<button class="mf-btn mf-btn--pri mf-btn--sm" type="button" data-vista="3d">Ver en 3D</button>';

    var meta =
      '<div class="mf-tienda-card">' +
      '<div class="mf-tienda-card__top">' +
      (t.logo ? '<img class="mf-tienda-card__logo" src="' + esc(t.logo) + '" alt="">'
               : '<span class="mf-tienda-card__logo mf-tienda-card__logo--vacia">' + UI.icono("local") + "</span>") +
      '<div><div class="mf-tienda-card__nom">' + esc(t.nombre) + "</div>" +
      '<div class="mf-tienda-card__sub">' + esc(t.rubro || "Local") +
      (t.comuna ? " · " + esc(t.comuna) : "") + "</div></div>" +
      '<span class="mf-chip ' + (abierto ? "mf-chip--abierto" : "mf-chip--cerrado") + '">' +
      (abierto ? "Abierto" : "Cerrado") + "</span></div>" +
      (t.direccion || t.horario
        ? '<div class="mf-tienda-card__meta">' +
          (t.direccion ? "<span>" + UI.icono("ubicacion") + esc(t.direccion) + "</span>" : "") +
          (t.horario ? "<span>" + UI.icono("reloj") + esc(t.horario) + "</span>" : "") +
          "</div>"
        : "") +
      '<div class="mf-tienda-card__tags">' +
      '<span class="mf-tag">' + t.catalogo.length + " productos</span>" +
      (t.minimo ? '<span class="mf-tag">mínimo ' + clp(t.minimo) + "</span>" : "") +
      (t.entrega && t.entrega.indexOf("delivery") >= 0
        ? '<span class="mf-tag">delivery ' + (Number(t.envio) > 0 ? clp(t.envio) : "gratis") + "</span>"
        : '<span class="mf-tag">sólo retiro</span>') +
      "</div></div>";

    if (!S.productos.length) {
      return pag({ kick: "Catálogo", titulo: t.nombre, atras: "inicio", acc: acciones,
        cuerpo: meta + UI.vacio("Sin productos", "Este local todavía no publicó su catálogo.") });
    }

    var cats = {};
    S.productos.forEach(function (p) { if (p.categoria) cats[p.categoria] = (cats[p.categoria] || 0) + 1; });
    var chips = Object.keys(cats).sort().map(function (c) {
      return '<button class="mf-chip-f" type="button" data-cat="' + esc(c) + '"' +
        (S.cat === c ? ' aria-pressed="true"' : "") + ">" + esc(c) + "<i>" + cats[c] + "</i></button>";
    }).join("");

    var ofertas = S.productos.filter(esOferta);
    var cuerpo = meta +

      '<div class="mf-tools">' +
      '<div class="mf-buscador"><span class="mf-buscador__ico">' + UI.icono("buscar") + "</span>" +
      '<input id="mfQ" type="search" inputmode="search" placeholder="Buscar en ' + esc(t.nombre) +
      '" value="' + esc(S.q) + '" aria-label="Buscar productos"></div>' +
      '<div class="mf-chips mf-chips--rail">' +
      '<button class="mf-chip-f" type="button" data-cat=""' + (S.cat === "" ? ' aria-pressed="true"' : "") +
      '>Todo<i>' + S.productos.length + "</i></button>" + chips + "</div>" +
      "</div>";

    if (ofertas.length) {
      cuerpo += '<div class="mf-seccion"><h2>Ofertas</h2><span>' + ofertas.length + " con descuento</span></div>" +
        '<div class="mf-grid">' + ofertas.slice(0, 4).map(function (p) {
          return UI.tarjetaProducto(p);
        }).join("") + "</div>";
    }

    cuerpo +=
      '<div class="mf-seccion"><h2>Productos</h2><span id="mfCuenta" aria-live="polite">' +
      filtrados().length + " de " + S.productos.length + "</span></div>" +
      '<div class="mf-grid" id="mfLista">' + listaProductos() + "</div>" +

      '<div class="mf-seccion"><h2>Reseñas</h2><span id="mfResLocal">·</span></div>' +
      '<div class="mf-lista" id="mfResLocalLista"><p class="mf-nota">Cargando…</p></div>';

    return pag({ kick: "Catálogo", titulo: t.nombre, atras: "inicio", acc: acciones, cuerpo: cuerpo });
  }

  function listaProductos() {
    var lista = filtrados();
    if (!lista.length) {
      return '<div style="grid-column:1/-1">' + UI.vacio("Sin resultados", "No hay productos que coincidan.") + "</div>";
    }
    return lista.map(function (p) { return UI.tarjetaProducto(p); }).join("");
  }

  function vistaCarrito() {
    var c = carritoTotal();
    var claves = Object.keys(c.items);
    var t = S.tienda && c.local_id === S.tienda.id ? S.tienda :
      S.locales.filter(function (x) { return x.id === c.local_id; })[0] || null;

    if (!claves.length) {
      return pag({ kick: "Carrito", titulo: "Tu pedido", atras: "inicio", ico: false,
        cuerpo: UI.vacio("Carrito vacío", "Agrega productos desde el catálogo de un local.") +
        '<div class="mf-acciones"><button class="mf-btn mf-btn--pri" type="button" data-ir="inicio">Explorar locales</button></div>' });
    }

    var cuerpo = (t
      ? '<div class="mf-tienda-linea">' + UI.icono("local") +
        "<span><b>" + esc(t.nombre) + "</b><small>" + esc(t.comuna || "") + "</small></span></div>"
      : "") +

      '<div class="mf-lista">' + claves.map(function (k) {
        var it = c.items[k];
        return '<div class="mf-item"><span><b>' + esc(it.nombre) + "</b>" +
          "<small>" + clp(it.precio) + " c/u · " + clp(it.precio * it.cantidad) + "</small></span>" +
          '<span class="mf-paso">' +
          '<button class="mf-paso__btn" type="button" data-menos="' + esc(k) + '" aria-label="Quitar uno">−</button>' +
          "<b>" + it.cantidad + "</b>" +
          '<button class="mf-paso__btn" type="button" data-mas="' + esc(k) + '" aria-label="Agregar uno">+</button>' +
          "</span></div>";
      }).join("") + "</div>" +

      '<div class="mf-resumen">' +
      "<div><span>Subtotal</span><b>" + clp(c.total) + "</b></div>" +
      "<div><span>Unidades</span><b>" + c.unidades + "</b></div>" +
      '<div class="mf-resumen__total"><span>Total</span><b>' + clp(c.total) + "</b></div>" +
      "</div>" +

      (t && t.minimo && c.total < t.minimo
        ? '<p class="mf-error" role="status">El mínimo del local es ' + clp(t.minimo) +
          ". Te faltan " + clp(t.minimo - c.total) + ".</p>"
        : "") +

      '<div class="mf-acciones">' +
      '<button class="mf-btn mf-btn--pri" id="mfComprar" type="button">Continuar con el pedido</button>' +
      '<button class="mf-btn mf-btn--texto" id="mfVaciar" type="button">Vaciar carrito</button>' +
      "</div>";

    return pag({
      kick: "Carrito",
      titulo: c.unidades + (c.unidades === 1 ? " producto" : " productos"),
      atras: "inicio", ico: false, cuerpo: cuerpo,
    });
  }

  function vistaCuenta() {
    var ses = sesion();
    if (ses) {
      var u = ses.usuario || {};
      var inicial = (u.nombre || u.email || "M").trim().charAt(0).toUpperCase();
      var cuerpo =
        '<div class="mf-perfil">' +
        '<span class="mf-perfil__avatar">' + esc(inicial) + "</span>" +
        "<div><h2>" + esc(u.nombre || u.email || "Tu cuenta") + "</h2>" +
        "<p>" + esc(u.email || "") + "</p></div></div>" +

        '<div class="mf-grid mf-grid--3">' +
        '<div class="mf-stat"><b id="mfStatPedidos">·</b><span>Pedidos</span></div>' +
        '<div class="mf-stat"><b id="mfStatFavs">·</b><span>Favoritos</span></div>' +
        '<div class="mf-stat"><b id="mfStatResenas">·</b><span>Reseñas</span></div>' +
        "</div>" +

        '<div class="mf-seccion"><h2>Tu actividad</h2></div>' +
        '<div class="mf-lista">' +
        '<button class="mf-item" type="button" id="mfIrFavoritos"><span><b>Favoritos</b>' +
        "<small>Productos y tiendas que guardaste</small></span><em>Ver</em></button>" +
        '<button class="mf-item" type="button" id="mfIrResenas"><span><b>Mis reseñas</b>' +
        "<small>Opiniones y pedidos por calificar</small></span><em>Ver</em></button>" +
        "</div>" +

        '<div class="mf-seccion"><h2>Enlace con mi tienda</h2></div>' +
        '<div class="mf-lista">' +
        (S.enlace && S.enlace.local
          ? '<button class="mf-item" type="button" data-vertienda="' + esc(String(S.enlace.local.id)) + '">' +
            "<span><b>" + esc(S.enlace.local.nombre || "Mi tienda") + "</b>" +
            "<small>Conectada · el chat va cifrado de extremo a extremo</small></span><em>Ver</em></button>"
          : '<button class="mf-item" type="button" data-conectar>' +
            "<span><b>Conectar con mi tienda</b>" +
            "<small>Une esta app con la tienda creada en FORGE CORE STOCK</small></span><em>Conectar</em></button>") +
        "</div>" +

        '<div class="mf-seccion"><h2>Mi tienda</h2></div>' +
        '<div class="mf-lista" id="mfMiTienda"><p class="mf-nota">Cargando…</p></div>' +

        '<div class="mf-seccion"><h2>Pedidos</h2><span id="mfPedidosTotal"></span></div>' +
        '<div class="mf-lista" id="mfPedidos"><div class="mf-cargando">Buscando tus pedidos…</div></div>' +

        '<div class="mf-acciones"><button class="mf-btn mf-btn--texto" id="mfSalir" type="button">Cerrar sesión</button></div>';

      return pag({ kick: "Cuenta", titulo: u.nombre || "Tu cuenta", ico: false,
        acc: '<button class="mf-btn mf-btn--sm" type="button" id="mfIrTienda">Crear tienda</button>',
        cuerpo: cuerpo });
    }
    return pag({ kick: "Cuenta", titulo: "Entra para comprar", ico: false,
      cuerpo: '<p class="mf-nota mf-nota--grande">Puedes mirar los locales sin cuenta. Para confirmar un pedido y verlo después, entra con tu correo.</p>' +
      '<div class="mf-acciones"><button class="mf-btn mf-btn--pri" id="mfEntrar" type="button">Entrar o crear cuenta</button></div>' +
      /* El enlace no necesita cuenta: une esta app con la tienda del dueño. */
      '<div class="mf-seccion"><h2>Enlace con mi tienda</h2></div>' +
      '<div class="mf-lista">' +
      (S.enlace && S.enlace.local
        ? '<button class="mf-item" type="button" data-vertienda="' + esc(String(S.enlace.local.id)) + '">' +
          "<span><b>" + esc(S.enlace.local.nombre || "Mi tienda") + "</b>" +
          "<small>Conectada · el chat va cifrado de extremo a extremo</small></span><em>Ver</em></button>"
        : '<button class="mf-item" type="button" data-conectar>' +
          "<span><b>Conectar con mi tienda</b>" +
          "<small>Une esta app con la tienda creada en FORGE CORE STOCK</small></span><em>Conectar</em></button>") +
      "</div>" });
  }

  function vistaNuevaTienda() {
    if (!sesion()) {
      return pag({ kick: "Mi tienda", titulo: "Entra primero", atras: "cuenta", ico: false,
        cuerpo: UI.vacio("Necesitas una cuenta", "Publicar tu local pide iniciar sesión.") +
        '<div class="mf-acciones"><button class="mf-btn mf-btn--pri" id="mfEntrar" type="button">Entrar</button></div>' });
    }
    var cuerpo =
      '<p class="mf-nota mf-nota--grande">Se guarda en la nube y aparece en el mapa de MercaFabrick al instante.</p>' +

      '<form id="mfFormTienda" novalidate>' +
      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Nombre del local</span>' +
      '<input id="mfTNombre" type="text" placeholder="Minimarket Sol" required></label>' +
      '<label class="mf-campo"><span>Rubro</span>' +
      '<input id="mfTRubro" type="text" placeholder="Minimarket, Feria, Almacén…" value="Minimarket"></label>' +
      '<label class="mf-campo"><span>Dirección</span>' +
      '<input id="mfTDir" type="text" placeholder="Av. Siempre Viva 836"></label>' +
      '<label class="mf-campo"><span>Comuna</span>' +
      '<input id="mfTComuna" type="text" placeholder="Santiago"></label>' +
      '<label class="mf-campo"><span>Teléfono (WhatsApp)</span>' +
      '<input id="mfTTel" type="tel" inputmode="tel" placeholder="+56 9 1234 5678"></label>' +
      '<label class="mf-campo"><span>Horario</span>' +
      '<input id="mfTHorario" type="text" placeholder="Lun a Sáb 9:00-21:00"></label>' +
      "</div>" +

      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Mínimo de compra</span>' +
      '<input id="mfTMin" type="number" inputmode="numeric" min="0" step="1000" placeholder="5000"></label>' +
      '<label class="mf-campo"><span>Envío delivery</span>' +
      '<input id="mfTEnvio" type="number" inputmode="numeric" min="0" step="500" placeholder="1990"></label>' +
      "</div>" +

      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Latitud</span>' +
      '<input id="mfTLat" type="text" placeholder="Latitud" inputmode="decimal"></label>' +
      '<label class="mf-campo"><span>Longitud</span>' +
      '<input id="mfTLon" type="text" placeholder="Longitud" inputmode="decimal"></label>' +
      "</div>" +
      '<button class="mf-btn mf-btn--sm" id="mfTGps" type="button" style="margin-bottom:14px">Usar mi ubicación</button>' +

      '<p class="mf-error" id="mfTFallo" role="alert" style="display:none"></p>' +
      '<div class="mf-acciones">' +
      '<button class="mf-btn mf-btn--pri" id="mfTCrear" type="submit">Publicar mi tienda</button>' +
      '<button class="mf-btn mf-btn--texto" id="mfTVolver" type="button">Volver</button>' +
      "</div></form>";

    return pag({ kick: "Mi tienda", titulo: "Publica tu local", atras: "cuenta", ico: false, cuerpo: cuerpo });
  }

  function vistaFavoritos() {
    return pag({ kick: "Favoritos", titulo: "Lo que guardaste", atras: "cuenta", ico: false,
      cuerpo: '<p class="mf-nota mf-nota--grande">Productos y tiendas que marcaste para después.</p>' +
      '<div class="mf-lista" id="mfFavs"><div class="mf-cargando">Cargando…</div></div>' });
  }

  function vistaResenas() {
    var cuerpo =
      '<div class="mf-seccion"><h2>Por calificar</h2></div>' +
      '<div class="mf-lista" id="mfPend"><p class="mf-nota">Cargando…</p></div>' +
      '<div class="mf-seccion"><h2>Tus reseñas</h2></div>' +
      '<div class="mf-lista" id="mfMisRes"><p class="mf-nota">Cargando…</p></div>';
    return pag({ kick: "Reseñas", titulo: "Tu opinión", atras: "cuenta", ico: false, cuerpo: cuerpo });
  }

  function cargarPedidos() {
    var caja = document.getElementById("mfPedidos");
    if (!caja) return;
    api({ accion: "mis_pedidos" }).then(function (r) {
      var stat = document.getElementById("mfStatPedidos");
      if (!r.ok) {
        caja.innerHTML = '<p class="mf-nota">' + esc(motivo(r)) + "</p>";
        if (stat) stat.textContent = "·";
        return;
      }
      var lista = r.d.pedidos || [];
      if (stat) stat.textContent = String(lista.length);
      var tot = document.getElementById("mfPedidosTotal");
      if (tot) tot.textContent = lista.length ? lista.length + " pedidos" : "";
      if (!lista.length) {
        caja.innerHTML = UI.vacio("Sin pedidos", "Cuando compres, tus pedidos aparecen acá.");
        return;
      }
      caja.innerHTML = lista.slice(0, 20).map(function (p) {
        var puede = !p.resenado && (p.estado === "entregado" || p.estado === "lista");
        return '<div class="mf-item"><span><b>' + esc(p.codigo || p.id) + "</b>" +
          "<small>" + esc(p.local_nombre || "") + " · " + clp(p.total) + " · " + esc(p.estado || "") + "</small></span>" +
          (puede
            ? '<button class="mf-btn mf-btn--sm" type="button" data-resena="' + esc(p.seguimiento || "") + '">Reseñar</button>'
            : "<em>" + (p.resenado ? "Reseñado" : "") + "</em>") + "</div>";
      }).join("");
      document.querySelectorAll("[data-resena]").forEach(function (b) {
        if (!b.dataset.resena) return;
        b.onclick = function () { abrirFormResena(b.dataset.resena, b.closest(".mf-item")); };
      });
    });
    /* Favoritos y reseñas alimentan los contadores. */
    api({ accion: "favoritos_listar" }).then(function (r) {
      var f = document.getElementById("mfStatFavs");
      if (f && r.ok) f.textContent = String((r.d.favoritos || []).length);
    });
    api({ accion: "resenas_mias" }).then(function (r) {
      var e = document.getElementById("mfStatResenas");
      if (e && r.ok) e.textContent = String((r.d.resenas || []).length);
    });
  }

  /* ── reseñas: formulario de estrellas ────────────────────────────── */
  function abrirFormResena(token, cont) {
    if (!cont) return;
    var estrellas = 0;
    cont.innerHTML = '<div class="mf-resena">' +
      '<div class="mf-estrellas" role="radiogroup" aria-label="Estrellas">' +
      [1, 2, 3, 4, 5].map(function (n) {
        return '<button type="button" class="mf-estrella" data-n="' + n + '" aria-label="' + n + ' estrellas">★</button>';
      }).join("") + "</div>" +
      '<textarea id="mfResenaTxt" class="mf-textarea" maxlength="500" placeholder="¿Cómo fue tu compra?"></textarea>' +
      '<button class="mf-btn mf-btn--pri mf-btn--sm" type="button" id="mfResenaEnviar">Enviar reseña</button>' +
      "</div>";
    var cont2 = cont;
    cont2.querySelectorAll("[data-n]").forEach(function (b) {
      b.onclick = function () {
        estrellas = Number(b.dataset.n);
        cont2.querySelectorAll("[data-n]").forEach(function (x) {
          x.classList.toggle("on", Number(x.dataset.n) <= estrellas);
        });
      };
    });
    cont2.querySelector("#mfResenaEnviar").onclick = function () {
      if (!estrellas) { if (UI.toast) UI.toast("Elige de 1 a 5 estrellas"); return; };
      var txt = (cont2.querySelector("#mfResenaTxt") || {}).value || "";
      api({ accion: "resena_crear", token: token, estrellas: estrellas, texto: txt }).then(function (r) {
        if (!r.ok) { if (UI.toast) UI.toast(motivo(r)); return; }
        if (UI.toast) UI.toast("Reseña enviada");
        pintar();
      });
    };
  }

  function cargarFavoritos() {
    var caja = document.getElementById("mfFavs");
    if (!caja) return;
    api({ accion: "favoritos_listar" }).then(function (r) {
      if (!r.ok) { caja.innerHTML = '<p class="mf-nota">' + esc(motivo(r)) + "</p>"; return; }
      var fs = r.d.favoritos || [];
      if (!fs.length) {
        caja.innerHTML = UI.vacio("Sin favoritos", "Guarda productos o tiendas y aparecen acá.");
        return;
      }
      caja.innerHTML = fs.map(function (f) {
        var esTienda = f.tipo === "tienda";
        return '<div class="mf-item"><span><b>' + esc(f.nombre || f.nombre_guardado || "Local") + "</b>" +
          "<small>" + (esTienda ? "Tienda · " : clp(f.precio) + " · ") + esc(f.local_nombre || "") + "</small></span>" +
          '<button class="mf-btn mf-btn--sm" type="button" data-quitafav="' + esc(f.tipo) + "|" + esc(f.favorito_local_id || f.local_id || "") + "|" + esc(f.favorito_sku || f.sku || "") + '">Quitar</button></div>';
      }).join("");
      caja.querySelectorAll("[data-quitafav]").forEach(function (b) {
        b.onclick = function () {
          var p = b.dataset.quitafav.split("|");
          api({ accion: "favorito_alternar", tipo: p[0], local_id: p[1], sku: p[2] }).then(function () {
            if (UI.toast) UI.toast("Quitado de favoritos");
            cargarFavoritos();
          });
        };
      });
    });
  }

  function cargarResenas() {
    var mis = document.getElementById("mfMisRes");
    var pen = document.getElementById("mfPend");
    if (!mis && !pen) return;
    api({ accion: "resenas_mias" }).then(function (r) {
      if (!r.ok) {
        if (mis) mis.innerHTML = '<p class="mf-nota">' + esc(motivo(r)) + "</p>";
        return;
      }
      var d = r.d || {};
      if (pen) {
        var ps = d.pendientes || [];
        pen.innerHTML = ps.length
          ? ps.map(function (p) {
              return '<div class="mf-item"><span><b>' + esc(p.local_nombre || "Tu compra") + "</b>" +
                "<small>" + esc(p.codigo || "") + " · " + clp(p.total) + "</small></span>" +
                '<button class="mf-btn mf-btn--sm" type="button" data-pend="' + esc(p.seguimiento || "") + '">Calificar</button></div>';
            }).join("")
          : '<p class="mf-nota">No tienes compras pendientes de calificar.</p>';
        pen.querySelectorAll("[data-pend]").forEach(function (b) {
          if (!b.dataset.pend) return;
          b.onclick = function () { abrirFormResena(b.dataset.pend, b.closest(".mf-item")); };
        });
      }
      if (mis) {
        var rs = d.resenas || [];
        mis.innerHTML = rs.length
          ? rs.map(function (x) {
              return '<div class="mf-item"><span><b>' + esc(x.local_nombre || "Local") + "</b>" +
                "<small>" + "★".repeat(Math.max(0, Math.min(5, Number(x.estrellas) || 0))) + " · " +
                esc((x.texto || "").slice(0, 90)) + "</small></span></div>";
            }).join("")
          : '<p class="mf-nota">Todavía no opinaste.</p>';
      }
    });
  }

  /* ── crear tienda ────────────────────────────────────────────────── */
  function crearTienda(ev) {
    if (ev) ev.preventDefault();
    var fallo = document.getElementById("mfTFallo");
    function dios(m) { if (fallo) { fallo.textContent = m; fallo.style.display = "block"; } }
    var nombre = (document.getElementById("mfTNombre") || {}).value || "";
    var rubro = (document.getElementById("mfTRubro") || {}).value || "Minimarket";
    var direccion = (document.getElementById("mfTDir") || {}).value || "";
    var comuna = (document.getElementById("mfTComuna") || {}).value || "";
    var telefono = (document.getElementById("mfTTel") || {}).value || "";
    var horario = (document.getElementById("mfTHorario") || {}).value || "";
    var minimo = Number((document.getElementById("mfTMin") || {}).value) || 0;
    var envio = Number((document.getElementById("mfTEnvio") || {}).value) || 0;
    var lat = Number((document.getElementById("mfTLat") || {}).value) || 0;
    var lon = Number((document.getElementById("mfTLon") || {}).value) || 0;

    nombre = nombre.trim();
    if (nombre.length < 2) return dios("Escribe el nombre del local.");
    if (!lat || !lon || lat < -56 || lat > -17 || lon < -76 || lon > -66) {
      return dios("Falta la ubicación: usa «Usar mi ubicación» o escribe latitud y longitud.");
    }

    api({
      accion: "local_crear",
      local: {
        nombre: nombre, rubro: rubro, direccion: direccion, comuna: comuna,
        telefono: telefono, horario: horario, minimo: minimo, envio: envio,
        entrega: envio > 0 ? ["retiro", "delivery"] : ["retiro"],
        lat: lat, lon: lon, abierto: true,
      },
    }).then(function (r) {
      if (!r.ok) return dios(motivo(r));
      var d = r.d || {};
      S.localNuevo = d;
      pintarExitoTienda(d);
    });
  }

  function pintarExitoTienda(d) {
    var main = document.getElementById("mfMain");
    if (!main) return;
    main.innerHTML = pag({
      kick: "Tienda publicada", titulo: d.nombre || "Tu tienda", atras: "cuenta", ico: false,
      cuerpo:
      '<p class="mf-nota mf-nota--grande">Ya está en la nube y aparece en el mapa.</p>' +
      '<div class="mf-card">' +
      '<div class="mf-resumen" style="border:0;padding:0 0 12px">' +
      '<div><span>ID del local</span><b>' + esc(d.id || "") + "</b></div>" +
      '<div><span>Clave de dueño</span><b style="letter-spacing:.14em;color:var(--mf-lima)">' + esc(d.clave || "") + "</b></div>" +
      "</div>" +
      '<p class="mf-nota">Guarda la clave: es la única vez que se muestra. La necesitas para editar tu tienda.</p>' +
      '<div class="mf-acciones">' +
      '<button class="mf-btn mf-btn--pri" id="mfVerMapa" type="button">Ver en el mapa</button>' +
      '<button class="mf-btn" id="mfCopiarClave" type="button">Copiar clave</button>' +
      '<button class="mf-btn mf-btn--texto" id="mfOtraTienda" type="button">Crear otra</button>' +
      "</div></div>",
    });

    var vm = document.getElementById("mfVerMapa");
    if (vm) vm.onclick = function () {
      cargarLocales().then(function () { ir("mapa"); });
    };
    var cp = document.getElementById("mfCopiarClave");
    if (cp) cp.onclick = function () {
      try {
        navigator.clipboard.writeText(d.clave || "");
        if (UI.toast) UI.toast("Clave copiada");
      } catch (e) { if (UI.toast) UI.toast("No se pudo copiar"); }
    };
    var ot = document.getElementById("mfOtraTienda");
    if (ot) ot.onclick = function () { ir("nueva-tienda"); };
  }

  function cargarMiTienda() {
    var caja = document.getElementById("mfMiTienda");
    if (!caja || !sesion()) { if (caja) caja.innerHTML = ""; return; }
    api({ accion: "local_mio" }).then(function (r) {
      if (!r.ok) { caja.innerHTML = ""; return; }
      var ls = r.d.locales || [];
      if (!ls.length) {
        caja.innerHTML = '<p class="mf-nota">Todavía no tienes un local. ' +
          '<button class="mf-btn mf-btn--sm" type="button" id="mfCrearDesdeCuenta" style="margin-top:8px">Crear mi tienda</button></p>';
        var c = document.getElementById("mfCrearDesdeCuenta");
        if (c) c.onclick = function () { ir("nueva-tienda"); };
        return;
      }
      caja.innerHTML = ls.map(function (l) {
        return '<div class="mf-item"><span><b>' + esc(l.nombre) + "</b>" +
          "<small>" + esc(l.comuna || "") + " · " + (l.abierto === false ? "Cerrado" : "Abierto") +
          " · " + (r.d.pendientes && r.d.pendientes[l.id] ? r.d.pendientes[l.id] + " pedidos por despachar" : "sin pendientes") + "</small></span>" +
          '<span class="mf-paso">' +
          '<button class="mf-btn mf-btn--sm" type="button" data-chat="' + esc(l.id) + '">Mensajes</button>' +
          '<button class="mf-btn mf-btn--sm" type="button" data-estado="' + esc(l.id) + "|" + (l.abierto === false ? "1" : "0") + '">' +
          (l.abierto === false ? "Abrir" : "Cerrar") + "</button></span></div>";
      }).join("");
      caja.querySelectorAll("[data-chat]").forEach(function (b) {
        b.onclick = function () {
          var l = ls.filter(function (x) { return x.id === b.dataset.chat; })[0];
          if (l) abrirChat(l);
        };
      });
      caja.querySelectorAll("[data-estado]").forEach(function (b) {
        b.onclick = function () {
          var p = b.dataset.estado.split("|");
          api({ accion: "local_estado", local_id: p[0], abierto: p[1] === "1" }).then(function (rr) {
            if (UI.toast) UI.toast(rr.ok ? "Local actualizado" : motivo(rr));
            cargarMiTienda();
          });
        };
      });
    });
  }

  function cargarResenasLocal() {
    var caja = document.getElementById("mfResLocalLista");
    if (!caja || !S.tienda) return;
    api({ accion: "resenas_listar", local_id: S.tienda.id, limite: 5 }).then(function (r) {
      if (!r.ok) { caja.innerHTML = ""; return; }
      var cal = r.d.calificacion || {};
      var span = document.getElementById("mfResLocal");
      if (span) span.textContent = cal.n ? (Number(cal.promedio).toFixed(1) + " ★ · " + cal.n) : "sin reseñas";
      var rs = r.d.resenas || [];
      caja.innerHTML = rs.length
        ? rs.slice(0, 3).map(function (x) {
            return '<div class="mf-item"><span><b>' + "★".repeat(Math.max(0, Math.min(5, Number(x.estrellas) || 0))) + "</b>" +
              "<small>" + esc((x.texto || "").slice(0, 110)) + " · " + esc(x.autor || "") + "</small></span></div>";
          }).join("")
        : '<p class="mf-nota">Aún no hay reseñas de este local.</p>';
    });
  }

  /* ── chat con el local ───────────────────────────────────────────── */
  var chatTimer = null;

  function vistaChat() {
    var t = S.chatLocal;
    if (!t) {
      return pag({ kick: "Chat", titulo: "Sin conversación", atras: "inicio", ico: false,
        cuerpo: UI.vacio("Sin chat", "Entra a un local y toca «Chat con el local».") });
    }
    var en = enlaceDeTienda(t.id);
    var candado = en
      ? '<p class="mf-chat__cifrado">' + UI.icono("candado") +
        "<span>Cifrado de extremo a extremo: sólo tú y el local pueden leerlo.</span></p>"
      : "";
    var cuerpo =
      candado +
      '<div class="mf-chat" id="mfChat"><div class="mf-cargando">Cargando…</div></div>' +
      '<form class="mf-chat__form" id="mfChatForm">' +
      '<input id="mfChatTxt" type="text" placeholder="Escribe un mensaje…" maxlength="1000" autocomplete="off">' +
      '<button class="mf-btn mf-btn--pri" type="submit" aria-label="Enviar">Enviar</button>' +
      "</form>";
    return pag({ cls: "mf-pag--chat", kick: "Chat con el local", titulo: t.nombre,
      atras: "catalogo", ico: false, cuerpo: cuerpo });
  }

  function pintarChat() {
    var caja = document.getElementById("mfChat");
    if (!caja || !S.chatLocal) return;
    var en = enlaceDeTienda(S.chatLocal.id);
    var pedido = { accion: "mensajes_listar", local_id: S.chatLocal.id, limite: 60 };
    if (en) pedido.enlace = en.token;

    api(pedido).then(function (r) {
      if (!r.ok) {
        caja.innerHTML = '<p class="mf-nota">El chat no está disponible: ' + esc(motivo(r)) + "</p>";
        return;
      }
      var ms = r.d.mensajes || [];
      if (!ms.length) {
        caja.innerHTML = '<p class="mf-nota">Aún no hay mensajes. Saluda al local.</p>';
        return;
      }
      /* Cada burbuja se descifra por separado: si un mensaje viejo quedó en
         claro (o con otra clave), se muestra igual en vez de romper el hilo. */
      var partes = ms.map(function (m) {
        var mio = m.autor === "cliente";
        if (en && m.cifrado === "aes-gcm" && m.iv) {
          return descifrarChat(en, m.texto, m.iv)
            .then(function (t) { return { m: m, mio: mio, t: t }; })
            .catch(function () { return { m: m, mio: mio, t: "(no se pudo descifrar)" }; });
        }
        return Promise.resolve({ m: m, mio: mio, t: m.texto || "" });
      });
      Promise.all(partes).then(function (lista) {
        caja.innerHTML = lista.map(function (x) {
          return '<div class="mf-burbuja' + (x.mio ? " mf-burbuja--mia" : "") + '">' +
            "<small>" + esc(x.mio ? "Tú" : (x.m.nombre || "Local")) + "</small>" +
            "<p>" + esc(x.t) + "</p></div>";
        }).join("");
        caja.scrollTop = caja.scrollHeight;
      });
    });
  }

  function enviarChat(ev) {
    if (ev) ev.preventDefault();
    var inp = document.getElementById("mfChatTxt");
    var txt = inp ? inp.value.trim() : "";
    if (!txt || !S.chatLocal) return;
    var en = enlaceDeTienda(S.chatLocal.id);
    if (inp) inp.value = "";

    var envio;
    if (en) {
      /* Cifrado en el teléfono: al servidor sólo le llega el sobre. */
      envio = cifrarChat(en, txt).then(function (c) {
        return api({
          accion: "mensaje_enviar", local_id: S.chatLocal.id, enlace: en.token,
          cifrado: c.cifrado, iv: c.iv, texto: c.texto,
        });
      }).catch(function () {
        return { ok: false, d: { error: "No se pudo cifrar el mensaje." } };
      });
    } else {
      envio = Promise.resolve(api({ accion: "mensaje_enviar", local_id: S.chatLocal.id, texto: txt }));
    }

    envio.then(function (r) {
      if (!r.ok) {
        if (UI.toast) UI.toast(motivo(r));
        if (inp) inp.value = txt;
        return;
      }
      pintarChat();
    });
  }

  function abrirChat(t) {
    S.chatLocal = { id: t.id, nombre: t.nombre || "Local" };
    ir("chat");
  }

  function arrancarChat() {
    if (chatTimer) { clearTimeout(chatTimer); chatTimer = null; }
    pintarChat();
    var latir = function () {
      chatTimer = setTimeout(function () {
        if (S.tab !== "chat") return;
        pintarChat();
        latir();
      }, 5000);
    };
    latir();
  }

  /* ── 25 · enlace entre apps y chat cifrado ──────────────────────────
     El enlace empareja esta app con la tienda creada en FORGE CORE STOCK (y
     con la nube). Trae dos cosas:
       · `token`   → credencial acotada a esa tienda (sólo chat y catálogo),
       · `secreto` → clave del chat; nunca sale de los dos teléfonos.
     De ese secreto se deriva, con HKDF-SHA256, una clave AES-GCM. El servidor
     guarda únicamente el sobre cifrado y su IV. */
  var CLAVE_ENLACE = "mf.enlace";
  var CODIGO_ENLACE = /[?&]enlace=([^&#]+)/;

  function b64aBytes(b64) {
    var s = String(b64 || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesAB64(buf) {
    var b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    var s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }

  function b64u(buf) {
    return bytesAB64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function enlaceLeer() {
    try {
      var e = JSON.parse(localStorage.getItem(CLAVE_ENLACE) || "null");
      if (e && e.token && e.secreto && e.local && e.local.id) return e;
    } catch (x) { /* dato viejo o corrupto: se ignora */ }
    return null;
  }

  function enlaceGuardar(e) {
    try { localStorage.setItem(CLAVE_ENLACE, JSON.stringify(e)); } catch (x) {}
    S.enlace = e || null;
  }

  function enlaceBorrar() {
    try { localStorage.removeItem(CLAVE_ENLACE); } catch (x) {}
    S.enlace = null;
    clavesChat = {};
  }

  function enlaceDeTienda(id) {
    return S.enlace && S.enlace.local && String(S.enlace.local.id) === String(id) ? S.enlace : null;
  }

  function codigoDeUrl() {
    try {
      var m = CODIGO_ENLACE.exec(location.search || "");
      if (m) return decodeURIComponent(m[1]);
      if (window.__enlacePendiente) return String(window.__enlacePendiente);
    } catch (e) { /* sin location */ }
    return "";
  }

  var clavesChat = {};

  function claveChat(enlace) {
    var id = String(enlace.local.id);
    if (clavesChat[id]) return clavesChat[id];
    if (!window.crypto || !crypto.subtle) {
      return Promise.reject(new Error("este WebView no tiene WebCrypto"));
    }
    clavesChat[id] = (async function () {
      var base = await crypto.subtle.importKey(
        "raw", b64aBytes(enlace.secreto), "HKDF", false, ["deriveKey"]
      );
      var sal = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("fabrick:" + id));
      return crypto.subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt: sal, info: new TextEncoder().encode("chat-v1") },
        base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
      );
    })();
    return clavesChat[id];
  }

  function cifrarChat(enlace, texto) {
    return claveChat(enlace).then(function (k) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle
        .encrypt({ name: "AES-GCM", iv: iv }, k, new TextEncoder().encode(texto))
        .then(function (buf) {
          return { cifrado: "aes-gcm", iv: b64u(iv), texto: b64u(buf) };
        });
    });
  }

  function descifrarChat(enlace, texto, iv) {
    return claveChat(enlace).then(function (k) {
      return crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64aBytes(iv) }, k, b64aBytes(texto)
      );
    }).then(function (buf) { return new TextDecoder().decode(buf); });
  }

  /* ── pantalla «Conectar con mi tienda» ─────────────────────────────── */

  function vistaConectar() {
    var e = S.enlace;
    if (e) {
      var l = e.local;
      return pag({
        kick: "Enlace", titulo: l.nombre || "Mi tienda", atras: "cuenta", ico: false,
        cuerpo:
          '<div class="mf-enlace-ok">' +
          '<span class="mf-enlace-ok__ico">' + UI.icono("candado") + "</span>" +
          "<div><b>" + esc(l.nombre || "Mi tienda") + "</b>" +
          "<small>" + esc(l.direccion || l.comuna || "conectada") + "</small></div></div>" +
          '<p class="mf-nota">Esta app está conectada con la tienda creada en FORGE CORE STOCK. ' +
          "El chat va cifrado de extremo a extremo: ni la nube puede leerlo.</p>" +
          '<div class="mf-acciones">' +
          '<button class="mf-btn mf-btn--pri" type="button" data-vertienda="' + esc(String(l.id)) + '">Ver en el mapa</button>' +
          '<button class="mf-btn mf-btn--texto" type="button" data-desconectar>Desconectar</button>' +
          "</div>" +
          '<p class="mf-nota mf-nota--chica">Para volver a conectar hace falta un enlace nuevo desde la app maestra.</p>',
      });
    }
    return pag({
      kick: "Enlace", titulo: "Conectar con mi tienda", atras: "cuenta", ico: false,
      cuerpo:
        '<p class="mf-nota mf-nota--grande">En la app <b>FORGE CORE STOCK</b> elige tu tienda y toca ' +
        "«Generar enlace». Escribe acá el código que aparece (E-XXXX-XXXX) y las dos apps quedan unidas.</p>" +
        '<form class="mf-enlace-form" id="mfEnlaceForm">' +
        '<input id="mfEnlaceCodigo" type="text" inputmode="text" autocapitalize="characters" ' +
        'spellcheck="false" autocomplete="off" maxlength="12" placeholder="E-XXXX-XXXX" ' +
        'aria-label="Código del enlace">' +
        '<button class="mf-btn mf-btn--pri" type="submit">Conectar</button>' +
        "</form>" +
        '<div id="mfEnlaceAviso" role="status"></div>' +
        '<div class="mf-enlace-pasos">' +
        "<div><b>1</b><span>Crea la tienda en la app maestra (con su ubicación).</span></div>" +
        "<div><b>2</b><span>Toca «Generar enlace» y copia el código.</span></div>" +
        "<div><b>3</b><span>Escribe el código acá. El mapa se centra en tu tienda.</span></div>" +
        "</div>" +
        '<p class="mf-nota mf-nota--chica">El enlace sirve una sola vez y caduca a los 10 minutos. ' +
        "Si se vence, genera otro.</p>",
    });
  }

  function cansar(mensaje, malo) {
    var av = document.getElementById("mfEnlaceAviso");
    if (!av) { if (UI.toast) UI.toast(mensaje); return; }
    av.innerHTML = '<p class="' + (malo ? "mf-error" : "mf-nota") + '">' + esc(mensaje) + "</p>";
  }

  function canjearEnlace(codigo) {
    var c = String(codigo || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length < 5) { cansar("El código tiene 8 caracteres: E-XXXX-XXXX.", true); return Promise.resolve(false); }
    cansar("Conectando con tu tienda…");
    var yo = (sesion() || {}).usuario || {};
    return api({
      accion: "enlace_canjear", codigo: c, plataforma: "merca",
      nombre: yo.nombre || yo.email || "Cliente",
    }).then(function (r) {
      if (!r.ok) {
        cansar(motivo(r), true);
        return false;
      }
      var d = r.d || {};
      enlaceGuardar({
        token: d.enlace.token,
        secreto: d.enlace.secreto,
        desde: Date.now(),
        local: d.local,
      });
      /* La tienda puede no estar todavía en la lista cargada: se agrega para
         que el mapa tenga su pin en cuanto se abra. */
      var ya = S.locales.some(function (x) { return String(x.id) === String(d.local.id); });
      if (!ya) S.locales.push(d.local);
      if (UI.toast) UI.toast("Conectado con " + (d.local.nombre || "tu tienda"));
      ir("mapa");
      setTimeout(function () {
        if (mapaActivo && mapaActivo.seleccionar) mapaActivo.seleccionar(d.local.id);
      }, 800);
      return true;
    });
  }

  function engancharConectar() {
    var form = document.getElementById("mfEnlaceForm");
    if (form) {
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var inp = document.getElementById("mfEnlaceCodigo");
        canjearEnlace(inp ? inp.value : "");
      };
      var inp = document.getElementById("mfEnlaceCodigo");
      if (inp) {
        try { inp.focus(); } catch (e) {}
      }
    }
    var desconectar = document.querySelector("[data-desconectar]");
    if (desconectar) {
      desconectar.onclick = function () {
        if (!window.confirm("¿Desconectar esta app de la tienda? El chat cifrado dejará de abrirse.")) return;
        enlaceBorrar();
        if (UI.toast) UI.toast("Desconectada");
        ir("cuenta");
      };
    }
    document.querySelectorAll("[data-vertienda]").forEach(function (b) {
      b.onclick = function () {
        ir("mapa");
        setTimeout(function () {
          if (mapaActivo && mapaActivo.seleccionar) mapaActivo.seleccionar(b.dataset.vertienda);
        }, 600);
      };
    });
    document.querySelectorAll("[data-conectar]").forEach(function (b) {
      b.onclick = function () { ir("conectar"); };
    });
  }

  /* ── mapa y 3D ────────────────────────────────────────────────────── */

  /* La ficha del local vive dentro de #mfMapa, que tiene `isolation: isolate`;
     un selector interno no alcanza a las tarjetas, que son hermanas. Por eso
     el estado se marca en la página. */
  function marcarFicha(on) {
    var mapa = document.getElementById("mfMapa");
    var pg = mapa && mapa.closest ? mapa.closest(".mf-pag") : null;
    if (pg) pg.classList.toggle("mf-mapa--ficha", !!on);
  }

  function montarMapa() {
    var cont = document.getElementById("mfMapa");
    if (!cont || !window.MercaMapa) return;

    if (mapaVivo && mapaVivo.cont && mapaVivo.api) {
      /* Ya hay un mapa pintado: se reinserta en el hueco de esta página. */
      if (mapaVivo.cont !== cont && cont.parentNode) {
        cont.parentNode.replaceChild(mapaVivo.cont, cont);
      }
      mapaActivo = mapaVivo.api;
      if (mapaActivo.setLocales) mapaActivo.setLocales(S.locales);
      if (mapaActivo.mostrar) mapaActivo.mostrar();
      return;
    }

    mapaActivo = MercaMapa.montar(cont, {
      locales: S.locales,
      ubicacion: S.ubicacion,
      alElegir: function (l) {
        /* El canvas avisa con `null` cuando se toca el mapa sin pin: no es
           un local, sólo se cierra la ficha. */
        marcarFicha(!!l);
      },
      alVerCatalogo: function (l) { abrirTienda(l.id); },
      /* Navegando: la hoja y la ficha ceden el sitio al panel de recorrido.
         La clase va en la PÁGINA, no en #mfMapa: el mapa tiene
         `isolation: isolate` (contexto de apilado propio), así que un
         selector dentro de él no alcanza a la hoja, que es su hermana. */
      alNavegar: function (on) {
        var pg = cont.closest ? cont.closest(".mf-pag") : null;
        (pg || cont).classList.toggle("mf-mapa--nav", !!on);
      },
      alSinUbicacion: function () {
        if (UI.toast) {
          UI.toast("Activa tu ubicación para calcular la ruta");
        }
      },
    });
    if (mapaActivo && mapaActivo.contenedor) {
      mapaVivo = { cont: mapaActivo.contenedor, api: mapaActivo };
    }
  }

  /* El visor 3D es el de la nube (tienda3d.js): un súper caminable a pantalla
     completa. Se abre sobre la app y comparte el carrito. */
  function abrir3D() {
    if (!window.Tienda3D || !S.tienda) {
      if (UI.toast) UI.toast("El visor 3D no está disponible");
      return;
    }
    S.vista3d = true;
    document.body.classList.add("en-tienda");
    try {
      Tienda3D.ponerTienda(S.productos, S.tienda, "merca");
      Tienda3D.abrir();
    } catch (e) {
      reportar("abrir3D", e);
      cerrar3D();
    }
  }

  function cerrar3D() {
    try { if (window.Tienda3D && Tienda3D.cerrar) Tienda3D.cerrar(); } catch (e) {}
    document.body.classList.remove("en-tienda");
    S.vista3d = false;
    pintar();
  }

  /* ── compra ───────────────────────────────────────────────────────── */
  function datosCliente() {
    var s = sesion();
    var u = (s && s.usuario) || {};
    var guardado = {};
    try { guardado = JSON.parse(localStorage.getItem("mf.cliente") || "{}"); } catch (e) {}
    return {
      nombre: guardado.nombre || u.nombre || "",
      telefono: guardado.telefono || u.telefono || "",
      comuna: guardado.comuna || "",
      direccion: guardado.direccion || "",
    };
  }

  function pintarCompra() {
    var main = document.getElementById("mfMain");
    if (!main) return;
    destruirVisores();
    var c = carritoTotal();
    var t = S.locales.filter(function (x) { return x.id === c.local_id; })[0] || S.tienda;
    if (!Object.keys(c.items).length || !t) { S.vista = "app"; return pintar(); }
    S.tienda = t;
    if (!S.idem) S.idem = "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

    var cli = datosCliente();
    var entregas = t.entrega && t.entrega.length ? t.entrega : ["retiro"];
    var puedeDelivery = entregas.indexOf("delivery") >= 0;
    var envio = puedeDelivery ? Number(t.envio) || 0 : 0;
    var total = c.total + envio;

    pintarTabs();
    main.innerHTML = pag({
      kick: "Compra", titulo: "Datos de envío y pago", atras: "carrito", ico: false,
      cuerpo:
      '<p class="mf-nota mf-nota--grande">' + esc(t.nombre) +
      (t.direccion ? " · " + esc(t.direccion) : "") + "</p>" +

      '<form id="mfForm" novalidate>' +
      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Nombre y apellido</span>' +
      '<input id="mfNombre" type="text" autocomplete="name" value="' + esc(cli.nombre) + '" required></label>' +
      '<label class="mf-campo"><span>Teléfono (WhatsApp)</span>' +
      '<input id="mfTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="+56 9 1234 5678" value="' + esc(cli.telefono) + '" required></label>' +
      '<label class="mf-campo"><span>Entrega</span><select id="mfEntrega">' +
      '<option value="retiro">Retiro en el local</option>' +
      (puedeDelivery ? '<option value="delivery">Delivery' + (envio ? " (+ " + clp(envio) + ")" : "") + "</option>" : "") +
      "</select></label>" +
      "</div>" +

      '<div class="mf-grupo"' + (puedeDelivery ? "" : " hidden") + ' id="mfDirCaja">' +
      '<label class="mf-campo"><span>Calle y número</span>' +
      '<input id="mfDir" type="text" autocomplete="street-address" value="' + esc(cli.direccion) + '"></label>' +
      '<label class="mf-campo"><span>Comuna</span>' +
      '<input id="mfComuna" type="text" autocomplete="address-level2" value="' + esc(cli.comuna || t.comuna) + '"></label>' +
      '<label class="mf-campo"><span>Referencia (opcional)</span>' +
      '<input id="mfRef" type="text" placeholder="Ej: portón verde, casa 12"></label>' +
      "</div>" +

      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Pago</span><select id="mfPago">' +
      '<option value="efectivo">Efectivo</option>' +
      '<option value="transferencia">Transferencia bancaria</option>' +
      "</select></label>" +
      "</div>" +

      '<div class="mf-grupo" id="mfEfectivoCaja">' +
      '<label class="mf-campo"><span>¿Con cuánto pagas?</span>' +
      '<input id="mfPagoCon" type="number" inputmode="numeric" min="0" step="100" placeholder="' + Math.ceil(total) + '"></label>' +
      "</div>" +
      '<p class="mf-nota" id="mfVuelto" aria-live="polite"></p>' +

      '<div class="mf-grupo">' +
      '<label class="mf-campo"><span>Nota para el local (opcional)</span>' +
      '<input id="mfNota" type="text" maxlength="300" placeholder="Ej: tocar el timbre dos veces"></label>' +
      "</div>" +

      '<div class="mf-resumen">' +
      "<div><span>Subtotal</span><b>" + clp(c.total) + "</b></div>" +
      (envio ? "<div><span>Envío</span><b>" + clp(envio) + "</b></div>" : "") +
      '<div class="mf-resumen__total"><span>Total</span><b>' + clp(total) + "</b></div>" +
      "</div>" +

      '<p class="mf-error" id="mfFallo" role="alert" style="display:none"></p>' +
      '<div class="mf-acciones">' +
      '<button class="mf-btn mf-btn--pri" id="mfConfirmar" type="submit">Confirmar pedido</button>' +
      '<button class="mf-btn mf-btn--texto" id="mfVolver" type="button">Volver al carrito</button>' +
      "</div>" +
      '<p class="mf-nota">El pedido queda registrado y se avisa al local por WhatsApp con el código y la clave de entrega.</p>' +
      "</form>",
    });

    engancharCompra(t, c, envio);
  }

  function engancharCompra(t, c, envio) {
    var selEntrega = document.getElementById("mfEntrega");
    var selPago = document.getElementById("mfPago");
    var cajaDir = document.getElementById("mfDirCaja");
    var cajaEf = document.getElementById("mfEfectivoCaja");
    var pagoCon = document.getElementById("mfPagoCon");
    var vuelto = document.getElementById("mfVuelto");

    function totalActual() {
      return c.total + (selEntrega && selEntrega.value === "delivery" ? envio : 0);
    }
    function refrescar() {
      if (cajaDir) cajaDir.hidden = !selEntrega || selEntrega.value !== "delivery";
      if (cajaEf) cajaEf.hidden = !selPago || selPago.value !== "efectivo";
      if (vuelto && pagoCon) {
        var dado = Number(pagoCon.value) || 0;
        var tot = totalActual();
        vuelto.textContent = dado <= 0 ? "" :
          dado < tot ? "Faltan " + clp(tot - dado) : "Vuelto: " + clp(dado - tot);
      }
    }
    if (selEntrega) selEntrega.onchange = refrescar;
    if (selPago) selPago.onchange = refrescar;
    if (pagoCon) pagoCon.oninput = refrescar;
    refrescar();

    var volver = document.getElementById("mfVolver");
    if (volver) volver.onclick = function () { S.vista = "app"; ir("carrito"); };

    var form = document.getElementById("mfForm");
    if (form) form.onsubmit = function (ev) {
      ev.preventDefault();
      confirmarPedido(t, c, envio);
    };
  }

  function confirmarPedido(t, c, envio) {
    if (S.enviando) return;
    var fallo = document.getElementById("mfFallo");
    var btn = document.getElementById("mfConfirmar");

    function dios(msg) { if (fallo) { fallo.textContent = msg; fallo.style.display = "block"; } }

    var nombre = (document.getElementById("mfNombre") || {}).value || "";
    var telefono = (document.getElementById("mfTel") || {}).value || "";
    var entrega = (document.getElementById("mfEntrega") || {}).value || "retiro";
    var direccion = (document.getElementById("mfDir") || {}).value || "";
    var comuna = (document.getElementById("mfComuna") || {}).value || "";
    var referencia = (document.getElementById("mfRef") || {}).value || "";
    var pago = (document.getElementById("mfPago") || {}).value || "efectivo";
    var pagoCon = Number((document.getElementById("mfPagoCon") || {}).value) || 0;
    var nota = (document.getElementById("mfNota") || {}).value || "";

    nombre = nombre.trim(); telefono = telefono.trim();
    direccion = direccion.trim(); comuna = comuna.trim(); referencia = referencia.trim();

    if (nombre.length < 2) return dios("Escribe tu nombre.");
    if (telefono.replace(/\D/g, "").length < 8) return dios("Escribe un teléfono válido (8 dígitos o más).");
    if (entrega === "delivery") {
      if (direccion.length < 5) return dios("Falta la calle y el número para el delivery.");
      if (comuna.length < 2) return dios("Falta la comuna para el delivery.");
    }
    var total = c.total + (entrega === "delivery" ? envio : 0);
    if (pago === "efectivo" && pagoCon && pagoCon < total) return dios("El efectivo no alcanza: faltan " + clp(total - pagoCon) + ".");
    if (t.minimo && c.total < t.minimo) return dios("El mínimo del local es " + clp(t.minimo) + ".");

    try {
      localStorage.setItem("mf.cliente", JSON.stringify({
        nombre: nombre, telefono: telefono, comuna: comuna, direccion: direccion,
      }));
    } catch (e) {}

    S.enviando = true;
    if (btn) { btn.disabled = true; btn.textContent = "Registrando pedido…"; }
    if (fallo) fallo.style.display = "none";

    api({
      accion: "pedido_crear",
      local_id: t.id,
      cliente: nombre,
      telefono: telefono,
      entrega: entrega,
      direccion: direccion,
      comuna_entrega: comuna,
      referencia_entrega: referencia,
      metodo_pago: pago,
      pago_con: pago === "efectivo" ? pagoCon : 0,
      nota: nota,
      idempotencia: S.idem,
      items: itemsDelCarrito().map(function (i) {
        return { sku: i.sku, nombre: i.nombre, precio: i.precio, cantidad: i.cantidad };
      }),
    }).then(function (r) {
      S.enviando = false;
      if (btn) { btn.disabled = false; btn.textContent = "Confirmar pedido"; }
      if (!r.ok) {
        dios(motivo(r));
        if (r.status === 0 || (r.d && r.d.codigo === "SIN_RED")) {
          if (fallo) {
            fallo.innerHTML = esc(motivo(r)) +
              ' <button class="mf-btn mf-btn--texto mf-btn--sm" type="button" id="mfSinRed">Avisar por WhatsApp igual</button>';
            var b = document.getElementById("mfSinRed");
            if (b) b.onclick = function () {
              abrirWhatsApp({
                tienda: t.nombre, telefonoLocal: t.telefono, codigo: "sin registrar",
                nombre: nombre, telefono: telefono, entrega: entrega, direccion: direccion,
                comuna: comuna, referencia: referencia, pago: pago, pagoCon: pagoCon,
                items: itemsDelCarrito(), subtotal: c.total, envio: envio, total: total,
                ahorro: 0, nota: nota,
              });
            };
          }
        }
        return;
      }

      var d = r.d || {};
      var pedido = {
        tienda: t.nombre, comuna: t.comuna, telefonoLocal: t.telefono,
        codigo: d.codigo || "", clave: d.clave_entrega || "", verificacion: d.verificacion || "",
        nombre: nombre, telefono: telefono, entrega: entrega,
        direccion: direccion, comuna: comuna, referencia: referencia,
        pago: pago, pagoCon: pagoCon, vuelto: Number(d.vuelto) || 0,
        nota: nota, items: itemsDelCarrito(),
        subtotal: Number(d.subtotal) || c.total,
        envio: Number(d.envio) || (entrega === "delivery" ? envio : 0),
        total: Number(d.total) || total,
        ahorro: Number(d.ahorro) || 0,
        seguimiento: d.seguimiento || "",
      };
      carritoLimpiar();
      S.ultimo = pedido;
      S.vista = "exito";
      S.idem = "";
      try { history.pushState({ v: "exito" }, ""); } catch (e) {}
      pintarExito();
    });
  }

  function pintarExito() {
    var main = document.getElementById("mfMain");
    if (!main) return;
    destruirVisores();
    var d = S.ultimo;
    if (!d) { S.vista = "app"; return pintar(); }

    main.innerHTML = pag({
      kick: "Pedido registrado", titulo: d.codigo, atras: "inicio", ico: false,
      cuerpo:
      '<p class="mf-nota mf-nota--grande">' + esc(d.tienda) + " · " + clp(d.total) + "</p>" +

      '<div class="mf-card">' +
      '<div class="mf-resumen" style="border:0;padding:0 0 12px">' +
      (d.clave ? '<div><span>Clave de entrega</span><b style="letter-spacing:.14em;font-size:17px;color:var(--mf-lima)">' + esc(d.clave) + "</b></div>" : "") +
      '<div><span>Entrega</span><b>' + (d.entrega === "delivery" ? "Delivery" : "Retiro") + "</b></div>" +
      '<div><span>Pago</span><b>' + (d.pago === "transferencia" ? "Transferencia" : "Efectivo") +
      (d.vuelto ? " · vuelto " + clp(d.vuelto) : "") + "</b></div>" +
      "</div>" +
      '<div class="mf-resumen__total" style="padding:0;border:0"><span>Total</span><b>' + clp(d.total) + "</b></div>" +
      "</div>" +

      '<p class="mf-nota">Envía el pedido por WhatsApp: el local confirma el envío y el pago por ese chat.</p>' +
      '<div class="mf-acciones">' +
      '<button class="mf-btn mf-btn--pri" id="mfWa" type="button">Enviar por WhatsApp</button>' +
      '<button class="mf-btn" id="mfPdf" type="button">Boleta PDF</button>' +
      '<button class="mf-btn" id="mfWaLocal" type="button">Escribir al local</button>' +
      '<button class="mf-btn mf-btn--texto" id="mfOtra" type="button">Volver a la tienda</button>' +
      "</div>",
    });

    var wa = document.getElementById("mfWa");
    if (wa) wa.onclick = function () { abrirWhatsApp(d); };
    var wl = document.getElementById("mfWaLocal");
    if (wl && S.tienda) wl.onclick = function () { abrirChat(S.tienda); };
    var pdf = document.getElementById("mfPdf");
    if (pdf) pdf.onclick = function () { compartirBoleta(d); };
    var otra = document.getElementById("mfOtra");
    if (otra) otra.onclick = function () { S.vista = "app"; ir("inicio"); };
  }

  /* ── eventos ──────────────────────────────────────────────────────── */
  /* Hoja inferior del mapa: se puede arrastrar. Sigue el dedo 1:1, con
     resistencia en los extremos (rubber band) y al soltar proyecta la
     velocidad para abrirse o cerrarse de un golpe. */

  /* El encabezado gana su hairline cuando el cuerpo hace scroll. */
  function vigilarScroll() {
    var pag = document.querySelector(".mf-pag");
    if (!pag) return;
    var top = pag.querySelector(".mf-pag__top");
    var cuerpo = pag.querySelector(".mf-pag__cuerpo");
    if (!top || !cuerpo) return;
    cuerpo.addEventListener("scroll", function () {
      top.classList.toggle("mf-pag__top--sombra", cuerpo.scrollTop > 4);
    }, { passive: true });
  }

  function enganchar() {
    engancharConectar();
    document.querySelectorAll("[data-volver]").forEach(function (b) {
      b.onclick = function () { S.vista = "app"; ir(b.dataset.volver); };
    });
    document.querySelectorAll("[data-ir]").forEach(function (b) {
      b.onclick = function () { S.vista = "app"; ir(b.dataset.ir); };
    });
    document.querySelectorAll("[data-ubi]").forEach(function (b) {
      b.onclick = pedirUbicacion;
    });
    var cards = document.getElementById("mfCards");
    var pill = document.getElementById("mfCardsPill");
    if (cards) {
      var plegar = function (off) {
        cards.classList.toggle("mf-cards--off", !!off);
        if (pill) pill.classList.toggle("mf-cards-pill--on", !!off);
      };
      var x = cards.querySelector("[data-cards-cerrar]");
      if (x) x.onclick = function () { plegar(true); };
      if (pill) pill.onclick = function () { plegar(false); };

      document.querySelectorAll("[data-tienda-mapa]").forEach(function (b) {
        b.onclick = function () {
          var id = b.dataset.tiendaMapa;
          if (!mapaActivo || !mapaActivo.seleccionar) return;
          document.querySelectorAll(".mf-mcard.sel").forEach(function (o) {
            if (o !== b) o.classList.remove("sel");
          });
          b.classList.add("sel");
          mapaActivo.seleccionar(id);
        };
      });

      /* El carrusel se pega a la tarjeta activa cuando eliges desde el mapa.
         El escucha se registra una sola vez: `enganchar` corre en cada render
         y si no, se acumularían listeners sobre tarjetas ya destruidas. */
      if (window.addEventListener && !S._mfLocal) {
        S._mfLocal = true;
        window.addEventListener("mf:local", function (ev) {
          var id = ev.detail && ev.detail.id;
          var cont = document.getElementById("mfCards");
          if (!id || !cont) return;
          var b = cont.querySelector('[data-tienda-mapa="' + id + '"]');
          if (!b) return;
          document.querySelectorAll(".mf-mcard.sel").forEach(function (o) { o.classList.remove("sel"); });
          b.classList.add("sel");
          try { b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch (e) {}
        });
      }
    }

    document.querySelectorAll("[data-tienda]").forEach(function (b) {
      if (b.tagName === "BUTTON" && b.classList.contains("mf-item")) {
        b.onclick = function () { abrirTienda(b.dataset.tienda); };
      } else if (b.classList.contains("mf-card--tienda")) {
        b.onclick = function (ev) {
          if (ev.target.closest("button")) return;
          abrirTienda(b.dataset.tienda);
        };
        b.onkeydown = function (ev) {
          if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrirTienda(b.dataset.tienda); }
        };
      }
    });

    document.querySelectorAll("[data-agregar]").forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var sku = b.dataset.agregar;
        var p = S.productos.filter(function (x) { return (x.sku || x.codigo) === sku; })[0];
        if (p && S.tienda) { carritoAgregar(p, S.tienda); pintarBadge(); }
      };
    });

    document.querySelectorAll("[data-mas]").forEach(function (b) {
      if (b.closest(".mf-mapa")) return;
      b.onclick = function () { carritoCambiar(b.dataset.mas, 1); };
    });
    document.querySelectorAll("[data-menos]").forEach(function (b) {
      b.onclick = function () { carritoCambiar(b.dataset.menos, -1); };
    });

    document.querySelectorAll("[data-cat]").forEach(function (b) {
      b.onclick = function () {
        S.cat = b.dataset.cat || "";
        var lista = document.getElementById("mfLista");
        var cuenta = document.getElementById("mfCuenta");
        if (lista) lista.innerHTML = listaProductos();
        if (cuenta) cuenta.textContent = filtrados().length + " de " + S.productos.length + " productos";
        document.querySelectorAll("[data-cat]").forEach(function (x) {
          if ((x.dataset.cat || "") === S.cat) x.setAttribute("aria-pressed", "true");
          else x.removeAttribute("aria-pressed");
        });
        engancharLista();
      };
    });

    var q = document.getElementById("mfQ");
    if (q) {
      q.oninput = function () {
        S.q = q.value;
        var lista = document.getElementById("mfLista");
        var cuenta = document.getElementById("mfCuenta");
        if (lista) lista.innerHTML = listaProductos();
        if (cuenta) cuenta.textContent = filtrados().length + " de " + S.productos.length + " productos";
        engancharLista();
      };
    }

    document.querySelectorAll("[data-vista]").forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.vista === "3d") { abrir3D(); return; }
        if (S.vistaCatalogo !== "lista") { S.vistaCatalogo = "lista"; pintar(); }
      };
    });

    var comprar = document.getElementById("mfComprar");
    if (comprar) comprar.onclick = function () {
      S.vista = "compra";
      try { history.pushState({ v: "compra" }, ""); } catch (e) {}
      pintarCompra();
    };

    var vaciar = document.getElementById("mfVaciar");
    if (vaciar) vaciar.onclick = function () { carritoLimpiar(); pintar(); };

    var salir = document.getElementById("mfSalir");
    if (salir) salir.onclick = function () {
      if (window.MercaAuth && MercaAuth.salir) MercaAuth.salir();
      else try { localStorage.removeItem("fcore.nube"); } catch (e) {}
      pintar();
    };

    var entrar = document.getElementById("mfEntrar");
    if (entrar) entrar.onclick = function () {
      if (window.MercaAuth && MercaAuth.montar) {
        MercaAuth.montar(document.getElementById("mfAuth"), { alEntrar: function () { pintar(); } });
      }
    };

    var chatLocal = document.getElementById("mfChatLocal");
    if (chatLocal && S.tienda) chatLocal.onclick = function () { abrirChat(S.tienda); };

    var irFav = document.getElementById("mfIrFavoritos");
    if (irFav) irFav.onclick = function () { ir("favoritos"); };
    var irRes = document.getElementById("mfIrResenas");
    if (irRes) irRes.onclick = function () { ir("resenas"); };
    var irT = document.getElementById("mfIrTienda");
    if (irT) irT.onclick = function () { ir("nueva-tienda"); };

    var gps = document.getElementById("mfTGps");
    if (gps) gps.onclick = function () {
      if (!navigator.geolocation) { if (UI.toast) UI.toast("Sin GPS en este equipo"); return; }
      if (UI.toast) UI.toast("Buscando tu ubicación…");
      navigator.geolocation.getCurrentPosition(function (pos) {
        var la = document.getElementById("mfTLat");
        var lo = document.getElementById("mfTLon");
        if (la) la.value = pos.coords.latitude.toFixed(6);
        if (lo) lo.value = pos.coords.longitude.toFixed(6);
        if (UI.toast) UI.toast("Ubicación lista");
      }, function () { if (UI.toast) UI.toast("No pudimos obtener tu ubicación"); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    };

    var formChat = document.getElementById("mfChatForm");
    if (formChat) formChat.onsubmit = enviarChat;

    var formT = document.getElementById("mfFormTienda");
    if (formT) formT.onsubmit = crearTienda;
    var volverT = document.getElementById("mfTVolver");
    if (volverT) volverT.onclick = function () { ir("cuenta"); };

    if (S.tab === "cuenta" && sesion()) { cargarPedidos(); cargarMiTienda(); }
    if (S.tab === "favoritos" && sesion()) cargarFavoritos();
    if (S.tab === "resenas" && sesion()) cargarResenas();
    if (S.tab === "catalogo") cargarResenasLocal();
    if (S.tab === "chat") arrancarChat();
    else if (chatTimer) { clearTimeout(chatTimer); chatTimer = null; }
  }

  function engancharLista() {
    document.querySelectorAll("[data-agregar]").forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var sku = b.dataset.agregar;
        var p = S.productos.filter(function (x) { return (x.sku || x.codigo) === sku; })[0];
        if (p && S.tienda) { carritoAgregar(p, S.tienda); pintarBadge(); }
      };
    });
  }

  /* ── puente con el visor 3D de la nube ──────────────────────────────
     tienda3d.js pide estos dos métodos para enganchar su carrito al de la
     app: agregar desde el visor y el resumen que muestra la barra. */
  function instalarPuentePlacer() {
    window.Placer = window.Placer || {};
    window.Placer.agregarDesdeVisor = function (p, tienda) {
      carritoAgregar(p, tienda || S.tienda);
      pintarBadge();
    };
    window.Placer.resumenDeLocal = function () {
      var c = carritoTotal();
      return { lineas: Object.keys(c.items).length, unidades: c.unidades, total: c.total };
    };
  }

  function engancharVisor() {
    var salir = document.getElementById("t3dSalir");
    if (salir) salir.onclick = function () { cerrar3D(); };
    var carrito = document.getElementById("t3dCarrito");
    if (carrito) carrito.onclick = function () {
      cerrar3D();
      setTimeout(function () { ir("carrito"); }, 60);
    };
  }

  /* ── arranque ─────────────────────────────────────────────────────── */
  function arrancarInterfaz() {
    instalarPuentePlacer();
    engancharVisor();
    if (window.MercaAuth && MercaAuth.montar) {
      MercaAuth.montar(document.getElementById("mfAuth"), {
        alEntrar: function () {
          try { pintar(); cargarLocales(); } catch (e) { reportar("alEntrar", e); }
        },
      });
    }
    document.querySelectorAll(".mf-tab").forEach(function (b) {
      b.onclick = function () { ir(b.dataset.tab); };
    });

    pintar();
    cargarLocales();
  }

  function iniciar() {
    S.enlace = enlaceLeer();
    try { arrancarInterfaz(); } catch (e) { reportar("iniciar", e); }

    /* `merca://enlace/E-XXXX-XXXX` (Android) o `?enlace=` (nube): se abre la
       pantalla de conexión y se canjea sin que el usuario copie nada. */
    var codigo = codigoDeUrl();
    if (codigo) {
      S.tab = "conectar";
      try { pintar(); } catch (e) { reportar("enlace", e); }
      setTimeout(function () { canjearEnlace(codigo); }, 80);
    }
  }

  window.MercaApp = {
    iniciar: iniciar, cargar: cargarLocales, ir: ir, estado: S,
    canjearEnlace: canjearEnlace, enlace: enlaceLeer,
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();