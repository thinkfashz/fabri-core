/* FabrickStore · módulo Producto: detalle (galería, talla, color, cantidad,
   agregar al carrito). Depende de FSEstado, FSU, FSRouter y FSCarrito. */
(function () {
  "use strict";

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var S = window.FSEstado.S;
  var prod = window.FSEstado.prod;
  var esFav = window.FSEstado.esFav;
  var eur = function (n) { return "€" + Number(n || 0).toFixed(2); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  function abrirProducto(id) {
    var p = prod(id);
    if (!p) return;
    S.det = { id: id, cw: 0, talla: "38", cant: 1 };
    pintarDetalle();
    window.FSRouter.ir("producto");
  }
  function pintarDetalle() {
    var d = S.det;
    var p = prod(d.id);
    if (!p) return;
    var cw = p.colorways[d.cw] || p.colorways[0];
    var foto = $("#detFoto");
    foto.style.setProperty("--foto-bg", cw.bg);
    var svgViejo = foto.querySelector("svg");
    if (svgViejo) svgViejo.remove();
    var holder = document.createElement("div");
    holder.innerHTML = FS_ZAPATO(p, d.cw);
    foto.insertBefore(holder.firstChild, $("#detContador"));
    $("#detContador").textContent = (d.cw + 1) + "/" + p.colorways.length;
    $("#detThumbs").innerHTML = p.colorways.map(function (c, i) {
      return '<button type="button" class="fs-det-thumb' + (i === d.cw ? " activo" : "") +
        '" data-cw="' + i + '" style="--foto-bg:' + c.bg + '" aria-label="Color ' + esc(c.nombre) + '">' +
        FS_ZAPATO(p, i) + "</button>";
    }).join("");
    $("#detNombre").textContent = p.nombre;
    $("#detPrecio").textContent = eur(p.precio);
    var llenas = Math.round(p.rating);
    var stars = "";
    for (var i = 0; i < 5; i++) stars += i < llenas ? "★" : "☆";
    $("#detRating").innerHTML = '<span class="fs-estrellas">' + stars + "</span> " +
      p.rating.toFixed(1) + " (" + p.resenas + ")";
    $("#detDesc").textContent = p.desc;
    $("#detTallas").innerHTML = [36, 37, 38, 39, 40, 41, 42, 43].map(function (t) {
      return '<button type="button" role="radio" aria-checked="' + (String(t) === d.talla) +
        '" class="fs-size' + (String(t) === d.talla ? " activo" : "") + '" data-talla="' + t + '">' + t + "</button>";
    }).join("");
    $("#detColorNombre").textContent = cw.nombre;
    $("#detDots").innerHTML = p.colorways.map(function (c, i) {
      return '<button type="button" role="radio" aria-checked="' + (i === d.cw) +
        '" class="fs-det-dot' + (i === d.cw ? " activo" : "") + '" data-cw="' + i +
        '" style="background:' + c.upper + '" aria-label="' + esc(c.nombre) + '"></button>';
    }).join("");
    $("#detCant").textContent = d.cant;
    var favBtn = $("#detFav");
    favBtn.classList.toggle("marcado", esFav(p.id));
    favBtn.style.color = esFav(p.id) ? "var(--error)" : "";
  }


  function enganchar() {
    $("#detVolver").addEventListener("click", function () { window.FSRouter.atras(); });
    $("#detFav").addEventListener("click", function () { if (S.det) window.FSCarrito.toggleFav(S.det.id); });
    $("#detShare").addEventListener("click", function () {
      var p = S.det ? prod(S.det.id) : null;
      var texto = p ? p.nombre + " · " + eur(p.precio) : "FabrickStore";
      if (navigator.share) {
        navigator.share({ title: "FabrickStore", text: texto, url: location.href }).catch(function () {});
      } else {
        window.FSU.toast("Enlace listo para compartir");
      }
    });
    $("#detGuia").addEventListener("click", function () {
      window.FSU.toast("Elige tu talla habitual: el calce es regular, sin horma chica.");
    });
    $("#detMenos").addEventListener("click", function () {
      if (S.det) { S.det.cant = Math.max(1, S.det.cant - 1); pintarDetalle(); }
    });
    $("#detMas").addEventListener("click", function () {
      if (S.det) { S.det.cant = Math.min(9, S.det.cant + 1); pintarDetalle(); }
    });
    $("#detAgregar").addEventListener("click", function () {
      if (!S.det) return;
      var clave = S.det.id + "|" + S.det.talla + "|" + S.det.cw;
      var hallado = false;
      S.cart.forEach(function (x) {
        if (x.clave === clave) { x.qty += S.det.cant; hallado = true; }
      });
      if (!hallado) {
        S.cart.push({ clave: clave, id: S.det.id, talla: S.det.talla, cw: S.det.cw, qty: S.det.cant });
      }
      window.FSEstado.guardarCarrito();
      window.FSCarrito.pintar();
      var p = prod(S.det.id);
      window.FSU.toast("Agregado: " + (p ? p.nombre : "") + " · " + S.det.talla);
      window.FSRouter.ir("carrito");
    });
  }
  window.FSProducto = { abrir: abrirProducto, pintar: pintarDetalle, enganchar: enganchar };
})();
