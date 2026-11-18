/**
 * math3d.test.js — Pruebas del núcleo matemático 3D (matrices 4×4, cámara, mallas y Phong)
 * y contraste de las matrices propias con las de Three.js.
 *
 * Los valores esperados se calcularon a mano (tolerancia 1·10⁻⁹). En el contraste con
 * Three.js se usa la tolerancia de la propuesta, 1·10⁻⁶.
 * Se ejecutan abriendo tests/test-runner.html; los resultados se agregan a Geo.TestResults.
 */
(function (Geo) {
  'use strict';

  const TOL = 1e-9;
  const TOL_THREE = 1e-6;
  const results = Geo.TestResults || [];

  const M4 = Geo.Matrix4;
  const T3 = Geo.Transforms3D;
  const V3 = Geo.Vec3;
  const Cam = Geo.Camera;
  const mk = Geo.State3D.makeTransform;
  const O = { x: 0, y: 0, z: 0 };

  function near(a, b, tol) { return Math.abs(a - b) <= (tol || TOL); }

  function pointEq(p, x, y, z, tol) {
    if (!near(p.x, x, tol) || !near(p.y, y, tol) || !near(p.z, z, tol)) {
      throw new Error('se esperaba (' + x + ', ' + y + ', ' + z + ') y se obtuvo (' + p.x + ', ' + p.y + ', ' + p.z + ')');
    }
  }

  function matrixEq(A, B, tol) {
    for (let i = 0; i < A.length; i++) {
      for (let j = 0; j < A.length; j++) {
        if (!near(A[i][j], B[i][j], tol)) throw new Error('diferencia en [' + i + '][' + j + ']: ' + A[i][j] + ' ≠ ' + B[i][j]);
      }
    }
  }

  /** Compara una matriz propia (filas) con el arreglo por columnas de Three.js. */
  function threeEq(M, elements, size) {
    const n = size || 4;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const theirs = elements[j * n + i];
        if (!near(M[i][j], theirs, TOL_THREE)) throw new Error('[' + i + '][' + j + ']: propia ' + M[i][j] + ' ≠ Three.js ' + theirs);
      }
    }
  }

  function eq(actual, expected, what) {
    if (actual !== expected) throw new Error((what || 'valor') + ': se esperaba ' + expected + ' y se obtuvo ' + actual);
  }

  function test(id, name, fn) {
    try {
      fn();
      results.push({ id: id, name: name, ok: true });
    } catch (e) {
      results.push({ id: id, name: name, ok: false, error: e.message });
    }
  }

  function compose(list, centroid) { return T3.compose(list, centroid || O).matrix; }

  // ------------------------------------------------------- Transformaciones 4×4

  test('C3D01', 'Identidad 4×4 no cambia el punto', function () {
    pointEq(M4.applyToPoint(M4.identity(), { x: 3, y: -2, z: 5 }), 3, -2, 5);
  });
  test('C3D02', 'Traslación T(2, −1, 3)·(1, 1, 1) = (3, 0, 4)', function () {
    pointEq(M4.applyToPoint(T3.translation(2, -1, 3), { x: 1, y: 1, z: 1 }), 3, 0, 4);
  });
  test('C3D03', 'Rx(90°)·(0, 1, 0) = (0, 0, 1)', function () {
    pointEq(M4.applyToPoint(T3.rotationX(90), { x: 0, y: 1, z: 0 }), 0, 0, 1);
  });
  test('C3D04', 'Ry(90°)·(0, 0, 1) = (1, 0, 0)', function () {
    pointEq(M4.applyToPoint(T3.rotationY(90), { x: 0, y: 0, z: 1 }), 1, 0, 0);
  });
  test('C3D05', 'Rz(90°)·(1, 0, 0) = (0, 1, 0)', function () {
    pointEq(M4.applyToPoint(T3.rotationZ(90), { x: 1, y: 0, z: 0 }), 0, 1, 0);
  });
  test('C3D06', 'Escalado S(2, 3, −1)·(1, 1, 1) = (2, 3, −1)', function () {
    pointEq(M4.applyToPoint(T3.scaling(2, 3, -1), { x: 1, y: 1, z: 1 }), 2, 3, -1);
  });
  test('C3D07', 'Una dirección [x, y, z, 0] no se traslada', function () {
    const r = M4.applyHomogeneous(T3.translation(5, 5, 5), [1, 2, 3, 0]);
    pointEq({ x: r[0], y: r[1], z: r[2] }, 1, 2, 3); eq(r[3], 0, 'w');
  });
  test('C3D08', 'El orden importa: Rz(90°) y luego T(3, 0, 0) ≠ al revés', function () {
    const p = { x: 1, y: 0, z: 0 };
    pointEq(M4.applyToPoint(compose([mk('R', { axis: 'z', angle: 90 }), mk('T', { tx: 3 })]), p), 3, 1, 0);
    pointEq(M4.applyToPoint(compose([mk('T', { tx: 3 }), mk('R', { axis: 'z', angle: 90 })]), p), 0, 4, 0);
  });
  test('C3D09', 'M·P coincide con aplicar las transformaciones una por una', function () {
    const list = [mk('S', { sx: 2, sy: 0.5, sz: 1 }), mk('R', { axis: 'x', angle: 30 }), mk('R', { axis: 'y', angle: -45 }), mk('T', { tx: 1, ty: 2, tz: -3 })];
    const p = { x: 1.5, y: -2, z: 0.75 };
    let step = p;
    list.forEach(function (t) { step = M4.applyToPoint(T3.matrixFor(t, O), step); });
    const once = M4.applyToPoint(compose(list), p);
    pointEq(once, step.x, step.y, step.z);
  });
  test('C3D10', 'Pivote: Rz(90°) respecto a (1, 1, 0) lleva (2, 1, 0) a (1, 2, 0)', function () {
    const t = mk('R', { axis: 'z', angle: 90, pivot: { mode: 'personalizado', x: 1, y: 1, z: 0 } });
    pointEq(M4.applyToPoint(T3.matrixFor(t, O), { x: 2, y: 1, z: 0 }), 1, 2, 0);
  });
  test('C3D11', 'El centroide como pivote queda fijo al rotar', function () {
    const cube = Geo.Meshes.create('cubo');
    const moved = M4.applyToPoints(T3.translation(3, 1, -2), cube.vertices);
    const c = Geo.Meshes.centroid(moved);
    const t = mk('R', { axis: 'x', angle: 70, pivot: { mode: 'centroide', x: 0, y: 0, z: 0 } });
    pointEq(M4.applyToPoint(T3.matrixFor(t, c), c), c.x, c.y, c.z);
  });
  test('C3D12', 'Determinantes: S(2, 3, 4) = 24, rotación = 1, reflexión = −1', function () {
    if (!near(M4.determinant(T3.scaling(2, 3, 4)), 24)) throw new Error('det S');
    if (!near(M4.determinant(T3.rotationY(37)), 1)) throw new Error('det R');
    if (!near(M4.determinant(T3.scaling(-1, 1, 1)), -1)) throw new Error('det reflexión');
  });
  test('C3D13', 'Inversa: M·M⁻¹ = I; matriz singular → null', function () {
    const M = compose([mk('S', { sx: 2, sy: -1, sz: 0.5 }), mk('R', { axis: 'x', angle: 33 }), mk('T', { tx: 4, ty: -1, tz: 2 })]);
    matrixEq(M4.multiply(M, M4.inverse(M)), M4.identity());
    eq(M4.inverse(T3.scaling(1, 0, 1)), null, 'inversa de una matriz singular');
  });
  test('C3D14', 'Volumen: |det(M)| multiplica el volumen del cubo', function () {
    const M = compose([mk('S', { sx: 2, sy: 3, sz: 0.5 }), mk('R', { axis: 'z', angle: 20 })]);
    // Cubo de lado 2 (volumen 8): sus aristas desde A son columnas de la parte lineal.
    const L = M4.linearPart(M);
    const vol = Math.abs(M4.det3(L)) * 8;
    if (!near(vol, 8 * 3)) throw new Error('volumen ' + vol + ' ≠ 24');
  });

  // ------------------------------------------------------- Normales

  test('C3D15', 'Normales con (M⁻¹)ᵀ: coinciden con las recalculadas tras transformar', function () {
    const M = compose([mk('S', { sx: 2, sy: 0.5, sz: 1.5 }), mk('R', { axis: 'z', angle: 30 }), mk('T', { tx: 1 })]);
    const N = M4.normalMatrix(M);
    ['cubo', 'piramide', 'prisma', 'octaedro', 'esfera'].forEach(function (type) {
      const mesh = Geo.Meshes.create(type);
      const before = Geo.Meshes.faceNormals(mesh.vertices, mesh.faces);
      const after = Geo.Meshes.faceNormals(M4.applyToPoints(M, mesh.vertices), mesh.faces);
      before.forEach(function (n, k) {
        const t = V3.normalize(M4.applyMatrix3(N, n));
        pointEq(t, after[k].x, after[k].y, after[k].z, 1e-9);
      });
    });
  });
  test('C3D16', 'Transformar la normal con M (sin inversa transpuesta) es incorrecto', function () {
    // Plano x + y = 0 con normal (1, 1, 0) y tangente (−1, 1, 0); escalado S(2, 1, 1).
    const M = T3.scaling(2, 1, 1);
    const tangent = M4.applyMatrix3(M4.linearPart(M), { x: -1, y: 1, z: 0 });
    const good = M4.applyMatrix3(M4.normalMatrix(M), { x: 1, y: 1, z: 0 });
    const bad = M4.applyMatrix3(M4.linearPart(M), { x: 1, y: 1, z: 0 });
    if (!near(V3.dot(good, tangent), 0)) throw new Error('(M⁻¹)ᵀ·n no es perpendicular');
    if (near(V3.dot(bad, tangent), 0)) throw new Error('M·n debería dejar de ser perpendicular');
  });

  // ------------------------------------------------------- Mallas

  test('C3D17', 'Cubo: 8 vértices, 12 aristas, 6 caras', function () {
    const cube = Geo.Meshes.create('cubo');
    eq(cube.vertices.length, 8, 'vértices'); eq(Geo.Meshes.edges(cube.faces).length, 12, 'aristas'); eq(cube.faces.length, 6, 'caras');
  });
  test('C3D18', 'Fórmula de Euler V − A + C = 2 en todos los objetos', function () {
    Geo.Meshes.TYPES.forEach(function (type) {
      const m = Geo.Meshes.create(type);
      const chi = m.vertices.length - Geo.Meshes.edges(m.faces).length + m.faces.length;
      eq(chi, 2, type);
    });
  });
  test('C3D19', 'Las normales de las caras apuntan hacia afuera', function () {
    Geo.Meshes.TYPES.forEach(function (type) {
      const m = Geo.Meshes.create(type);
      const c = Geo.Meshes.centroid(m.vertices);
      m.faces.forEach(function (face) {
        const out = V3.sub(Geo.Meshes.faceCenter(m.vertices, face), c);
        if (V3.dot(Geo.Meshes.faceNormal(m.vertices, face), out) <= 0) throw new Error(type + ': cara hacia adentro');
      });
    });
  });
  test('C3D20', 'Normal de la cara frontal del cubo = (0, 0, 1)', function () {
    const cube = Geo.Meshes.create('cubo');
    const front = cube.faces.filter(function (f) { return f.every(function (i) { return cube.vertices[i].z === 1; }); })[0];
    const n = Geo.Meshes.faceNormal(cube.vertices, front);
    pointEq(n, 0, 0, 1);
  });

  // ------------------------------------------------------- Cámara y proyecciones

  test('C3D21', 'Vista: el ojo queda en el origen de la cámara y el objetivo en −z', function () {
    const V = Cam.lookAt({ x: 0, y: 0, z: 5 }, O);
    pointEq(M4.applyToPoint(V, { x: 0, y: 0, z: 5 }), 0, 0, 0);
    pointEq(M4.applyToPoint(V, O), 0, 0, -5);
  });
  test('C3D22', 'Perspectiva: z = −cerca → −1 y z = −lejos → +1 en NDC', function () {
    const P = Cam.perspective(60, 1.5, 0.5, 100);
    const a = M4.applyHomogeneous(P, [0, 0, -0.5, 1]);
    const b = M4.applyHomogeneous(P, [0, 0, -100, 1]);
    if (!near(a[2] / a[3], -1)) throw new Error('cerca: ' + a[2] / a[3]);
    if (!near(b[2] / b[3], 1)) throw new Error('lejos: ' + b[2] / b[3]);
  });
  test('C3D23', 'Perspectiva: lo lejano se ve más pequeño', function () {
    const P = Cam.perspective(60, 1, 0.1, 100);
    const n1 = M4.applyHomogeneous(P, [1, 0, -2, 1]);
    const n2 = M4.applyHomogeneous(P, [1, 0, -8, 1]);
    if (!(n1[0] / n1[3] > n2[0] / n2[3])) throw new Error('no se achica con la distancia');
    if (!near((n1[0] / n1[3]) / (n2[0] / n2[3]), 4)) throw new Error('a 4 veces la distancia debe verse 4 veces más pequeño');
  });
  test('C3D24', 'Ortogonal: la esquina de la caja va a (1, 1, −1) y el tamaño no depende de z', function () {
    const P = Cam.orthographic(2, 1.5, 0.1, 50);
    const c = M4.applyHomogeneous(P, [3, 2, -0.1, 1]);
    pointEq({ x: c[0], y: c[1], z: c[2] }, 1, 1, -1);
    const d = M4.applyHomogeneous(P, [3, 2, -40, 1]);
    if (!near(d[0], 1) || !near(d[1], 1)) throw new Error('el tamaño cambió con la distancia');
  });
  test('C3D25', 'El objetivo de la cámara cae en el centro de la pantalla', function () {
    const m = Cam.matrices(Geo.State3D.initialCamera(), 800 / 600);
    const s = Cam.toScreen(m.viewProjection, O, 800, 600);
    if (!near(s.x, 400, 1e-6) || !near(s.y, 300, 1e-6)) throw new Error('(' + s.x + ', ' + s.y + ')');
  });
  test('C3D26', 'Un punto detrás de la cámara no se proyecta', function () {
    const m = Cam.matrices({ projection: 'perspectiva', eye: { x: 0, y: 0, z: 5 }, target: O, fov: 45, near: 0.1, far: 100 }, 1);
    eq(Cam.toScreen(m.viewProjection, { x: 0, y: 0, z: 10 }, 100, 100), null, 'proyección');
  });
  test('C3D27', 'Coordenadas esféricas de la cámara: ida y vuelta', function () {
    const eye = { x: 6, y: 4.5, z: 7.5 }, target = { x: 1, y: 0, z: -1 };
    const back = Cam.fromOrbit(target, Cam.toOrbit(eye, target));
    pointEq(back, eye.x, eye.y, eye.z);
  });

  // ------------------------------------------------------- Iluminación de Phong

  const lightsOnly = function (pointOn, dirOn) {
    return {
      ambient: { on: true, color: '#ffffff', intensity: 0.5 },
      point: { on: pointOn, color: '#ffffff', intensity: 1, position: { x: 0, y: 0, z: 10 } },
      directional: { on: dirOn, color: '#ffffff', intensity: 1, direction: { x: 0, y: -1, z: -1 } }
    };
  };
  const red = { color: '#ff0000', ka: 0.4, kd: 0.8, ks: 0.5, shininess: 10 };
  const camZ = { projection: 'perspectiva', eye: { x: 0, y: 0, z: 10 }, target: O };

  test('C3D28', 'Phong de frente: I = ka·Ia + kd·Il + ks·Il', function () {
    const r = Geo.Lighting.phong(O, { x: 0, y: 0, z: 1 }, camZ, red, lightsOnly(true, false));
    // rojo: 0.4·0.5·1 + 0.8·1·1 + 0.5·1 = 1.5; verde y azul: solo especular 0.5
    pointEq({ x: r.color.r, y: r.color.g, z: r.color.b }, 1.5, 0.5, 0.5);
  });
  test('C3D29', 'Phong con la luz a 45°: N·L = R·V = cos 45°, especular = ks·(cos 45°)¹⁰', function () {
    const lights = lightsOnly(false, true);   // L = (0, 1, 1)/√2 y V = N = (0, 0, 1)
    const r = Geo.Lighting.phong(O, { x: 0, y: 0, z: 1 }, camZ, red, lights);
    const t = r.terms[1];
    if (!near(t.NdotL, Math.SQRT1_2)) throw new Error('N·L = ' + t.NdotL);
    pointEq(t.R, 0, -Math.SQRT1_2, Math.SQRT1_2);
    if (!near(t.RdotV, Math.SQRT1_2)) throw new Error('R·V = ' + t.RdotV);
    // (1/√2)¹⁰ = 1/32 → rojo = 0.2 + 0.8/√2 + 0.5/32; verde = azul = 0.5/32
    if (!near(r.color.r, 0.2 + 0.8 * Math.SQRT1_2 + 0.5 / 32)) throw new Error('rojo = ' + r.color.r);
    if (!near(r.color.g, 0.5 / 32)) throw new Error('verde = ' + r.color.g);
  });
  test('C3D30', 'Sin luz directa (N·L < 0) no hay difusa ni especular', function () {
    const r = Geo.Lighting.phong(O, { x: 0, y: 0, z: -1 }, camZ, red, lightsOnly(true, false));
    pointEq({ x: r.color.r, y: r.color.g, z: r.color.b }, 0.2, 0, 0);
  });
  test('C3D31', 'Reflexión R = 2(N·L)N − L', function () {
    const R = Geo.Lighting.reflect(V3.normalize({ x: 1, y: 1, z: 0 }), { x: 0, y: 1, z: 0 });
    pointEq(R, -Math.SQRT1_2, Math.SQRT1_2, 0);
  });
  test('C3D32', 'Colores: #ff8000 ↔ (1, 0.502, 0)', function () {
    const c = Geo.Lighting.hexToRgb('#ff8000');
    if (!near(c.r, 1) || !near(c.g, 128 / 255) || !near(c.b, 0)) throw new Error(JSON.stringify(c));
    eq(Geo.Lighting.rgbToHex(c), '#ff8000', 'ida y vuelta');
  });

  // ------------------------------------------------------- Validación 3D

  const val = Geo.Validation.validate;
  test('C3D33', 'Validación 3D: campo de visión, intensidad, coeficientes y brillo', function () {
    eq(val('5', 'campoVision').ok, false, 'fov 5');
    eq(val('60', 'campoVision').ok, true, 'fov 60');
    eq(val('-1', 'intensidad').ok, false, 'intensidad −1');
    eq(val('1,5', 'coeficiente').ok, false, 'ks 1,5');
    eq(val('0', 'brillo').ok, false, 'brillo 0');
  });

  // ------------------------------------------------------- Contraste con Three.js

  const hasThree = typeof window.THREE !== 'undefined';
  function threeTest(id, name, fn) {
    test(id, name, function () {
      if (!hasThree) throw new Error('No se pudo cargar Three.js (src/lib/three.min.js).');
      fn(window.THREE);
    });
  }

  threeTest('C3T01', 'Contraste: T, Rx, Ry, Rz y S coinciden con Three.js', function (THREE) {
    threeEq(T3.translation(2, -3, 4), new THREE.Matrix4().makeTranslation(2, -3, 4).elements);
    threeEq(T3.rotationX(30), new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(30)).elements);
    threeEq(T3.rotationY(-75), new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(-75)).elements);
    threeEq(T3.rotationZ(140), new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(140)).elements);
    threeEq(T3.scaling(2, 0.5, -1), new THREE.Matrix4().makeScale(2, 0.5, -1).elements);
  });
  threeTest('C3T02', 'Contraste: composición M = M3·M2·M1', function (THREE) {
    const m1 = new THREE.Matrix4().makeScale(2, 1, 0.5);
    const m2 = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(45));
    const m3 = new THREE.Matrix4().makeTranslation(1, 2, 3);
    const theirs = new THREE.Matrix4().multiplyMatrices(m3, new THREE.Matrix4().multiplyMatrices(m2, m1));
    const ours = compose([mk('S', { sx: 2, sy: 1, sz: 0.5 }), mk('R', { axis: 'y', angle: 45 }), mk('T', { tx: 1, ty: 2, tz: 3 })]);
    threeEq(ours, theirs.elements);
  });
  threeTest('C3T03', 'Contraste: inversa y determinante', function (THREE) {
    const ours = compose([mk('S', { sx: 2, sy: -1, sz: 3 }), mk('R', { axis: 'x', angle: 20 }), mk('T', { tx: -2, ty: 5, tz: 1 })]);
    const theirs = new THREE.Matrix4().fromArray(M4.toColumnMajor(ours));
    if (!near(M4.determinant(ours), theirs.determinant(), TOL_THREE)) throw new Error('det');
    threeEq(M4.inverse(ours), theirs.clone().invert().elements);
  });
  threeTest('C3T04', 'Contraste: matriz de normales (M⁻¹)ᵀ', function (THREE) {
    const ours = compose([mk('S', { sx: 2, sy: 0.5, sz: 1 }), mk('R', { axis: 'z', angle: 30 })]);
    const theirs = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().fromArray(M4.toColumnMajor(ours)));
    threeEq(M4.normalMatrix(ours), theirs.elements, 3);
  });
  threeTest('C3T05', 'Contraste: matriz de vista (lookAt)', function (THREE) {
    const eye = { x: 6, y: 4.5, z: 7.5 }, target = { x: 1, y: 0.5, z: -1 };
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(eye.x, eye.y, eye.z);
    cam.lookAt(target.x, target.y, target.z);
    cam.updateMatrixWorld(true);
    threeEq(Cam.lookAt(eye, target), cam.matrixWorldInverse.elements);
  });
  threeTest('C3T06', 'Contraste: proyección en perspectiva', function (THREE) {
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
    threeEq(Cam.perspective(50, 16 / 9, 0.1, 200), cam.projectionMatrix.elements);
  });
  threeTest('C3T07', 'Contraste: proyección ortogonal', function (THREE) {
    const h = 4, a = 4 / 3;
    const cam = new THREE.OrthographicCamera(-h * a, h * a, h, -h, 0.1, 200);
    threeEq(Cam.orthographic(h, a, 0.1, 200), cam.projectionMatrix.elements);
  });
  threeTest('C3T08', 'Contraste: proyección de un punto a NDC (Vector3.project)', function (THREE) {
    const c = Geo.State3D.initialCamera();
    const cam = new THREE.PerspectiveCamera(c.fov, 1.6, c.near, c.far);
    cam.position.set(c.eye.x, c.eye.y, c.eye.z);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    const p = { x: 1, y: -1, z: 1 };
    const theirs = new THREE.Vector3(p.x, p.y, p.z).project(cam);
    const ours = Cam.toScreen(Cam.matrices(c, 1.6).viewProjection, p, 2, 2).ndc;
    pointEq(ours, theirs.x, theirs.y, theirs.z, TOL_THREE);
  });
  threeTest('C3T09', 'Contraste: normal de una cara (Triangle.getNormal)', function (THREE) {
    const vs = [{ x: 0, y: 0, z: 0 }, { x: 2, y: 0.5, z: -1 }, { x: 0.3, y: 1.7, z: 0.4 }];
    const ours = Geo.Meshes.faceNormal(vs, [0, 1, 2]);
    const t = new THREE.Triangle(
      new THREE.Vector3(vs[0].x, vs[0].y, vs[0].z),
      new THREE.Vector3(vs[1].x, vs[1].y, vs[1].z),
      new THREE.Vector3(vs[2].x, vs[2].y, vs[2].z));
    const theirs = t.getNormal(new THREE.Vector3());
    pointEq(ours, theirs.x, theirs.y, theirs.z, TOL_THREE);
  });

  Geo.TestResults = results;
})(window.Geo = window.Geo || {});
