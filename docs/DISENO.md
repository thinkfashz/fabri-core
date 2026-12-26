# Especificación de diseño · FORGE CORE STOCK (y MercaFabrick)

> Una sola escala, una sola tipografía, un solo ritmo. Esta especificación nace
> de comparar seis sistemas de diseño oficiales y quedarse **solo** con lo que
> sirve para una app móvil de trabajo (inventario, pedidos, caja) en Android e
> iOS, con la interfaz en WebView + HTML/CSS. **No se mezclan escalas**: todo
> espaciado nuevo usa los tokens de `app.css` (`--sp-*`).

Fuentes consultadas (diciembre de 2026):
Apple HIG · Material Design 3 · Fluent 2 · IBM Carbon · Atlassian · Ant Design.
Fluent 2, Atlassian y Ant Design se leyeron completos vía web. Material 3 se
leyó desde la documentación oficial de Android Developers (Jetpack Compose /
Material Design 3, aportada por el usuario el 24-12-2026): escala tipográfica,
formas, roles de color y navegación citados en §2.3 y §2.7. Apple HIG y Carbon
son sitios JavaScript (devolvieron vacío/timeout en consulta automática), así
que sus reglas se resumen desde sus estándares publicados conocidos.

---

## 1 · Comparación de los seis sistemas

| Sistema | Espaciado | Cuadrícula | Tipografía | Adaptable | Accesibilidad |
|---|---|---|---|---|---|
| **Apple HIG** | Márgenes de guía del sistema (20 pt en iPhone), sin escala numérica de layout | Guías de layout del SO; el contenido respeta márgenes y áreas seguras | SF Pro / Dynamic Type: tamaños con nombre (Large Title 34 → Caption 12) y escalado por el usuario | Tamaños de ventana y split view; el contenido se re-ordena, no se encoge | **Referencia principal**: objetivos táctiles ≥44 pt, contraste 4,5:1, etiquetas para VoiceOver, reducir movimiento, respetar el texto grande |
| **Material 3** | **Base 4 dp**: todo múltiplo de 4 (con 2 dp para casos finos) | Clases de tamaño de ventana: Compact <600 · Medium 600–840 · Expanded 840–1200 · Large 1200–1600 · XL ≥1600; márgenes 16/24 dp | Escala tipográfica con roles (display/headline/title/body/label) | La ventana manda: cambia columnas y márgenes por clase, no estira todo | Contraste 4,5:1, targets 48 dp recomendados |
| **Fluent 2** | **Rampa global base 4 px**: 0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 52, 56 (2/6/10 solo para alinear iconos) | 12 columnas típicas; márgenes y gutters múltiplos de la base; tipos: baseline, columnas, manuscrito, modular |_system-ui por plataforma, escala por rol | Breakpoints 480 / 640 / 1024 / 1366 / 1920; técnicas: reposicionar, redimensionar, refluir, mostrar/ocultar | Targets 44×44 (iOS) y 48×48 (Android) explícitos |
| **IBM Carbon** | Tokens en pasos de **2 px** (`$spacing-01` … `-13`: 2, 4, 6, 8 … 96) | **16 columnas**, ancho máximo 1584 px, márgenes y gutters por breakpoint | IBM Plex, escala ratio 1,125–1,333 por nivel | Grid fluido con columnas que se pliegan por breakpoint | Contraste y foco estandarizados; muy estricto para datos densos |
| **Atlassian** | **Base 8 px**: tokens múltiplos de 8 (0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80) | Layout por tokens + primitivas; sin retícula de columnas para app | Escala propia por rol | Densidad futura vía la misma escala | Ritmo visual y agrupación por proximidad/semejanza como principios |
| **Ant Design** | **Múltiplos de 8** («common scales» de 8 en 8, números pares siempre) | **24 columnas** sobre lienzo 1440 (contenido 1168); gutter fijo, columna dinámica | Escala por rol enterprise | Dos patrones: izquierda–derecha (nav fija) y arriba–abajo (márgenes mínimos) | Principios de proximidad, alineación, contraste, repetición |

