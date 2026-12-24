package cl.fabrick.store

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * FabrickStore · tienda de sneakers.
 *
 * Una actividad con una WebView a pantalla completa. La interfaz vive en
 * `assets/store/www/index.html` y se sirve desde `https://store.local` con
 * `ActivosStore` (sin levantar puertos). El estado (carrito, favoritos) vive
 * en la interfaz con localStorage; el botón atrás del sistema delega en
 * `window.FS.back()` y solo cierra la app si la interfaz no tiene a dónde volver.
 */
class StoreActivity : Activity() {

    private var web: WebView? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val wv = WebView(this)
        web = wv
        with(wv.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_NO_CACHE
            allowFileAccess = false
            allowContentAccess = false
            builtInZoomControls = false
            displayZoomControls = false
        }
        wv.setBackgroundColor(0xFFF7F3EC.toInt())
        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val url = request?.url?.toString() ?: return null
                return ActivosStore.responder(this@StoreActivity, url)
            }
        }
        setContentView(wv)
        wv.loadUrl(ActivosStore.BASE)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val wv = web
        if (wv != null) {
            var consumido = false
            try {
                wv.evaluateJavascript(
                    "(window.FS && FS.back) ? String(FS.back()) : ''"
                ) { r ->
                    if (r != null && r.contains("true")) {
                        consumido = true
                    }
                }
            } catch (t: Throwable) {
                // Sin puente todavía: cae al comportamiento por defecto.
            }
            if (consumido) return
            if (wv.canGoBack()) {
                wv.goBack()
                return
            }
        }
        super.onBackPressed()
    }

    override fun onDestroy() {
        web?.destroy()
        web = null
        super.onDestroy()
    }
}
