# modules/checkout/ — Formulario de compra (checkout) y resultado
Flujo completo: formulario (datos, entrega retiro/despacho, pago
efectivo/transferencia/tarjeta, notas) → resumen → confirmar.
- Estados: procesando (skeleton, límite de espera 8 s en core/backend.js) →
  **compra completa** (`v-confirmada`, vacía el carrito) o **compra fallida**
  (`v-fallida`, conserva carrito y datos para reintentar).
- Envío: retiro gratis; despacho €4,90 y gratis desde €200.
- Demo: tarjeta terminada en 0002 es rechazada (para probar el fallo).
- Errores siempre con { codigo, mensaje }; la UI nunca muestra errores crudos.
