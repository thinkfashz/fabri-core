/* FabrickStore · módulo Animaciones: respuesta inmediata al presionar
   (principio Apple "Response": feedback en pointer-down, no al soltar).
   Las transiciones de pantalla viven en core/router.js; los keyframes
   compartidos, en motion.css. */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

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

  window.FSFx = { listo: true };
})();
