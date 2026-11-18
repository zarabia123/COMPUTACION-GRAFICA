/**
 * matrix4.js — Matrices homogéneas de 4×4 y vectores 3D.
 *
 * Misma notación que matrix.js: una matriz es un arreglo de 4 filas con 4 números,
 * M[fila][columna]. Un punto 3D (x, y, z) es el vector columna [x, y, z, 1]ᵀ y una
 * dirección (por ejemplo, una normal) es [x, y, z, 0]ᵀ: no le afecta la traslación.
 *
 * Este módulo no usa el DOM ni Three.js: puede probarse sin interfaz.
 */
(function (Geo) {
  'use strict';

  /** Devuelve la matriz identidad I de 4×4. */
  function identity() {
    return [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ];
  }

  /**
   * Producto de matrices C = A · B.
   * C[i][j] = Σ_k A[i][k] · B[k][j]
   */
  function multiply(A, B) {
    const C = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) {
          sum += A[i][k] * B[k][j];
        }
        C[i][j] = sum;
      }
    }
    return C;
  }

  /** Producto M · [x, y, z, w]ᵀ con un vector homogéneo completo. Devuelve [x′, y′, z′, w′]. */
  function applyHomogeneous(M, v) {
    const r = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      r[i] = M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2] + M[i][3] * v[3];
    }
    return r;
  }

  /**
   * Aplica M a un punto: P′ = M · [x, y, z, 1]ᵀ.
   * Las matrices de modelo tienen la última fila [0 0 0 1], así que w′ = 1.
   */
  function applyToPoint(M, p) {
    return {
      x: M[0][0] * p.x + M[0][1] * p.y + M[0][2] * p.z + M[0][3],
      y: M[1][0] * p.x + M[1][1] * p.y + M[1][2] * p.z + M[1][3],
      z: M[2][0] * p.x + M[2][1] * p.y + M[2][2] * p.z + M[2][3]
    };
  }

  /** Aplica M a todos los puntos de una lista. */
  function applyToPoints(M, points) {
    return points.map(function (p) { return applyToPoint(M, p); });
  }

  /** Aplica una matriz de 3×3 a una dirección: v′ = N · v. */
  function applyMatrix3(N, v) {
    return {
      x: N[0][0] * v.x + N[0][1] * v.y + N[0][2] * v.z,
      y: N[1][0] * v.x + N[1][1] * v.y + N[1][2] * v.z,
      z: N[2][0] * v.x + N[2][1] * v.y + N[2][2] * v.z
    };
  }

  /** Transpuesta: Mᵀ[i][j] = M[j][i] (sirve para matrices de cualquier tamaño cuadrado). */
  function transpose(M) {
    return M.map(function (row, i) {
      return row.map(function (_, j) { return M[j][i]; });
    });
  }

  /** Determinante de una matriz 3×3 (cofactores de la primera fila). */
  function det3(M) {
    return M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1])
         - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0])
         + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  }

  /** Submatriz 3×3 que queda al quitar la fila r y la columna c. */
  function minor(M, r, c) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      if (i === r) continue;
      const row = [];
      for (let j = 0; j < 4; j++) {
        if (j !== c) row.push(M[i][j]);
      }
      out.push(row);
    }
    return out;
  }

  /** Determinante de una matriz 4×4 por cofactores de la primera fila. */
  function determinant(M) {
    let det = 0;
    for (let j = 0; j < 4; j++) {
      const sign = j % 2 === 0 ? 1 : -1;
      det += sign * M[0][j] * det3(minor(M, 0, j));
    }
    return det;
  }

  /**
   * Inversa de una matriz 4×4 por eliminación de Gauss-Jordan con pivoteo parcial.
   * Devuelve null si la matriz es singular (det ≈ 0).
   */
  function inverse(M) {
    const a = M.map(function (row, i) {
      return row.concat(identity()[i]);   // matriz aumentada [M | I]
    });
    for (let col = 0; col < 4; col++) {
      // Fila con el pivote de mayor magnitud: reduce los errores de redondeo.
      let best = col;
      for (let r = col + 1; r < 4; r++) {
        if (Math.abs(a[r][col]) > Math.abs(a[best][col])) best = r;
      }
      if (Math.abs(a[best][col]) < 1e-12) return null;
      const tmp = a[col]; a[col] = a[best]; a[best] = tmp;

      const pivot = a[col][col];
      for (let j = 0; j < 8; j++) a[col][j] /= pivot;
      for (let r = 0; r < 4; r++) {
        if (r === col) continue;
        const factor = a[r][col];
        if (factor === 0) continue;
        for (let j = 0; j < 8; j++) a[r][j] -= factor * a[col][j];
      }
    }
    return a.map(function (row) { return row.slice(4); });
  }

  /** Bloque superior izquierdo 3×3 (la parte lineal: rotación y escalado, sin traslación). */
  function linearPart(M) {
    return [
      [M[0][0], M[0][1], M[0][2]],
      [M[1][0], M[1][1], M[1][2]],
      [M[2][0], M[2][1], M[2][2]]
    ];
  }

  /** Inversa de una matriz 3×3 con la adjunta: A⁻¹ = adj(A) / det(A). Null si es singular. */
  function inverse3(A) {
    const d = det3(A);
    if (Math.abs(d) < 1e-12) return null;
    const c = function (r0, c0, r1, c1) { return A[r0][c0] * A[r1][c1] - A[r0][c1] * A[r1][c0]; };
    // adj(A) = transpuesta de la matriz de cofactores.
    return [
      [ c(1, 1, 2, 2) / d, -c(0, 1, 2, 2) / d,  c(0, 1, 1, 2) / d],
      [-c(1, 0, 2, 2) / d,  c(0, 0, 2, 2) / d, -c(0, 0, 1, 2) / d],
      [ c(1, 0, 2, 1) / d, -c(0, 0, 2, 1) / d,  c(0, 0, 1, 1) / d]
    ];
  }

  /**
   * Matriz de normales: N = (L⁻¹)ᵀ, con L la parte lineal 3×3 de M.
   * Las normales no se transforman con M: con un escalado no uniforme dejarían de ser
   * perpendiculares a las caras. La inversa transpuesta sí las mantiene perpendiculares.
   */
  function normalMatrix(M) {
    const inv = inverse3(linearPart(M));
    return inv ? transpose(inv) : null;
  }

  /**
   * Convierte la matriz al arreglo de 16 números por columnas que usan WebGL y Three.js
   * (Matrix4.fromArray / Matrix4.elements).
   */
  function toColumnMajor(M) {
    const out = [];
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) out.push(M[i][j]);
    }
    return out;
  }

  // ------------------------------------------------------------ Vectores 3D

  const Vec3 = {
    add: function (a, b) { return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }; },
    sub: function (a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; },
    scale: function (a, k) { return { x: a.x * k, y: a.y * k, z: a.z * k }; },
    dot: function (a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; },
    /** Producto vectorial a × b: perpendicular a ambos (regla de la mano derecha). */
    cross: function (a, b) {
      return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
    },
    length: function (a) { return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); },
    /** Vector unitario en la misma dirección; el vector nulo se deja igual. */
    normalize: function (a) {
      const len = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      return len < 1e-12 ? { x: 0, y: 0, z: 0 } : { x: a.x / len, y: a.y / len, z: a.z / len };
    }
  };

  Geo.Matrix4 = {
    identity: identity,
    multiply: multiply,
    applyHomogeneous: applyHomogeneous,
    applyToPoint: applyToPoint,
    applyToPoints: applyToPoints,
    applyMatrix3: applyMatrix3,
    transpose: transpose,
    det3: det3,
    determinant: determinant,
    inverse: inverse,
    inverse3: inverse3,
    linearPart: linearPart,
    normalMatrix: normalMatrix,
    toColumnMajor: toColumnMajor
  };
  Geo.Vec3 = Vec3;
})(window.Geo = window.Geo || {});
