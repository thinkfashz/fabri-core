/* FabrickStore · componente Banner promocional (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── BANNER PROMOCIONAL (hero chico de home) ───────────────────────────── */
  function banner(o) {
    o = o || {};
    return '<button type="button" class="fs-promo"' + (o.id ? ' id="' + esc(o.id) + '"' : "") +
      (o.datos ? " " + Object.keys(o.datos).map(function (k) { return 'data-' + k + '="' + esc(o.datos[k]) + '"'; }).join(" ") : "") + ">" +
      '<span><span class="fs-promo__tit">' + o.titulo + '</span>' +
      (o.sub ? '<span class="fs-promo__sub" style="display:block">' + esc(o.sub) + "</span>" : "") +
      (o.cta ? '<span class="btn fs-btn fs-promo__cta">' + esc(o.cta) + " " + ico("flecha", 16) + "</span>" : "") +
      "</span>" +
      (o.foto ? '<span class="fs-promo__foto" aria-hidden="true">' + o.foto + "</span>" : "") +
      "</button>";
  }

  C.banner = banner;

})();
