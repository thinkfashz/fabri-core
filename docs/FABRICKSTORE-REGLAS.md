# FabrickStore · Reglas de la app (interfaz, motion y offline)

Documento maestro de FabrickStore 1.4.0: cómo se ve, se comporta, se anima y
se carga sin internet. Es normativo: todo cambio nuevo respeta estas reglas.
Complementa a `docs/FABRICKSTORE-RECORRIDO.md` (recorrido del usuario) y
`docs/FABRICKSTORE-API.md` (APIs y bibliotecas).

---

## 1 · Principios

1. **App móvil real, no página web**: una sola columna, pulgar primero, targets
   de 44 px, barra inferior flotante, chrome translúcido, áreas seguras.
2. **Minimalista, moderna y elegante**: negro profundo, blanco y **un solo
   acento rosado**; nada de colores sueltos. El aire y la tipografía hacen la
   jerarquía, no los bordes.
3. **100 % offline**: la app no necesita red para arrancar ni para comprar en
   modo demo. Ningún recurso externo en el arranque (ver §7).
4. **Movimiento físico (Apple Design)**: responde al tocar, sigue el dedo 1:1,
   nunca bloquea, vuelve con resortes, respeta `prefers-reduced-motion`.
5. **Componentes primero**: toda pieza reutilizable vive en `www/components/`
   con su registro en `window.FSComponentes` y su CSS hermano.
6. **Cambios quirúrgicos**: cada pantalla y cada módulo tienen su archivo.
   Editar una card no toca el carrito; editar el carrito no toca el checkout.

## 2 · Arquitectura y responsabilidades

```
fast/store/
├── AndroidManifest.xml · res/          cl.fabrick.store · tema oscuro #07070A
├── java/cl/fabrick/store/
│   · StoreActivity.kt                  WebView + botón atrás → FS.back()
│   · ActivosStore.kt                   sirve assets/store/www en https://store.local/
├── backend/                            server.mjs (referencia) + catalogo.json
├── pruebas/recorrido.mjs               E2E Chrome headless (CDP)
└── www/
    ├── tokens/tokens.css               ÚNICA fuente de verdad visual (tema noir rosado)
    ├── components/                     biblioteca reutilizable (un JS + CSS por componente)
    ├── styles/screens.css              layouts shell (splash, home, nosotros, contacto)
    ├── core/                           estado.js · router.js · backend.js · app.js
    ├── modules/                        catalogo · producto · carrito · checkout · auth · animaciones
    └── index.html                      estructura de vistas + orden de carga
```

**Orden de carga obligatorio** (`index.html`): `ui.js` → `core/estado` →
`core/backend` → `core/router` → `datos.js` → módulos → `spring.js` →
`motion.js` → componentes (`registro`, `logo`, `sheet`, `boton`, `empty`,
`card-producto`, `banner`, `buscador-filtro`, `navbar-footer`, `formulario`,
`checkout-form`, `carrito-item`, `login-form`) → `core/app.js` (bootstrap).
CSS: tokens → base → boton → logo → campo → sheet → empty → buscador-filtro →
card-producto → navbar → cantidad → toast → screens → módulos → login → motion.

**Namespaces globales** (nunca variables sueltas entre módulos):

