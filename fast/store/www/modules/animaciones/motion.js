/* FabrickStore · módulo Animaciones (Apple Design)
   --------------------------------------------------------------------------
   1. Respuesta inmediata en pointer-down (.fs-press) para botones y controles.
   2. Inclinación 3D con springs en las cards de producto: el puntero inclina
      la card 1:1 alrededor del punto tocado y al soltar vuelve con física
      (interrumpible: un nuevo toque cancela la animación en curso).
   3. Galería del producto: arrastre horizontal 1:1 para cambiar de color,
      con resistencia elástica en los extremos y proyección de momentum al
      soltar (decide el siguiente/anterior colorway).
   Las transiciones de pantalla viven en core/router.js; los keyframes
   compartidos, en motion.css. */
(function () {
  "use strict";
  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var SP = window.FSSpring;

  /* ── 1 · Press feedback ──────────────────────────────────────────────── */
  document.addEventListener("pointerdown", function (e) {
    var b = e.target.closest ? e.target.closest(".fs-btn,.fs-icon-btn,.fs-card-prod,.fs-size,.fs-det-dot,.fs-det-thumb,.fs-chip,.fs-bottomnav button") : null;
    if (b) b.classList.add("fs-press");
  });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    document.addEventListener(ev, function () {
      $$(".fs-press").forEach(function (el) { el.classList.remove("fs-press"); });
    });
  });

  /* ── 2 · Card de producto: inclinación 3D con springs ─────────────────── */
  var cardActiva = null;

  function soltarCard() {
    if (!cardActiva) return;
    var c = cardActiva;
    cardActiva = null;
    // Vuelta con física: amortiguación crítica y ligera inercia.
    SP.animar({
      desde: c.rx, hasta: 0, velocidad: c.vrx, rigidez: 200, amortiguacion: 26,
      alCambiar: function (v) { c.rx = v; aplicarCard(c); }
    });
    SP.animar({
      desde: c.ry, hasta: 0, velocidad: c.vry, rigidez: 200, amortiguacion: 26,
      alCambiar: function (v) { c.ry = v; aplicarCard(c); }
    });
    SP.animar({
      desde: c.escala, hasta: 1, velocidad: 0, rigidez: 220, amortiguacion: 24,
      alCambiar: function (v) { c.escala = v; aplicarCard(c); }
    });
  }
  function aplicarCard(c) {
    c.el.style.transform = "perspective(900px) rotateX(" + c.rx.toFixed(2) + "deg) rotateY(" +
      c.ry.toFixed(2) + "deg) scale(" + c.escala.toFixed(3) + ")";
  }

  document.addEventListener("pointerdown", function (e) {
    if (SP.reduce) return;
    var card = e.target.closest ? e.target.closest(".fs-card-prod") : null;
    if (!card) return;
    if (e.target.closest(".fs-icon-btn")) return; /* el corazón no inclina la card */
    if (cardActiva && cardActiva.el !== card) soltarCard();
    card.classList.add("sin-anim"); /* detiene la entrada para poder transformar */
    var r = card.getBoundingClientRect();
    var px = r.width ? (e.clientX - r.left) / r.width - 0.5 : 0;
    var py = r.height ? (e.clientY - r.top) / r.height - 0.5 : 0;
    var prev = { x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0 };
    var c = {
      el: card, rx: 0, ry: 0, escala: 1, vrx: 0, vry: 0,
      animaciones: []
    };
    cardActiva = c;
    // Aplica el primer punto con resorte (efecto inmediato).
    c.animaciones.push(SP.animar({
      desde: 0, hasta: -py * 8, rigidez: 320, amortiguacion: 30,
      alCambiar: function (v) { c.rx = v; aplicarCard(c); }
    }));
    c.animaciones.push(SP.animar({
      desde: 0, hasta: px * 10, rigidez: 320, amortiguacion: 30,
      alCambiar: function (v) { c.ry = v; aplicarCard(c); }
    }));
    c.animaciones.push(SP.animar({
      desde: 1, hasta: 0.972, rigidez: 320, amortiguacion: 30,
      alCambiar: function (v) { c.escala = v; aplicarCard(c); }
    }));

    function mover(ev) {
      if (cardActiva !== c) return;
      var now = performance.now(), dt = (now - prev.t) / 1000;
      if (dt > 0) {
        c.vrx = (ev.clientY - prev.y) / dt / 30; /* deg/s aprox hacia rotateX */
        c.vry = (ev.clientX - prev.x) / dt / 30;
      }
      prev = { x: ev.clientX, y: ev.clientY, t: now, vx: c.vrx, vy: c.vry };
      var nx = (ev.clientX - r.left) / r.width - 0.5;
      var ny = (ev.clientY - r.top) / r.height - 0.5;
      c.animaciones.forEach(function (a) { a.cancel(); });
      c.rx += (-ny * 8 - c.rx) * 0.5;
      c.ry += (nx * 10 - c.ry) * 0.5;
      aplicarCard(c);
    }
    function fin() {
      document.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerup", fin);
      document.removeEventListener("pointercancel", fin);
      // Sale con un pequeño empuje según la velocidad del dedo.
      c.vrx = Math.max(-0.6, Math.min(0.6, c.vrx));
      c.vry = Math.max(-0.6, Math.min(0.6, c.vry));
      c.animaciones.forEach(function (a) { a.cancel(); });
      soltarCard();
    }
    document.addEventListener("pointermove", mover);
    document.addEventListener("pointerup", fin);
    document.addEventListener("pointercancel", fin);
  }, { passive: true });

  /* ── 3 · Galería del producto: swipe de color con momentum ─────────────── */
  (function enlazarGaleria() {
    var foto;
    var estado = null;
    function iniciar(e) {
      foto = document.getElementById("detFoto");
      if (!foto || e.target.closest(".fs-icon-btn")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (estado) return;
      estado = {
        id: e.pointerId, x0: e.clientX, x: e.clientX, t: performance.now(), vx: 0,
        arrastrando: true, svg: foto.querySelector("svg"), anim: null
      };
      try { foto.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function mover(e) {
      if (!estado || e.pointerId !== estado.id) return;
      var dx = e.clientX - estado.x0;
      var limite = foto.getBoundingClientRect().width * 0.45;
      if (Math.abs(dx) > limite) {
        // Resistencia elástica más allá del límite (Apple: rubber-banding).
        dx = Math.sign(dx) * (limite + SP.elastico(Math.abs(dx) - limite, limite, 0.4));
      }
      var now = performance.now(), dt = (now - estado.t) / 1000;
      if (dt > 0) estado.vx = (e.clientX - estado.x) / dt;
      estado.x = e.clientX; estado.t = now;
      if (estado.anim) { estado.anim.cancel(); estado.anim = null; }
      if (estado.svg) estado.svg.style.transform = "translateX(" + dx.toFixed(1) + "px) rotate(" +
        (dx * 0.012).toFixed(2) + "deg) scale(" + (1 - Math.min(0.05, Math.abs(dx) / 1600)).toFixed(3) + ")";
    }
    function terminar(e) {
      if (!estado || e.pointerId !== estado.id) return;
      var st = estado; estado = null;
      var dx = st.x - st.x0;
      // Momentum: si el dedo venía rápido, decide el cambio de color igual.
      var proyeccion = dx + (st.vx || 0) * 0.12;
      var dir = 0;
      if (proyeccion <= -48) dir = 1;
      else if (proyeccion >= 48) dir = -1;

      if (dir && window.FSProducto && window.FSProducto.moverColor) {
        window.FSProducto.moverColor(dir); /* re-pinta el detalle */
        return;
      }
      // Sin cambio: el SVG vuelve a su sitio con un resorte.
      if (st.svg) {
        SP.animar({
          desde: dx, hasta: 0, velocidad: st.vx || 0, rigidez: 220, amortiguacion: 24,
          alCambiar: function (v) {
            if (st.svg && st.svg.parentNode) {
              st.svg.style.transform = "translateX(" + v.toFixed(1) + "px)";
            }
          },
          alTerminar: function () { if (st.svg) st.svg.style.transform = ""; }
        });
      }
    }
    ["pointerdown"].forEach(function () { document.addEventListener("pointerdown", iniciar); });
    document.addEventListener("pointermove", mover);
    document.addEventListener("pointerup", terminar);
    document.addEventListener("pointercancel", terminar);
  })();

  window.FSFx = { listo: true };
})();
