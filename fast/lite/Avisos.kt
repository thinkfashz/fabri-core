package cl.fabri.core.lite

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import org.json.JSONObject
import java.util.Locale

/**
 * Avisos del pedido enviados desde el propio teléfono del local.
 *
 * Tres canales, todos opcionales y *fail-safe*: si uno falla, el pedido ya
 * está guardado en la nube y la app sólo informa el motivo.
 *
 *   · SMS     → `SmsManager` con la SIM del equipo (sin pasarela ni API).
 *   · Correo  → SMTP directo al proveedor del dueño (Smtp.kt).
 *   · Webhook → POST firmado con HMAC-SHA256 (HttpAviso.kt).
 *
 * Las credenciales viven cifradas con el Keystore, nunca en claro ni en la
 * nube. Y nada de esto pasa por Vercel: el aviso sale de este dispositivo.
 */
object Avisos {

    /** Configuración guardada en la base del equipo. */
    data class Cfg(
        val sms: Boolean = false,
        val correo: Boolean = false,
        val webhook: Boolean = false,
        val smtpHost: String = "",
        val smtpPuerto: Int = 465,
        val smtpSsl: Boolean = true,
        val smtpUsuario: String = "",
        val smtpDe: String = "",
        val hookUrl: String = "",
        val tieneClave: Boolean = false,
        val tieneSecreto: Boolean = false,
    )

    /** Lo que devuelve un canal: texto listo para mostrar al dueño. */
    data class Hecho(val ok: Boolean, val detalle: String)

    /* ── configuración ──────────────────────────────────────────────────── */

    fun leer(db: Db): Cfg = Cfg(
        sms = db.kvGet("av.sms") == "1",
        correo = db.kvGet("av.correo") == "1",
        webhook = db.kvGet("av.webhook") == "1",
        smtpHost = db.kvGet("av.host"),
        smtpPuerto = db.kvGet("av.puerto").toIntOrNull() ?: 465,
        smtpSsl = db.kvGet("av.ssl").ifBlank { "1" } != "0",
        smtpUsuario = db.kvGet("av.usuario"),
        smtpDe = db.kvGet("av.de"),
        hookUrl = db.kvGet("av.hook"),
        tieneClave = db.kvGet("av.clave.c").isNotBlank(),
        tieneSecreto = db.kvGet("av.hook.c").isNotBlank(),
    )

    /**
     * Guarda la configuración. `clave` y `secreto` son opcionales: si vienen
     * vacíos no se toca lo que ya estaba (así guardar el servidor no borra la
     * contraseña que el dueño escribió la vez anterior).
     */
    fun guardar(db: Db, cfg: Cfg, clave: String? = null, secreto: String? = null) {
        db.kvPut("av.sms", if (cfg.sms) "1" else "0")
        db.kvPut("av.correo", if (cfg.correo) "1" else "0")
        db.kvPut("av.webhook", if (cfg.webhook) "1" else "0")
        db.kvPut("av.host", cfg.smtpHost.trim())
        db.kvPut("av.puerto", cfg.smtpPuerto.toString())
        db.kvPut("av.ssl", if (cfg.smtpSsl) "1" else "0")
        db.kvPut("av.usuario", cfg.smtpUsuario.trim())
        db.kvPut("av.de", cfg.smtpDe.trim())
        db.kvPut("av.hook", cfg.hookUrl.trim())
        if (!clave.isNullOrBlank()) {
            val (c, i) = Sec.encrypt(clave.trim())
            db.kvPut("av.clave.c", c)
            db.kvPut("av.clave.i", i)
        }
        if (!secreto.isNullOrBlank()) {
            val (c, i) = Sec.encrypt(secreto.trim())
            db.kvPut("av.hook.c", c)
            db.kvPut("av.hook.i", i)
        }
    }

    /** Borra la contraseña SMTP o el secreto del webhook. */
    fun olvidarClave(db: Db) {
        db.kvDel("av.clave.c"); db.kvDel("av.clave.i")
    }

    fun olvidarSecreto(db: Db) {
        db.kvDel("av.hook.c"); db.kvDel("av.hook.i")
    }

