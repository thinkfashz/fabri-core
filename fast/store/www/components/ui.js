/* ==========================================================================
   FabrickStore · COMPONENTES BASE (biblioteca, estilo Rust/UI)
   --------------------------------------------------------------------------
   Registro global `FSU` con TODO lo reutilizable de la biblioteca:
   iconos, toast, dinero y esc. Cada módulo importa desde aquí; ningún
   módulo define iconos propios. Componente nuevo = entrada nueva aquí.
   ========================================================================== */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ── Iconos de trazo (estilo Lucide / Rust UI Icons, 24×24) ───────────── */
  var ICO = {
    casa: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
    bolsa: '<path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    corazon: '<path d="M12 20.5S3.5 15.5 3.5 9.3A4.6 4.6 0 0 1 8.1 4.7c1.6 0 3.1.9 3.9 2.2a4.6 4.6 0 0 1 3.9-2.2 4.6 4.6 0 0 1 4.6 4.6c0 6.2-8.5 11.2-8.5 11.2Z"/>',
    carro: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h2.2l2.2 12.2a1.6 1.6 0 0 0 1.6 1.3h8.9a1.6 1.6 0 0 0 1.6-1.3L21 7H5"/>',
    usuario: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.2-3.2 3.9-5 7-5s5.8 1.8 7 5"/>',
    campana: '<path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z"/><path d="M10 19a2.2 2.2 0 0 0 4 0"/>',
    buscar: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-3.8-3.8"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>',
    atras: '<path d="m14.5 5-6.5 7 6.5 7"/>',
    flecha: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
    compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4M8.2 13.2l7.6 4"/>',
    basura: '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
    escudo: '<path d="M12 3 5 5.8v5.4c0 4.4 2.9 7.5 7 9.3 4.1-1.8 7-4.9 7-9.3V5.8Z"/><path d="m9 11.5 2.2 2.2L15.5 9"/>',
    camion: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18.5" r="1.7"/><circle cx="17" cy="18.5" r="1.7"/>',
    tarjeta: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
    audifonos: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.8"/><rect x="17" y="13" width="4" height="7" rx="1.8"/><path d="M19 20a3 3 0 0 1-3 2h-3"/>',
    telefono: '<path d="M5 4h4l1.5 4.5L8 10a12 12 0 0 0 6 6l1.5-2.5L20 15v4a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 3 6.2 2 2 0 0 1 5 4Z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17" cy="7" r="0.6" fill="currentColor"/>',
    correo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    pin: '<path d="M12 21s-6.5-5.3-6.5-10.3A6.5 6.5 0 0 1 12 4.2a6.5 6.5 0 0 1 6.5 6.5C18.5 15.7 12 21 12 21Z"/><circle cx="12" cy="10.7" r="2.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    rejilla: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    candado: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    ojo: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    'ojo-off': '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.8M6.2 7.6A17 17 0 0 0 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.8-.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    regalo: '<rect x="3.5" y="8" width="17" height="4" rx="1.2"/><path d="M5 12v7.5h14V12M12 8v11.5"/><path d="M12 8C10.5 4.5 6 5 7 8M12 8c1.5-3.5 6-3 5 0"/>'
  };

  function ico(nombre, tam) {
    var d = ICO[nombre];
    if (!d) return "";
    var t = tam || 22;
    return '<svg class="fs-ico" viewBox="0 0 24 24" width="' + t + '" height="' + t +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  }
  function pintarIconos(raiz) {
    (raiz || document).querySelectorAll("[data-ico]").forEach(function (el) {
      if (el.dataset.pintado) return;
      el.innerHTML = ico(el.dataset.ico, Number(el.dataset.icoTam || 22));
      el.dataset.pintado = "1";
    });
  }

  /* ── Toast (Rust/UI Toast) ─────────────────────────────────────────────── */
  var toastTimer = null;
  function toast(texto) {
    var t = $("#fsToast");
    if (!t) return;
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("visible"); }, 2400);
  }

  /* ── Formato de dinero ─────────────────────────────────────────────────── */
  function eur(n) { return "€" + Number(n || 0).toFixed(2); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&#38;", "<": "&#60;", ">": "&#62;", '"': "&#34;", "'": "&#39;" }[c];
    });
  }

  /* ── Registro global de la biblioteca ──────────────────────────────────── */
  window.FSU = { ico: ico, pintarIconos: pintarIconos, toast: toast, eur: eur, esc: esc, ICO: ICO };

  /* Pinta los [data-ico] estáticos del documento al cargar. */
  pintarIconos(document);
})();
