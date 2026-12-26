# modules/animaciones/ — Motion (Apple Design)
- `motion.js`: feedback inmediato en pointer-down (`.fs-press`).
- `motion.css`: entrada escalonada de tarjetas, pop del badge, latido del
  corazón, flotación del hero, fundido de foto al cambiar colorway, spinner
  skeleton del checkout, check de compra completa y shake de error.
Reglas: solo transform/opacity, siempre interrumpible, nada bloquea el input,
y TODO se apaga con `prefers-reduced-motion` (cross-fade).
Las transiciones entre pantallas viven en core/router.js + styles/screens.css.
