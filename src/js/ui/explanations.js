/**
 * explanations.js — Explicación educativa del cálculo de un vértice.
 *
 * Muestra el mismo resultado por dos caminos:
 *  1. Transformación por transformación, con su fórmula y los números sustituidos.
 *  2. De una sola vez con la matriz compuesta: P′ = M · P.
 * Que ambos coincidan es la idea central de la composición de matrices.
 * Las fórmulas se escriben con notación tipo LaTeX y 2 decimales (ver tex.js).
 */
(function (Geo) {
  'use strict';

  const T = Geo.Tex;
  const f = T.num;
  const n = T.par;
  const pt = T.pt;
  const esc = Geo.Panels.esc;

  const x = T.v('x'), y = T.v('y');
  const xp = T.v('x', '', true), yp = T.v('y', '', true);
  const th = T.v('θ');
  const cos = T.op('cos') + ' ' + th, sin = T.op('sin') + ' ' + th;

  /** Filas (para Geo.Tex.align) de un paso con los valores del punto p sustituidos. */
  function stepRows(t, p, q, centroid) {
    const P = t.params;
    const rows = [];
    if (t.type === 'T') {
      rows.push({ lhs: xp, rhs: [x + ' + ' + T.v('t', 'x'), n(p.x) + ' + ' + n(P.tx), f(q.x)] });
      rows.push({ lhs: yp, rhs: [y + ' + ' + T.v('t', 'y'), n(p.y) + ' + ' + n(P.ty), f(q.y)] });
      return rows;
    }

    const pivot = Geo.Transforms.resolvePivot(P.pivot, centroid);
    const hasPivot = pivot.x !== 0 || pivot.y !== 0;
    // Con pivote: se trabaja con el punto relativo al pivote (x − px, y − py).
    const rx = p.x - pivot.x;
    const ry = p.y - pivot.y;
    if (hasPivot) {
      rows.push({ line: T.text('Pivote ') + T.inline(T.v('p') + ' = ' + pt(pivot)) + T.text(': el punto se lleva al origen.') });
      rows.push({ line: T.inline(T.v('P') + ' − ' + T.v('p') + ' = ' + pt(p) + ' − ' + pt(pivot) + ' = ' + T.tuple([rx, ry])) });
      rows.push({ gap: true });
    }

    let ox, oy;
    if (t.type === 'R') {
      const rad = Geo.Transforms.toRadians(P.angle);
      const c = Math.cos(rad), s = Math.sin(rad);
      rows.push({ line: T.inline(th + ' = ' + f(P.angle) + '°, ' + cos + ' = ' + f(c) + ', ' + sin + ' = ' + f(s)) });
      ox = rx * c - ry * s;
      oy = rx * s + ry * c;
      rows.push({ lhs: xp, rhs: [x + ' ' + cos + ' − ' + y + ' ' + sin, n(rx) + ' · ' + n(c) + ' − ' + n(ry) + ' · ' + n(s), f(ox)] });
      rows.push({ lhs: yp, rhs: [x + ' ' + sin + ' + ' + y + ' ' + cos, n(rx) + ' · ' + n(s) + ' + ' + n(ry) + ' · ' + n(c), f(oy)] });
    } else {
      ox = P.sx * rx;
      oy = P.sy * ry;
      rows.push({ lhs: xp, rhs: [T.v('s', 'x') + x, n(P.sx) + ' · ' + n(rx), f(ox)] });
      rows.push({ lhs: yp, rhs: [T.v('s', 'y') + y, n(P.sy) + ' · ' + n(ry), f(oy)] });
    }
    if (hasPivot) {
      rows.push({ gap: true });
      rows.push({ line: T.text('Se regresa al pivote:') });
      rows.push({ line: T.inline(T.v('P', '', true) + ' = ' + T.tuple([ox, oy]) + ' + ' + pt(pivot) + ' = ' + pt(q)) });
    }
    return rows;
  }

  /**
   * @param {HTMLElement} el
   * @param {number} index        vértice elegido
   * @param {Array} original      vértices originales
   * @param {object} composition  resultado de Geo.Transforms.compose
   * @param {object} centroid
   */
  function render(el, index, original, composition, centroid, options) {
    const opts = options || {};
    const p0 = original[index];
    if (!p0) { el.innerHTML = '<p class="empty">Dibuja o elige una figura para ver el cálculo de sus puntos.</p>'; return; }
    const name = Geo.Shapes.vertexName(index);
    const M = composition.matrix;
    const final = Geo.Matrix.applyToPoint(M, p0);
    const result = T.inline(T.v(name, '', true) + ' = ' + pt(final));
    const sections = [];

    const intro = '<p class="x-intro">Punto original en coordenadas homogéneas: ' +
      T.inline(T.v(name) + ' = ' + T.tuple([p0.x, p0.y, 1]) + '<sup>T</sup>') + '</p>';

    // Camino 1: transformación por transformación.
    if (composition.steps.length) {
      let body = '<ol class="steps">';
      let current = p0;
      composition.steps.forEach(function (step, i) {
        const next = Geo.Matrix.applyToPoint(step.matrix, current);
        body += '<li><strong>' + T.inline(T.v('M', i + 1)) + ' · ' + esc(Geo.Transforms.label(step.transform, centroid)) +
          '</strong>: ' + T.inline(pt(current) + ' → ' + pt(next)) +
          T.align(stepRows(step.transform, current, next, centroid)) + '</li>';
        current = next;
      });
      body += '</ol>';
      sections.push({ key: '1', title: 'Camino 1 · Una transformación a la vez', summary: result, body: body });
    }

    // Camino 2: matriz compuesta. Como la fila 3 es [0 0 1], basta con las dos primeras.
    const m = function (ij) { return T.v('m', ij); };
    const body2 = T.align([
        { line: T.inline(T.v('P', '', true) + ' = ' + T.v('M') + ' · ' + T.v('P')) },
        { gap: true },
        { lhs: xp, rhs: [m('11') + x + ' + ' + m('12') + y + ' + ' + m('13'),
          n(M[0][0]) + ' · ' + n(p0.x) + ' + ' + n(M[0][1]) + ' · ' + n(p0.y) + ' + ' + n(M[0][2]), f(final.x)] },
        { lhs: yp, rhs: [m('21') + x + ' + ' + m('22') + y + ' + ' + m('23'),
          n(M[1][0]) + ' · ' + n(p0.x) + ' + ' + n(M[1][1]) + ' · ' + n(p0.y) + ' + ' + n(M[1][2]), f(final.y)] },
        { lhs: T.v('w', '', true), rhs: ['0 · ' + x + ' + 0 · ' + y + ' + 1', '1'] }
      ]) +
      '<p class="result-line">Resultado: <strong>' + result + '</strong>' +
      (composition.steps.length > 1 ? ' — coincide con el camino 1.' : '') + '</p>';
    sections.push({ key: composition.steps.length ? '2' : '1',
      title: (composition.steps.length ? 'Camino 2 · ' : '') + 'Con la matriz compuesta', summary: result, body: body2 });

    T.steps(el, intro, sections, { group: '2d', allOpen: opts.allOpen });
  }

  Geo.Explain = { render: render };
})(window.Geo = window.Geo || {});
