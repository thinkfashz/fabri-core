/* FabrickStore · componente Registro: mapa de animaciones reutilizables (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  var animaciones = {
    entrada: "fs-card-in",        // entrada escalonada de tarjetas
    pop: "pop",                  // pop del badge
    latido: "marcado",            // latido del corazón
    procesando: "fs-skel",        // skeleton shimmer
    exito: "fs-okdraw",           // check trazo animado
    fallo: "fs-maldibujo",        // cruz con shake
    shake: "fs-shake"             // error de formulario
  };


  C.animaciones = animaciones;

})();
