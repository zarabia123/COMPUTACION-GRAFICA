/**
 * meshes.js — Objetos 3D como mallas poligonales: vértices, caras, aristas y normales.
 *
 * Una malla es { type, vertices: [{ x, y, z }], faces: [[i, j, k, …]] }.
 * Cada cara es una lista de índices de vértices en sentido antihorario visto desde
 * afuera; así su normal (regla de la mano derecha) apunta hacia afuera del objeto.
 * No usa el DOM.
 */
(function (Geo) {
  'use strict';

  const V3 = Geo.Vec3;

  /** Nombres que se muestran en la interfaz. */
  const NAMES = {
    cubo: 'Cubo',
    piramide: 'Pirámide',
    prisma: 'Prisma triangular',
    octaedro: 'Octaedro',
    esfera: 'Esfera'
  };

  /** Resolución de la esfera: segmentos alrededor del eje Y y anillos de polo a polo. */
  const SPHERE_SEGMENTS = 16;
  const SPHERE_RINGS = 10;

  function v(x, y, z) { return { x: x, y: y, z: z }; }

  /** Vértices y caras de cada objeto predefinido (centrados cerca del origen). */
  const BUILDERS = {
    cubo: function () {
      return {
        vertices: [v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1),
                   v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)],
        faces: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]]
      };
    },
    piramide: function () {
      return {
        vertices: [v(-1, 0, -1), v(1, 0, -1), v(1, 0, 1), v(-1, 0, 1), v(0, 2, 0)],
        faces: [[0, 1, 2, 3], [0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]]
      };
    },
    prisma: function () {
      return {
        vertices: [v(-1, 0, 1), v(1, 0, 1), v(0, 0, -1), v(-1, 2, 1), v(1, 2, 1), v(0, 2, -1)],
        faces: [[0, 2, 1], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]]
      };
    },
    octaedro: function () {
      const r = 1.5;
      return {
        vertices: [v(r, 0, 0), v(-r, 0, 0), v(0, r, 0), v(0, -r, 0), v(0, 0, r), v(0, 0, -r)],
        faces: [[4, 0, 2], [0, 5, 2], [5, 1, 2], [1, 4, 2], [0, 4, 3], [5, 0, 3], [1, 5, 3], [4, 1, 3]]
      };
    },
    esfera: function () {
      const r = 1.5, seg = SPHERE_SEGMENTS, rings = SPHERE_RINGS;
      const vertices = [v(0, r, 0)];                      // polo norte
      for (let i = 1; i < rings; i++) {
        const phi = Math.PI * i / rings;                 // ángulo desde el polo norte
        for (let j = 0; j < seg; j++) {
          const theta = 2 * Math.PI * j / seg;
          vertices.push(v(r * Math.sin(phi) * Math.sin(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.cos(theta)));
        }
      }
      vertices.push(v(0, -r, 0));                        // polo sur
      const south = vertices.length - 1;
      const at = function (ring, j) { return 1 + (ring - 1) * seg + (j % seg); };
      const faces = [];
      for (let j = 0; j < seg; j++) faces.push([0, at(1, j), at(1, j + 1)]);
      for (let i = 1; i < rings - 1; i++) {
        for (let j = 0; j < seg; j++) faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
      }
      for (let j = 0; j < seg; j++) faces.push([at(rings - 1, j), south, at(rings - 1, j + 1)]);
      return { vertices: vertices, faces: faces };
    }
  };

  /** Centroide: promedio de los vértices. */
  function centroid(vertices) {
    if (!vertices.length) return v(0, 0, 0);
    const s = vertices.reduce(function (acc, p) { return V3.add(acc, p); }, v(0, 0, 0));
    return V3.scale(s, 1 / vertices.length);
  }

  /** Centro de una cara: promedio de sus vértices. */
  function faceCenter(vertices, face) {
    return centroid(face.map(function (i) { return vertices[i]; }));
  }

  /**
   * Normal de una cara con el método de Newell: suma de los productos vectoriales de
   * aristas consecutivas. Sirve para polígonos de cualquier número de lados y, en un
   * triángulo, coincide con (B − A) × (C − A).
   */
  function faceNormal(vertices, face) {
    let n = v(0, 0, 0);
    for (let k = 0; k < face.length; k++) {
      const a = vertices[face[k]];
      const b = vertices[face[(k + 1) % face.length]];
      n = V3.add(n, v((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)));
    }
    return V3.normalize(n);
  }

  function faceNormals(vertices, faces) {
    return faces.map(function (face) { return faceNormal(vertices, face); });
  }

  /**
   * Normal de cada vértice: promedio de las normales de las caras que lo tocan.
   * Es la que se usa en el sombreado suave (Gouraud y Phong).
   */
  function vertexNormals(vertices, faces, normalsOfFaces) {
    const sums = vertices.map(function () { return v(0, 0, 0); });
    faces.forEach(function (face, k) {
      face.forEach(function (i) { sums[i] = V3.add(sums[i], normalsOfFaces[k]); });
    });
    return sums.map(V3.normalize);
  }

  /** Aristas sin repetir, como pares [i, j] con i < j. */
  function edges(faces) {
    const seen = {};
    const out = [];
    faces.forEach(function (face) {
      face.forEach(function (a, k) {
        const b = face[(k + 1) % face.length];
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        if (!seen[key]) { seen[key] = true; out.push([Math.min(a, b), Math.max(a, b)]); }
      });
    });
    return out;
  }

  /**
   * Revisa la orientación de las caras: en un objeto convexo, la normal de cada cara debe
   * alejarse del centroide. Si alguna apunta hacia adentro se invierte su orden.
   */
  function orientOutward(vertices, faces) {
    const c = centroid(vertices);
    return faces.map(function (face) {
      const out = V3.sub(faceCenter(vertices, face), c);
      return V3.dot(faceNormal(vertices, face), out) < 0 ? face.slice().reverse() : face;
    });
  }

  /** Crea un objeto predefinido. */
  function create(type) {
    const built = BUILDERS[type]();
    return { type: type, vertices: built.vertices, faces: orientOutward(built.vertices, built.faces) };
  }

  /**
   * Nombre del vértice i. Con pocos vértices se usan letras (A, B, C…); en la esfera,
   * que tiene muchos, P1, P2, P3…
   */
  function vertexName(i, count) {
    return count <= 26 ? String.fromCharCode(65 + i) : 'P' + (i + 1);
  }

  /** Divide cada cara en triángulos (en abanico desde su primer vértice). */
  function triangulate(face) {
    const out = [];
    for (let k = 1; k < face.length - 1; k++) out.push([face[0], face[k], face[k + 1]]);
    return out;
  }

  Geo.Meshes = {
    NAMES: NAMES,
    TYPES: Object.keys(NAMES),
    create: create,
    centroid: centroid,
    faceCenter: faceCenter,
    faceNormal: faceNormal,
    faceNormals: faceNormals,
    vertexNormals: vertexNormals,
    edges: edges,
    orientOutward: orientOutward,
    vertexName: vertexName,
    triangulate: triangulate
  };
})(window.Geo = window.Geo || {});
