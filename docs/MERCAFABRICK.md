# MercaFabrick · la app de compra del barrio

> App Android **aparte** de FORGE CORE STOCK. Package `cl.fabrick.merca`.
> Compra el cliente final: mira los locales publicados, arma el carrito, paga
> en efectivo o por transferencia y avisa el pedido al local por WhatsApp con
> una boleta PDF. No reemplaza ni toca `cl.fabrick.core`.

Estado: **1.4.3** (`versionCode` 10). Fuente en `fast/merca/`.

## 1. Qué hace (y qué no)

| Sí | No |
|---|---|
| Login real contra `/api/auth` (la misma cuenta del panel web) | No administra el local: eso es FORGE CORE STOCK |
| Catálogo real de `/api/mercado` (precios y stock los manda la nube) | No inventa tiendas ni productos si la nube no responde |
| Carrito de **una sola tienda** (la nube crea un pedido por local) | No permite mezclar locales en un pedido |
| Registro del pedido con `pedido_crear` **antes** de avisar | No cobra en línea: el pago se cierra con el local |
| WhatsApp con cliente, productos, total, código y clave de entrega | No abre WhatsApp solo: se muestra la confirmación y el botón |
| Boleta PDF (lista de pedido) guardada en Descargas y compartible | No emite boleta ni factura fiscal (lo dice el documento) |

## 2. Piezas

| Archivo | Qué es |
|---|---|
| `fast/merca/www/index.html` | Cascarón: topbar, pestañas, `#mfMain`, `#mfAuth`, `#mfAuthCanvas` y captura global de errores JS |
| `fast/merca/www/merca.css` | Sistema visual (tokens `--mf-*`), capas de login y app |
| `fast/merca/www/merca.js` | `window.MercaUI`: `esc`, `clp`, iconos SVG, tarjetas de tienda y producto, estados, toast |
| `fast/merca/www/mapa.js` | `window.MercaMapa`: mapa interactivo en canvas (teselas OSM, pines, arrastre, pinch) |
| `fast/merca/www/tienda3d.js` | Visor 3D de la nube: supermercado caminable (Three.js) con texturas y carrito |
| `fast/merca/www/vendor/three.min.js` | Three.js r149 (608 KB) servido desde el APK |
| `fast/merca/www/texturas/` | Texturas HD del visor (muro y metal, CC0) para que funcione sin red |
| `fast/merca/www/tienda3d.css` | Estilos del visor (extraídos de la nube) + adaptación a la APK |
| `fast/merca/www/merca-app.js` | Estado, API, carrito por tienda, catálogo, checkout, éxito, WhatsApp y generador PDF |
| `fast/merca/www/auth.js` | Login/registro real, sesión `fcore.nube`, canvas de fondo, `mostrarPantalla`/`cerrarPantalla` |
| `fast/merca/java/cl/fabrick/merca/MercaActivity.kt` | WebView a pantalla completa, manejador de crash, geolocalización, puente |
| `fast/merca/java/cl/fabrick/merca/ActivosMerca.kt` | Sirve `assets/merca/www` en `https://merca.local/` |
| `fast/merca/java/cl/fabrick/merca/Puente.kt` | `MercaPuente.compartirPdf`: guarda en Descargas y abre el menú de compartir |
| `fast/merca/AndroidManifest.xml` | Package, versión, permisos y meta-data (`canal`, `api`, `panel`, `esquema`) |
| `build-merca.sh` | Pipeline aapt2 → kotlinc → d8 → zip → zipalign → apksigner (mismo de `build-fast.sh`) |

## 3. Sesión compartida con el panel

- La sesión vive en `localStorage["fcore.nube"]` = `{token, exp, usuario}`.
- El dispositivo en `localStorage["fcore.dispositivo"]`.
- Cada llamada a `/api/mercado` manda `Authorization: Bearer <token>` y
  `x-dispositivo: <id>`. Con eso `mis_pedidos` y `pedido_crear` ligan el
  pedido a la cuenta (C09).
- **Ojo:** la sesión del panel **no** sirve como credencial del puente
  APK↔nube de FORGE (ese usa `local_id` + `clave`). Para Merca sí sirve.

## 4. Flujo del pedido

