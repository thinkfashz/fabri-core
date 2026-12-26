/* FabrickStore · componente Card de producto (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── CARD DE PRODUCTO (Rust/UI Card) ──────────────────────────────────── */
  function cardProducto(p, o) {
    o = o || {};
    var cw = p.colorways[0];
    var fav = o.favorito;
    return '<article class="fs-card-prod" style="--i:' + (o.indice || 0) + '">' +
      '<div class="fs-card-prod__foto" style="background:' + cw.bg + '">' +
        C.iconoBoton({ icono: "corazon", tam: 18, sobreFoto: true, marcado: fav,
                     clase: "fs-card-prod__fav", datos: { fav: p.id }, aria: "Marcar favorito" }) +
        '<button type="button" data-open="' + esc(p.id) + '" aria-label="Ver ' + esc(p.nombre) +
          '" style="background:none;border:0;padding:0;width:100%">' +
          window.FS_ZAPATO(p, 0) + "</button>" +
      "</div>" +
      '<div class="fs-card-prod__datos">' +
        '<div class="fs-card-prod__nombre">' + esc(p.nombre) + "</div>" +
        '<div class="fs-card-prod__marca">' + esc(p.marca) + " · " + p.colorways.length + " colores</div>" +
        '<div class="fs-card-prod__precio num">' + eur(p.precio) +
          '<span class="fs-card-prod__rating">★ ' + Number(p.rating).toFixed(1) + "</span></div>" +
      "</div>" +
    "</article>";
  }

  C.cardProducto = cardProducto;

})();
