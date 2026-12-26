# FabrickStore · Recorrido del usuario (de inicio a compra final)

Guía oficial de la lógica de navegación y de la máquina de estados de la
tienda. Sirve para operar la app, para extenderla y para probar el flujo
completo. Cada paso indica la vista (`section#v-*`), lo que puede hacer el
usuario y **qué API se llama** (contrato en `core/backend.js`).

```
                          ABRIR APP
                             │
                             ▼
                 ┌──────────────────────┐
                 │  1. SPLASH           │  marca + zapatilla + "Explorar ahora"
                 │  v-splash            │  (o "Saltar") — salida animada 310 ms
                 └──────────┬───────────┘
                            ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 2. HOME  v-home                                                          │
│    buscador (filtra en vivo) · banner → Categorías · marcas (chips)     │
│    Tendencias (2) · Todos los productos (12)       [barra inferior]      │
└──────┬───────────────────┬───────────────────────┬──────────────────────┘
       │ tocar producto    │ corazón               │ nav
       ▼                   ▼                       ▼
┌──────────────┐   ┌──────────────┐   ┌────────────────────────────────────┐
│ 4. DETALLE   │   │ 3. CATEGORÍAS│   │ Inicio · Tienda · Favoritos ·      │
│  v-producto  │   │  v-categorias│   │ Carrito (badge) · Perfil           │
└──────┬───────┘   └──────────────┘   └───────────────┬────────────────────┘
       │ Agregar al carrito                            │ Perfil sin sesión
       ▼                                               ▼
┌──────────────┐                              ┌──────────────────┐
│ 5. CARRITO   │                              │ 10. LOGIN        │
│  v-carrito   │                              │  v-login         │
└──────┬───────┘                              └──────────────────┘
       │ Finalizar compra
       ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 6. CHECKOUT  v-checkout  (formulario de compra)                          │
│    datos → entrega (retiro/despacho) → pago (efectivo/transferencia/     │
│    tarjeta) → notas → resumen → Confirmar                                │
└──────┬───────────────────────────────┬───────────────────────────────────┘
       │ éxito (201)                   │ fallo (402 / 422 / red / 8 s)
       ▼                               ▼
┌────────────────────┐        ┌──────────────────────────┐
│ 7a. COMPRA COMPLETA│        │ 7b. COMPRA FALLIDA       │
│  v-confirmada      │        │  v-fallida               │
│  nº, total, pago   │        │  motivo · Reintentar ·   │
│  carrito vaciado   │        │  carrito conservado      │
└────────┬───────────┘        └──────────┬───────────────┘
         │ Seguir comprando              │ Reintentar → vuelve a 6
         ▼                               ▼
       HOME                            CHECKOUT
```

## 1 · Arranque (splash) — `v-splash`

- Entrada escalonada de la marca (monograma → zapatilla → titular → botón).
- Acciones: **Explorar ahora** o **Saltar** → HOME (con salida animada de
  310 ms; si se toca dos veces, el destino se reprograma, nunca dos pantallas).
- No se llama ninguna API. La barra inferior está oculta.

## 2 · Inicio — `v-home`

- **Buscar**: al escribir filtra en vivo sobre el catálogo (nombre o marca).
- **Banner de promoción** → CATEGORÍAS.
- **Marcas** (All · Nike · Adidas · New Balance · Puma · Vans · Reebok): filtra
  la grilla de «Todos los productos».
- **Tendencias**: 2 productos destacados (`af1`, `nb530`).
- **Todos los productos**: grilla de los 12 con contador visible.
- En cada **card de producto** (guía Material 3: elevated/filled/outlined,
  forma 12dp, contenido único): tocar la foto/tarjeta → **DETALLE**; tocar el
  corazón → favorito (persiste).
- API: opcional `FSBackend.productos()` (GET `/api/productos`) si hay servidor;
  en modo demo usa el catálogo local `FS_DATA` (sin red).

## 3 · Categorías — `v-categorias`

- 8 tarjetas (Todas las zapatillas · Estilo de vida · Para correr · Clásicos ·
  Voluminosas · Sandalias · Niños · Ofertas).
- Tocar una → vuelve a HOME con esa categoría aplicada al filtro.

## 4 · Detalle de producto — `v-producto`

- Cabecera: volver (atrás en el historial), corazón (favorito), compartir
  (Web Share o toast).
- **Galería**: foto grande `1/N` + miniaturas por colorway (tocar cambia
  color; la foto entra con fundido).
- Nombre, precio, estrellas + reseñas, descripción, beneficios (envío,
  originales, devolución).
- **Talla** 36–43 (guía de tallas) · **Color** con puntos · **Cantidad**
  (stepper 1–9).
- **Agregar al carrito** (barra de compra fija abajo, translúcida): agrega
  `{clave: id|talla|color, id, talla, cw, qty}` a `S.cart` y navega a CARRITO.
- Estado: `S.det = { id, cw, talla, cant }`. La barra inferior se oculta.

## 5 · Carrito — `v-carrito`

- Título «Tu carrito (n)» y **Vaciar**.
- Filas: miniatura, nombre, variante (`Color • talla`), precio, borrar y
  stepper −/+ (bajar a 0 quita el ítem).
- **Resumen del pedido**: Subtotal · Envío (Gratis) · Total.
- **Finalizar compra** → CHECKOUT. Si está vacío: «Explorar tienda» → HOME.
- Persistencia: `localStorage.fs_cart_v1` y badge del carrito.
- API: ninguna (carrito local). El detalle viaja al checkout.

