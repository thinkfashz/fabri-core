/* FabrickStore · componente Barra de búsqueda + chips de filtro (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── BARRA DE BÚSQUEDA (Input Group) ──────────────────────────────────── */
  function buscador(o) {
    o = o || {};
    return '<div class="fs-input-group' + (o.clase ? " " + o.clase : "") + '">' +
      ico("buscar", 20) +
      '<input id="' + esc(o.id || "fsBuscar") + '" type="text" placeholder="' +
        esc(o.placeholder || "Buscar…") + '" autocomplete="off" aria-label="Buscar">' +
      (o.filtros ? C.iconoBoton({ icono: "sliders", aria: "Filtros", id: o.filtroId || "", datos: { nav: "categorias" } }) : "") +
      "</div>";
  }

  /* ── FILTRO DE CHIPS (Chips) ──────────────────────────────────────────── */
  function filtroChips(opciones, activa, prefijoDatos) {
    prefijoDatos = prefijoDatos || "marca";
    return '<div class="fs-chiprow">' + opciones.map(function (op) {
      var id = typeof op === "string" ? op : op.id;
      var etq = typeof op === "string" ? op : op.nombre;
      return '<button type="button" class="fs-chip' + (id === activa ? " activo" : "") +
        '" data-' + prefijoDatos + '="' + esc(id) + '">' + esc(etq) + "</button>";
    }).join("") + "</div>";
  }

  C.buscador = buscador;
  C.filtroChips = filtroChips;

})();
