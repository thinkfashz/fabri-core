/* ==========================================================================
   FabrickStore · módulo Checkout (formulario de compra + resultado)
   --------------------------------------------------------------------------
   Flujo: Carrito → (este módulo) confirmar → éxito o fallo.
   · Envío: Retiro en tienda (gratis) o Despacho (€4,90; gratis desde €200).
   · Pago: Efectivo / Transferencia / Tarjeta (demo: termina en 0002 = rechazada).
   · Espera: el botón se bloquea con skeleton hasta la respuesta del backend
     (límite de 8 s en core/backend.js). Éxito: pedido confirmado y carrito
     vacío. Fallo: el carrito y los datos digitados se conservan para reintentar.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var eur = function (n) { return "€" + Number(n || 0).toFixed(2); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  var S = window.FSEstado.S;

  function envioSeleccionado() {
    var r = document.querySelector('input[name="ckEnvio"]:checked');
    return r ? r.value : "retiro";
  }
  function pagoSeleccionado() {
    var r = document.querySelector('input[name="ckPago"]:checked');
    return r ? r.value : "efectivo";
  }
  function costoEnvio(subtotal) {
    if (envioSeleccionado() !== "despacho") return 0;
    return subtotal >= 200 ? 0 : 4.9;
  }
  function totales() {
    var sub = window.FSEstado.totalCarrito();
    var env = costoEnvio(sub);
    return { subtotal: sub, envio: env, total: sub + env };
  }

  function pintarResumen() {
    var t = totales();
    $("#ckItems").innerHTML = S.cart.map(function (x) {
      var p = window.FSEstado.prod(x.id);
      if (!p) return "";
      var cw = p.colorways[x.cw] || p.colorways[0];
      return '<div class="fs-ck-item"><span>' + esc(p.nombre) + " · " + esc(cw.nombre) +
        " · talla " + esc(x.talla) + " × " + x.qty + "</span><b>" + eur(p.precio * x.qty) + "</b></div>";
    }).join("");
    $("#ckSubtotal").textContent = eur(t.subtotal);
    $("#ckEnvioCosto").textContent = t.envio === 0 ? "Gratis" : eur(t.envio);
    $("#ckTotal").textContent = eur(t.total);
    var btn = $("#ckTotalBtn");
    if (btn) btn.textContent = eur(t.total);
  }

  function abrir() {
    if (!S.cart.length) {
      window.FSU.toast("Tu carrito está vacío");
      return;
    }
    // Precargar los datos de la sesión si están (sin pisar lo digitado).
    var ses = window.FSAuth && window.FSAuth.sesion();
    if (ses && !ses.invitado) {
      var nom = $("#ckNombre"), cor = $("#ckCorreo");
      if (nom && !nom.value) nom.value = ses.nombre || "";
      if (cor && !cor.value) cor.value = ses.correo || "";
    }
    pintarResumen();
    window.FSRouter.ir("checkout");
  }

  function mostrarError(texto) {
    var e = $("#ckError");
    if (e) { e.textContent = texto; e.hidden = false; }
    var f = $("#ckForm");
    if (f) {
      f.classList.remove("fs-shake");
      void f.offsetWidth;
      f.classList.add("fs-shake");
    }
  }
  function limpiarError() {
    var e = $("#ckError");
    if (e) e.hidden = true;
  }

  function campo(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function confirmar(ev) {
    ev.preventDefault();
    limpiarError();
    var cliente = {
      nombre: campo("ckNombre"),
      correo: campo("ckCorreo"),
      telefono: campo("ckTelefono"),
      direccion: campo("ckDireccion"),
      comuna: campo("ckComuna"),
      notas: campo("ckNotas")
    };
    var envio = envioSeleccionado();
    var pago = pagoSeleccionado();
    var tarjeta = campo("ckTarjeta");

    if (cliente.nombre.length < 2) return mostrarError("Escribe tu nombre completo.");
    if (!/.+@.+\..+/.test(cliente.correo)) return mostrarError("Escribe un correo válido (ej: nombre@correo.cl).");
    if (cliente.telefono.replace(/\D/g, "").length < 8) return mostrarError("Escribe un teléfono válido (mínimo 8 dígitos).");
    if (envio === "despacho" && cliente.direccion.length < 6) return mostrarError("Escribe la dirección de entrega.");
    if (envio === "despacho" && cliente.comuna.length < 2) return mostrarError("Escribe la comuna de entrega.");
    if (pago === "tarjeta" && tarjeta.replace(/\D/g, "").length < 12) return mostrarError("Escribe el número de tarjeta (12 dígitos o más).");

    var t = totales();
    var pedido = {
      items: S.cart.map(function (x) {
        return { id: x.id, cantidad: x.qty, talla: x.talla, color: x.cw };
      }),
      cliente: cliente,
      envio: envio,
      pago: pago,
      tarjeta: pago === "tarjeta" ? tarjeta : "",
      total: Math.round(t.total * 100) / 100
    };

    var btn = $("#ckConfirmar");
    var procesando = $("#ckProcesando");
    if (btn) { btn.disabled = true; btn.dataset.texto = btn.innerHTML; btn.textContent = "Confirmando compra…"; }
    if (procesando) procesando.hidden = false;

    window.FSBackend.checkout(pedido).then(function (r) {
      // Compra completa: se vacía el carrito y se muestra el comprobante.
      $("#cfNumero").textContent = r.numero || "FS-000000";
      $("#cfTotal").textContent = eur(r.total != null ? r.total : pedido.total);
      $("#cfMetodo").textContent = pago === "tarjeta" ? "Tarjeta" : (pago === "transferencia" ? "Transferencia" : "Efectivo al recibir");
      $("#cfCorreo").textContent = cliente.correo;
      S.cart = [];
      window.FSEstado.guardarCarrito();
      window.FSCarrito.pintar();
      window.FSRouter.ir("confirmada");
    }).catch(function (err) {
      // Compra fallida: carrito y formulario quedan intactos para reintentar.
      var motivo = (err && err.mensaje) || "No se pudo completar la compra. Inténtalo de nuevo.";
      if (err && err.codigo === "TIEMPO_AGOTADO") {
        motivo = "Se acabó el tiempo de espera (8 s) y el servidor no respondió. Revisa tu conexión y reintenta; no se hizo ningún cargo.";
      }
      $("#cfFalloMotivo").textContent = motivo;
      window.FSRouter.ir("fallida");
    }).finally(function () {
      if (btn) { btn.disabled = false; if (btn.dataset.texto) btn.innerHTML = btn.dataset.texto; }
      if (procesando) procesando.hidden = true;
    });
  }

  function enganchar() {
    var mount = $("#ckFormMount");
    if (mount && !mount.innerHTML && window.FSComponentes) {
      mount.innerHTML = window.FSComponentes.formularioCheckout();
      if (window.FSU) window.FSU.pintarIconos(mount);
    }
    $$('input[name="ckEnvio"]').forEach(function (r) {
      r.addEventListener("change", function () {
        var w = $("#ckDireccionWrap");
        if (w) w.hidden = envioSeleccionado() !== "despacho";
        pintarResumen();
      });
    });
    $$('input[name="ckPago"]').forEach(function (r) {
      r.addEventListener("change", function () {
        var w = $("#ckTarjetaWrap");
        if (w) w.hidden = pagoSeleccionado() !== "tarjeta";
      });
    });
    var form = $("#ckForm");
    if (form) form.addEventListener("submit", confirmar);
    var seguir = $("#cfSeguir");
    if (seguir) seguir.addEventListener("click", function () { window.FSRouter.ir("home"); });
    var reintentar = $("#cfReintentar");
    if (reintentar) reintentar.addEventListener("click", function () { window.FSRouter.ir("checkout"); pintarResumen(); });
    var volverCarrito = $("#cfVolverCarrito");
    if (volverCarrito) volverCarrito.addEventListener("click", function () { window.FSRouter.ir("carrito"); });
  }

  window.FSCheckout = { abrir: abrir, enganchar: enganchar, pintarResumen: pintarResumen };
})();
