/* FabrickStore · componente Campo de formulario (Field) (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── CAMPO DE FORMULARIO (Field) ──────────────────────────────────────── */
  function campo(o) {
    o = o || {};
    return '<label class="fs-campo' + (o.clase ? " " + o.clase : "") + '"' + (o.oculto ? " hidden" : "") + ">" +
      "<span>" + esc(o.etiqueta) + "</span>" +
      (o.tipo === "textarea"
        ? '<textarea id="' + esc(o.id) + '" rows="' + (o.filas || 2) + '" placeholder="' + esc(o.placeholder || "") + '"></textarea>'
        : '<span class="fs-campo-env' + (o.icono ? " con-ico" : "") + '">' +
            (o.icono ? '<span class="fs-campo-ico">' + ico(o.icono, 18) + "</span>" : "") +
            '<input id="' + esc(o.id) + '" type="' + (o.tipo || "text") + '"' +
            (o.autocomplete ? ' autocomplete="' + esc(o.autocomplete) + '"' : "") +
            ' placeholder="' + esc(o.placeholder || "") + '"' +
            (o.inputmode ? ' inputmode="' + esc(o.inputmode) + '"' : "") + ">" +
          "</span>") +
      "</label>";
  }

  C.campo = campo;

})();
