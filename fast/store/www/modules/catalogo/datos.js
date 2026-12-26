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
          COL("Light Bone", "#EDE6DA", "#2B2B2B", "#F7F2E7", "#EFE9E0"),
          COL("Olive", "#7A7D5A", "#33331F", "#E9E4D2", "#E6E4D3"),
          COL("Café", "#8A6D4B", "#2B1D0E", "#F1E7D8", "#EDE3D2"),
          COL("Negro", "#26262B", "#0C0C0E", "#3A3A40", "#DEDEE2")
        ]
      },
      {
        id: "nb530", nombre: "New Balance 530", marca: "New Balance", precio: 139.00,
        rating: 4.7, resenas: 98, cat: "lifestyle", tipo: "baja",
        desc: "ADN de runner retro con amortiguación moderna: malla respirable y entresuela ABZORB para usar todo el día.",
        colorways: [
          COL("Grey", "#D8D8DC", "#5A5A64", "#F4F4F6", "#ECECF0"),
          COL("White", "#F2EFE9", "#9A8F7D", "#FFFFFF", "#F0EBE2"),
          COL("Navy", "#33415C", "#141A28", "#E8ECF2", "#E3E7EE")
        ]
      },
      {
        id: "campus", nombre: "Adidas Campus 00s", marca: "Adidas", precio: 119.00,
        rating: 4.6, resenas: 87, cat: "classic", tipo: "baja",
        desc: "Un ícono de cancha de los 2000 rehecho para la calle: gamuza completa, tres franjas y suela de goma gruesa.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#EDEAE2", "#E7E4DC"),
          COL("Grey", "#B9BDC4", "#3A3E46", "#F4F2EC", "#E9EBEF")
        ]
      },
      {
        id: "dunk", nombre: "Nike Dunk Low", marca: "Nike", precio: 129.00,
        rating: 4.9, resenas: 212, cat: "lifestyle", tipo: "baja",
        desc: "Nació en la cancha y lo adoptó la calle. Cuero premium con la silueta clásica del Dunk.",
        colorways: [
          COL("Sail Pink", "#EFC9CE", "#8E4A58", "#F7EFEA", "#F6E8EA"),
          COL("Panda", "#F2F2F2", "#17171A", "#FFFFFF", "#ECECEC")
        ]
      },
      {
        id: "nb2002r", nombre: "New Balance 2002R", marca: "New Balance", precio: 149.00,
        rating: 4.7, resenas: 76, cat: "running", tipo: "baja",
        desc: "Una corredora de maratón de 2010 renace: capas de malla y gamuza sobre amortiguación NERGY.",
        colorways: [
          COL("Grey", "#C9CDD4", "#4A4F59", "#F2F3F5", "#E8EAEF"),
          COL("Brown", "#9C7B5A", "#3D2A16", "#F0E6D8", "#EDE2D2")
        ]
      },
      {
        id: "samba", nombre: "Adidas Samba", marca: "Adidas", precio: 119.00,
        rating: 4.8, resenas: 301, cat: "classic", tipo: "baja",
        desc: "De la cancha a la calle desde 1950: cuero, puntera de gamuza y la inconfundible suela de goma del Samba.",
        colorways: [
          COL("White", "#F4F1EA", "#1E1E22", "#C9A227", "#EFE9DA"),
          COL("Black", "#232327", "#F2EFE9", "#C9A227", "#E7E2D6")
        ]
      },
      {
        id: "airmax270", nombre: "Nike Air Max 270", marca: "Nike", precio: 159.00,
        rating: 4.5, resenas: 64, cat: "running", tipo: "baja",
        desc: "La unidad Air más grande en el talón para pisar como en una nube: malla técnica con presencia moderna.",
        colorways: [
          COL("Black", "#26262B", "#E8E8EA", "#17171B", "#DFDFE3"),
          COL("White", "#F2F0EB", "#C8FF00", "#FFFFFF", "#EFEBDD")
        ]
      },
      {
        id: "rsx", nombre: "Puma RS-X Reinvention", marca: "Puma", precio: 149.00,
        rating: 4.4, resenas: 52, cat: "chunky", tipo: "baja",
        desc: "Volumen extremo, comodidad extrema: ADN retro de running con una entresuela esculpida y exagerada.",
        colorways: [
          COL("Multicolor", "#D8C9E8", "#5A3D8A", "#EFEAF6", "#EAE3F4"),
          COL("Grey", "#CFd2d8", "#2C2F36", "#F2F3F5", "#E8EAEF")
        ]
      },
      {
        id: "knu", nombre: "Vans Knu Skool", marca: "Vans", precio: 99.00,
        rating: 4.6, resenas: 143, cat: "chunky", tipo: "baja",
        desc: "Energía skate de los 90 bien acolchada: lengüeta y collar gruesos, cordones anchos y espíritu Old Skool.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#F4F1EA", "#E7E4DC")
        ]
      },
      {
        id: "clubc", nombre: "Reebok Club C 85", marca: "Reebok", precio: 109.00,
        rating: 4.6, resenas: 91, cat: "sale", tipo: "baja",
        desc: "Clásico de cancha limpio de 1985 en cuero de grano completo. Marca mínima, versatilidad máxima.",
        colorways: [
          COL("White", "#F5F2EC", "#2B5EA7", "#FFFFFF", "#EFEADF")
        ]
      },
      {
        id: "nb9060", nombre: "New Balance 9060", marca: "New Balance", precio: 165.00,
        rating: 4.8, resenas: 118, cat: "chunky", tipo: "baja",
        desc: "Running futurista de los 90 remixado: entresuela esculpida cuadrada con capas premium de gamuza y malla.",
        colorways: [
          COL("Grey Day", "#D5D8DC", "#6A6E78", "#F4F4F6", "#ECECF0"),
          COL("Blue", "#5B7DB1", "#22304A", "#E9EEF6", "#E4EAF3")
        ]
      },
      {
        id: "slide", nombre: "Adidas Adilette Slide", marca: "Adidas", precio: 49.00,
        rating: 4.3, resenas: 57, cat: "slides", tipo: "sandalia",
        desc: "El ícono original de piscina: comodidad cloudfoam y plantilla contorneada para días tranquilos.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#17171B", "#E3E1DA")
        ]
      }
    ]
  };

  /* ── Dibujo SVG de la zapatilla (ilustración propia, sin fotos externas) ──
     Silueta de runner baja de perfil: puntera baja a la derecha, pendiente de
     cordones hacia la lengüeta, collar trasero alto y suela con entresuela.
     El colorway cambia upper/accent/sole/fondo sin tocar la forma. */
  var dibujar = function (p, cw) {
    var c = p.colorways[cw] || p.colorways[0];
    if (p.tipo === "sandalia") {
      return '<svg viewBox="0 0 340 180" role="img" aria-label="' + p.nombre + '">' +
        '<ellipse cx="172" cy="152" rx="150" ry="10" fill="rgba(20,20,20,.10)"/>' +
        '<path d="M14 124 C90 150 240 152 326 122 L328 142 C242 168 92 166 16 146 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.18)"/>' +
        '<path d="M78 78 C132 34 224 30 274 78 L258 102 C212 64 142 62 96 100 Z" fill="' + c.upper + '"/>' +
        '<rect x="158" y="52" width="36" height="20" rx="7" fill="' + c.accent + '"/>' +
        '<path d="M28 134 C100 156 232 156 314 130" fill="none" stroke="' + c.accent + '" stroke-width="3" opacity=".55" stroke-dasharray="8 6"/>' +
        "</svg>";
    }
    return '<svg viewBox="0 0 340 180" role="img" aria-label="' + p.nombre + '">' +
      '<ellipse cx="172" cy="158" rx="152" ry="10" fill="rgba(20,20,20,.10)"/>' +
      // entresuela + suela
      '<path d="M16 136 C92 158 242 158 324 128 L326 146 C242 170 94 168 18 150 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.18)"/>' +
      '<path d="M20 150 C96 168 240 168 324 143 L326 152 C242 176 96 176 20 158 Z" fill="' + c.accent + '" opacity=".28"/>' +
      // cuerpo superior (runner baja de perfil, mira a la derecha)
      '<path d="M28 132 C34 104 58 70 94 48 C110 38 128 34 141 40 C150 44 154 52 160 60 ' +
        'C178 80 216 98 254 110 C282 119 304 122 314 126 C317 137 306 143 258 145 L62 147 C36 147 24 141 28 132 Z" fill="' + c.upper + '"/>' +
      // talón trasero sombreado
      '<path d="M28 132 C34 104 58 70 94 48 C104 83 108 112 106 146 L62 147 C36 147 24 141 28 132 Z" fill="rgba(20,20,20,.10)"/>' +
      // puntera
      '<path d="M254 110 C282 119 304 122 314 126 C317 137 306 143 258 145 L224 145 C240 132 250 120 254 110 Z" fill="rgba(20,20,20,.12)"/>' +
      // abertura del pie (collar)
      '<ellipse cx="128" cy="50" rx="30" ry="9" fill="rgba(20,20,20,.26)" transform="rotate(-8 128 50)"/>' +
      // lengüeta
      '<path d="M172 56 L188 28 L208 38 L196 68 C188 64 179 60 172 56 Z" fill="' + c.accent + '"/>' +
      // franja lateral (swoosh genérico contenido, no llega a la punta)
      '<path d="M88 120 C146 94 216 82 278 68 C224 108 160 128 102 130 Z" fill="' + c.accent + '"/>' +
      // cordones sobre la pendiente
      '<g stroke="rgba(255,255,255,.92)" stroke-width="5" stroke-linecap="round">' +
        '<path d="M164 64 L188 72"/><path d="M174 80 L198 88"/><path d="M186 96 L208 104"/>' +
      "</g>" +
      // costura de la entresuela
      '<path d="M24 140 C98 160 238 160 318 134" fill="none" stroke="' + c.accent + '" stroke-width="2.5" opacity=".55" stroke-dasharray="8 6"/>' +
      "</svg>";
  };

  window.FS_ZAPATO = dibujar;
})();
