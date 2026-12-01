package cl.fabrick.core;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/**
 * Cliente SMTP mínimo, sin librerías externas.
 *
 * <p>Existe porque el aviso por correo tiene que salir del propio teléfono: si
 * el local es el centro de control, no tiene sentido mandar el correo por una
 * nube que además exige una clave de API.
 *
 * <p>Habla lo justo: EHLO, AUTH LOGIN (con AUTH PLAIN de respaldo), MAIL, RCPT y
 * DATA. Cifra siempre (SSL implícito en 465 o STARTTLS en 587) y verifica el
 * certificado. {@link Modo#PLANO} sólo existe para pruebas locales: la app no
 * lo ofrece.
 *
 * <p>No importa nada de Android a propósito: así se compila y se prueba en la
 * JVM con un servidor de correo falso, en vez de descubrir los errores recién
 * en el teléfono.
 */
final class Smtp {

    enum Modo { SSL, STARTTLS, PLANO }

    static final class Resultado {
        final boolean ok;
        final String detalle;

        Resultado(boolean ok, String detalle) {
            this.ok = ok;
            this.detalle = detalle;
        }
    }

    private static final String NOMBRE = "fabrick.local";
    private static final int CONECTA_MS = 15000;
    private static final int ESPERA_MS = 20000;
    private static final char[] ALFA =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();

    private Smtp() {
    }

    /**
     * Manda un correo de texto plano. {@code de} y {@code para} aceptan la
     * forma {@code Tienda <correo@dominio>}: se extrae la dirección.
     */
    static Resultado enviar(String host, int puerto, Modo modo, String usuario, String clave,
                            String de, String para, String asunto, String cuerpo) {
        String servidor = host == null ? "" : host.trim();
        if (servidor.isEmpty()) {
            return new Resultado(false, "falta el servidor SMTP");
        }
        String remitente = correoDe(de);
        if (remitente.isEmpty()) {
            remitente = correoDe(usuario);
        }
        String destino = correoDe(para);
        if (remitente.indexOf('@') < 0) {
            return new Resultado(false, "el remitente no es un correo");
        }
        if (destino.indexOf('@') < 0) {
            return new Resultado(false, "el destinatario no es un correo");
        }

        Sesion sesion = null;
        try {
            sesion = new Sesion(abrir(servidor, puerto, modo));
            Resp saludo = sesion.leer();
            if (saludo.codigo != 220) {
                return new Resultado(false, "el servidor no saludó (" + saludo.texto + ")");
            }

            Resp r = sesion.cmd("EHLO " + NOMBRE);
            if (r.codigo < 200 || r.codigo > 299) {
                r = sesion.cmd("HELO " + NOMBRE);
                if (r.codigo < 200 || r.codigo > 299) {
                    return new Resultado(false, "el servidor rechazó el saludo (" + r.texto + ")");
                }
            }

            if (modo == Modo.STARTTLS) {
                r = sesion.cmd("STARTTLS");
                if (r.codigo != 220) {
                    return new Resultado(false, "el servidor no aceptó STARTTLS (" + r.texto + ")");
                }
                sesion.renovar(iniciarTls(sesion.socket, servidor));
                r = sesion.cmd("EHLO " + NOMBRE);
                if (r.codigo < 200 || r.codigo > 299) {
                    return new Resultado(false, "el saludo cifrado falló (" + r.texto + ")");
                }
            }

            if (usuario != null && !usuario.trim().isEmpty()) {
                Resp a = sesion.cmd("AUTH LOGIN");
                if (a.codigo == 334) {
                    a = sesion.cmd(b64(usuario));
                    if (a.codigo == 334) {
                        a = sesion.cmd(b64(clave == null ? "" : clave));
                    }
                }
                if (a.codigo != 235) {
                    /* Algunos servidores sólo ofrecen PLAIN. Se reintenta una
                       vez en vez de dejar al dueño con un error sin salida. */
                    Resp plano = sesion.cmd("AUTH PLAIN "
                            + b64("\u0000" + usuario + "\u0000" + (clave == null ? "" : clave)));
                    if (plano.codigo != 235) {
                        return new Resultado(false, "el servidor rechazó las credenciales ("
                                + plano.codigo + ")");
                    }
                }
            }

            Resp m = sesion.cmd("MAIL FROM:<" + remitente + ">");
            if (m.codigo < 200 || m.codigo > 299) {
                return new Resultado(false, "el servidor rechazó al remitente (" + m.codigo + "): "
                        + m.texto);
            }
            m = sesion.cmd("RCPT TO:<" + destino + ">");
            if (m.codigo < 200 || m.codigo > 299) {
                return new Resultado(false, "el destinatario fue rechazado (" + m.codigo + "): "
                        + m.texto);
            }
            m = sesion.cmd("DATA");
            if (m.codigo != 354) {
                return new Resultado(false, "el servidor no abrió el mensaje (" + m.codigo + ")");
            }

            sesion.escribir(mensaje(remitente, destino, asunto, cuerpo));
            Resp fin = sesion.leer();
            if (fin.codigo < 200 || fin.codigo > 299) {
                return new Resultado(false, "el mensaje no se aceptó (" + fin.codigo + "): "
                        + fin.texto);
            }
            return new Resultado(true, "correo enviado a " + destino);
        } catch (Throwable t) {
            return new Resultado(false, motivo(t));
        } finally {
            if (sesion != null) {
                try {
                    sesion.close();
                } catch (Throwable ignorado) {
                    // nada
                }
            }
        }
    }