**Conflictos detectados (por eso se elige UNA escala):**
- Carbon trabaja en pasos de 2 (2, 6, 10…) — incompatible en espíritu con la
  rampa de 4: mezclarlos produce el caos de valores «casi iguales» (11, 13, 14, 15…)
  que hoy se ve en el CSS heredado.
- Atlassian y Ant usan base 8: sus valores (8, 16, 24, 32…) **son subconjunto**
  de la rampa de 4, así que no hay incompatibilidad si la base única es 4.
- Material y Fluent ya coinciden en base 4: son la elección natural.

## 2 · Decisiones para este proyecto

### 2.1 Espaciado — UNA escala (Fluent 4 px, sin excepciones de icono)

Tokens en `app.css` (`:root`), únicos valores permitidos para
`margin / padding / gap / inset` en código nuevo:

| Token | Valor | Uso típico |
|---|---|---|
| `--sp-0` | 0 | — |
| `--sp-1` | 4 px | micro-ajustes, iconos junto a texto |
| `--sp-2` | 8 px | gaps chicos, padding de chips y badges |
| `--sp-3` | 12 px | gaps medios, padding vertical de botones |
| `--sp-4` | 16 px | **margen de página** (`--esp`), padding de tarjetas |
| `--sp-5` | 20 px | respiro entre secciones chicas |
| `--sp-6` | 24 px | separación entre bloques, márgenes en pantallas ≥600 |
| `--sp-8` | 32 px | separación entre secciones mayores |
| `--sp-10` | 40 px | — |
| `--sp-12` | 48 px | hero / vacíos grandes |
| `--sp-16` | 64 px | — |

Reglas:
- **Prohibido** inventar valores fuera de la rampa (nada de 10, 14, 15, 18, 22…).
  Los 2/6/10 de Fluent para iconos se reemplazan por 4/8: la diferencia visual
  es imperceptible y gana la consistencia.
- Agrupar por **proximidad y semejanza** (Atlassian/Fluent): lo relacionado va
  junto con `--sp-2/--sp-3`; entre grupos, `--sp-6/--sp-8`. El espacio separa
  mejor que las líneas: cuando haya duda, más aire y menos bordes.
- `--esp` (margen de página) **es** `--sp-4`. Nunca otro valor suelto.

### 2.2 Cuadrícula y layout adaptable

- **Base de una columna** en móvil (app de trabajo con el pulgar): el contenido
  es una sola columna de lectura (Fluent «manuscript» + Material Compact).
- **Clases de ventana** (Material, simplificadas a nuestra realidad):
  - `<600` (Compact): margen `--sp-4` (16), 1 columna, navegación inferior.
  - `600–839` (Medium): margen `--sp-6` (24), formularios en 2 columnas.
  - `≥840` (Expanded): contenido centrado con **ancho máximo 880 px**; las
    listas y tablas respiran, no se estiran a todo el ancho.
- En escritorio el contenido no se estira infinito: se centra (≤880px), igual
  que el lienzo unificado de Ant (1440) pero a escala de app de trabajo.

### 2.3 Tipografía (Apple primero)

- Pila del sistema: `-apple-system, system-ui, Roboto…` (SF en iPhone, Roboto
  en Android; Inter solo si se empaqueta de verdad, hoy es fallback declarado).
- Escala única (tokens `--tipo-*`), alineada con la escala oficial de
  Material 3 (display/headline/title/body/label; verificada en la doc de
  Compose): labelSmall **11/16** = caption · bodySmall **12/16** = small ·
  bodyMedium **14/20** = body · bodyLarge/titleMedium **16/24** = body-lg ·
  titleSmall 14/20 medio · titleLarge **22/28** = title-lg · headlineSmall
  **24/32** = display. Nada de 10, 10.5, 11.5, 12.5, 13.5, 15… (la auditoría
  0.9.81 lista los heredados y se normalizan al tocarlos).
