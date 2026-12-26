/* FabrickStore · componente Barra inferior + pie (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── NAVBAR INFERIOR (Bottom Nav, M3 ≤5 destinos) ──────────────────────── */
  function navbar(items, activo) {
    return '<nav class="fs-bottomnav" id="fsNav" aria-label="Navegación principal">' +
      items.map(function (it) {
        return '<button type="button" data-nav="' + esc(it.destino) + '"' +
          (it.destino === activo ? ' class="activo"' : "") + ">" +
          ico(it.icono, 22) + esc(it.texto) +
          (it.badge ? '<span class="fs-badge" id="' + esc(it.badge) + '" hidden>0</span>' : "") +
          "</button>";
      }).join("") + "</nav>";
  }

  /* ── FOOTER ────────────────────────────────────────────────────────────── */
  function footer(o) {
    o = o || {};
    return '<footer class="fs-footer">' +
      '<div class="fs-footer__marca">' + (C.logo ? C.logo({ tam: 34, texto: "FABRICK STORE" }) :
        '<span class="fs-mono">FS</span>') + '</div>' +
      '<p class="fs-footer__nota">' + esc(o.nota || "Sneakers originales, tendencias nuevas y tu próximo par favorito.") + "</p>" +
      '<p class="fs-footer__legal">© ' + (o.anio || new Date().getFullYear()) + " FabrickStore · " +
        esc(o.legal || "Todos los derechos reservados") + "</p>" +
    "</footer>";
  }

  C.navbar = navbar;
  C.footer = footer;

})();
