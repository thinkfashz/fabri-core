/* FabrickStore · núcleo: router de pantallas (transiciones direccionales).
   Sin nav inferior en splash/producto/checkout/confirmación/fallo/login. */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var S = window.FSEstado.S;

  var NAV_DE_VISTA = {
    home: "home", categorias: "categorias", favoritos: "favoritos",
    carrito: "carrito", checkout: "carrito", confirmada: "carrito", fallida: "carrito",
    nosotros: "nosotros", contacto: "nosotros", login: "nosotros"
  };
  function show(vista, direccion) {
    S.vista = vista;
    $$(".fs-vista").forEach(function (sec) {
      var esEsta = sec.id === "v-" + vista;
      sec.classList.toggle("activa", esEsta);
      sec.classList.remove("entra", "atras");
      if (esEsta && direccion) {
        // Fuerza reflow para reiniciar la animación de entrada si ya estaba.
        void sec.offsetWidth;
        sec.classList.add(direccion > 0 ? "entra" : "atras");
      }
    });
    var nav = $("#fsNav");
    if (nav) {
      nav.hidden = ["splash", "producto", "checkout", "confirmada", "fallida", "login"].indexOf(vista) >= 0;
      $$("#fsNav [data-nav]").forEach(function (b) {
        b.classList.toggle("activo", NAV_DE_VISTA[vista] === b.dataset.nav);
      });
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  function ir(vista) {
    if (vista === S.vista) return;
    // Salida del splash: primero se desvanece/eleva (animación de inicio),
    // recién después entra la pantalla destino. Doble toque no duplica.
    if (S.vista === "splash") {
      var sec = document.getElementById("v-splash");
      var splash = sec ? sec.querySelector(".fs-splash") : null;
      if (splash && !splash.classList.contains("saliendo")) {
        var reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        splash.classList.add("saliendo");
        setTimeout(function () {
          splash.classList.remove("saliendo");
          S.historial.push("splash");
          show(vista, 1);
        }, reducido ? 60 : 310);
        return;
      }
    }
    S.historial.push(S.vista);
    show(vista, 1);
  }
  function atras() {
    if (S.historial.length) {
      show(S.historial.pop(), -1);
      return true;
    }
    if (S.vista !== "splash" && S.vista !== "home") {
      show("home", -1);
      return true;
    }
    return false;
  }
  window.FS = { back: atras, ir: ir };

  window.FSRouter = { show: show, ir: ir, atras: atras };
})();
