/* ==========================================================================
   FabrickStore · LÓGICA DE LA APP
   --------------------------------------------------------------------------
   Router de pantallas + estado (carrito y favoritos en localStorage) +
   render del catálogo (data.js). La interfaz es la misma en Android e iOS:
   este archivo no sabe nada del sistema operativo; cada pantalla es una
   <section id="v-*"> y este módulo solo decide cuál se ve.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var eur = function (n) { return "€" + Number(n || 0).toFixed(2); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* ── Iconos de trazo (estilo Lucide / Rust UI Icons, 24×24) ───────────── */
  var ICO = {
    casa: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
    bolsa: '<path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    corazon: '<path d="M12 20.5S3.5 15.5 3.5 9.3A4.6 4.6 0 0 1 8.1 4.7c1.6 0 3.1.9 3.9 2.2a4.6 4.6 0 0 1 3.9-2.2 4.6 4.6 0 0 1 4.6 4.6c0 6.2-8.5 11.2-8.5 11.2Z"/>',
    carro: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h2.2l2.2 12.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.3L21 7H5"/>',
    usuario: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"/>',
    campana: '<path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z"/><path d="M10 19a2.2 2.2 0 0 0 4 0"/>',
    buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-3.8-3.8"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>',
    atras: '<path d="m14.5 5-6.5 7 6.5 7"/>',
    flecha: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
    compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4"/>',
    basura: '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
    escudo: '<path d="M12 3 5 5.8v5.4c0 4.4 2.9 7.5 7 9.3 4.1-1.8 7-4.9 7-9.3V5.8Z"/><path d="m9 11.5 2.2 2.2L15.5 9"/>',
    camion: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18.5" r="1.7"/><circle cx="17" cy="18.5" r="1.7"/>',
    tarjeta: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    audifonos: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.8"/><rect x="17" y="13" width="4" height="7" rx="1.8"/><path d="M19 20a3 3 0 0 1-3 2h-3"/>',
    telefono: '<path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 3 6.2 2 2 0 0 1 5 4Z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17" cy="7" r="0.6" fill="currentColor"/>',
    correo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    pin: '<path d="M12 21s-6.5-5.3-6.5-10.3A6.5 6.5 0 0 1 12 4.2a6.5 6.5 0 0 1 6.5 6.5C18.5 15.7 12 21 12 21Z"/><circle cx="12" cy="10.7" r="2.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    rejilla: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'
  };
  function ico(nombre, tam) {
    var d = ICO[nombre];
    if (!d) return "";
    var t = tam || 22;
    return '<svg class="fs-ico" viewBox="0 0 24 24" width="' + t + '" height="' + t +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  }
  $$("[data-ico]").forEach(function (el) {
    el.innerHTML = ico(el.dataset.ico, Number(el.dataset.icoTam || 22));
  });

  /* ── Estado ────────────────────────────────────────────────────────────── */
  var leerLS = function (k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  };
  var guardarLS = function (k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privado */ }
  };

  var S = {
    vista: "splash",
    historial: [],
    favs: leerLS("fs_favs_v1", []),
    cart: leerLS("fs_cart_v1", []),
    marca: "All",
    cat: "",
    texto: "",
    det: null
  };

  function prod(id) {
    for (var i = 0; i < FS_DATA.productos.length; i++) {
      if (FS_DATA.productos[i].id === id) return FS_DATA.productos[i];
    }
    return null;
  }
  function esFav(id) { return S.favs.indexOf(id) >= 0; }

  /* ── Toast ─────────────────────────────────────────────────────────────── */
  var toastTimer = null;
  function toast(texto) {
    var t = $("#fsToast");
    if (!t) return;
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("visible"); }, 2400);
  }

  /* ── Router de pantallas ───────────────────────────────────────────────── */
  var NAV_DE_VISTA = {
    home: "home", categorias: "categorias", favoritos: "favoritos",
    carrito: "carrito", nosotros: "nosotros", contacto: "nosotros"
  };
  function show(vista, direccion) {
    S.vista = vista;
    $$(".fs-vista").forEach(function (sec) {
      var esEsta = sec.id === "v-" + vista;
      sec.classList.toggle("activa", esEsta);
      sec.classList.remove("entra", "atras");
      if (esEsta && direccion) {
        // Fuerza reflow para reiniciar la animación de entrada si ya estaba.
        void sec.offsetWidth;
        sec.classList.add(direccion > 0 ? "entra" : "atras");
      }
    });
    var nav = $("#fsNav");
    if (nav) {
      nav.hidden = (vista === "splash" || vista === "producto");
      $$("#fsNav [data-nav]").forEach(function (b) {
        b.classList.toggle("activo", NAV_DE_VISTA[vista] === b.dataset.nav);
      });
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  function ir(vista) {
    if (vista === S.vista) return;
    S.historial.push(S.vista);
    show(vista, 1);
  }
  function atras() {
    if (S.historial.length) {
      show(S.historial.pop(), -1);
      return true;
    }
    if (S.vista !== "splash" && S.vista !== "home") {
      show("home", -1);
      return true;
    }
    return false;
  }
  window.FS = { back: atras, ir: ir };

  /* ── Tarjetas de producto ──────────────────────────────────────────────── */
  function marcarUnaVez(el) {
    if (!el) return;
    if (el.dataset.animado) { el.classList.add("sin-anim"); return; }
    el.dataset.animado = "1";
    setTimeout(function () { el.classList.add("sin-anim"); }, 1100);
  }

  function cardHtml(p, i) {
    var cw = p.colorways[0];
    var fav = esFav(p.id);
    return '<article class="fs-card-prod" style="--i:' + (i || 0) + '">' +
      '<div class="fs-card-prod__foto" style="background:' + cw.bg + '">' +
        '<button type="button" data-fav="' + p.id + '" class="fs-icon-btn fs-card-prod__fav' + (fav ? " marcado" : "") +
          '" aria-label="Marcar favorito">' + ico("corazon", 18) + "</button>" +
        '<button type="button" data-open="' + p.id + '" aria-label="Ver ' + esc(p.nombre) + '" style="background:none;border:0;padding:0;width:100%">' +
          FS_ZAPATO(p, 0) + "</button>" +
      "</div>" +
      '<div class="fs-card-prod__datos">' +
        '<div class="fs-card-prod__nombre">' + esc(p.nombre) + "</div>" +
        '<div class="fs-card-prod__precio num">' + eur(p.precio) + "</div>" +
      "</div>" +
      "</article>";
  }

  function pintarHome() {
    var trend = ["af1", "nb530"].map(prod).filter(Boolean);
    $("#homeTrend").innerHTML = trend.map(function (p, i) { return cardHtml(p, i); }).join("");

    var lista = FS_DATA.productos.filter(function (p) {
      if (S.marca !== "All" && p.marca !== S.marca) return false;
      if (S.cat && S.cat !== "todas" && p.cat !== S.cat) return false;
      if (S.texto) {
        var heno = (p.nombre + " " + p.marca).toLowerCase();
        if (heno.indexOf(S.texto.toLowerCase()) < 0) return false;
      }
      return true;
    });
    $("#homeConteo").textContent = lista.length + " productos";
    $("#homeTodos").innerHTML = lista.length
      ? lista.map(function (p, i) { return cardHtml(p, i); }).join("")
      : '<p style="grid-column:1/-1;color:var(--on-surface-variant);padding:var(--sp-6) 0">Sin resultados para este filtro.</p>';
    marcarUnaVez($("#homeTrend"));
    marcarUnaVez($("#homeTodos"));
  }

  function pintarMarcas() {
    $("#fsMarcas").innerHTML = FS_DATA.marcas.map(function (m) {
      var activo = S.marca === m ? " activo" : "";
      var icono = m === "All" ? ico("rejilla", 20) : "";
      var txt = m === "Nike" ? '<span class="fs-marca-txt" style="font-style:italic;font-weight:900">NIKE</span>'
        : m === "Adidas" ? '<span class="fs-marca-txt">adidas</span>'
        : m === "New Balance" ? '<span class="fs-marca-txt" style="font-weight:900">NB</span>'
        : '<span class="fs-marca-txt">' + esc(m) + "</span>";
      return '<button type="button" data-marca="' + esc(m) + '" class="' + activo.trim() + '">' + icono + txt + "</button>";
    }).join("");
  }

  function pintarCategorias() {
    $("#catGrid").innerHTML = FS_DATA.categorias.map(function (c) {
      var p = null;
      for (var i = 0; i < FS_DATA.productos.length; i++) {
        if (FS_DATA.productos[i].cat === c.id) { p = FS_DATA.productos[i]; break; }
      }
      if (!p) p = FS_DATA.productos[0];
      var cw = p.colorways[0];
      var falsa = { nombre: p.nombre, tipo: c.tipo, colorways: p.colorways };
      return '<button type="button" class="fs-cat-card" data-cat="' + c.id + '">' +
        '<span class="fs-cat-card__foto" style="background:' + cw.bg + '">' + FS_ZAPATO(falsa, 0) + "</span>" +
        '<span class="fs-cat-card__nom" style="display:block">' + esc(c.nombre) + "</span>" +
        '<span class="fs-cat-card__sub" style="display:block">' + esc(c.sub) + "</span>" +
        "</button>";
    }).join("");
  }

  /* ── Detalle de producto ───────────────────────────────────────────────── */
  function abrirProducto(id) {
    var p = prod(id);
    if (!p) return;
    S.det = { id: id, cw: 0, talla: "38", cant: 1 };
    pintarDetalle();
    ir("producto");
  }
  function pintarDetalle() {
    var d = S.det;
    var p = prod(d.id);
    if (!p) return;
    var cw = p.colorways[d.cw] || p.colorways[0];
    var foto = $("#detFoto");
    foto.style.background = cw.bg;
    var svgViejo = foto.querySelector("svg");
    if (svgViejo) svgViejo.remove();
    var holder = document.createElement("div");
    holder.innerHTML = FS_ZAPATO(p, d.cw);
    foto.insertBefore(holder.firstChild, $("#detContador"));
    $("#detContador").textContent = (d.cw + 1) + "/" + p.colorways.length;
    $("#detThumbs").innerHTML = p.colorways.map(function (c, i) {
      return '<button type="button" class="fs-det-thumb' + (i === d.cw ? " activo" : "") +
        '" data-cw="' + i + '" style="background:' + c.bg + '" aria-label="Color ' + esc(c.nombre) + '">' +
        FS_ZAPATO(p, i) + "</button>";
    }).join("");
    $("#detNombre").textContent = p.nombre;
    $("#detPrecio").textContent = eur(p.precio);
    var llenas = Math.round(p.rating);
    var stars = "";
    for (var i = 0; i < 5; i++) stars += i < llenas ? "★" : "☆";
    $("#detRating").innerHTML = '<span class="fs-estrellas">' + stars + "</span> " +
      p.rating.toFixed(1) + " (" + p.resenas + ")";
    $("#detDesc").textContent = p.desc;
    $("#detTallas").innerHTML = [36, 37, 38, 39, 40, 41, 42, 43].map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (String(t) === d.talla) +
        '" class="fs-size' + (String(t) === d.talla ? " activo" : "") + '" data-talla="' + t + '">' + t + "</button>";
    }).join("");
    $("#detColorNombre").textContent = cw.nombre;
    $("#detDots").innerHTML = p.colorways.map(function (c, i) {
      return '<button type="button" role="radio" aria-checked="' + (i === d.cw) +
        '" class="fs-det-dot' + (i === d.cw ? " activo" : "") + '" data-cw="' + i +
        '" style="background:' + c.upper + '" aria-label="' + esc(c.nombre) + '"></button>';
    }).join("");
    $("#detCant").textContent = d.cant;
    var favBtn = $("#detFav");
    favBtn.classList.toggle("marcado", esFav(p.id));
    favBtn.style.color = esFav(p.id) ? "var(--error)" : "";
  }

  /* ── Carrito ───────────────────────────────────────────────────────────── */
  function guardarCarrito() {
    guardarLS("fs_cart_v1", S.cart);
    var badge = $("#navBadge");
    var n = S.cart.reduce(function (a, x) { return a + x.qty; }, 0);
    if (badge) {
      badge.hidden = n === 0;
      badge.textContent = n;
      badge.classList.remove("pop");
      void badge.offsetWidth;
      badge.classList.add("pop");
    }
  }
  function totalCarrito() {
    return S.cart.reduce(function (a, x) {
      var p = prod(x.id);
      return a + (p ? p.precio * x.qty : 0);
    }, 0);
  }
  function pintarCarrito() {
    var total = totalCarrito();
    var cant = S.cart.reduce(function (a, x) { return a + x.qty; }, 0);
    $("#cartTitulo").textContent = "Your Cart (" + cant + ")";
    var lista = $("#cartLista");
    if (!S.cart.length) {
      lista.innerHTML = '<div class="fs-vacio"><p>Tu carrito está vacío.<br>Explora la tienda y encuentra tu próximo par.</p>' +
        '<button class="btn fs-btn fs-btn--primary" id="btnSeguirComprando" type="button">Explorar tienda</button></div>';
      $("#cartResumenWrap").hidden = true;
      var b = $("#btnSeguirComprando");
      if (b) b.addEventListener("click", function () { ir("home"); });
      guardarCarrito();
      return;
    }
    lista.innerHTML = S.cart.map(function (x, i) {
      var p = prod(x.id);
      if (!p) return "";
      var cw = p.colorways[x.cw] || p.colorways[0];
      return '<div class="fs-cart-item">' +
        '<div class="fs-cart-thumb" style="background:' + cw.bg + '">' + FS_ZAPATO(p, x.cw) + "</div>" +
        '<div class="fs-cart-datos">' +
          '<div class="fs-cart-nom">' + esc(p.nombre) + "</div>" +
          '<div class="fs-cart-var">' + esc(cw.nombre) + " • " + esc(x.talla) + "</div>" +
          '<div class="fs-cart-precio num">' + eur(p.precio) + "</div>" +
        "</div>" +
        '<div class="fs-cart-acciones">' +
          '<button type="button" class="fs-cart-borrar" data-cart-quitar="' + i + '" aria-label="Quitar">' + ico("basura", 18) + "</button>" +
          '<span class="fs-stepper-mini">' +
            '<button type="button" data-cart-menos="' + i + '" aria-label="Quitar uno">−</button>' +
            "<b>" + x.qty + "</b>" +
            '<button type="button" data-cart-mas="' + i + '" aria-label="Agregar uno">+</button>' +
          "</span>" +
        "</div>" +
      "</div>";
    }).join("");
    $("#cartResumenWrap").hidden = false;
    $("#cartSubtotal").textContent = eur(total);
    $("#cartEnvio").textContent = "Free";
    $("#cartTotal").textContent = eur(total);
    guardarCarrito();
  }

  /* ── Favoritos ─────────────────────────────────────────────────────────── */
  function pintarFavoritos() {
    var lista = S.favs.map(prod).filter(Boolean);
    $("#favTitulo").textContent = "Favorites (" + lista.length + ")";
    $("#favGrid").innerHTML = lista.length
      ? lista.map(function (p, i) { return cardHtml(p, i); }).join("")
      : '<p style="grid-column:1/-1;color:var(--on-surface-variant);padding:var(--sp-6) 0">Todavía no tienes favoritos. Toca el corazón en un producto para guardarlo aquí.</p>';
    marcarUnaVez($("#favGrid"));
  }
  function toggleFav(id) {
    // (la clase .marcado dispara el latido CSS al re-pintar la tarjeta)
    var i = S.favs.indexOf(id);
    if (i >= 0) S.favs.splice(i, 1);
    else S.favs.push(id);
    guardarLS("fs_favs_v1", S.favs);
    pintarHome();
    pintarFavoritos();
    if (S.det && S.det.id === id) pintarDetalle();
    toast(i >= 0 ? "Quitado de favoritos" : "Guardado en favoritos");
  }

  /* Respuesta inmediata: la marca visual parte en pointer-down, no al soltar.
     Complementa el :active de CSS para controles sin estado :active estable. */
  document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest ? e.target.closest(".fs-btn,.fs-icon-btn,.fs-card-prod,.fs-size,.fs-det-dot,.fs-det-thumb") : null;
    if (b) b.classList.add("fs-press");
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    document.addEventListener(ev, function () {
      $$(".fs-press").forEach(function (el) { el.classList.remove("fs-press"); });
    });
  });

  /* ── Eventos (delegación: sobrevive re-pintados) ───────────────────────── */
  document.addEventListener("click", function (e) {
    var fav = e.target.closest ? e.target.closest("[data-fav]") : null;
    if (fav) { toggleFav(fav.dataset.fav); return; }
    var open = e.target.closest ? e.target.closest("[data-open]") : null;
    if (open) { abrirProducto(open.dataset.open); return; }
    var cat = e.target.closest ? e.target.closest("[data-cat]") : null;
    if (cat) {
      S.cat = cat.dataset.cat === "todas" ? "" : cat.dataset.cat;
      pintarHome();
      ir("home");
      return;
    }
    var marca = e.target.closest ? e.target.closest("[data-marca]") : null;
    if (marca) {
      S.marca = marca.dataset.marca;
      pintarMarcas();
      pintarHome();
      return;
    }
    var volver = e.target.closest ? e.target.closest("[data-volver]") : null;
    if (volver) { atras(); return; }
    var nav = e.target.closest ? e.target.closest("[data-nav]") : null;
    if (nav) { ir(nav.dataset.nav); return; }
    var talla = e.target.closest ? e.target.closest("[data-talla]") : null;
    if (talla && S.det) { S.det.talla = talla.dataset.talla; pintarDetalle(); return; }
    var cwBtn = e.target.closest ? e.target.closest("[data-cw]") : null;
    if (cwBtn && S.det) { S.det.cw = Number(cwBtn.dataset.cw); pintarDetalle(); return; }
    var qm = e.target.closest ? e.target.closest("[data-cart-quitar]") : null;
    if (qm) { S.cart.splice(Number(qm.dataset.cartQuitar), 1); pintarCarrito(); return; }
    var qmenos = e.target.closest ? e.target.closest("[data-cart-menos]") : null;
    if (qmenos) {
      var im = Number(qmenos.dataset.cartMenos);
      if (S.cart[im]) { S.cart[im].qty--; if (S.cart[im].qty <= 0) S.cart.splice(im, 1); }
      pintarCarrito(); return;
    }
    var qmas = e.target.closest ? e.target.closest("[data-cart-mas]") : null;
    if (qmas) {
      var ip = Number(qmas.dataset.cartMas);
      if (S.cart[ip]) S.cart[ip].qty++;
      pintarCarrito(); return;
    }
  });

  function enganchar() {
    var explorar = function () { ir("home"); };
    $("#btnExplorar").addEventListener("click", explorar);
    $("#btnSaltar").addEventListener("click", explorar);
    $("#btnAvatar").addEventListener("click", function () { ir("nosotros"); });
    $("#btnNotis").addEventListener("click", function () { toast("Sin notificaciones nuevas"); });
    $("#btnFiltros").addEventListener("click", function () { ir("categorias"); });
    $("#promoNueva").addEventListener("click", function () { ir("categorias"); });
    $("#btnVerTodos").addEventListener("click", function () {
      S.cat = ""; S.marca = "All"; pintarMarcas(); pintarHome();
      var t = $("#homeTodos");
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#fsBuscar").addEventListener("input", function (e) {
      S.texto = e.target.value.trim();
      pintarHome();
    });

    // Detalle
    $("#detVolver").addEventListener("click", atras);
    $("#detFav").addEventListener("click", function () { if (S.det) toggleFav(S.det.id); });
    $("#detShare").addEventListener("click", function () {
      var p = S.det ? prod(S.det.id) : null;
      var texto = p ? p.nombre + " · " + eur(p.precio) : "FabrickStore";
      if (navigator.share) {
        navigator.share({ title: "FabrickStore", text: texto, url: location.href }).catch(function () {});
      } else {
        toast("Enlace listo para compartir");
      }
    });
    $("#detGuia").addEventListener("click", function () {
      toast("Elige tu talla habitual: el calce es regular, sin horma chica.");
    });
    $("#detMenos").addEventListener("click", function () {
      if (S.det) { S.det.cant = Math.max(1, S.det.cant - 1); pintarDetalle(); }
    });
    $("#detMas").addEventListener("click", function () {
      if (S.det) { S.det.cant = Math.min(9, S.det.cant + 1); pintarDetalle(); }
    });
    $("#detAgregar").addEventListener("click", function () {
      if (!S.det) return;
      var clave = S.det.id + "|" + S.det.talla + "|" + S.det.cw;
      var hallado = false;
      S.cart.forEach(function (x) {
        if (x.clave === clave) { x.qty += S.det.cant; hallado = true; }
      });
      if (!hallado) {
        S.cart.push({ clave: clave, id: S.det.id, talla: S.det.talla, cw: S.det.cw, qty: S.det.cant });
      }
      guardarCarrito();
      pintarCarrito();
      var p = prod(S.det.id);
      toast("Agregado: " + (p ? p.nombre : "") + " · " + S.det.talla);
      ir("carrito");
    });

    // Carrito
    $("#cartLimpiar").addEventListener("click", function () {
      if (!S.cart.length) return;
      S.cart = [];
      pintarCarrito();
      toast("Carrito vaciado");
    });
    $("#btnCheckout").addEventListener("click", function () {
      if (!S.cart.length) return;
      S.cart = [];
      pintarCarrito();
      toast("¡Pedido confirmado! Gracias por tu compra.");
      ir("home");
    });

    // Nosotros y contacto
    $("#btnAboutMas").addEventListener("click", function () { ir("contacto"); });
    $("#btnAboutMenu").addEventListener("click", function () { ir("contacto"); });
    $("#btnInstagram").addEventListener("click", function () { toast("@fabrickstore — síguenos en Instagram"); });
    $("#btnDirecciones").addEventListener("click", function () {
      window.open("https://www.google.com/maps/search/?api=1&query=Av.+Principal+123+Santiago+Chile", "_blank");
    });
  }

  /* ── Arranque ──────────────────────────────────────────────────────────── */
  function iniciar() {
    var af1 = prod("af1");
    var nb530 = prod("nb530");
    if (af1) $("#splashFoto").innerHTML = '<div class="fs-zapa-grande">' + FS_ZAPATO(af1, 0) + "</div>";
    if (nb530) $("#promoFoto").innerHTML = FS_ZAPATO(nb530, 0);
    if (af1) $("#aboutFoto").innerHTML = FS_ZAPATO(af1, 3);
    pintarMarcas();
    pintarHome();
    pintarCategorias();
    pintarFavoritos();
    pintarCarrito();
    enganchar();
    show("splash");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
