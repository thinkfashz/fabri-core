# FabrickStore · tienda de sneakers (app nueva)

App de tienda construida pantalla por pantalla desde la referencia visual del
usuario, con la especificación de diseño del proyecto (`docs/DISENO.md`:
escala única de 4 px, tipografía y formas Material 3, targets ≥44) y la
gramática de componentes de **Rust/UI** (catálogo shadcn-style para Dioxus:
Button, Card, Chips, Badge, Avatar, Bottom Nav, Input Group, Stepper, Toast).

**Paquete:** `cl.fabrick.store` · **Versión:** 1.4.0 (versionCode 6) ·
**Compilación:** `bash build-store.sh` (mismo pipeline sin Gradle que
MercaFabrick) → `out/FabrickStore-1.4.0.apk`.

## Estructura modular (cambios rápidos y precisos)

```
fast/store/
├── AndroidManifest.xml                  paquete, versión, actividad
├── res/                                 ícono y tema (valores)
├── java/cl/fabrick/store/
│   ├── StoreActivity.kt                 WebView a pantalla completa, botón atrás delega en FS.back()
│   └── ActivosStore.kt                  sirve assets/store/www en https://store.local/
└── www/
    ├── tokens.css     ← TOKENS GLOBALES: espaciado (rampa 4), formas M3 4/8/12/16/24,
    │                    roles de color M3 (tema claro cálido de la captura),
    │                    escala tipográfica. Cambiar aquí = cambia toda la app.
    ├── components.css ← COMPONENTES (variantes Rust/UI): fs-btn (--primary/--secondary/
    │                    --ghost/--white), fs-icon-btn, fs-badge, fs-avatar,
    │                    fs-input-group, fs-chip, fs-card-prod, fs-bottomnav,
    │                    fs-stepper, fs-size, fs-toast, fs-grid-2.
    ├── screens.css    ← PANTALLAS: un bloque por vista (fs-splash-*, fs-home-*,
    │                    fs-cat-*, fs-det-*, fs-cart-*, fs-about-*, fs-contacto-*).
    │                    Tocar una pantalla = tocar solo su bloque.
    ├── data.js        ← DATOS: catálogo y categorías. Para agregar un producto
    │                    se edita SOLO este archivo (nombre, precio, colorways).
    │                    Incluye el dibujo SVG de cada zapatilla por colorway.
    ├── app.js         ← LÓGICA: router de las 8 vistas, favoritos y carrito
    │                    (localStorage), detalle (talla/color/cantidad),
    │                    checkout simulado, buscador y filtro por marca.
    └── index.html     ← ESTRUCTURA: las 8 <section id="v-*"> + bottom nav.
```

## Las 8 pantallas (como la captura)

1. **Splash** — monograma serif FS + FABRICK STORE, botón SKIP, zapatilla
   grande inclinada sobre fondo rocoso, titular serif «More Than Sneakers.
   *A Lifestyle.*», subtítulo y botón pill blanco «Explore Now».
2. **Home** — marca, campana y avatar; buscador pill con sliders; promo oscura
   «New Season / *New Energy*» con Shop Now; fila de marcas (All, NIKE,
   adidas, NB); **Trending Now** y **All Products** en grilla de 2 (3–4 en
   pantallas grandes).
3. **Categories** — grilla 2×4 con las 8 tarjetas de la captura (All Sneakers,
   Lifestyle, Running, Classic, Chunky, Slides & Sandals, Kids, Sale).
4. **Detalle** — foto grande con contador 1/N, miniaturas por colorway,
   nombre, precio €129.00, estrellas 4.8 (134), descripción, **Size** 36–43
   con Size Guide, **Color** con nombre y puntos seleccionables, stepper de
   cantidad y **Add to Cart**.
5. **Carrito** — filas con miniatura, variante (color • talla), precio,
   stepper −/+ y borrar; **Order Summary** (Subtotal · Shipping Free · Total)
   y Checkout que confirma y vacía el carrito.
6. **Favorites** — grilla con corazón activo; vacío con mensaje guía.
7. **Nosotros** — hero oscuro con zapatilla y monograma, «More Than a Store.
   *Una forma de vestir.*», texto y 4 sellos (Originales, Envío, Pago al
   recibir, Atención 24/7) + botón Saber más.
8. **Contacto** — teléfono, Instagram y correo como filas con icono circular;
   mapa estilizado con pin, dirección y horario; botón «Cómo llegar» (abre
   Google Maps).

## Flujo de uso (lógica)

Splash → Home (buscar/filtrar por marca o categoría) → Detalle (elegir talla,
color y cantidad) → Agregar al carrito → Carrito (ajustar cantidades, quitar,
limpiar) → Checkout. Favoritos se marcan con el corazón desde cualquier
tarjeta y persisten junto al carrito en `localStorage`
(`fs_cart_v1`, `fs_favs_v1`). El botón atrás de Android delega en `FS.back()`:
vuelve a la pantalla anterior y solo cierra la app desde Splash/Home.

