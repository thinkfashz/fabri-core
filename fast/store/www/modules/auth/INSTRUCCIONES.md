# modules/auth/ — Login profesional completo
`login.js` (`FSAuth`): tabs Ingresar/Crear cuenta, mostrar-ocultar clave,
recordar sesión, entrar como invitado, cerrar sesión desde Nosotros.
La sesión ({ nombre, correo, invitado? }) vive en `fs_sesion_v1` vía
FSEstado; el avatar del home muestra las iniciales. Sin sesión, Perfil y el
avatar van al login; con sesión, a Nosotros (con la caja de cuenta).
La validación real la hace FSBackend (demo local o /api/auth/login).
