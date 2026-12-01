/* MercaFabrick · dibujo en canvas del mapa (mapa-canvas.js)
   --------------------------------------------------------------------------
   Dos capas de Leaflet dibujadas en un <canvas> propio, en vez de con
   elementos DOM por tesela (que en un móvil con 30 locales dejan el mapa
   a tirones):

     · MercaCanvas.pines(map, opciones)  → pines de locales con logo o
       iniciales, anillo vivo si el local está abierto y etiqueta con el
       nombre. Responde al toque.
     · MercaCanvas.ruta(map)             → la ruta con doble trazo y un
       flujo animado que corre en el sentido del recorrido.

   Ambas se redibujan al mover el mapa y con animación sólo cuando algo
   realmente se mueve (y nunca si el usuario pidió menos movimiento).
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  var LIMA = "#C8FF00";
  var QUIETO = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── utilidades ─────────────────────────────────────────────────────── */
  function radio(dpr) { return dpr || (window.devicePixelRatio || 1); }

  function lienzo(cont) {
    var c = document.createElement("canvas");
    c.className = "mf-canvas";
    c.setAttribute("aria-hidden", "true");
    cont.appendChild(c);
    return c;
  }


  /* Texto con mejor legibilidad sobre el mapa oscuro. */
  function texto(ctx, t, x, y, opts) {
    opts = opts || {};
    ctx.font = (opts.peso || "700") + " " + (opts.tam || 12) + "px -apple-system, 'SF Pro Text', system-ui, sans-serif";
    ctx.textAlign = opts.align || "center";
    ctx.textBaseline = opts.base || "middle";
    var w = ctx.measureText(t).width;
    if (opts.pastilla) {
      var padX = 9, r = opts.r || 11;
      var bx = opts.align === "left" ? x - padX : x - w / 2 - padX;
      ctx.beginPath();
      var bw = w + padX * 2, bh = (opts.alto || 20);
      var by = y - bh / 2;
      ctx.moveTo(bx + r, by);
      ctx.arcTo(bx + bw, by, bx + bw, by + bh, r);
      ctx.arcTo(bx + bw, by + bh, bx, by + bh, r);
      ctx.arcTo(bx, by + bh, bx, by, r);
      ctx.arcTo(bx, by, bx + bw, by, r);
      ctx.closePath();
      ctx.fillStyle = opts.fondo || "rgba(8, 9, 11, 0.86)";
      ctx.fill();
      if (opts.borde) { ctx.strokeStyle = opts.borde; ctx.lineWidth = 1; ctx.stroke(); }
    }
    if (opts.sombra) {
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
    }
    ctx.fillStyle = opts.color || "#fff";
    ctx.fillText(t, x, y);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    return w;
  }

  function iniciales(nombre) {
    var p = String(nombre || "?").trim().split(/\s+/);
    return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
  }

  function redondeado(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ── pines de locales ───────────────────────────────────────────────── */
  function pines(mapa, opciones) {
    opciones = opciones || {};
    var cont = mapa.getContainer();
    var c = lienzo(cont);
    var ctx = null, ancho = 0, alto = 0;
    var lista = [];
    var elegido = null;
    var logo = new Map();        // url -> imagen ya cargada
    var logoFallido = new Set();
    var raf = 0, t0 = Date.now();
    var vivo = true;

    function cargarLogo(url) {
      if (!url || logo.has(url) || logoFallido.has(url)) return;
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () { logo.set(url, img); pintar(); };
      img.onerror = function () { logoFallido.add(url); };
      img.src = url;
    }

    function medir() {
      var dpr = radio();
      var r = cont.getBoundingClientRect();
      ancho = Math.max(1, Math.round(r.width));
      alto = Math.max(1, Math.round(r.height));
      c.width = Math.round(ancho * dpr);
      c.height = Math.round(alto * dpr);
      c.style.width = ancho + "px";
      c.style.height = alto + "px";
      ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* Punto del canvas (0,0 = esquina superior izquierda del contenedor). */
    function punto(lat, lon) {
      var p = mapa.latLngToContainerPoint([Number(lat), Number(lon)]);
      return { x: p.x, y: p.y };
    }

    function pintar() {
      if (!ctx) return;
      var seg = (Date.now() - t0) / 1000;
      ctx.clearRect(0, 0, ancho, alto);

      lista.forEach(function (l) {
        if (!l || !conCoord(l)) return;
        var p = punto(l.lat, l.lon);
        if (p.x < -60 || p.y < -60 || p.x > ancho + 60 || p.y > alto + 60) return;
        dibujarPin(ctx, p, l, seg);
      });
    }

    function conCoord(l) {
      return l && l.lat != null && l.lon != null &&
        isFinite(Number(l.lat)) && isFinite(Number(l.lon));
    }

    function dibujarPin(ctx, p, l, seg) {
      var sel = elegido && elegido.id === l.id;
      var abierto = l.abierto !== false;
      var R = sel ? 19 : 16;
      var color = abierto ? LIMA : "#8A8F98";

      /* Sombra en el suelo */
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 3, R * 0.78, R * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.filter = "blur(3px)";
      ctx.fill();
      ctx.restore();

      /* Anillo vivo: sólo los locales abiertos, y sólo si no pidió calma */
      if (abierto && !QUIETO) {
        var fase = (seg % 2) / 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, R + 3 + fase * 13, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(200,255,0," + (0.5 * (1 - fase)).toFixed(3) + ")";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      /* Halo de selección */
      if (sel) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, R + 6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(200,255,0,0.18)";
        ctx.fill();
        ctx.strokeStyle = "rgba(200,255,0,0.9)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      /* Cuerpo del pin */
      var grad = ctx.createLinearGradient(p.x, p.y - R, p.x, p.y + R);
      grad.addColorStop(0, abierto ? "#E4FF66" : "#3A3F47");
      grad.addColorStop(1, abierto ? "#A8D400" : "#24282E");
      ctx.beginPath();
      ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = sel ? "#fff" : "rgba(255,255,255,0.55)";
      ctx.lineWidth = sel ? 2.5 : 1.5;
      ctx.stroke();

      /* Contenido: logo si lo hay; si no, iniciales */
      var img = l.logo ? logo.get(l.logo) : null;
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, R - 3, 0, Math.PI * 2);
        ctx.clip();
        var lado = (R - 3) * 2;
        ctx.drawImage(img, p.x - (R - 3), p.y - (R - 3), lado, lado);
        ctx.restore();
      } else {
        texto(ctx, iniciales(l.nombre), p.x, p.y + 0.5, {
          tam: Math.round(R * 0.78),
          peso: "800",
          color: abierto ? "#0B0D08" : "#C9CED6",
        });
      }

      /* Etiqueta con el nombre: siempre en el elegido; en los demás, sólo
         cuando el mapa está suficientemente abierto para que quepa. */
      if (sel || mapa.getZoom() >= 16) {
        var t = String(l.nombre || "");
        if (t.length > 22) t = t.slice(0, 21) + "…";
        var y = p.y + R + 13;
        texto(ctx, t, p.x, y, {
          tam: 11.5,
          peso: sel ? "800" : "600",
          color: sel ? "#0B0D08" : "rgba(255,255,255,0.92)",
          pastilla: true,
          fondo: sel ? LIMA : "rgba(8,9,11,0.86)",
          borde: sel ? null : "rgba(255,255,255,0.14)",
          sombra: !sel,
          alto: 21,
          r: 10,
        });
      }
    }

    function animar() {
      raf = 0;
      if (!vivo) return;
      pintar();
      var hayVivos = lista.some(function (l) { return l && l.abierto !== false; });
      if (hayVivos && !QUIETO) raf = requestAnimationFrame(animar);
    }

    function repintar() {
      if (!raf) raf = requestAnimationFrame(animar);
    }

    /* ── toque ─────────────────────────────────────────────────────────── */
    function alTocar(ev) {
      if (!lista.length) return;
      var r = c.getBoundingClientRect();
      var x = ev.clientX - r.left, y = ev.clientY - r.top;
      var mejor = null, dMejor = 1e9;
      lista.forEach(function (l) {
        if (!conCoord(l)) return;
        var p = punto(l.lat, l.lon);
        var d = Math.hypot(p.x - x, p.y - y);
        if (d < dMejor) { dMejor = d; mejor = l; }
      });
      if (mejor && dMejor <= 34) {
        if (elegido && elegido.id === mejor.id) {
          if (typeof opciones.alAbrir === "function") opciones.alAbrir(mejor);
        } else {
          elegido = mejor;
          if (typeof opciones.alElegir === "function") opciones.alElegir(mejor);
        }
        repintar();
      } else if (elegido) {
        elegido = null;
        if (typeof opciones.alElegir === "function") opciones.alElegir(null);
        repintar();
      }
    }

    /* ── ciclo de vida ─────────────────────────────────────────────────── */
    function arrancar() {
      medir();
      lista = (opciones.locales && opciones.locales()) || [];
      lista.forEach(function (l) { if (l && l.logo) cargarLogo(l.logo); });
      repintar();
    }

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        if (!cont.isConnected) return;
        medir(); repintar();
      });
      ro.observe(cont);
    }

    mapa.on("move zoom viewreset resize", repintar);
    /* El canvas no recibe eventos (pointer-events: none, para no estorbar al
       arrastre): el toque se escucha en el contenedor, con control de
       desplazamiento para no confundir un paneo con una selección. */
    var tocado = null;
    function alBajar(ev) {
      if (ev.button != null && ev.button !== 0) return;
      tocado = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    }
    function alSubir(ev) {
      if (!tocado || tocado.id !== ev.pointerId) return;
      var mov = Math.hypot(ev.clientX - tocado.x, ev.clientY - tocado.y);
      tocado = null;
      if (mov > 9) return;      // fue un paneo
      alTocar(ev);
    }
    cont.addEventListener("pointerdown", alBajar, true);
    cont.addEventListener("pointerup", alSubir, true);
    arrancar();

    return {
      refrescar: function (nuevos) {
        lista = nuevos || [];
        lista.forEach(function (l) { if (l && l.logo) cargarLogo(l.logo); });
        if (elegido && !lista.some(function (l) { return l && l.id === elegido.id; })) elegido = null;
        repintar();
      },
      elegir: function (l) { elegido = l || null; repintar(); },
      ocultar: function () {
        vivo = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (ro) { try { ro.disconnect(); } catch (e) {} }
        mapa.off("move zoom viewreset resize", repintar);
        cont.removeEventListener("pointerdown", alBajar, true);
        cont.removeEventListener("pointerup", alSubir, true);
      },
      mostrar: function () {
        if (vivo) return;
        vivo = true;
        if (window.ResizeObserver && ro) { try { ro.observe(cont); } catch (e) {} }
        mapa.on("move zoom viewreset resize", repintar);
        cont.addEventListener("pointerdown", alBajar, true);
        cont.addEventListener("pointerup", alSubir, true);
        repintar();
      },
      elemento: c,
    };
  }

  /* ── ruta animada ───────────────────────────────────────────────────── */
  function ruta(mapa) {
    var cont = mapa.getContainer();
    var c = lienzo(cont);
    var ctx = null, ancho = 0, alto = 0;
    var coords = [];
    var raf = 0, t0 = Date.now(), vivo = true;

    function medir() {
      var dpr = radio();
      var r = cont.getBoundingClientRect();
      ancho = Math.max(1, Math.round(r.width));
      alto = Math.max(1, Math.round(r.height));
      c.width = Math.round(ancho * dpr);
      c.height = Math.round(alto * dpr);
      c.style.width = ancho + "px";
      c.style.height = alto + "px";
      ctx = c.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function trazar(pts) {
      coords = pts || [];
      if (!ctx) medir();
      repintar();
    }

    function pintar() {
      if (!ctx) return;
      ctx.clearRect(0, 0, ancho, alto);
      if (coords.length < 2) return;

      var pts = coords.map(function (p) {
        var q = mapa.latLngToContainerPoint([Number(p[0]), Number(p[1])]);
        return { x: q.x, y: q.y };
      });

      function trazo(color, ancho2, alpha, dash) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.strokeStyle = color;
        ctx.lineWidth = ancho2;
        ctx.globalAlpha = alpha == null ? 1 : alpha;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (dash) ctx.setLineDash(dash); else ctx.setLineDash([]);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
      }

      /* Sombra, cuerpo y halo lima */
      trazo("rgba(0,0,0,0.55)", 11, 1);
      trazo("rgba(200,255,0,0.20)", 9, 1);
      trazo(LIMA, 5, 1);

      /* Flujo que corre en el sentido del recorrido */
      if (!QUIETO) {
        var off = ((Date.now() - t0) / 26) % 24;
        ctx.save();
        ctx.lineDashOffset = -off;
        trazo("rgba(255,255,255,0.92)", 2.4, 0.9, [9, 15]);
        ctx.restore();
      }
    }

    function animar() {
      raf = 0;
      if (!vivo || coords.length < 2) return;
      pintar();
      if (!QUIETO) raf = requestAnimationFrame(animar);
    }

    function repintar() {
      if (!raf) raf = requestAnimationFrame(animar);
    }

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(function () {
        if (!cont.isConnected) return;
        medir(); repintar();
      });
      ro.observe(cont);
    }
    mapa.on("move zoom resize", repintar);
    medir();

    return {
      trazar: trazar,
      limpiar: function () { trazar([]); },
      ocultar: function () {
        vivo = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (ro) { try { ro.disconnect(); } catch (e) {} }
        mapa.off("move zoom resize", repintar);
      },
      mostrar: function () {
        if (vivo) return;
        vivo = true;
        if (window.ResizeObserver && ro) { try { ro.observe(cont); } catch (e) {} }
        mapa.on("move zoom resize", repintar);
        repintar();
      },
      elemento: c,
    };
  }

  window.MercaCanvas = { pines: pines, ruta: ruta };
})();