```
Inicio / Mapa ──► Catálogo (tienda) ──► Carrito ──► Compra
                                                      │
                          validaciones (nombre, teléfono,
                          delivery: dirección+comuna, mínimo,
                          efectivo alcanza)
                                                      ▼
                          POST /api/mercado {accion:"pedido_crear",
                            local_id, cliente, telefono, entrega,
                            direccion, comuna_entrega, metodo_pago,
                            pago_con, nota, idempotencia, items[]}
                                                      │
                     ┌────────────────────────────────┴───────────────┐
                     ▼                                                ▼
        ok:true → código, clave_entrega,                 error (SIN_RED)
        vuelto, ahorro, seguimiento                     → «Avisar por WhatsApp
        → pantalla «Pedido registrado»                    igual» (sin registrar)
        → botón WhatsApp + botón PDF
```

- **Qué manda `items[]`**: basta `{ sku, cantidad }` (o `{ codigo, cantidad }`
  si el catálogo usa código de barras, o `{ nombre, cantidad }` si no hay SKU).
  El servidor busca el producto en el catálogo y **reemplaza** nombre y precio:
  el precio que mande el cliente no se usa. Antes exigía `nombre` y `precio`
  aunque los descartaba, y un producto de precio 0 no se podía pedir.
- **Idempotencia**: `S.idem` se genera por intento; repetir el envío (doble
  toque o corte de red) devuelve el pedido ya creado, no lo duplica.
- **Entrega verificada**: `pedido_estado: 'entregado'` exige el `clave_entrega`
  de 4 dígitos que ve el comprador. Sin él responde 409 `CLAVE_ENTREGA`; un
  pedido ya entregado no se puede mover (409 `TERMINADO`).
- **El pedido se registra primero**: así descuenta stock, valida precios y el
  local lo ve en su panel. WhatsApp es el aviso, no el registro.
- **Ya no se abre WhatsApp automáticamente**: se muestra la confirmación (con
  código y clave) y el usuario toca «Enviar por WhatsApp». Evita cierres raros
  y deja ver la boleta antes de salir de la app.

## 5. Mapa oscuro interactivo

Leaflet + teselas **Esri Dark Gray** (base oscura) y **Dark Gray Reference**
(etiquetas transparentes encima), sin claves:

> CARTO (`dark_all`) exige API key desde 2025 y devuelve una tesela con la
> marca «API KEY REQUIRED»; por eso se cambió a Esri. La capa opcional
> **Satélite** (`World_Imagery`) se activa con el checkbox del mismo nombre.

- **Capas**: locales, mi ubicación, ruta y satélite (checkboxes en el mapa).
- **Zoom**: botones + / − y rueda; **modo 3D** que inclina el mapa en
  perspectiva (botón con el cubo).
- **GPS en vivo**: `watchPosition` actualiza el punto azul y las coordenadas.
- **Coordenadas** al pie, actualizadas al mover el mapa.
- **Tiempo de recorrido**: al elegir un local se muestra distancia y minutos
  estimados a pie y en auto, y se puede trazar la ruta punteada.
- **Selección**: pin → tarjeta flotante con logo, nombre, rubro, dirección,
  apertura, tiempos y botones «Ver productos» / «Cómo llegar».
- **Lista de locales**: tarjetas flotantes de vidrio sobre el mapa, en
  carrusel horizontal con scroll-snap (sección 24). Cada una trae logo o
  iniciales, estado y distancia. Se cierran con la × o con la «píldora»
  para volver a abrirlas; al elegir un local el carrusel cede el sitio a su
  tarjeta. El crédito de OSM/Esri vive en su propia franja bajo las tarjetas.
- Si las teselas no cargan (sin red), el mapa sigue mostrando los pines sobre
  el fondo oscuro y la lista funciona igual.

### 5.1 Caché de teselas en el celular (1.4.4)

El mapa abre **al instante** en la segunda apertura y sigue dibujando sin red:

- Cada tesela que baja se guarda en **IndexedDB** (`mf-mapa`, tabla `teselas`,
  keyPath `k`, índice `ts`), con respaldo en un `Map` en memoria.
- Tope **2000 teselas** con descarte LRU: si se llena, se van las más viejas.
- `abrir()` es defensivo: si la base existe sin la tabla (una versión anterior
  corrupta), la cierra y la reabre con `version+1`. Repara bases envenenadas.
- Escritura en **lotes de 64** dentro de una sola transacción: 84 teselas
  sueltas tardaban ~6 s y casi no completaban; así el mapa queda pintado.
- Semáforo de descargas (`MAX_EN_VUELO = 6`): sin él se disparan ~90 peticiones
  de golpe y el navegador las encola todas detrás de la primera.