## Por qué HTML/CSS/JS y no Rust nativo (todavía)

La captura se replica pixel a pixel más rápido en WebView con los componentes
de arriba, y el mismo `www/` sirve mañana en una app Tauri/Dioxus o envuelto
en Compose. Si se migra la UI a Compose Multiplatform + UniFFI (recomendación
del estudio de bibliotecas), se conservan intactos `tokens.css` (→ `Color.kt`/
`Typography.kt`/`Shapes` M3) y `data.js` (→ modelo de datos), y solo cambia la
capa de render. El núcleo compartido a futuro es el `data.js` → catálogo real
de `fabri-api` (mismo contrato que MercaFabrick: `pedido_crear` con
sku+cantidad), igual que hace MercaFabrick hoy.

## Motion y material (1.1.0, principios Apple Design)

- **Transiciones direccionales** entre pantallas: avanzar entra desde la
  derecha, retroceder desde la izquierda (consistencia espacial); solo
  `transform`/`opacity`, sin bloquear el input (interrumpibles).
- **Respuesta inmediata**: feedback en `pointer-down` (`.fs-press`), latido
  del corazón al marcar favorito y pop del badge del carrito al agregar.
- **Entrada escalonada** de tarjetas la primera vez (`--i` por índice); al
  re-pintar no se repite (`.sin-anim` tras montar).
- **Material translúcido** en topbars y barra inferior (blur + saturate con
  hairline), safe-areas respetadas y overscroll contenido.
- **Detalle con compra fija**: cantidad + Add to Cart en barra pegajosa
  inferior translúcida; la bottom nav se oculta en el detalle (y el atributo
  `hidden` manda sobre su `display`).
- **Flotación** suave de la zapatilla hero (splash/promo/nosotros) y fundido
  del dibujo al cambiar de colorway; todo se apaga con
  `prefers-reduced-motion` (cross-fade).
- **Tipografía**: tracking negativo en títulos grandes y leading inverso al
  tamaño (arregla el solape del titular serif de Nosotros).

Y la zapatilla SVG cambió de silueta (runner baja de perfil con puntera,
cordones, lengüeta y entresuela) — la forma anterior se leía como un sombrero
geométrico en las capturas del teléfono.

## Pendiente de probar en el teléfono

- El render del splash y del detalle (tipografía serif del sistema, tamaño del
  dibujo SVG de cada zapatilla por colorway).
- El flujo completo con el pulgar: bottom nav, stepper de cantidad, talla y
  color, y el botón atrás del sistema entre pantallas.

## Estructura 1.2.0 · jerarquía por módulos (e-commerce completo)

El `www/` monolítico se repartió en carpetas con lógica propia y su
`INSTRUCCIONES.md` en cada una. Skill reusable para futuros proyectos:
`fabrick-ecommerce` (`~/.config/opencode/skills/fabrick-ecommerce/SKILL.md`),
con los 10 repos de diseño de referencia + Apple HIG + Material 3 + Rust/UI.

```
fast/store/
├── backend/                 server.mjs (Node, sin dependencias) + catalogo.json
│                            Contratos: GET /api/productos · POST /api/checkout
│                            (recalcula el total en servidor; 402 tarjeta demo
│                            terminada en 0002) · POST /api/auth/login
└── www/
    ├── tokens/tokens.css            tokens globales (única fuente de verdad)
    ├── components/                  biblioteca reutilizable (components.css + ui.js)
    ├── styles/screens.css           layouts shell (splash/home/nosotros/contacto)
    ├── core/                        estado.js · router.js · backend.js · app.js (bootstrap)
    └── modules/
        ├── catalogo/     datos.js · catalogo.js · catalogo.css
        ├── producto/     producto.js · producto.css
        ├── carrito/      carrito.js · carrito.css
        ├── checkout/     checkout.js · checkout.css   (formulario + completa/fallida)
        ├── auth/         login.js · login.css         (ingresar/crear/invitado/sesión)
        └── animaciones/  motion.js · motion.css       (press, springs, skeleton, check)
```

**Flujo de compra completo:** Carrito → **Finalizar compra** abre el formulario
(`v-checkout`: datos, entrega retiro/despacho, pago efectivo/transferencia/
tarjeta, resumen) → al confirmar, estado *procesando* con skeleton y límite
de espera de **8 s** → **compra completa** (`v-confirmada`, vacía el carrito)
o **compra fallida** (`v-fallida`, conserva carrito y datos para reintentar).
Todo el texto visible quedó en español. El cliente (`core/backend.js`) habla
con el backend real si se define `window.FS_API_BASE`; sin base corre el
adaptador demo local con las mismas reglas.

**Login profesional:** tabs Ingresar/Crear cuenta, mostrar-ocultar contraseña,
recordar sesión, entrar como invitado y cerrar sesión desde Nosotros. Sin
sesión, Perfil y el avatar del home van al login; con sesión, a la cuenta.

