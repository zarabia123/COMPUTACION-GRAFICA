/**
 * camera.js — Cámara virtual: matriz de vista, proyecciones y paso a la pantalla.
 *
 * Pipeline de un vértice (cada flecha es un producto de matrices 4×4):
 *   modelo P → mundo P′ = M·P → cámara V·P′ → recorte P_c = Proy·V·P′
 *   → coordenadas normalizadas (NDC) P_c / w → píxeles de la pantalla
 *
 * Convención de OpenGL/WebGL (la misma de Three.js): la cámara mira hacia −z en su propio
 * sistema y las NDC van de −1 a 1 en los tres ejes.
 */
(function (Geo) {
  'use strict';

  const V3 = Geo.Vec3;
  const toRadians = Geo.Transforms.toRadians;

  /**
   * Matriz de vista V (lookAt): lleva el mundo al sistema de la cámara.
   *   f = dirección de la mirada, s = derecha, u = arriba de la cámara
   *   V = [ s  −s·eye ;  u  −u·eye ;  −f  f·eye ;  0 0 0 1 ]
   * Si la mirada es casi paralela a «up» (mirar justo desde arriba), se usa otro «up».
   */
  function lookAt(eye, target, up) {
    const f = V3.normalize(V3.sub(target, eye));
    let upv = up || { x: 0, y: 1, z: 0 };
    if (V3.length(V3.cross(f, upv)) < 1e-6) upv = { x: 0, y: 0, z: -1 };
    const s = V3.normalize(V3.cross(f, upv));
    const u = V3.cross(s, f);
    return [
      [ s.x,  s.y,  s.z, -V3.dot(s, eye)],
      [ u.x,  u.y,  u.z, -V3.dot(u, eye)],
      [-f.x, -f.y, -f.z,  V3.dot(f, eye)],
      [   0,    0,    0,  1]
    ];
  }

  /**
   * Proyección en perspectiva (campo de visión vertical fov, en grados).
   *   g = 1 / tan(fov/2)
   *   [ g/aspecto 0 0 0 ; 0 g 0 0 ; 0 0 (l+c)/(c−l) 2·l·c/(c−l) ; 0 0 −1 0 ]   (c = cerca, l = lejos)
   * La fila [0 0 −1 0] copia −z en w: al dividir entre w, lo lejano se ve más pequeño.
   */
  function perspective(fovDeg, aspect, near, far) {
    const g = 1 / Math.tan(toRadians(fovDeg) / 2);
    return [
      [g / aspect, 0, 0, 0],
      [0, g, 0, 0],
      [0, 0, (far + near) / (near - far), 2 * far * near / (near - far)],
      [0, 0, -1, 0]
    ];
  }

  /**
   * Proyección ortogonal: una caja de ancho 2·h·aspecto y alto 2·h se lleva al cubo [−1, 1]³.
   * w queda en 1: el tamaño no depende de la distancia y las paralelas siguen paralelas.
   */
  function orthographic(halfHeight, aspect, near, far) {
    const t = halfHeight, r = halfHeight * aspect;
    return [
      [1 / r, 0, 0, 0],
      [0, 1 / t, 0, 0],
      [0, 0, -2 / (far - near), -(far + near) / (far - near)],
      [0, 0, 0, 1]
    ];
  }

  /**
   * Matrices de la cámara de la escena.
   * @param {object} cam     { projection: 'perspectiva' | 'ortogonal', eye, target, fov, orthoHeight, near, far }
   * @param {number} aspect  ancho / alto de la vista
   * @returns {{ view, projection, viewProjection }}
   */
  function matrices(cam, aspect) {
    const view = lookAt(cam.eye, cam.target);
    const projection = cam.projection === 'ortogonal'
      ? orthographic(cam.orthoHeight, aspect, cam.near, cam.far)
      : perspective(cam.fov, aspect, cam.near, cam.far);
    return { view: view, projection: projection, viewProjection: Geo.Matrix4.multiply(projection, view) };
  }

  /**
   * Lleva un punto del mundo a píxeles: P_c = PV·[x, y, z, 1]ᵀ → NDC = P_c / w → pantalla.
   * Devuelve null si el punto queda detrás de la cámara (w ≤ 0).
   */
  function toScreen(viewProjection, p, width, height) {
    const c = Geo.Matrix4.applyHomogeneous(viewProjection, [p.x, p.y, p.z, 1]);
    if (c[3] <= 1e-9) return null;
    const ndc = { x: c[0] / c[3], y: c[1] / c[3], z: c[2] / c[3] };
    return {
      clip: c,
      ndc: ndc,
      x: (ndc.x + 1) / 2 * width,
      y: (1 - ndc.y) / 2 * height    // en la pantalla, y crece hacia abajo
    };
  }

  /**
   * Coordenadas esféricas de la cámara alrededor del objetivo (para girar con el ratón).
   * azimut: ángulo en el plano XZ medido desde +Z; elevación: ángulo sobre el plano XZ.
   */
  function toOrbit(eye, target) {
    const d = V3.sub(eye, target);
    const radius = V3.length(d);
    return {
      radius: radius,
      azimuth: Math.atan2(d.x, d.z),
      elevation: Math.asin(Math.max(-1, Math.min(1, d.y / (radius || 1))))
    };
  }

  /** Posición de la cámara a partir de sus coordenadas esféricas. */
  function fromOrbit(target, orbit) {
    const ce = Math.cos(orbit.elevation);
    return {
      x: target.x + orbit.radius * ce * Math.sin(orbit.azimuth),
      y: target.y + orbit.radius * Math.sin(orbit.elevation),
      z: target.z + orbit.radius * ce * Math.cos(orbit.azimuth)
    };
  }

  Geo.Camera = {
    lookAt: lookAt,
    perspective: perspective,
    orthographic: orthographic,
    matrices: matrices,
    toScreen: toScreen,
    toOrbit: toOrbit,
    fromOrbit: fromOrbit
  };
})(window.Geo = window.Geo || {});
