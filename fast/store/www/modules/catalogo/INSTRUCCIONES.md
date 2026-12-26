# modules/catalogo/ — Catálogo: datos, home, marcas, categorías y cards
- `datos.js`: `FS_DATA` (categorías, marcas, productos) + `FS_ZAPATO` (SVG por
  colorway). Para agregar un producto se edita SOLO este archivo.
- `catalogo.js` (`FSCatalogo`): `cardHtml`, `pintarHome`, `pintarMarcas`,
  `pintarCategorias`. La búsqueda filtra en cliente sobre el catálogo local;
  al conectar backend, `FSBackend.productos()` alimenta esta misma lista.
- `catalogo.css`: tarjetas de categoría.
