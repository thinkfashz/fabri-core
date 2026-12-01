/* MercaFabrick · rutas reales (rutas.js)
   --------------------------------------------------------------------------
   Motor de rutas abierto y gratuito, sin clave ni registro:

     · Auto   → OSRM (router.project-osrm.org) — datos de OpenStreetMap
     · Bici   → routing.openstreetmap.de/routed-bike
     · A pie  → routing.openstreetmap.de/routed-foot

   Los tres responden con `Access-Control-Allow-Origin: *`, así que la WebView
   puede pedirlos directamente. Devuelven duración REAL (según la red vial de
   OpenStreetMap), no una estimación por distancia en línea recta.

   API:
     MercaRutas.ruta(desde, hasta, perfil) -> Promise<{
       dist,        // metros
       dur,         // segundos
       coords,      // [[lat, lon], ...] polyline decodificada
       pasos,       // [{ tipo, mod, calle, dist, dur }]
       perfil
     }>

   Perfiles: "auto" | "bici" | "pie"
   -------------------------------------------------------------------------- */

(function () {
  "use strict";

  var SERVIDORES = {
    auto: "https://router.project-osrm.org/route/v1/driving",
    bici: "https://routing.openstreetmap.de/routed-bike/route/v1/driving",
    pie: "https://routing.openstreetmap.de/routed-foot/route/v1/driving",
  };

  var NOMBRES = { auto: "Auto", bici: "Bicicleta", pie: "A pie" };

  /* Traduce el maniobra de OSRM a algo que se pueda leer de un vistazo. */
  var TIPOS = {
    depart: "Sal",
    turn: "Gira",
    "new name": "Entra en",
    merge: "Fúndete en",
    "on ramp": "Toma la rampa",
    "off ramp": "Sal por la rampa",
    fork: "Mantente",
    "end of road": "Al final de la calle",
    continue: "Sigue",
    roundabout: "Entra a la rotonda",
    rotary: "Entra a la rotonda",
    "exit roundabout": "Sal de la rotonda",
    "exit rotary": "Sal de la rotonda",
    notification: "Continúa",
  };

  var MODIF = {
    straight: "recto",
    slight: "levemente",
    sharp: "en ángulo",
    left: "a la izquierda",
    right: "a la derecha",
    uturn: "en U",
  };

  /* Decodificador de polyline de Google (formato que devuelve OSRM). */
  function decodificar(str, precision) {
    var factor = Math.pow(10, precision == null ? 5 : precision);
    var idx = 0, lat = 0, lng = 0, out = [];
    while (idx < str.length) {
      var b, shift = 0, res = 0;
      do { b = str.charCodeAt(idx++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      lat += res & 1 ? ~(res >> 1) : res >> 1;
      shift = 0; res = 0;
      do { b = str.charCodeAt(idx++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      lng += res & 1 ? ~(res >> 1) : res >> 1;
      out.push([lat / factor, lng / factor]);
    }
    return out;
  }

  function armarPaso(s) {
    var m = s.maneuver || {};
    var tipo = TIPOS[m.type] || "Sigue";
    var mod = MODIF[m.modifier] || "";
    var calle = s.name || "";
    var texto;
    if (m.type === "depart") texto = calle ? "Sal hacia " + calle : "Sal";
    else if (m.type === "roundabout" || m.type === "rotary") texto = "Entra a la rotonda";
    else if (m.type === "exit roundabout" || m.type === "exit rotary") texto = "Sal de la rotonda";
    else if (!mod) texto = calle ? tipo + " hacia " + calle : tipo;
    else texto = tipo + " " + mod + (calle ? " a " + calle : "");
    return {
      tipo: m.type || "continue",
      mod: m.modifier || "",
      calle: calle,
      texto: texto,
      dist: Number(s.distance) || 0,
      dur: Number(s.duration) || 0,
      lat: m.location ? m.location[1] : null,
      lon: m.location ? m.location[0] : null,
      /* rumbo al entrar al tramo, para girar la flecha de navegación */
      rumbo: Number(m.bearing_after) || 0,
    };
  }

  function ruta(desde, hasta, perfil) {
    perfil = SERVIDORES[perfil] ? perfil : "auto";
    if (!desde || !hasta) return Promise.reject(new Error("sin coordenadas"));
    var a = Number(desde.lon).toFixed(6) + "," + Number(desde.lat).toFixed(6);
    var b = Number(hasta.lon).toFixed(6) + "," + Number(hasta.lat).toFixed(6);
    var url = SERVIDORES[perfil] + "/" + a + ";" + b +
      "?overview=full&geometries=polyline&steps=true&alternatives=false";

    var reloj = new Promise(function (_, mal) {
      setTimeout(function () { mal(new Error("sin respuesta")); }, 12000);
    });

    return Promise.race([
      fetch(url, { mode: "cors", credentials: "omit" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }),
      reloj,
    ]).then(function (d) {
      if (!d || d.code !== "Ok" || !d.routes || !d.routes.length) {
        throw new Error((d && d.code) || "sin ruta");
      }
      var r = d.routes[0];
      var pasos = [];
      (r.legs || []).forEach(function (leg) {
        (leg.steps || []).forEach(function (s) { pasos.push(armarPaso(s)); });
      });
      return {
        dist: Number(r.distance) || 0,
        dur: Number(r.duration) || 0,
        coords: typeof r.geometry === "string" ? decodificar(r.geometry) : [],
        pasos: pasos,
        perfil: perfil,
      };
    });
  }

  /* Etiqueta corta para el selector de modo. */
  function nombre(perfil) { return NOMBRES[perfil] || "Auto"; }

  window.MercaRutas = {
    ruta: ruta,
    nombre: nombre,
    perfiles: ["auto", "bici", "pie"],
    decodificar: decodificar,
  };
})();
