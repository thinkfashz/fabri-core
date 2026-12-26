/* FabrickStore · núcleo: estado global S y persistencia local.
   Único lugar que toca localStorage (fs_cart_v1 / fs_favs_v1 / fs_sesion_v1). */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var leerLS = function (k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  };
  var guardarLS = function (k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privado */ }
  };

  var S = {
    vista: "splash",
    historial: [],
    favs: leerLS("fs_favs_v1", []),
    cart: leerLS("fs_cart_v1", []),
    marca: "All",
    cat: "",
    texto: "",
    det: null
  };

  function prod(id) {
    for (var i = 0; i < FS_DATA.productos.length; i++) {
      if (FS_DATA.productos[i].id === id) return FS_DATA.productos[i];
    }
    return null;
  }
  function esFav(id) { return S.favs.indexOf(id) >= 0; }

  function guardarCarrito() {
    guardarLS("fs_cart_v1", S.cart);
    var badge = $("#navBadge");
    var n = S.cart.reduce(function (a, x) { return a + x.qty; }, 0);
    if (badge) {
      badge.hidden = n === 0;
      badge.textContent = n;
      badge.classList.remove("pop");
      void badge.offsetWidth;
      badge.classList.add("pop");
    }
  }
  function totalCarrito() {
    return S.cart.reduce(function (a, x) {
      var p = prod(x.id);
      return a + (p ? p.precio * x.qty : 0);
    }, 0);
  }
  window.FSEstado = { S: S, prod: prod, esFav: esFav, guardarCarrito: guardarCarrito, totalCarrito: totalCarrito, leerLS: leerLS, guardarLS: guardarLS };
})();
