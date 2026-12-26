/* FabrickStore · componente Login (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── LOGIN (marcado reutilizable) ─────────────────────────────────────── */
  function login() {
    return '<div class="fs-login-card">' +
      '<div class="fs-login-tabs" role="tablist" aria-label="Ingresar o crear cuenta">' +
        '<button type="button" role="tab" data-login-tab="ingresar" class="fs-login-tab activo" aria-selected="true">Ingresar</button>' +
        '<button type="button" role="tab" data-login-tab="crear" class="fs-login-tab" aria-selected="false">Crear cuenta</button>' +
      "</div>" +
      '<form id="loginForm" novalidate>' +
        '<div id="loginNombreWrap" hidden>' +
          C.campo({ etiqueta: "Nombre", id: "loginNombre", autocomplete: "name", placeholder: "Tu nombre" }) +
        "</div>" +
        C.campo({ etiqueta: "Correo", id: "loginCorreo", tipo: "email", autocomplete: "email", placeholder: "nombre@correo.cl" }) +
        '<label class="fs-campo"><span>Contraseña</span>' +
          '<span class="fs-login-clave-wrap">' +
            '<input id="loginClave" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres">' +
            '<button type="button" class="fs-login-ver" id="loginVer">Mostrar</button>' +
          "</span></label>" +
        '<label class="fs-login-recordar"><input type="checkbox" id="loginRecordar" checked> Recordar mi sesión en este equipo</label>' +
        '<p class="fs-login-error" id="loginError" role="alert" hidden></p>' +
        C.boton({ texto: "Ingresar", variante: "primary", bloque: true, tipo: "submit", id: "loginSubmit" }) +
        C.boton({ texto: "Entrar como invitado", variante: "ghost", bloque: true, id: "loginInvitado" }) +
        '<p class="fs-login-nota">Modo demo: la sesión se guarda solo en este teléfono. Al conectar el servidor real, el login valida contra la API (core/backend.js).</p>' +
      "</form>" +
    "</div>";
  }

  C.login = login;

})();