## 6 · Checkout — `v-checkout` (formulario de compra)

Formulario en una página, en español:

1. **Tus datos**: nombre, correo, teléfono (validados: nombre ≥2, correo con
   formato, teléfono ≥8 dígitos).
2. **Entrega**: Retiro en tienda (gratis) o Despacho a domicilio (+€4,90;
   **gratis desde €200**) → al elegir despacho aparecen dirección y comuna
   (obligatorias).
3. **Pago**: Efectivo al recibir · Transferencia · Tarjeta (campo de número
   que aparece solo con tarjeta; modo prueba: **terminada en 0002 = rechazo**).
4. **Nota** opcional.
5. **Resumen**: ítems, subtotal, envío y total. El botón dice el total.
6. **Confirmar compra** → estado `procesando` (botón bloqueado + skeleton,
   «límite de espera: 8 segundos»).

- API: **`POST /api/checkout`** (`FSBackend.checkout`) con
  `{items, cliente, envio, pago, tarjeta, total}`.
- Errores de validación en cliente: caja roja bajo el botón + shake.
- Errores de servidor: `402 PAGO_RECHAZADO`, `422 DATOS_INVALIDOS`,
  `SIN_CONEXION`, `TIEMPO_AGOTADO` (8 s). **Nunca** se pierde el carrito en
  un fallo.

## 7 · Resultado — `v-confirmada` / `v-fallida`

- **Compra completa** (`v-confirmada`): check animado, número de pedido
  (`FS-XXXXXX`), total, método de pago y correo del comprobante. El carrito
  **se vacía**. Botón **Seguir comprando** → HOME.
- **Compra fallida** (`v-fallida`): motivo legible, mensaje «no se hizo ningún
  cargo; tu carrito y tus datos siguen guardados». Botones **Reintentar
  compra** (vuelve al formulario con todo cargado) y **Volver al carrito**.
- Si fue `TIEMPO_AGOTADO`, el mensaje explica el límite de 8 s y que no hubo
  cargo.

## 8 · Favoritos — `v-favoritos`

- Grilla de productos marcados con el corazón (o estado vacío con guía).
- Persistencia: `localStorage.fs_favs_v1`. Tocar tarjeta → detalle.

## 9 · Nosotros (Perfil) — `v-nosotros`

- Historia de marca, 4 sellos de confianza, **caja de cuenta** (con sesión:
  nombre/correo y «Cerrar sesión»; sin sesión: «Iniciar sesión»).
- «Saber más» → CONTACTO.

## 10 · Login — `v-login`

- Tabs **Ingresar / Crear cuenta**; correo; contraseña (Mostrar/Ocultar);
  «Recordar mi sesión»; error inline + shake; botón principal; **Entrar como
  invitado**.
- API: **`POST /api/auth/login`** (`FSBackend.login`). Demo local si no hay
  servidor. La sesión `{nombre, correo, invitado?}` se guarda en
  `localStorage.fs_sesion_v1`; el avatar del home muestra las iniciales.
- Sin sesión, Perfil y el avatar llevan a LOGIN; con sesión, a NOSOTROS.
- Tras ingresar → HOME con saludo «Hola, <nombre>».

## 11 · Contacto — `v-contacto`

- Teléfono (`tel:`), Instagram, correo (`mailto:`), mapa y «Cómo llegar»
  (Google Maps). Sin API propia.

## Navegación global

- **Barra inferior** (5 destinos): Inicio · Tienda (Categorías) · Favoritos ·
  Carrito (badge con cantidad) · Perfil. Se oculta en Splash, Detalle,
  Checkout, Confirmada, Fallida y Login.
- **Botón atrás de Android**: `FS.back()` → vuelve a la vista anterior del
  historial; si no hay historial y está en Home/Splash, cierra la app.
- Transiciones direccionales: avanzar entra desde la derecha; volver desde la
  izquierda; todo respeta `prefers-reduced-motion`.

## Máquina de estados (resumen técnico)

| Estado | Dónde vive | Se guarda |
|---|---|---|
| Vista actual + historial | `S.vista`, `S.historial` (`core/estado.js` + `core/router.js`) | — |
| Carrito `[{clave,id,talla,cw,qty}]` | `S.cart` | `localStorage.fs_cart_v1` |
| Favoritos `[id]` | `S.favs` | `localStorage.fs_favs_v1` |
| Sesión `{nombre,correo,invitado?}` | `fs_sesion_v1` (`modules/auth`) | `localStorage.fs_sesion_v1` |
| Detalle abierto `{id,cw,talla,cant}` | `S.det` | — |
| Filtros Home (marca, cat, texto) | `S.marca`, `S.cat`, `S.texto` | — |

## Lista de verificación del recorrido (pruébalo así)

1. Abrir → Splash → Explorar ahora.
2. Home: buscar «nike» → aparecen 4; tocar una card → Detalle.
3. Cambiar color y talla, cantidad 2 → Agregar al carrito.
4. Carrito: subir/bajar cantidad → Finalizar compra.
5. Checkout: llenar datos, Retiro + Efectivo → Confirmar → **Compra completa**
   con número de pedido (carrito en 0).
6. Repetir con **Tarjeta 4111 1111 1111 0002** → **Compra fallida** con motivo
   y carrito conservado → Reintentar.
7. Perfil sin sesión → Login → correo + clave (6+) → Hola, nombre; Cerrar
   sesión.
