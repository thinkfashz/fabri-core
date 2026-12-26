/* ==========================================================================
   FabrickStore · módulo Auth (login profesional completo)
   --------------------------------------------------------------------------
   Ingresar / Crear cuenta (tabs), mostrar-ocultar contraseña, recordar sesión,
   entrar como invitado y cerrar sesión. La sesión vive en localStorage
   (`fs_sesion_v1`) y se valida contra FSBackend (demo local o API real):
   clave de 8+ caracteres en modo demo; el servidor real decide en producción.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var CLAVE_LS = "fs_sesion_v1";
  var modo = "ingresar";

  function sesion() {
    try {
      var v = localStorage.getItem(CLAVE_LS);
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }
  function guardarSesion(s) {
    try {
      if (s) localStorage.setItem(CLAVE_LS, JSON.stringify(s));
      else localStorage.removeItem(CLAVE_LS);
    } catch (e) { /* privado */ }
    pintarCuenta();
  }
  function iniciales(nombre) {
    var p = String(nombre || "").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "FS";
    return (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : "")).toUpperCase();
  }

  function pintarCuenta() {
    var s = sesion();
    var avatar = $("#btnAvatar");
    if (avatar) avatar.textContent = s ? iniciales(s.nombre) : "FS";
    var caja = $("#cuentaBox");
    if (!caja) return;
    if (s) {
      caja.innerHTML =
        '<div class="fs-cuenta"><div><b>' + String(s.nombre).replace(/</g, "&lt;") + "</b>" +
        "<span>" + String(s.correo || (s.invitado ? "Modo invitado" : "")).replace(/</g, "&lt;") + "</span></div>" +
        '<button type="button" class="btn fs-btn fs-btn--secondary" id="btnSalirCuenta">Cerrar sesión</button></div>';
      var salir = $("#btnSalirCuenta");
      if (salir) salir.addEventListener("click", function () {
        guardarSesion(null);
        window.FSU.toast("Sesión cerrada");
      });
    } else {
      caja.innerHTML =
        '<button type="button" class="btn fs-btn fs-btn--secondary fs-btn--block" id="btnIrLogin">Iniciar sesión</button>';
      var irLogin = $("#btnIrLogin");
      if (irLogin) irLogin.addEventListener("click", function () { window.FSRouter.ir("login"); });
    }
  }

  function decidirDestino() {
    return sesion() ? "nosotros" : "login";
  }

  function error(texto) {
    var e = $("#loginError");
    if (e) { e.textContent = texto; e.hidden = !texto; }
    var f = $("#loginForm");
    if (f && texto) {
      f.classList.remove("fs-shake");
      void f.offsetWidth;
      f.classList.add("fs-shake");
    }
  }

  function fijarModo(m) {
    modo = m;
    $$("[data-login-tab]").forEach(function (b) {
      b.classList.toggle("activo", b.dataset.loginTab === m);
      b.setAttribute("aria-selected", b.dataset.loginTab === m ? "true" : "false");
    });
    var wrapNom = $("#loginNombreWrap");
    if (wrapNom) wrapNom.hidden = m !== "crear";
    var submit = $("#loginSubmit");
    if (submit) {
      submit.innerHTML = (m === "crear" ? "Crear cuenta" : "Ingresar") +
        ' <span class="fs-ico">' + window.FSU.ico("flecha", 18) + "</span>";
    }
    var nota = $("#loginOlvide");
    if (nota) nota.hidden = m === "crear";
    error("");
  }

  function enviar(ev) {
    ev.preventDefault();
    error("");
    var correo = ($("#loginCorreo") || {}).value || "";
    correo = correo.trim().toLowerCase();
    var clave = ($("#loginClave") || {}).value || "";
    var nombre = (($("#loginNombre") || {}).value || "").trim();
    if (!/.+@.+\..+/.test(correo)) return error("Escribe un correo válido.");
    if (clave.length < 6) return error("La contraseña necesita al menos 6 caracteres.");
    if (modo === "crear" && nombre.length < 2) return error("Escribe tu nombre.");

    var btn = $("#loginSubmit");
    var original = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = modo === "crear" ? "Creando cuenta…" : "Ingresando…"; }

    window.FSBackend.login({ correo: correo, clave: clave, nombre: modo === "crear" ? nombre : "" })
      .then(function (r) {
        guardarSesion(r.sesion);
        window.FSU.toast("Hola, " + r.sesion.nombre);
        window.FSRouter.ir("home");
      })
      .catch(function (err) {
        error((err && err.mensaje) || "No se pudo iniciar sesión. Inténtalo de nuevo.");
      })
      .finally(function () {
        if (btn) { btn.disabled = false; btn.textContent = original; }
      });
  }

  function enganchar() {
    var mount = $("#loginMount");
    if (mount && !mount.innerHTML && window.FSComponentes) {
      mount.innerHTML = window.FSComponentes.login();
      if (window.FSU && window.FSU.pintarIconos) window.FSU.pintarIconos(mount);
    }
    $$("[data-login-tab]").forEach(function (b) {
      b.addEventListener("click", function () { fijarModo(b.dataset.loginTab); });
    });
    var form = $("#loginForm");
    if (form) form.addEventListener("submit", enviar);
    var ver = $("#loginVer");
    if (ver) ver.addEventListener("click", function () {
      var inp = $("#loginClave");
      if (!inp) return;
      var mostrar = inp.type === "password";
      inp.type = mostrar ? "text" : "password";
      ver.innerHTML = '<span data-ico="' + (mostrar ? "ojo-off" : "ojo") + '"></span>';
      ver.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
      if (window.FSU && window.FSU.pintarIconos) window.FSU.pintarIconos(ver);
    });
    var olvide = $("#loginOlvide");
    if (olvide) olvide.addEventListener("click", function () {
      window.FSU.toast("Te enviamos un correo para restablecer tu clave (demo).");
    });
    var invitado = $("#loginInvitado");
    if (invitado) invitado.addEventListener("click", function () {
      guardarSesion({ nombre: "Invitado", correo: "", invitado: true });
      window.FSU.toast("Entraste como invitado");
      window.FSRouter.ir("home");
    });
    pintarCuenta();
  }

  window.FSAuth = {
    sesion: sesion,
    enganchar: enganchar,
    pintarCuenta: pintarCuenta,
    decidirDestino: decidirDestino
  };
})();
