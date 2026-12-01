// FORGE CORE STOCK · avisos del pedido
// ---------------------------------------------------------------------------
// Tres canales, todos opcionales y todos a prueba de fallos: si un canal no
// está configurado se salta en silencio y el pedido sigue su curso.
//
//   · Webhook  → POST JSON firmado con HMAC-SHA256 (para n8n, Zapier, etc.)
//   · SMS      → httpSMS (https://github.com/NdoleStudio/httpsms), un Android
//                propio como pasarela; API en https://api.httpsms.com
//   · Correo   → Resend (https://resend.com), sin SDK: un POST y listo
//
// La regla que no se rompe: **un aviso nunca puede hacer fallar un pedido**.
// Por eso todo va con timeout corto y `catch` que devuelve el motivo en vez de
// lanzar. El llamador sólo mira el resumen si quiere mostrarlo.
//
// Variables de entorno (todas opcionales):
//   WEBHOOK_PEDIDOS_URL        destino del webhook
//   WEBHOOK_PEDIDOS_SECRETO    clave para firmar (si falta, se manda sin firma)
//   HTTPSMS_API_KEY            API key de httpSMS
//   HTTPSMS_FROM               número emisor (formato +56912345678)
//   RESEND_API_KEY             API key de Resend
//   AVISOS_EMAIL_FROM          remitente verificado, p. ej. pedidos@dominio.cl
// ---------------------------------------------------------------------------

import { createHmac, createHash, randomBytes } from 'node:crypto';

const TIMEOUT_MS = 6000;

export type Resumen = {
  webhook: string;
  sms: string;
  correo: string;
};

type Cualquiera = Record<string, any>;

function recortar(v: unknown, tope = 200): string {
  return String(v == null ? '' : v).trim().slice(0, tope);
}

/** Sólo dígitos y un `+` inicial: httpSMS rechaza el resto. */
export function telefonoE164(v: unknown): string {
  let s = String(v == null ? '' : v).replace(/[^\d+]/g, '');
  if (s.startsWith('+')) s = '+' + s.slice(1).replace(/\+/g, '');
  else s = s.replace(/\+/g, '');
  if (!s.startsWith('+') && /^9\d{8}$/.test(s)) s = '+56' + s;
  if (!s.startsWith('+') && /^569\d{8}$/.test(s)) s = '+' + s;
  return s.length >= 8 && s.length <= 16 ? s : '';
}

export function emailValido(v: unknown): string {
  const s = recortar(v, 160).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s) ? s : '';
}

/** Estado de configuración: lo lee `avisos_estado` para el panel. */
export function configAvisos() {
  return {
    webhook: Boolean(recortar(process.env.WEBHOOK_PEDIDOS_URL, 300)),
    webhook_firmado: Boolean(recortar(process.env.WEBHOOK_PEDIDOS_SECRETO, 200)),
    sms: Boolean(recortar(process.env.HTTPSMS_API_KEY, 200) && telefonoE164(process.env.HTTPSMS_FROM)),
    correo: Boolean(recortar(process.env.RESEND_API_KEY, 200) && recortar(process.env.AVISOS_EMAIL_FROM, 200)),
  };
}

async function conTimeout(url: string, init: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, Object.assign({}, init, { signal: ctl.signal }));
  } finally {
    clearTimeout(t);
  }
}

function marcaDeTiempo(): string {
  return String(Math.floor(Date.now() / 1000));
}

/** `t=<epoch>,v1=<hex>` sobre `${t}.${cuerpo}`: el receptor puede verificar
 *  que el aviso viene de acá y que no lo alteraron en el camino. */
export function firmarWebhook(cuerpo: string, secreto: string): string {
  const t = marcaDeTiempo();
  const firma = createHmac('sha256', secreto).update(`${t}.${cuerpo}`).digest('hex');
  return `t=${t},v1=${firma}`;
}

async function enviarWebhook(datos: Cualquiera): Promise<string> {
  const url = recortar(process.env.WEBHOOK_PEDIDOS_URL, 300);
  if (!url) return 'sin configurar';
  const cuerpo = JSON.stringify(datos);
  const secreto = recortar(process.env.WEBHOOK_PEDIDOS_SECRETO, 200);
  const cabeceras: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'fabri-core-stock/avisos',
    'X-Fabrick-Evento': recortar(datos.evento, 40) || 'pedido',
  };
  if (secreto) cabeceras['X-Fabrick-Firma'] = firmarWebhook(cuerpo, secreto);
  try {
    const r = await conTimeout(url, { method: 'POST', headers: cabeceras, body: cuerpo });
    return r.ok ? 'enviado' : `http ${r.status}`;
  } catch (e: any) {
    return 'error: ' + recortar(e?.name === 'AbortError' ? 'timeout' : e?.message || e, 80);
  }
}