    /* ── conexión ───────────────────────────────────────────────────────── */

    private static Socket abrir(String host, int puerto, Modo modo) throws Exception {
        if (modo == Modo.SSL) {
            SSLSocketFactory f = (SSLSocketFactory) SSLSocketFactory.getDefault();
            SSLSocket s = (SSLSocket) f.createSocket();
            s.connect(new InetSocketAddress(host, puerto), CONECTA_MS);
            s.setSoTimeout(ESPERA_MS);
            verificar(s);
            s.startHandshake();
            return s;
        }
        Socket plano = new Socket();
        plano.connect(new InetSocketAddress(host, puerto), CONECTA_MS);
        plano.setSoTimeout(ESPERA_MS);
        return plano;
    }

    private static SSLSocket iniciarTls(Socket plano, String host) throws Exception {
        SSLSocketFactory f = (SSLSocketFactory) SSLSocketFactory.getDefault();
        SSLSocket s = (SSLSocket) f.createSocket(plano, host, plano.getPort(), true);
        s.setSoTimeout(ESPERA_MS);
        verificar(s);
        s.startHandshake();
        return s;
    }

    /** Exige que el certificado corresponda al nombre del servidor. */
    private static void verificar(SSLSocket s) {
        try {
            SSLParameters p = s.getSSLParameters();
            p.setEndpointIdentificationAlgorithm("HTTPS");
            s.setSSLParameters(p);
        } catch (Throwable ignorado) {
            // Versiones viejas: queda la validación de cadena.
        }
    }

    /* ── mensaje ────────────────────────────────────────────────────────── */

    private static String mensaje(String de, String para, String asunto, String cuerpo) {
        String fecha = new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z", Locale.US)
                .format(new Date());
        String id = "<" + Long.toString(System.currentTimeMillis(), 36) + "."
                + (1000 + (int) (Math.random() * 9000)) + "@fabrick.local>";
        String cuerpoB64 = b64Mime(cuerpo == null ? "" : cuerpo);
        StringBuilder sb = new StringBuilder();
        sb.append("From: ").append(de).append("\r\n");
        sb.append("To: ").append(para).append("\r\n");
        sb.append("Subject: ").append(asuntoCodificado(asunto)).append("\r\n");
        sb.append("Date: ").append(fecha).append("\r\n");
        sb.append("Message-ID: ").append(id).append("\r\n");
        sb.append("MIME-Version: 1.0\r\n");
        sb.append("Content-Type: text/plain; charset=UTF-8\r\n");
        sb.append("Content-Transfer-Encoding: base64\r\n");
        sb.append("\r\n");
        sb.append(cuerpoB64);
        sb.append("\r\n.");
        return sb.toString();
    }

    /** Los asuntos con tildes viajan como palabra codificada (RFC 2047). */
    private static String asuntoCodificado(String asunto) {
        String limpio = asunto == null ? "" : asunto.replace("\r", " ").replace("\n", " ").trim();
        boolean ascii = true;
        for (int i = 0; i < limpio.length(); i++) {
            char c = limpio.charAt(i);
            if (c < 32 || c > 126) {
                ascii = false;
                break;
            }
        }
        if (ascii) {
            return limpio;
        }
        return "=?UTF-8?B?" + b64(limpio) + "?=";
    }

    private static String correoDe(String v) {
        if (v == null) {
            return "";
        }
        String crudo = v.trim();
        int ini = crudo.indexOf('<');
        int fin = crudo.indexOf('>', ini + 1);
        if (ini >= 0 && fin > ini) {
            crudo = crudo.substring(ini + 1, fin).trim();
        }
        return crudo.indexOf('@') >= 0 ? crudo : "";
    }