    private fun claveSmtp(db: Db): String {
        val c = db.kvGet("av.clave.c")
        val i = db.kvGet("av.clave.i")
        return if (c.isNotBlank() && i.isNotBlank()) Sec.decrypt(c, i).orEmpty() else ""
    }

    private fun secretoHook(db: Db): String {
        val c = db.kvGet("av.hook.c")
        val i = db.kvGet("av.hook.i")
        return if (c.isNotBlank() && i.isNotBlank()) Sec.decrypt(c, i).orEmpty() else ""
    }

    /* ── SMS ────────────────────────────────────────────────────────────── */

    fun permisoSms(ctx: Context): Boolean =
        ctx.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED

    /**
     * Normaliza a E.164 chileno sin inventar códigos de área:
     * `9XXXXXXXX` → `+569XXXXXXXX`, `56…` → `+56…`. Lo demás queda con `+`.
     */
    fun normalizarTelefono(v: String): String {
        val crudo = v.trim()
        val d = crudo.filter { it.isDigit() }
        if (d.isEmpty()) return ""
        return when {
            crudo.startsWith("+") -> "+" + d
            d.length == 9 && d.startsWith("9") -> "+56$d"
            d.length == 11 && d.startsWith("56") -> "+$d"
            d.length >= 8 -> "+$d"
            else -> ""
        }
    }

    fun sms(ctx: Context, numero: String, texto: String): Hecho {
        if (!permisoSms(ctx)) return Hecho(false, "SMS: falta el permiso")
        val destino = normalizarTelefono(numero)
        if (destino.length < 8) return Hecho(false, "SMS: el teléfono no parece válido")
        if (texto.isBlank()) return Hecho(false, "SMS: no hay nada que decir")
        return try {
            val sm = if (Build.VERSION.SDK_INT >= 31) {
                ctx.getSystemService(SmsManager::class.java)
            } else {
                @Suppress("DEPRECATION")
                SmsManager.getDefault()
            }
            val partes = sm.divideMessage(texto)
            if (partes.size > 8) return Hecho(false, "SMS: el texto es demasiado largo")
            sm.sendMultipartTextMessage(destino, null, partes, null, null)
            Hecho(true, "SMS a $destino")
        } catch (t: Throwable) {
            Hecho(false, "SMS: ${(t.message ?: "no se pudo enviar").take(90)}")
        }
    }

    /* ── correo y webhook ───────────────────────────────────────────────── */

    fun correo(db: Db, cfg: Cfg, para: String, asunto: String, cuerpo: String): Hecho {
        if (cfg.smtpHost.isBlank()) return Hecho(false, "correo: falta el servidor SMTP")
        val r = Smtp.enviar(
            host = cfg.smtpHost,
            puerto = cfg.smtpPuerto,
            modo = if (cfg.smtpSsl) Smtp.Modo.SSL else Smtp.Modo.STARTTLS,
            usuario = cfg.smtpUsuario,
            clave = claveSmtp(db),
            de = cfg.smtpDe.ifBlank { cfg.smtpUsuario },
            para = para,
            asunto = asunto,
            cuerpo = cuerpo,
        )
        return Hecho(r.ok, "correo: ${r.detalle}")
    }

    fun webhook(db: Db, cfg: Cfg, evento: String, datos: JSONObject): Hecho {
        if (cfg.hookUrl.isBlank()) return Hecho(false, "webhook: falta la URL")
        val cuerpo = datos.toString()
        val cabeceras = HashMap<String, String>()
        cabeceras["X-Fabrick-Evento"] = evento
        val secreto = secretoHook(db)
        if (secreto.isNotBlank()) {
            cabeceras["X-Fabrick-Firma"] = HttpAviso.firma(secreto, System.currentTimeMillis() / 1000, cuerpo)
        }
        val r = HttpAviso.post(cfg.hookUrl, cuerpo, cabeceras)
        return Hecho(
            r.ok,
            if (r.ok) "webhook ${r.estado}" else "webhook ${if (r.estado > 0) r.estado else "sin respuesta"}: ${r.detalle}"
        )
    }

    /* ── texto del aviso ────────────────────────────────────────────────── */

    fun clp(n: Double): String =
        "$" + String.format(Locale.US, "%,d", Math.round(n).toInt()).replace(',', '.')