- **Nunca bajar de 11 px** (eyebrows incluidos) y respetar el tamaño del sistema:
  la app usa px fijos en WebView, así que el mínimo legible manda.
- Pesos: 400 normal, 600 énfasis, 700–800 solo títulos y cifras clave.
- Cifras siempre `font-variant-numeric: tabular-nums` (precios, márgenes, stock).

### 2.4 Accesibilidad (HIG como referencia principal)

- **Objetivos táctiles ≥44 px** alto (Apple 44 pt; Fluent pide 44 iOS / 48
  Android — en WebView mandan 44 como mínimo y 48 en acciones primarias de
  pulgar). Excepción documentada: botones densos en línea (`.btn-s`, steppers
  de fila) ≥34 px, solo cuando hay ≥8 px de separación entre ellos.
- Contraste de texto ≥4,5:1 (el lima `#C8FF00` sobre negro cumple holgado;
  los grises de apoyo quedan ≥ `#8A8A8A` sobre `#050505` ≈ 5,9:1).
- Foco visible siempre (anillo lima 3 px ya presente en `.inv-panel :focus`).
- `prefers-reduced-motion`: sin animaciones decorativas (regla ya aplicada en
  escáner, paneles y cards).
- Todo control icono-solo lleva `aria-label` o `title` legible.
- El orden de lectura = orden visual (DOM en orden de tarea: buscar → resultado
  → acción), sin saltos por posicionamiento absoluto.

### 2.5 Forma y superficie

- Radios en una sola escala: `--r-xs` 4 · `--r-sm` 8 · `--r-md` 12 · `--r-lg` 16 ·
  `--r-xl` 20 · `--r-full` 999. Botones e inputs: `--r-md` (12).
- **Una superficie por nivel**: página plana; tarjeta solo cuando contiene una
  herramienta completa y accionable. Nada de tarjetas dentro de tarjetas
  (lección 0.9.78): entre secciones manda el aire (`--sp-6/--sp-8`) y el hairline.
- Bordes: 1 px `var(--borde)`; sombras solo en elementos flotantes sobre la
  página (hojas, menús, diálogos).

### 2.6 Componentes (inventario de reglas)

| Componente | Regla |
|---|---|
| Botón primario | Alto 44, padding `--sp-3` × `--sp-5`, radio `--r-md`, peso 600 |
| Botón secundario | Alto 44, borde hairline, fondo elevado |
| Chip / filtro | Alto ≥32, padding `--sp-2` × `--sp-3`, radio full; activo = lima |
| Input / select | Alto 42–44, padding `--sp-3` × `--sp-4`, radio `--r-md`, label 11 px uppercase sobre el campo |
| Fila de lista | Padding `--sp-2` × `--sp-3`, hairline inferior, acción primaria a la derecha |
| Tabla | Cabecera pegajosa, números a la derecha tabulares, filas `--sp-2` de alto |
| Pestañas de etapa | Subrayado lima 2 px, alto ≥44, especiado `--sp-4` entre grupos |
| Hoja/módulo | Cabecera fija + cuerpo scrolleable + **pie fijo de acciones** ≥44 |

### 2.7 Color y navegación Material 3 (tema oscuro de la casa)

- **Roles, no colores sueltos**: primario lima de marca sobre `#050505`
  (`--on-primary`), contenedores tonales oscuros (`--primary-container`
  `#223300` con `--on-primary-container` `#D9FF7A`), secundario lima-alt,
  terciario azul de información, y superficies `--surface` /
  `--surface-variant` con sus `on-*`. Regla M3: texto siempre sobre su `on-*`;
  nunca mezclar contenedores cruzados (tertiary-container con primary-container
  = contraste pobre, ejemplo oficial).
