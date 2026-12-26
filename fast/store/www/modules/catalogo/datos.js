/* ==========================================================================
   FabrickStore · DATOS del catálogo (módulo independiente)
   --------------------------------------------------------------------------
   Para cambiar productos se edita SOLO este archivo: las pantallas, el
   carrito y los favoritos se alimentan de aquí. Cada producto trae sus
   colorways (capas del dibujo SVG), así el detalle puede cambiar de color.
   ========================================================================== */
(function () {
  "use strict";

  var COL = function (nombre, upper, accent, sole, bg) {
    return { nombre: nombre, upper: upper, accent: accent, sole: sole, bg: bg };
  };

  window.FS_DATA = {
    categorias: [
      { id: "todas", nombre: "Todas las zapatillas", sub: "120+ modelos", tipo: "baja" },
      { id: "lifestyle", nombre: "Estilo de vida", sub: "Para todos los días", tipo: "baja" },
      { id: "running", nombre: "Para correr", sub: "Rendimiento", tipo: "baja" },
      { id: "classic", nombre: "Clásicos", sub: "Modelos atemporales", tipo: "baja" },
      { id: "chunky", nombre: "Voluminosas", sub: "Estilo audaz", tipo: "baja" },
      { id: "slides", nombre: "Sandalias", sub: "Comodidad primero", tipo: "sandalia" },
      { id: "kids", nombre: "Niños", sub: "Tendencias pequeñas", tipo: "baja" },
      { id: "sale", nombre: "Ofertas", sub: "Mejores precios", tipo: "baja" }
    ],
    marcas: ["All", "Nike", "Adidas", "New Balance", "Puma", "Vans", "Reebok"],

    productos: [
      {
        id: "af1", nombre: "Nike Air Force 1 '07", marca: "Nike", precio: 129.00,
        rating: 4.8, resenas: 134, cat: "classic", tipo: "baja",
        desc: "Un clásico atemporal: el estilo icónico del Air Force 1 con comodidad para todos los días. Perfecto para cualquier ocasión.",
        colorways: [
          COL("Light Bone", "#EDE6DA", "#2B2B2B", "#F7F2E7", "#2C2B2E"),
          COL("Olive", "#7A7D5A", "#33331F", "#E9E4D2", "#1C1D1C"),
          COL("Café", "#8A6D4B", "#2B1D0E", "#F1E7D8", "#1E1A1A"),
          COL("Negro", "#26262B", "#0C0C0E", "#3A3A40", "#101016")
        ]
      },
      {
        id: "nb530", nombre: "New Balance 530", marca: "New Balance", precio: 139.00,
        rating: 4.7, resenas: 98, cat: "lifestyle", tipo: "baja",
        desc: "ADN de runner retro con amortiguación moderna: malla respirable y entresuela ABZORB para usar todo el día.",
        colorways: [
          COL("Grey", "#D8D8DC", "#5A5A64", "#F4F4F6", "#29292E"),
          COL("White", "#F2EFE9", "#9A8F7D", "#FFFFFF", "#2D2D30"),
          COL("Navy", "#33415C", "#141A28", "#E8ECF2", "#12141C")
        ]
      },
      {
        id: "campus", nombre: "Adidas Campus 00s", marca: "Adidas", precio: 119.00,
        rating: 4.6, resenas: 87, cat: "classic", tipo: "baja",
        desc: "Un ícono de cancha de los 2000 rehecho para la calle: gamuza completa, tres franjas y suela de goma gruesa.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#EDEAE2", "#101015"),
          COL("Grey", "#B9BDC4", "#3A3E46", "#F4F2EC", "#25262B")
        ]
      },
      {
        id: "dunk", nombre: "Nike Dunk Low", marca: "Nike", precio: 129.00,
        rating: 4.9, resenas: 212, cat: "lifestyle", tipo: "baja",
        desc: "Nació en la cancha y lo adoptó la calle. Cuero premium con la silueta clásica del Dunk.",
        colorways: [
          COL("Sail Pink", "#EFC9CE", "#8E4A58", "#F7EFEA", "#2D272C"),
          COL("Panda", "#F2F2F2", "#17171A", "#FFFFFF", "#2D2D31")
        ]
      },
      {
        id: "nb2002r", nombre: "New Balance 2002R", marca: "New Balance", precio: 149.00,
        rating: 4.7, resenas: 76, cat: "running", tipo: "baja",
        desc: "Una corredora de maratón de 2010 renace: capas de malla y gamuza sobre amortiguación NERGY.",
        colorways: [
          COL("Grey", "#C9CDD4", "#4A4F59", "#F2F3F5", "#27282D"),
          COL("Brown", "#9C7B5A", "#3D2A16", "#F0E6D8", "#211C1C")
        ]
      },
      {
        id: "samba", nombre: "Adidas Samba", marca: "Adidas", precio: 119.00,
        rating: 4.8, resenas: 301, cat: "classic", tipo: "baja",
        desc: "De la cancha a la calle desde 1950: cuero, puntera de gamuza y la inconfundible suela de goma del Samba.",
        colorways: [
          COL("White", "#F4F1EA", "#1E1E22", "#C9A227", "#2D2D30"),
          COL("Black", "#232327", "#F2EFE9", "#C9A227", "#101015")
        ]
      },
      {
        id: "airmax270", nombre: "Nike Air Max 270", marca: "Nike", precio: 159.00,
        rating: 4.5, resenas: 64, cat: "running", tipo: "baja",
        desc: "La unidad Air más grande en el talón para pisar como en una nube: malla técnica con presencia moderna.",
        colorways: [
          COL("Black", "#26262B", "#E8E8EA", "#17171B", "#101016"),
          COL("White", "#F2F0EB", "#C8FF00", "#FFFFFF", "#2D2D30")
        ]
      },
      {
        id: "rsx", nombre: "Puma RS-X Reinvention", marca: "Puma", precio: 149.00,
        rating: 4.4, resenas: 52, cat: "chunky", tipo: "baja",
        desc: "Volumen extremo, comodidad extrema: ADN retro de running con una entresuela esculpida y exagerada.",
        colorways: [
          COL("Multicolor", "#D8C9E8", "#5A3D8A", "#EFEAF6", "#292730"),
          COL("Grey", "#CFd2d8", "#2C2F36", "#F2F3F5", "#28292E")
        ]
      },
      {
        id: "knu", nombre: "Vans Knu Skool", marca: "Vans", precio: 99.00,
        rating: 4.6, resenas: 143, cat: "chunky", tipo: "baja",
        desc: "Energía skate de los 90 bien acolchada: lengüeta y collar gruesos, cordones anchos y espíritu Old Skool.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#F4F1EA", "#101015")
        ]
      },
      {
        id: "clubc", nombre: "Reebok Club C 85", marca: "Reebok", precio: 109.00,
        rating: 4.6, resenas: 91, cat: "sale", tipo: "baja",
        desc: "Clásico de cancha limpio de 1985 en cuero de grano completo. Marca mínima, versatilidad máxima.",
        colorways: [
          COL("White", "#F5F2EC", "#2B5EA7", "#FFFFFF", "#2D2D31")
        ]
      },
      {
        id: "nb9060", nombre: "New Balance 9060", marca: "New Balance", precio: 165.00,
        rating: 4.8, resenas: 118, cat: "chunky", tipo: "baja",
        desc: "Running futurista de los 90 remixado: entresuela esculpida cuadrada con capas premium de gamuza y malla.",
        colorways: [
          COL("Grey Day", "#D5D8DC", "#6A6E78", "#F4F4F6", "#29292E"),
          COL("Blue", "#5B7DB1", "#22304A", "#E9EEF6", "#181D28")
        ]
      },
      {
        id: "slide", nombre: "Adidas Adilette Slide", marca: "Adidas", precio: 49.00,
        rating: 4.3, resenas: 57, cat: "slides", tipo: "sandalia",
        desc: "El ícono original de piscina: comodidad cloudfoam y plantilla contorneada para días tranquilos.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#17171B", "#101015")
        ]
      },
      {
        id: "aj1", nombre: "Nike Air Jordan 1 High", marca: "Nike", precio: 179.99,
        rating: 4.9, resenas: 312, cat: "classic", tipo: "baja",
        desc: "El ícono del básquetbol en su silueta alta: cuero premium, aleta en el tobillo y la energía de 1985 que nunca pasa de moda.",
        colorways: [
          COL("Rojo y negro", "#B3242C", "#111114", "#F2EFE9", "#241016"),
          COL("Chicago", "#F2EFE9", "#B3242C", "#F4F1EA", "#2D2D30"),
          COL("Royal", "#2A4BA0", "#111114", "#F2EFE9", "#111626")
        ]
      },
      {
        id: "futurerider", nombre: "Puma Future Rider", marca: "Puma", precio: 89.99,
        rating: 4.9, resenas: 64, cat: "lifestyle", tipo: "baja",
        desc: "Runner retro de los 80 con malla respirable, gamuza y la entresuela Federbein. Liviana, cómoda y llena de color.",
        colorways: [
          COL("Blanco y gris", "#E9E7E2", "#4A4E5A", "#FFFFFF", "#2C2C2F"),
          COL("Negro y azul", "#23262E", "#2F6FB0", "#E9EDF3", "#101016"),
          COL("Rojo", "#C2312F", "#F2EFE9", "#F5EFE8", "#261216")
        ]
      },
      {
        id: "offwhite", nombre: "Off-White Out Of Office", marca: "Off-White", precio: 219.99,
        rating: 4.8, resenas: 47, cat: "lifestyle", tipo: "baja",
        desc: "Sneaker de lujo con diseño desestructurado, cuero liso y detalles de firma. Diseño minimalista de alto impacto.",
        colorways: [
          COL("Blanco y rojo", "#F4F2EE", "#C42B33", "#FFFFFF", "#2D2D31"),
          COL("Blanco y negro", "#F4F2EE", "#111114", "#F5F3EF", "#2D2D31")
        ]
      },
      {
        id: "nb550", nombre: "New Balance 550", marca: "New Balance", precio: 119.99,
        rating: 4.8, resenas: 188, cat: "classic", tipo: "baja",
        desc: "La silueta de básquetbol de los 80 que conquistó la calle: cuero blanco, empiés suaves y suela robusta.",
        colorways: [
          COL("Blanco y verde", "#F2EFE9", "#2E6B4F", "#F4F1EA", "#2D2D30"),
          COL("Blanco y azul", "#F2EFE9", "#2A4BA0", "#F4F1EA", "#2D2D30"),
          COL("Gris", "#BDC0C7", "#3C404A", "#F2F3F5", "#26262B")
        ]
      },
      {
        id: "airmax90", nombre: "Nike Air Max 90", marca: "Nike", precio: 149.99,
        rating: 4.7, resenas: 221, cat: "running", tipo: "baja",
        desc: "Un clásico de la cultura del running con la icónica ventana Air visible. Cuero y malla en capas para usar todos los días.",
        colorways: [
          COL("Blanco y rojo", "#F2EFE9", "#C42B33", "#F4F1EA", "#2D2D30"),
          COL("Negro", "#232327", "#F2EFE9", "#111114", "#101015"),
          COL("Beige", "#D9CDB8", "#7A6A54", "#F4EFE4", "#2A2829")
        ]
      }
    ]
  };

  /* ── Dibujo SVG de la zapatilla (ilustración propia, sin fotos externas) ──
     1.2.1 · silueta más detallada y realista:
     · Suela exterior DENTADA (muescas trapezoidales) en color accent.
     · Entresuela volumétrica con dos costuras punteadas y reflejo superior.
     · Upper con degradado sutil (highlight superior) y paneles.
     · Colorete con 6 ojales elípticos + 6 cruces de cordón.
     · Lengüeta con relieve, collar interior visible, talón reforzado.
     La sandalia hereda suela dentada y plantilla acanalada. */
  var dibujar = function (p, cw) {
    var c = p.colorways[cw] || p.colorways[0];
    if (p.tipo === "sandalia") {
      return '<svg viewBox="0 0 340 180" role="img" aria-label="' + p.nombre + '">' +
        '<defs>' +
          '<linearGradient id="g1' + cw + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="' + c.upper + '" stop-opacity=".95"/>' +
            '<stop offset="1" stop-color="' + c.upper + '"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<ellipse cx="170" cy="152" rx="148" ry="10" fill="rgba(20,20,20,.12)"/>' +
        // plantilla acanalada
        '<path d="M34 120 C104 138 236 138 306 112 L306 126 C232 152 100 152 34 132 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.2)"/>' +
        '<g stroke="rgba(20,20,20,.16)" stroke-width="2" stroke-linecap="round">' +
          '<path d="M64 126 C120 138 220 138 284 120"/><path d="M74 131 C126 141 214 141 276 125"/>' +
        '</g>' +
        // suela exterior dentada
        '<path d="M30 132 L34 144 L44 141 L52 147 L62 143 L70 148 L80 144 L90 149 L100 145 L110 150 L120 146 L130 151 L140 147 L150 152 L160 148 L170 153 L180 148 L190 152 L200 147 L210 151 L220 146 L230 150 L240 145 L250 149 L260 144 L270 148 L280 143 L288 146 L296 142 L302 138 L302 132 C232 156 100 156 30 132 Z" fill="' + c.accent + '" opacity=".85"/>' +
        // correa superior con degradado
        '<path d="M80 78 C136 34 226 30 272 78 L256 102 C210 64 142 62 98 100 Z" fill="url(#g1' + cw + ')"/>' +
        // bordes de correa y hebilla
        '<path d="M80 78 C136 34 226 30 272 78 L256 102 C210 64 142 62 98 100 Z" fill="none" stroke="rgba(20,20,20,.22)" stroke-width="2"/>' +
        '<rect x="152" y="52" width="38" height="20" rx="7" fill="' + c.accent + '" stroke="rgba(20,20,20,.25)" stroke-width="1.5"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 340 180" role="img" aria-label="' + p.nombre + '">' +
      '<defs>' +
        '<linearGradient id="up' + cw + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#FFFFFF" stop-opacity=".16"/>' +
          '<stop offset=".45" stop-color="#FFFFFF" stop-opacity="0"/>' +
          '<stop offset="1" stop-color="#000000" stop-opacity=".07"/>' +
        '</linearGradient>' +
      '</defs>' +
      // sombra de contacto
      '<ellipse cx="172" cy="158" rx="152" ry="9" fill="rgba(20,20,20,.13)"/>' +
      // entresuela: bloque principal con reflejo superior
      '<path d="M16 136 C92 158 242 158 324 128 L326 146 C242 170 94 168 18 150 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.18)"/>' +
      '<path d="M22 139 C96 159 238 159 318 131 L319 137 C239 164 98 164 23 145 Z" fill="#FFFFFF" opacity=".35"/>' +
      // costuras punteadas de la entresuela (dos líneas)
      '<g stroke="rgba(20,20,20,.38)" stroke-width="2.2" stroke-dasharray="7 6" stroke-linecap="round" fill="none">' +
        '<path d="M24 142 C98 162 238 162 316 134"/>' +
        '<path d="M28 147 C100 166 236 166 314 139"/>' +
      '</g>' +
      // suela exterior dentada (muescas trapezoidales)
      '<path d="M18 150 L22 161 L32 158 L40 163 L50 159 L58 164 L68 160 L76 165 L86 161 L94 166 L104 162 L112 167 L122 163 L130 168 L140 164 L148 169 L158 165 L166 170 L176 165 L184 169 L194 164 L202 168 L212 163 L220 167 L230 162 L238 166 L248 161 L256 165 L266 160 L274 164 L284 159 L292 163 L300 158 L308 156 L314 152 L318 150 C240 174 96 172 20 152 Z" fill="' + c.accent + '" opacity=".9"/>' +
      // upper con degradado de volumen
      '<path d="M28 132 C34 104 58 70 94 48 C110 38 128 34 141 40 C150 44 154 52 160 60 ' +
        'C178 80 216 98 254 110 C282 119 304 122 314 126 C317 137 306 143 258 145 L62 147 C36 147 24 141 28 132 Z" fill="' + c.upper + '"/>' +
      '<path d="M28 132 C34 104 58 70 94 48 C110 38 128 34 141 40 C150 44 154 52 160 60 ' +
        'C178 80 216 98 254 110 C282 119 304 122 314 126 C317 137 306 143 258 145 L62 147 C36 147 24 141 28 132 Z" fill="url(#up' + cw + ')"/>' +
      // talón reforzado con contrafuerte
      '<path d="M28 132 C34 104 58 70 94 48 C104 83 108 112 106 146 L62 147 C36 147 24 141 28 132 Z" fill="rgba(20,20,20,.10)"/>' +
      '<path d="M36 128 C40 108 52 86 64 72 C68 96 70 120 69 144 L56 145 C42 145 34 137 36 128 Z" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.6"/>' +
      // collar interior con borde acolchado
      '<ellipse cx="128" cy="50" rx="30" ry="9" fill="rgba(20,20,20,.30)" transform="rotate(-8 128 50)"/>' +
      '<ellipse cx="130" cy="52" rx="28" ry="7.5" fill="rgba(255,255,255,.14)" transform="rotate(-8 130 52)"/>' +
      // lengüeta con relieve
      '<path d="M172 56 L188 28 L208 38 L196 68 C188 64 179 60 172 56 Z" fill="' + c.accent + '"/>' +
      '<path d="M176 55 L190 32 L202 40 L192 64" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="1.6"/>' +
      // franja lateral (swoosh contenido)
      '<path d="M88 120 C146 94 216 82 278 68 C224 108 160 128 102 130 Z" fill="' + c.accent + '"/>' +
      // panel toe cap con costura
      '<path d="M254 110 C282 119 304 122 314 126 C317 137 306 143 258 145 L224 145 C240 132 250 120 254 110 Z" fill="rgba(20,20,20,.10)"/>' +
      '<path d="M258 116 C280 124 298 127 308 130" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="1.6" stroke-dasharray="5 4"/>' +
      // ojales del colorete (6, siguiendo la pendiente)
      '<g fill="rgba(20,20,20,.55)">' +
        '<ellipse cx="163" cy="65" rx="3.4" ry="2.4" transform="rotate(22 163 65)"/>' +
        '<ellipse cx="171" cy="76" rx="3.4" ry="2.4" transform="rotate(22 171 76)"/>' +
        '<ellipse cx="179" cy="87" rx="3.4" ry="2.4" transform="rotate(22 179 87)"/>' +
        '<ellipse cx="188" cy="98" rx="3.4" ry="2.4" transform="rotate(22 188 98)"/>' +
        '<ellipse cx="197" cy="108" rx="3.4" ry="2.4" transform="rotate(22 197 108)"/>' +
        '<ellipse cx="206" cy="117" rx="3.4" ry="2.4" transform="rotate(22 206 117)"/>' +
      '</g>' +
      // cordones cruzados (6 cruces, estilo_flat)
      '<g stroke="rgba(255,255,255,.94)" stroke-width="5" stroke-linecap="round" fill="none">' +
        '<path d="M160 70 L186 64"/><path d="M162 80 L190 76"/><path d="M167 91 L196 89"/>' +
        '<path d="M172 101 L202 102"/><path d="M179 110 L208 113"/><path d="M188 119 L214 124"/>' +
      '</g>' +
      // nudo del cordón
      '<circle cx="192" cy="70" r="5.5" fill="rgba(255,255,255,.94)"/>' +
      '</svg>';
  };

  window.FS_ZAPATO = dibujar;
})();
