# FabrickStore · tienda de sneakers (Android WebView)

E-commerce móvil completo y modular. Tema **noir rosado** (negro · blanco ·
rosado), biblioteca de componentes propia, checkout con estados, login y
backend de referencia.

## Correr la demo en el navegador (sin compilar la APK)

```sh
python3 -m http.server 8124 --directory fast/store/www   # o servidor multihilo
# abrir http://127.0.0.1:8124/index.html
```

Modo demo: catálogo local (`modules/catalogo/datos.js`), carrito y favoritos en
localStorage, pagos simulados (tarjeta terminada en 0002 = rechazo).

## Conectar el backend real

1. `node fast/store/backend/server.mjs` (puerto 8787, Node sin dependencias).
2. En `www/index.html`, antes de los scripts:
   `<script>window.FS_API_BASE = "https://tu-api"</script>`
3. Agregar permiso `INTERNET` al `AndroidManifest.xml`.

Contrato y APIs externas recomendadas: `docs/FABRICKSTORE-API.md`.
Recorrido del usuario y máquina de estados: `docs/FABRICKSTORE-RECORRIDO.md`.

## Prueba E2E (Chrome headless por CDP)

```sh
/usr/bin/node fast/store/pruebas/recorrido.mjs   # después de servir en :8124
```

Verifica: bootstrap sin errores, detalle de producto, carrito, checkout
completo (201) y checkout fallido (tarjeta 0002, carrito conservado).

## Compilar APK

```sh
bash build-store.sh                       # → out/FabrickStore-<versión>.apk
```

## Mapa de carpetas

- `www/tokens/` — tokens de diseño (única fuente de verdad; tema noir rosado).
- `www/components/` — biblioteca reutilizable (un archivo por componente + su CSS).
- `www/core/` — estado, router, cliente backend y bootstrap.
- `www/modules/` — catálogo, producto, carrito, checkout, auth, animaciones.
- `backend/` — servidor de referencia (contrato) y `catalogo.json`.
- `pruebas/` — prueba E2E del recorrido completo.
