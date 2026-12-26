# components/ — Biblioteca de componentes reutilizables

Todo lo visual compartido vive aquí, un archivo por componente (estilo Rust/UI).
Los módulos llaman `window.FSComponentes.<nombre>(...)` y nunca escriben el
markup a mano. Para reutilizar en otro proyecto: copiar esta carpeta completa
(depende solo de `tokens/` y de `FSU` en ui.js).

| Archivo JS | Componente | Estilos |
|---|---|---|
| `ui.js` | Registro `FSU`: iconos de trazo `ico()`, `toast()`, `eur()`, `esc()` | — |
| `boton.js` | `FSComponentes.boton` (variantes primary/secondary/ghost/white) + `iconoBoton` | `boton.css` |
| `card-producto.js` | `cardProducto(p, {favorito, indice})` | `card-producto.css` |
| `banner.js` | `banner({titulo, sub, cta, foto, id})` (promo de home) | `styles/screens.css` |
| `buscador-filtro.js` | `buscador({id, placeholder, filtros, filtroId})` + `filtroChips` | `buscador-filtro.css` |
| `navbar-footer.js` | `navbar(items, activo)` + `footer({nota, legal})` | `navbar.css` (+ footer al final) |
| `formulario.js` | `campo({etiqueta, id, tipo, …})` (Field) | `modules/*/checkout.css`–campo |
| `checkout-form.js` | `formularioCheckout()` (formulario completo) | `modules/checkout/checkout.css` |
| `carrito-item.js` | `carritoItem(p, item, indice)` (fila de carrito) | `modules/carrito/carrito.css` |
| `login-form.js` | `login()` (tabs + formulario) | `modules/auth/login.css` |
| `registro.js` | Mapa `animaciones` (clases de motion reutilizables) | `modules/animaciones/motion.css` |

Reglas: ningún módulo define iconos ni botones propios; componente nuevo =
archivo nuevo aquí + registro en `FSComponentes` + su exec en `index.html`.
CSS por familia en el mismo orden que la cascada original: base → boton →
buscador-filtro → card-producto → navbar → cantidad → toast.

### Componentes añadidos en 1.4.0 (Rust/UI)

| Archivo JS | Componente | Estilos |
|---|---|---|
| `logo.js` | `logo({tam, texto})` — marca FS (cuadrado rosado + serif) | `logo.css` |
| `sheet.js` | `sheet()` + `window.FSSheet.abrir/cerrar` — hoja inferior con backdrop y arrastre | `sheet.css` |
| `empty.js` | `empty({icono, titulo, texto, accion})` — estado vacío | `empty.css` |
| `formulario.js` → `campo` | acepta `icono` (campo con icono a la izquierda) | `campo.css` |
| `modules/animaciones/spring.js` | `FSSpring.animar/proyectar/elastico` — física de movimiento | — |

Iconos nuevos en `ui.js`: candado, ojo, ojo-off, check, x, reloj, regalo.
