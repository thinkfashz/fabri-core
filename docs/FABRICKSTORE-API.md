# FabrickStore · APIs y bibliotecas para operar de verdad

Todo lo que **ya está conectado** en la app y lo que hay que llamar para
operarla con pagos, envíos y notificaciones reales. El cliente es
`www/core/backend.js` (`window.FSBackend`); el servidor de referencia es
`fast/store/backend/server.mjs` (Node, sin dependencias).

## 1 · Contrato ya implementado (demo ↔ real, mismas formas)

El cliente usa dos adaptadores con el **mismo contrato**: sin `FS_API_BASE`
responde local (demo, sin red); con `window.FS_API_BASE = "https://…"` llama
al servidor real con **límite de espera de 8 s** (AbortController).
Errores siempre `{ ok:false, codigo, error }`.

| Método | Ruta | Pide | Responde | Códigos de error |
|---|---|---|---|---|
| GET | `/api/productos` | — | `{ok, productos[]}` | falla → respaldo local `FS_DATA` |
| POST | `/api/checkout` | `{items:[{id,cantidad,talla,color}], cliente:{nombre,correo,telefono,direccion,comuna,notas}, envio:"retiro"\|"despacho", pago:"efectivo"\|"transferencia"\|"tarjeta", tarjeta, total}` | `201 {ok, numero, total}` | `402 PAGO_RECHAZADO`, `422 CARRITO_VACIO/DATOS_INVALIDOS/PRODUCTO_NO_EXISTE`, `SIN_CONEXION`, `TIEMPO_AGOTADO` |
| POST | `/api/auth/login` | `{correo, clave, nombre?}` | `200 {ok, sesion:{nombre,correo}}` | `401 LOGIN_FALLIDO` |

Reglas del servidor de referencia (deben conservarse en el real):
- **El total se recalcula en el servidor** desde `catalogo.json`; el precio
  que manda el cliente no se usa.
- Envío: retiro gratis; despacho €4,90 y gratis desde €200.
- Tarjeta demo terminada en **0002** → `402 PAGO_RECHAZADO` (para probar el
  flujo fallido).
- `catalogo.json` se genera desde `www/modules/catalogo/datos.js`.

**Para encender el modo real:** en `www/index.html`, antes de los scripts:

```html
<script>window.FS_API_BASE = "https://api.tu-dominio.cl";</script>
```

y en `AndroidManifest.xml` agregar `<uses-permission android:name="android.permission.INTERNET"/>`
(hoy la app es 100% local y no pide permisos). En Android, `StoreActivity` ya
permite tráfico con `usesCleartextTraffic` solo si se agrega; para producción
usar HTTPS.

## 2 · APIs que conviene llamar para operar (paso a paso)

| Necesidad | Proveedor / API | Cómo se conecta | Licencia |
|---|---|---|---|
| **Pagos con tarjeta** | **Stripe PaymentSheet** (`stripe-android` ★1.5k, `stripe-ios` ★2.6k) | Backend crea PaymentIntent con `POST /api/pago/intent` y devuelve `client_secret`; la app abre PaymentSheet. El checkout de FabrickStore ya tiene el paso «Tarjeta» listo para ese `client_secret`. | MIT |
| Pagos Chile | **Transbank Webpay Plus** / **Mercado Pago Checkout** / **Flow.cl** / **Khipu** | `POST /api/pago/iniciar` → redirección/WebView al medio → `POST /api/pago/confirmar` actualiza el pedido. | SDKs propios |
| **Envíos y dirección** | Chilexpress / Starken (tarifario) o tabla por comuna | `POST /api/envio/cotizar {comuna, peso}` → `{costo, dias}`; reemplaza el `€4,90` fijo del demo. | API del courier |
| **Correo de confirmación** | **Resend** (`RESEND_API_KEY`) o SMTP propio | El backend envía el comprobante al confirmar el pago (`correo` del cliente ya viaja en el pedido). | SaaS / SMTP |
| **Aviso por WhatsApp** | Enlace `https://wa.me/56…?text=…` (gratis) | Botón en la confirmación; no requiere API. Para automático, WhatsApp Cloud API de Meta. | Gratis / Meta |
| **Notificaciones push** | Firebase Cloud Messaging | Avisar «pedido listo» y estado de despacho. | Gratis |
| **Cuentas** | Propia (`/api/auth/login` + `/api/auth/register`) o Supabase/Firebase Auth | La app ya tiene login/registro/invitado/sesión; ampliar el contrato con registro y perfil. | — |
| **Catálogo real** | `GET /api/productos` o un headless commerce como **Medusa** ★37.9k, **Vendure** ★8.7k o **Sylius** ★8.6k | Exponer su catálogo en `/api/productos` con la misma forma `{id,nombre,marca,precio,rating,resenas,cat,tipo,desc,colorways[]}`. | Medusa/Vendure/Sylius (open source) |
| **Mapa / cómo llegar** | Google Maps (`maps/search`), OpenStreetMap/Leaflet | Ya se usa enlace de Google Maps; Leaflet ★43k (BSD) si se quiere mapa propio. | — |
| **Analytics** | Plausible/Umami (open source) | Eventos: ver producto, agregar al carrito, checkout. | OSS |

