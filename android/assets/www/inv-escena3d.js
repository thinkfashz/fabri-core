/* ==========================================================================
   FORGE CORE STOCK · Bodega 3D del inventario (inv-escena3d.js)
   --------------------------------------------------------------------------
   La vista 3D del inventario con Three.js (vendor/three.min.js, r149):
   una caja por producto, coloreada por el nivel de margen (semáforo) y con
   altura proporcional al stock real. Arrastrar gira, pellizco/rueda acerca,
   y tocar una caja la selecciona y abre el módulo de producto con su
   selector de opciones (Resumen, Stock, Precios, Márgenes, Ficha).

   Reglas de rendimiento (las mismas de la escena 2D del escáner):
   - InstancedMesh: TODAS las cajas en un solo draw call.
   - devicePixelRatio topado en 2; el bucle se pausa con la pestaña oculta.
   - prefers-reduced-motion: sin giro automático.
   - WebGL que no arranca: mensaje honesto y las demás opciones siguen vivas.
   - destruir() libera render, mallas y listeners; volver a entrar re-monta.
   ========================================================================== */
window.InvEscena3D = (function () {
  "use strict";

  var S = {
    activo: false, canvas: null, renderer: null, escena: null, cam: null,
    mesh: null, prods: [], raf: 0,
    theta: 0.72, phi: 1.02, dist: 30, distObj: 30, target: null,
    pointers: [], pinchBase: 0, dragDist: 0, downTime: 0,
    selIdx: -1, reduced: false, oculto: false, visOk: false
  };

  var COL = {
    bueno: 0x4ade80, justo: 0xfbbf24, malo: 0xf87171, vacio: 0x6b7280,
    suelo: 0x0c0f0c, rejilla: 0x1d241d, fondo: 0x070907, sel: 0xffffff
  };

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function avisoEl() { return document.getElementById("inv3dAviso"); }

  function aviso(txt) {
    var a = avisoEl();
    if (a) { a.hidden = false; a.textContent = txt; }
  }

  function ok() {
    var a = avisoEl();
    if (a) a.hidden = true;
  }

  /* ── Montaje ───────────────────────────────────────────────────────────── */

  function disponible() { return typeof window.THREE !== "undefined"; }

  function iniciar() {
    var cv = document.getElementById("inv3dCanvas");
    if (!cv) return;
    S.canvas = cv;
    if (!disponible()) {
      aviso("El motor 3D no cargó en esta APK. Usa las otras opciones del recorrido (Productos, Márgenes…): funcionan igual.");
      return;
    }
    try {
      if (!S.renderer) {
        S.renderer = new THREE.WebGLRenderer({
          canvas: cv, antialias: false, alpha: false, powerPreference: "low-power"
        });
      }
    } catch (e) {
      aviso("Este equipo no puede mostrar 3D (WebGL): " + ((e && e.message) || "error") +
        ". El resto del inventario funciona igual.");
      return;
    }
    S.reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    S.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    if (!S.escena) montarEscena();
    engancharVisibilidad();
    engancharPunteros();
    engancharHud();
    S.activo = true;
    construirCajas();
    dimensionar();
    S.dist = S.distObj;
    arrancar();
    ok();
  }

  function montarEscena() {
    var esc = new THREE.Scene();
    esc.background = new THREE.Color(COL.fondo);
    esc.fog = new THREE.Fog(COL.fondo, 46, 130);
    S.escena = esc;
    S.cam = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
    S.target = new THREE.Vector3(0, 0.6, 0);
    esc.add(new THREE.HemisphereLight(0xd8ffd8, 0x0a0c0a, 0.95));
    var dir = new THREE.DirectionalLight(0xffffff, 0.65);
    dir.position.set(14, 22, 10);
    esc.add(dir);
    var suelo = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshLambertMaterial({ color: COL.suelo })
    );
    suelo.rotation.x = -Math.PI / 2;
    esc.add(suelo);
    var rej = new THREE.GridHelper(240, 120, COL.rejilla, COL.rejilla);
    rej.material.opacity = 0.45;
    rej.material.transparent = true;
    rej.position.y = 0.01;
    esc.add(rej);
  }

  function engancharVisibilidad() {
    if (S.visOk) return;
    S.visOk = true;
    document.addEventListener("visibilitychange", function () {
      S.oculto = !!document.hidden;
    });
  }

  /* ── Cajas (InstancedMesh, un draw call) ───────────────────────────────── */

  function colorDe(p) {
    var m = invMargenDe(p);
    // Sin costo o sin precio no es «malo» ni «sano»: es gris (sin datos).
    if (m.nivel === "sin-datos") return COL.vacio;
    if (m.nivel === "bueno") return COL.bueno;
    if (m.nivel === "justo") return COL.justo;
    return COL.malo;
  }

  function construirCajas() {
    if (!S.escena) return;
    if (S.mesh) {
      S.escena.remove(S.mesh);
      S.mesh.dispose();
      S.mesh = null;
    }
    S.selIdx = -1;
    var prods = (window.INV && Array.isArray(INV.productos)) ? INV.productos : [];
    // Orden estable por categoría y nombre: los productos de la misma
    // categoría quedan juntos, como en una estantería real.
    S.prods = prods.slice().sort(function (a, b) {
      var ca = String(a.categoria || ""), cb = String(b.categoria || "");
      if (ca !== cb) return ca < cb ? -1 : 1;
      return String(a.nombre || "").localeCompare(String(b.nombre || ""), "es");
    });
    var n = S.prods.length;
    var chip = document.getElementById("inv3dConteo");
    if (chip) chip.textContent = n ? n + " cajas" : "0 cajas";
    if (!n) { actualizarHud(null); return; }

    var cols = Math.min(14, Math.max(6, Math.ceil(Math.sqrt(n * 1.6))));
    var filas = Math.ceil(n / cols);
    var sp = 1.55;
    var mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial(),
      n
    );
    var M = new THREE.Matrix4();
    var C = new THREE.Color();
    for (var i = 0; i < n; i++) {
      var p = S.prods[i];
      var col = i % cols;
      var fila = Math.floor(i / cols);
      var stock = Math.max(0, num(p.stock));
      var h = 0.55 + (Math.min(stock, 80) / 80) * 1.9;
      var w = 0.85 + (Math.min(stock, 40) / 40) * 0.35;
      var x = (col - (cols - 1) / 2) * sp;
      var z = (fila - (filas - 1) / 2) * sp;
      M.makeScale(w, h, w * 0.9);
      M.setPosition(x, h / 2, z);
      mesh.setMatrixAt(i, M);
      mesh.setColorAt(i, C.setHex(colorDe(p)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    S.mesh = mesh;
    S.escena.add(mesh);
    // Encuadre según el tamaño real de la bodega.
    var extent = Math.max(cols, filas) * sp;
    S.distObj = clamp(extent * 1.15, 16, 95);
    actualizarHud(null);
  }

  /** Se llama cuando llegan datos nuevos (invRefrescar) con la vista activa. */
  function refrescarDatos() {
    if (!S.activo || !S.escena) return;
    construirCajas();
    dimensionar();
  }

  /* ── Cámara y bucle ────────────────────────────────────────────────────── */

  function dimensionar() {
    if (!S.renderer || !S.canvas || !S.cam) return;
    var w = S.canvas.clientWidth || (S.canvas.parentNode ? S.canvas.parentNode.clientWidth : 320) || 320;
    var h = S.canvas.clientHeight || Math.round(w * 0.62);
    S.renderer.setSize(w, h, false);
    S.cam.aspect = w / Math.max(1, h);
    S.cam.updateProjectionMatrix();
  }

  function arrancar() {
    if (S.raf || !S.activo) return;
    var paso = function () {
      S.raf = requestAnimationFrame(paso);
      if (!S.activo || S.oculto || !S.renderer || !S.escena || !S.cam) return;
      if (!S.reduced && !S.pointers.length) S.theta += 0.0016;
      S.dist += (S.distObj - S.dist) * 0.12;
      var x = S.target.x + S.dist * Math.sin(S.phi) * Math.cos(S.theta);
      var y = S.target.y + S.dist * Math.cos(S.phi);
      var z = S.target.z + S.dist * Math.sin(S.phi) * Math.sin(S.theta);
      S.cam.position.set(x, Math.max(1.2, y), z);
      S.cam.lookAt(S.target);
      S.renderer.render(S.escena, S.cam);
    };
    S.raf = requestAnimationFrame(paso);
  }

  function parar() {
    S.activo = false;
    if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
  }

  /* ── Interacción: orbitar, zoom, tocar ─────────────────────────────────── */

  function buscarPointer(id) {
    for (var i = 0; i < S.pointers.length; i++) {
      if (S.pointers[i].id === id) return S.pointers[i];
    }
    return null;
  }

  function distPointer() {
    if (S.pointers.length < 2) return 0;
    var a = S.pointers[0], b = S.pointers[1];
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function engancharPunteros() {
    var cv = S.canvas;
    if (!cv || cv.dataset.inv3dOk) return;
    cv.dataset.inv3dOk = "1";
    cv.style.touchAction = "none";
    cv.addEventListener("pointerdown", function (e) {
      if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
      S.pointers.push({ id: e.pointerId, x: e.clientX, y: e.clientY });
      S.dragDist = 0;
      S.downTime = Date.now();
      if (S.pointers.length === 2) S.pinchBase = distPointer();
    });
    cv.addEventListener("pointermove", function (e) {
      var pt = buscarPointer(e.pointerId);
      if (!pt) return;
      var dx = e.clientX - pt.x;
      var dy = e.clientY - pt.y;
      pt.x = e.clientX;
      pt.y = e.clientY;
      if (S.pointers.length === 1) {
        S.theta -= dx * 0.006;
        S.phi = clamp(S.phi - dy * 0.005, 0.22, 1.45);
        S.dragDist += Math.abs(dx) + Math.abs(dy);
      } else if (S.pointers.length === 2) {
        var d = distPointer();
        if (S.pinchBase > 0 && d > 0) {
          S.distObj = clamp(S.distObj * (S.pinchBase / d), 8, 110);
          S.pinchBase = d;
        }
        S.dragDist += 10;
      }
    });
    var soltar = function (e) {
      var fueTap = S.dragDist < 9 && (Date.now() - S.downTime) < 450 && S.pointers.length === 1;
      S.pointers = S.pointers.filter(function (q) { return q.id !== e.pointerId; });
      if (fueTap) tocar(e);
    };
    cv.addEventListener("pointerup", soltar);
    cv.addEventListener("pointercancel", function (e) {
      S.pointers = S.pointers.filter(function (q) { return q.id !== e.pointerId; });
    });
    cv.addEventListener("wheel", function (e) {
      e.preventDefault();
      S.distObj = clamp(S.distObj * (1 + e.deltaY * 0.0012), 8, 110);
    }, { passive: false });
    window.addEventListener("resize", dimensionar);
  }

  function tocar(e) {
    if (!S.mesh || !S.cam) return;
    var r = S.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var ndc = new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -(((e.clientY - r.top) / r.height) * 2 - 1)
    );
    var ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, S.cam);
    var hits = ray.intersectObject(S.mesh, false);
    if (hits && hits.length && hits[0].instanceId != null) seleccionar(hits[0].instanceId);
    else limpiarSeleccion();
  }

  function seleccionar(idx) {
    if (!S.mesh || idx < 0 || idx >= S.prods.length) return;
    if (S.selIdx >= 0 && S.selIdx !== idx) restaurarColor(S.selIdx);
    S.selIdx = idx;
    S.mesh.setColorAt(idx, new THREE.Color(COL.sel));
    if (S.mesh.instanceColor) S.mesh.instanceColor.needsUpdate = true;
    actualizarHud(S.prods[idx]);
  }

  function restaurarColor(idx) {
    if (!S.mesh || !S.prods[idx]) return;
    S.mesh.setColorAt(idx, new THREE.Color(colorDe(S.prods[idx])));
    if (S.mesh.instanceColor) S.mesh.instanceColor.needsUpdate = true;
  }

  function limpiarSeleccion() {
    if (S.selIdx >= 0) restaurarColor(S.selIdx);
    S.selIdx = -1;
    actualizarHud(null);
  }

  /* ── HUD: la caja elegida y sus opciones ───────────────────────────────── */

  function actualizarHud(p) {
    var hud = document.getElementById("inv3dHud");
    if (!hud) return;
    if (!p) { hud.hidden = true; return; }
    hud.hidden = false;
    var m = invMargenDe(p);
    var nom = document.getElementById("inv3dHudNombre");
    var meta = document.getElementById("inv3dHudMeta");
    if (nom) nom.textContent = p.nombre || "(sin nombre)";
    if (meta) {
      meta.textContent = invClp(p.precio) + " · stock " + (num(p.stock)) +
        " · margen " + (m.margen == null ? "—" : m.margen + "%");
    }
    hud.dataset.codigo = p.codigo || "";
  }

  function engancharHud() {
    var hud = document.getElementById("inv3dHud");
    if (!hud || hud.dataset.hudOk) return;
    hud.dataset.hudOk = "1";
    hud.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-3d-go]") : null;
      if (!b) return;
      var cod = hud.dataset.codigo;
      var p = invPorCodigo(cod);
      if (p && window.InvProducto) InvProducto.abrir(p, b.dataset["3dGo"] || "resumen");
    });
  }

  /* ── Ciclo de vida ─────────────────────────────────────────────────────── */

  function destruir() {
    parar();
    if (S.mesh && S.escena) {
      try { S.escena.remove(S.mesh); } catch (e) {}
      S.mesh.dispose();
    }
    S.mesh = null;
    var cv = S.canvas;
    if (cv && cv.parentNode) {
      // Canvas nuevo: el contexto WebGL viejo se pierde al destruir el renderer
      // y reutilizar el mismo nodo daría una lienzo muerto en la próxima visita.
      var nuevo = cv.cloneNode(false);
      nuevo.removeAttribute("data-inv3d-ok");
      cv.parentNode.replaceChild(nuevo, cv);
    }
    if (S.renderer) {
      try { if (S.renderer.destroy) S.renderer.destroy(); } catch (e1) {}
      try { if (S.renderer.forceContextLoss) S.renderer.forceContextLoss(); } catch (e2) {}
    }
    S.renderer = null;
    S.escena = null;
    S.cam = null;
    S.canvas = null;
    S.prods = [];
    S.selIdx = -1;
    S.pointers = [];
    S.distObj = 30;
    S.dist = 30;
    var hud = document.getElementById("inv3dHud");
    if (hud) hud.hidden = true;
    var chip = document.getElementById("inv3dConteo");
    if (chip) chip.textContent = "— cajas";
  }

  return {
    iniciar: iniciar,
    parar: parar,
    destruir: destruir,
    refrescarDatos: refrescarDatos
  };
})();