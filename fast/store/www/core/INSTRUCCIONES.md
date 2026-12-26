# core/ — Núcleo de la app (sin pantallas)
- `estado.js` (`FSEstado`): estado global `S` y ÚNICO acceso a localStorage
  (carrito `fs_cart_v1`, favoritos `fs_favs_v1`, sesión `fs_sesion_v1`).
- `router.js` (`FSRouter` + compat `window.FS` para Android): show/ir/atras,
  transiciones direccionales y visibilidad de la barra inferior.
- `backend.js` (`FSBackend`): contrato único con el servidor. Modo demo local
  si no hay `FS_API_BASE`; modo real con timeout de 8 s si se define.
- `app.js`: bootstrap + delegación global de clics + cableado de chrome
  (splash, buscador, avatar, contacto). No contiene pantallas.
