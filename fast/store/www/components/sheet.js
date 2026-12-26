/* FabrickStore · componente Sheet (hoja inferior) — patrón Rust/UI Sheet.
   Uso: FSSheet.abrir({ titulo, subtitulo, cuerpo, acciones }) o
        FSSheet.abrir({ contenidoHtml }) · FSSheet.cerrar().
   Incluye arrastre con el pulgar (Apple): se baja la hoja y se suelta para
   cerrarla; con velocidad suficiente se cierra aunque no llegue al umbral. */
(function () {
  "use strict";
  window.FSComponentes = window.FSComponentes || {};
  var C = window.FSComponentes;
  var ico = function () { return window.FSU.ico.apply(null, arguments); };
  var esc = function (s) { return window.FSU.esc(s); };

  function sheet(o) {
    o = o || {};
    var id = o.id || "fsSheet";
    return '<div class="fs-sheet" id="' + esc(id) + '" data-state="closed" role="dialog" aria-modal="true" aria-labelledby="' + esc(id) + '-tit">' +
      '<div class="fs-sheet__backdrop" data-sheet-close></div>' +
      '<div class="fs-sheet__panel">' +
        '<div class="fs-sheet__grab" aria-hidden="true"><i></i></div>' +
        '<header class="fs-sheet__cab">' +
          '<div class="fs-sheet__tt"><h3 id="' + esc(id) + '-tit">' + esc(o.titulo || "") + "</h3>" +
            (o.subtitulo ? "<p>" + esc(o.subtitulo) + "</p>" : "") + "</div>" +
          '<button type="button" class="fs-icon-btn" data-sheet-close aria-label="Cerrar">' + ico("x", 20) + "</button>" +
        "</header>" +
        '<div class="fs-sheet__cuerpo">' + (o.cuerpo || "") + "</div>" +
        (o.acciones ? '<footer class="fs-sheet__pie">' + o.acciones + "</footer>" : "") +
      "</div>" +
    "</div>";
  }
  C.sheet = sheet;

  var temporizador = 0;
  function contenedor() {
    var m = document.getElementById("fsSheetMount");
    if (!m) { m = document.createElement("div"); m.id = "fsSheetMount"; document.body.appendChild(m); }
    return m;
  }
  function cerrar() {
    var m = document.getElementById("fsSheetMount");
    if (!m) return;
    var el = m.querySelector(".fs-sheet");
    if (!el) return;
    el.setAttribute("data-state", "closed");
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { if (m) m.innerHTML = ""; }, 340);
  }

  /* Arrastre de la hoja: solo desde el asa superior (1:1 con el dedo). */
  function enlazarArrastre(el) {
    var panel = el.querySelector(".fs-sheet__panel");
    var asa = el.querySelector(".fs-sheet__grab");
    if (!panel || !asa) return;
    var id = null, y0 = 0, ultimoY = 0, ultimoT = 0, vy = 0, dy = 0;
    asa.addEventListener("pointerdown", function (e) {
      id = e.pointerId; y0 = e.clientY; ultimoY = y0; ultimoT = performance.now(); vy = 0; dy = 0;
      panel.style.transition = "none";
      try { asa.setPointerCapture(e.pointerId); } catch (_) {}
    });
    asa.addEventListener("pointermove", function (e) {
      if (id !== e.pointerId) return;
      dy = e.clientY - y0;
      if (dy < 0) dy = dy * 0.28; /* resistencia elástica hacia arriba */
      var ahora = performance.now(), dt = (ahora - ultimoT) / 1000;
      if (dt > 0) vy = (e.clientY - ultimoY) / dt;
      ultimoY = e.clientY; ultimoT = ahora;
      panel.style.transform = "translateY(" + Math.max(0, dy) + "px)";
    });
    function soltar(e) {
      if (id !== e.pointerId) return;
      id = null;
      panel.style.transition = "";
      panel.style.transform = "";
      if (dy > 90 || vy > 650) cerrar();
    }
    asa.addEventListener("pointerup", soltar);
    asa.addEventListener("pointercancel", soltar);
  }

  function abrir(o) {
    o = o || {};
    var m = contenedor();
    clearTimeout(temporizador);
    m.innerHTML = sheet(o);
    var el = m.querySelector(".fs-sheet");
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("[data-sheet-close]")) cerrar();
    });
    enlazarArrastre(el);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.setAttribute("data-state", "open"); });
    });
    return el;
  }

  window.FSSheet = { abrir: abrir, cerrar: cerrar };
})();
