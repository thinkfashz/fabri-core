# FabrickStore 1.1.0 · Estructura actual (antes de modificar)

> Foto fiel de lo que existe hoy dentro del APK, levantada el 2026-12-26 desde
> `out/FabrickStore-1.1.0.apk` y el código en `fast/store/`. Sirve de base para
> las próximas mejoras pedidas (mejorar interfaz, cards de producto, detalle,
> formulario de compra/checkout y pasar todo a español) sin romper lo que ya anda.
>
> **APK:** `cl.fabrick.store` · versión **1.1.0** (versionCode 2) · minSdk 26 ·
> targetSdk 34 · **sin permisos** (no pide INTERNET ni cámara) · firma debug ·
> 730.406 bytes en Descargas · SHA-256 `c68d487e5d09b1a7…`

---

## 1 · Qué hay literalmente dentro del APK (16 archivos)

| Archivo dentro del APK | Qué es | Tamaño |
|---|---|---|
| `AndroidManifest.xml` | Package, versión, actividad principal | 2.688 B |
| `classes.dex` | Kotlin compilado (`StoreActivity` + `ActivosStore`) **incluye kotlin-stdlib** | 2.281.704 B |
| `assets/store/www/index.html` | Estructura: las 8 pantallas + bottom nav + toast | 13.697 B |
| `assets/store/www/app.js` | Lógica: router, renders, carrito, favoritos, checkout simulado | 24.157 B |
| `assets/store/www/screens.css` | Layout por pantalla (bloque por vista) | 17.581 B |
| `assets/store/www/components.css` | Biblioteca de componentes `fs-*` + motion 1.1.0 | 14.896 B |
| `assets/store/www/data.js` | Catálogo (12 productos, 8 categorías) + dibujo SVG de zapatillas | 9.984 B |
| `assets/store/www/tokens.css` | Tokens globales de diseño (única fuente de verdad) | 2.917 B |
| `res/drawable/ic_launcher_foreground.xml` + `res/mipmap-anydpi-v26/ic_launcher.xml` | Ícono de la app | ~1,3 KB |
| `res/xml/backup_rules.xml`, `data_extraction_rules.xml` | Reglas de respaldo | ~1,5 KB |
| `resources.arsc` | Recursos compilados (strings/tema) | 1.756 B |
| `META-INF/DEBUG.SF` · `.RSA` · `MANIFEST.MF` | Firma debug | ~4 KB |

No hay imágenes externas, ni fuentes descargadas, ni librerías nativas `.so`:
todo el arte visual son **SVG generados por JS** (`FS_ZAPATO`) y CSS.

## 2 · Árbol de fuentes (`fast/store/`)

```
fast/store/
├── AndroidManifest.xml                  paquete cl.fabrick.store, vc2 / 1.1.0
├── res/
│   ├── drawable/ic_launcher_foreground.xml
│   ├── mipmap-anydpi-v26/ic_launcher.xml
│   └── values/  strings.xml (nombre+desc) · themes.xml (tema claro cálido #F7F3EC) · ic_launcher_background.xml
├── java/cl/fabrick/store/
│   ├── StoreActivity.kt    (83 líneas) WebView pantalla completa; atrás → FS.back()
│   └── ActivosStore.kt     (79 líneas) sirve assets/store/www en https://store.local/
├── www/
│   ├── tokens.css          (96 líneas)   tokens --sp-*, --r-*, roles M3, --tipo-*
│   ├── components.css    (421 líneas)  componentes fs-* + motion 1.1.0
│   ├── screens.css       (455 líneas)  layout por pantalla (8 bloques)
│   ├── data.js           (183 líneas)  FS_DATA (catálogo) + FS_ZAPATO (SVG)
│   ├── app.js            (504 líneas)  router + estado + renders + eventos
│   └── index.html        (237 líneas)  8 <section id="v-*"> + nav + toast
├── lib/                    jars de Kotlin (los descarga build-store.sh; no se editan)
└── out/                    artefactos de build (fuera del repo)
build-store.sh              pipeline sin Gradle: aapt2 → kotlinc → d8 → zip → zipalign → apksigner
```

## 3 · Capas (de abajo hacia arriba)

| Capa | Archivo | Responsabilidad |
|---|---|---|
| **Tokens** | `tokens.css` | Espaciado (rampa 4), formas M3, roles de color, tipografía, `--nav-alto: 64px` |
| **Componentes** | `components.css` | `fs-btn` (primary/secondary/ghost/white), `fs-icon-btn`, `fs-badge`, `fs-avatar`, `fs-input-group`, `fs-chip`, `fs-card-prod`, `fs-bottomnav`, `fs-stepper`, `fs-size`, `fs-toast`, `fs-grid-2`, `fs-sec-tit` |
| **Pantallas** | `screens.css` | Layout de cada vista: `fs-splash-*`, `fs-home-*`, `fs-cat-*`, `fs-det-*`, `fs-cart-*`, `fs-about-*`, `fs-contacto-*`, `fs-mapa` |
| **Datos** | `data.js` | `FS_DATA`: categorías, marcas, productos; `FS_ZAPATO(p, cw)`: SVG por colorway (tipos `baja` y `sandalia`) |
| **Lógica** | `app.js` | Router (`show/ir/atras`), renders (`pintarHome/Marcas/Categorias/Detalle/Carrito/Favoritos`), estado `S`, eventos delegados, toast, checkout simulado |
| **Nativo** | `StoreActivity.kt` + `ActivosStore.kt` | WebView (JS + DOM storage, sin zoom, sin caché), intercepta `store.local`, botón atrás delega en `FS.back()` |

## 4 · Pantallas que existen (8, en `index.html`)

