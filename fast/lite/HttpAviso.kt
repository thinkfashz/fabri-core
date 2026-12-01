package cl.fabri.core.lite

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Webhook firmado, sin nube de por medio.
 *
 * El mismo formato que documenta `docs/MERCAFABRICK.md` §15: el cuerpo va tal
 * cual y la cabecera `X-Fabrick-Firma` lleva `t=<epoch>,v1=<hex>`, donde el
 * hex es HMAC-SHA256(secreto, "<t>.<cuerpo>"). El receptor compara y rechaza
 * firmas de más de 5 minutos: así un aviso capturado no se puede repetir.
 *
 * Sin importaciones de Android para poder probarlo en la JVM.
 */
object HttpAviso {

    data class Resultado(val ok: Boolean, val estado: Int, val detalle: String)

    private const val CONECTA_MS = 12_000
    private const val LEE_MS = 15_000

    /** Firma del aviso: `t=<epoch>,v1=<hmac-sha256 hex>`. */
    fun firma(secreto: String, t: Long, cuerpo: String): String {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(secreto.toByteArray(Charsets.UTF_8), "HmacSHA256"))
        val hex = mac.doFinal("$t.$cuerpo".toByteArray(Charsets.UTF_8))
            .joinToString("") { String.format("%02x", it) }
        return "t=$t,v1=$hex"
    }

    /** POST JSON con cabeceras extra. Nunca lanza: devuelve el resultado. */
    fun post(url: String, cuerpo: String, cabeceras: Map<String, String> = emptyMap()): Resultado {
        val limpia = url.trim()
        if (!limpia.startsWith("https://") && !limpia.startsWith("http://127.0.0.1") &&
            !limpia.startsWith("http://localhost")
        ) {
            return Resultado(false, 0, "la URL debe ser https://")
        }
        var conexion: HttpURLConnection? = null
        return try {
            conexion = (URL(limpia).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = CONECTA_MS
                readTimeout = LEE_MS
                doOutput = true
                useCaches = false
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("User-Agent", "FORGE-CORE-STOCK/aviso")
                cabeceras.forEach { (k, v) -> setRequestProperty(k, v) }
            }
            val bytes = cuerpo.toByteArray(Charsets.UTF_8)
            conexion.setFixedLengthStreamingMode(bytes.size)
            conexion.outputStream.use { it.write(bytes) }
            val codigo = conexion.responseCode
            val texto = try {
                val flujo = if (codigo in 200..299) conexion.inputStream else conexion.errorStream
                flujo?.bufferedReader()?.use { it.readText() }.orEmpty()
            } catch (_: Throwable) { "" }
            Resultado(codigo in 200..299, codigo, texto.take(180))
        } catch (e: IOException) {
            Resultado(false, 0, "sin respuesta: ${e.message ?: "red"}".take(160))
        } catch (e: Throwable) {
            Resultado(false, 0, "error: ${e.message ?: e.javaClass.simpleName}".take(160))
        } finally {
            try { conexion?.disconnect() } catch (_: Throwable) { }
        }
    }
}
