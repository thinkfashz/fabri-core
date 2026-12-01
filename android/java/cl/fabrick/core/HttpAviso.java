package cl.fabrick.core;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Webhook firmado, sin nube de por medio.
 *
 * <p>Formato: el cuerpo va tal cual y la cabecera {@code X-Fabrick-Firma} lleva
 * {@code t=<epoch>,v1=<hex>}, donde el hex es
 * HMAC-SHA256(secreto, "&lt;t&gt;.&lt;cuerpo&gt;"). El receptor compara y
 * rechaza firmas de más de 5 minutos: así un aviso capturado no se repite.
 *
 * <p>No importa Android: se prueba en la JVM igual que {@link Smtp}.
 */
final class HttpAviso {

    static final class Resultado {
        final boolean ok;
        final int estado;
        final String detalle;

        Resultado(boolean ok, int estado, String detalle) {
            this.ok = ok;
            this.estado = estado;
            this.detalle = detalle;
        }
    }

    private static final int CONECTA_MS = 12000;
    private static final int LEE_MS = 15000;

    private HttpAviso() {
    }

    /** Firma del aviso: {@code t=<epoch>,v1=<hmac-sha256 hex>}. */
    static String firma(String secreto, long t, String cuerpo) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secreto.getBytes(java.nio.charset.Charset.forName("UTF-8")),
                "HmacSHA256"));
        byte[] salida = mac.doFinal((t + "." + cuerpo)
                .getBytes(java.nio.charset.Charset.forName("UTF-8")));
        StringBuilder hex = new StringBuilder(salida.length * 2);
        for (byte b : salida) {
            hex.append(Character.forDigit((b >> 4) & 0xf, 16));
            hex.append(Character.forDigit(b & 0xf, 16));
        }
        return "t=" + t + ",v1=" + hex;
    }

    /** POST JSON con cabeceras extra. Nunca lanza: devuelve el resultado. */
    static Resultado post(String url, String cuerpo, java.util.Map<String, String> cabeceras) {
        String limpia = url == null ? "" : url.trim();
        if (!limpia.startsWith("https://")
                && !limpia.startsWith("http://127.0.0.1")
                && !limpia.startsWith("http://localhost")) {
            return new Resultado(false, 0, "la URL debe ser https://");
        }
        HttpURLConnection conexion = null;
        try {
            conexion = (HttpURLConnection) new URL(limpia).openConnection();
            conexion.setRequestMethod("POST");
            conexion.setConnectTimeout(CONECTA_MS);
            conexion.setReadTimeout(LEE_MS);
            conexion.setDoOutput(true);
            conexion.setUseCaches(false);
            conexion.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            conexion.setRequestProperty("User-Agent", "FORGE-CORE-STOCK/aviso");
            if (cabeceras != null) {
                for (java.util.Map.Entry<String, String> e : cabeceras.entrySet()) {
                    conexion.setRequestProperty(e.getKey(), e.getValue());
                }
            }
            byte[] bytes = cuerpo.getBytes(java.nio.charset.Charset.forName("UTF-8"));
            conexion.setFixedLengthStreamingMode(bytes.length);
            java.io.OutputStream out = conexion.getOutputStream();
            try {
                out.write(bytes);
                out.flush();
            } finally {
                out.close();
            }
            int codigo = conexion.getResponseCode();
            String texto = "";
            try {
                InputStream flujo = (codigo >= 200 && codigo <= 299)
                        ? conexion.getInputStream() : conexion.getErrorStream();
                if (flujo != null) {
                    BufferedReader lector = new BufferedReader(new InputStreamReader(
                            flujo, java.nio.charset.Charset.forName("UTF-8")));
                    StringBuilder sb = new StringBuilder();
                    String l;
                    while ((l = lector.readLine()) != null) {
                        sb.append(l);
                    }
                    texto = sb.toString();
                }
            } catch (Throwable ignorado) {
                // El código HTTP ya dice lo importante.
            }
            return new Resultado(codigo >= 200 && codigo <= 299, codigo, recortar(texto, 180));
        } catch (IOException e) {
            return new Resultado(false, 0,
                    recortar("sin respuesta: " + (e.getMessage() == null ? "red" : e.getMessage()), 160));
        } catch (Throwable t) {
            return new Resultado(false, 0,
                    recortar("error: " + (t.getMessage() == null
                            ? t.getClass().getSimpleName() : t.getMessage()), 160));
        } finally {
            if (conexion != null) {
                try {
                    conexion.disconnect();
                } catch (Throwable ignorado) {
                    // nada
                }
            }
        }
    }

    private static String recortar(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