- **Prefetch** del anillo de 1 tesela tras `moveend` + 900 ms (tope 36 celdas),
  sólo si la pestaña está visible y el usuario no pidió ahorro de datos.
- El mapa **no se destruye** entre páginas (`mapaVivo`): vuelve tal cual, con
  sus teselas ya pintadas, y la vista se recuerda en `localStorage`.

Medido en el teléfono: `red = 84 → 5 → 0` peticiones en tres aperturas
con perfil persistente, y `teselas = 44 → 60 → 60`.

### 5.2 Pines y rutas dibujados en canvas (1.4.4)

Los locales y la ruta no son elementos DOM: se dibujan en un `<canvas>` propio
(`mapa-canvas.js`), que cubre el mapa sin capturar el toque (así el arrastre
sigue funcionando):

- **Pines**: círculo con degradado lima, logo del local recortado en círculo
  (con `crossOrigin`) o iniciales si no hay logo, anillo vivo si está abierto,
  halo al seleccionarlo y etiqueta con el nombre.
- **Ruta**: doble trazo (sombra + halo lima) y un flujo animado que corre en el
  sentido del recorrido.
- Todo se redibuja al mover el mapa y sólo anima cuando algo se mueve; nunca si
  el usuario pidió `prefers-reduced-motion`.
- El toque se escucha en el contenedor, con umbral de 9 px para no confundir un
  paneo con una selección.

### 5.3 Navegación paso a paso con rutas reales (1.4.4)

Botón **«Cómo llegar»** en la ficha del local: navegador tipo Google Maps pero
con software **abierto y gratuito, sin clave ni registro**.

| Modo | Motor | Datos |
|---|---|---|
| Auto | OSRM (`router.project-osrm.org`) | OpenStreetMap |
| Bicicleta | `routing.openstreetmap.de/routed-bike` | OpenStreetMap |
| A pie | `routing.openstreetmap.de/routed-foot` | OpenStreetMap |

- Los tres devuelven `Access-Control-Allow-Origin: *` (verificado), así que la
  WebView los pide directo.
- **Tiempos reales** calculados por la red vial, no estimados por distancia en
  línea recta. La ficha muestra los tres a la vez.
- **«Iniciar recorrido»**: sigue el GPS (`watchPosition`), recalcula la ruta
  desde donde estás cada 20 s o 120 m recorridos, y si te sales más de 400 m.
- **Maniobra siguiente** con flecha (gira a la izquierda/derecha, rotonda, en U,
  rampa…) y su distancia, más **tiempo restante y hora de llegada**.
- **Aviso de llegada** al quedar a 35 m del local.
- Al navegar, la hoja de locales y la ficha ceden el sitio al panel de recorrido
  (la clase `mf-mapa--nav` va en la página, no en `#mfMapa`: el mapa tiene
  `isolation: isolate` y un selector interno no alcanza a la hoja).

Verificado en el harness: `Auto=2 min · Bicicleta=6 min · A pie=11 min`,
maniobra «Sal hacia Agustinas · 175 m», ETA 4 min / llega 18:34 / 2,2 km
restantes, y estado de llegada «✓ Llegaste · Almacén Doña Rosa».

## 6. Visor 3D del mercado (el de la nube)

Se copió **tal cual** el visor de la nube (`web/app/tienda3d.js`, 244 KB) con
sus texturas HD y su CSS, para que la APK dé la misma experiencia:

- Supermercado **caminable en primera persona**: local luminoso (piso cerámico
  blanco, muros claros), seis góndolas con cuatro niveles, letreros en relieve,
  televisor con ofertas, congeladores con puerta de vidrio que se corre con el
  dedo y caja.
- **Productos reales** del local: se instancian cientos de cajas (un
  `InstancedMesh`) con el color de su categoría; al tocar uno se abre su ficha
  con precio, stock y código de barras.
- **Carrito compartido**: `tienda3d.js` llama a `window.Placer`, y la APK
  implementa ese puente (`agregarDesdeVisor`, `resumenDeLocal`) sobre el mismo
  carrito de la app. Lo que agregas en 3D aparece en Carrito y se compra igual.
- **Controles táctiles**: dos joysticks (mover / mirar), botón de correr,
  interacción con lo que miras, mapa del local, cámaras y grabación.
- **Offline**: Three.js y las texturas viven en `assets/merca/www/`, así que el
  visor no necesita red para dibujarse (los datos del local sí vienen de la
  nube).
