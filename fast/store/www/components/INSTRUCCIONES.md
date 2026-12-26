# components/ — Biblioteca de componentes reutilizables
Gramática tipo Rust/UI (variantes por énfasis M3): `fs-btn` (--primary,
--secondary, --ghost, --white, --block), `fs-icon-btn`, `fs-badge`, `fs-avatar`,
`fs-input-group`, `fs-chip`, `fs-card-prod`, `fs-bottomnav`, `fs-stepper`,
`fs-size`, `fs-toast`, `fs-grid-2`, `fs-sec-tit`. `ui.js` exporta `FSU`
(iconos de trazo `ico()` + `toast()`).
Regla: un componente nuevo nace aquí con variantes; las pantallas solo lo componen.
