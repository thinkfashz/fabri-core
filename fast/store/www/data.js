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
      { id: "todas", nombre: "All Sneakers", sub: "120+ Models", tipo: "baja" },
      { id: "lifestyle", nombre: "Lifestyle", sub: "Everyday Style", tipo: "baja" },
      { id: "running", nombre: "Running", sub: "Performance", tipo: "baja" },
      { id: "classic", nombre: "Classic", sub: "Timeless Models", tipo: "baja" },
      { id: "chunky", nombre: "Chunky", sub: "Bold Looks", tipo: "baja" },
      { id: "slides", nombre: "Slides & Sandals", sub: "Comfort First", tipo: "sandalia" },
      { id: "kids", nombre: "Kids", sub: "Little Trends", tipo: "baja" },
      { id: "sale", nombre: "Sale", sub: "Best Deals", tipo: "baja" }
    ],
    marcas: ["All", "Nike", "Adidas", "New Balance", "Puma", "Vans", "Reebok"],

    productos: [
      {
        id: "af1", nombre: "Nike Air Force 1 '07", marca: "Nike", precio: 129.00,
        rating: 4.8, resenas: 134, cat: "classic", tipo: "baja",
        desc: "A timeless classic, the Nike Air Force 1 '07 blends iconic style with everyday comfort. Perfect for any occasion.",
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
        desc: "Retro runner DNA with modern cushioning. The 530 pairs a breathable mesh upper with ABZORB midsole comfort for all-day wear.",
        colorways: [
          COL("Grey", "#D8D8DC", "#5A5A64", "#F4F4F6", "#ECECF0"),
          COL("White", "#F2EFE9", "#9A8F7D", "#FFFFFF", "#F0EBE2"),
          COL("Navy", "#33415C", "#141A28", "#E8ECF2", "#E3E7EE")
        ]
      },
      {
        id: "campus", nombre: "Adidas Campus 00s", marca: "Adidas", precio: 119.00,
        rating: 4.6, resenas: 87, cat: "classic", tipo: "baja",
        desc: "A '00s court icon rebuilt for the street: full suede upper, three stripes and a chunky rubber cupsole.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#EDEAE2", "#E7E4DC"),
          COL("Grey", "#B9BDC4", "#3A3E46", "#F4F2EC", "#E9EBEF")
        ]
      },
      {
        id: "dunk", nombre: "Nike Dunk Low", marca: "Nike", precio: 129.00,
        rating: 4.9, resenas: 212, cat: "lifestyle", tipo: "baja",
        desc: "Born on the hardwood, adopted by the street. Premium leather with the classic Dunk silhouette.",
        colorways: [
          COL("Sail Pink", "#EFC9CE", "#8E4A58", "#F7EFEA", "#F6E8EA"),
          COL("Panda", "#F2F2F2", "#17171A", "#FFFFFF", "#ECECEC")
        ]
      },
      {
        id: "nb2002r", nombre: "New Balance 2002R", marca: "New Balance", precio: 149.00,
        rating: 4.7, resenas: 76, cat: "running", tipo: "baja",
        desc: "A 2010 marathon racer reborn: layered mesh and suede over energy-returning NERGY cushioning.",
        colorways: [
          COL("Grey", "#C9CDD4", "#4A4F59", "#F2F3F5", "#E8EAEF"),
          COL("Brown", "#9C7B5A", "#3D2A16", "#F0E6D8", "#EDE2D2")
        ]
      },
      {
        id: "samba", nombre: "Adidas Samba", marca: "Adidas", precio: 119.00,
        rating: 4.8, resenas: 301, cat: "classic", tipo: "baja",
        desc: "From the pitch to the pavement since 1950. Leather upper, suede toe and the unmistakable Samba gum sole.",
        colorways: [
          COL("White", "#F4F1EA", "#1E1E22", "#C9A227", "#EFE9DA"),
          COL("Black", "#232327", "#F2EFE9", "#C9A227", "#E7E2D6")
        ]
      },
      {
        id: "airmax270", nombre: "Nike Air Max 270", marca: "Nike", precio: 159.00,
        rating: 4.5, resenas: 64, cat: "running", tipo: "baja",
        desc: "The largest heel Air unit yet for cloud-like steps: engineered mesh with a bold modern stance.",
        colorways: [
          COL("Black", "#26262B", "#E8E8EA", "#17171B", "#DFDFE3"),
          COL("White", "#F2F0EB", "#C8FF00", "#FFFFFF", "#EFEBDD")
        ]
      },
      {
        id: "rsx", nombre: "Puma RS-X Reinvention", marca: "Puma", precio: 149.00,
        rating: 4.4, resenas: 52, cat: "chunky", tipo: "baja",
        desc: "Extreme chunk, extreme comfort. The RS-X mixes retro running DNA with a sculpted, exaggerated midsole.",
        colorways: [
          COL("Multicolor", "#D8C9E8", "#5A3D8A", "#EFEAF6", "#EAE3F4"),
          COL("Grey", "#CFd2d8", "#2C2F36", "#F2F3F5", "#E8EAEF")
        ]
      },
      {
        id: "knu", nombre: "Vans Knu Skool", marca: "Vans", precio: 99.00,
        rating: 4.6, resenas: 143, cat: "chunky", tipo: "baja",
        desc: "Puffy '90s skate energy: padded tongue and collar, fat laces and a chunky take on the Old Skool.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#F4F1EA", "#E7E4DC")
        ]
      },
      {
        id: "clubc", nombre: "Reebok Club C 85", marca: "Reebok", precio: 109.00,
        rating: 4.6, resenas: 91, cat: "sale", tipo: "baja",
        desc: "Clean court classic from 1985 in full-grain leather. Minimal branding, maximum versatility.",
        colorways: [
          COL("White", "#F5F2EC", "#2B5EA7", "#FFFFFF", "#EFEADF")
        ]
      },
      {
        id: "nb9060", nombre: "New Balance 9060", marca: "New Balance", precio: 165.00,
        rating: 4.8, resenas: 118, cat: "chunky", tipo: "baja",
        desc: "Futuristic '90s running remixed: squarish sculpted midsole with premium suede and mesh layers.",
        colorways: [
          COL("Grey Day", "#D5D8DC", "#6A6E78", "#F4F4F6", "#ECECF0"),
          COL("Blue", "#5B7DB1", "#22304A", "#E9EEF6", "#E4EAF3")
        ]
      },
      {
        id: "slide", nombre: "Adidas Adilette Slide", marca: "Adidas", precio: 49.00,
        rating: 4.3, resenas: 57, cat: "slides", tipo: "sandalia",
        desc: "The original poolside icon: cloudfoam comfort and a contoured footbed for easy days.",
        colorways: [
          COL("Black", "#232327", "#F2EFE9", "#17171B", "#E3E1DA")
        ]
      }
    ]
  };

  /* ── Dibujo SVG de la zapatilla (ilustración propia, sin fotos externas) ── */
  var dibujar = function (p, cw) {
    var c = p.colorways[cw] || p.colorways[0];
    if (p.tipo === "sandalia") {
      return '<svg viewBox="0 0 320 170" role="img" aria-label="' + p.nombre + '">' +
        '<path d="M16 118 C90 142 226 144 304 116 L306 134 C222 160 88 158 18 136 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.18)"/>' +
        '<path d="M84 66 C146 28 228 28 268 74 L252 96 C204 60 142 60 100 92 Z" fill="' + c.upper + '"/>' +
        '<rect x="150" y="52" width="34" height="18" rx="6" fill="' + c.accent + '"/>' +
        '<path d="M30 126 C96 146 214 146 292 124" fill="none" stroke="' + c.accent + '" stroke-width="3" opacity=".65"/>' +
        "</svg>";
    }
    return '<svg viewBox="0 0 320 170" role="img" aria-label="' + p.nombre + '">' +
      '<path d="M14 128 C84 150 224 152 306 124 L308 142 C222 164 86 162 16 144 Z" fill="' + c.sole + '" stroke="rgba(20,20,20,.18)"/>' +
      '<path d="M22 126 C50 90 98 62 152 48 L198 34 C208 58 218 76 240 94 C264 113 292 118 304 122 C306 134 294 138 248 140 L54 142 C30 142 18 136 22 126 Z" fill="' + c.upper + '"/>' +
      '<path d="M240 94 C264 113 292 118 304 122 C306 134 294 138 248 140 L212 140 C228 124 236 108 240 94 Z" fill="' + c.accent + '" opacity=".16"/>' +
      '<ellipse cx="152" cy="52" rx="36" ry="11" fill="rgba(20,20,20,.20)"/>' +
      '<path d="M198 34 L218 46 L208 70 L188 56 Z" fill="' + c.accent + '"/>' +
      '<path d="M84 118 C142 92 212 78 274 62 C222 104 158 128 100 128 Z" fill="' + c.accent + '"/>' +
      '<g stroke="rgba(255,255,255,.85)" stroke-width="4" stroke-linecap="round">' +
        '<path d="M158 62 L182 70"/><path d="M166 76 L190 84"/><path d="M176 90 L198 98"/>' +
      "</g>" +
      '<path d="M26 134 C96 150 216 150 298 130" fill="none" stroke="' + c.accent + '" stroke-width="2.5" opacity=".5" stroke-dasharray="7 6"/>' +
      "</svg>";
  };

  window.FS_ZAPATO = dibujar;
})();
