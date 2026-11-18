/**
 * state3d.js — Estado del laboratorio 3D, valores iniciales y escenas de ejemplo.
 * No usa el DOM. La interfaz modifica este estado y luego pide redibujar.
 */
(function (Geo) {
  'use strict';

  let nextId = 1;

  /** Crea una transformación 3D con valores neutros o con los parámetros dados. */
  function makeTransform(type, params) {
    const defaults = {
      T: { tx: 0, ty: 0, tz: 0 },
      R: { axis: 'y', angle: 0, pivot: { mode: 'origen', x: 0, y: 0, z: 0 } },
      S: { sx: 1, sy: 1, sz: 1, pivot: { mode: 'origen', x: 0, y: 0, z: 0 } }
    };
    const merged = Object.assign({}, defaults[type], params || {});
    if (merged.pivot) merged.pivot = Object.assign({}, merged.pivot);
    return { id: 'u' + (nextId++), type: type, enabled: true, params: merged };
  }

  /** Cámara inicial: perspectiva, mirando al origen desde arriba, a la derecha y al frente. */
  function initialCamera() {
    return {
      projection: 'perspectiva',
      eye: { x: 6, y: 4.5, z: 7.5 },
      target: { x: 0, y: 0, z: 0 },
      fov: 45,            // campo de visión vertical (grados)
      orthoHeight: 4,     // mitad del alto visible en proyección ortogonal (unidades)
      near: 0.1,
      far: 200
    };
  }

  /**
   * Escena inicial: un cubo sin transformaciones, con luz ambiental y puntual.
   * «Reiniciar todo» (en el modo 3D) vuelve a esto.
   */
  function initial() {
    return {
      mesh: Geo.Meshes.create('cubo'),
      transforms: [],
      camera: initialCamera(),
      lights: {
        ambient: { on: true, color: '#ffffff', intensity: 0.5 },
        point: { on: true, color: '#ffffff', intensity: 1, position: { x: 2.5, y: 3.5, z: 3 } },
        directional: { on: false, color: '#ffffff', intensity: 0.6, direction: { x: -1, y: -2, z: -1 } }
      },
      material: { color: '#14b8a6', ka: 0.6, kd: 0.9, ks: 0.5, shininess: 32 },
      shading: 'phong',   // 'plano' | 'gouraud' | 'phong'
      view: {
        showOriginal: true,
        faces: true,
        edges: true,
        vertices: true,
        normals: 'ninguna',  // 'ninguna' | 'caras' | 'vertices'
        axes: true,
        grid: true,
        compare: false
      },
      selectedVertex: 0
    };
  }

  /** Escenas de ejemplo para la clase. «view» cambia opciones de la vista (si no, se usan las iniciales). */
  const EXAMPLES = {
    rotacionY: {
      title: 'Rotación de 45° alrededor del eje Y',
      build: function () {
        return { meshType: 'cubo', transforms: [makeTransform('R', { axis: 'y', angle: 45 })], compare: false };
      }
    },
    orden: {
      title: 'El orden importa: T·R ≠ R·T',
      build: function () {
        return {
          meshType: 'piramide',
          transforms: [makeTransform('R', { axis: 'z', angle: 90 }), makeTransform('T', { tx: 3, ty: 0, tz: 0 })],
          compare: true
        };
      }
    },
    pivote: {
      title: 'Rotación respecto al centroide',
      build: function () {
        return {
          meshType: 'prisma',
          transforms: [
            makeTransform('R', { axis: 'x', angle: 90, pivot: { mode: 'centroide', x: 0, y: 0, z: 0 } }),
            makeTransform('T', { tx: 3, ty: 0, tz: 0 })
          ],
          compare: false
        };
      }
    },
    normales: {
      title: 'Escalado no uniforme y normales',
      build: function () {
        return {
          meshType: 'esfera', transforms: [makeTransform('S', { sx: 2, sy: 0.6, sz: 1 })], compare: false,
          view: { normals: 'vertices', vertices: false }
        };
      }
    },
    reflexion: {
      title: 'Reflexión respecto al plano YZ',
      build: function () {
        return {
          meshType: 'piramide',
          transforms: [makeTransform('T', { tx: 2, ty: 0, tz: 0 }), makeTransform('S', { sx: -1, sy: 1, sz: 1 })],
          compare: false
        };
      }
    }
  };

  Geo.State3D = {
    MAX_TRANSFORMS: Geo.State.MAX_TRANSFORMS,
    makeTransform: makeTransform,
    initialCamera: initialCamera,
    initial: initial,
    EXAMPLES: EXAMPLES
  };
})(window.Geo = window.Geo || {});
