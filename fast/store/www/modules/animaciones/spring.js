/* FabrickStore · física de movimiento (principios Apple Design)
   --------------------------------------------------------------------------
   Springs reales en lugar de curvas fijas: la animación parte del valor
   actual (interrumpible), admite velocidad inicial y proyecta momentum.
   · animar({ desde, hasta, velocidad, rigidez, amortiguacion, alCambiar })
   · proyectar(v) → posición final tras soltar con inercia
   · elastico(sobra, dimension) → resistencia progresiva en bordes
   Respeta prefers-reduced-motion (salta directo al destino). */
window.FSSpring = (function () {
  "use strict";
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function animar(o) {
    var desde = Number(o.desde) || 0;
    var hasta = Number(o.hasta) || 0;
    var v = Number(o.velocidad) || 0;
    var k = Number(o.rigidez) || 170;
    var c = Number(o.amortiguacion) || 26;
    var m = Number(o.masa) || 1;
    if (reduce) {
      if (o.alCambiar) o.alCambiar(hasta);
      if (o.alTerminar) o.alTerminar(hasta);
      return { cancel: function () {} };
    }
    var x = desde, raf = 0, prev = performance.now(), cancelado = false;
    function paso(now) {
      if (cancelado) return;
      var dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      var a = (-k * (x - hasta) - c * v) / m;
      v += a * dt;
      x += v * dt;
      if (Math.abs(x - hasta) < 0.0005 && Math.abs(v) < 0.005) {
        if (o.alCambiar) o.alCambiar(hasta);
        if (o.alTerminar) o.alTerminar(hasta);
        return;
      }
      if (o.alCambiar) o.alCambiar(x);
      raf = requestAnimationFrame(paso);
    }
    raf = requestAnimationFrame(paso);
    return { cancel: function () { cancelado = true; cancelAnimationFrame(raf); } };
  }

  function proyectar(v, d) {
    d = d || 0.998;
    return (v / 1000) * d / (1 - d);
  }
  function elastico(sobra, dimension, constante) {
    constante = constante || 0.55;
    return (sobra * dimension * constante) / (dimension + constante * Math.abs(sobra));
  }

  return { animar: animar, proyectar: proyectar, elastico: elastico, reduce: reduce };
})();