**1.2.1 · biblioteca de componentes + animación de inicio.** La biblioteca
Rust/UI quedó partida en un archivo por componente dentro de `components/`
(`boton`, `card-producto`, `banner`, `buscador-filtro`, `navbar-footer`,
`formulario`, `checkout-form`, `carrito-item`, `login-form`, `registro`),
con su CSS hermano (`base`, `boton`, `buscador-filtro`, `card-producto`,
`navbar`, `cantidad`, `toast`), registrados en `window.FSComponentes` para
reutilizar en cualquier pantalla o proyecto. Catálogo y carrito ya delegan
sus filas en la biblioteca; buscador, banner, navbar, footer, checkout y
login se montan desde ella. Y el splash ganó animación de inicio:
entrada escalonada (monograma → zapatilla → titular → textos → botón) y
salida suave al entrar a la tienda, con reduced-motion respetado.

## 1.3.0 · Tema noir rosado, detalle reparado y guías

- **Bug de los detalles de producto**: `producto.js` llamaba a `ir("producto")`
  (variable inexistente; es `window.FSRouter.ir`). Además `carrito.js` usaba
  `marcarUnaVez`, `cardHtml`, `totalCarrito` y `guardarCarrito` sin definirlas
  en su módulo: al arrancar, `pintarFavoritos()` lanzaba ReferenceError y
  detenía todo el cableado. Reparado y verificado en Chrome headless: el
  detalle abre con 8 tallas, foto, precio, carrito, checkout completo y fallido.
- **Tema oscuro «noir rosado»** (negro · blanco · rosado): tokens nuevos en
  `tokens/tokens.css` (background #07070A, primary #FF4D8D, gradientes
  `--grad-app`, `--grad-pink`, vidrio `--glass`, brillo mate, glow rosado).
  Todos los CSS actualizados (botones, buscador, chips, cards M3, navbar glass,
  stepper, tallas, toast, splash, promo, categorías, detalle, carrito, checkout,
  login, topbars). Fotos de producto con fondo oscuro propio por colorway
  (`--foto-bg`) y halo rosado.
- **Cards de producto según la guía M3 Cards**: variedades elevated (por
  defecto), filled y outlined (`fs-card-prod--filled/--outlined`), forma
  medium 12dp, contenido único, padding 16 y estado de presión.
- **Guías nuevas**: `docs/FABRICKSTORE-RECORRIDO.md` (recorrido del usuario de
  inicio a compra, con máquina de estados y checklist) y
  `docs/FABRICKSTORE-API.md` (contrato backend, APIs de pago/envío/correo,
  bibliotecas móviles verificadas en GitHub y mapa de conexión).
- Prueba E2E reutilizable: `fast/store/pruebas/recorrido.mjs` (Chrome headless
  por CDP): completa compra de verdad, verifica compra fallida (tarjeta 0002) y
  carrito conservado.
- Versión FabrickStore 1.3.0 / versionCode 5.

## 1.4.0 · Motion Apple, logo central, login y más productos

- **Motion con física (Apple Design)**: `modules/animaciones/spring.js`
  (`FSSpring.animar`, `proyectar`, `elastico`) y `motion.js`:
  inclinación 3D de las cards con springs (1:1 al puntero, vuelta con física,
  interrumpible); swipe horizontal de colorways en la foto del detalle con
  resistencia elástica en los bordes y momentum al soltar (umbral 48 px o
  velocidad); press feedback extendido a chips y barra; se apaga con
  reduced-motion.
- **Logo centro de la navbar**: componente `logo` (marca FS en cuadrado
  rosado con degradado + monograma serif; wordmark). Home lo muestra centrado
  en la cabecera (campana izquierda, avatar derecha); splash y footer usan la
  misma marca.
- **Login rediseñado**: hero con logo, «Bienvenido a FabrickStore», tabs,
  campos con icono (correo, candado), botón de ojo que alterna icono, switch
  «Recordar sesión», enlace «¿Olvidaste tu clave?», separador y «Continuar
  como invitado».
- **Detalle**: línea de marca + categoría, título «Producto» en la topbar,
  guía de tallas en una **hoja inferior (Sheet)** con tabla EU/largo del pie.
- **Rust/UI UI añadidos**: Sheet (hoja con backdrop, arrastre para cerrar),
  Empty (estado vacío con acción), Switch, Logo, Spring (física).
- **5 productos reales nuevos** (Air Jordan 1 High, Puma Future Rider,
  Off-White Out Of Office, New Balance 550, Air Max 90) → 17 productos;
  tendencias ampliadas.
- **Barra inferior flotante** tipo app (pill de vidrio con indicador rosado).
- **Documento maestro**: `docs/FABRICKSTORE-REGLAS.md` con todas las reglas
  de interfaz, componentes, motion, accesibilidad, offline y convenciones.
- Versión FabrickStore 1.4.0 / versionCode 6.
