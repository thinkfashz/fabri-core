package cl.fabrick.core;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Avisos del pedido enviados desde el propio teléfono del local.
 *
 * <p>Tres canales, opcionales y <em>fail-safe</em>: si uno falla, el pedido ya
 * está guardado en la nube y la app sólo informa el motivo.
 *
 * <ul>
 *   <li>SMS: {@link SmsManager} con la SIM del equipo (sin pasarela).</li>
 *   <li>Correo: SMTP directo al proveedor del dueño ({@link Smtp}).</li>
 *   <li>Webhook: POST firmado con HMAC-SHA256 ({@link HttpAviso}).</li>
 * </ul>
 *
 * <p>La configuración y los secretos viven cifrados dentro de la
 * {@link Boveda} (AES-256-GCM con clave del Keystore). Nunca se envían a la
 * nube y la interfaz sólo recibe «hay clave / no hay clave».
 */
final class Avisos {

    static final String CLAVE_DOC = "avisos";

    private Avisos() {
    }

    static final class Hecho {
        final boolean ok;
        final String detalle;

        Hecho(boolean ok, String detalle) {
            this.ok = ok;
            this.detalle = detalle;
        }
    }

    /* ── configuración ──────────────────────────────────────────────────── */

    private static JSONObject crudo(Boveda boveda) {
        JSONObject doc = boveda.leer();
        JSONObject a = doc.optJSONObject(CLAVE_DOC);
        return a == null ? new JSONObject() : a;
    }

