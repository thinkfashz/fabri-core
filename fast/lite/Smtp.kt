package cl.fabri.core.lite

import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.Closeable
import java.io.IOException
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Date
import java.util.Locale
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory

/**
 * Cliente SMTP mínimo, sin librerías.
 *
 * Existe porque el aviso por correo tiene que salir del propio teléfono: si el
 * local ya es el centro de control, no tiene sentido mandar el correo a través
 * de una nube que además exige una clave de API.
 *
 * Habla lo justo: EHLO, AUTH LOGIN (con AUTH PLAIN de respaldo), MAIL, RCPT,
 * DATA. Cifra siempre (SSL implícito en 465 o STARTTLS en 587) y verifica el
 * certificado del servidor; `Modo.PLANO` sólo existe para las pruebas locales
 * y la app nunca lo ofrece.
 *
 * Este archivo no importa nada de Android a propósito: así se compila y se
 * prueba en la JVM con un servidor de correo de mentira, en vez de descubrir
 * los errores recién en el teléfono.
 */
object Smtp {

    enum class Modo { SSL, STARTTLS, PLANO }

    data class Resultado(val ok: Boolean, val detalle: String)

    private const val NOMBRE = "fabrick.local"
    private const val CONECTA_MS = 15_000
    private const val ESPERA_MS = 20_000

    /**
     * Manda un correo de texto plano.
     *
     * `de` y `para` pueden venir como `Tienda <correo@dominio>`; se extrae la
     * dirección. Devuelve un resultado legible: el detalle es lo que se le
     * muestra al dueño, no un volcado técnico.
     */
    fun enviar(
        host: String,
        puerto: Int,
        modo: Modo,
        usuario: String,
        clave: String,
        de: String,
        para: String,
        asunto: String,
        cuerpo: String,
    ): Resultado {
        val servidor = host.trim()
        if (servidor.isBlank()) return Resultado(false, "falta el servidor SMTP")
        val remitente = correoDe(de).ifBlank { correoDe(usuario) }
        val destino = correoDe(para)
        if (!remitente.contains("@")) return Resultado(false, "el remitente no es un correo")
        if (!destino.contains("@")) return Resultado(false, "el destinatario no es un correo")

        var sesion: Sesion? = null
        return try {
            sesion = Sesion(abrir(servidor, puerto, modo))
            val saludo = sesion.leer()
            if (saludo.codigo != 220) {
                return Resultado(false, "el servidor no saludó (${saludo.texto})")
            }

            var r = sesion.cmd("EHLO $NOMBRE")
            if (r.codigo !in 200..299) {
                r = sesion.cmd("HELO $NOMBRE")
                if (r.codigo !in 200..299) {
                    return Resultado(false, "el servidor rechazó el saludo (${r.texto})")
                }
            }

            if (modo == Modo.STARTTLS) {
                r = sesion.cmd("STARTTLS")
                if (r.codigo != 220) {
                    return Resultado(false, "el servidor no aceptó STARTTLS (${r.texto})")
                }
                sesion.renovar(iniciarTls(sesion.socket, servidor))
                r = sesion.cmd("EHLO $NOMBRE")
                if (r.codigo !in 200..299) {
                    return Resultado(false, "el saludo cifrado falló (${r.texto})")
                }
            }

            if (usuario.isNotBlank()) {
                var a = sesion.cmd("AUTH LOGIN")
                if (a.codigo == 334) {
                    a = sesion.cmd(b64(usuario))
                    if (a.codigo == 334) a = sesion.cmd(b64(clave))
                }
                if (a.codigo != 235) {
                    /* Algunos servidores sólo ofrecen PLAIN. Se reintenta una vez
                       en vez de dejar al dueño con un error que no puede resolver. */
                    val plano = sesion.cmd("AUTH PLAIN " + b64("\u0000$usuario\u0000$clave"))
                    if (plano.codigo != 235) {
                        return Resultado(false, "el servidor rechazó las credenciales (${plano.codigo})")
                    }
                }
            }

            var m = sesion.cmd("MAIL FROM:<$remitente>")
            if (m.codigo !in 200..299) {
                return Resultado(false, "el servidor rechazó al remitente (${m.codigo}): ${m.texto}")
            }
            m = sesion.cmd("RCPT TO:<$destino>")
            if (m.codigo !in 200..299) {
                return Resultado(false, "el destinatario fue rechazado (${m.codigo}): ${m.texto}")
            }
            m = sesion.cmd("DATA")
            if (m.codigo != 354) {
                return Resultado(false, "el servidor no abrió el mensaje (${m.codigo})")
            }

            sesion.escribir(mensaje(remitente, destino, asunto, cuerpo))
            val fin = sesion.leer()
            if (fin.codigo !in 200..299) {
                return Resultado(false, "el mensaje no se aceptó (${fin.codigo}): ${fin.texto}")
            }
            Resultado(true, "correo enviado a $destino")
        } catch (t: Throwable) {
            Resultado(false, motivo(t))
        } finally {
            try { sesion?.close() } catch (_: Throwable) { }
        }
    }

    /* ── conexión ───────────────────────────────────────────────────────── */

    private fun abrir(host: String, puerto: Int, modo: Modo): Socket {
        if (modo == Modo.SSL) {
            val f = SSLSocketFactory.getDefault() as SSLSocketFactory
            val s = f.createSocket() as SSLSocket
            s.connect(InetSocketAddress(host, puerto), CONECTA_MS)
            s.soTimeout = ESPERA_MS
            verificar(s)
            s.startHandshake()
            return s
        }
        val plano = Socket()
        plano.connect(InetSocketAddress(host, puerto), CONECTA_MS)
        plano.soTimeout = ESPERA_MS
        return plano
    }

