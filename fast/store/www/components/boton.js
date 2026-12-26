/* FabrickStore · componente Botón + botón-solo-icono (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── BOTONES (Rust/UI Button: variantes por énfasis M3) ──────────────── */
  function boton(o) {
    o = o || {};
    var clase = "fs-btn" + (o.variante ? " fs-btn--" + o.variante : "") +
      (o.bloque ? " fs-btn--block" : "") + (o.clase ? " " + o.clase : "");
    return '<button type="' + (o.tipo || "button") + '" class="' + clase + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : "") +
      (o.datos ? " " + Object.keys(o.datos).map(function (k) { return 'data-' + k + '="' + esc(o.datos[k]) + '"'; }).join(" ") : "") +
      (o.aria ? ' aria-label="' + esc(o.aria) + '"' : "") +
      (o.deshabilitado ? " disabled" : "") + ">" +
      (o.icono ? ico(o.icono, o.iconoTam || 18) : "") +
      (o.texto ? esc(o.texto) : "") +
      (o.iconoDer ? ico(o.iconoDer, o.iconoDerTam || 18) : "") +
      "</button>";
  }

  function iconoBoton(o) {
    o = o || {};
    return '<button type="button" class="fs-icon-btn' +
      (o.sobreFoto ? " fs-icon-btn--sobre-foto" : "") +
      (o.marcado ? " marcado" : "") +
      (o.clase ? " " + o.clase : "") + '"' +
      (o.id ? ' id="' + esc(o.id) + '"' : "") +
      (o.datos ? " " + Object.keys(o.datos).map(function (k) { return 'data-' + k + '="' + esc(o.datos[k]) + '"'; }).join(" ") : "") +
      ' aria-label="' + esc(o.aria || o.icono || "") + '">' +
      ico(o.icono, o.tam || 22) + "</button>";
  }

  C.boton = boton;
  C.iconoBoton = iconoBoton;

})();
