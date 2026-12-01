package cl.fabri.core.lite

import android.content.Context
import android.provider.Settings
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

/**
 * Puente entre la APK y la tienda.
 *
 * La credencial es la MISMA clave de 8 caracteres que genera la tienda en la
 * nube (`mercado_locales.clave_hash`): no hay una segunda llave ni un token de
 * plataforma. El endpoint es `/api/inventario`, multi-inquilino por `local_id`.
 *
 * Reglas:
 *  · La clave se cifra con el Keystore (`Sec`) antes de tocar la base; nunca se
 *    escribe en claro ni se registra en los logs.
 *  · Subir manda el catálogo de la tabla local `products`; bajar hace upsert
 *    por `sku`. Nada se borra: el catálogo local es la copia de respaldo.
 *  · Cada llamada declara la huella del equipo para que el panel del dueño vea
 *    qué dispositivo sincronizó y cuándo. Si falla, se reporta el fallo.
 */
object Shop {

    private const val API = "https://fabri-api.vercel.app/api/inventario"
    private const val MERCADO = "https://fabri-api.vercel.app/api/mercado"
    private const val AUTH = "https://fabri-api.vercel.app/api/auth"
    private const val LOTE = 200

    data class Cfg(val local: String, val clave: String)

    data class Resp(
        val ok: Boolean,
        val ms: Long,
        val texto: String,
        val json: JSONObject? = null,
    )

    /* ── credenciales en la base, cifradas ─────────────────────────────── */

    fun guardar(db: Db, cfg: Cfg) {
        val (cipher, iv) = Sec.encrypt(cfg.clave)
        db.kvPut("shop.local", cfg.local)
        db.kvPut("shop.cipher", cipher)
        db.kvPut("shop.iv", iv)
        db.kvPut("shop.desde", System.currentTimeMillis().toString())
    }

    fun leer(db: Db): Cfg? {
        val local = db.kvGet("shop.local")
        val cipher = db.kvGet("shop.cipher")
        val iv = db.kvGet("shop.iv")
        if (local.isBlank() || cipher.isBlank() || iv.isBlank()) return null
        val clave = Sec.decrypt(cipher, iv) ?: return null
        return Cfg(local, clave)
    }

    fun olvidar(db: Db) {
        listOf("shop.local", "shop.cipher", "shop.iv", "shop.desde").forEach { db.kvDel(it) }
    }

    /** Clave enmascarada para la pantalla: nunca se muestra completa. */
    fun pista(clave: String): String =
        if (clave.length <= 2) "••••" else clave.take(1) + "••••" + clave.takeLast(1)

    /* ── identidad del equipo ─────────────────────────────────────────── */

    /** Huella que viaja en `x-dispositivo`; se fija una vez al arrancar. */
    @Volatile private var huellaEquipo: String = "android"

    fun recordarEquipo(ctx: Context) { huellaEquipo = huella(ctx) }