| # | Vista (`id`) | Contiene hoy | Acciones que ya funcionan |
|---|---|---|---|
| 1 | Splash `v-splash` | Monograma FS, SKIP, zapatilla grande flotando, titular serif, Explore Now | SKIP / Explore Now → Home |
| 2 | Home `v-home` | Marca + campana + avatar; buscador; promo oscura; chips de marca; Trending (2) + All Products | Buscar (filtra local), filtrar por marca, abrir producto, ★ favoritos, promo/avatar/campana |
| 3 | Categorías `v-categorias` | Grilla 2×4 con las 8 categorías | Tocar categoría → Home filtrado |
| 4 | Producto `v-producto` | Foto 1/N + thumbs por colorway, nombre, precio €, estrellas, descripción, Size 36–43 + Size Guide, Color con puntos, stepper cantidad, Add to Cart (barra fija) | Cambiar color/talla/cantidad, favorito, compartir, agregar al carrito → Carrito |
| 5 | Carrito `v-carrito` | Filas (miniatura, variante, precio, borrar, stepper), Order Summary, Checkout | Ajustar cantidades, quitar, Clear All, Checkout (confirma y vacía) |
| 6 | Favoritos `v-favoritos` | Grilla de marcados o mensaje vacío | Quitar con el corazón, abrir producto |
| 7 | Nosotros `v-nosotros` | Hero oscuro con zapatilla + monograma, texto, 4 sellos, botón Saber más | Saber más → Contacto |
| 8 | Contacto `v-contacto` | Teléfono, Instagram, correo, mapa estilizado con pin, dirección/horario, Cómo llegar | Llama (`tel:`), correo (`mailto:`), Cómo llegar abre Google Maps |

**Navegación inferior** (`#fsNav`, 5 destinos M3): Home · Shop (=Categorías) ·
Favorites · Cart (badge con cantidad) · Profile (=Nosotros). Se **oculta** en
Splash y en Producto. El botón atrás de Android llama `FS.back()` (historial
propio de vistas; cierra la app solo desde Splash/Home sin historial).

## 5 · Estado y persistencia (todo en el teléfono, sin servidor)

```js
S = {
  vista: "splash",        // pantalla actual
  historial: [],          // pila para el botón atrás
  favs:  leerLS("fs_favs_v1", []),        // ids de productos marcados
  cart:  leerLS("fs_cart_v1", []),        // [{ clave, id, talla, cw, qty }]
  marca: "All", cat: "", texto: "",       // filtros de Home
  det: null               // { id, cw, talla, cant } del detalle abierto
}
```

- `clave` del ítem = `id|talla|índiceColor` (agregar lo mismo suma `qty`).
- Precios en € con formato fijo `€129.00` (`eur()` en app.js). Envío: **Free** siempre (sin cálculo).
- **Checkout hoy**: sin formulario — al tocar Checkout vacía el carrito, muestra
  toast «¡Pedido confirmado!» y vuelve a Home. No registra pedido en ningún servidor.

## 6 · Datos (`data.js` → `window.FS_DATA`)

- **Categorías (8):** todas · lifestyle · running · classic · chunky · slides · kids · sale.
- **Marcas (7):** All · Nike · Adidas · New Balance · Puma · Vans · Reebok.
- **Productos (12):** Air Force 1 '07 (€129, 4 colorways) · New Balance 530 (€139) ·
  Campus 00s (€119) · Dunk Low (€129) · 2002R (€149) · Samba (€119) · Air Max 270 (€159) ·
  RS-X (€149) · Knu Skool (€99) · Club C 85 (€109) · 9060 (€165) · Adilette Slide (€49).
- Cada producto: `{ id, nombre, marca, precio, rating, resenas, cat, tipo, desc, colorways[] }`;
  cada colorway: `{ nombre, upper, accent, sole, bg }` (alimenta SVG, puntos de color y fondos).

## 7 · Iconos y textos

- **22 iconos de trazo propios** en `app.js` (`ICO`): casa, bolsa, corazón, carro,
  usuario, campana, buscar, sliders, atrás, flecha, compartir, basura, escudo,
  camión, tarjeta, audífonos, teléfono, instagram, correo, pin, menú, rejilla.
  Se inyectan en `[data-ico]` al iniciar.
- **Textos visibles hoy mezclan español e inglés** (ej.: «Trending Now», «See All»,
  «Order Summary», «Shipping / Free / Total», «Clear All», «Size», «Size Guide»,
  «Add to Cart», «Your Cart», «Favorites», «Checkout», nav Home/Shop/Favorites/Cart/Profile).
  Pasar todo a español es parte del trabajo pedido a continuación.

## 8 · Lo que NO existe todavía

- ❌ Backend/red: sin permiso INTERNET; el catálogo es local (`data.js`).
- ❌ Formulario de compra: no hay pantalla de checkout con datos (nombre, dirección,
  pago) — solo el botón que confirma.
- ❌ Pago real, login/cuenta, seguimiento de pedido, stock real por talla.
- ❌ Imágenes de producto reales: todo es el SVG `FS_ZAPATO`.
- ❌ Tests automatizados de la app (solo verificaciones manuales por build).

## 9 · Mapa para las próximas modificaciones pedidas

| Pedido | Dónde se toca (sin romper el resto) |
|---|---|
| Mejorar cards de productos | `components.css` (`.fs-card-prod*`) + `app.js` (`cardHtml`) |
| Mejorar el detalle | `screens.css` (`.fs-det-*`) + `app.js` (`pintarDetalle`, `abrirProducto`) |
| Formulario de compra / checkout | **Nueva vista** `v-checkout` en `index.html` + bloque en `screens.css` + paso en `app.js` (desde el botón Checkout del carrito) |
| Todo en español | Textos en `index.html` + strings de `app.js`/`data.js` (sin tocar lógica) |
