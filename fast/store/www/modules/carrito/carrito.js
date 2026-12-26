/* FabrickStore · módulo Carrito y Favoritos: filas, cantidades, resumen.
   El Checkout vive en modules/checkout (este módulo solo abre la vista). */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var S = window.FSEstado.S;
  var prod = window.FSEstado.prod;
  var esFav = window.FSEstado.esFav;
  var ico = window.FSU.ico;
  var eur = function (n) { return "€" + Number(n || 0).toFixed(2); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  function pintarCarrito() {
    var total = window.FSEstado.totalCarrito();
    var cant = S.cart.reduce(function (a, x) { return a + x.qty; }, 0);
    $("#cartTitulo").textContent = "Tu carrito (" + cant + ")";
    var lista = $("#cartLista");
    if (!S.cart.length) {
      lista.innerHTML = (window.FSComponentes && window.FSComponentes.empty)
        ? window.FSComponentes.empty({
            icono: "carro", titulo: "Tu carrito está vacío",
            texto: "Explora la tienda y encuentra tu próximo par.",
            accion: { texto: "Explorar tienda", variante: "primary", id: "btnSeguirComprando" }
          })
        : '<div class="fs-vacio"><p>Tu carrito está vacío.</p></div>';
      $("#cartResumenWrap").hidden = true;
      var b = $("#btnSeguirComprando");
      if (b) b.addEventListener("click", function () { window.FSRouter.ir("home"); });
      window.FSEstado.guardarCarrito();
      return;
    }
    lista.innerHTML = S.cart.map(function (x, i) {
      var p = prod(x.id);
      if (!p) return "";
      if (window.FSComponentes && window.FSComponentes.carritoItem) {
        return window.FSComponentes.carritoItem(p, x, i);
      }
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
    $("#cartEnvio").textContent = "Gratis";
    $("#cartTotal").textContent = eur(total);
    window.FSEstado.guardarCarrito();
  }

  /* ── Favoritos ─────────────────────────────────────────────────────────── */
  function pintarFavoritos() {
    var lista = S.favs.map(prod).filter(Boolean);
    $("#favTitulo").textContent = "Favoritos (" + lista.length + ")";
    $("#favGrid").innerHTML = lista.length
      ? lista.map(function (p, i) { return window.FSCatalogo.cardHtml(p, i); }).join("")
      : (window.FSComponentes && window.FSComponentes.empty
          ? window.FSComponentes.empty({ icono: "corazon", titulo: "Aún no tienes favoritos", texto: "Toca el corazón en un producto para guardarlo aquí." })
          : '<p style="grid-column:1/-1;color:var(--on-surface-variant);padding:var(--sp-6) 0">Todavía no tienes favoritos. Toca el corazón en un producto para guardarlo aquí.</p>');
    window.FSCatalogo.marcarUnaVez($("#favGrid"));
  }
  function toggleFav(id) {
    // (la clase .marcado dispara el latido CSS al re-pintar la tarjeta)
    var i = S.favs.indexOf(id);
    if (i >= 0) S.favs.splice(i, 1);
    else S.favs.push(id);
    guardarLS("fs_favs_v1", S.favs);
    window.FSCatalogo.pintarHome();
    pintarFavoritos();
    if (S.det && S.det.id === id && window.FSProducto) window.FSProducto.pintar();
    window.FSU.toast(i >= 0 ? "Quitado de favoritos" : "Guardado en favoritos");
  }

  function enganchar() {
    $("#cartLimpiar").addEventListener("click", function () {
      if (!S.cart.length) return;
      S.cart = [];
      pintarCarrito();
      window.FSU.toast("Carrito vaciado");
    });
    $("#btnCheckout").addEventListener("click", function () {
      if (!S.cart.length) { window.FSU.toast("Tu carrito está vacío"); return; }
      if (window.FSCheckout) window.FSCheckout.abrir();
    });
  }
  window.FSCarrito = { pintar: pintarCarrito, pintarFavoritos: pintarFavoritos, toggleFav: toggleFav, enganchar: enganchar };
})();
