/* FORGE CORE STOCK · vista «Tienda y CRM» (APK)
   --------------------------------------------------------------------------
   Usa la MISMA clave de 8 caracteres de la tienda que el panel del negocio.
   No hay token nuevo: `/api/inventario` y `/api/mercado` ya la aceptan.

   Qué se puede hacer desde aquí:
     · conectar / probar / desconectar la tienda,
     · crear las tablas que falten en la nube,
     · subir el catálogo del equipo y bajar el publicado,
     · editar nombre, precio y stock de un producto y guardarlo en la nube,
     · ver clientes (CRM) y el estado de la conexión con sus fallos.

   Nada se inventa: si la nube no responde, se dice y el fallo queda listado.
   No usa diálogos del WebView (alert/prompt): todo se edita en la tarjeta. */
(function () {
  "use strict";

  var INV = "https://fabri-api.vercel.app/api/inventario";
  var MER = "https://fabri-api.vercel.app/api/mercado";
  var K = {
    local: "fcore.tienda.local",
    clave: "fcore.tienda.clave",
    fallos: "fcore.tienda.fallos",
    catalogo: "fcore.tienda.catalogo",
    ultimo: "fcore.tienda.ultimo",
    avisados: "fcore.tienda.avisados",
  };
  var TD = {
    sec: "conexion",
    msg: "",
    tipo: "",
    ocupado: false,
    ok: false,
    datos: null,
    disps: [],
    errores: [],
    productos: [],
    clientes: null,
    resumen: null,
    // Pedidos y avisos: viven en la nube (pedidos) y en la Bóveda (avisos).
    pedidos: [],
    nuevos: 0,
    abiertos: 0,
    pedidosVistos: false,
    avisos: null,
    avisosMsg: "",
    avisosTipo: "",
  };

  var $ = function (sel) { return document.querySelector(sel); };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function clp(n) {
    var v = Math.round(Number(n) || 0);
    try { return "$" + new Intl.NumberFormat("es-CL").format(v); }
    catch (e) { return "$" + v; }
  }

  function leer(k, def) {
    try { var v = localStorage.getItem(k); return v == null ? def : v; }
    catch (e) { return def; }
  }
  function guardar(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ }
  }

  function cfg() {
    var local = String(leer(K.local, "") || "").trim();
    var clave = String(leer(K.clave, "") || "").trim();
    // Si la APK se vinculó desde Integración (código «Vincular la APK»), la
    // conexión ya quedó guardada: se reutiliza aquí sin volver a escribirla.
    if (!local || !clave) {
      var l2 = String(leer("fabrick.nube.local", "") || "").trim();
      var c2 = String(leer("fabrick.nube.clave", "") || "").trim();
      if (l2 && c2) {
        if (!local) local = l2;
        if (!clave) clave = c2;
      }
    }
    return local && clave ? { local: local, clave: clave } : null;
  }

  function fallos() {
    try {
      var d = JSON.parse(leer(K.fallos, "[]"));
      return Array.isArray(d) ? d : [];
    } catch (e) { return []; }
  }

  function anotarFallo(txt) {
    var lista = fallos();
    lista.unshift({ ts: Date.now(), texto: String(txt || "fallo sin detalle").slice(0, 220) });
    guardar(K.fallos, JSON.stringify(lista.slice(0, 10)));
  }

  function hace(ts) {
    if (!ts) return "—";
    var min = Math.max(0, Math.round((Date.now() - Number(ts)) / 60000));
    if (min < 1) return "ahora";
    if (min < 60) return "hace " + min + " min";
    var h = Math.round(min / 60);
    if (h < 24) return "hace " + h + " h";
    return "hace " + Math.round(h / 24) + " d";
  }

  function fecha(ts) {
    if (!ts) return "—";
    var d = new Date(ts);
    if (isNaN(d.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat("es-CL", {
        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
      }).format(d);
    } catch (e) { return d.toLocaleString(); }
  }

  /** POST con tiempo límite. Devuelve { ok, status, d } sin lanzar. */
  function api(url, cuerpo) {
    var control = typeof AbortController !== "undefined" ? new AbortController() : null;
    var reloj = setTimeout(function () { if (control) control.abort(); }, 15000);
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: control ? control.signal : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        return { ok: r.ok && d && d.ok !== false, status: r.status, d: d || {} };
      });
    }).catch(function () {
      return { ok: false, status: 0, d: { codigo: "SIN_RED" } };
    }).then(function (res) {
      clearTimeout(reloj);
      return res;
    });
  }

  function motivo(res) {
    var d = res.d || {};
    if (res.status === 0 || d.codigo === "SIN_RED") return "Sin conexión con la nube. Revisa tu red.";
    if (d.codigo === "clave_mala" || res.status === 401) return "La clave no abre esta tienda.";
    if (d.codigo === "local_inexistente") return "Esa tienda no existe en la nube.";
    if (d.codigo === "SIN_BASE") return "La nube no tiene la base configurada.";
    if (d.codigo === "FALTA_CONFIRMAR") return "Confirma la acción.";
    return d.error || ("La nube respondió " + res.status + ".");
  }

  /* ── acciones ─────────────────────────────────────────────────────────── */

  function trabajo(texto, tarea) {
    if (TD.ocupado) return;
    TD.ocupado = true;
    TD.msg = texto;
    TD.tipo = "";
    pintar();
    Promise.resolve().then(tarea).then(function (r) {
      TD.ocupado = false;
      if (r && r.ok) {
        TD.ok = true;
        TD.msg = r.texto || "Listo.";
        TD.tipo = "ok";
        guardar(K.ultimo, String(Date.now()));
      } else {
        TD.ok = false;
        TD.msg = (r && r.texto) || "No se pudo completar.";
        TD.tipo = "mal";
        anotarFallo(TD.msg);
      }
      pintar();
    }).catch(function (e) {
      TD.ocupado = false;
      TD.ok = false;
      TD.msg = (e && e.message) || "Error inesperado.";
      TD.tipo = "mal";
      anotarFallo(TD.msg);
      pintar();
    });
  }

  function conectar() {
    var local = String(($("#tdLocal") || {}).value || "").trim().toLowerCase();
    var clave = String(($("#tdClave") || {}).value || "").trim().toUpperCase();
    if (!local) { TD.msg = "Escribe el identificador de la tienda."; TD.tipo = "mal"; pintar(); return; }
    if (clave.length !== 8) { TD.msg = "La clave tiene 8 caracteres."; TD.tipo = "mal"; pintar(); return; }
    trabajo("Probando la conexión…", function () {
      return api(INV, { accion: "verificar", local_id: local, clave: clave }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        guardar(K.local, local);
        guardar(K.clave, clave);
        guardar(K.ultimo, String(Date.now()));
        return api(INV, { accion: "asegurar" }).then(function (a) {
          return api(MER, { accion: "asegurar" }).then(function (m) {
            var c = (r.d.conexion || {});
            return {
              ok: true,
              texto: "Conectada: " + (c.tienda || local) + " · " + (Number(c.productos) || 0) +
                " productos" + (a.ok && m.ok ? " · tablas listas" : " · revisa las tablas"),
            };
          });
        });
      });
    });
  }

  function probar() {
    var c = cfg();
    if (!c) return;
    trabajo("Probando…", function () {
      return api(INV, { accion: "verificar", local_id: c.local, clave: c.clave }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        var d = r.d.conexion || {};
        TD.datos = d;
        return { ok: true, texto: "Enlace OK · " + (d.tienda || c.local) + " · " + (Number(d.productos) || 0) + " productos" };
      });
    });
  }

  function asegurar() {
    var c = cfg();
    if (!c) return;
    trabajo("Creando tablas en la nube…", function () {
      return api(INV, { accion: "asegurar" }).then(function (a) {
        return api(MER, { accion: "asegurar" }).then(function (m) {
          if (!a.ok || !m.ok) return { ok: false, texto: "No se pudieron crear todas las tablas." };
          return { ok: true, texto: "Tablas listas en inventario y mercado." };
        });
      });
    });
  }

  function estado() {
    var c = cfg();
    if (!c) return;
    trabajo("Leyendo el estado de la nube…", function () {
      return api(MER, { accion: "conexion_estado", local_id: c.local, clave: c.clave }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        TD.datos = r.d.conexion || null;
        TD.disps = Array.isArray(r.d.dispositivos) ? r.d.dispositivos : [];
        TD.errores = Array.isArray(r.d.errores) ? r.d.errores : [];
        return { ok: true, texto: "Estado actualizado." };
      });
    });
  }

  function subir() {
    var c = cfg();
    if (!c) return;
    trabajo("Subiendo el catálogo del equipo…", function () {
      return api(INV, { accion: "subir", local_id: c.local, clave: c.clave, etiqueta: "APK FORGE CORE STOCK", plataforma: "android", version: "0.9.73" })
        .then(function (r) {
          if (!r.ok) return { ok: false, texto: motivo(r) };
          return { ok: true, texto: "Subidos " + (Number(r.d.subidos) || 0) + " productos." };
        });
    });
  }

  function bajar() {
    var c = cfg();
    if (!c) return;
    trabajo("Bajando el catálogo publicado…", function () {
      return api(INV, { accion: "bajar", local_id: c.local, clave: c.clave, limite: 500 }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        var lista = Array.isArray(r.d.productos) ? r.d.productos : [];
        TD.productos = lista.map(function (p) {
          return {
            sku: p.codigo || p.sku || "",
            nombre: p.nombre || "",
            precio: Number(p.precio) || 0,
            stock: Number(p.stock) || 0,
            unidad: p.unidad || "unidad",
          };
        });
        guardar(K.catalogo, JSON.stringify(TD.productos.slice(0, 500)));
        return { ok: true, texto: "Bajados " + TD.productos.length + " productos." };
      });
    });
  }

  function cargarCatalogo() {
    var c = cfg();
    if (!c) return;
    trabajo("Leyendo el catálogo publicado…", function () {
      return api(MER, { accion: "local_ver", local_id: c.local }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        var lista = (r.d.tienda && Array.isArray(r.d.tienda.catalogo)) ? r.d.tienda.catalogo : [];
        TD.productos = lista.map(function (p) {
          return {
            sku: p.sku || p.codigo || "",
            nombre: p.nombre || "",
            precio: Number(p.precio) || 0,
            stock: Number(p.stock) || 0,
            unidad: p.unidad || "unidad",
          };
        });
        guardar(K.catalogo, JSON.stringify(TD.productos.slice(0, 500)));
        return { ok: true, texto: TD.productos.length + " productos publicados." };
      });
    });
  }

  function guardarProducto(sku) {
    var c = cfg();
    if (!c) return;
    var caja = document.querySelector('[data-prod="' + sku + '"]');
    if (!caja) return;
    var nombre = String((caja.querySelector("[data-nombre]") || {}).value || "").trim();
    var precio = Number(String((caja.querySelector("[data-precio]") || {}).value || "0").replace(",", ".")) || 0;
    var stock = parseInt(String((caja.querySelector("[data-stock]") || {}).value || "0"), 10) || 0;
    if (nombre.length < 2) { TD.msg = "El nombre necesita al menos 2 caracteres."; TD.tipo = "mal"; pintar(); return; }
    trabajo("Guardando " + sku + " en la nube…", function () {
      return api(MER, {
        accion: "productos_subir",
        local_id: c.local,
        clave: c.clave,
        productos: [{ sku: sku, nombre: nombre, precio: precio, stock: stock, unidad: "unidad", categoria: "general" }],
      }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        TD.productos = TD.productos.map(function (p) {
          return p.sku === sku ? { sku: sku, nombre: nombre, precio: precio, stock: stock, unidad: p.unidad } : p;
        });
        guardar(K.catalogo, JSON.stringify(TD.productos.slice(0, 500)));
        return { ok: true, texto: "Producto " + sku + " guardado." };
      });
    });
  }

  function cargarClientes() {
    var c = cfg();
    if (!c) return;
    trabajo("Leyendo los clientes…", function () {
      return api(MER, { accion: "clientes_listar", local_id: c.local, clave: c.clave }).then(function (r) {
        if (!r.ok) return { ok: false, texto: motivo(r) };
        TD.clientes = Array.isArray(r.d.clientes) ? r.d.clientes : [];
        TD.resumen = r.d.resumen || null;
        return { ok: true, texto: TD.clientes.length + " clientes." };
      });
    });
  }

  function desconectar() {
    guardar(K.local, "");
    guardar(K.clave, "");
    TD.datos = null; TD.disps = []; TD.errores = [];
    TD.productos = []; TD.clientes = null; TD.resumen = null;
    TD.msg = "Tienda desconectada en este equipo. El catálogo local se conserva.";
    TD.tipo = "";
    TD.ok = false;
    pintar();
  }

  /* ── pintado ──────────────────────────────────────────────────────────── */

  function aviso() {
    if (!TD.msg) return "";
    return '<p class="td-msg" data-tipo="' + esc(TD.tipo) + '" role="status">' + esc(TD.msg) + "</p>";
  }

  function cardConexion() {
    var c = cfg();
    if (!c) {
      return '<div class="td-card">' +
        "<h3>Conectar con mi tienda</h3>" +
        '<p class="td-nota">El identificador y la clave están en el panel del negocio → Conexión. ' +
          "La clave se guarda solo en este equipo.</p>" +
        '<label class="td-campo"><span>Identificador</span>' +
          '<input id="tdLocal" type="text" autocomplete="off" spellcheck="false" placeholder="mi-tienda"></label>' +
        '<label class="td-campo"><span>Clave (8 caracteres)</span>' +
          '<input id="tdClave" type="password" autocomplete="off" maxlength="8" placeholder="ABCD1234"></label>' +
        '<div class="td-fila"><button class="td-btn td-btn--pri" data-acc="conectar"' +
          (TD.ocupado ? " disabled" : "") + ">Conectar y probar</button></div>" +
        aviso() +
      "</div>";
    }
    var d = TD.datos || {};
    var filas = [
      ["Tienda", esc(d.tienda || c.local)],
      ["Identificador", esc(c.local)],
      ["Publicada", d.activo === false ? "no" : "sí"],
      ["Plan", esc(d.plan || "—")],
      ["Productos en la nube", String(Number(d.productos) || 0)],
      ["Última sincronización", d.ultima_nube ? esc(fecha(d.ultima_nube)) : "—"],
      ["Dispositivos", String(TD.disps.length)],
    ];
    var listaFallos = fallos().slice(0, 3).map(function (f) {
      return '<li class="td-fallo">' + esc(hace(f.ts)) + " · " + esc(f.texto) + "</li>";
    }).join("");
    return '<div class="td-card">' +
      "<h3>Conexión</h3>" +
      '<div class="td-datos">' + filas.map(function (f) {
        return '<div class="td-dato"><span>' + f[0] + "</span><b>" + f[1] + "</b></div>";
      }).join("") + "</div>" +
      '<div class="td-fila">' +
        '<button class="td-btn" data-acc="probar"' + (TD.ocupado ? " disabled" : "") + ">Probar</button>" +
        '<button class="td-btn" data-acc="estado"' + (TD.ocupado ? " disabled" : "") + ">Estado</button>" +
        '<button class="td-btn" data-acc="asegurar"' + (TD.ocupado ? " disabled" : "") + ">Asegurar tablas</button>" +
        '<button class="td-btn" data-acc="subir"' + (TD.ocupado ? " disabled" : "") + ">Subir catálogo</button>" +
        '<button class="td-btn" data-acc="bajar"' + (TD.ocupado ? " disabled" : "") + ">Bajar catálogo</button>" +
        '<button class="td-btn" data-acc="desconectar"' + (TD.ocupado ? " disabled" : "") + ">Desconectar</button>" +
      "</div>" +
      aviso() +
      (listaFallos ? '<p class="td-nota">Últimos fallos</p><ul class="td-fallos">' + listaFallos + "</ul>" : "") +
      '<p class="td-nota">La misma clave de 8 caracteres del panel. Si la pierdes, genera una nueva allí ' +
        "y vuelve a conectar este equipo.</p>" +
    "</div>";
  }

  function cardProductos() {
    if (!cfg()) return "";
    var lista = TD.productos.length
      ? '<div class="td-lista">' + TD.productos.map(function (p) {
          return '<div class="td-item" data-prod="' + esc(p.sku) + '">' +
            '<div class="td-item__cab"><span class="td-item__nombre">' + esc(p.nombre) + "</span>" +
              '<span class="td-item__meta">' + esc(p.sku) + "</span></div>" +
            '<div class="td-item__editar">' +
              '<label class="td-campo"><span>Nombre</span><input data-nombre type="text" value="' + esc(p.nombre) + '"></label>' +
              '<label class="td-campo"><span>Precio (CLP)</span><input data-precio type="number" inputmode="numeric" value="' + esc(p.precio) + '"></label>' +
              '<label class="td-campo"><span>Stock</span><input data-stock type="number" inputmode="numeric" value="' + esc(p.stock) + '"></label>' +
              '<div class="td-fila"><button class="td-btn td-btn--pri" data-acc="guardar" data-sku="' + esc(p.sku) + '"' +
                (TD.ocupado ? " disabled" : "") + ">Guardar en la nube</button></div>" +
            "</div>" +
          "</div>";
        }).join("") + "</div>"
      : '<div class="td-vacio"><b>Sin productos cargados</b><br>Pulsa «Leer catálogo» para bajar el que está publicado.</div>';
    return '<div class="td-card">' +
      "<h3>Productos publicados</h3>" +
      '<div class="td-fila">' +
        '<button class="td-btn td-btn--pri" data-acc="catalogo"' + (TD.ocupado ? " disabled" : "") + ">Leer catálogo</button>" +
        '<button class="td-btn" data-acc="bajar"' + (TD.ocupado ? " disabled" : "") + ">Bajar al equipo</button>" +
      "</div>" +
      aviso() +
      lista +
      '<p class="td-nota">Lo que guardes aquí es lo que ve el comprador en la tienda. El stock 0 marca agotado.</p>' +
    "</div>";
  }

  function cardClientes() {
    if (!cfg()) return "";
    var r = TD.resumen || null;
    var kpis = r
      ? '<div class="td-kpis">' +
          '<div class="td-kpi"><span>Clientes</span><b>' + (Number(r.total) || 0) + "</b></div>" +
          '<div class="td-kpi"><span>Recurrentes</span><b>' + (Number(r.recurrentes) || 0) + "</b></div>" +
          '<div class="td-kpi"><span>Con cuenta</span><b>' + (Number(r.con_cuenta) || 0) + "</b></div>" +
          '<div class="td-kpi"><span>Gasto</span><b>' + clp(r.gastado) + "</b></div>" +
        "</div>"
      : "";
    var lista = (TD.clientes && TD.clientes.length)
      ? '<div class="td-lista">' + TD.clientes.map(function (c) {
          return '<div class="td-item">' +
            '<div class="td-item__cab"><span class="td-item__nombre">' + esc(c.nombre) + "</span>" +
              '<span class="td-item__etq" data-seg="' + esc(c.segmento) + '">' + esc(c.segmento || "—") + "</span></div>" +
            '<span class="td-item__meta">' + esc(c.telefono || "sin teléfono") + " · " +
              (Number(c.pedidos) || 0) + " pedidos · " + clp(c.gastado) + " · " + esc(hace(c.ultimo)) + "</span>" +
          "</div>";
        }).join("") + "</div>"
      : '<div class="td-vacio" style="margin-top:10px"><b>Todavía no hay clientes</b><br>Aparecen cuando entra el primer pedido.</div>';
    return '<div class="td-card">' +
      "<h3>Clientes</h3>" +
      '<div class="td-fila"><button class="td-btn td-btn--pri" data-acc="clientes"' +
        (TD.ocupado ? " disabled" : "") + ">Actualizar clientes</button></div>" +
      aviso() + kpis + lista +
      '<p class="td-nota">Datos de la nube: el teléfono llega enmascarado y no se puede ver completo desde aquí.</p>' +
    "</div>";
  }

  /* ── pedidos ──────────────────────────────────────────────────────────── */

  var ETIQUETA = {
    nuevo: "nuevo", visto: "en preparación", listo: "listo",
    entregado: "entregado", cancelado: "cancelado",
  };

  /** Los pedidos ya avisados se recuerdan para no repetir el SMS/correo. */
  function avisados() {
    try {
      var a = JSON.parse(leer(K.avisados, "{}") || "{}");
      return a && typeof a === "object" ? a : {};
    } catch (e) { return {}; }
  }
  function marcarAvisado(codigo) {
    try {
      var a = avisados();
      a[codigo] = Date.now();
      var claves = Object.keys(a);
      if (claves.length > 400) {
        claves.sort(function (x, y) { return a[x] - a[y]; });
        for (var i = 0; i < claves.length - 400; i++) delete a[claves[i]];
      }
      guardar(K.avisados, JSON.stringify(a));
    } catch (e) { /* modo privado */ }
  }

  function cargarPedidos() {
    var c = cfg();
    if (!c) return;
    trabajo("Leyendo los pedidos…", function () {
      return api(MER, { accion: "pedidos_listar", local_id: c.local, clave: c.clave, limite: 60 })
        .then(function (r) {
          if (!r.ok) return { ok: false, texto: motivo(r) };
          TD.pedidos = Array.isArray(r.d.pedidos) ? r.d.pedidos : [];
          TD.nuevos = Number(r.d.nuevos) || 0;
          TD.abiertos = Number(r.d.abiertos) || 0;
          TD.pedidosVistos = true;
          return { ok: true, texto: TD.pedidos.length + " pedidos · " + TD.nuevos + " nuevos." };
        });
    });
  }

  /** Avisa los pedidos nuevos por los canales activos (una sola vez cada uno). */
  function avisarNuevos() {
    var c = cfg();
    if (!c || !TD.pedidos.length) {
      TD.avisosMsg = "Primero actualiza los pedidos.";
      TD.avisosTipo = "mal";
      pintar();
      return;
    }
    var ya = avisados();
    var pendientes = TD.pedidos.filter(function (p) {
      return p.estado === "nuevo" && !ya[p.codigo];
    });
    if (!pendientes.length) {
      TD.avisosMsg = "No hay pedidos nuevos sin avisar.";
      TD.avisosTipo = "ok";
      pintar();
      return;
    }
    pendientes.forEach(function (p) {
      nativo("avisarPedido", ["creado", JSON.stringify(p), TD.datos && TD.datos.tienda]);
      marcarAvisado(p.codigo);
    });
    TD.avisosMsg = "Avisando " + pendientes.length + " pedido(s) nuevo(s)…";
    TD.avisosTipo = "";
    pintar();
  }

  /** Texto para el comprador, igual al de los avisos automáticos. */
  function textoPedido(p) {
    var tienda = (TD.datos && TD.datos.tienda) || "la tienda";
    var codigo = p.codigo || "(sin código)";
    var total = clp(p.total);
    var est = String(p.estado || "nuevo");
    if (est === "nuevo" || est === "visto") {
      return "Hola " + (p.cliente || "") + ", recibimos tu pedido " + codigo + " en " + tienda +
        " por " + total + ". Te avisamos cuando esté listo.";
    }
    if (est === "listo") {
      return "Hola " + (p.cliente || "") + ", tu pedido " + codigo + " de " + tienda +
        " está listo. Muestra tu código de entrega al recibirlo.";
    }
    if (est === "entregado") {
      return "Pedido " + codigo + " entregado. ¡Gracias por comprar en " + tienda + "!";
    }
    if (est === "cancelado") {
      return "Tu pedido " + codigo + " de " + tienda + " fue cancelado. Si tienes dudas, escríbenos.";
    }
    return "Pedido " + codigo + " de " + tienda + ": " + est + ".";
  }

  /** SMS sin saldo: WhatsApp usa datos y abre la conversación con el texto listo. */
  function abrirWhatsApp(p) {
    var r = nativo("abrirWhatsApp", [p.telefono, textoPedido(p)]);
    TD.avisosMsg = r && r.ok ? "WhatsApp abierto: pulsa enviar." : ("No se pudo abrir WhatsApp: " + ((r && r.error) || "sin teléfono"));
    TD.avisosTipo = r && r.ok ? "ok" : "mal";
    pintar();
  }

  function moverPedido(id, estado) {    var c = cfg();
    if (!c) return;
    var cuerpo = { accion: "pedido_estado", local_id: c.local, clave: c.clave, pedido_id: id, estado: estado };
    if (estado === "entregado") {
      var campo = document.querySelector('[data-clave="' + id + '"]');
      var clave = campo ? String(campo.value || "").replace(/\D/g, "") : "";
      if (clave) cuerpo.clave_entrega = clave;
    }
    trabajo("Moviendo el pedido a " + (ETIQUETA[estado] || estado) + "…", function () {
      return api(MER, cuerpo).then(function (r) {
        if (!r.ok) {
          var d = r.d || {};
          if (d.codigo === "CLAVE_ENTREGA") return { ok: false, texto: d.error || "Falta el código de entrega." };
          return { ok: false, texto: motivo(r) };
        }
        var p = null;
        TD.pedidos.forEach(function (x) { if (x.id === id) { p = x; x.estado = estado; } });
        if (p && (estado === "listo" || estado === "entregado" || estado === "cancelado")) {
          nativo("avisarPedido", [estado, JSON.stringify(p), TD.datos && TD.datos.tienda]);
          if (estado === "entregado" || estado === "cancelado") marcarAvisado(p.codigo);
        }
        TD.nuevos = TD.pedidos.filter(function (x) { return x.estado === "nuevo"; }).length;
        return { ok: true, texto: "Pedido " + (p ? p.codigo : "") + " → " + (ETIQUETA[estado] || estado) + "." };
      });
    });
  }

  function cardPedidos() {
    if (!cfg()) return "";
    var lista = TD.pedidos.length
      ? '<div class="td-lista">' + TD.pedidos.map(function (p) {
          var id = esc(p.id);
          var estado = String(p.estado || "nuevo");
          var quien = p.cliente || "Cliente";
          var tel = p.telefono ? " · " + esc(p.telefono) : "";
          var mail = p.cliente_email ? " · " + esc(p.cliente_email) : "";
          var clave = p.requiere_clave
            ? '<label class="td-campo td-clave"><span>Código de entrega (4 dígitos)</span>' +
              '<input data-clave="' + id + '" type="text" inputmode="numeric" maxlength="4" placeholder="0000"></label>'
            : "";
          var acciones = [];
          if (estado === "nuevo") acciones.push('<button class="td-btn" data-ped="' + id + '" data-est="visto"' + (TD.ocupado ? " disabled" : "") + ">En preparación</button>");
          if (estado === "nuevo" || estado === "visto") acciones.push('<button class="td-btn td-btn--pri" data-ped="' + id + '" data-est="listo"' + (TD.ocupado ? " disabled" : "") + ">Listo</button>");
          if (estado !== "entregado" && estado !== "cancelado") {
            acciones.push('<button class="td-btn" data-ped="' + id + '" data-est="entregado"' + (TD.ocupado ? " disabled" : "") + ">Entregar</button>");
            acciones.push('<button class="td-btn" data-ped="' + id + '" data-est="cancelado"' + (TD.ocupado ? " disabled" : "") + ">Cancelar</button>");
          }
          if (p.telefono) {
            acciones.push('<button class="td-btn" data-wa="' + id + '">WhatsApp (gratis)</button>');
          }
          return '<div class="td-item">' +
            '<div class="td-item__cab"><span class="td-item__nombre">' + esc(p.codigo || "(sin código)") + "</span>" +
              '<span class="td-item__etq" data-estado="' + esc(estado) + '">' + esc(ETIQUETA[estado] || estado) + "</span></div>" +
            '<span class="td-item__meta">' + esc(quien) + tel + mail + " · " + clp(p.total) +
              " · " + esc(hace(new Date(p.creado || Date.now()).getTime())) + "</span>" +
            '<span class="td-item__meta">' + esc(p.entrega === "delivery" ? "despacho" : "retiro") +
              (p.direccion ? " · " + esc(p.direccion) : "") + "</span>" +
            (p.nota ? '<span class="td-item__meta">Nota: ' + esc(p.nota) + "</span>" : "") +
            clave +
            (acciones.length ? '<div class="td-fila">' + acciones.join("") + "</div>" : "") +
          "</div>";
        }).join("") + "</div>"
      : '<div class="td-vacio"><b>Sin pedidos cargados</b><br>Pulsa «Actualizar pedidos» para leerlos de la nube.</div>';
    return '<div class="td-card">' +
      "<h3>Pedidos</h3>" +
      '<div class="td-kpis">' +
        '<div class="td-kpi"><span>Nuevos</span><b>' + TD.nuevos + "</b></div>" +
        '<div class="td-kpi"><span>Abiertos</span><b>' + TD.abiertos + "</b></div>" +
        '<div class="td-kpi"><span>Listados</span><b>' + TD.pedidos.length + "</b></div>" +
      "</div>" +
      '<div class="td-fila">' +
        '<button class="td-btn td-btn--pri" data-acc="pedidos"' + (TD.ocupado ? " disabled" : "") + ">Actualizar pedidos</button>" +
        '<button class="td-btn" data-acc="avisarNuevos"' + (TD.ocupado ? " disabled" : "") + ">Revisar nuevos y avisar</button>" +
      "</div>" +
      aviso() +
      lista +
      '<p class="td-nota">Entregar exige el código de 4 dígitos que ve el comprador; sin él no se cierra el pedido.</p>' +
    "</div>";
  }

  /* ── avisos ───────────────────────────────────────────────────────────── */

  /** Llama al puente Java sin romper la vista si la APK es vieja. */
  function nativo(op, args) {
    try {
      if (!window.FabrickNative || typeof window.FabrickNative[op] !== "function") {
        return { ok: false, error: "esta versión de la app no trae avisos" };
      }
      var r = window.FabrickNative[op].apply(window.FabrickNative, args || []);
      return JSON.parse(r || "{}");
    } catch (e) {
      return { ok: false, error: (e && e.message) || "puente sin respuesta" };
    }
  }

  function leerAvisos() {
    var r = nativo("avisosEstado", []);
    if (r && r.ok) TD.avisos = r;
    else if (!TD.avisos) TD.avisos = { ok: false, sms: false, correo: false, webhook: false };
    return TD.avisos;
  }

  /** Guarda lo que esté escrito en el formulario de avisos. */
  function guardarAvisos() {
    var campo = function (id) { var e = document.getElementById(id); return e ? String(e.value || "").trim() : ""; };
    var marca = function (id) { var e = document.getElementById(id); return !!(e && e.checked); };
    var entrada = {
      sms: marca("avSms"),
      correo: marca("avCorreo"),
      webhook: marca("avWebhook"),
      host: campo("avHost"),
      puerto: Number(campo("avPuerto")) || 465,
      ssl: !document.getElementById("avStartTls") || !document.getElementById("avStartTls").checked,
      usuario: campo("avUsuario"),
      de: campo("avDe"),
      hook: campo("avHook"),
      tienda: campo("avTienda") || (TD.datos && TD.datos.tienda) || "",
      clave: campo("avClave"),
      secreto: campo("avSecreto"),
    };
    var r = nativo("avisosGuardar", [JSON.stringify(entrada)]);
    if (r && r.ok) {
      TD.avisos = r;
      TD.avisosMsg = r.guardado ? "Avisos guardados en este equipo (cifrados)." : "Sin cambios.";
      TD.avisosTipo = "ok";
    } else {
      TD.avisosMsg = "No se pudo guardar: " + ((r && r.error) || "error del puente");
      TD.avisosTipo = "mal";
    }
    pintar();
  }

  function probarAviso(canal) {
    var destino = "";
    if (canal === "sms") destino = String(($("#avSmsTel") || {}).value || "").trim();
    if (canal === "correo") destino = String(($("#avCorreoPara") || {}).value || "").trim();
    TD.avisosMsg = "Probando " + canal + "…";
    TD.avisosTipo = "";
    pintar();
    nativo("avisosProbar", [canal, destino]);
  }

  function cardAvisos() {
    var a = TD.avisos || leerAvisos() || {};
    var sinPuente = a && a.ok === false && a.error;
    var siClave = a.tieneClave ? "guardada" : "sin guardar";
    var siSecreto = a.tieneSecreto ? "guardado" : "sin guardar";
    var permiso = a.permisoSms ? "concedido" : "pendiente";
    var marca = function (id, on, texto) {
      return '<label class="td-check"><input id="' + id + '" type="checkbox"' + (on ? " checked" : "") + "> " + esc(texto) + "</label>";
    };
    return '<div class="td-card">' +
      "<h3>Avisos del pedido</h3>" +
      '<p class="td-nota">Salen de este teléfono, sin nube de por medio. Se guardan cifrados en la Bóveda del equipo.</p>' +
      (sinPuente ? '<p class="td-msg" data-tipo="mal">' + esc(a.error) + "</p>" : "") +
      '<div class="td-datos">' +
        '<div class="td-dato"><span>Permiso de SMS</span><b>' + esc(permiso) + "</b></div>" +
        '<div class="td-dato"><span>Clave SMTP</span><b>' + esc(siClave) + "</b></div>" +
        '<div class="td-dato"><span>Secreto del webhook</span><b>' + esc(siSecreto) + "</b></div>" +
      "</div>" +

      '<h4 class="td-sub">SMS</h4>' +
      marca("avSms", a.sms, "Avisar por SMS al teléfono del pedido") +
      (a.permisoSms ? "" : '<div class="td-fila"><button class="td-btn" data-acc="permisoSms">Pedir permiso de SMS</button></div>') +
      '<label class="td-campo"><span>Teléfono de prueba</span>' +
        '<input id="avSmsTel" type="tel" inputmode="tel" placeholder="+56912345678"></label>' +
      '<div class="td-fila"><button class="td-btn" data-acc="probarSms">Probar SMS</button></div>' +

      '<h4 class="td-sub">Correo (SMTP del dueño)</h4>' +
      marca("avCorreo", a.correo, "Avisar por correo a la dirección del pedido") +
      '<div class="td-campo"><span>Servidor SMTP</span><input id="avHost" type="text" autocomplete="off" placeholder="smtp.gmail.com" value="' + esc(a.host || "") + '"></div>' +
      '<div class="td-campo"><span>Puerto</span><input id="avPuerto" type="number" inputmode="numeric" value="' + esc(a.puerto || 465) + '"></div>' +
      '<label class="td-check"><input id="avStartTls" type="checkbox"' + (a.ssl === false ? " checked" : "") + "> Usar STARTTLS (587) en vez de SSL (465)</label>" +
      '<div class="td-campo"><span>Usuario</span><input id="avUsuario" type="text" autocomplete="off" placeholder="tienda@gmail.com" value="' + esc(a.usuario || "") + '"></div>' +
      '<div class="td-campo"><span>Remitente</span><input id="avDe" type="text" autocomplete="off" placeholder="Tienda &lt;tienda@gmail.com&gt;" value="' + esc(a.de || "") + '"></div>' +
      '<div class="td-campo"><span>Contraseña de aplicación (' + esc(siClave) + ')</span>' +
        '<input id="avClave" type="password" autocomplete="off" placeholder="déjala vacía para conservarla"></div>' +
      '<div class="td-campo"><span>Correo de prueba</span><input id="avCorreoPara" type="email" inputmode="email" placeholder="tu@correo.cl"></div>' +
      '<div class="td-fila"><button class="td-btn" data-acc="probarCorreo">Probar correo</button></div>' +

      '<h4 class="td-sub">Webhook firmado</h4>' +
      marca("avWebhook", a.webhook, "Enviar los pedidos a una URL propia") +
      '<div class="td-campo"><span>URL (https)</span><input id="avHook" type="url" autocomplete="off" placeholder="https://mi-sistema.cl/hook" value="' + esc(a.hook || "") + '"></div>' +
      '<div class="td-campo"><span>Secreto HMAC (' + esc(siSecreto) + ')</span>' +
        '<input id="avSecreto" type="password" autocomplete="off" placeholder="déjalo vacío para conservarlo"></div>' +
      '<div class="td-fila"><button class="td-btn" data-acc="probarWebhook">Probar webhook</button></div>' +

      '<div class="td-campo"><span>Nombre de la tienda (para los textos)</span>' +
        '<input id="avTienda" type="text" value="' + esc(a.tienda || (TD.datos && TD.datos.tienda) || "") + '"></div>' +
      '<div class="td-fila"><button class="td-btn td-btn--pri" data-acc="guardarAvisos"' + (TD.ocupado ? " disabled" : "") + ">Guardar avisos</button></div>" +
      (TD.avisosMsg ? '<p class="td-msg" data-tipo="' + esc(TD.avisosTipo) + '">' + esc(TD.avisosMsg) + "</p>" : "") +
      '<p class="td-nota">¿Sin saldo? El SMS no sale (lo cobra la operadora). Usa el correo, que va por WiFi, o el botón «WhatsApp (gratis)» de cada pedido.</p>' +
      '<p class="td-nota">El webhook va firmado con X-Fabrick-Firma (t=…,v1=…). El receptor debe comparar el HMAC-SHA256 de «t.cuerpo».</p>' +
    "</div>";
  }

  function pintar() {
    var caja = $("#tdApp");
    if (!caja) return;
    var c = cfg();
    var ok = c && TD.ok;
    var est = !c ? "sin tienda" : (ok ? "conectado" : "revisar");
    var html =
      '<div class="td-cab">' +
        "<div><h2>Tienda y CRM</h2>" +
          "<p>Conecta esta app con tu tienda, sincroniza el catálogo y mira tus clientes.</p></div>" +
        '<span class="td-estado" data-ok="' + (ok ? "si" : (c ? "no" : "")) + '">' + esc(est) + "</span>" +
      "</div>";
    if (c) {
      var TABS = [["conexion", "Conexión"], ["pedidos", "Pedidos"], ["productos", "Productos"],
        ["clientes", "Clientes"], ["avisos", "Avisos"]];
      html += '<div class="td-tabs" role="tablist">' +
        TABS.map(function (t) {
          var etq = t[1];
          if (t[0] === "pedidos" && TD.nuevos > 0) etq += " (" + TD.nuevos + ")";
          return '<button class="td-tab" role="tab" data-sec="' + t[0] + '" aria-selected="' +
            (TD.sec === t[0] ? "true" : "false") + '">' + etq + "</button>";
        }).join("") + "</div>";
      if (TD.sec === "pedidos") html += cardPedidos();
      else if (TD.sec === "productos") html += cardProductos();
      else if (TD.sec === "clientes") html += cardClientes();
      else if (TD.sec === "avisos") html += cardAvisos();
      else html += cardConexion();
    } else {
      html += cardConexion();
    }
    caja.innerHTML = html;
  }

  /* ── eventos ──────────────────────────────────────────────────────────── */

  function enganchar() {
    var caja = $("#tdApp");
    if (!caja || caja.dataset.listo === "1") return;
    caja.dataset.listo = "1";
    caja.addEventListener("click", function (e) {
      var tab = e.target.closest ? e.target.closest("[data-sec]") : null;
      if (tab) { TD.sec = tab.dataset.sec; pintar(); return; }
      var b = e.target.closest ? e.target.closest("[data-acc]") : null;
      if (b && !b.disabled) {
        var acc = b.dataset.acc;
        if (acc === "conectar") conectar();
        else if (acc === "probar") probar();
        else if (acc === "estado") estado();
        else if (acc === "asegurar") asegurar();
        else if (acc === "subir") subir();
        else if (acc === "bajar") bajar();
        else if (acc === "catalogo") cargarCatalogo();
        else if (acc === "clientes") cargarClientes();
        else if (acc === "desconectar") desconectar();
        else if (acc === "guardar") guardarProducto(b.dataset.sku);
        else if (acc === "pedidos") cargarPedidos();
        else if (acc === "avisarNuevos") avisarNuevos();
        else if (acc === "guardarAvisos") guardarAvisos();
        else if (acc === "probarSms") probarAviso("sms");
        else if (acc === "probarCorreo") probarAviso("correo");
        else if (acc === "probarWebhook") probarAviso("webhook");
        else if (acc === "permisoSms") { nativo("avisosPermisoSms", []); }
        return;
      }
      var ped = e.target.closest ? e.target.closest("[data-ped]") : null;
      if (ped && !ped.disabled) moverPedido(ped.dataset.ped, ped.dataset.est);
      var wa = e.target.closest ? e.target.closest("[data-wa]") : null;
      if (wa) {
        var p = null;
        TD.pedidos.forEach(function (x) { if (x.id === wa.dataset.wa) p = x; });
        if (p) abrirWhatsApp(p);
      }
    });
  }

  /* Resultados de los avisos: el puente Java confirma por estos ganchos. */
  window.FabriAvisos = {
    resultado: function (r) {
      TD.avisosMsg = r && r.detalle ? (r.ok ? "✓ " : "✗ ") + r.detalle : "Sin respuesta del canal.";
      TD.avisosTipo = r && r.ok ? "ok" : "mal";
      pintar();
    },
    avisado: function (r) {
      if (r && r.resumen) {
        TD.avisosMsg = "Pedido " + (r.codigo || "") + ": " + r.resumen;
        TD.avisosTipo = "ok";
        pintar();
      }
    },
    permisoSms: function (concedido) {
      TD.avisosMsg = concedido ? "Permiso de SMS concedido. Vuelve a probar." : "Permiso de SMS denegado.";
      TD.avisosTipo = concedido ? "ok" : "mal";
      leerAvisos();
      pintar();
    },
  };

  /* Carga inicial: si el equipo ya tiene catálogo guardado, se muestra al
     entrar a Productos sin volver a pedirlo. */
  window.tiendaIniciar = function () {
    if (!TD.productos.length) {
      try {
        var g = JSON.parse(leer(K.catalogo, "[]"));
        if (Array.isArray(g)) TD.productos = g;
      } catch (e) { /* sin respaldo */ }
    }
    if (cfg()) {
      leerAvisos();
      if (!TD.pedidosVistos) cargarPedidos();
    }
    pintar();
    enganchar();
    if (cfg()) estado();
  };
})();
