// FabrickStore · servidor de referencia (Node sin dependencias, puerto 8787).
//
// Contrato que consume www/core/backend.js cuando se define FS_API_BASE:
//   GET  /api/productos        -> { ok, productos }
//   POST /api/checkout         -> 201 { ok, numero, total } | 402 PAGO_RECHAZADO | 422 validación
//   POST /api/auth/login       -> { ok, sesion } | 401 LOGIN_FALLIDO
//
// El total SIEMPRE se recalcula en el servidor desde catalogo.json (el precio
// que manda el cliente no se usa). Tarjeta terminada en 0002 = rechazo demo,
// igual que el adaptador local del cliente.
//
// Uso: node server.mjs            (PORT=8787 por defecto)
import http from "node:http";
import { readFileSync } from "node:fs";

const PORT = Number(process.env.PORT || 8787);
const catalogo = JSON.parse(readFileSync(new URL("./catalogo.json", import.meta.url), "utf8"));
const porId = new Map(catalogo.productos.map((p) => [p.id, p]));

function responder(res, codigo, cuerpo) {
  const texto = JSON.stringify(cuerpo);
  res.writeHead(codigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  res.end(texto);
}

function leerJson(req) {
  return new Promise((resolve) => {
    let datos = "";
    req.on("data", (d) => { datos += d; });
    req.on("end", () => {
      try { resolve(datos ? JSON.parse(datos) : {}); }
      catch { resolve(null); }
    });
  });
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://local");
  if (req.method === "OPTIONS") return responder(res, 204, {});

  if (req.method === "GET" && url.pathname === "/api/productos") {
    return responder(res, 200, { ok: true, productos: catalogo.productos });
  }

  if (req.method === "POST" && url.pathname === "/api/checkout") {
    const cuerpo = await leerJson(req);
    if (!cuerpo || !Array.isArray(cuerpo.items) || !cuerpo.items.length) {
      return responder(res, 422, { ok: false, codigo: "CARRITO_VACIO", error: "Tu carrito está vacío." });
    }
    const cliente = cuerpo.cliente || {};
    if (!cliente.nombre || !/.+@.+\..+/.test(cliente.correo || "")) {
      return responder(res, 422, { ok: false, codigo: "DATOS_INVALIDOS", error: "Faltan los datos del comprador (nombre y correo válidos)." });
    }
    let subtotal = 0;
    for (const item of cuerpo.items) {
      const p = porId.get(item.id);
      if (!p) return responder(res, 422, { ok: false, codigo: "PRODUCTO_NO_EXISTE", error: "Un producto del carrito ya no existe: " + item.id });
      const cant = Math.max(1, Math.round(Number(item.cantidad) || 0));
      subtotal += p.precio * cant;
    }
    const envio = cuerpo.envio === "despacho" ? (subtotal >= 200 ? 0 : 4.9) : 0;
    const total = Math.round((subtotal + envio) * 100) / 100;
    if (cuerpo.pago === "tarjeta" && /0002$/.test(String(cuerpo.tarjeta || "").replace(/\s/g, ""))) {
      return responder(res, 402, { ok: false, codigo: "PAGO_RECHAZADO", error: "La tarjeta fue rechazada por el emisor." });
    }
    const numero = "FS-" + Math.floor(100000 + Math.random() * 900000);
    return responder(res, 201, { ok: true, numero, total });
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const cuerpo = await leerJson(req);
    const correo = String((cuerpo && cuerpo.correo) || "").trim().toLowerCase();
    const clave = String((cuerpo && cuerpo.clave) || "");
    if (!/.+@.+\..+/.test(correo) || clave.length < 6) {
      return responder(res, 401, { ok: false, codigo: "LOGIN_FALLIDO", error: "Credenciales inválidas." });
    }
    const nombre = String((cuerpo && cuerpo.nombre) || "").trim() ||
      correo.split("@")[0].replace(/[._-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
    return responder(res, 200, { ok: true, sesion: { nombre, correo } });
  }

  return responder(res, 404, { ok: false, codigo: "NO_EXISTE", error: "Ruta no encontrada: " + url.pathname });
});

servidor.listen(PORT, () => {
  console.log("FabrickStore backend en http://localhost:" + PORT);
});