    /** Configuración sin secretos: es lo único que ve JavaScript. */
    static JSONObject leer(Boveda boveda, Context contexto) {
        JSONObject a = crudo(boveda);
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("sms", a.optBoolean("sms", false));
            o.put("correo", a.optBoolean("correo", false));
            o.put("webhook", a.optBoolean("webhook", false));
            o.put("host", a.optString("host", ""));
            o.put("puerto", a.optInt("puerto", 465));
            o.put("ssl", a.optBoolean("ssl", true));
            o.put("usuario", a.optString("usuario", ""));
            o.put("de", a.optString("de", ""));
            o.put("hook", a.optString("hook", ""));
            o.put("tienda", a.optString("tienda", ""));
            o.put("tieneClave", !a.optString("clave", "").isEmpty());
            o.put("tieneSecreto", !a.optString("secreto", "").isEmpty());
            o.put("permisoSms", permisoSms(contexto));
        } catch (Throwable t) {
            return error(t);
        }
        return o;
    }

    /**
     * Guarda la configuración. {@code clave} y {@code secreto} son opcionales:
     * si vienen vacíos no se toca lo que ya estaba (así guardar el servidor no
     * borra la contraseña escrita la vez anterior).
     */
    static JSONObject guardar(Boveda boveda, Context contexto, JSONObject entrada) {
        try {
            JSONObject doc = boveda.leer();
            JSONObject a = doc.optJSONObject(CLAVE_DOC);
            if (a == null) {
                a = new JSONObject();
            }
            a.put("sms", entrada.optBoolean("sms", false));
            a.put("correo", entrada.optBoolean("correo", false));
            a.put("webhook", entrada.optBoolean("webhook", false));
            a.put("host", entrada.optString("host", "").trim());
            a.put("puerto", entrada.optInt("puerto", 465));
            a.put("ssl", entrada.optBoolean("ssl", true));
            a.put("usuario", entrada.optString("usuario", "").trim());
            a.put("de", entrada.optString("de", "").trim());
            a.put("hook", entrada.optString("hook", "").trim());
            a.put("tienda", entrada.optString("tienda", "").trim());
            String clave = entrada.optString("clave", "").trim();
            if (!clave.isEmpty()) {
                a.put("clave", clave);
            }
            String secreto = entrada.optString("secreto", "").trim();
            if (!secreto.isEmpty()) {
                a.put("secreto", secreto);
            }
            if (entrada.optBoolean("olvidarClave", false)) {
                a.remove("clave");
            }
            if (entrada.optBoolean("olvidarSecreto", false)) {
                a.remove("secreto");
            }
            doc.put(CLAVE_DOC, a);
            boveda.escribir(doc);
            JSONObject o = leer(boveda, contexto);
            o.put("guardado", true);
            return o;
        } catch (Throwable t) {
            return error(t);
        }
    }

    private static JSONObject error(Throwable t) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", false);
            o.put("error", t.getMessage() == null ? t.toString() : t.getMessage());
        } catch (Throwable ignorado) {
            // nada
        }
        return o;
    }

    /* ── SMS ────────────────────────────────────────────────────────────── */

    static boolean permisoSms(Context ctx) {
        if (ctx == null) {
            return false;
        }
        try {
            return ctx.checkSelfPermission(Manifest.permission.SEND_SMS)
                    == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) {
            return false;
        }
    }

    /**
     * Normaliza a E.164 chileno sin inventar códigos de área:
     * {@code 9XXXXXXXX} → {@code +569XXXXXXXX}, {@code 56…} → {@code +56…}.
     */
    static String normalizarTelefono(String v) {
        if (v == null) {
            return "";
        }
        String crudo = v.trim();
        StringBuilder d = new StringBuilder();
        for (int i = 0; i < crudo.length(); i++) {
            char c = crudo.charAt(i);
            if (c >= '0' && c <= '9') {
                d.append(c);
            }
        }
        if (d.length() == 0) {
            return "";
        }
        String digitos = d.toString();
        if (crudo.startsWith("+")) {
            return "+" + digitos;
        }
        if (digitos.length() == 11 && digitos.startsWith("56")) {
            return "+" + digitos;
        }
        // Números nacionales chilenos: 9 dígitos con celular (9XXXXXXXX) o
        // con área (2XXXXXXXX), y 8 dígitos en regiones. El 56 se antepone
        // sin inventar área: si el número ya la trae, se respeta.
        if (digitos.length() == 8 || digitos.length() == 9) {
            return "+56" + digitos;
        }
        if (digitos.length() >= 10) {
            return "+" + digitos;
        }
        return "";
    }

    static Hecho sms(Context ctx, String numero, String texto) {
        if (!permisoSms(ctx)) {
            pedirPermisoSms(ctx);
            return new Hecho(false, "SMS: falta el permiso");
        }
        String destino = normalizarTelefono(numero);
        if (destino.length() < 8) {
            return new Hecho(false, "SMS: el teléfono no parece válido");
        }
        if (texto == null || texto.trim().isEmpty()) {
            return new Hecho(false, "SMS: no hay nada que decir");
        }
        // Sin tarjeta o con PIN pendiente el mensaje se queda en cola y el
        // dueño creería que salió. Se dice antes de intentar.
        try {
            android.telephony.TelephonyManager tm = (android.telephony.TelephonyManager)
                    ctx.getSystemService(Context.TELEPHONY_SERVICE);
            if (tm != null) {
                int estado = tm.getSimState();
                if (estado == android.telephony.TelephonyManager.SIM_STATE_ABSENT
                        || estado == android.telephony.TelephonyManager.SIM_STATE_PIN_REQUIRED
                        || estado == android.telephony.TelephonyManager.SIM_STATE_PUK_REQUIRED
                        || estado == android.telephony.TelephonyManager.SIM_STATE_NETWORK_LOCKED) {
                    return new Hecho(false, "SMS: la SIM no está lista (sin tarjeta o con PIN)");
                }
            }
        } catch (Throwable ignorado) {
            // Equipos sin telefonía: se intenta igual y el error dirá por qué.
        }
        try {
            SmsManager sm;
            if (Build.VERSION.SDK_INT >= 31) {
                sm = ctx.getSystemService(SmsManager.class);
            } else {
                sm = SmsManager.getDefault();
            }
            if (sm == null) {
                return new Hecho(false, "SMS: el equipo no tiene servicio de mensajes");
            }
            ArrayList<String> partes = sm.divideMessage(texto);
            if (partes.size() > 8) {
                return new Hecho(false, "SMS: el texto es demasiado largo");
            }
            sm.sendMultipartTextMessage(destino, null, partes, null, null);
            return new Hecho(true, "SMS a " + destino);
        } catch (Throwable t) {
            String m = t.getMessage() == null ? "no se pudo enviar" : t.getMessage();
            return new Hecho(false, "SMS: " + recortar(m, 90));
        }
    }

    /** Pide el permiso una sola vez; la interfaz avisa que hay que reintentar. */
    static void pedirPermisoSms(final Context ctx) {
        if (!(ctx instanceof android.app.Activity)) {
            return;
        }
        // Puede venir del hilo de un envío: el diálogo de permisos es de la
        // interfaz y Android lo exige en el hilo principal.
        Runnable pedir = new Runnable() {
            @Override
            public void run() {
                try {
                    ((android.app.Activity) ctx).requestPermissions(
                            new String[]{Manifest.permission.SEND_SMS}, 42);
                } catch (Throwable ignorado) {
                    // Si ya se pidió y se negó, Android no vuelve a mostrarlo.
                }
            }
        };
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) {
            pedir.run();
        } else {
            new android.os.Handler(android.os.Looper.getMainLooper()).post(pedir);
        }
    }

    /* ── correo y webhook ───────────────────────────────────────────────── */

    private static Hecho correo(Boveda boveda, JSONObject a, String para, String asunto,
                                String cuerpo) {
        String host = a.optString("host", "");
        if (host.isEmpty()) {
            return new Hecho(false, "correo: falta el servidor SMTP");
        }
        int puerto = a.optInt("puerto", 465);
        boolean ssl = a.optBoolean("ssl", true);
        String usuario = a.optString("usuario", "");
        String de = a.optString("de", "");
        if (de.isEmpty()) {
            de = usuario;
        }
        Smtp.Resultado r = Smtp.enviar(host, puerto,
                ssl ? Smtp.Modo.SSL : Smtp.Modo.STARTTLS,
                usuario, a.optString("clave", ""), de, para, asunto, cuerpo);
        return new Hecho(r.ok, "correo: " + r.detalle);
    }

    private static Hecho webhook(JSONObject a, String evento, JSONObject datos) {
        String url = a.optString("hook", "");
        if (url.isEmpty()) {
            return new Hecho(false, "webhook: falta la URL");
        }
        String cuerpo = datos.toString();
        Map<String, String> cabeceras = new HashMap<String, String>();
        cabeceras.put("X-Fabrick-Evento", evento);
        String secreto = a.optString("secreto", "");
        if (!secreto.isEmpty()) {
            try {
                cabeceras.put("X-Fabrick-Firma",
                        HttpAviso.firma(secreto, System.currentTimeMillis() / 1000, cuerpo));
            } catch (Throwable t) {
                return new Hecho(false, "webhook: no se pudo firmar (" + recortar(String.valueOf(t), 90) + ")");
            }
        }
        HttpAviso.Resultado r = HttpAviso.post(url, cuerpo, cabeceras);
        return new Hecho(r.ok, r.ok ? "webhook " + r.estado
                : "webhook " + (r.estado > 0 ? String.valueOf(r.estado) : "sin respuesta")
                + ": " + r.detalle);
    }

    /* ── textos ─────────────────────────────────────────────────────────── */

    static String clp(double n) {
        String s = String.format(Locale.US, "%,d", Math.round(n));
        return "$" + s.replace(',', '.');
    }

    static String texto(String evento, String tienda, JSONObject pedido) {
        String codigo = pedido.optString("codigo", "");
        if (codigo.isEmpty()) {
            codigo = "(sin código)";
        }
        String total = clp(pedido.optDouble("total", 0));
        if ("creado".equals(evento)) {
            return "Recibimos tu pedido " + codigo + " en " + tienda + " por " + total
                    + ". Te avisamos cuando esté listo.";
        }
        if ("listo".equals(evento)) {
            return "Tu pedido " + codigo + " de " + tienda
                    + " está listo. Muestra tu código de entrega al recibirlo.";
        }
        if ("entregado".equals(evento)) {
            return "Pedido " + codigo + " entregado. ¡Gracias por comprar en " + tienda + "!";
        }
        if ("cancelado".equals(evento)) {
            return "Tu pedido " + codigo + " de " + tienda
                    + " fue cancelado. Si tienes dudas, escríbenos por el chat.";
        }
        return "Pedido " + codigo + " de " + tienda + ": " + evento + ".";
    }

    static String cuerpoCorreo(String evento, String tienda, JSONObject pedido) {
        StringBuilder sb = new StringBuilder();
        sb.append(texto(evento, tienda, pedido)).append("\n\n");
        sb.append("Pedido: ").append(pedido.optString("codigo", "")).append('\n');
        sb.append("Total: ").append(clp(pedido.optDouble("total", 0))).append('\n');
        String entrega = pedido.optString("entrega", "");
        if (entrega.isEmpty()) {
            entrega = "retiro";
        }
        sb.append("Entrega: ").append("delivery".equals(entrega)
                ? "despacho a domicilio" : "retiro en el local").append('\n');
        if ("delivery".equals(entrega)) {
            String dir = pedido.optString("direccion", "");
            if (!dir.isEmpty()) {
                sb.append("Dirección: ").append(dir);
                String comuna = pedido.optString("comuna_entrega", "");
                if (!comuna.isEmpty()) {
                    sb.append(", ").append(comuna);
                }
                sb.append('\n');
            }
        }
        String nota = pedido.optString("nota", "");
        if (!nota.isEmpty()) {
            sb.append("Nota: ").append(nota).append('\n');
        }
        sb.append("\n— ").append(tienda).append(" · aviso enviado desde el teléfono del local\n");
        return sb.toString();
    }

    /* ── disparo ────────────────────────────────────────────────────────── */

    /**
     * Dispara los canales activos para un pedido ya conocido.
     * {@code evento}: {@code creado}, {@code listo}, {@code entregado} o
     * {@code cancelado}. Nunca lanza.
     */
    static List<Hecho> avisar(Context ctx, Boveda boveda, String evento, JSONObject pedido,
                              String tienda) {
        List<Hecho> hechos = new ArrayList<Hecho>();
        JSONObject a = crudo(boveda);
        String nombre = tienda == null ? "" : tienda.trim();
        if (nombre.isEmpty()) {
            nombre = a.optString("tienda", "");
        }
        if (nombre.isEmpty()) {
            nombre = "tu tienda";
        }
        if (a.optBoolean("sms", false)) {
            String tel = pedido.optString("telefono", "");
            hechos.add(tel.isEmpty()
                    ? new Hecho(false, "SMS: el pedido no trae teléfono")
                    : sms(ctx, tel, texto(evento, nombre, pedido)));
        }
        if (a.optBoolean("correo", false)) {
            String mail = pedido.optString("cliente_email", "");
            hechos.add(mail.isEmpty()
                    ? new Hecho(false, "correo: el pedido no trae correo")
                    : correo(boveda, a, mail,
                            "Pedido " + pedido.optString("codigo", "") + " · " + nombre,
                            cuerpoCorreo(evento, nombre, pedido)));
        }
        if (a.optBoolean("webhook", false)) {
            JSONObject datos = new JSONObject();
            try {
                datos.put("evento", "pedido." + evento);
                datos.put("tienda", nombre);
                datos.put("pedido", pedido);
            } catch (Throwable ignorado) {
                // JSONObject.put sólo falla con claves nulas.
            }
            hechos.add(webhook(a, "pedido." + evento, datos));
        }
        return hechos;
    }

    static String resumen(List<Hecho> hechos) {
        if (hechos == null || hechos.isEmpty()) {
            return "sin canales de aviso configurados";
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < hechos.size(); i++) {
            Hecho h = hechos.get(i);
            if (i > 0) {
                sb.append(" · ");
            }
            sb.append(h.ok ? "✓ " : "✗ ").append(h.detalle);
        }
        return sb.toString();
    }

    private static String recortar(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    /* ── conveniencia para la interfaz ──────────────────────────────────── */

    static JSONObject prueba(Context ctx, Boveda boveda, String canal, String destino) {
        JSONObject o = new JSONObject();
        JSONObject a = crudo(boveda);
        String tienda = a.optString("tienda", "");
        if (tienda.isEmpty()) {
            tienda = "tu tienda";
        }
        try {
            Hecho h;
            if ("sms".equals(canal)) {
                h = sms(ctx, destino, "Prueba de " + tienda
                        + ": los avisos salen de este teléfono.");
            } else if ("correo".equals(canal)) {
                String para = destino == null ? "" : destino.trim();
                if (para.isEmpty()) {
                    para = a.optString("de", "");
                }
                if (para.isEmpty()) {
                    para = a.optString("usuario", "");
                }
                h = correo(boveda, a, para, "Prueba de avisos · FORGE CORE STOCK",
                        "Este correo salió del teléfono del local, sin pasar por Vercel.\n\n— "
                                + tienda);
            } else if ("webhook".equals(canal)) {
                JSONObject datos = new JSONObject();
                datos.put("evento", "prueba");
                datos.put("tienda", tienda);
                datos.put("at", System.currentTimeMillis() / 1000);
                h = webhook(a, "prueba", datos);
            } else {
                h = new Hecho(false, "canal desconocido");
            }
            o.put("ok", h.ok);
            o.put("canal", canal);
            o.put("detalle", h.detalle);
        } catch (Throwable t) {
            try {
                o.put("ok", false);
                o.put("canal", canal);
                o.put("detalle", "✗ " + (t.getMessage() == null ? t.toString() : t.getMessage()));
            } catch (Throwable ignorado) {
                // nada
            }
        }
        return o;
    }

    /** Pedido de ejemplo para la prueba de los tres canales juntos. */
    static JSONObject pedidoPrueba() {
        JSONObject p = new JSONObject();
        try {
            p.put("id", "prueba");
            p.put("codigo", "PRUEBA");
            p.put("total", 1000);
            p.put("entrega", "retiro");
            p.put("nota", "aviso de prueba");
        } catch (Throwable ignorado) {
            // nada
        }
        return p;
    }

    /** El pedido viene de la nube: se acepta el array o el objeto suelto. */
    static JSONObject normalizarPedido(JSONObject pedido) {
        if (pedido == null) {
            return pedidoPrueba();
        }
        JSONArray items = pedido.optJSONArray("items");
        if (items != null) {
            // Se deja tal cual: el aviso sólo usa los campos de cabecera.
        }
        return pedido;
    }
}