/** Un SMS por httpSMS. `from` es el Android-pasarela; `to`, el destinatario. */
async function enviarSms(para: string, contenido: string): Promise<string> {
  const clave = recortar(process.env.HTTPSMS_API_KEY, 200);
  const desde = telefonoE164(process.env.HTTPSMS_FROM);
  const hacia = telefonoE164(para);
  if (!clave || !desde) return 'sin configurar';
  if (!hacia) return 'sin teléfono';
  try {
    const r = await conTimeout('https://api.httpsms.com/v1/messages/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': clave },
      body: JSON.stringify({ content: recortar(contenido, 480), from: desde, to: hacia }),
    });
    if (r.ok) return 'enviado';
    let detalle = `http ${r.status}`;
    try {
      const j: any = await r.json();
      const m = j?.message || j?.error || j?.detail;
      if (m) detalle += ' · ' + recortar(m, 80);
    } catch (e) { /* respuesta sin JSON */ }
    return detalle;
  } catch (e: any) {
    return 'error: ' + recortar(e?.name === 'AbortError' ? 'timeout' : e?.message || e, 80);
  }
}

/** Correo de confirmación con Resend. HTML mínimo, sin imágenes remotas. */
async function enviarCorreo(para: string, asunto: string, html: string): Promise<string> {
  const clave = recortar(process.env.RESEND_API_KEY, 200);
  const desde = recortar(process.env.AVISOS_EMAIL_FROM, 200);
  const hacia = emailValido(para);
  if (!clave || !desde) return 'sin configurar';
  if (!hacia) return 'sin correo';
  try {
    const r = await conTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + clave },
      body: JSON.stringify({ from: desde, to: [hacia], subject: recortar(asunto, 140), html }),
    });
    if (r.ok) return 'enviado';
    let detalle = `http ${r.status}`;
    try {
      const j: any = await r.json();
      if (j?.message) detalle += ' · ' + recortar(j.message, 80);
    } catch (e) { /* sin JSON */ }
    return detalle;
  } catch (e: any) {
    return 'error: ' + recortar(e?.name === 'AbortError' ? 'timeout' : e?.message || e, 80);
  }
}

function pesos(v: unknown): string {
  return '$' + Math.round(Number(v) || 0).toLocaleString('es-CL');
}