- Si el equipo pierde el contexto gráfico, el visor lo dice y se puede
  reintentar; nunca queda un rectángulo negro.

Se entra desde el catálogo con el selector **Lista / 3D**. La barra del visor
muestra el total del carrito y el botón «Ver pedido» cierra el 3D y abre el
carrito de la app.

## 7. Chat con el local

Canal directo cliente ↔ local, sobre la misma API (HTTPS + sesión + dispositivo):

- Tabla `mercado_mensajes` (local, pedido opcional, autor, texto, fecha).
- Acciones `mensaje_enviar` y `mensajes_listar`. El cliente entra con su
  sesión; el dueño, con la clave del local.
- En la APK: botón «Chat con el local» en el catálogo y «Escribir al local»
  tras el pedido. Hilo con burbujas, envío y **polling cada 5 s**.
- El dueño responde desde el panel/FORGE con la clave del local (misma API).
- Desde 1.4.6 el mismo chat viaja **cifrado de extremo a extremo** cuando la
  app está emparejada por el enlace (§14): el servidor guarda el sobre y su
  IV, nunca el texto.

## 8. Mi tienda y reseñas del local

- **Mi tienda** (Cuenta → `local_mio`): tus locales con estado, pedidos por
  despachar y botones **Mensajes** (chat como dueño) y **Abrir/Cerrar**
  (`local_estado`).
- **Reseñas del local** en la ficha del catálogo (`resenas_listar`): promedio,
  cantidad y las últimas opiniones.

## 9. Boleta PDF

Generador propio de **PDF 1.4** en JavaScript (Helvetica, multipágina, 46
líneas por página), sin librerías. Estructura válida verificada: cabecera
`%PDF-1.4`, tabla `xref` con offsets correctos, `trailer` y `%%EOF`.

- **Android** (`MercaPuente.compartirPdf`): guarda en `Descargas` vía
  MediaStore (API ≥ 29) o archivo directo, y abre `ACTION_SEND` para compartir.
- **Navegador**: descarga con `Blob`.
- El documento dice «Documento de pedido. No es boleta ni factura fiscal».

## 10. Pantalla negra: qué pasaba (y la causa real)

Hubo dos cosas, y la segunda tapaba a la primera:

1. `auth.js` inyectaba `#mfAuthCanvas { position:fixed; inset:0; background:#050505; z-index:0 }`
   y `merca.css` traía `#mfAuth { display:none }`. Al entrar, el canvas quedaba
   **encima** de la app y la dejaba en negro; el login nunca se retiraba.
2. **La app no arrancaba**: el build compilaba Kotlin con `-no-stdlib` y no
   dexaba `kotlin-stdlib`, así que el `classes.dex` referenciaba
   `kotlin/jvm/internal/Intrinsics` sin tenerlo. La Activity moría al cargar con
   `Failed resolution of: Lkotlin/jvm/internal/Intrinsics;` (pasaba desde la
   1.0.0). El panel de arranque de 1.1.1 fue lo que dejó ver el mensaje.

Arreglo de (1):

- El login es una **capa propia**: `#mfAuth` (panel, `z-index: 901`) y
  `#mfAuthCanvas` (fondo, `z-index: 900`), ambos `display:none` hasta que
  `MercaAuth.mostrarPantalla()` agrega `.mf-auth--visible`.
- `body.mf-auth-bloqueado` oculta topbar, pestañas y `#mfMain` mientras el
  login está abierto.
- Al autenticar: `detenerCanvas()` → `cerrarPantalla()` (quita clases, limpia
  el canvas y vacía el formulario) → recién entonces `alEntrar()` pinta la app.
- `MercaAuth.salir()` vuelve al login, no a una app sin cuenta.

Arreglo de (2): `build-merca.sh` pasa `$KSTD` (kotlin-stdlib) a `d8`, así que
el stdlib queda **dentro** del APK. El archivo pasó de 60 KB a 732 KB.

## 11. Arranque a prueba de pantalla negra

El WebView puede quedar en negro sin dar un solo mensaje (por ejemplo, si la
página principal responde 404, `onReceivedError` no se dispara). Para que eso
no vuelva a pasar:

1. **Panel nativo de arranque**: se pinta antes que la WebView con la versión
   (`v1.1.1 · iniciando interfaz…`). Nunca se ve negro.
2. **La página avisa**: al terminar de pintar, `index.html` llama
   `MercaPuente.listo("ok")` y el panel se retira.