    private fun iniciarTls(plano: Socket, host: String): SSLSocket {
        val f = SSLSocketFactory.getDefault() as SSLSocketFactory
        val s = f.createSocket(plano, host, plano.port, true) as SSLSocket
        s.soTimeout = ESPERA_MS
        verificar(s)
        s.startHandshake()
        return s
    }

    /** Exige que el certificado corresponda al nombre del servidor. */
    private fun verificar(s: SSLSocket) {
        try {
            val p = s.sslParameters
            p.endpointIdentificationAlgorithm = "HTTPS"
            s.sslParameters = p
        } catch (_: Throwable) { /* versiones viejas: queda la validación de cadena */ }
    }

    /* ── mensaje ────────────────────────────────────────────────────────── */

    private fun mensaje(de: String, para: String, asunto: String, cuerpo: String): String {
        val fecha = SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z", Locale.US).format(Date())
        val id = "<" + System.currentTimeMillis().toString(36) + "." +
            (1000..9999).random() + "@fabrick.local>"
        // Base64 en líneas de 76: nunca empieza con punto, así no hace falta
        // duplicar puntos; el cuerpo no puede romper el protocolo.
        val cuerpoB64 = Base64.getMimeEncoder(76, "\r\n".toByteArray())
            .encodeToString(cuerpo.toByteArray(Charsets.UTF_8))
        return buildString {
            append("From: ").append(de).append("\r\n")
            append("To: ").append(para).append("\r\n")
            append("Subject: ").append(asuntoCodificado(asunto)).append("\r\n")
            append("Date: ").append(fecha).append("\r\n")
            append("Message-ID: ").append(id).append("\r\n")
            append("MIME-Version: 1.0\r\n")
            append("Content-Type: text/plain; charset=UTF-8\r\n")
            append("Content-Transfer-Encoding: base64\r\n")
            append("\r\n")
            append(cuerpoB64.replace("\r\n.", "\r\n.."))
            append("\r\n.")
        }
    }

    /** Los asuntos con tildes viajan como palabra codificada (RFC 2047). */
    private fun asuntoCodificado(asunto: String): String {
        val limpio = asunto.replace("\r", " ").replace("\n", " ").trim()
        if (limpio.all { it.code in 32..126 }) return limpio
        return "=?UTF-8?B?" + Base64.getEncoder().encodeToString(limpio.toByteArray(Charsets.UTF_8)) + "?="
    }

    private fun correoDe(v: String): String {
        val m = Regex("<([^>]+)>").find(v)
        val crudo = (m?.groupValues?.get(1) ?: v).trim()
        return if (crudo.contains("@")) crudo else ""
    }

    private fun b64(s: String): String =
        Base64.getEncoder().encodeToString(s.toByteArray(Charsets.UTF_8))

    private fun motivo(t: Throwable): String = when (t) {
        is SocketTimeoutException -> "el servidor de correo no respondió a tiempo"
        is javax.net.ssl.SSLException -> "no se pudo cifrar la conexión: ${t.message ?: "certificado"}".take(160)
        is java.net.UnknownHostException -> "no encuentro el servidor de correo"
        is java.net.ConnectException -> "el servidor de correo rechazó la conexión"
        is IOException -> "problema con el correo: ${t.message ?: "red"}".take(160)
        else -> "no se pudo mandar el correo: ${t.message ?: t.javaClass.simpleName}".take(160)
    }

    /* ── sesión ─────────────────────────────────────────────────────────── */

    /** Una respuesta SMTP: código de 3 dígitos y el texto completo. */
    private class Sesion(var socket: Socket) : Closeable {

        data class Resp(val codigo: Int, val texto: String)

        private var entrada = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.UTF_8))
        private var salida = BufferedWriter(OutputStreamWriter(socket.getOutputStream(), Charsets.UTF_8))

        fun escribir(linea: String) {
            salida.write(linea)
            salida.write("\r\n")
            salida.flush()
        }

        fun cmd(linea: String): Resp {
            escribir(linea)
            return leer()
        }

        /**
         * Lee una respuesta completa. SMTP puede partirla en varias líneas:
         * las intermedias llevan `-` en la cuarta posición y la última un
         * espacio. Se corta recién en la última.
         */
        fun leer(): Resp {
            val sb = StringBuilder()
            var codigo = -1
            while (true) {
                val l = entrada.readLine() ?: throw IOException("el servidor cerró la conexión")
                if (l.length < 3) throw IOException("respuesta SMTP inválida")
                codigo = l.substring(0, 3).toIntOrNull() ?: throw IOException("respuesta SMTP inválida")
                if (l.length > 3 && l[3] == '-') {
                    sb.append(l).append('\n')
                    continue
                }
                sb.append(l)
                break
            }
            return Resp(codigo, sb.toString().trim())
        }

        fun renovar(s: SSLSocket) {
            socket = s
            entrada = BufferedReader(InputStreamReader(s.getInputStream(), Charsets.UTF_8))
            salida = BufferedWriter(OutputStreamWriter(s.getOutputStream(), Charsets.UTF_8))
        }

        override fun close() {
            try { escribir("QUIT") } catch (_: Throwable) { }
            try { socket.close() } catch (_: Throwable) { }
        }
    }
}
