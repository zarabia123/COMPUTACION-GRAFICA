/**
 * panels3d.js — Resultados del laboratorio 3D: matrices 4×4, cámara, tabla de vértices y
 * cálculo paso a paso de un vértice (transformación, normal, proyección y Phong).
 * Solo muestra datos ya calculados por el núcleo matemático (ver main3d.js).
 * Las fórmulas se escriben con notación tipo LaTeX y 2 decimales (ver tex.js).
 */
(function (Geo) {
  'use strict';

  const T = Geo.Tex;
  const f = T.num;
  const n = T.par;
  const pt = T.pt;
  const esc = Geo.Panels.esc;
  const T3 = Geo.Transforms3D;
  const TYPE_NAMES = { T: 'Traslación', R: 'Rotación', S: 'Escalado' };

  const x = T.v('x'), y = T.v('y'), z = T.v('z');
  const xp = T.v('x', '', true), yp = T.v('y', '', true), zp = T.v('z', '', true);
  const th = T.v('θ');
  const cos = T.op('cos') + ' ' + th, sin = T.op('sin') + ' ' + th;
  const N = T.v('N'), L = T.v('L'), R = T.v('R'), V = T.v('V');

  /**
   * HTML de una matriz de 3×3 o 4×4 con corchetes.
   * model = true resalta la columna de traslación y atenúa la fila [0 0 0 1].
   */
  function matrixHTML(M, extraClass, model) {
    return T.matrix(M, { cls: extraClass, model: model });
  }

  /** Matrices de cada transformación, matriz compuesta, matriz de normales y cámara. */
  function renderMatrices(listEl, compositeEl, cameraEl, frame) {
    const steps = frame.composition.steps;
    if (!steps.length) {
      listEl.innerHTML = '<p class="empty">No hay transformaciones activas. Agrégalas en la sección 2 (Transformaciones 3D).</p>';
    } else {
      listEl.innerHTML = steps.map(function (step, i) {
        const t = step.transform;
        return '<article class="matrix-card type-' + t.type + '">' +
          '<h3>' + T.inline(T.v('M', i + 1)) + ' · ' + TYPE_NAMES[t.type] + '</h3>' +
          '<p class="matrix-label">' + esc(T3.label(t, frame.centroid)) + '</p>' +
          matrixHTML(step.matrix, '', true) + '</article>';
      }).join('');
    }

    const names = steps.map(function (_, i) { return T.v('M', i + 1); }).reverse();
    const product = names.length ? names.join(' · ') : T.v('I');
    const det = frame.det;
    let detNote;
    if (det < 0) {
      detNote = 'Negativo: hay una reflexión (las caras cambian de orientación). El volumen se multiplica por |det| = ' + f(Math.abs(det)) + '.';
    } else {
      detNote = 'El volumen del objeto se multiplica por ' + f(det) + '.';
    }
    compositeEl.innerHTML =
      '<h3>Matriz compuesta</h3>' +
      T.matrixEq(T.v('M') + ' = ' + product, frame.composition.matrix, { cls: 'matrix-total', model: true }) +
      '<p class="det"><strong>' + T.inline(T.op('det') + '(' + T.v('M') + ') = ' + f(det)) + '</strong> · ' + esc(detNote) + '</p>' +
      (steps.length > 1 ? '<p class="hint">La primera transformación (' + T.inline(T.v('M', 1)) + ') queda a la <strong>derecha</strong>: ' +
        T.inline(T.v('P', '', true) + ' = ' + product + ' · ' + T.v('P')) + '.</p>' : '') +
      '<h3 class="sub-matrix">Matriz de normales</h3>' +
      '<p class="hint">Las normales se transforman con la inversa transpuesta de la parte 3×3 de ' + T.inline(T.v('M')) +
      ', no con ' + T.inline(T.v('M')) + ': así siguen perpendiculares a las caras aunque el escalado no sea uniforme.</p>' +
      T.matrixEq(T.v('N') + ' = (' + T.v('M') + '<sup>−1</sup>)<sup>T</sup>', frame.normalMatrix);

    const c = frame.camera;
    const lens = c.projection === 'ortogonal'
      ? 'Proyección ortogonal · mitad del alto = ' + f(c.orthoHeight) + ', aspecto = ' + f(frame.aspect)
      : 'Proyección en perspectiva · campo de visión = ' + f(c.fov) + '°, aspecto = ' + f(frame.aspect);
    cameraEl.innerHTML =
      '<h3>Cámara</h3>' +
      '<p class="hint">El ojo está en ' + T.inline(pt(c.eye)) + ' y mira hacia ' + T.inline(pt(c.target)) +
      '. En la pantalla cada vértice se calcula como ' +
      T.inline(T.v('P', 'pantalla') + ' = ' + T.v('Proy') + ' · ' + T.v('V') + ' · ' + T.v('P', '', true)) + '.</p>' +
      '<div class="camera-matrices">' +
      '<div><p class="matrix-label">Matriz de vista (lookAt)</p>' + T.matrixEq(T.v('V'), c.matrices.view) + '</div>' +
      '<div><p class="matrix-label">' + esc(lens) + '</p>' + T.matrixEq(T.v('Proy'), c.matrices.projection) + '</div>' +
      '</div>';
  }

  /** Tabla de vértices originales y transformados en coordenadas homogéneas. */
  function renderCoordinates(bodyEl, frame) {
    const count = frame.original.vertices.length;
    bodyEl.innerHTML = frame.original.vertices.map(function (p, i) {
      const q = frame.result.vertices[i];
      const name = Geo.Meshes.vertexName(i, count);
      return '<tr' + (i === frame.selectedVertex ? ' class="is-selected"' : '') + ' data-vertex="' + i + '">' +
        '<th scope="row">' + name + ' → ' + name + '′</th>' +
        '<td>' + T.tuple([p.x, p.y, p.z, 1]) + '</td>' +
        '<td>' + T.tuple([q.x, q.y, q.z, 1]) + '</td>' +
        '</tr>';
    }).join('');
  }

  // ------------------------------------------------------------ Paso a paso

  /** Filas (para Geo.Tex.align) de un paso con los valores del punto sustituidos. */
  function stepRows(t, p, q, centroid) {
    const P = t.params;
    const rows = [];
    if (t.type === 'T') {
      rows.push({ lhs: xp, rhs: [x + ' + ' + T.v('t', 'x'), n(p.x) + ' + ' + n(P.tx), f(q.x)] });
      rows.push({ lhs: yp, rhs: [y + ' + ' + T.v('t', 'y'), n(p.y) + ' + ' + n(P.ty), f(q.y)] });
      rows.push({ lhs: zp, rhs: [z + ' + ' + T.v('t', 'z'), n(p.z) + ' + ' + n(P.tz), f(q.z)] });
      return rows;
    }
    const pivot = T3.resolvePivot(P.pivot, centroid);
    const hasPivot = pivot.x !== 0 || pivot.y !== 0 || pivot.z !== 0;
    const r = { x: p.x - pivot.x, y: p.y - pivot.y, z: p.z - pivot.z };
    if (hasPivot) {
      rows.push({ line: T.text('Pivote ') + T.inline(T.v('p') + ' = ' + pt(pivot)) + T.text(': el punto se lleva al origen.') });
      rows.push({ line: T.inline(T.v('P') + ' − ' + T.v('p') + ' = ' + pt(p) + ' − ' + pt(pivot) + ' = ' + pt(r)) });
      rows.push({ gap: true });
    }

    let out;
    if (t.type === 'R') {
      const rad = Geo.Transforms.toRadians(P.angle);
      const c = Math.cos(rad), s = Math.sin(rad);
      rows.push({ line: T.text('Eje ' + P.axis.toUpperCase() + ': ') +
        T.inline(th + ' = ' + f(P.angle) + '°, ' + cos + ' = ' + f(c) + ', ' + sin + ' = ' + f(s)) });
      const prod = function (a, b, sign, c2, d) { return n(a) + ' · ' + n(b) + ' ' + sign + ' ' + n(c2) + ' · ' + n(d); };
            if (P.axis === 'x') {
        out = { x: r.x, y: r.y * c - r.z * s, z: r.y * s + r.z * c };
        rows.push({ lhs: xp, rhs: [x, f(out.x)], note: '(el eje X no se mueve)' });
        rows.push({ lhs: yp, rhs: [y + ' ' + cos + ' − ' + z + ' ' + sin, prod(r.y, c, '−', r.z, s), f(out.y)] });
        rows.push({ lhs: zp, rhs: [y + ' ' + sin + ' + ' + z + ' ' + cos, prod(r.y, s, '+', r.z, c), f(out.z)] });
      } else if (P.axis === 'y') {
        out = { x: r.x * c + r.z * s, y: r.y, z: -r.x * s + r.z * c };
        rows.push({ lhs: xp, rhs: [x + ' ' + cos + ' + ' + z + ' ' + sin, prod(r.x, c, '+', r.z, s), f(out.x)] });
        rows.push({ lhs: yp, rhs: [y, f(out.y)], note: '(el eje Y no se mueve)' });
        rows.push({ lhs: zp, rhs: ['−' + x + ' ' + sin + ' + ' + z + ' ' + cos, '−' + prod(r.x, s, '+', r.z, c), f(out.z)] });
      } else {
        out = { x: r.x * c - r.y * s, y: r.x * s + r.y * c, z: r.z };
        rows.push({ lhs: xp, rhs: [x + ' ' + cos + ' − ' + y + ' ' + sin, prod(r.x, c, '−', r.y, s), f(out.x)] });
        rows.push({ lhs: yp, rhs: [x + ' ' + sin + ' + ' + y + ' ' + cos, prod(r.x, s, '+', r.y, c), f(out.y)] });
        rows.push({ lhs: zp, rhs: [z, f(out.z)], note: '(el eje Z no se mueve)' });
      }
    } else {
      out = { x: P.sx * r.x, y: P.sy * r.y, z: P.sz * r.z };
      rows.push({ lhs: xp, rhs: [T.v('s', 'x') + x, n(P.sx) + ' · ' + n(r.x), f(out.x)] });
      rows.push({ lhs: yp, rhs: [T.v('s', 'y') + y, n(P.sy) + ' · ' + n(r.y), f(out.y)] });
      rows.push({ lhs: zp, rhs: [T.v('s', 'z') + z, n(P.sz) + ' · ' + n(r.z), f(out.z)] });
    }
    if (hasPivot) {
      rows.push({ gap: true });
      rows.push({ line: T.text('Se regresa al pivote:') });
      rows.push({ line: T.inline(T.v('P', '', true) + ' = ' + pt(out) + ' + ' + pt(pivot) + ' = ' + pt(q)) });
    }
    return rows;
  }

  function rgb(c) { return T.tuple([c.r, c.g, c.b]); }

  /**
   * @param {HTMLElement} el
   * @param {object} frame  ver main3d.js (computeFrame)
   */
  function renderExplanation(el, frame, options) {
    const opts = options || {};
    const i = frame.selectedVertex;
    const p0 = frame.original.vertices[i];
    if (!p0) { el.innerHTML = '<p class="empty">Elige un vértice.</p>'; return; }
    const count = frame.original.vertices.length;
    const name = Geo.Meshes.vertexName(i, count);
    const M = frame.composition.matrix;
    const final = frame.result.vertices[i];
    const steps = frame.composition.steps;
    const sections = [];

    const intro = '<p class="x-intro">Vértice original en coordenadas homogéneas: ' +
      T.inline(T.v(name) + ' = ' + T.tuple([p0.x, p0.y, p0.z, 1]) + '<sup>T</sup>') + '</p>';

    // 1. Transformación: una por una y con la matriz compuesta.
    let body = '';
    if (steps.length) {
      body += '<ol class="steps">';
      let current = p0;
      steps.forEach(function (step, k) {
        const next = Geo.Matrix4.applyToPoint(step.matrix, current);
        body += '<li><strong>' + T.inline(T.v('M', k + 1)) + ' · ' + esc(T3.label(step.transform, frame.centroid)) + '</strong>: ' +
          T.inline(pt(current) + ' → ' + pt(next)) + T.align(stepRows(step.transform, current, next, frame.centroid)) + '</li>';
        current = next;
      });
      body += '</ol>';
    }
    const m = function (ij) { return T.v('m', ij); };
    const rows = [{ line: T.inline(T.v('P', '', true) + ' = ' + T.v('M') + ' · ' + T.v('P')) }, { gap: true }];
    [xp, yp, zp].forEach(function (lhs, r) {
      const k = r + 1;
      rows.push({ lhs: lhs, rhs: [
        m(k + '1') + x + ' + ' + m(k + '2') + y + ' + ' + m(k + '3') + z + ' + ' + m(k + '4'),
        n(M[r][0]) + ' · ' + n(p0.x) + ' + ' + n(M[r][1]) + ' · ' + n(p0.y) + ' + ' + n(M[r][2]) + ' · ' + n(p0.z) + ' + ' + n(M[r][3]),
        f(final[['x', 'y', 'z'][r]])] });
    });
    rows.push({ lhs: T.v('w', '', true), rhs: ['0 · ' + x + ' + 0 · ' + y + ' + 0 · ' + z + ' + 1', '1'] });
    body += '<p class="hint">Con la matriz compuesta, de una sola vez' + (steps.length > 1 ? ' (debe coincidir con los pasos anteriores)' : '') + ':</p>' +
      T.align(rows) +
      '<p class="result-line">Resultado: <strong>' + T.inline(T.v(name, '', true) + ' = ' + pt(final)) + '</strong></p>';
    sections.push({ key: '1', title: 'Transformación del vértice', summary: T.inline(T.v(name, '', true) + ' = ' + pt(final)), body: body });

    // 2. Normal del vértice.
    const n0 = frame.original.vertexNormals[i];
    const n1 = frame.result.vertexNormals[i];
    const nn = T.v('n');
    const Nn = '(' + T.v('M') + '<sup>−1</sup>)<sup>T</sup> ' + nn;
    sections.push({ key: '2', title: 'Normal del vértice', summary: T.inline(T.v('n', '', true) + ' = ' + pt(n1)),
      body: T.align([
        { lhs: nn, rhs: [T.text('promedio de las normales de sus caras'), pt(n0)] },
        { lhs: T.v('n', '', true), rhs: [T.frac(Nn, '‖' + Nn + '‖'), pt(n1)] }
      ]) });

    // 3. De la escena a la pantalla.
    const s = frame.screen[i];
    const cam = Geo.Matrix4.applyHomogeneous(frame.camera.matrices.view, [final.x, final.y, final.z, 1]);
    if (s) {
      const w = T.v('w');
      const clip = s.clip;
      const sxy = '(' + T.v('s', 'x') + ', ' + T.v('s', 'y') + ')';
      sections.push({ key: '3', title: 'Proyección a la pantalla', summary: T.inline(sxy + ' = ' + T.tuple([s.x, s.y])) + ' px',
        body: T.align([
          { lhs: T.v('P', 'cám'), rhs: [T.v('V') + ' · ' + T.v('P', '', true), pt({ x: cam[0], y: cam[1], z: cam[2] })] },
          { lhs: T.v('P', 'rec'), rhs: [T.v('Proy') + ' · ' + T.v('P', 'cám'), T.tuple(clip)] },
          { lhs: T.v('P', 'ndc'), rhs: [
            '(' + T.frac(x, w) + ', ' + T.frac(y, w) + ', ' + T.frac(z, w) + ')',
            '(' + T.frac(f(clip[0]), f(clip[3])) + ', ' + T.frac(f(clip[1]), f(clip[3])) + ', ' + T.frac(f(clip[2]), f(clip[3])) + ')',
            pt(s.ndc)] },
          { lhs: sxy, rhs: [T.tuple([s.x, s.y])] }
        ]) +
        '<p class="hint">' + T.inline(T.v('P', 'cám')) + ': el punto visto desde la cámara · ' +
          T.inline(T.v('P', 'rec')) + ': coordenadas de recorte · ' +
          T.inline(T.v('P', 'ndc')) + ': coordenadas normalizadas (de −1 a 1) · ' +
          T.inline(sxy) + ': posición en píxeles, en una vista de ' +
          Math.round(frame.width) + ' × ' + Math.round(frame.height) + ' px.</p>' +
        '<p class="hint">' + (frame.camera.projection === 'ortogonal'
          ? 'En proyección ortogonal ' + T.inline(w + ' = 1') + ': el tamaño no depende de la distancia.'
          : 'En perspectiva ' + T.inline(w + ' = −' + T.v('z', 'cám')) + ': al dividir entre ' + T.inline(w) + ', lo lejano se ve más pequeño.') + '</p>' });
    } else {
      sections.push({ key: '3', title: 'Proyección a la pantalla', summary: 'no se dibuja',
        body: '<p class="hint">Este vértice está detrás de la cámara (' + T.inline(T.v('w') + ' ≤ 0') + '), por eso no se dibuja.</p>' });
    }

    // 4. Iluminación de Phong en el vértice.
    const ph = frame.phong[i];
    const NL = '(' + N + '·' + L + ')', RV = '(' + R + '·' + V + ')';
    const ka = T.v('k', 'a'), kd = T.v('k', 'd'), ks = T.v('k', 's'), Ia = T.v('I', 'a'), Il = T.v('I', 'l');
    body = '<p class="hint">' + T.inline(T.v('I') + ' = ' + ka + Ia + ' + Σ [ ' + kd + Il + NL + ' + ' + ks + Il + RV + '<sup><i>n</i></sup> ], ' +
        R + ' = 2' + NL + N + ' − ' + L) + '. Los colores van de 0 a 1 (rojo, verde, azul).</p>';
    const lines = [
      { lhs: N, rhs: [pt(ph.N)], note: 'normal en el vértice' },
      { lhs: V, rhs: [pt(ph.V)], note: 'hacia el ojo' }
    ];
    ph.terms.forEach(function (t) {
      lines.push({ gap: true });
      if (t.kind === 'ambiental') {
        lines.push({ line: T.text('Luz ambiental') });
        lines.push({ lhs: T.v('I', 'amb'), rhs: [ka + Ia + ' · ' + T.text('color'), rgb(t.ambient)] });
        return;
      }
      lines.push({ line: T.text('Luz ' + t.kind) });
      lines.push({ lhs: L, rhs: [pt(t.L)], note: 'hacia la luz' });
      lines.push({ lhs: N + '·' + L, rhs: [f(t.NdotL)], note: t.NdotL <= 0 ? '→ la luz no llega a esta cara (sin difusa ni especular)' : '' });
      if (t.NdotL > 0) {
        lines.push({ lhs: R, rhs: ['2' + NL + N + ' − ' + L, pt(t.R)] });
        lines.push({ lhs: R + '·' + V, rhs: [f(t.RdotV)] });
        lines.push({ lhs: RV + '<sup><i>n</i></sup>', rhs: [f(t.specularFactor)] });
      }
      lines.push({ lhs: T.v('I', 'dif'), rhs: [kd + Il + NL, rgb(t.diffuse)] });
      lines.push({ lhs: T.v('I', 'esp'), rhs: [ks + Il + RV + '<sup><i>n</i></sup>', rgb(t.specular)] });
    });
    if (!ph.terms.length) lines.push({ gap: true }, { line: T.text('No hay luces encendidas: el vértice queda negro.') });
    body += T.align(lines);
    const shown = { r: Math.min(1, ph.color.r), g: Math.min(1, ph.color.g), b: Math.min(1, ph.color.b) };
    const hex = Geo.Lighting.rgbToHex(shown);
    const chip = '<span class="color-chip" style="background:' + hex + '"></span>';
    body += '<p class="result-line">' + chip +
      'Color en ' + name + '′: <strong>' + T.inline(T.v('I') + ' = ' + rgb(shown)) + '</strong> = ' + hex +
      (ph.color.r > 1 || ph.color.g > 1 || ph.color.b > 1 ? ' (los valores mayores que 1 se recortan a 1)' : '') + '</p>';
    if (frame.shading === 'plano') {
      body += '<p class="hint">En sombreado <strong>plano</strong> cada cara se pinta con un solo color, calculado en su centro con la normal de la cara; este cálculo usa la normal del vértice, como en Gouraud y Phong.</p>';
    }
    sections.push({ key: '4', title: 'Iluminación de Phong en ' + name + '′', summary: chip + hex, body: body });

    T.steps(el, intro, sections, { group: '3d', allOpen: opts.allOpen });
  }

  Geo.Panels3D = {
    matrixHTML: matrixHTML,
    renderMatrices: renderMatrices,
    renderCoordinates: renderCoordinates,
    renderExplanation: renderExplanation,
    stepRows: stepRows
  };
})(window.Geo = window.Geo || {});