    private static String motivo(Throwable t) {
        if (t instanceof SocketTimeoutException) {
            return "el servidor de correo no respondió a tiempo";
        }
        if (t instanceof javax.net.ssl.SSLException) {
            String m = t.getMessage();
            return recortar("no se pudo cifrar la conexión: " + (m == null ? "certificado" : m), 160);
        }
        if (t instanceof java.net.UnknownHostException) {
            return "no encuentro el servidor de correo";
        }
        if (t instanceof java.net.ConnectException) {
            return "el servidor de correo rechazó la conexión";
        }
        if (t instanceof IOException) {
            String m = t.getMessage();
            return recortar("problema con el correo: " + (m == null ? "red" : m), 160);
        }
        String m = t.getMessage();
        return recortar("no se pudo mandar el correo: "
                + (m == null ? t.getClass().getSimpleName() : m), 160);
    }

    private static String recortar(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    /* ── base64 propio (java.util.Base64 pide API 26 y la app arranca en 24) ── */

    static String b64(String texto) {
        return b64(texto == null ? new byte[0] : texto.getBytes(java.nio.charset.Charset.forName("UTF-8")));
    }

    static String b64(byte[] datos) {
        StringBuilder sb = new StringBuilder((datos.length + 2) / 3 * 4);
        int i = 0;
        while (i + 2 < datos.length) {
            int n = ((datos[i] & 0xff) << 16) | ((datos[i + 1] & 0xff) << 8) | (datos[i + 2] & 0xff);
            sb.append(ALFA[(n >>> 18) & 63]);
            sb.append(ALFA[(n >>> 12) & 63]);
            sb.append(ALFA[(n >>> 6) & 63]);
            sb.append(ALFA[n & 63]);
            i += 3;
        }
        int resto = datos.length - i;
        if (resto == 1) {
            int n = (datos[i] & 0xff) << 16;
            sb.append(ALFA[(n >>> 18) & 63]);
            sb.append(ALFA[(n >>> 12) & 63]);
            sb.append("==");
        } else if (resto == 2) {
            int n = ((datos[i] & 0xff) << 16) | ((datos[i + 1] & 0xff) << 8);
            sb.append(ALFA[(n >>> 18) & 63]);
            sb.append(ALFA[(n >>> 12) & 63]);
            sb.append(ALFA[(n >>> 6) & 63]);
            sb.append('=');
        }
        return sb.toString();
    }

    /** Base64 en líneas de 76 con CRLF: el cuerpo no puede romper el protocolo. */
    private static String b64Mime(String texto) {
        String todo = b64(texto);
        StringBuilder sb = new StringBuilder(todo.length() + todo.length() / 76 * 2 + 2);
        for (int i = 0; i < todo.length(); i += 76) {
            if (i > 0) {
                sb.append("\r\n");
            }
            sb.append(todo, i, Math.min(todo.length(), i + 76));
        }
        return sb.toString();
    }

    /* ── sesión ─────────────────────────────────────────────────────────── */

    private static final class Resp {
        final int codigo;
        final String texto;

        Resp(int codigo, String texto) {
            this.codigo = codigo;
            this.texto = texto;
        }
    }

    private static final class Sesion implements Closeable {

        Socket socket;
        private BufferedReader entrada;
        private BufferedWriter salida;

        Sesion(Socket socket) throws IOException {
            renovarBuffers(socket);
        }

        private void renovarBuffers(Socket s) throws IOException {
            this.socket = s;
            this.entrada = new BufferedReader(new InputStreamReader(
                    s.getInputStream(), java.nio.charset.Charset.forName("UTF-8")));
            this.salida = new BufferedWriter(new OutputStreamWriter(
                    s.getOutputStream(), java.nio.charset.Charset.forName("UTF-8")));
        }

        void escribir(String linea) throws IOException {
            salida.write(linea);
            salida.write("\r\n");
            salida.flush();
        }

        Resp cmd(String linea) throws IOException {
            escribir(linea);
            return leer();
        }

        /**
         * Lee una respuesta completa. SMTP puede partirla en varias líneas:
         * las intermedias llevan '-' en la cuarta posición y la última espacio.
         */
        Resp leer() throws IOException {
            StringBuilder sb = new StringBuilder();
            int codigo = -1;
            while (true) {
                String l = entrada.readLine();
                if (l == null) {
                    throw new IOException("el servidor cerró la conexión");
                }
                if (l.length() < 3) {
                    throw new IOException("respuesta SMTP inválida");
                }
                try {
                    codigo = Integer.parseInt(l.substring(0, 3));
                } catch (NumberFormatException nfe) {
                    throw new IOException("respuesta SMTP inválida");
                }
                if (l.length() > 3 && l.charAt(3) == '-') {
                    sb.append(l).append('\n');
                    continue;
                }
                sb.append(l);
                break;
            }
            return new Resp(codigo, sb.toString().trim());
        }

        void renovar(SSLSocket s) throws IOException {
            renovarBuffers(s);
        }

        @Override
        public void close() {
            try {
                escribir("QUIT");
            } catch (Throwable ignorado) {
                // nada
            }
            try {
                socket.close();
            } catch (Throwable ignorado) {
                // nada
            }
        }
    }
}