3. **Segundo intento**: si en 12 s no avisó, se recarga la misma interfaz desde
   `file:///android_asset/merca/www/index.html`.
4. **Diagnóstico nativo**: si tampoco así, se muestra un panel con la versión de
   la app, la versión de la WebView, Android/SDK, si la interfaz avisó y los
   últimos mensajes de consola. Botón «Reintentar».
5. **HTTP**: `onReceivedHttpError` captura el 404 del origen propio (antes
   quedaba en blanco).

La versión también se ve en el login (`MercaFabrick v1.1.1`), para confirmar
que la APK instalada es la nueva.

## 12. Compilar y entregar

```sh
bash build-merca.sh            # ~2-4 min (d8 es lo más lento)
# salida: out/MercaFabrick-<versión>.apk
```

- La versión se lee **solo** del manifest (`versionCode`/`versionName`).
- La app maestra se compila aparte: `bash build-fast.sh` →
  `out/FORGE-CORE-STOCK-<versión>.apk` (la versión se define arriba en
  `build-fast.sh` con `VCODE`/`VNAME`, no en el manifest).
- El build verifica que `assets/merca/www/index.html` quedó dentro del APK.
- Entrega fuera de Termux: copiar a `/storage/emulated/0/Download/`.
- Prueba final en el teléfono del usuario: aquí no hay Android para ejecutar.

## 13. Rediseño 1.4.3: cada pantalla es una página

Antes todas las vistas se pintaban dentro del mismo `main` con un solo
encabezado global. Ahora **cada vista es una página completa**:

- Helper `pag({kick, titulo, atras, ico, acc, cuerpo})` en `merca-app.js`:
  devuelve `<section class="mf-pag">` con su **encabezado propio**
  (`.mf-pag__top`) y su **cuerpo con scroll propio** (`.mf-pag__cuerpo`).
- `atras` agrega el botón `data-volver` de las subpáginas (catálogo, carrito,
  compra, chat, favoritos, reseñas, nueva tienda, exito).
- Handlers nuevos en `enganchar()`: `data-volver`, `data-ir`, `data-ubi`
  (ubicación) y `data-sheet` (asas de la hoja del mapa).
- `#mfMain` pasa a `position: fixed; inset: 0` y el header global `.mf-top`
  desaparece del `index.html` (el encabezado vive en cada página).
- El mapa es **una página a sangre**: encabezado flotante en vidrio sobre el
  mapa, hoja inferior (`.mf-sheet`) con la lista de locales pegada al tabbar.
- **Inicio** tiene portada con stats locales/abiertos/con catálogo y dos CTAs.
- **Catálogo** nuevo: ficha de la tienda, buscador + chips de categoría
  pegajosos (`.mf-tools`), sección de ofertas y productos en **grilla de 2
  columnas** con foto cuadrada, badge de descuento y `+` flotante.
- Tarjeta de local renovada: banda con foto/estado/km, metadatos y CTA tipo
  píldora lima a todo el ancho.
- Sin errores de consola ni desborde horizontal (verificado en headless
  390×844); el chat oculta el tabbar.

## 13.1 Corrección 1.4.5: tocar el mapa vacío ya no rompe la app

El canvas avisa `alElegir(null)` cuando se toca el mapa sin pin. La app lo
trataba como un local (`l.nombre`) y lanzaba `TypeError` → pantalla de error.
Ahora `null` sólo cierra la tarjeta. Verificado tocando cuatro puntos del
mapa con la tarjeta abierta: se cierra, vuelven las tarjetas y no hay errores.

## 14. El enlace que une las tres piezas (1.4.6)

Un solo código empareja **FORGE CORE STOCK (app maestra)**, **MercaFabrick** y
la **nube**, sin cuentas cruzadas ni claves compartidas a mano.

```
app maestra ──(clave de la tienda)──► enlace_crear ──► E-7K2M-9Q4  (10 min, un uso)
                                                          │
              merca://enlace/E7K2M9Q4  ◄──────────────────┤
              https://…/conectar.html?enlace=E7K2M9Q4 ◄────┘
                                                          │
MercaFabrick ──(canje)──► token acotado a la tienda + secreto del chat
```

### 14.1 Qué recibe cada parte