| Namespace | Archivo | Expone |
|---|---|---|
| `FSU` | components/ui.js | `ico`, `pintarIconos`, `toast`, `eur`, `esc`, `ICO` |
| `FSEstado` | core/estado.js | `S`, `prod`, `esFav`, `guardarCarrito`, `totalCarrito`, `leerLS`, `guardarLS` |
| `FSRouter` | core/router.js | `show`, `ir`, `atras` (+ `window.FS.back` para Android) |
| `FSBackend` | core/backend.js | `checkout`, `login`, `productos`, `TIMEOUT_MS` |
| `FSCatalogo` | modules/catalogo | `cardHtml`, `marcarUnaVez`, `pintarHome/Marcas/Categorias` |
| `FSProducto` | modules/producto | `abrir`, `pintar`, `enganchar`, `moverColor` |
| `FSCarrito` | modules/carrito | `pintar`, `pintarFavoritos`, `toggleFav`, `enganchar` |
| `FSCheckout` | modules/checkout | `abrir`, `enganchar`, `pintarResumen` |
| `FSAuth` | modules/auth | `sesion`, `enga	nchar`, `pintarCuenta`, `decidirDestino` |
| `FSSpring` | modules/animaciones/spring.js | `animar`, `proyectar`, `elastico`, `reduce` |
| `FSComponentes` | components/* | `boton`, `iconoBoton`, `cardProducto`, `banner`, `buscador`, `filtroChips`, `navbar`, `footer`, `campo`, `formularioCheckout`, `carritoItem`, `login`, `logo`, `sheet`, `empty`, `animaciones` |
| `FSSheet` | components/sheet.js | `abrir(opciones)`, `cerrar()` |

## 3 · Tokens (tokens/tokens.css)

### 3.1 Espaciado — una sola rampa de 4 px
`--sp-0` 0 · `--sp-1` 4 · `--sp-2` 8 · `--sp-3` 12 · `--sp-4` 16 · `--sp-5` 20 ·
`--sp-6` 24 · `--sp-7` 28 · `--sp-8` 32 · `--sp-10` 40 · `--sp-12` 48 · `--sp-16` 64.
**Prohibido** usar valores fuera de la rampa (10, 14, 18, 22…) en código nuevo.
El margen de página es `--sp-4` (16 px).

### 3.2 Formas (Material 3)
`--r-xs` 4 · `--r-sm` 8 · `--r-md` 12 · `--r-lg` 16 · `--r-xl` 24 · `--r-full` 999.
Cards de producto: `--r-md` (12 dp, forma medium de M3 Cards).

### 3.3 Color — «noir rosado» (M3, tema oscuro)
| Rol | Valor |
|---|---|
| background | `#07070A` |
| surface / surface-variant | `#111116` / `#1A1A22` |
| on-surface / on-surface-variant | `#FFFFFF` / `#9C9CAB` |
| **primary (acento)** | **`#FF4D8D`** (rosado) |
| primary-container / on | `#3D1024` / `#FFD3E5` |
| secondary | `#F5F5F7` (blanco) |
| outline / strong | `rgba(255,255,255,.10)` / `.20` |
| error | `#FF6B7A` |

**Luz y material** (todo gradiente/glass/glow sale de aquí):
`--grad-app` (fondo con halos rosados), `--grad-pink` (botones y acentos),
`--grad-surface` (cards), `--grad-pink-suave`, `--glass` (chrome translúcido),
`--glow-pink` (sombra rosada), `--glow-rosa` (anillo de foco),
`--brillo-mate` (línea de luz superior `inset 1px`), `--sombra-caja`,
`--textura` (trama diagonal sutil de las cards).

Reglas de color: texto siempre sobre su rol `on-*` (contraste ≥4,5:1);
éxito/riesgo solo en mensajes; **no** agregar un segundo acento.

### 3.4 Tipografía
Sistema: `-apple-system, system-ui, "SF Pro Text", Roboto, Segoe UI, Arial`.
Marca y titulares hero: serif `Georgia` (`--fuente-display`, con cursiva).
Escala: caption 11/16 · small 12/16 · body 14/20 · body-lg 16/24 ·
title 18/24 · title-lg 22/28 · display 24/32. Nunca <11 px.
Titulares grandes: tracking negativo (`-0.015em`…`-0.02em`); cuerpo: 0.
Cifras: `font-variant-numeric: tabular-nums` (clase `.num`).

### 3.5 Movimiento
`--curva: cubic-bezier(.22,1,.36,1)` · `--dur-rapida: 150ms` ·
`--dur-normal: 260ms`. Para gestos usar **springs** (§5), no curvas.

## 4 · Componentes (biblioteca)

| Componente | API | Notas de interfaz |
|---|---|---|
| Botón | `FSComponentes.boton({texto, variante, bloque, icono, iconoDer, tipo, id, datos})` | Variantes: primary (degradado rosado + glow), secondary, ghost, white. Alto ≥44 |
| Icono-botón | `iconoBoton({icono, ar, sobreFoto, marcado, clase, datos})` | 44×44, glass si va sobre foto |
| Logo | `logo({tam, texto})` | Marca FS en cuadrado rosado con esquinas 19/64, degradado y monograma serif |
| Card producto | `cardProducto(p, {favorito, indice})` | M3: elevated por defecto; clases `--filled`, `--outlined` |
| Banner | `banner({id, titulo, sub, cta, foto})` | Promo con degradado oscuro→rosado |
| Buscador | `buscador({id, placeholder, filtros, filtroId})` | Input group vidrio + botón filtros |
| Chips | `filtroChips(opciones, activa, dataAttr)` | Fila deslizable; activo rosado |
| Navbar | `navbar(items, activo)` | 5 destinos, pill flotante de vidrio; badge opcional |
| Footer | `footer({nota, legal, anio})` | Logo FS + frase + legal |
| Campo | `campo({etiqueta, id, tipo, icono, placeholder, autocomplete, inputmode, clase, oculto})` | Label 11 uppercase + input 48 px; icono opcional a la izquierda |
| Formulario checkout | `formularioCheckout()` | Datos → entrega → pago → resumen → confirmar |
| Ítem carrito | `carritoItem(p, item, indice)` | Miniatura + variante + stepper + borrar |
| Login | `login()` | Hero con logo + tabs + campos con icono + switch + enlace clave |
| Empty | `empty({icono, titulo, texto, accion})` | Estado vacío con círculo rosado |
| Sheet | `FSSheet.abrir({titulo, subtitulo, cuerpo, acciones})` | Hoja inferior con backdrop, cierre por ✕/fondo y **arrastre** (umbral 90 px o 650 px/s). Patrón Rust/UI Sheet |
| Toast | `FSU.toast(texto)` | 2,4 s, abajo, borde rosado |
| Switch | CSS `.fs-switch` (checkbox + pista) | Lo usa el login para «Recordar sesión» |
| Stepper / Talla | CSS `.fs-stepper`, `.fs-size` | Cantidad 1–9; tallas 36–43 |

Todos los estilos de un componente viven en su CSS hermano de `components/`.
Un componente nuevo = archivo JS que registra en `FSComponentes` + su CSS +
<script>/<link> en `index.html` + fila en esta tabla.

## 5 · Reglas de animación (Apple Design)

Implementación: `modules/animaciones/spring.js` (física) + `motion.js`
(interacciones) + `motion.css` (keyframes CSS). *Inspirado en la guía
`apple-design` del entorno.*

1. **Respuesta inmediata** — todo control da feedback en `pointerdown`, no al
   soltar: clase `.fs-press` para botones, iconos, chips, tallas, dots, thumbs
   y destinos de la barra (escala 0.94–0.98). Sin esperas artificiales.
2. **Manipulación directa 1:1** — la foto del producto sigue el dedo en
   horizontal (`translateX` + rotación leve + escala) mientras se desliza; la
   inclinación 3D de la card sigue la posición del puntero (rotateX ±8°,
   rotateY ±10°, escala 0.972).
3. **Interrumpibilidad** — un nuevo toque cancela la animación vigente
   (`FSSpring.animar(...).cancel()`) y parte del valor actual; nunca se bloquea
   la entrada durante una transición.
4. **Springs** — `FSSpring.animar({desde, hasta, velocidad, rigidez, amortiguacion})`:
   rigidez ~200, amortiguación ~26 ⇒ crítica (sin rebote) para volver al
   reposo; ~320 / 30 mientras se sigue el dedo. Solo botones simples usan
   transiciones CSS.
5. **Velocity handoff + momentum** — al soltar la foto se calcula
   `proyeccion = dx + vx · 0,12`; si |proyección| ≥ 48 px cambia de colorway,
   si no, vuelve con el resorte usando la velocidad de salida. `FSSpring.proyectar(v)`
   para inercia general.
6. **Rubber-banding** — en los bordes de la galería el desplazamiento se
   resiste con `FSSpring.elastico(sobra, límite, 0.4)`; al arrastrar la hoja
   hacia arriba se resiste ×0.28.
7. **Consistencia espacial** — navegar avanza entrando desde la derecha y
   volver entra desde la izquierda (`router.js`: clases `.entra` / `.atras`).
   Las hojas suben desde abajo y bajan por el mismo camino.
8. **Materiales** — topbar, barra inferior, barra de compra y hoja usan vidrio:
   `rgba` oscuro + `backdrop-filter: blur(...) saturate(...)` + hairline
   `inset 0 1px 0 rgba(255,255,255,.08)`.
9. **Tipografía óptica** — tracking negativo en display, leading inverso al
   tamaño; pesos 600/700/800 concentrados en títulos y cifras.
10. **Entrada escalonada** — las cards entran con `--i` (45 ms de retardo por
    índice), solo la primera vez por grilla (`.sin-anim` tras 1,1 s).
11. **Reduced-motion** — con `prefers-reduced-motion: reduce` se apaga la
    física y las flotaciones; las transiciones se vuelven fade de 180 ms.
12. **Sin animación decorativa infinita** salvo el flotar suave de la
    zapatilla hero (splash/promo/nosotros), que también se apaga.

## 6 · Interacción y flujos (resumen)

El recorrido completo está en `docs/FABRICKSTORE-RECORRIDO.md`. Reglas fijas:
- Navegación inferior con 5 destinos (Inicio, Tienda, Favoritos, Carrito con
  badge, Perfil); oculta en Splash, Detalle, Checkout, Confirmada, Fallida y
  Login. Perfil sin sesión lleva a Login; con sesión, a Nosotros.
- Botón atrás de Android → `FS.back()` (historial); cierra la app solo en
  Splash/Home sin historial.
- Al tocar una card se abre el detalle con galería (swipe o miniaturas),
  talla, color, cantidad, «Guía de tallas» (Sheet), favorito y compartir.
- El carrito persiste en `localStorage.fs_cart_v1`; favoritos en
  `fs_favs_v1`; sesión en `fs_sesion_v1`. Único acceso: `core/estado.js`.
- Checkout: validación con mensaje en rojo + shake; espera con skeleton y
  límite de 8 s; éxito → `v-confirmada` (carrito vaciado); fallo →
  `v-fallida` (carrito y datos conservados).

## 7 · Offline (regla dura)

1. **Cero recursos externos en el arranque**: nada de CDN, fuentes remotas,
   imágenes ni scripts de terceros. Iconos, logo y zapatillas son SVG
   generados por JS; las tipografías son las del sistema.
2. **Todo el contenido vive en la APK**: `assets/store/www/*` (HTML, CSS, JS).
   `ActivosStore` lo sirve desde `https://store.local/`; el WebView no lee la
   red para pintar.
3. **Datos locales**: catálogo en `modules/catalogo/datos.js`; estado en
   `localStorage`; el backend (`FSBackend`) corre en modo demo local si no se
   define `window.FS_API_BASE`.
4. **Sin permiso INTERNET** actualmente (ni cámara, ni ubicación). Si se
   conecta backend real, agregar solo `INTERNET` (y nada más).
5. **Sin service worker necesario** en la APK (los assets son locales). Para
   publicar la carpeta `www/` en web funciona igual: es estática.
6. **Cómo verificar offline**: `grep -rn "https\?://" fast/store/www` solo debe
   mostrar enlaces abiertos por el usuario (Google Maps en Contacto) o la
   constante configurable `FS_API_BASE`; ninguna carga automática.
7. **Arranque**: no se llama `fetch` en `iniciar()`. La primera pintura es
   inmediata; el splash anima y se sale sin esperar red.

## 8 · Accesibilidad y copy

- Targets táctiles ≥44 px (botones, iconos, chips, filas, inputs 48).
- Foco visible rosado (`:focus-visible` outline 2px + `--glow-rosa`).
- Contraste: blanco sobre `#07070A`; grises ≥ `#9C9CAB`; texto sobre rosado es
  blanco.
- `aria-label` en botones solo-icono; `role=tablist` en tabs; `role=dialog`
  en la hoja; `aria-live` en el toast.
- Todo el texto visible en **español de Chile**; nombres de marca/modelo se
  mantienen. Cifras con formato es-CL.

## 9 · Datos: cómo agregar un producto

Editar SOLO `www/modules/catalogo/datos.js`:

```js
{
  id: "unico", nombre: "Modelo", marca: "Marca", precio: 129.99,
  rating: 4.8, resenas: 40, cat: "classic", tipo: "baja", // o "sandalia"
  desc: "Una o dos frases en español.",
  colorways: [ COL("Nombre color", "#UPPER", "#ACCENT", "#SOLE", "#FONDO_OSCURO") ]
}
```

- `bg` (último color) debe ser oscuro (el tema es negro); mezclar ≈14 % del
  color con `#0D0D12`.
- Categorías válidas: `todas`, `lifestyle`, `running`, `classic`, `chunky`,
  `slides`, `kids`, `sale`. Marca nueva: agregar a `marcas`/`FS_DATA.marcas`.
- El dibujo (`FS_ZAPATO`) y las cards se adaptan solos.

## 10 · Rendimiento

- Sin framework ni dependencias; JS plano y CSS con variables.
- Animar solo `transform` y `opacity`; `will-change` puntual en cards y foto.
- Física con `requestAnimationFrame` y `dt` acotado (máx. 32 ms).
- Imágenes: SVG en línea (sin peticiones ni decodificación de bitmaps).
- Evitar listeners por elemento en listas re-pintadas: delegación en
  `document` (cards, carrito, favoritos).

## 11 · Pruebas y compilación

```sh
# 1) sintaxis
for f in fast/store/www/core/*.js fast/store/www/components/*.js fast/store/www/modules/*/*.js; do node --check "$f"; done

# 2) demo en navegador
python3 -m http.server 8124 --directory fast/store/www

# 3) E2E (Chrome headless por CDP)
node fast/store/pruebas/recorrido.mjs     # bootstrap, detalle, carrito, checkout ok y fallido

# 4) APK
bash build-store.sh                        # → out/FabrickStore-<versión>.apk
```

Lista de verificación antes de entregar: sin errores de consola; detalle abre;
color y talla funcionan; carrito y checkout completo/fallido; login y ojo;
logo centrado visible; hoja de tallas; `prefers-reduced-motion` no rompe.

## 12 · Convenciones

- Prefijos CSS: `fs-` general, `fs-<componente>__<parte>`, `fs-<componente>--<variante>`.
- Funciones y variables en español; JS ES5 (`var`, `function`) para WebView
  antiguos; sin flechas ni `let`/`const` en el código de la app.
- Sin `innerHTML` con datos sin escapar: usar `FSU.esc`.
- Un archivo de componente = un archivo de estilos (salvo logo/campo/empty/sheet
  ya separados).
- Cambiar versión: `fast/store/AndroidManifest.xml` (`versionCode` +1) y
  `versionName`; `build-store.sh` lee la versión del manifiesto.
