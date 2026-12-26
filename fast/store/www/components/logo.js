/* FabrickStore · componente Logo (marca FS) (biblioteca components/).
   Marca cuadrada redondeada con degradado rosado y monograma FS en serif,
   más el wordmark opcional. Uso: FSComponentes.logo({ tam: 36, texto: "FABRICK STORE" }) */
(function () {
  "use strict";
  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var esc = function (s) { return window.FSU.esc(s); };
  var n = 0;

  function logo(o) {
    o = o || {};
    var tam = o.tam || 40;
    var id = "fslog" + (++n);
    return '<span class="fs-logo' + (o.texto ? " fs-logo--texto" : "") + '">' +
      '<svg class="fs-logo__mark" width="' + tam + '" height="' + tam + '" viewBox="0 0 64 64" role="img" aria-label="Fabrick Store">' +
        '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#FF9BC4"/><stop offset=".48" stop-color="#FF4D8D"/><stop offset="1" stop-color="#C9216A"/>' +
        "</linearGradient></defs>" +
        '<rect x="1" y="1" width="62" height="62" rx="19" fill="url(#' + id + ')"/>' +
        '<rect x="1.8" y="1.8" width="60.4" height="60.4" rx="18.2" fill="none" stroke="rgba(255,255,255,.38)" stroke-width="1.4"/>' +
        '<text x="32" y="43" text-anchor="middle" font-family="Georgia, serif" font-size="31" font-weight="700" fill="#FFFFFF" letter-spacing="-1.5">FS</text>' +
      "</svg>" +
      (o.texto ? '<span class="fs-logo__txt">' + esc(o.texto) + "</span>" : "") +
    "</span>";
  }
  C.logo = logo;
})();