| Paso | Quién | Qué pasa |
|---|---|---|
| 1 | app maestra | `local_crear` con el GPS del teléfono: la tienda queda en la nube con lat/lon y aparece en el mapa de MercaFabrick. |
| 2 | app maestra | `enlace_crear` (con la clave de la tienda) devuelve el código **una vez** y el secreto del chat. El código se muestra como `E-XXXX-XXXX`. |
| 3 | app maestra | «Compartir» manda el texto con el código y el deep link; «Abrir MercaFabrick» lanza `merca://enlace/…`. |
| 4 | MercaFabrick | Escribe el código (o lo recibe por el deep link / la página web) y lo canjea. Recibe un **token acotado** y el secreto, guarda ambos en `localStorage` (`mf.enlace`) y centra el mapa en la tienda. |
| 5 | ambas | El chat se cifra en el teléfono con HKDF-SHA256 + AES-GCM-256. La nube sólo ve `cifrado="aes-gcm"`, el IV y el sobre. |

### 14.2 El token no es la clave del dueño

El canje entrega un token de `mercado_enlace_tokens` que **sólo** sirve para
el chat y la lectura del catálogo de esa tienda. No puede subir catálogo,
cambiar precios ni borrar productos (probado: `productos_subir` con el token
devuelve 401). La clave del dueño nunca sale del teléfono que creó la tienda.

### 14.3 El servidor no puede reconstruir el secreto

- Al crear el enlace, el secreto se guarda como **sobre** cifrado con una clave
  derivada del propio código (`sha256("sobre:" + codigo)`), más su hash.
- Al canjear se descifra **una vez**, se entrega y se borra
  (`secreto_sobre = ''`).
- Después, ni leyendo la base entera se puede abrir el chat. Por eso
  **el enlace es de un solo uso**: si se pierde, se genera otro.

La clave del hilo se deriva igual en las dos apps:

```
sal   = SHA-256("fabrick:" + local_id)
clave = HKDF-SHA256(secreto, sal, "chat-v1", 32 bytes)   → AES-GCM-256
```

En Kotlin vive en `fast/lite/Sec.kt` (`hkdf`, `claveChat`, `cifrarChat`,
`descifrarChat`); en la web, en `merca-app.js` con WebCrypto. La
compatibilidad se probó en las dos direcciones (WebCrypto → Node y Node →
WebCrypto) con el backend real.

### 14.4 Acciones nuevas de la API

| Acción | Quién | Para qué |
|---|---|---|
| `enlace_crear` | dueño (clave) | genera el código y devuelve el secreto una vez |
| `enlace_canjear` | público (el código es la credencial) | canjea: token acotado + secreto + ficha de la tienda |
| `enlace_estado` | dueño (clave) | enlaces y dispositivos conectados (sin secretos) |
| `enlace_revocar` | dueño (clave) | corta un token (`token_id`) o un enlace entero (`enlace_id`) |
| `avisos_estado` | público | qué canales de aviso están configurados (sí/no) |
| `mensaje_enviar` / `mensajes_listar` | token de enlace, clave o cuenta | chat; aceptan `cifrado`, `iv` y `enlace_id` |

Tablas: `mercado_enlaces` (código y sobre), `mercado_enlace_tokens`
(dispositivos) y las columnas `cifrado`, `iv`, `enlace_id` en
`mercado_mensajes`.

### 14.5 En las apps

- **App maestra** (APK 0.9.74, `cl.fabrick.core`): «Tienda y CRM» — conectar
  con la clave de 8 caracteres, catálogo, clientes — más las pestañas
  **Pedidos** (mover estado con código de entrega) y **Avisos** (SMS, correo
  SMTP y webhook firmado, todo desde el teléfono). Los avisos ingresan en
  `/api/mercado` (`pedidos_listar` y `pedido_estado`).
- **Variante legacy `fast/lite` (1.2.x, no se entrega)**: tiene «Crear mi
  tienda aquí», «Enlace con MercaFabrick» (generar, compartir, abrir) y
  «Pedidos y chat» (ver pedidos, elegir un hilo, leer y responder cifrado).
  La cuenta de la nube usa el mismo correo y contraseña de la app; su token se
  guarda cifrado con el Keystore. Sirve como referencia de esas funciones.
- **MercaFabrick** (1.4.6): pantalla «Conectar con mi tienda» (código),
  sección «Enlace con mi tienda» en Cuenta, acceso desde el login para
  invitados, banner de candado en el chat, deep link `merca://enlace/…` y
  `?enlace=` en la URL.
