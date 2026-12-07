/**
 * tex.js — Notación matemática con aspecto de LaTeX (sin bibliotecas externas).
 *
 * Solo da formato para mostrar resultados: números con 2 decimales, variables en
 * cursiva, fracciones y ecuaciones alineadas en el signo «=» (como el entorno
 * align de LaTeX). Los cálculos se hacen con precisión completa en js/math/;
 * aquí únicamente se redondea lo que se ve.
 */
(function (Geo) {
  'use strict';

  const EPS = 1e-9;
  const DECIMALS = 2;

  function esc(text) {
    return String(text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * Número con 2 decimales y signo menos tipográfico: 0.7071 → "0.71", −2 → "−2".
   * Los enteros se escriben sin decimales (2, no 2.00), como en un libro.
   */
  function num(value, decimals) {
    const d = decimals === undefined ? DECIMALS : decimals;
    if (!isFinite(value)) return String(value);
    const clean = Math.abs(value) < EPS ? 0 : value;
    const rounded = Number(clean.toFixed(d));
    let text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(d);
    if (text === '-0') text = '0';
    return text.replace('-', '−');
  }

  /** Número entre paréntesis si es negativo: 3 · (−2). */
  function par(value, decimals) {
    const s = num(value, decimals);
    return s.charAt(0) === '−' ? '(' + s + ')' : s;
  }

  /** Punto o vector (2D o 3D): (1.5, −2, 0.71). */
  function pt(p, decimals) {
    const values = [p.x, p.y];
    if (p.z !== undefined) values.push(p.z);
    return tuple(values, decimals);
  }
  function tuple(values, decimals) {
    return '(' + values.map(function (v) { return num(v, decimals); }).join(', ') + ')';
  }

  /** Variable en cursiva, con subíndice y prima opcionales: v('x', '', true) → x′. */
  function v(name, sub, prime) {
    return '<i>' + name + '</i>' + (prime ? '′' : '') + (sub ? '<sub>' + sub + '</sub>' : '');
  }

  /** Operador o función en redonda (cos, sin, det…). */
  function op(name) { return '<span class="tx-op">' + name + '</span>'; }

  /** Texto normal dentro de una fórmula (como \text{} de LaTeX). */
  function text(s) { return '<span class="tx-text">' + esc(s) + '</span>'; }

  /** Fracción vertical a/b. */
  function frac(a, b) {
    return '<span class="tx-frac"><span class="tx-num">' + a + '</span><span class="tx-den">' + b + '</span></span>';
  }

  /** Expresión matemática en línea (dentro de un párrafo). */
  function inline(html) { return '<span class="tx">' + html + '</span>'; }

  /**
   * Bloque de ecuaciones alineadas en «=», como \begin{align}.
   * Cada fila es uno de:
   *   { lhs, rhs: [parte, parte, …], note?, label? }  →  lhs = parte = parte   (nota)
   *     una parte puede ser un arreglo [relación, html] para usar ≈, → u otra relación;
   *   { line: html }  →  renglón completo (texto o fórmula sin alinear);
   *   { gap: true }   →  espacio entre grupos.
   * La última parte de cada fila cae siempre en la última columna, así los
   * resultados quedan uno debajo del otro.
   */
  function align(inputRows) {
    // Una fila con fórmula, sustitución y resultado se parte en dos renglones,
    // como en un libro:   y′ = y cos θ − z sin θ
    //                        = 0 · 0 − 1 · 1 = −1
    const rows = [];
    inputRows.forEach(function (r) {
      if (r.rhs && r.rhs.length >= 3) {
        rows.push({ lhs: r.lhs, label: r.label, rhs: [r.rhs[0]], first: true });
        rows.push({ lhs: '', rhs: r.rhs.slice(1), note: r.note, cont: true });
      } else {
        rows.push(r);
      }
    });
    let maxParts = 1;
    let hasLabel = false;
    let hasNote = false;
    rows.forEach(function (r) {
      if (r.rhs) maxParts = Math.max(maxParts, r.rhs.length);
      if (r.label) hasLabel = true;
      if (r.note) hasNote = true;
    });
    const cols = (hasLabel ? 1 : 0) + 1 + 2 * maxParts + (hasNote ? 1 : 0);
    let html = '<div class="tx-block"><table class="tx-align"><tbody>';
    rows.forEach(function (r) {
      if (r.gap) { html += '<tr class="tx-gap"><td colspan="' + cols + '"></td></tr>'; return; }
      if (r.line !== undefined) { html += '<tr><td class="tx-line" colspan="' + cols + '">' + r.line + '</td></tr>'; return; }
      let tr = '<tr' + (r.cont ? ' class="tx-cont"' : '') + '>';
      if (hasLabel) tr += '<td class="tx-label">' + (r.label || '') + '</td>';
      tr += '<td class="tx-lhs">' + r.lhs + '</td>';
      const parts = r.rhs || [];
      const pad = maxParts - parts.length;
      const cell = function (part) {
        const rel = Array.isArray(part) ? part[0] : '=';
        const body = Array.isArray(part) ? part[1] : part;
        return '<td class="tx-rel">' + rel + '</td><td class="tx-rhs">' + body + '</td>';
      };
      if (r.first) {
        // La fórmula ocupa el resto del renglón; su sustitución va en el siguiente.
        tr += '<td class="tx-rel">=</td><td class="tx-rhs" colspan="' + (2 * maxParts - 1) + '">' + parts[0] + '</td>';
      } else {
        parts.forEach(function (part, k) {
          if (k === parts.length - 1) for (let i = 0; i < pad; i++) tr += '<td></td><td></td>';
          tr += cell(part);
        });
      }
      if (hasNote) tr += '<td class="tx-note">' + (r.note ? esc(r.note) : '') + '</td>';
      html += tr + '</tr>';
    });
    return html + '</tbody></table></div>';
  }

  /**
   * Matriz con corchetes (como bmatrix). opts.model = true resalta la columna de
   * traslación y atenúa la última fila [0 … 0 1].
   */
  function matrix(M, opts) {
    const o = opts || {};
    const size = M.length;
    let cells = '';
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        let cls = '';
        if (o.model) cls = j === size - 1 && i < size - 1 ? ' class="m-translate"' : (i === size - 1 ? ' class="m-fixed"' : '');
        cells += '<span' + cls + '>' + num(M[i][j]) + '</span>';
      }
    }
    return '<div class="matrix matrix-' + size + ' ' + (o.cls || '') + '" role="img" aria-label="Matriz ' +
      esc(M.map(function (r) { return r.map(function (x) { return num(x); }).join(', '); }).join('; ')) +
      '">' + cells + '</div>';
  }

  /** «nombre = [matriz]» en una línea, como una ecuación de LaTeX. */
  function matrixEq(lhs, M, opts) {
    return '<div class="tx-mateq"><span class="tx">' + lhs + '<span class="tx-rel">=</span></span>' + matrix(M, opts) + '</div>';
  }

  // Secciones desplegables del «Paso a paso»: qué sección dejó abierta el usuario
  // en cada panel (se conserva aunque el panel se vuelva a dibujar).
  const openState = {};
  const CHEVRON = '<svg class="x-step-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" ' +
    'stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /**
   * Dibuja en el elemento una lista de pasos desplegables (<details>).
   * Cerrado, cada paso muestra su título y su resultado en una sola línea.
   * @param {HTMLElement} el
   * @param {string} intro  HTML que va antes de los pasos
   * @param {Array<{key, title, summary, body}>} list
   * @param {{group: string, allOpen?: boolean}} opts  allOpen: todo abierto (informes)
   */
  function steps(el, intro, list, opts) {
    const group = opts.group;
    const state = openState[group] || (openState[group] = {});
    let html = intro || '';
    list.forEach(function (s, k) {
      const open = opts.allOpen || state[s.key] === true;
      html += '<details class="x-step" data-key="' + s.key + '"' + (open ? ' open' : '') + '>' +
        '<summary><span class="x-step-num">' + (k + 1) + '</span>' +
        '<span class="x-step-title">' + s.title + '</span>' +
        '<span class="x-step-sum">' + (s.summary || '') + '</span>' + CHEVRON + '</summary>' +
        '<div class="x-step-body">' + s.body + '</div></details>';
    });
    el.innerHTML = html;
    if (!el.hasAttribute('data-steps-bound') && !opts.allOpen) {
      el.setAttribute('data-steps-bound', '');
      // «toggle» no burbujea: se escucha en fase de captura.
      el.addEventListener('toggle', function (e) {
        const d = e.target;
        if (d.classList && d.classList.contains('x-step')) state[d.getAttribute('data-key')] = d.open;
      }, true);
    }
  }

  /** Estilos mínimos para los informes exportados (que no cargan estilos.css). */
  const REPORT_CSS = [
    '.tx, .tx-block, .matrix, .tx-mateq { font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif; }',
    '.tx-block { margin: 4px 0; padding: 6px 10px; border: 1px solid #e5e7eb; border-radius: 6px; background: #fff; overflow-x: auto; }',
    '.tx-align { width: auto; border-collapse: collapse; margin: 0; font-size: 10.5pt; }',
    '.tx-align td { padding: 1px 4px; border: 0; white-space: nowrap; font-family: inherit; }',
    '.tx-lhs { text-align: right; } .tx-rel { text-align: center; padding: 1px 6px !important; }',
    '.tx-label, .tx-note, .tx-text, .tx-line { font-family: "Segoe UI", Arial, sans-serif; font-size: 9pt; color: #5b6472; }',
    '.tx-label { padding-right: 12px !important; font-weight: 600; color: #374151; } .tx-gap td { height: 6px; }',
    '.tx-op { font-style: normal; } .tx-frac { display: inline-flex; flex-direction: column; vertical-align: middle; text-align: center; font-size: 90%; }',
    '.tx-num { border-bottom: 1px solid currentColor; padding: 0 2px; } .tx-den { padding: 0 2px; }',
    '.tx-mateq { display: flex; align-items: center; gap: 8px; } .tx-mateq .tx-rel { margin-left: 6px; }',
    '.x-step summary { list-style: none; display: flex; align-items: baseline; gap: 8px; margin: 12px 0 4px; font-weight: 700; }',
    '.x-step summary::-webkit-details-marker { display: none; } .x-step-arrow { display: none; }',
    '.x-step-sum { margin-left: auto; font-weight: 400; color: #5b6472; }'
  ].join('\n');

  Geo.Tex = {
    DECIMALS: DECIMALS,
    esc: esc,
    num: num,
    par: par,
    pt: pt,
    tuple: tuple,
    v: v,
    op: op,
    text: text,
    frac: frac,
    inline: inline,
    align: align,
    matrix: matrix,
    matrixEq: matrixEq,
    steps: steps,
    REPORT_CSS: REPORT_CSS
  };
})(window.Geo = window.Geo || {});
