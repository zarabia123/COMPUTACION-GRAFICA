/**
 * transforms3d.js — Matrices de transformación 3D (4×4) y su composición.
 *
 * Mismas convenciones que transforms.js (2D):
 *  - Puntos como vectores columna: P′ = M · P.
 *  - Ángulo en grados; positivo = giro antihorario visto desde la punta del eje.
 *  - Si se aplica M1, luego M2, …, luego Mn:  M = Mn · … · M2 · M1.
 *
 * Una transformación 3D de la escena es un objeto:
 *   { id, type: 'T' | 'R' | 'S', enabled, params }
 *   T → params { tx, ty, tz }
 *   R → params { axis: 'x' | 'y' | 'z', angle, pivot: { mode, x, y, z } }
 *   S → params { sx, sy, sz, pivot: { mode, x, y, z } }
 *   pivot.mode: 'origen' | 'centroide' | 'personalizado'
 */
(function (Geo) {
  'use strict';

  const M4 = Geo.Matrix4;
  const toRadians = Geo.Transforms.toRadians;

  /** Matriz de traslación T(tx, ty, tz). */
  function translation(tx, ty, tz) {
    return [
      [1, 0, 0, tx],
      [0, 1, 0, ty],
      [0, 0, 1, tz],
      [0, 0, 0, 1]
    ];
  }

  /** Rotación Rx(θ): gira alrededor del eje X (x no cambia). */
  function rotationX(degrees) {
    const t = toRadians(degrees), c = Math.cos(t), s = Math.sin(t);
    return [
      [1, 0,  0, 0],
      [0, c, -s, 0],
      [0, s,  c, 0],
      [0, 0,  0, 1]
    ];
  }

  /** Rotación Ry(θ): gira alrededor del eje Y (y no cambia). Ojo con el signo de sin θ. */
  function rotationY(degrees) {
    const t = toRadians(degrees), c = Math.cos(t), s = Math.sin(t);
    return [
      [ c, 0, s, 0],
      [ 0, 1, 0, 0],
      [-s, 0, c, 0],
      [ 0, 0, 0, 1]
    ];
  }

  /** Rotación Rz(θ): gira alrededor del eje Z (z no cambia). Es la rotación 2D con una fila más. */
  function rotationZ(degrees) {
    const t = toRadians(degrees), c = Math.cos(t), s = Math.sin(t);
    return [
      [c, -s, 0, 0],
      [s,  c, 0, 0],
      [0,  0, 1, 0],
      [0,  0, 0, 1]
    ];
  }

  /** Rotación alrededor del eje indicado ('x', 'y' o 'z'). */
  function rotation(axis, degrees) {
    if (axis === 'x') return rotationX(degrees);
    if (axis === 'y') return rotationY(degrees);
    return rotationZ(degrees);
  }

  /** Matriz de escalado S(sx, sy, sz) respecto al origen. */
  function scaling(sx, sy, sz) {
    return [
      [sx, 0, 0, 0],
      [0, sy, 0, 0],
      [0, 0, sz, 0],
      [0, 0, 0, 1]
    ];
  }

  /** Transforma respecto a un pivote p: T(p) · base · T(−p). */
  function aroundPivot(base, p) {
    return M4.multiply(translation(p.x, p.y, p.z), M4.multiply(base, translation(-p.x, -p.y, -p.z)));
  }

  /** Coordenadas del pivote: origen, centroide del objeto o un punto escrito por el usuario. */
  function resolvePivot(pivot, centroid) {
    if (!pivot || pivot.mode === 'origen') return { x: 0, y: 0, z: 0 };
    if (pivot.mode === 'centroide') return { x: centroid.x, y: centroid.y, z: centroid.z };
    return { x: pivot.x, y: pivot.y, z: pivot.z };
  }

  function isOrigin(p) { return p.x === 0 && p.y === 0 && p.z === 0; }

  /** Construye la matriz 4×4 de una transformación de la escena. */
  function matrixFor(transform, centroid) {
    const p = transform.params;
    if (transform.type === 'T') return translation(p.tx, p.ty, p.tz);
    const pivot = resolvePivot(p.pivot, centroid || { x: 0, y: 0, z: 0 });
    const base = transform.type === 'R' ? rotation(p.axis, p.angle) : scaling(p.sx, p.sy, p.sz);
    return isOrigin(pivot) ? base : aroundPivot(base, pivot);
  }

  /**
   * Composición: recorre las transformaciones activas en orden de aplicación y
   * multiplica cada una por la IZQUIERDA del acumulado (igual que en 2D).
   * Devuelve { matrix, steps: [{ transform, matrix, cumulative }] }.
   */
  function compose(transforms, centroid) {
    let total = M4.identity();
    const steps = [];
    transforms.forEach(function (t) {
      if (!t.enabled) return;
      const matrix = matrixFor(t, centroid);
      total = M4.multiply(matrix, total);
      steps.push({ transform: t, matrix: matrix, cumulative: total });
    });
    return { matrix: total, steps: steps };
  }

  /** Igual que compose, pero en orden inverso (para comprobar que el orden importa). */
  function composeReversed(transforms, centroid) {
    return compose(transforms.slice().reverse(), centroid);
  }

  /** Nombre corto, p. ej. «Ry(90°) respecto a (0, 1, 0)». */
  function label(transform, centroid) {
    const p = transform.params;
    const f = Geo.Matrix.formatNumber;
    if (transform.type === 'T') return 'T(' + f(p.tx) + ', ' + f(p.ty) + ', ' + f(p.tz) + ')';
    const base = transform.type === 'R'
      ? 'R' + p.axis + '(' + f(p.angle) + '°)'
      : 'S(' + f(p.sx) + ', ' + f(p.sy) + ', ' + f(p.sz) + ')';
    const pivot = resolvePivot(p.pivot, centroid || { x: 0, y: 0, z: 0 });
    if (isOrigin(pivot)) return base;
    return base + ' respecto a (' + f(pivot.x) + ', ' + f(pivot.y) + ', ' + f(pivot.z) + ')';
  }

  Geo.Transforms3D = {
    translation: translation,
    rotationX: rotationX,
    rotationY: rotationY,
    rotationZ: rotationZ,
    rotation: rotation,
    scaling: scaling,
    aroundPivot: aroundPivot,
    resolvePivot: resolvePivot,
    matrixFor: matrixFor,
    compose: compose,
    composeReversed: composeReversed,
    label: label
  };
})(window.Geo = window.Geo || {});