- **Nube**: `web/conectar.html` formatea el código, lo copia y ofrece
  «Abrir en MercaFabrick».

### 14.6 Límites

- El secreto sólo existe en el teléfono que generó el enlace. Si el dueño
  responde desde **otro** equipo, ese equipo no puede descifrar el hilo: la
  app lo dice («este hilo se creó en otro equipo»).
- El código caduca a los 10 minutos y se quema al primer canje.
- Cambiar de teléfono obliga a generar un enlace nuevo.

## 15. Avisos del pedido: webhook, SMS y correo

Hay **dos caminos** y son excluyentes por decisión del local:

| Dónde sale el aviso | Quién lo manda | Cuándo |
|---|---|---|
| Nube (por defecto) | `api/_avisos.ts` con webhook, httpSMS y Resend | al crear el pedido y al cambiar de estado |
| **Teléfono (etapa 1, APK 0.9.74)** | la app FORGE CORE STOCK: `SmsManager`, SMTP propio y webhook firmado | al revisar pedidos nuevos y al mover el pedido |

El camino local no necesita Vercel, ni Resend, ni la nube de httpSMS: el
teléfono del local es el que avisa. Se configura en **Tienda y CRM → Avisos**.
El formato del webhook es el mismo en los dos caminos, así que un receptor
(n8n, Zapier, un Worker) sirve sin cambios.

### 15.1 Avisos locales desde la app maestra (APK 0.9.74, `cl.fabrick.core`)

| Canal | Implementación | Requisito |
|---|---|---|
| SMS | `SmsManager` con multipartes (`Avisos.java`) | permiso `SEND_SMS` y una SIM con saldo |
| Correo | cliente SMTP propio (`Smtp.java`): EHLO, AUTH LOGIN/PLAIN, MAIL/RCPT/DATA | SMTP del proveedor (Gmail → contraseña de aplicación) |
| Webhook | `POST` firmado (`HttpAviso.java`) | URL `https://` y, opcional, secreto |

- **Cifrado**: la contraseña SMTP y el secreto del webhook se guardan dentro de
  la **Bóveda** (`Boveda.java`: AES-256-GCM con clave del Android Keystore, en
  `filesDir/conexiones.bin`). Nunca se escriben en claro ni viajan a la nube; la
  interfaz sólo recibe «guardada / sin guardar».
- **Cifrado en tránsito**: el correo usa SSL implícito en 465 o STARTTLS en
  587, siempre con verificación del certificado. El webhook exige `https://`
  (sólo se permite `http://` en loopback, para pruebas).
- **Texto del aviso**: corto y en español de Chile, con el código del pedido,
  el total y la tienda. `listo` recuerda el código de entrega; `entregado`
  agradece.
- **Pedidos nuevos**: el botón «Revisar nuevos y avisar» guarda en
  `fcore.tienda.avisados` los pedidos ya avisados, para no repetir el SMS ni el
  correo en cada visita.
- **Estado del pedido**: mover a `visto`, `listo`, `entregado` o `cancelado`
  usa `pedido_estado`. La entrega pide el código de 4 dígitos (`requiere_clave`)
  y el aviso sale después del cambio confirmado; si un canal falla, el cambio
  igual queda hecho y la app muestra el motivo.
- `pedidos_listar` devuelve `cliente_email` (nulo si el comprador no lo dejó),
  que es lo que usa el correo local. No expone `clave_entrega`.
- Los envíos corren en un hilo aparte (`avisosProbar` / `avisarPedido`) y
  confirman por `window.FabriAvisos.resultado(...)` / `avisado(...)`: un SMTP
  lento no congela la pantalla.
- **Vinculación en un paso**: al canjear el código de «Vincular la APK» en
  Integración, la app guarda `local_id` y clave también para «Tienda y CRM»;
  la pestaña queda conectada sin volver a escribir nada.
- **SMS realista**: antes de enviar se mira el estado de la SIM; sin tarjeta o
  con PIN pendiente se avisa en vez de dar por enviado un mensaje que se
  quedaría en cola.

Cómo activarlo (resumen):

1. Vincular la APK: Integración → pegar el código del panel
   (`/panel/negocio/conexion/` → «Generar código para la APK»).
2. Tienda y CRM → Avisos: activar el canal, escribir los datos y **Guardar**.
3. Probar cada canal; el resultado real aparece bajo los botones.
4. Tienda y CRM → Pedidos → «Actualizar pedidos» y «Revisar nuevos y avisar».

