/* FabrickStore · componente Ítem de carrito (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── CARRITO (filas reutilizables) ────────────────────────────────────── */
  function carritoItem(p, item, indice) {
    var cw = p.colorways[item.cw] || p.colorways[0];
    return '<div class="fs-cart-item">' +
      '<div class="fs-cart-thumb" style="background:' + cw.bg + '">' + window.FS_ZAPATO(p, item.cw) + "</div>" +
      '<div class="fs-cart-datos">' +
        '<div class="fs-cart-nom">' + esc(p.nombre) + "</div>" +
        '<div class="fs-cart-var">' + esc(cw.nombre) + " • talla " + esc(item.talla) + "</div>" +
        '<div class="fs-cart-precio num">' + eur(p.precio) + "</div>" +
      "</div>" +
      '<div class="fs-cart-acciones">' +
        C.iconoBoton({ icono: "basura", tam: 18, clase: "fs-cart-borrar", datos: { "cart-quitar": indice }, aria: "Quitar" }) +
        '<span class="fs-stepper-mini">' +
          '<button type="button" data-cart-menos="' + indice + '" aria-label="Quitar uno">−</button>' +
          "<b>" + item.qty + "</b>" +
          '<button type="button" data-cart-mas="' + indice + '" aria-label="Agregar uno">+</button>' +
        "</span>" +
      "</div>" +
    "</div>";
  }

  C.carritoItem = carritoItem;

})();
