/* FabrickStore · componente Login (biblioteca components/, estilo Rust/UI).
   Marca hero + segmented tabs + campos con icono + switch "Recordar" +
   enlace de clave + botón primario + separador + invitado.
   Registra en window.FSComponentes.login(). */
(function () {
  "use strict";
  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };

  function login() {
    return '<div class="fs-login-card">' +
      '<div class="fs-login-hero">' +
        C.logo({ tam: 68 }) +
        '<h2 class="fs-login-tit">Bienvenido a FabrickStore</h2>' +
        '<p class="fs-login-sub">Ingresa para guardar tus favoritos y seguir el estado de tus pedidos.</p>' +
      '</div>' +
      '<div class="fs-login-tabs" role="tablist" aria-label="Ingresar o crear cuenta">' +
        '<button type="button" role="tab" data-login-tab="ingresar" class="fs-login-tab activo" aria-selected="true">Ingresar</button>' +
        '<button type="button" role="tab" data-login-tab="crear" class="fs-login-tab" aria-selected="false">Crear cuenta</button>' +
      '</div>' +
      '<form id="loginForm" novalidate>' +
        '<div id="loginNombreWrap" hidden>' +
          C.campo({ etiqueta: "Nombre", id: "loginNombre", autocomplete: "name", placeholder: "Tu nombre", icono: "usuario" }) +
        '</div>' +
        C.campo({ etiqueta: "Correo", id: "loginCorreo", tipo: "email", autocomplete: "email", placeholder: "nombre@correo.cl", icono: "correo" }) +
        '<label class="fs-campo"><span>Contraseña</span>' +
          '<span class="fs-campo-env con-ico">' +
            '<span class="fs-campo-ico" data-ico="candado"></span>' +
            '<input id="loginClave" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres">' +
            '<button type="button" class="fs-login-ver" id="loginVer" aria-label="Mostrar contraseña"><span data-ico="ojo"></span></button>' +
          '</span>' +
        '</label>' +
        '<div class="fs-login-row">' +
          '<label class="fs-switch"><input type="checkbox" id="loginRecordar" checked>' +
            '<span class="fs-switch__pista" aria-hidden="true"></span>' +
            '<span class="fs-switch__txt">Recordar sesión</span></label>' +
          '<button type="button" class="fs-login-link" id="loginOlvide">¿Olvidaste tu clave?</button>' +
        '</div>' +
        '<p class="fs-login-error" id="loginError" role="alert" hidden></p>' +
        C.boton({ texto: "Ingresar", variante: "primary", bloque: true, tipo: "submit", id: "loginSubmit", iconoDer: "flecha" }) +
        '<div class="fs-login-divisor"><span>o</span></div>' +
        C.boton({ texto: "Continuar como invitado", variante: "secondary", bloque: true, id: "loginInvitado", icono: "usuario" }) +
        '<p class="fs-login-nota">Modo demo: la sesión se guarda solo en este teléfono. Al conectar el servidor real, el login valida contra la API (core/backend.js).</p>' +
      '</form>' +
    '</div>';
  }

  C.login = login;
})();