    fun texto(evento: String, tienda: String, pedido: JSONObject): String {
        val codigo = pedido.optString("codigo").ifBlank { "(sin código)" }
        val total = clp(pedido.optDouble("total", 0.0))
        return when (evento) {
            "creado" -> "Recibimos tu pedido $codigo en $tienda por $total. Te avisamos cuando esté listo."
            "listo" -> "Tu pedido $codigo de $tienda está listo. Muestra tu código de entrega al recibirlo."
            "entregado" -> "Pedido $codigo entregado. ¡Gracias por comprar en $tienda!"
            "cancelado" -> "Tu pedido $codigo de $tienda fue cancelado. Si tienes dudas, escríbenos por el chat."
            else -> "Pedido $codigo de $tienda: $evento."
        }
    }

    fun cuerpoCorreo(evento: String, tienda: String, pedido: JSONObject): String = buildString {
        append(texto(evento, tienda, pedido)).append("\n\n")
        append("Pedido: ").append(pedido.optString("codigo")).append('\n')
        append("Total: ").append(clp(pedido.optDouble("total", 0.0))).append('\n')
        val entrega = pedido.optString("entrega").ifBlank { "retiro" }
        append("Entrega: ").append(if (entrega == "delivery") "despacho a domicilio" else "retiro en el local").append('\n')
        if (entrega == "delivery") {
            val dir = pedido.optString("direccion")
            if (dir.isNotBlank()) {
                append("Dirección: ").append(dir)
                val comuna = pedido.optString("comuna_entrega")
                if (comuna.isNotBlank()) append(", ").append(comuna)
                append('\n')
            }
        }
        val nota = pedido.optString("nota")
        if (nota.isNotBlank()) append("Nota: ").append(nota).append('\n')
        append("\n— ").append(tienda).append(" · aviso enviado desde el teléfono del local\n")
    }

    /**
     * Dispara los canales activos para un pedido ya conocido.
     *
     * `evento` es `creado`, `listo`, `entregado` o `cancelado`. Devuelve una
     * línea por canal, con el motivo si falló: nunca lanza.
     */
    fun avisar(ctx: Context, db: Db, cfg: Cfg, evento: String, pedido: JSONObject): List<Hecho> {
        val hechos = ArrayList<Hecho>()
        val tienda = db.kvGet("shop.nombre").ifBlank { "tu tienda" }
        if (cfg.sms) {
            val tel = pedido.optString("telefono")
            hechos.add(
                if (tel.isBlank()) Hecho(false, "SMS: el pedido no trae teléfono")
                else sms(ctx, tel, texto(evento, tienda, pedido))
            )
        }
        if (cfg.correo) {
            val mail = pedido.optString("cliente_email")
            hechos.add(
                if (mail.isBlank()) Hecho(false, "correo: el pedido no trae correo")
                else correo(
                    db, cfg, mail,
                    "Pedido ${pedido.optString("codigo")} · $tienda",
                    cuerpoCorreo(evento, tienda, pedido),
                )
            )
        }
        if (cfg.webhook) {
            val datos = JSONObject()
                .put("evento", "pedido.$evento")
                .put("tienda", tienda)
                .put("pedido", pedido)
            hechos.add(webhook(db, cfg, "pedido.$evento", datos))
        }
        return hechos
    }

    /** Junta los resultados en una línea para la interfaz. */
    fun resumen(hechos: List<Hecho>): String =
        if (hechos.isEmpty()) "sin canales de aviso configurados"
        else hechos.joinToString(" · ") { (if (it.ok) "✓ " else "✗ ") + it.detalle }

    /* ── pedidos ya vistos (para no repetir avisos) ──────────────────────── */

    fun vistos(db: Db): Set<String> =
        db.kvGet("av.vistos").split(',').map { it.trim() }.filter { it.isNotBlank() }.toSet()

    fun marcarVistos(db: Db, ids: Collection<String>) {
        val todos = LinkedHashSet(vistos(db))
        todos.addAll(ids.filter { it.isNotBlank() })
        val recorte = todos.toList().takeLast(200)
        db.kvPut("av.vistos", recorte.joinToString(","))
    }
}