    fun huella(ctx: Context): String = try {
        val id = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ANDROID_ID)
        if (id.isNullOrBlank()) "android-sin-id" else id
    } catch (_: Throwable) { "android-sin-id" }

    fun etiqueta(): String {
        val marca = android.os.Build.MANUFACTURER ?: ""
        val modelo = android.os.Build.MODEL ?: "Android"
        return (marca + " " + modelo).trim().ifBlank { "Android" }
    }

    /* ── transporte ───────────────────────────────────────────────────── */

    private fun post(cuerpo: JSONObject): Resp = postA(API, cuerpo)

    private fun postMercado(cuerpo: JSONObject, token: String? = null): Resp =
        postA(MERCADO, cuerpo, token)

    /**
     * POST con dos credenciales opcionales:
     *   · `token` → sesión de la CUENTA de la nube (Bearer). La necesita
     *     `local_crear`; el resto de las acciones de tienda usan la clave.
     *   · `x-dispositivo` → la huella del equipo, que ata la sesión a este
     *     teléfono (el servidor la recalcula en cada petición).
     */
    private fun postA(url: String, cuerpo: JSONObject, token: String? = null): Resp {
        val t0 = System.currentTimeMillis()
        var c: HttpURLConnection? = null
        return try {
            c = (URL(url).openConnection() as HttpURLConnection).apply {
                connectTimeout = 15000
                readTimeout = 25000
                requestMethod = "POST"
                doOutput = true
                setRequestProperty("Content-Type", "application/json; charset=utf-8")
                setRequestProperty("Accept", "application/json")
                if (!token.isNullOrBlank()) {
                    setRequestProperty("Authorization", "Bearer " + token)
                }
                setRequestProperty("x-dispositivo", huellaEquipo)
            }
            c.outputStream.use { it.write(cuerpo.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            val stream = if (code in 200..299) c.inputStream else (c.errorStream ?: c.inputStream)
            val raw = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            val j = try { JSONObject(raw) } catch (_: Throwable) { null }
            val ms = System.currentTimeMillis() - t0
            if (code in 200..299 && j?.optBoolean("ok") == true) {
                Resp(true, ms, "", j)
            } else {
                val motivo = j?.optString("codigo").orEmpty().ifBlank { "HTTP $code" }
                Resp(false, ms, mensaje(motivo, j?.optString("error").orEmpty()), j)
            }
        } catch (e: Throwable) {
            Resp(false, System.currentTimeMillis() - t0, "Sin conexión: ${e.message ?: "red"}", null)
        } finally {
            try { c?.disconnect() } catch (_: Throwable) { }
        }
    }

    private fun mensaje(codigo: String, error: String): String = when {
        codigo == "clave_mala" -> "La clave no abre esta tienda. Revísala o genera una nueva."
        codigo == "local_inexistente" -> "Esa tienda no existe en la nube."
        codigo == "SIN_CREDENCIALES" -> "Falta la tienda o la clave."
        codigo == "SIN_BASE" -> "La nube no tiene la base configurada."
        codigo.startsWith("HTTP 5") -> "La nube falló (${codigo}). Inténtalo más tarde."
        error.isNotBlank() -> error.take(200)
        else -> "No se pudo completar ($codigo)."
    }

    /** Datos del dispositivo que acompañan cada llamada. */
    private fun equipo(ctx: Context, cfg: Cfg, productos: Int, extra: JSONObject.() -> Unit = {}): JSONObject =
        JSONObject()
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("huella", huella(ctx))
            .put("etiqueta", etiqueta())
            .put("plataforma", "android")
            .put("version", "lite-1.1")
            .put("productos", productos)
            .apply(extra)

    /* ── acciones ─────────────────────────────────────────────────────── */

    fun verificar(ctx: Context, cfg: Cfg): Resp =
        post(equipo(ctx, cfg, 0) { put("accion", "verificar") })

    fun estado(ctx: Context, cfg: Cfg): Resp =
        post(equipo(ctx, cfg, 0) { put("accion", "estado") })

    /** Sube el catálogo local en lotes. Devuelve cuántos subieron. */
    fun subir(db: Db, ctx: Context, cfg: Cfg): Resp {
        val (_, filas) = db.raw("SELECT sku, name, price, unit, description FROM products ORDER BY sku")
        if (filas.isEmpty()) {
            return Resp(false, 0, "No hay productos en este equipo. Agrega uno o baja el catálogo de la tienda.")
        }
        var subidos = 0
        var ms = 0L
        val errores = ArrayList<String>()
        filas.chunked(LOTE).forEach { lote ->
            val arr = JSONArray()
            lote.forEach { f ->
                val sku = f.getOrNull(0)?.trim().orEmpty()
                val nombre = f.getOrNull(1)?.trim().orEmpty()
                if (sku.isBlank() || nombre.isBlank()) return@forEach
                arr.put(JSONObject()
                    .put("codigo", sku)
                    .put("nombre", nombre)
                    .put("precio", f.getOrNull(2)?.toDoubleOrNull() ?: 0.0)
                    .put("unidad", f.getOrNull(3)?.trim().orEmpty().ifBlank { "unidad" })
                    .put("notas", f.getOrNull(4)?.trim().orEmpty())
                    .put("origen", "apk"))
            }
            if (arr.length() == 0) return@forEach
            val r = post(equipo(ctx, cfg, arr.length()) {
                put("accion", "subir")
                put("productos", arr)
            })
            ms += r.ms
            if (r.ok) subidos += r.json?.optInt("subidos", 0) ?: 0
            else errores.add(r.texto)
        }
        if (subidos == 0 && errores.isNotEmpty()) {
            reportar(db, ctx, cfg, errores.first())
            return Resp(false, ms, errores.first())
        }
        return Resp(true, ms, "Subidos $subidos de ${filas.size} productos del equipo.")
    }

    /** Baja el catálogo de la nube y lo guarda en la base local (upsert). */
    fun bajar(db: Db, ctx: Context, cfg: Cfg, limite: Int = 500): Resp {
        val r = post(equipo(ctx, cfg, 0) {
            put("accion", "bajar")
            put("limite", limite)
        })
        if (!r.ok) {
            reportar(db, ctx, cfg, r.texto)
            return r
        }
        val lista = r.json?.optJSONArray("productos") ?: JSONArray()
        var guardados = 0
        for (i in 0 until lista.length()) {
            val p = lista.optJSONObject(i) ?: continue
            val sku = p.optString("codigo").trim()
            val nombre = p.optString("nombre").trim()
            if (sku.isBlank() || nombre.isBlank()) continue
            db.productUpsert(
                sku,
                nombre,
                p.optDouble("precio", 0.0),
                p.optString("unidad").ifBlank { "unidad" },
                p.optString("notas"),
            )
            guardados++
        }
        return Resp(true, r.ms, "Bajados y guardados $guardados productos.", r.json)
    }

    /** Reporta un fallo para que el panel del dueño lo vea. No bloquea. */
    fun reportar(db: Db, ctx: Context, cfg: Cfg, texto: String) {
        try {
            post(equipo(ctx, cfg, 0) {
                put("accion", "error")
                put("error", texto.take(300))
            })
            db.log("warn", "tienda", "fallo reportado: ${texto.take(200)}")
        } catch (_: Throwable) { }
    }

    /* ── catálogo publicado, CRM y estado del panel ─────────────────────── */

    /**
     * Crea las tablas que falten en la nube y en el equipo. `asegurar` es
     * público en ambos endpoints (sólo DDL con columnas fijas, sin datos).
     * Se llama al conectar y antes de la primera sincronización.
     */
    fun asegurar(db: Db, ctx: Context, cfg: Cfg): Resp {
        val inv = post(JSONObject().put("accion", "asegurar"))
        val mer = postMercado(JSONObject().put("accion", "asegurar"))
        val ok = inv.ok && mer.ok
        if (!ok) db.falloGuardar("asegurar: " + (inv.texto.ifBlank { mer.texto }))
        return Resp(ok, inv.ms + mer.ms,
            if (ok) "Tablas listas en la nube." else "No se pudieron crear las tablas: " + inv.texto.ifBlank { mer.texto },
            mer.json)
    }

    /** Catálogo publicado de la tienda (lectura pública: no expone al dueño). */
    fun catalogo(cfg: Cfg): Resp {
        val r = postMercado(JSONObject().put("accion", "local_ver").put("local_id", cfg.local))
        if (!r.ok) return r
        val tienda = r.json?.optJSONObject("tienda")
        val lista = tienda?.optJSONArray("catalogo") ?: JSONArray()
        return Resp(true, r.ms, "${lista.length()} productos publicados.", r.json)
    }

    /**
     * Guarda un producto en el catálogo de la nube. Usa `productos_subir`, que
     * acepta la clave de la tienda; el servidor respeta el tope del plan y
     * valida el precio. Devuelve la respuesta tal cual.
     */
    fun guardarProducto(cfg: Cfg, producto: JSONObject): Resp {
        val arr = JSONArray().put(producto)
        val r = postMercado(JSONObject()
            .put("accion", "productos_subir")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("productos", arr))
        if (!r.ok) return r
        return Resp(true, r.ms, "Producto guardado en la nube.", r.json)
    }

    /** Clientes del CRM (agregados por la nube; teléfono ya enmascarado). */
    fun clientes(cfg: Cfg, q: String = ""): Resp =
        postMercado(JSONObject()
            .put("accion", "clientes_listar")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("q", q))

    /** Estado del panel del dueño: dispositivos, fallos y publicación. */
    fun estadoAdmin(cfg: Cfg): Resp =
        postMercado(JSONObject()
            .put("accion", "conexion_estado")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave))

    /* ── cuenta de la nube (25) ───────────────────────────────────────────
       La tienda se publica con la CUENTA, no con un token embebido: el
       servidor exige `dueno_id`. La cuenta es la misma del dispositivo (mismo
       correo y contraseña); su token de sesión se guarda cifrado con el
       Keystore y viaja como Bearer. Nunca se escribe en claro. */

    fun tokenNube(db: Db): String? {
        val c = db.kvGet("nube.c")
        val i = db.kvGet("nube.i")
        if (c.isBlank() || i.isBlank()) return null
        return Sec.decrypt(c, i)
    }

    private fun guardarNube(db: Db, token: String, email: String) {
        val (c, i) = Sec.encrypt(token)
        db.kvPut("nube.c", c)
        db.kvPut("nube.i", i)
        db.kvPut("nube.email", email)
        db.kvPut("nube.desde", System.currentTimeMillis().toString())
    }

    fun cuentaNube(db: Db): String = db.kvGet("nube.email")

    fun olvidarNube(db: Db) {
        listOf("nube.c", "nube.i", "nube.email", "nube.desde").forEach { db.kvDel(it) }
    }

    private fun guardarSesion(db: Db, email: String, r: Resp): Resp {
        val t = r.json?.optString("token").orEmpty()
        if (t.isBlank()) return Resp(false, r.ms, "La nube no devolvió la sesión.")
        guardarNube(db, t, email)
        return r
    }

    fun nubeEntrar(ctx: Context, db: Db, email: String, pass: String): Resp {
        val r = postA(AUTH, JSONObject()
            .put("accion", "entrar").put("email", email).put("pass", pass)
            .put("dispositivo", huella(ctx)).put("dispositivo_etiqueta", etiqueta()))
        return if (r.ok) guardarSesion(db, email, r) else r
    }

    fun nubeRegistrar(ctx: Context, db: Db, email: String, pass: String, nombre: String): Resp {
        val r = postA(AUTH, JSONObject()
            .put("accion", "registrar").put("email", email).put("pass", pass)
            .put("nombre", nombre).put("acepta_terminos", true)
            .put("dispositivo", huella(ctx)).put("dispositivo_etiqueta", etiqueta()))
        return if (r.ok) guardarSesion(db, email, r) else r
    }

    /**
     * Deja la cuenta del dispositivo también en la nube, sin pedir nada más.
     * Primero entra; si la cuenta no existe allá, la registra aceptando los
     * términos vigentes (la pantalla lo avisa al crear la cuenta).
     */
    fun asegurarCuentaNube(ctx: Context, db: Db, email: String, pass: String, nombre: String): Resp {
        val ya = tokenNube(db)
        if (ya != null) return Resp(true, 0, "sesión vigente", JSONObject().put("token", ya))
        val e = nubeEntrar(ctx, db, email, pass)
        if (e.ok) return e
        val cod = e.json?.optString("codigo").orEmpty()
        if (cod != "CREDENCIALES" && cod != "SIN_CUENTA" && cod != "HTTP 401") return e
        val r = nubeRegistrar(ctx, db, email, pass, nombre)
        if (r.ok) return r
        if (r.json?.optString("codigo") == "YA_EXISTE") {
            val e2 = nubeEntrar(ctx, db, email, pass)
            if (e2.ok) return e2
            return Resp(false, e2.ms,
                "Tu correo ya tiene una cuenta en la nube con otra contraseña.", e2.json)
        }
        return r
    }

    /* ── 25 · crear tienda, enlace y chat cifrado ───────────────────────── */

    /**
     * Crea la tienda en la nube desde la app maestra. El servidor exige
     * coordenadas reales de Chile: la ubicación sale del GPS del teléfono.
     * Devuelve `id` y `clave` (la clave se muestra UNA vez).
     */
    fun crearTienda(
        ctx: Context, db: Db, nombre: String, rubro: String, direccion: String,
        comuna: String, telefono: String, lat: Double, lon: Double,
    ): Resp {
        val token = tokenNube(db)
        if (token == null) {
            return Resp(false, 0,
                "Falta tu cuenta de la nube: escríbela abajo y toca «Activar cuenta en la nube».")
        }
        val local = JSONObject()
            .put("nombre", nombre)
            .put("rubro", rubro.ifBlank { "Local" })
            .put("direccion", direccion)
            .put("comuna", comuna)
            .put("telefono", telefono)
            .put("lat", lat)
            .put("lon", lon)
            .put("abierto", true)
        val r = postMercado(JSONObject().put("accion", "local_crear").put("local", local), token)
        if (!r.ok) return r
        val id = r.json?.optString("id").orEmpty()
        val clave = r.json?.optString("clave").orEmpty()
        if (id.isBlank() || clave.isBlank()) {
            return Resp(false, r.ms, "La nube no devolvió la tienda creada.")
        }
        // El nombre queda en el equipo: los avisos lo usan como firma y no
        // dependen de la nube para saber cómo se llama el local.
        db.kvPut("shop.nombre", nombre.trim())
        return Resp(true, r.ms, "Tienda «$nombre» creada. Ya aparece en el mapa.", r.json)
    }

    /** Genera el código que empareja esta app con MercaFabrick y la nube. */
    fun enlaceCrear(cfg: Cfg): Resp {
        val r = postMercado(JSONObject()
            .put("accion", "enlace_crear")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave))
        if (!r.ok) return r
        val e = r.json?.optJSONObject("enlace")
        val codigo = e?.optString("codigo").orEmpty()
        if (codigo.isBlank()) return Resp(false, r.ms, "La nube no devolvió el enlace.")
        return Resp(true, r.ms, codigo, r.json)
    }

    /** Dispositivos y enlaces vivos de la tienda. */
    fun enlaces(cfg: Cfg): Resp =
        postMercado(JSONObject()
            .put("accion", "enlace_estado")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave))

    /** Pedidos del local (para el resumen de la app maestra). */
    fun pedidos(cfg: Cfg, limite: Int = 30): Resp =
        postMercado(JSONObject()
            .put("accion", "pedidos_listar")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("limite", limite))

    /**
     * Mueve un pedido de estado (`listo`, `entregado`, `cancelado`).
     *
     * El código de entrega sólo se manda al entregar: si el pedido lo exige y
     * no viene, la nube responde 409 `CLAVE_ENTREGA` y aquí se traduce a algo
     * que el dueño pueda resolver sin mirar códigos HTTP.
     */
    fun estadoPedido(cfg: Cfg, pedidoId: String, estado: String, claveEntrega: String = ""): Resp {
        val cuerpo = JSONObject()
            .put("accion", "pedido_estado")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("pedido_id", pedidoId)
            .put("estado", estado)
        val limpia = claveEntrega.filter { it.isDigit() }.take(8)
        if (limpia.isNotBlank()) cuerpo.put("clave_entrega", limpia)
        return postMercado(cuerpo)
    }

    /** Nombre del local guardado en este equipo (firma de los avisos). */
    fun nombreTienda(db: Db): String = db.kvGet("shop.nombre")

    /** Mensajes de un hilo emparejado (el dueño responde con su clave). */
    fun mensajes(cfg: Cfg, enlaceId: String, limite: Int = 80): Resp =
        postMercado(JSONObject()
            .put("accion", "mensajes_listar")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("enlace_id", enlaceId)
            .put("limite", limite))

    /** Manda un mensaje ya cifrado: la nube nunca ve el texto. */
    fun enviarCifrado(cfg: Cfg, enlaceId: String, cuerpo: String, iv: String): Resp =
        postMercado(JSONObject()
            .put("accion", "mensaje_enviar")
            .put("local_id", cfg.local)
            .put("clave", cfg.clave)
            .put("enlace_id", enlaceId)
            .put("cifrado", "aes-gcm")
            .put("iv", iv)
            .put("texto", cuerpo))

    /* ── el secreto del chat, cifrado con el Keystore ──────────────────── */

    fun guardarSecreto(db: Db, enlaceId: String, secreto: String, localId: String) {
        val (cipher, iv) = Sec.encrypt(secreto)
        db.kvPut("enlace.c.$enlaceId", cipher)
        db.kvPut("enlace.i.$enlaceId", iv)
        db.kvPut("enlace.l.$enlaceId", localId)
    }

    fun secreto(db: Db, enlaceId: String): String? {
        val c = db.kvGet("enlace.c.$enlaceId")
        val i = db.kvGet("enlace.i.$enlaceId")
        if (c.isBlank() || i.isBlank()) return null
        return Sec.decrypt(c, i)
    }

    /** Abre el chat de un enlace: devuelve las líneas ya descifradas. */
    fun leerChat(db: Db, cfg: Cfg, enlaceId: String): Pair<Resp, List<String>> {
        val r = mensajes(cfg, enlaceId)
        if (!r.ok) return r to emptyList()
        val secreto = secreto(db, enlaceId)
        val clave = if (secreto != null) Sec.claveChat(secreto, cfg.local) else null
        val lista = r.json?.optJSONArray("mensajes") ?: JSONArray()
        val lineas = ArrayList<String>()
        for (i in 0 until lista.length()) {
            val m = lista.optJSONObject(i) ?: continue
            val autor = if (m.optString("autor") == "local") "Tú" else
                m.optString("nombre").ifBlank { "Cliente" }
            var texto = m.optString("texto")
            if (m.optString("cifrado") == "aes-gcm" && clave != null) {
                texto = Sec.descifrarChat(clave, texto, m.optString("iv")) ?: "(no se pudo descifrar)"
            }
            lineas.add("$autor: $texto")
        }
        return r to lineas
    }

    /** Resumen legible del estado del puente. */
    fun resumen(r: Resp): String {
        val j = r.json ?: return r.texto
        val c = j.optJSONObject("conexion") ?: return r.texto
        val productos = c.optInt("productos", 0)
        val tienda = c.optString("tienda").ifBlank { c.optString("local_id") }
        val disps = j.optJSONArray("dispositivos")?.length() ?: 0
        val errores = j.optJSONArray("errores")?.length() ?: 0
        return buildString {
            append("$tienda · $productos productos en la nube")
            if (disps > 0) append(" · $disps dispositivo${if (disps == 1) "" else "s"}")
            if (errores > 0) append(" · $errores fallo${if (errores == 1) "" else "s"}")
        }
    }
}