function escaparHtml(v: unknown): string {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export type PedidoAviso = {
  id?: string;
  codigo?: string;
  estado?: string;
  total?: number;
  entrega?: string;
  cliente?: string;
  cliente_email?: string;
  telefono?: string;
  local_id?: string;
  local_nombre?: string;
  local_telefono?: string;
  seguimiento?: string;
  items?: Array<{ nombre?: string; cantidad?: number }>;
  sitio?: string;
};

/**
 * Dispara los tres canales en paralelo. Nunca lanza: devuelve el estado de
 * cada uno. `evento` es `creado`, `estado` o `prueba`.
 */
export async function avisarPedido(pedido: PedidoAviso, evento: string): Promise<Resumen> {
  const codigo = recortar(pedido.codigo, 24);
  const local = recortar(pedido.local_nombre, 80) || 'Tu local';
  const estado = recortar(pedido.estado, 24) || 'nuevo';
  const total = pesos(pedido.total);
  const sitio = recortar(pedido.sitio, 200).replace(/\/+$/, '');
  const sigue = pedido.seguimiento ? `${sitio}/seguir.html?t=${encodeURIComponent(pedido.seguimiento)}` : '';
  const nombre = recortar(pedido.cliente, 60).split(/\s+/)[0] || 'Hola';

  const leyenda: Record<string, string> = {
    nuevo: 'recibido', visto: 'visto por el local', listo: 'listo para retirar',
    entregado: 'entregado', cancelado: 'cancelado',
  };
  const como = leyenda[estado] || estado;

  const resumen: Resumen = { webhook: 'sin configurar', sms: 'sin configurar', correo: 'sin configurar' };

  const tareas: Array<Promise<void>> = [];

  tareas.push((async () => {
    resumen.webhook = await enviarWebhook({
      evento: `pedido.${recortar(evento, 24)}`,
      cuando: new Date().toISOString(),
      pedido: {
        id: recortar(pedido.id, 60), codigo, estado, total: Number(pedido.total) || 0,
        entrega: recortar(pedido.entrega, 20), cliente: recortar(pedido.cliente, 80),
        items: (pedido.items || []).slice(0, 50),
      },
      local: { id: recortar(pedido.local_id, 60), nombre: local },
      seguimiento: sigue,
    });
  })());

  /* Al comprador: confirmación del pedido y del cambio de estado. Al local,
     sólo el aviso de pedido nuevo (no cada cambio de estado: ya lo hizo él). */
  tareas.push((async () => {
    const destino = telefonoE164(pedido.telefono);
    if (!destino) { resumen.sms = 'sin teléfono'; return; }
    const texto = evento === 'creado'
      ? `${local}: pedido ${codigo} por ${total}. Te avisamos cuando esté listo.${sigue ? ' Sigue: ' + sigue : ''}`
      : `${local}: tu pedido ${codigo} está ${como}.`;
    resumen.sms = await enviarSms(destino, texto);
  })());

  tareas.push((async () => {
    if (evento !== 'creado') { resumen.correo = 'sólo al crear'; return; }
    const destino = emailValido(pedido.cliente_email);
    if (!destino) { resumen.correo = 'sin correo'; return; }
    const filas = (pedido.items || []).slice(0, 30).map((it) =>
      `<tr><td style="padding:6px 0;color:#cfd6cc">${escaparHtml(it.nombre)}</td>` +
      `<td style="padding:6px 0;text-align:right;color:#9aa79a">×${Number(it.cantidad) || 1}</td></tr>`
    ).join('');
    const html = `<!doctype html><html lang="es"><body style="margin:0;background:#070a08;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:28px 22px;color:#eef3ec">
  <p style="margin:0 0 4px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#c8ff00">${escaparHtml(local)}</p>
  <h1 style="margin:0 0 6px;font-size:26px;letter-spacing:-.02em">Pedido ${escaparHtml(codigo)}</h1>
  <p style="margin:0 0 20px;color:#9aa79a;font-size:14px">Hola ${escaparHtml(nombre)}, recibimos tu pedido por <b style="color:#eef3ec">${escaparHtml(total)}</b>.</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px">${filas}</table>
  <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #20281f;color:#9aa79a;font-size:13px">
    ${pedido.entrega === 'delivery' ? 'Entrega a domicilio' : 'Retiro en el local'} · Estado: <b style="color:#c8ff00">${escaparHtml(como)}</b>
  </p>
  ${sigue ? `<p style="margin:18px 0 0"><a href="${escaparHtml(sigue)}" style="display:inline-block;background:#c8ff00;color:#0b0d08;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;font-size:14px">Seguir mi pedido</a></p>` : ''}
  <p style="margin:26px 0 0;color:#5f6b5e;font-size:11px">FORGE CORE STOCK · este correo confirma tu compra, no respondas a él.</p>
</div></body></html>`;
    resumen.correo = await enviarCorreo(destino, `${local}: pedido ${codigo} confirmado`, html);
  })());

  await Promise.allSettled(tareas);
  return resumen;
}

/** Aviso al local de que entró un pedido. Complementa al push. */
export async function avisarLocalSms(pedido: PedidoAviso): Promise<string> {
  const destino = telefonoE164(pedido.local_telefono);
  if (!destino) return 'sin teléfono';
  const local = recortar(pedido.local_nombre, 60) || 'tu local';
  const texto = `Nuevo pedido ${recortar(pedido.codigo, 24)} en ${local}: ${pesos(pedido.total)} · ${recortar(pedido.cliente, 40)}`;
  return enviarSms(destino, texto);
}

/** Huella corta para logs sin filtrar el contenido. */
export function huellaAviso(v: unknown): string {
  return createHash('sha256').update(String(v == null ? '' : v)).digest('hex').slice(0, 12);
}

/** Secreto aleatorio utilizable como clave de chat (32 bytes base64url). */
export function secretoAleatorio(): string {
  return randomBytes(32).toString('base64url');
}
