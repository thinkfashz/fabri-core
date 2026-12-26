# backend/ — Servidor de referencia (Node sin dependencias)
`server.mjs` escucha en `PORT` (8787). Contrato que consume `www/core/backend.js`:
- `GET /api/productos` → el catálogo de `catalogo.json` (generado desde www/modules/catalogo/datos.js).
- `POST /api/checkout` → valida ítems, **recalcula el total en el servidor** (nunca confía en el precio del cliente), envío €4,90 o gratis ≥€200/retiro. Respuestas: 201 {numero,total} · 402 PAGO_RECHAZADO (tarjeta demo terminada en 0002) · 422 validación.
- `POST /api/auth/login` → 200 {sesion} si correo válido y clave ≥6; 401 en caso contrario.
Para producción: reemplazar por el servicio real (Go/Rust) manteniendo este contrato exacto.
