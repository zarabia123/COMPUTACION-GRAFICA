/**
 * panels3d.js — Resultados del laboratorio 3D: matrices 4×4, cámara, tabla de vértices y
 * cálculo paso a paso de un vértice (transformación, normal, proyección y Phong).
 * Solo muestra datos ya calculados por el núcleo matemático (ver main3d.js).
 */
(function (Geo) {
  'use strict';

  const f = Geo.Matrix.formatNumber;
  const esc = Geo.Panels.esc;
  const T3 = Geo.Transforms3D;
  const TYPE_NAMES = { T: 'Traslación', R: 'Rotación', S: 'Escalado' };

  /** Número entre paréntesis si es negativo, con el signo menos tipográfico: 3 · (−2). */
  function n(v) {
    const s = f(v);
    return s.charAt(0) === '-' ? '(' + s.replace('-', '−') + ')' : s;
  }
  function m(v) { return f(v).replace('-', '−'); }
  function pt(p) { return '(' + m(p.x) + ', ' + m(p.y) + ', ' + m(p.z) + ')'; }

  /**
   * HTML de una matriz de 3×3 o 4×4 con corchetes.
   * model = true resalta la columna de traslación y atenúa la fila [0 0 0 1].
   */
  function matrixHTML(M, extraClass, model) {
    const size = M.length;
    let cells = '';
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        let cls = '';
        if (model && size === 4) cls = j === 3 && i < 3 ? ' class="m-translate"' : (i === 3 ? ' class="m-fixed"' : '');
        cells += '<span' + cls + '>' + f(M[i][j]) + '</span>';
      }
    }
    return '<div class="matrix matrix-' + size + ' ' + (extraClass || '') + '" role="img" aria-label="Matriz ' +
      esc(M.map(function (r) { return r.map(function (v) { return f(v); }).join(', '); }).join('; ')) +
      '">' + cells + '</div>';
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
          '<h3>M<sub>' + (i + 1) + '</sub> · ' + TYPE_NAMES[t.type] + '</h3>' +
          '<p class="matrix-label">' + esc(T3.label(t, frame.centroid)) + '</p>' +
          matrixHTML(step.matrix, '', true) + '</article>';
      }).join('');
    }

    const names = steps.map(function (_, i) { return 'M<sub>' + (i + 1) + '</sub>'; }).reverse();
    const product = names.length ? names.join(' · ') : 'I';
    const det = frame.det;
    let detNote;
    if (det < 0) {
      detNote = 'Negativo: hay una reflexión (las caras cambian de orientación). El volumen se multiplica por |det| = ' + f(Math.abs(det)) + '.';
    } else {
      detNote = 'El volumen del objeto se multiplica por ' + f(det) + '.';
    }
    compositeEl.innerHTML =
      '<h3>Matriz compuesta</h3>' +
      '<p class="product">M = ' + product + '</p>' +
      matrixHTML(frame.composition.matrix, 'matrix-total', true) +
      '<p class="det"><strong>det(M) = ' + f(det) + '</strong> · ' + esc(detNote) + '</p>' +
      (steps.length > 1 ? '<p class="hint">La primera transformación (M<sub>1</sub>) queda a la <strong>derecha</strong>: P′ = ' + product + ' · P.</p>' : '') +
      '<h3 class="sub-matrix">Matriz de normales N = (M⁻¹)ᵀ</h3>' +
      '<p class="hint">Las normales se transforman con la inversa transpuesta de la parte 3×3 de M, no con M: así siguen perpendiculares a las caras aunque el escalado no sea uniforme.</p>' +
      matrixHTML(frame.normalMatrix);

    const c = frame.camera;
    const lens = c.projection === 'ortogonal'
      ? 'Ortogonal · mitad del alto = ' + f(c.orthoHeight) + ', aspecto = ' + f(frame.aspect, 3)
      : 'Perspectiva · campo de visión = ' + f(c.fov) + '°, aspecto = ' + f(frame.aspect, 3);
    cameraEl.innerHTML =
      '<h3>Cámara</h3>' +
      '<p class="hint">El ojo está en ' + pt(c.eye) + ' y mira hacia ' + pt(c.target) + '. En la pantalla cada vértice se calcula como P<sub>pantalla</sub> = Proy · V · P′.</p>' +
      '<div class="camera-matrices">' +
      '<div><p class="matrix-label">V · matriz de vista (lookAt)</p>' + matrixHTML(c.matrices.view) + '</div>' +
      '<div><p class="matrix-label">Proy · ' + esc(lens) + '</p>' + matrixHTML(c.matrices.projection) + '</div>' +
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
        '<td>(' + f(p.x) + ', ' + f(p.y) + ', ' + f(p.z) + ', 1)</td>' +
        '<td>(' + f(q.x) + ', ' + f(q.y) + ', ' + f(q.z) + ', 1)</td>' +
        '</tr>';
    }).join('');
  }

  // ------------------------------------------------------------ Paso a paso

  /** Fórmulas de un paso con los valores del punto sustituidos (como explanations.js en 2D). */
  function stepLines(t, p, q, centroid) {
    const P = t.params;
    const lines = [];
    if (t.type === 'T') {
      lines.push('x′ = x + tx = ' + n(p.x) + ' + ' + n(P.tx) + ' = ' + f(q.x));
      lines.push('y′ = y + ty = ' + n(p.y) + ' + ' + n(P.ty) + ' = ' + f(q.y));
      lines.push('z′ = z + tz = ' + n(p.z) + ' + ' + n(P.tz) + ' = ' + f(q.z));
      return lines;
    }
    const pivot = T3.resolvePivot(P.pivot, centroid);
    const hasPivot = pivot.x !== 0 || pivot.y !== 0 || pivot.z !== 0;
    const r = { x: p.x - pivot.x, y: p.y - pivot.y, z: p.z - pivot.z };
    if (hasPivot) lines.push('Pivote p = ' + pt(pivot) + ': se lleva al origen → P − p = ' + pt(r));

    let out;
    if (t.type === 'R') {
      const rad = Geo.Transforms.toRadians(P.angle);
      const c = Math.cos(rad), s = Math.sin(rad);
      lines.push('Eje ' + P.axis.toUpperCase() + ', θ = ' + f(P.angle) + '°  →  cos θ = ' + f(c, 4) + ',  sin θ = ' + f(s, 4));
      if (P.axis === 'x') {
        out = { x: r.x, y: r.y * c - r.z * s, z: r.y * s + r.z * c };
        lines.push('x′ = x = ' + f(out.x) + '   (el eje X no se mueve)');
        lines.push('y′ = y·cos θ − z·sin θ = ' + n(r.y) + '·' + n(c) + ' − ' + n(r.z) + '·' + n(s) + ' = ' + f(out.y));
        lines.push('z′ = y·sin θ + z·cos θ = ' + n(r.y) + '·' + n(s) + ' + ' + n(r.z) + '·' + n(c) + ' = ' + f(out.z));
      } else if (P.axis === 'y') {
        out = { x: r.x * c + r.z * s, y: r.y, z: -r.x * s + r.z * c };
        lines.push('x′ = x·cos θ + z·sin θ = ' + n(r.x) + '·' + n(c) + ' + ' + n(r.z) + '·' + n(s) + ' = ' + f(out.x));
        lines.push('y′ = y = ' + f(out.y) + '   (el eje Y no se mueve)');
        lines.push('z′ = −x·sin θ + z·cos θ = −' + n(r.x) + '·' + n(s) + ' + ' + n(r.z) + '·' + n(c) + ' = ' + f(out.z));
      } else {
        out = { x: r.x * c - r.y * s, y: r.x * s + r.y * c, z: r.z };
        lines.push('x′ = x·cos θ − y·sin θ = ' + n(r.x) + '·' + n(c) + ' − ' + n(r.y) + '·' + n(s) + ' = ' + f(out.x));
        lines.push('y′ = x·sin θ + y·cos θ = ' + n(r.x) + '·' + n(s) + ' + ' + n(r.y) + '·' + n(c) + ' = ' + f(out.y));
        lines.push('z′ = z = ' + f(out.z) + '   (el eje Z no se mueve)');
      }
    } else {
      out = { x: P.sx * r.x, y: P.sy * r.y, z: P.sz * r.z };
      lines.push('x′ = sx · x = ' + n(P.sx) + ' · ' + n(r.x) + ' = ' + f(out.x));
      lines.push('y′ = sy · y = ' + n(P.sy) + ' · ' + n(r.y) + ' = ' + f(out.y));
      lines.push('z′ = sz · z = ' + n(P.sz) + ' · ' + n(r.z) + ' = ' + f(out.z));
    }
    if (hasPivot) lines.push('Se regresa al pivote: ' + pt(out) + ' + ' + pt(pivot) + ' = ' + pt(q));
    return lines;
  }

  function colorText(c) {
    return '(' + [c.r, c.g, c.b].map(function (v) { return f(v, 3); }).join(', ') + ')';
  }

  /**
   * @param {HTMLElement} el
   * @param {object} frame  ver main3d.js (computeFrame)
   */
  function renderExplanation(el, frame) {
    const i = frame.selectedVertex;
    const p0 = frame.original.vertices[i];
    if (!p0) { el.innerHTML = '<p class="empty">Elige un vértice.</p>'; return; }
    const count = frame.original.vertices.length;
    const name = Geo.Meshes.vertexName(i, count);
    const M = frame.composition.matrix;
    const final = frame.result.vertices[i];
    const steps = frame.composition.steps;

    let html = '<p>Vértice original en coordenadas homogéneas: <code>' + name + ' = [' +
      f(p0.x) + ', ' + f(p0.y) + ', ' + f(p0.z) + ', 1]ᵀ</code></p>';

    // 1. Transformación: una por una y con la matriz compuesta.
    html += '<h3>1 · Transformación del vértice</h3>';
    if (steps.length) {
      html += '<ol class="steps">';
      let current = p0;
      steps.forEach(function (step, k) {
        const next = Geo.Matrix4.applyToPoint(step.matrix, current);
        html += '<li><strong>M<sub>' + (k + 1) + '</sub> = ' + esc(T3.label(step.transform, frame.centroid)) + '</strong>: ' +
          pt(current) + ' → ' + pt(next) + '<pre>' + esc(stepLines(step.transform, current, next, frame.centroid).join('\n')) + '</pre></li>';
        current = next;
      });
      html += '</ol>';
    }
    const rows = ['x', 'y', 'z'].map(function (axis, r) {
      return axis + '′ = ' + n(M[r][0]) + '·' + n(p0.x) + ' + ' + n(M[r][1]) + '·' + n(p0.y) + ' + ' + n(M[r][2]) + '·' + n(p0.z) + ' + ' + n(M[r][3]) + ' = ' + f(final[axis]);
    });
    html += '<p class="hint">Con la matriz compuesta, de una sola vez' + (steps.length > 1 ? ' (debe coincidir con los pasos anteriores)' : '') + ':</p>' +
      '<pre>' + esc('P′ = M · P\n' + rows.join('\n') + '\nw′ = 0·x + 0·y + 0·z + 1 = 1') + '</pre>' +
      '<p class="result-line">Resultado: <strong>' + name + '′ = ' + pt(final) + '</strong></p>';

    // 2. Normal del vértice.
    const n0 = frame.original.vertexNormals[i];
    const n1 = frame.result.vertexNormals[i];
    html += '<h3>2 · Normal del vértice</h3>' +
      '<pre>' + esc(
        'n  = promedio de las normales de sus caras = ' + pt(n0) + '\n' +
        'n′ = (M⁻¹)ᵀ · n, luego se normaliza   = ' + pt(n1)
      ) + '</pre>';

    // 3. De la escena a la pantalla.
    const s = frame.screen[i];
    const cam = Geo.Matrix4.applyHomogeneous(frame.camera.matrices.view, [final.x, final.y, final.z, 1]);
    html += '<h3>3 · Proyección a la pantalla</h3>';
    if (s) {
      html += '<pre>' + esc(
        'Cámara:    V · P′      = ' + pt({ x: cam[0], y: cam[1], z: cam[2] }) + '\n' +
        'Recorte:   Proy · V·P′ = (' + s.clip.map(function (v) { return m(v); }).join(', ') + ')\n' +
        'NDC:       ÷ w = ' + n(s.clip[3]) + '     = ' + pt(s.ndc) + '\n' +
        'Pantalla:  (' + f(s.x, 1) + ', ' + f(s.y, 1) + ') px en una vista de ' + Math.round(frame.width) + ' × ' + Math.round(frame.height) + ' px'
      ) + '</pre>' +
      '<p class="hint">' + (frame.camera.projection === 'ortogonal'
        ? 'En proyección ortogonal w = 1: el tamaño no depende de la distancia.'
        : 'En perspectiva w = −z de la cámara: al dividir entre w, lo lejano se ve más pequeño.') + '</p>';
    } else {
      html += '<p class="hint">Este vértice está detrás de la cámara (w ≤ 0), por eso no se dibuja.</p>';
    }

    // 4. Iluminación de Phong en el vértice.
    const ph = frame.phong[i];
    html += '<h3>4 · Iluminación de Phong en ' + name + '′</h3>' +
      '<p class="hint">I = ka·Ia + Σ [ kd·Il·(N·L) + ks·Il·(R·V)ⁿ ], con R = 2(N·L)N − L. Los colores van de 0 a 1 (rojo, verde, azul).</p>';
    const lines = ['N = ' + pt(ph.N) + '      V = ' + pt(ph.V)];
    ph.terms.forEach(function (t) {
      if (t.kind === 'ambiental') {
        lines.push('', 'Luz ambiental: ka·Ia·color = ' + colorText(t.ambient));
        return;
      }
      lines.push('', 'Luz ' + t.kind + ':  L = ' + pt(t.L));
      lines.push('  N·L = ' + f(t.NdotL, 4) + (t.NdotL <= 0 ? '  → la luz no llega a esta cara (sin difusa ni especular)' : ''));
      if (t.NdotL > 0) {
        lines.push('  R = ' + pt(t.R) + '    R·V = ' + f(t.RdotV, 4) + '    (R·V)ⁿ = ' + f(t.specularFactor, 4));
      }
      lines.push('  difusa = ' + colorText(t.diffuse) + '    especular = ' + colorText(t.specular));
    });
    if (!ph.terms.length) lines.push('', 'No hay luces encendidas: el vértice queda negro.');
    html += '<pre>' + esc(lines.join('\n')) + '</pre>';
    const shown = { r: Math.min(1, ph.color.r), g: Math.min(1, ph.color.g), b: Math.min(1, ph.color.b) };
    html += '<p class="result-line"><span class="color-chip" style="background:' + Geo.Lighting.rgbToHex(shown) + '"></span>' +
      'Color en ' + name + '′: <strong>' + colorText(shown) + '</strong> = ' + Geo.Lighting.rgbToHex(shown) +
      (ph.color.r > 1 || ph.color.g > 1 || ph.color.b > 1 ? ' (los valores mayores que 1 se recortan a 1)' : '') + '</p>';
    if (frame.shading === 'plano') {
      html += '<p class="hint">En sombreado <strong>plano</strong> cada cara se pinta con un solo color, calculado en su centro con la normal de la cara; este cálculo usa la normal del vértice, como en Gouraud y Phong.</p>';
    }

    el.innerHTML = html;
  }

  Geo.Panels3D = {
    matrixHTML: matrixHTML,
    renderMatrices: renderMatrices,
    renderCoordinates: renderCoordinates,
    renderExplanation: renderExplanation,
    stepLines: stepLines
  };
})(window.Geo = window.Geo || {});
