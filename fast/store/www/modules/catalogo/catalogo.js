/* FabrickStore · módulo Catálogo: home, marcas, categorías y cards (cardHtml).
   Depende de FSEstado, FSU y FS_ZAPATO (datos.js). */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var S = window.FSEstado.S;
  var prod = window.FSEstado.prod;
  var esFav = window.FSEstado.esFav;
  var ico = window.FSU.ico;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var eur = function (n) { return "€" + Number(n || 0).toFixed(2); };

  function marcarUnaVez(el) {
    if (!el) return;
    if (el.dataset.animado) { el.classList.add("sin-anim"); return; }
    el.dataset.animado = "1";
    setTimeout(function () { el.classList.add("sin-anim"); }, 1100);
  }

  function cardHtml(p, i) {
    if (window.FSComponentes && window.FSComponentes.cardProducto) {
      return window.FSComponentes.cardProducto(p, { favorito: esFav(p.id), indice: i || 0 });
    }
    var cw = p.colorways[0];
    var fav = esFav(p.id);
    return '<article class="fs-card-prod" style="--i:' + (i || 0) + '">' +
      '<div class="fs-card-prod__foto" style="--foto-bg:' + cw.bg + '">' +
        '<button type="button" data-fav="' + p.id + '" class="fs-icon-btn fs-card-prod__fav' + (fav ? " marcado" : "") +
          '" aria-label="Marcar favorito">' + ico("corazon", 18) + "</button>" +
        '<button type="button" data-open="' + p.id + '" aria-label="Ver ' + esc(p.nombre) + '" style="background:none;border:0;padding:0;width:100%">' +
          FS_ZAPATO(p, 0) + "</button>" +
      "</div>" +
      '<div class="fs-card-prod__datos">' +
        '<div class="fs-card-prod__nombre">' + esc(p.nombre) + "</div>" +
        '<div class="fs-card-prod__marca">' + esc(p.marca) + " · " + p.colorways.length + " colores</div>" +
        '<div class="fs-card-prod__precio num">' + eur(p.precio) +
          '<span class="fs-card-prod__rating">★ ' + p.rating.toFixed(1) + "</span></div>" +
      "</div>" +
      "</article>";
  }

  function pintarHome() {
    var trend = ["aj1", "nb550", "af1", "nb530"].map(prod).filter(Boolean);
    $("#homeTrend").innerHTML = trend.map(function (p, i) { return cardHtml(p, i); }).join("");

    var lista = FS_DATA.productos.filter(function (p) {
      if (S.marca !== "All" && p.marca !== S.marca) return false;
      if (S.cat && S.cat !== "todas" && p.cat !== S.cat) return false;
      if (S.texto) {
        var heno = (p.nombre + " " + p.marca).toLowerCase();
        if (heno.indexOf(S.texto.toLowerCase()) < 0) return false;
      }
      return true;
    });
    $("#homeConteo").textContent = lista.length + " productos";
    $("#homeTodos").innerHTML = lista.length
      ? lista.map(function (p, i) { return cardHtml(p, i); }).join("")
      : '<p style="grid-column:1/-1;color:var(--on-surface-variant);padding:var(--sp-6) 0">Sin resultados para este filtro.</p>';
    marcarUnaVez($("#homeTrend"));
    marcarUnaVez($("#homeTodos"));
  }

  function pintarMarcas() {
    $("#fsMarcas").innerHTML = FS_DATA.marcas.map(function (m) {
      var activo = S.marca === m ? " activo" : "";
      var icono = m === "All" ? ico("rejilla", 20) : "";
      var txt = m === "Nike" ? '<span class="fs-marca-txt" style="font-style:italic;font-weight:900">NIKE</span>'
        : m === "Adidas" ? '<span class="fs-marca-txt">adidas</span>'
        : m === "New Balance" ? '<span class="fs-marca-txt" style="font-weight:900">NB</span>'
        : '<span class="fs-marca-txt">' + esc(m) + "</span>";
      return '<button type="button" data-marca="' + esc(m) + '" class="' + activo.trim() + '">' + icono + txt + "</button>";
    }).join("");
  }

  function pintarCategorias() {
    $("#catGrid").innerHTML = FS_DATA.categorias.map(function (c) {
      var p = null;
      for (var i = 0; i < FS_DATA.productos.length; i++) {
        if (FS_DATA.productos[i].cat === c.id) { p = FS_DATA.productos[i]; break; }
      }
      if (!p) p = FS_DATA.productos[0];
      var cw = p.colorways[0];
      var falsa = { nombre: p.nombre, tipo: c.tipo, colorways: p.colorways };
      return '<button type="button" class="fs-cat-card" data-cat="' + c.id + '">' +
        '<span class="fs-cat-card__foto" style="--foto-bg:' + cw.bg + '">' + FS_ZAPATO(falsa, 0) + "</span>" +
        '<span class="fs-cat-card__nom" style="display:block">' + esc(c.nombre) + "</span>" +
        '<span class="fs-cat-card__sub" style="display:block">' + esc(c.sub) + "</span>" +
        "</button>";
    }).join("");
  }

  window.FSCatalogo = { cardHtml: cardHtml, marcarUnaVez: marcarUnaVez, pintarHome: pintarHome, pintarMarcas: pintarMarcas, pintarCategorias: pintarCategorias };
})();
