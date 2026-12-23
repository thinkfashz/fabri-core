/* ==========================================================================
   FORGE CORE STOCK · Módulo de Producto (inv-producto.js)
   --------------------------------------------------------------------------
   Reemplaza a la hoja flotante de 0.9.76: el producto elegido deja de ser un
   lienzo colgado sobre la vista y pasa a ser una PÁGINA completa con su
   selector de opciones (pestañas): Resumen, Stock, Precios, Márgenes y Ficha.

   Se abre desde: las cards del catálogo, el buscador, la bodega 3D y la tabla
   de márgenes. Depende de inventario.js (INV, invPorCodigo, invMargenDe,
   invClp, invApiTarde, invEditorAbrir, invCarritoAgregar, invBorrar,
   invMargenFijar, invRefrescar, invExplicaMargen, invPrecioObjetivo,
   invFichaDe, invFreeEtiqueta, invBarrasSvg, toast, revision). Vanilla puro.
   ========================================================================== */
(function () {
  "use strict";

  var PROD = { codigo: "", tab: "resumen" };

  var TABS = ["resumen", "stock", "precios", "margen", "ficha"];
  var TABS_TXT = {
    resumen: "Resumen", stock: "Stock", precios: "Precios",
    margen: "Márgenes", ficha: "Ficha"
  };

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  function prod() {
    return window.INV ? invPorCodigo(PROD.codigo) : null;
  }

  function cell(et, val, cls) {
    return '<div class="inv-prod-stat"><span>' + esc(et) + '</span><b class="' +
      (cls || "") + '">' + val + "</b></div>";
  }

  /* ── Abrir / cerrar / refrescar ────────────────────────────────────────── */

  function abrir(p, tab) {
    if (!p || !p.codigo) return;
    PROD.codigo = p.codigo;
    PROD.tab = TABS.indexOf(tab) >= 0 ? tab : "resumen";
    var pagina = $("invProd");
    var fondo = $("invProdFondo");
    if (!pagina || !fondo) return;
    render();
    fondo.hidden = false;
    pagina.hidden = false;
    // La vista de atrás no se mueve mientras el módulo está abierto: al
    // cerrar vuelves al mismo punto de la lista (sin rebajar de nuevo).
    document.body.style.overflow = "hidden";
    var cuerpo = $("invProdCuerpo");
    if (cuerpo) cuerpo.scrollTop = 0;
  }

  function cerrar() {
    var pagina = $("invProd");
    var fondo = $("invProdFondo");
    if (pagina) pagina.hidden = true;
    if (fondo) fondo.hidden = true;
    document.body.style.overflow = "";
  }

  /** Se llama tras invRefrescar(): si el módulo sigue abierto, se repinta con
   *  los datos nuevos (stock movido, precio fijado, edición guardada…). */
  function refrescar() {
    var pagina = $("invProd");
    if (!pagina || pagina.hidden) return;
    if (!prod()) {
      // El producto ya no está en la base (borrado): cerrar sin gritos.
      if (PROD.codigo) cerrar();
      return;
    }
    render();
  }

  function switchTab(tab) {
    if (TABS.indexOf(tab) < 0) return;
    PROD.tab = tab;
    render();
    var cuerpo = $("invProdCuerpo");
    if (cuerpo) cuerpo.scrollTop = 0;
  }

  function render() {
    var p = prod();
    var pagina = $("invProd");
    if (!p || !pagina) { if (!p) cerrar(); return; }
    var m = invMargenDe(p);
    var nombre = $("invProdNombre");
    var sub = $("invProdSub");
    if (nombre) nombre.textContent = p.nombre || "(sin nombre)";
    if (sub) {
      sub.textContent = (p.marca ? p.marca + " · " : "") +
        (INV_CATEGORIAS[p.categoria] || p.categoria || "") + " · " + (p.codigo || "");
    }
    pagina.querySelectorAll("[data-prod-tab]").forEach(function (b) {
      var act = b.dataset.prodTab === PROD.tab;
      b.classList.toggle("activo", act);
      b.setAttribute("aria-selected", act ? "true" : "false");
    });
    var cuerpo = $("invProdCuerpo");
    if (!cuerpo) return;
    if (PROD.tab === "stock") { cuerpo.innerHTML = tabStock(p, m); engancharStock(p); }
    else if (PROD.tab === "precios") {
      cuerpo.innerHTML = '<div class="inv-prod-cargando">Leyendo precios de proveedores…</div>';
      tabPrecios(p, cuerpo);
    }
    else if (PROD.tab === "margen") { cuerpo.innerHTML = tabMargen(p); engancharMargen(p); }
    else if (PROD.tab === "ficha") { cuerpo.innerHTML = tabFicha(p); engancharFicha(p); }
    else { cuerpo.innerHTML = tabResumen(p, m); engancharResumen(p); }
  }

  /* ── Medidor y niveles ─────────────────────────────────────────────────── */

  function gaugeSvg(margen, ancho) {
    if (margen == null) {
      return '<p class="inv-prod-gauge-sin">Sin margen calculable: falta costo de compra o precio de venta.</p>';
    }
    var m = Math.max(0, Math.min(100, num(margen)));
    var color = m >= 30 ? "#6ee7a0" : (m >= 15 ? "#ffc94d" : "#ff8a8a");
    var largo = 251;
    var usado = (largo * m) / 100;
    return '<svg viewBox="0 0 200 116" style="width:' + (ancho || 150) +
      'px;height:auto;display:block" role="img" aria-label="Margen ' + m + " por ciento\">" +
      '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="14" stroke-linecap="round"/>' +
      '<path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="' + color + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + usado.toFixed(1) + " " + largo + '"/>' +
      '<text x="100" y="86" text-anchor="middle" fill="' + color + '" font-size="30" font-weight="800">' + m + "%</text>" +
      '<text x="100" y="104" text-anchor="middle" fill="#6F746C" font-size="9" letter-spacing="1.5">MARGEN S/ VENTA</text></svg>';
  }

  function nivelTxt(m) {
    if (m.nivel === "sin-datos") return "sin costo o sin precio";
    return m.nivel === "bueno" ? "margen sano" : (m.nivel === "justo" ? "margen justo" : "margen bajo");
  }

  function margenTxtDe(m) {
    return (m && m.margen != null) ? m.margen + "%" : "—";
  }

  /* ── Pestaña Resumen ───────────────────────────────────────────────────── */

  function tabResumen(p, m) {
    var bajo = num(p.stock) <= num(p.stock_minimo);
    return '<div class="inv-prod-precio">' +
        "<strong>" + invClp(p.precio) + "</strong>" +
        '<span class="inv-prod-nivel ' + m.nivel + '">' + esc(nivelTxt(m)) + " · " + margenTxtDe(m) + "</span>" +
      "</div>" +
      '<div class="inv-prod-gauge-caja">' + gaugeSvg(m.margen, 150) +
        '<p class="inv-ayuda">' + esc(invExplicaMargen(m)) + "</p></div>" +
      '<div class="inv-prod-stats">' +
        cell("Costo compra", m.costo > 0 ? invClp(m.costo) : "sin costo") +
        cell("Ganancia/un", m.ganancia == null ? "—" : invClp(m.ganancia), m.ganancia != null && m.ganancia < 0 ? "malo" : "") +
        cell("Stock", num(p.stock) + (bajo ? " ⚠" : ""), bajo ? "malo" : "") +
        cell("Mínimo", num(p.stock_minimo)) +
        cell("Valor venta", invClp(m.valor_venta)) +
        cell("Valor costo", invClp(m.valor_costo)) +
      "</div>" +
      (p.codigo ? '<div class="inv-prod-cod">' + invBarrasSvg(p.codigo, 22) + "<span>" + esc(p.codigo) + "</span></div>" : "") +
      '<div class="inv-prod-quick">' +
        '<button class="btn" data-prod-go="stock" type="button">Stock ±</button>' +
        '<button class="btn" data-prod-go="precios" type="button">Precios</button>' +
        '<button class="btn" data-prod-go="margen" type="button">Márgenes</button>' +
        '<button class="btn btn-primario" data-prod-act="boleta" type="button">A boleta</button>' +
      "</div>";
  }

  function engancharResumen(p) {
    var cuerpo = $("invProdCuerpo");
    if (!cuerpo) return;
    cuerpo.querySelectorAll("[data-prod-go]").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.dataset.prodGo); });
    });
    var bol = cuerpo.querySelector("[data-prod-act='boleta']");
    if (bol) bol.addEventListener("click", function () { invCarritoAgregar(p.codigo); });
  }

  /* ── Pestaña Stock ─────────────────────────────────────────────────────── */

  function tabStock(p, m) {
    var bajo = num(p.stock) <= num(p.stock_minimo);
    return '<div class="inv-prod-stats inv-prod-stats-2">' +
        cell("Stock actual", num(p.stock), bajo ? "malo" : "") +
        cell("Stock mínimo", num(p.stock_minimo)) +
        cell("Valor costo", invClp(m.valor_costo)) +
        cell("Valor venta", invClp(m.valor_venta)) +
      "</div>" +
      (bajo
        ? '<p class="inv-prod-alerta">⚠ El stock está en o bajo el mínimo (' + num(p.stock) +
          " ≤ " + num(p.stock_minimo) + "). Conviene reponer.</p>"
        : "") +
      '<h4 class="inv-prod-subtit">Movimiento rápido</h4>' +
      '<div class="inv-prod-mov-row">' +
        '<button class="btn" data-mov="salida" data-cant="5" type="button">−5</button>' +
        '<button class="btn" data-mov="salida" data-cant="1" type="button">−1</button>' +
        '<button class="btn btn-primario" data-mov="entrada" data-cant="1" type="button">+1</button>' +
        '<button class="btn" data-mov="entrada" data-cant="5" type="button">+5</button>' +
      "</div>" +
      '<h4 class="inv-prod-subtit">Movimiento a medida</h4>' +
      '<div class="inv-prod-form">' +
        '<label class="campo"><span>Cantidad</span><input id="invProdMovCant" type="number" inputmode="numeric" min="1" value="1"></label>' +
        '<label class="campo"><span>Tipo</span><select id="invProdMovTipo"><option value="entrada">Entrada (compra / reposición)</option><option value="salida">Salida (venta / merma)</option></select></label>' +
        '<label class="campo"><span>Motivo</span><input id="invProdMovMotivo" placeholder="compra, venta, merma…"></label>' +
        '<button class="btn btn-primario" id="btnInvProdMov" type="button">Aplicar movimiento</button>' +
      "</div>" +
      '<p class="inv-ayuda">Cada movimiento queda registrado en la bitácora del núcleo con fecha y cantidad.</p>';
  }

  function mover(p, cant, tipo, motivo, boton) {
    cant = Math.max(1, Math.round(num(cant)));
    if (tipo === "salida" && cant > num(p.stock)) {
      toast("Solo hay " + num(p.stock) + " en stock; no puede salir " + cant, "error");
      return;
    }
    if (boton) boton.disabled = true;
    invApiTarde("movimiento", {
      codigo: p.codigo, tipo: tipo, cantidad: cant, motivo: motivo || "módulo de producto"
    }).then(function (r) {
      if (boton) boton.disabled = false;
      if (!r.ok) { toast("Stock: " + (r.error || "error"), "error"); return; }
      toast((tipo === "entrada" ? "+" : "−") + cant + " · " + (p.nombre || p.codigo));
      revision("inventario", "info", "movimiento desde el módulo de producto",
        p.codigo + " " + tipo + " " + cant, 0, "core");
      invRefrescar();
      setTimeout(refrescar, 450);
      setTimeout(refrescar, 1300);
    });
  }

  function engancharStock(p) {
    var cuerpo = $("invProdCuerpo");
    if (!cuerpo) return;
    cuerpo.querySelectorAll("[data-mov]").forEach(function (b) {
      b.addEventListener("click", function () {
        mover(p, b.dataset.cant, b.dataset.mov, "ajuste rápido", b);
      });
    });
    var btn = $("btnInvProdMov");
    if (btn) btn.addEventListener("click", function () {
      var cant = num(($("invProdMovCant") || {}).value) || 1;
      var tipo = ($("invProdMovTipo") || {}).value === "salida" ? "salida" : "entrada";
      var motivo = String(($("invProdMovMotivo") || {}).value || "").trim();
      mover(p, cant, tipo, motivo, btn);
    });
  }

  /* ── Pestaña Precios ───────────────────────────────────────────────────── */

  function tabPrecios(p, cuerpo) {
    invApiTarde("precios", { codigo: p.codigo }).then(function (r) {
      // Si el usuario cambió de pestaña o de producto mientras cargaba, descartar.
      if (PROD.codigo !== p.codigo || PROD.tab !== "precios") return;
      if (!r.ok) {
        cuerpo.innerHTML = '<div class="inv-prod-vacio">No se pudieron leer los precios: ' +
          esc(r.error || "error") + "</div>";
        return;
      }
      var d = r.data || {};
      var lista = d.precios || [];
      var filas = lista.map(function (x) {
        var mejor = d.mejor > 0 && num(x.precio) === num(d.mejor);
        return '<tr class="' + (mejor ? "mejor" : "") + '"><td>' + esc(x.proveedor || "sin nombre") +
          '</td><td class="num">' + invClp(x.precio) + '</td><td class="num">' +
          (mejor ? "mejor" : (d.mejor > 0 ? "+" + invClp(num(x.precio) - num(d.mejor)) : "—")) +
          "</td><td>" + esc(x.nota || "") + "</td></tr>";
      }).join("") || '<tr><td colspan="4">Sin precios registrados todavía: agrega la primera cotización abajo.</td></tr>';
      cuerpo.innerHTML =
        '<div class="inv-prod-stats inv-prod-stats-2">' +
          cell("Mejor precio", invClp(d.mejor), "bueno") +
          cell("Promedio", invClp(d.promedio)) +
          cell("Peor precio", invClp(d.peor)) +
          cell("Ahorro posible", invClp(d.ahorro), num(d.ahorro) > 0 ? "bueno" : "") +
        "</div>" +
        '<div class="inv-tabla-scroll"><table class="inv-tabla"><thead><tr>' +
          "<th>Proveedor</th><th class=\"num\">Precio</th><th class=\"num\">Diferencia</th><th>Nota</th>" +
          "</tr></thead><tbody>" + filas + "</tbody></table></div>" +
        (num(d.mejor) > 0 && num(p.costo) > 0 && num(d.mejor) < num(p.costo)
          ? '<p class="inv-prod-alerta">El mejor precio (' + invClp(d.mejor) + ") es más barato que tu costo actual (" + invClp(p.costo) + ").</p>"
          : "") +
        '<h4 class="inv-prod-subtit">Agregar cotización</h4>' +
        '<div class="inv-prod-form">' +
          '<label class="campo"><span>Proveedor</span><input id="invProdProv" placeholder="distribuidor…"></label>' +
          '<label class="campo"><span>Precio</span><input id="invProdPrecio" type="number" inputmode="numeric" placeholder="0"></label>' +
          '<label class="campo"><span>Nota</span><input id="invProdNota" placeholder="oferta, flete…"></label>' +
          '<button class="btn btn-primario" id="btnInvProdPrecioAdd" type="button">Agregar precio</button>' +
        "</div>";
      var btnAdd = $("btnInvProdPrecioAdd");
      if (btnAdd) btnAdd.addEventListener("click", function () {
        var proveedor = String(($("invProdProv") || {}).value || "").trim();
        var precio = num(($("invProdPrecio") || {}).value);
        var nota = String(($("invProdNota") || {}).value || "").trim();
        if (precio <= 0) { toast("El precio debe ser mayor que 0", "error"); return; }
        invApiTarde("precio_agregar", {
          codigo: p.codigo, proveedor: proveedor, precio: precio, nota: nota
        }).then(function (rr) {
          if (!rr.ok) { toast("No se pudo guardar: " + (rr.error || "error"), "error"); return; }
          toast("Precio agregado");
          revision("inventario", "info", "precio agregado desde el módulo de producto",
            p.codigo + " · " + invClp(precio) + " · " + (proveedor || "sin nombre"), 0, "core");
          tabPrecios(prod() || p, cuerpo);
        });
      });
      // Si el mejor precio difiere del costo, ofrecer adoptarlo.
      if (num(d.mejor) > 0 && num(d.mejor) !== num(p.costo)) {
        var sug = document.createElement("div");
        sug.className = "inv-prod-quick inv-prod-quick-1";
        sug.innerHTML = '<button class="btn" id="btnInvProdUsarCosto" type="button">Usar mejor precio como costo (' +
          invClp(d.mejor) + ")</button>";
        cuerpo.appendChild(sug);
        var bc = $("btnInvProdUsarCosto");
        if (bc) bc.addEventListener("click", function () {
          var vivo = prod() || p;
          if (!confirm("¿Fijar el costo de " + (vivo.nombre || vivo.codigo) + " en " + invClp(d.mejor) + "?")) return;
          var nuevo = JSON.parse(JSON.stringify(vivo));
          nuevo.costo = num(d.mejor);
          invApiTarde("guardar", { producto: nuevo }, { maxMs: 20000 }).then(function (g) {
            if (!g.ok) { toast("No se pudo actualizar el costo: " + (g.error || "error"), "error"); return; }
            toast("Costo actualizado: " + invClp(d.mejor));
            invRefrescar();
            setTimeout(refrescar, 500);
          });
        });
      }
    });
  }

  /* ── Pestaña Márgenes ──────────────────────────────────────────────────── */

  function tabMargen(p) {
    return '<div class="inv-prod-form inv-prod-form-2">' +
        '<label class="campo"><span>Costo</span><input id="invProdMCosto" type="number" inputmode="numeric" value="' + num(p.costo) + '"></label>' +
        '<label class="campo"><span>Precio de venta</span><input id="invProdMPrecio" type="number" inputmode="numeric" value="' + num(p.precio) + '"></label>' +
        '<label class="campo"><span>Margen objetivo %</span><input id="invProdMObj" type="number" inputmode="numeric" value="30"></label>' +
        '<label class="campo"><span>IVA %</span><input id="invProdMIva" type="number" inputmode="numeric" value="' + (p.iva != null ? num(p.iva) : 19) + '"></label>' +
      "</div>" +
      '<div class="inv-prod-gauge-caja" id="invProdMGauge"></div>' +
      '<div class="inv-prod-stats inv-prod-stats-2" id="invProdMStats"></div>' +
      '<div class="inv-prod-quick inv-prod-quick-2">' +
        '<button class="btn btn-primario" id="btnInvProdMFijar" type="button">Fijar precio sugerido</button>' +
        '<button class="btn" id="btnInvProdMGuardar" type="button">Guardar costo y precio</button>' +
      "</div>" +
      '<p class="inv-ayuda" id="invProdMNota"></p>';
  }

  function engancharMargen(p) {
    var calc = function () {
      var costo = num(($("invProdMCosto") || {}).value);
      var precio = num(($("invProdMPrecio") || {}).value);
      var obj = Math.max(0, Math.min(95, num(($("invProdMObj") || {}).value) || 30));
      var iva = num(($("invProdMIva") || {}).value);
      var sint = invMargenDe({ costo: costo, precio: precio, stock: num(p.stock), iva: iva });
      var sug = invPrecioObjetivo(costo, obj, iva);
      var g = $("invProdMGauge");
      if (g) g.innerHTML = gaugeSvg(sint.margen, 130);
      var st = $("invProdMStats");
      if (st) {
        st.innerHTML =
          cell("Ganancia/unidad", sint.ganancia == null ? "—" : invClp(sint.ganancia), sint.ganancia != null && sint.ganancia < 0 ? "malo" : "") +
          cell("Utilidad total (stock)", sint.utilidad == null ? "—" : invClp(sint.utilidad)) +
          cell("Markup s/ costo", sint.markup < 0 ? "—" : sint.markup + "%") +
          cell("Precio con IVA", invClp(sint.precio_con_iva)) +
          cell("Para " + obj + "%", invClp(sug), sug > 0 ? "bueno" : "");
      }
      var nota = $("invProdMNota");
      if (nota) {
        nota.textContent = sug > 0 && sug !== Math.round(precio)
          ? "Para llegar a " + obj + " % de margen sobre venta, el precio debería ser " + invClp(sug) + "."
          : invExplicaMargen(sint);
      }
      var fijar = $("btnInvProdMFijar");
      if (fijar) {
        fijar.disabled = !(sug > 0);
        fijar.dataset.precio = String(sug);
      }
    };
    ["invProdMCosto", "invProdMPrecio", "invProdMObj", "invProdMIva"].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener("input", calc);
    });
    calc();
    var bf = $("btnInvProdMFijar");
    if (bf) bf.addEventListener("click", function () {
      invMargenFijar(PROD.codigo, num(bf.dataset.precio));
      setTimeout(refrescar, 700);
    });
    var bg = $("btnInvProdMGuardar");
    if (bg) bg.addEventListener("click", function () {
      var vivo = prod() || p;
      var nuevo = JSON.parse(JSON.stringify(vivo));
      nuevo.costo = num(($("invProdMCosto") || {}).value);
      nuevo.precio = num(($("invProdMPrecio") || {}).value);
      nuevo.iva = Math.round(num(($("invProdMIva") || {}).value));
      invApiTarde("guardar", { producto: nuevo }, { maxMs: 20000 }).then(function (r) {
        if (!r.ok) { toast("No se pudo guardar: " + (r.error || "error"), "error"); return; }
        toast("Costo y precio guardados");
        revision("inventario", "info", "producto editado desde el módulo",
          nuevo.codigo + " · costo " + invClp(nuevo.costo) + " · precio " + invClp(nuevo.precio), 0, "core");
        invRefrescar();
        setTimeout(refrescar, 500);
      });
    });
  }

  /* ── Pestaña Ficha ─────────────────────────────────────────────────────── */

  function tabFicha(p) {
    var f = invFichaDe(p) || {};
    var fila = function (et, val) {
      return '<div class="inv-prod-fila"><span>' + esc(et) + "</span><b>" + val + "</b></div>";
    };
    var free = (f.etiquetas || []).map(function (id) {
      return typeof invFreeEtiqueta === "function" ? invFreeEtiqueta(id) : id;
    });
    return '<div class="inv-prod-fichas">' +
      fila("Código", p.codigo ? esc(p.codigo) : "—") +
      fila("Nombre", esc(p.nombre || "—")) +
      fila("Marca", esc(p.marca || "—")) +
      fila("Categoría", esc(INV_CATEGORIAS[p.categoria] || p.categoria || "—")) +
      fila("Unidad", esc(p.unidad || "—")) +
      fila("Proveedor", esc(p.proveedor || "—")) +
      fila("Precio proveedor", invClp(p.precio_proveedor)) +
      fila("Precio mercado", p.precio_mercado ? invClp(p.precio_mercado) : "—") +
      fila("IVA", num(p.iva != null ? p.iva : 19) + "%") +
      fila("Origen", esc(p.origen || "—")) +
      fila("Sin sincronizar", p.pendiente_sync ? "sí" : "no") +
      (free.length ? fila("Etiquetas free", esc(free.join(", "))) : "") +
      (f.nutriscore ? fila("Nutri-Score", esc(String(f.nutriscore).toUpperCase())) : "") +
      (p.notas ? fila("Notas", esc(p.notas)) : "") +
      "</div>" +
      '<div class="inv-prod-quick inv-prod-quick-2">' +
        '<button class="btn btn-primario" id="btnInvProdEdCompleto" type="button">Editar producto completo</button>' +
        '<button class="btn inv-prod-peligro" id="btnInvProdBorrar" type="button">Borrar</button>' +
      "</div>";
  }

  function engancharFicha(p) {
    var be = $("btnInvProdEdCompleto");
    if (be) be.addEventListener("click", function () {
      invEditorAbrir(invPorCodigo(p.codigo) || p);
    });
    var bb = $("btnInvProdBorrar");
    if (bb) bb.addEventListener("click", function () {
      invBorrar(p.codigo);   // confirma y borra por su cuenta
      setTimeout(function () {
        if (!invPorCodigo(p.codigo)) cerrar();
        else refrescar();
      }, 1000);
    });
  }

  /* ── Cableado único ────────────────────────────────────────────────────── */

  function inicializar() {
    var x = $("btnInvProdCerrar");
    if (x) x.addEventListener("click", cerrar);
    var fondo = $("invProdFondo");
    if (fondo) fondo.addEventListener("click", cerrar);
    var ed = $("btnInvProdEditar");
    if (ed) ed.addEventListener("click", function () {
      var p = prod();
      if (p) invEditorAbrir(p);
    });
    // Pie de acciones siempre visible: da lo mismo la pestaña o cuánto se
    // bajó dentro del módulo; editar y mover stock están a un toque.
    var pieEditar = $("btnInvProdPieEditar");
    if (pieEditar) pieEditar.addEventListener("click", function () {
      var p = prod();
      if (p) invEditorAbrir(p);
    });
    var pieMas = $("btnInvProdPieMas");
    if (pieMas) pieMas.addEventListener("click", function () {
      var p = prod();
      if (p) mover(p, 1, "entrada", "módulo de producto", pieMas);
    });
    var pieMenos = $("btnInvProdPieMenos");
    if (pieMenos) pieMenos.addEventListener("click", function () {
      var p = prod();
      if (p) mover(p, 1, "salida", "módulo de producto", pieMenos);
    });
    var pieBoleta = $("btnInvProdPieBoleta");
    if (pieBoleta) pieBoleta.addEventListener("click", function () {
      var p = prod();
      if (p) invCarritoAgregar(p.codigo);
    });
    document.querySelectorAll("[data-prod-tab]").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.dataset.prodTab); });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializar);
  } else {
    inicializar();
  }

  window.InvProducto = {
    abrir: abrir,
    cerrar: cerrar,
    refrescar: refrescar,
    switchTab: switchTab,
    codigoActual: function () { return PROD.codigo; }
  };
})();