- **Énfasis por tono, no por sombra**: la elevación tonal separa superficies
  en modo oscuro (como ya hace el diseño plano de 0.9.78); la sombra queda
  solo para elementos flotantes sobre la página.
- **Énfasis de acción decreciente** (M3): FAB extendido > botón relleno >
  botón con borde > botón de texto. En esta app: acción primaria lima sólida,
  secundarias con borde, terciarias como texto.
- **Navegación por tamaño** (M3): barra inferior hasta 5 destinos en compacto
  (la app ya usa 5), riel lateral en mediano/landscape apaisado y cajón
  permanente desde expandido. En WebView el riel/cajón son trabajo futuro de
  ≥840 px; la barra inferior actual ya cumple la regla compacta.
- **Formas M3**: extraSmall 4 · small 8 · medium 12 · large 16 · extraLarge 24
  — son exactamente `--r-xs/sm/md/lg/xl` de esta spec (0.9.82 alinea `--r-xl`
  a 24 y `--tipo-title-lg` a 22/28 según la escala oficial).

## 3 · Auditoría de coherencia (0.9.81)

Se auditaron `padding/margin/gap` en `app.css`, `inventario.css`, `tienda.css`
y demás hojas del módulo. Método: extraer valores px únicos fuera de la rampa
{0,4,8,12,16,20,24,28,32,36,40,48,56,64,80} (excluye bordes de 1 px, radios y
porcentajes). Resultado al publicar esta especificación:

- La capa global (`app.css`) quedó normalizada en lo estructural: tokens
  `--sp-*`/`--tipo-*`, radios en escala, botón base con alto táctil 44 y
  padding en rampa, paddings de 14→16 y 11→12, y ancho máximo 880 px ≥840.
  Aun así quedan ~200 valores chicos heredados (gaps de 6/10 px en componentes
  densos como consola y chat) que se normalizan al tocar cada componente.
- Las hojas de módulos antiguos (inventario.css acumula ~4.400 líneas de
  capas 0.9.61→0.9.80) concentran el resto: ~970 valores fuera de escala,
  sobre todo gaps de 6/10 px entre elementos densos. **Regla de consumo**:
  todo bloque nuevo o tocado usa tokens `--sp-*`; al editar una regla
  existente se normalizan sus valores a la rampa en el mismo cambio. La purga
  total es incremental por módulo — nunca se reescribe una hoja entera de
  golpe (riesgo de regresión en producción, y offsets geométricos como el
  `top` pegajoso de barras no son «espaciado» sino posición).

## 4 · Checklist al tocar cualquier página

1. ¿Espaciados solo con `--sp-*` (o múltiplos exactos de la rampa)?
2. ¿Tipografía dentro de la escala `--tipo-*` y nunca <11 px?
3. ¿Objetivos táctiles ≥44 (o excepción densa documentada)?
4. ¿Una sola superficie por nivel (sin card-en-card)?
5. ¿Foco visible y `prefers-reduced-motion` respetado?
6. ¿Cifras tabulares y alineadas a la derecha en tablas?

---

*Versión 1 · diciembre de 2026 · Se aplica a FORGE CORE STOCK (WebView) y, por
contrato de tokens, a MercaFabrick y a los paneles web del sistema.*

---

## Skill del proyecto

Para crear o mejorar tiendas/apps con esta misma jerarquía y contratos, usar
el skill **`fabrick-ecommerce`** (`~/.config/opencode/skills/fabrick-ecommerce/SKILL.md`):
incluye los 10 repos de referencia de diseño (affectui, design-anti-slop,
impeccable, ui-ux-pro-max-skill, taste-skill, no-slop-ui, anthropics/skills,
no-slop-design, hallmark, emilkowalski/skills), Apple HIG, Material 3 y
Rust/UI, la jerarquía backend/frontend/componentes/módulos, la máquina de
estados del checkout (procesando/completa/fallida/timeout) y el checklist de
revisión anti-slop.
