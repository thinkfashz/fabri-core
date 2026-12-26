/* FabrickStore · componente Formulario de checkout (biblioteca components/, estilo Rust/UI).
   Registra en window.FSComponentes; lo usan los módulos. Estilos en su .css hermano. */
(function () {
  "use strict";

  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };
  var eur = function (n) { return window.FSU.eur(n); };

  /* ── FORMULARIO DE CHECKOUT (módulo checkout, marcado reutilizable) ───── */
  function formularioCheckout() {
    return '<form id="ckForm" novalidate>' +
      '<h4 class="fs-ck-subtit">Tus datos</h4>' +
      C.campo({ etiqueta: "Nombre completo", id: "ckNombre", autocomplete: "name", placeholder: "Ej: María González" }) +
      C.campo({ etiqueta: "Correo", id: "ckCorreo", tipo: "email", autocomplete: "email", placeholder: "nombre@correo.cl" }) +
      C.campo({ etiqueta: "Teléfono", id: "ckTelefono", tipo: "tel", autocomplete: "tel", placeholder: "+56 9 1234 5678" }) +
      '<h4 class="fs-ck-subtit">Entrega</h4>' +
      '<div class="fs-ck-opts" role="radiogroup" aria-label="Método de entrega">' +
        '<label class="fs-ck-opt"><input type="radio" name="ckEnvio" value="retiro" checked><span><b>Retiro en tienda</b><small>Gratis · Av. Principal 123, Santiago</small></span></label>' +
        '<label class="fs-ck-opt"><input type="radio" name="ckEnvio" value="despacho"><span><b>Despacho a domicilio</b><small>€4,90 · Gratis desde €200</small></span></label>' +
      "</div>" +
      '<div id="ckDireccionWrap" hidden>' +
        C.campo({ etiqueta: "Dirección", id: "ckDireccion", autocomplete: "street-address", placeholder: "Calle y número", clase: "mt" }) +
        C.campo({ etiqueta: "Comuna", id: "ckComuna", placeholder: "Ej: Providencia" }) +
      "</div>" +
      '<h4 class="fs-ck-subtit">Pago</h4>' +
      '<div class="fs-ck-opts" role="radiogroup" aria-label="Método de pago">' +
        '<label class="fs-ck-opt"><input type="radio" name="ckPago" value="efectivo" checked><span><b>Efectivo</b><small>Pagas al recibir tu pedido</small></span></label>' +
        '<label class="fs-ck-opt"><input type="radio" name="ckPago" value="transferencia"><span><b>Transferencia</b><small>Te enviamos los datos al confirmar</small></span></label>' +
        '<label class="fs-ck-opt"><input type="radio" name="ckPago" value="tarjeta"><span><b>Tarjeta</b><small>Débito o crédito · modo prueba</small></span></label>' +
      "</div>" +
      '<div id="ckTarjetaWrap" hidden>' +
        C.campo({ etiqueta: "Número de tarjeta", id: "ckTarjeta", inputmode: "numeric", autocomplete: "cc-number", placeholder: "1234 5678 9012 3456", clase: "mt" }) +
        '<p class="fs-nota">Modo prueba: una tarjeta que termina en 0002 será rechazada para mostrarte el flujo de fallo.</p>' +
      "</div>" +
      C.campo({ etiqueta: "Nota (opcional)", id: "ckNotas", tipo: "textarea", placeholder: "Instrucciones de entrega, horario, etc.", clase: "mt" }) +
      '<h4 class="fs-ck-subtit">Resumen</h4>' +
      '<div class="fs-ck-items" id="ckItems"></div>' +
      '<div class="fs-resumen-fila"><span>Subtotal</span><span class="num" id="ckSubtotal">—</span></div>' +
      '<div class="fs-resumen-fila"><span>Envío</span><span class="num" id="ckEnvioCosto">Gratis</span></div>' +
      '<div class="fs-ck-total"><span>Total</span><span class="num" id="ckTotal">—</span></div>' +
      '<p class="fs-ck-error" id="ckError" role="alert" hidden></p>' +
      C.boton({ texto: "Confirmar compra · €0.00", variante: "primary", bloque: true, tipo: "submit",
              id: "ckConfirmar", clase: "mt", icono: "tarjeta" }) +
      '<div class="fs-ck-procesando" id="ckProcesando" hidden>' +
        "<p>Confirmando tu compra con el servidor… (límite de espera: 8 segundos)</p>" +
        '<div class="fs-skel"></div><div class="fs-skel"></div><div class="fs-skel"></div>' +
      "</div>" +
    "</form>";
  }

  C.formularioCheckout = formularioCheckout;

})();
