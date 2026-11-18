/**
 * lighting.js — Modelo de iluminación de Phong.
 *
 *   I = ka·Ia  +  Σ_luces [ kd·Il·máx(N·L, 0)  +  ks·Il·máx(R·V, 0)ⁿ ]
 *
 *   N  normal unitaria de la superficie      L  dirección hacia la luz
 *   V  dirección hacia el observador         R = 2(N·L)N − L  reflexión de L
 *   ka, kd, ks  coeficientes ambiental, difuso y especular del material; n  brillo
 *
 * Las componentes ambiental y difusa toman el color del material; la especular, el color
 * de la luz (el brillo se ve blanco con luz blanca). La luz puntual no se atenúa con la
 * distancia, para que la fórmula sea la misma del marco teórico.
 *
 * El sombreador de renderer3d.js usa exactamente esta fórmula; este módulo la calcula en
 * JavaScript para el paso a paso y para las pruebas.
 */
(function (Geo) {
  'use strict';

  const V3 = Geo.Vec3;

  /** «#ff8800» → { r: 1, g: 0.533, b: 0 } (componentes entre 0 y 1). */
  function hexToRgb(hex) {
    const h = String(hex).replace('#', '');
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255
    };
  }

  /** { r, g, b } entre 0 y 1 → «#rrggbb» (recortando a [0, 1]). */
  function rgbToHex(c) {
    const part = function (v) {
      const n = Math.round(Math.max(0, Math.min(1, v)) * 255);
      return (n < 16 ? '0' : '') + n.toString(16);
    };
    return '#' + part(c.r) + part(c.g) + part(c.b);
  }

  function mulColor(a, b) { return { r: a.r * b.r, g: a.g * b.g, b: a.b * b.b }; }
  function scaleColor(a, k) { return { r: a.r * k, g: a.g * k, b: a.b * k }; }
  function addColor(a, b) { return { r: a.r + b.r, g: a.g + b.g, b: a.b + b.b }; }

  /** Reflexión de L respecto a N: R = 2(N·L)N − L. */
  function reflect(L, N) {
    return V3.sub(V3.scale(N, 2 * V3.dot(N, L)), L);
  }

  /**
   * Dirección hacia el observador. En perspectiva va del punto al ojo; en proyección
   * ortogonal todos los rayos son paralelos y V es la misma en todos los puntos.
   */
  function viewDirection(point, camera) {
    if (camera.projection === 'ortogonal') return V3.normalize(V3.sub(camera.eye, camera.target));
    return V3.normalize(V3.sub(camera.eye, point));
  }

  /**
   * Color de un punto con el modelo de Phong.
   * @param {object} point     posición del punto en el mundo
   * @param {object} normal    normal (se normaliza aquí)
   * @param {object} camera    { projection, eye, target }
   * @param {object} material  { color: '#rrggbb', ka, kd, ks, shininess }
   * @param {object} lights    { ambient, point, directional } (ver state3d.js)
   * @returns {{ color, terms }} color final (sin recortar) y el aporte de cada luz
   */
  function phong(point, normal, camera, material, lights) {
    const N = V3.normalize(normal);
    const V = viewDirection(point, camera);
    const base = hexToRgb(material.color);
    let color = { r: 0, g: 0, b: 0 };
    const terms = [];

    if (lights.ambient.on) {
      const Ia = scaleColor(hexToRgb(lights.ambient.color), lights.ambient.intensity);
      const ambient = scaleColor(mulColor(base, Ia), material.ka);
      color = addColor(color, ambient);
      terms.push({ kind: 'ambiental', ambient: ambient });
    }

    [['puntual', lights.point], ['direccional', lights.directional]].forEach(function (entry) {
      const kind = entry[0], light = entry[1];
      if (!light.on) return;
      const L = kind === 'puntual'
        ? V3.normalize(V3.sub(light.position, point))
        : V3.normalize(V3.scale(light.direction, -1));   // la luz viaja en «direction»
      const Il = scaleColor(hexToRgb(light.color), light.intensity);
      const NdotL = V3.dot(N, L);
      const R = reflect(L, N);
      const RdotV = V3.dot(R, V);
      const diffuseFactor = Math.max(NdotL, 0);
      // Sin luz directa (N·L ≤ 0) tampoco hay brillo especular.
      const specularFactor = NdotL > 0 ? Math.pow(Math.max(RdotV, 0), material.shininess) : 0;
      const diffuse = scaleColor(mulColor(base, Il), material.kd * diffuseFactor);
      const specular = scaleColor(Il, material.ks * specularFactor);
      color = addColor(color, addColor(diffuse, specular));
      terms.push({
        kind: kind, L: L, NdotL: NdotL, R: R, RdotV: RdotV,
        diffuseFactor: diffuseFactor, specularFactor: specularFactor,
        diffuse: diffuse, specular: specular
      });
    });

    return { color: color, N: N, V: V, terms: terms };
  }

  Geo.Lighting = {
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    reflect: reflect,
    viewDirection: viewDirection,
    phong: phong
  };
})(window.Geo = window.Geo || {});
