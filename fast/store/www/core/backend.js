/* ==========================================================================
   FabrickStore · BACKEND (cliente + adaptador demo, mismo contrato)
   --------------------------------------------------------------------------
   Único punto de contacto con el servidor. Dos adaptadores, mismo contrato:
   · Demo (local, sin FS_API_BASE): responde en el teléfono simulando latencia.
   · Real: si se define `window.FS_API_BASE` (ej. "https://api.fabrickstore.cl"),
     hace POST/GET reales con límite de espera de 8 s (AbortController).
   El servidor de referencia vive en fast/store/backend/server.mjs.
   Errores: SIEMPRE { codigo, mensaje } — nunca se lanza crudo a la UI.
   ========================================================================== */
window.FSBackend = (function () {
  "use strict";

  var TIMEOUT_MS = 8000;

  function espera(ms) {
    return new Promise(function (res) { setTimeout(res, ms); });
  }
  function conTimeout(promesa, ms) {
    return Promise.race([
      promesa,
      espera(ms).then(function () {
        throw { codigo: "TIEMPO_AGOTADO", mensaje: "El servidor no respondió a tiempo (límite de 8 s)." };
      })
    ]);
  }
  function base() { return (window.FS_API_BASE || "").replace(/\/+$/, ""); }

  /* ── Checkout ──────────────────────────────────────────────────────────── */
  function demoCheckout(pedido) {
    return espera(1100).then(function () {
      if (!pedido.items || !pedido.items.length) {
        throw { codigo: "CARRITO_VACIO", mensaje: "Tu carrito está vacío." };
      }
      if (pedido.pago === "tarjeta" && /0002$/.test((pedido.tarjeta || "").replace(/\s/g, ""))) {
        throw { codigo: "PAGO_RECHAZADO", mensaje: "La tarjeta fue rechazada por el emisor. Prueba con otro método de pago." };
      }
      return {
        ok: true,
        numero: "FS-" + Math.floor(100000 + Math.random() * 900000),
        total: pedido.total
      };
    });
  }

  function checkout(pedido) {
    if (!base()) return conTimeout(demoCheckout(pedido), TIMEOUT_MS);
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var temporizador = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;
    return fetch(base() + "/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pedido),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (temporizador) clearTimeout(temporizador);
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j.ok) {
          throw { codigo: j.codigo || "ERROR_SERVIDOR", mensaje: j.error || ("El servidor respondió " + r.status + ".") };
        }
        return j;
      });
    }).catch(function (e) {
      if (temporizador) clearTimeout(temporizador);
      if (e && e.codigo) throw e;
      if (e && e.name === "AbortError") {
        throw { codigo: "TIEMPO_AGOTADO", mensaje: "El servidor no respondió a tiempo (límite de 8 s)." };
      }
      throw { codigo: "SIN_CONEXION", mensaje: "Sin conexión con el servidor. Revisa tu red y reintenta." };
    });
  }

  /* ── Auth ──────────────────────────────────────────────────────────────── */
  function demoLogin(datos) {
    return espera(500).then(function () {
      var nombre = datos.nombre || datos.correo.split("@")[0].replace(/[._-]+/g, " ");
      nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
      return { ok: true, sesion: { nombre: nombre, correo: datos.correo } };
    });
  }
  function login(datos) {
    if (!base()) return conTimeout(demoLogin(datos), TIMEOUT_MS);
    return conTimeout(
      fetch(base() + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) {
            throw { codigo: j.codigo || "LOGIN_FALLIDO", mensaje: j.error || "No se pudo iniciar sesión." };
          }
          return j;
        });
      }),
      TIMEOUT_MS
    );
  }

  /* ── Catálogo ──────────────────────────────────────────────────────────── */
  function productos() {
    if (!base()) return Promise.resolve(window.FS_DATA.productos);
    return conTimeout(
      fetch(base() + "/api/productos").then(function (r) {
        if (!r.ok) throw { codigo: "SIN_CATALOGO", mensaje: "No se pudo leer el catálogo (" + r.status + ")." };
        return r.json();
      }),
      TIMEOUT_MS
    ).catch(function (e) {
      if (e && e.codigo === "TIEMPO_AGOTADO") throw e;
      return window.FS_DATA.productos; // respaldo local: la tienda nunca queda vacía
    });
  }

  return {
    checkout: checkout,
    login: login,
    registrar: login,
    productos: productos,
    TIMEOUT_MS: TIMEOUT_MS
  };
})();
