/* FabrickStore · componente Empty (estado vacío) — patrón Rust/UI Empty. */
(function () {
  "use strict";
  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  function empty(o) {
    o = o || {};
    return '<div class="fs-empty">' +
      '<span class="fs-empty__ico">' + ico(o.icono || "bolsa", 36) + "</span>" +
      '<b class="fs-empty__tit">' + esc(o.titulo || "") + "</b>" +
      (o.texto ? '<p class="fs-empty__txt">' + esc(o.texto) + "</p>" : "") +
      (o.accion && C.boton ? '<div class="fs-empty__acc">' + C.boton(o.accion) + "</div>" : "") +
    "</div>";
  }
  C.empty = empty;
})();