### 15.1.1 Sin saldo en la SIM

El SMS lo cobra la operadora: **sin saldo o sin plan de mensajes no hay forma
legal de enviarlo** desde el teléfono (las «apps de SMS gratis» usan la SIM de
otro equipo o pasarelas pagadas). Cuando la SIM no está lista, la app lo dice y
no da el mensaje por enviado. Caminos que sí funcionan sin saldo:

| Camino | Costo | Requisito |
|---|---|---|
| Correo (SMTP) | gratis | WiFi o datos |
| **WhatsApp (botón por pedido)** | gratis | WiFi o datos y WhatsApp instalado; el dueño pulsa «enviar» |
| Webhook | gratis | WiFi o datos |
| MercaFabrick | gratis | el comprador ve la confirmación en su app |

El botón «WhatsApp (gratis)» abre `wa.me/<número>` con el texto del pedido ya
escrito, según su estado. No envía solo: la API de WhatsApp que automatiza se
cobra y acá se trabaja sólo con lo gratuito. Para automatizar sin costo, el
canal correcto es el correo o el webhook.

Límites conocidos:

- Un teléfono **no es un servidor de correo**: el correo sale por el SMTP del
  proveedor, no por un MTA propio.
- Play restringe `SEND_SMS`; esta APK se instala por sideload.
- El SMS real, el permiso y el teclado sólo se validan en el dispositivo. En
  este entorno se probaron `Smtp.java` y `HttpAviso.java` en la JVM contra un
  servidor SMTP falso y un receptor que verifica la firma.
- La versión anterior de esta etapa (Kotlin, `fast/lite/`) quedó como
  referencia y **no es la APK que se entrega**: ver la nota de versiones en
  `docs/APK.md`.

### 15.2 Avisos desde la nube (camino anterior)

Tres canales **opcionales** que se disparan al crear el pedido y al cambiar de
estado. Todos son *fail-safe*: si uno falla, el pedido ya está guardado y la
respuesta no cambia (`api/_avisos.ts`).

| Canal | Proveedor | Variables |
|---|---|---|
| Webhook | cualquiera (n8n, Zapier, Make…) | `WEBHOOK_PEDIDOS_URL`, `WEBHOOK_PEDIDOS_SECRETO` |
| SMS | [httpSMS](https://github.com/NdoleStudio/httpsms) (un Android como pasarela) | `HTTPSMS_API_KEY`, `HTTPSMS_FROM` |
| Correo | [Resend](https://resend.com) | `RESEND_API_KEY`, `AVISOS_EMAIL_FROM` |

- **Webhook**: `POST` JSON con `X-Fabrick-Evento` (`pedido.creado` /
  `pedido.estado`) y `X-Fabrick-Firma: t=<epoch>,v1=<hex>`, donde
  `hex = HMAC-SHA256(secreto, "<t>.<cuerpo>")`. El receptor debe rechazar
  `t` con más de 5 minutos de antigüedad (evita repetición).
- **SMS**: al comprador en cada hito (`creado`, `listo`, `entregado`,
  `cancelado`); al local sólo cuando entra un pedido nuevo. httpSMS exige
  número E.164 (`+56912345678`).
- **Correo**: confirmación al comprador **sólo al crear** (HTML simple, sin
  imágenes remotas) con el enlace de seguimiento. Es opcional: el campo
  `email` del pedido no es obligatorio.
- `avisos_estado` dice qué está configurado sin revelar claves.

Verificación de la firma en el receptor:

```js
// `cuerpo` es el string CRUDO del request (no lo vuelvas a serializar).
const partes = Object.fromEntries(
  String(req.headers['x-fabrick-firma'] || '').split(',').map((p) => p.split('='))
);
const t = Number(partes.t), v1 = String(partes.v1 || '');
if (!t || Math.abs(Date.now() / 1000 - t) > 300) throw new Error('aviso viejo');
const esperado = crypto.createHmac('sha256', SECRETO).update(`${t}.${cuerpo}`).digest('hex');
const a = Buffer.from(v1, 'hex'), b = Buffer.from(esperado, 'hex');
if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('firma inválida');
```

## 16. Pendiente / límites

- La boleta PDF, el permiso de ubicación y el GPS real solo se validan en
  dispositivo (aquí el GPS es simulado y no hay WebGL).
- El pago es efectivo o transferencia; no hay pasarela.
- Un pedido por local: el carrito se vacía si se cambia de tienda (con aviso).
