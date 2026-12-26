/* ==========================================================================
   FabrickStore · núcleo (bootstrap + orquestación)
   --------------------------------------------------------------------------
   Este archivo NO contiene pantallas: solo conecta módulos ya cargados
   (estado, router, catálogo, producto, carrito, checkout, auth, animaciones)
   y atiende los eventos globales por delegación. Para cambiar una pantalla
   se edita su módulo; para cambiar el arranque, este archivo.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var S = window.FSEstado.S;
  var ir = function (v) { window.FSRouter.ir(v); };

  /* ── Delegación global de clics (sobrevive a los re-pintados) ──────────── */
  document.addEventListener("click", function (e) {
    var fav = e.target.closest ? e.target.closest("[data-fav]") : null;
    if (fav) { window.FSCarrito.toggleFav(fav.dataset.fav); return; }
    var open = e.target.closest ? e.target.closest("[data-open]") : null;
    if (open) { window.FSProducto.abrir(open.dataset.open); return; }
    var cat = e.target.closest ? e.target.closest("[data-cat]") : null;
    if (cat) {
      S.cat = cat.dataset.cat === "todas" ? "" : cat.dataset.cat;
      window.FSCatalogo.pintarHome();
      ir("home");
      return;
    }
    var marca = e.target.closest ? e.target.closest("[data-marca]") : null;
    if (marca) {
      S.marca = marca.dataset.marca;
      window.FSCatalogo.pintarMarcas();
      window.FSCatalogo.pintarHome();
      return;
    }
    var volver = e.target.closest ? e.target.closest("[data-volver]") : null;
    if (volver) { window.FSRouter.atras(); return; }
    var nav = e.target.closest ? e.target.closest("[data-nav]") : null;
    if (nav) {
      // Perfil: con sesión vas a tu cuenta; sin sesión, directo al login.
      if (nav.dataset.nav === "nosotros" && !(window.FSAuth && window.FSAuth.sesion())) {
        ir("login");
      } else {
        ir(nav.dataset.nav);
      }
      return;
    }
    var talla = e.target.closest ? e.target.closest("[data-talla]") : null;
    if (talla && S.det) { S.det.talla = talla.dataset.talla; window.FSProducto.pintar(); return; }
    var cwBtn = e.target.closest ? e.target.closest("[data-cw]") : null;
    if (cwBtn && S.det) { S.det.cw = Number(cwBtn.dataset.cw); window.FSProducto.pintar(); return; }
    var qm = e.target.closest ? e.target.closest("[data-cart-quitar]") : null;
    if (qm) { S.cart.splice(Number(qm.dataset.cartQuitar), 1); window.FSCarrito.pintar(); return; }
    var qmenos = e.target.closest ? e.target.closest("[data-cart-menos]") : null;
    if (qmenos) {
      var im = Number(qmenos.dataset.cartMenos);
      if (S.cart[im]) { S.cart[im].qty--; if (S.cart[im].qty <= 0) S.cart.splice(im, 1); }
      window.FSCarrito.pintar(); return;
    }
    var qmas = e.target.closest ? e.target.closest("[data-cart-mas]") : null;
    if (qmas) {
      var ip = Number(qmas.dataset.cartMas);
      if (S.cart[ip]) S.cart[ip].qty++;
      window.FSCarrito.pintar(); return;
    }
  });

  function enganchar() {
    var explorar = function () { ir("home"); };
    $("#btnExplorar").addEventListener("click", explorar);
    $("#btnSaltar").addEventListener("click", explorar);
    var logoHome = $("#btnHomeLogo");
    if (logoHome) logoHome.addEventListener("click", function () { ir("home"); });
    $("#btnAvatar").addEventListener("click", function () {
      ir(window.FSAuth ? window.FSAuth.decidirDestino() : "login");
    });
    $("#btnNotis").addEventListener("click", function () { window.FSU.toast("Sin notificaciones nuevas"); });
    $("#btnFiltros").addEventListener("click", function () { ir("categorias"); });
    $("#promoNueva").addEventListener("click", function () { ir("categorias"); });
    $("#btnVerTodos").addEventListener("click", function () {
      S.cat = "";
      S.marca = "All";
      window.FSCatalogo.pintarMarcas();
      window.FSCatalogo.pintarHome();
      var t = $("#homeTodos");
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#fsBuscar").addEventListener("input", function (e) {
      S.texto = e.target.value.trim();
      window.FSCatalogo.pintarHome();
    });
    $("#btnAboutMas").addEventListener("click", function () { ir("contacto"); });
    $("#btnAboutMenu").addEventListener("click", function () { ir("contacto"); });
    $("#btnInstagram").addEventListener("click", function () { window.FSU.toast("@fabrickstore — síguenos en Instagram"); });
    $("#btnDirecciones").addEventListener("click", function () {
      window.open("https://www.google.com/maps/search/?api=1&query=Av.+Principal+123+Santiago+Chile", "_blank");
    });
  }

  /* Monta los componentes de la biblioteca (components/) en sus contenedores:
     buscador, banner, barra inferior y pie. Todo lo demás delega en su módulo. */
  function montarComponentes() {
    var C = window.FSComponentes;
    if (!C) return;
    var m;
    // Logo de marca (marca FS) en splash y navbar de inicio (centrado).
    if (C.logo) {
      var sl = $("#splashLogo");
      if (sl) sl.innerHTML = C.logo({ tam: 46, texto: "FABRICK STORE" });
      var hl = $("#fsHomeLogo");
      if (hl) hl.innerHTML = C.logo({ tam: 32, texto: "FABRICK STORE" });
    }
    m = $("#fsBuscadorMount");
    if (m) m.innerHTML = C.buscador({
      id: "fsBuscar", placeholder: "Buscar zapatillas, marcas…",
      filtros: true, filtroId: "btnFiltros", clase: "fs-buscador"
    });
    m = $("#promoMount");
    if (m) {
      var nb530 = window.FSEstado.prod("nb530");
      m.innerHTML = C.banner({
        id: "promoNueva",
        titulo: "Nueva temporada<br><em>Nueva energía</em>",
        sub: "Descubre la última colección",
        cta: "Comprar ahora",
        foto: nb530 ? window.FS_ZAPATO(nb530, 0) : ""
      });
    }
    m = $("#fsNavMount");
    if (m) m.innerHTML = C.navbar([
      { destino: "home", icono: "casa", texto: "Inicio" },
      { destino: "categorias", icono: "bolsa", texto: "Tienda" },
      { destino: "favoritos", icono: "corazon", texto: "Favoritos" },
      { destino: "carrito", icono: "carro", texto: "Carrito", badge: "navBadge" },
      { destino: "nosotros", icono: "usuario", texto: "Perfil" }
    ], "home");
    m = $("#fsFooterMount");
    if (m) m.innerHTML = C.footer({});
    if (window.FSU) window.FSU.pintarIconos(document);
  }

  function iniciar() {
    montarComponentes();
    var af1 = window.FSEstado.prod("af1");
    if (af1) $("#splashFoto").innerHTML = '<div class="fs-zapa-grande">' + window.FS_ZAPATO(af1, 0) + "</div>";
    if (af1) $("#aboutFoto").innerHTML = window.FS_ZAPATO(af1, 3);
    window.FSCatalogo.pintarMarcas();
    window.FSCatalogo.pintarHome();
    window.FSCatalogo.pintarCategorias();
    window.FSCarrito.pintarFavoritos();
    window.FSCarrito.pintar();
    if (window.FSAuth) window.FSAuth.pintarCuenta();
    enganchar();
    window.FSProducto.enganchar();
    window.FSCarrito.enganchar();
    if (window.FSCheckout) window.FSCheckout.enganchar();
    if (window.FSAuth) window.FSAuth.enganchar();
    window.FSRouter.show("splash", 0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