## 3 · Bibliotecas de componentes móviles verificadas (GitHub, dic-2026)

| Biblioteca | Repo | ★ | Licencia | Para qué sirve en FabrickStore |
|---|---|---|---|---|
| **Ionic Framework** | `ionic-team/ionic-framework` | 52.9k | MIT | Web components móviles (nav, modales, gestos) si se quiere enriquecer la WebView. |
| **Capacitor** | `ionic-team/capacitor` | 17.4k | MIT | Puente nativo (cámara, push, share) para la WebView, alternativa a `StoreActivity`. |
| **Radix Primitives** | `radix-ui/primitives` | 19.9k | MIT | Patrones accesibles (dialog, tabs, toast, dropdown) como referencia de la biblioteca `components/`. |
| **Headless UI** | `tailwindlabs/headlessui` | 28.9k | MIT | Lógica accesible sin estilos (menús, switches). |
| **Material Design Icons** | `Templarian/MaterialDesign` | 11.3k | Apache-2.0 | 7.000+ iconos; hoy usamos 22 iconos de trazo propios (`components/ui.js`, estilo Lucide). |
| **Material 3 (Compose)** | Android Developers · M3 | — | Apache-2.0 | Guía de Cards: variantes elevated/filled/outlined, shape 12dp, contenido único (aplicada en `components/card-producto.css`). |
| **Flutter** | `flutter/flutter` | 181k | BSD-3 | Solo si se decide UI nativa multiplataforma; hoy la UI es HTML/CSS en WebView (tu patrón FORGE/Merca). |
| **Medusa / Vendure / Sylius** | `medusajs/medusa`, `vendurehq/vendure`, `Sylius/Sylius` | 37.9k / 8.7k / 8.6k | OSS | Backends de e-commerce listos si no quieres escribir el tuyo (se integran vía `/api/productos` y `/api/checkout`). |
| **Stripe** | `stripe/stripe-ios`, `stripe/stripe-android` | 2.6k / 1.5k | MIT | Pagos con tarjeta nativos. |

**Biblioteca propia reutilizable:** `fast/store/www/components/` — un archivo
por componente (botón, card producto, banner, buscador, chips, navbar, footer,
campo, formulario checkout, ítem carrito, login, animaciones) registrados en
`window.FSComponentes`. Copiar la carpeta + `tokens/` lleva todo a otro
proyecto. Referencia de diseño: skill `fabrick-ecommerce` y los 10 repos que
cita (design-anti-slop, impeccable, ui-ux-pro-max, taste-skill, no-slop-ui,
affectui, anthropics/skills, no-slop-design, hallmark, emilkowalski/skills).

## 4 · Cómo se conecta todo (mapa)

```
┌────────────────────────── APP ANDROID (cl.fabrick.store) ──────────────────────────┐
│  StoreActivity (WebView)  ⇄  assets/store/www (sin red, modo demo)                 │
│      │                                                                             │
│      ├─ FSComponentes (biblioteca UI) ── tokens.css (tema noir rosado)             │
│      ├─ FSEstado (S) ── localStorage: fs_cart_v1 · fs_favs_v1 · fs_sesion_v1       │
│      ├─ FSRouter (vistas, atrás, transiciones)                                     │
│      └─ FSBackend ─────────────► si FS_API_BASE está definido                       │
└───────────────────────────────────────┬───────────────────────────────────────────┘
                                        │ HTTPS JSON (timeout 8 s)
                                        ▼
        ┌──────────────────── BACKEND (ej. server.mjs en Go/Rust/Node) ─────────────┐
        │  GET  /api/productos        → catálogo (Medusa/Vendure/DB propia)         │
        │  POST /api/checkout         → recalcula total, crea pedido, → pago        │
        │  POST /api/auth/login       → sesión                                      │
        │  (a agregar) /api/auth/register · /api/perfil · /api/pedidos/mios         │
        │  (a agregar) /api/pago/intent (Stripe/Webpay) · /api/envio/cotizar         │
        │  (a agregar) correo (Resend/SMTP) · push (FCM) · WhatsApp                    │
        └──────────────────────────────────────────────────────────────────────────┘
```

## 5 · Qué falta para «operar» de verdad (checklist)

- [x] Flujo de compra completo (carrito → checkout → completa/fallida/timeout).
- [x] Modo demo operativo sin red (todo local y persistente).
- [x] Contrato backend + servidor de referencia probado (200/201/402/200).
- [x] Tema noir rosado, biblioteca de componentes, animaciones de inicio.
- [ ] Levantar el backend real (este `server.mjs` o Go/Rust) y definir
      `FS_API_BASE` + permiso INTERNET.
- [ ] Sustituir la tarjeta demo por Stripe PaymentSheet / Webpay (paso 2).
- [ ] Catálogo real desde la nube (hoy `datos.js` local) y stock por talla.
- [ ] Correo de confirmación (Resend/SMTP) y facturación si aplica.
- [ ] Prueba en el teléfono: instalar APK 1.3.0 y recorrer la lista de
      verificación de `docs/FABRICKSTORE-RECORRIDO.md`.
