/**
 * renderer3d.js — Dibujo de la escena 3D con Three.js (WebGL).
 *
 * Three.js solo dibuja. Todo lo que llega aquí ya está calculado por el núcleo propio:
 *  - las posiciones de los vértices transformados (P′ = M·P),
 *  - las normales transformadas con (M⁻¹)ᵀ,
 *  - las matrices de vista y de proyección de la cámara (camera.js),
 *  - y el color de cada punto, con la fórmula de Phong de lighting.js escrita en el
 *    sombreador (GLSL), para los tres modos de sombreado: plano, Gouraud y Phong.
 * Por eso la matriz de modelo de cada objeto de Three.js es la identidad y la cámara
 * de Three.js recibe nuestras matrices tal cual.
 */
(function (Geo) {
  'use strict';

  const M4 = Geo.Matrix4;
  const V3 = Geo.Vec3;

  /** Colores de la escena (los de la figura original y transformada coinciden con el 2D). */
  const COLORS = {
    background: 0xffffff,
    grid: 0xe8ebf0,
    gridMajor: 0xcfd5de,
    axisX: 0xdc2626,
    axisY: 0x16a34a,
    axisZ: 0x2563eb,
    original: 0x996633,
    edges: 0x0f3d38,
    vertex: '#00796b',
    selected: '#d32f2f',
    normals: 0xd97706,
    compare: 0x8e24aa,
    pivot: '#d32f2f',
    light: '#f59e0b'
  };

  /** Mitad del tamaño de la cuadrícula (de −10 a 10) y largo de las normales dibujadas. */
  const GRID_HALF = 10;
  const NORMAL_LENGTH = 0.6;

  // Fórmula de Phong (igual que Geo.Lighting.phong). La usan los dos sombreadores.
  const PHONG_GLSL = [
    'uniform vec3 uEye; uniform bool uOrtho; uniform vec3 uViewDir;',
    'uniform vec3 uColor; uniform float uKa; uniform float uKd; uniform float uKs; uniform float uN;',
    'uniform bool uAmbOn; uniform vec3 uAmb;',
    'uniform bool uPointOn; uniform vec3 uPointPos; uniform vec3 uPointCol;',
    'uniform bool uDirOn; uniform vec3 uDirDir; uniform vec3 uDirCol;',
    // kd·Il·(N·L) + ks·Il·(R·V)^n, solo si la luz llega a la cara (N·L > 0).
    'vec3 lightTerm(vec3 L, vec3 N, vec3 V, vec3 Il) {',
    '  float NdotL = dot(N, L);',
    '  if (NdotL <= 0.0) return vec3(0.0);',
    '  vec3 R = 2.0 * NdotL * N - L;',
    '  float spec = pow(max(dot(R, V), 0.0), uN);',
    '  return uKd * NdotL * uColor * Il + uKs * spec * Il;',
    '}',
    'vec3 phongColor(vec3 P, vec3 N) {',
    '  vec3 V = uOrtho ? uViewDir : normalize(uEye - P);',
    '  vec3 c = vec3(0.0);',
    '  if (uAmbOn) c += uKa * uColor * uAmb;',
    '  if (uPointOn) c += lightTerm(normalize(uPointPos - P), N, V, uPointCol);',
    '  if (uDirOn) c += lightTerm(normalize(-uDirDir), N, V, uDirCol);',
    '  return clamp(c, 0.0, 1.0);',
    '}'
  ].join('\n');

  // uMode: 0 = plano (color de la cara en su centro), 1 = Gouraud (color en los vértices),
  // 2 = Phong (normal interpolada y color en cada píxel).
  const VERTEX_SHADER = [
    'uniform int uMode;',
    'attribute vec3 aCenter;',
    'varying vec3 vColor; varying vec3 vPos; varying vec3 vNormal;',
    PHONG_GLSL,
    'void main() {',
    '  vPos = position; vNormal = normal;',
    '  if (uMode == 0) vColor = phongColor(aCenter, normalize(normal));',
    '  else if (uMode == 1) vColor = phongColor(position, normalize(normal));',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  const FRAGMENT_SHADER = [
    'uniform int uMode;',
    'varying vec3 vColor; varying vec3 vPos; varying vec3 vNormal;',
    PHONG_GLSL,
    'void main() {',
    '  vec3 c = uMode == 2 ? phongColor(vPos, normalize(vNormal)) : vColor;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  // Puntos redondos de tamaño fijo en pantalla, con borde blanco.
  const POINT_VERTEX = [
    'uniform float uSize;',
    'attribute vec3 color; attribute float size;',
    'varying vec3 vColor;',
    'void main() {',
    '  vColor = color;',
    '  gl_PointSize = uSize * size;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');
  const POINT_FRAGMENT = [
    'varying vec3 vColor;',
    'void main() {',
    '  float d = length(gl_PointCoord - vec2(0.5));',
    '  if (d > 0.5) discard;',
    '  gl_FragColor = vec4(d > 0.36 ? vec3(1.0) : vColor, 1.0);',
    '}'
  ].join('\n');

  function rgbArray(hex) {
    const c = Geo.Lighting.hexToRgb(hex);
    return [c.r, c.g, c.b];
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @returns {{ ok, error, resize, draw }}  ok = false si el navegador no tiene WebGL.
   */
  function create(canvas) {
    const THREE = window.THREE;
    if (!THREE) return { ok: false, error: 'No se pudo cargar Three.js (src/lib/three.min.js).' };

    let renderer;
    try {
      // preserveDrawingBuffer: permite exportar la imagen del lienzo después de dibujar.
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true });
    } catch (e) {
      return { ok: false, error: 'Este navegador o equipo no tiene WebGL activado; no se puede dibujar la escena 3D.' };
    }
    renderer.setClearColor(COLORS.background, 1);

    const scene = new THREE.Scene();
    // Cámara «vacía»: sus matrices se copian de camera.js en cada dibujo.
    const camera = new THREE.Camera();
    camera.matrixAutoUpdate = false;
    camera.matrixWorldAutoUpdate = false;

    let size = { width: 1, height: 1, dpr: 1 };

    // Materiales: se crean una sola vez y se reutilizan.
    const phongMaterial = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uMode: { value: 2 }, uEye: { value: new THREE.Vector3() }, uOrtho: { value: false }, uViewDir: { value: new THREE.Vector3() },
        uColor: { value: new THREE.Vector3() }, uKa: { value: 0 }, uKd: { value: 0 }, uKs: { value: 0 }, uN: { value: 1 },
        uAmbOn: { value: false }, uAmb: { value: new THREE.Vector3() },
        uPointOn: { value: false }, uPointPos: { value: new THREE.Vector3() }, uPointCol: { value: new THREE.Vector3() },
        uDirOn: { value: false }, uDirDir: { value: new THREE.Vector3() }, uDirCol: { value: new THREE.Vector3() }
      },
      // Las caras se dibujan un poco «atrás» para que las aristas encima no parpadeen.
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
    });
    const ghostMaterial = new THREE.MeshBasicMaterial({
      color: COLORS.original, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false
    });
    const pointMaterial = new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT,
      uniforms: { uSize: { value: 10 } }, depthTest: false, transparent: true
    });
    const lineMaterials = {
      grid: new THREE.LineBasicMaterial({ color: COLORS.grid }),
      gridMajor: new THREE.LineBasicMaterial({ color: COLORS.gridMajor }),
      axisX: new THREE.LineBasicMaterial({ color: COLORS.axisX }),
      axisY: new THREE.LineBasicMaterial({ color: COLORS.axisY }),
      axisZ: new THREE.LineBasicMaterial({ color: COLORS.axisZ }),
      axisNeg: new THREE.LineBasicMaterial({ color: 0xb8bfca }),
      edges: new THREE.LineBasicMaterial({ color: COLORS.edges }),
      original: new THREE.LineDashedMaterial({ color: COLORS.original, dashSize: 0.18, gapSize: 0.1 }),
      normals: new THREE.LineBasicMaterial({ color: COLORS.normals }),
      compare: new THREE.LineDashedMaterial({ color: COLORS.compare, dashSize: 0.18, gapSize: 0.1 }),
      light: new THREE.LineDashedMaterial({ color: 0xf59e0b, dashSize: 0.25, gapSize: 0.15 })
    };

    // ------------------------------------------------------------ Geometrías

    function lineGeometry(points) {
      const g = new THREE.BufferGeometry();
      const arr = new Float32Array(points.length * 3);
      points.forEach(function (p, i) { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; });
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      return g;
    }

    /** Segmentos sueltos: points = [a0, b0, a1, b1, …]. */
    function segments(points, material, dashed) {
      const obj = new THREE.LineSegments(lineGeometry(points), material);
      if (dashed) obj.computeLineDistances();
      return obj;
    }

    function edgePoints(vertices, edges) {
      const pts = [];
      edges.forEach(function (e) { pts.push(vertices[e[0]], vertices[e[1]]); });
      return pts;
    }

    /**
     * Triángulos de la malla con su normal (de cara o de vértice) y el centro de la cara.
     * Si det(M) < 0 (hay una reflexión) el orden de los vértices se invierte, porque la
     * reflexión cambia el sentido antihorario de las caras.
     */
    function surfaceGeometry(vertices, faces, normalsFor, flip) {
      const pos = [], nor = [], cen = [];
      faces.forEach(function (face, k) {
        const c = Geo.Meshes.faceCenter(vertices, face);
        Geo.Meshes.triangulate(face).forEach(function (tri) {
          const order = flip ? [tri[0], tri[2], tri[1]] : tri;
          order.forEach(function (i) {
            const p = vertices[i], n = normalsFor(k, i);
            pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); cen.push(c.x, c.y, c.z);
          });
        });
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aCenter', new THREE.Float32BufferAttribute(cen, 3));
      return g;
    }

    /** Puntos redondos: items = [{ p, color: '#rrggbb', size }]. */
    function points(items) {
      const g = new THREE.BufferGeometry();
      const pos = [], col = [], sz = [];
      items.forEach(function (it) {
        pos.push(it.p.x, it.p.y, it.p.z);
        col.push.apply(col, rgbArray(it.color));
        sz.push(it.size || 1);
      });
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('size', new THREE.Float32BufferAttribute(sz, 1));
      const obj = new THREE.Points(g, pointMaterial);
      obj.renderOrder = 10;   // encima de todo, como en el plano 2D
      return obj;
    }

    function gridAndAxes(frame, group) {
      if (frame.view.grid) {
        const minor = [], major = [];
        for (let k = -GRID_HALF; k <= GRID_HALF; k++) {
          if (k === 0) continue;   // los ejes se dibujan aparte
          const list = k % 5 === 0 ? major : minor;
          list.push({ x: k, y: 0, z: -GRID_HALF }, { x: k, y: 0, z: GRID_HALF });
          list.push({ x: -GRID_HALF, y: 0, z: k }, { x: GRID_HALF, y: 0, z: k });
        }
        group.add(segments(minor, lineMaterials.grid));
        group.add(segments(major, lineMaterials.gridMajor));
      }
      if (frame.view.axes) {
        const o = { x: 0, y: 0, z: 0 };
        group.add(segments([o, { x: GRID_HALF, y: 0, z: 0 }], lineMaterials.axisX));
        group.add(segments([o, { x: 0, y: GRID_HALF, z: 0 }], lineMaterials.axisY));
        group.add(segments([o, { x: 0, y: 0, z: GRID_HALF }], lineMaterials.axisZ));
        group.add(segments([o, { x: -GRID_HALF, y: 0, z: 0 }, o, { x: 0, y: -GRID_HALF, z: 0 }, o, { x: 0, y: 0, z: -GRID_HALF }], lineMaterials.axisNeg));
      }
    }

    function setUniforms(frame) {
      const u = phongMaterial.uniforms;
      const L = frame.lights, m = frame.material;
      const v3 = function (target, p) { target.value.set(p.x, p.y, p.z); };
      const col = function (target, hex, k) { const c = rgbArray(hex); target.value.set(c[0] * k, c[1] * k, c[2] * k); };
      u.uMode.value = { plano: 0, gouraud: 1, phong: 2 }[frame.shading];
      v3(u.uEye, frame.camera.eye);
      u.uOrtho.value = frame.camera.projection === 'ortogonal';
      v3(u.uViewDir, V3.normalize(V3.sub(frame.camera.eye, frame.camera.target)));
      col(u.uColor, m.color, 1);
      u.uKa.value = m.ka; u.uKd.value = m.kd; u.uKs.value = m.ks; u.uN.value = m.shininess;
      u.uAmbOn.value = L.ambient.on; col(u.uAmb, L.ambient.color, L.ambient.intensity);
      u.uPointOn.value = L.point.on; v3(u.uPointPos, L.point.position); col(u.uPointCol, L.point.color, L.point.intensity);
      u.uDirOn.value = L.directional.on; v3(u.uDirDir, L.directional.direction); col(u.uDirCol, L.directional.color, L.directional.intensity);
    }

    let dynamic = new THREE.Group();
    scene.add(dynamic);

    /** Libera las geometrías del cuadro anterior (los materiales se reutilizan). */
    function clear() {
      dynamic.traverse(function (obj) { if (obj.geometry) obj.geometry.dispose(); });
      scene.remove(dynamic);
      dynamic = new THREE.Group();
      scene.add(dynamic);
    }

    /**
     * Dibuja un cuadro.
     * @param {object} frame  ver main3d.js (computeFrame)
     */
    function draw(frame) {
      clear();
      gridAndAxes(frame, dynamic);

      const view = frame.view;
      const res = frame.result;

      // Objeto original: caras translúcidas y aristas discontinuas (solo si hay transformaciones).
      if (frame.showOriginal) {
        if (view.faces) dynamic.add(new THREE.Mesh(surfaceGeometry(frame.original.vertices, frame.faces, function () { return { x: 0, y: 0, z: 1 }; }, false), ghostMaterial));
        dynamic.add(segments(edgePoints(frame.original.vertices, frame.edges), lineMaterials.original, true));
      }

      // Objeto transformado, iluminado con Phong.
      if (view.faces) {
        setUniforms(frame);
        const smooth = frame.shading !== 'plano';
        const normalsFor = smooth
          ? function (k, i) { return res.vertexNormals[i]; }
          : function (k) { return res.faceNormals[k]; };
        dynamic.add(new THREE.Mesh(surfaceGeometry(res.vertices, frame.faces, normalsFor, frame.flipped), phongMaterial));
      }
      if (view.edges || !view.faces) dynamic.add(segments(edgePoints(res.vertices, frame.edges), lineMaterials.edges));

      // Normales: un segmento desde el centro de cada cara o desde cada vértice.
      if (view.normals !== 'ninguna') {
        const pts = [];
        if (view.normals === 'caras') {
          frame.faces.forEach(function (face, k) {
            const c = Geo.Meshes.faceCenter(res.vertices, face);
            pts.push(c, V3.add(c, V3.scale(res.faceNormals[k], NORMAL_LENGTH)));
          });
        } else {
          res.vertices.forEach(function (p, i) { pts.push(p, V3.add(p, V3.scale(res.vertexNormals[i], NORMAL_LENGTH))); });
        }
        dynamic.add(segments(pts, lineMaterials.normals));
      }

      // Orden inverso (comparación).
      if (frame.compare) dynamic.add(segments(edgePoints(frame.compare, frame.edges), lineMaterials.compare, true));

      // Luces: la puntual como un punto amarillo; la direccional como una línea hacia el origen.
      const marks = [];
      if (frame.lights.point.on) marks.push({ p: frame.lights.point.position, color: COLORS.light, size: 1.4 });
      if (frame.lights.directional.on) {
        const d = V3.normalize(frame.lights.directional.direction);
        const start = V3.scale(d, -7);
        dynamic.add(segments([start, V3.scale(d, -2)], lineMaterials.light, true));
        marks.push({ p: start, color: COLORS.light, size: 1.1 });
      }
      frame.pivots.forEach(function (p) { marks.push({ p: p, color: COLORS.pivot, size: 0.9 }); });

      // Vértices del objeto transformado; el elegido en el paso a paso, más grande y en rojo.
      if (view.vertices) {
        res.vertices.forEach(function (p, i) {
          const sel = i === frame.selectedVertex;
          marks.push({ p: p, color: sel ? COLORS.selected : COLORS.vertex, size: sel ? 1.25 : (res.vertices.length > 26 ? 0.6 : 0.9) });
        });
      } else if (res.vertices[frame.selectedVertex]) {
        marks.push({ p: res.vertices[frame.selectedVertex], color: COLORS.selected, size: 1.25 });
      }
      if (marks.length) dynamic.add(points(marks));

      // Cámara: nuestras matrices, sin que Three.js las recalcule.
      const V = frame.camera.matrices.view, P = frame.camera.matrices.projection;
      camera.matrixWorldInverse.fromArray(M4.toColumnMajor(V));
      camera.matrixWorld.fromArray(M4.toColumnMajor(M4.inverse(V)));
      camera.projectionMatrix.fromArray(M4.toColumnMajor(P));
      camera.projectionMatrixInverse.fromArray(M4.toColumnMajor(M4.inverse(P)));

      pointMaterial.uniforms.uSize.value = 10 * size.dpr;
      renderer.render(scene, camera);
    }

    function resize(width, height, dpr) {
      size = { width: Math.max(1, width), height: Math.max(1, height), dpr: dpr || 1 };
      renderer.setPixelRatio(size.dpr);
      renderer.setSize(size.width, size.height, false);
    }

    return {
      ok: true,
      canvas: canvas,
      resize: resize,
      size: function () { return { width: size.width, height: size.height }; },
      draw: draw
    };
  }

  Geo.Renderer3D = { create: create, COLORS: COLORS, GRID_HALF: GRID_HALF };
})(window.Geo = window.Geo || {});
