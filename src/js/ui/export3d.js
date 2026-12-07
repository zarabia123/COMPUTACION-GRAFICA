/**
 * export3d.js — Exportar el laboratorio 3D.
 *
 *  - Imagen de la escena (PNG): el lienzo WebGL tal como se ve, con los nombres de los
 *    ejes y vértices y un pie con las transformaciones.
 *  - Informe completo (PDF): página con la escena, el objeto, las transformaciones, las
 *    matrices 4×4, la cámara, la iluminación, la tabla de vértices y el paso a paso del
 *    vértice elegido; se abre la ventana de impresión («Guardar como PDF»), como en 2D.
 */
(function (Geo) {
  'use strict';

  const f = Geo.Matrix.formatNumber;
  const esc = Geo.Panels.esc;
  const FONT = '"Segoe UI", Arial, sans-serif';
  const LABEL_COLORS = {
    'label-axis axis-x': '#dc2626', 'label-axis axis-y': '#16a34a', 'label-axis axis-z': '#2563eb',
    'label-light': '#b45309', 'label-original': '#7c4f1f'
  };

  function timestamp() {
    const d = new Date();
    const p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fileStamp() {
    const d = new Date();
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
  }

  /**
   * @param {object} o  state, renderNow() (dibuja en alta resolución), restore(), labelsFor(frame),
   *                    canvas (WebGL), rendererOk, setStatus(text, type)
   */
  function create(o) {
    const state = o.state;

    function chainText(frame) {
      if (!frame.composition.steps.length) return 'Sin transformaciones (M = I)';
      return frame.composition.steps.map(function (s) { return Geo.Transforms3D.label(s.transform, frame.centroid); }).join('  →  ');
    }

    /** Copia la escena a un lienzo 2D y le agrega los textos y un pie. Devuelve { canvas, frame }. */
    function sceneImage() {
      const frame = o.renderNow();   // se dibuja justo antes de copiar el lienzo WebGL
      const dpr = o.canvas.width / frame.width;
      const footer = 64;
      const out = document.createElement('canvas');
      out.width = o.canvas.width;
      out.height = o.canvas.height + Math.round(footer * dpr);
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      if (o.rendererOk) ctx.drawImage(o.canvas, 0, 0);
      ctx.scale(dpr, dpr);

      // Nombres de ejes y vértices (en pantalla son elementos HTML encima del lienzo).
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      o.labelsFor(frame).forEach(function (l) {
        const bold = l.cls.indexOf('label-axis') === 0 || l.cls.indexOf('is-selected') >= 0;
        ctx.font = (bold ? '700 ' : '600 ') + (l.cls.indexOf('label-axis') === 0 ? 16 : 13) + 'px ' + FONT;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.strokeText(l.text, l.x + 6, l.y - 4);
        ctx.fillStyle = LABEL_COLORS[l.cls] || (l.cls.indexOf('is-selected') >= 0 ? '#d32f2f' : '#0f3d38');
        ctx.fillText(l.text, l.x + 6, l.y - 4);
      });

      const y0 = frame.height;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, y0, frame.width, footer);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(0, y0, frame.width, 1);
      ctx.fillStyle = '#111827';
      ctx.font = '700 14px ' + FONT;
      ctx.textBaseline = 'top';
      ctx.fillText('GeoMatriz Studio · Laboratorio 3D · ' + Geo.Meshes.NAMES[state.mesh.type], 14, y0 + 10);
      ctx.font = '13px ' + FONT;
      ctx.fillStyle = '#374151';
      ctx.fillText(chainText(frame) + '   ·   ' + (state.camera.projection === 'ortogonal' ? 'Proyección ortogonal' : 'Perspectiva') +
        '   ·   Sombreado ' + { plano: 'plano', gouraud: 'de Gouraud', phong: 'de Phong' }[state.shading] + '   ·   ' + timestamp(), 14, y0 + 34);
      o.restore();
      return { canvas: out, frame: frame };
    }

    function exportScenePNG() {
      const img = sceneImage();
      const filename = 'geomatriz-3d_' + fileStamp() + '.png';
      img.canvas.toBlob(function (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        o.setStatus('Imagen de la escena guardada. Archivo: ' + filename, 'ok');
      }, 'image/png');
    }

    const REPORT_CSS = [
      '@page { size: A4; margin: 16mm 14mm; }',
      'body { font-family: "Segoe UI", Arial, sans-serif; color: #111827; font-size: 10.5pt; line-height: 1.45; }',
      'header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #1d4ed8; padding-bottom: 8px; margin-bottom: 14px; }',
      'header h1 { margin: 0; font-size: 18pt; color: #1e3a8a; } header p { margin: 0; color: #5b6472; }',
      'h2 { font-size: 13pt; margin: 20px 0 8px; color: #1e3a8a; break-after: avoid; }',
      'h3 { font-size: 11pt; margin: 12px 0 6px; }',
      'img.scene { width: 100%; border: 1px solid #e5e7eb; border-radius: 6px; }',
      'table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 9.5pt; }',
      'th, td { border: 1px solid #e5e7eb; padding: 4px 7px; text-align: left; } th { background: #f1f5f9; }',
      '.mono, td { font-family: Consolas, monospace; } th { font-family: inherit; }',
      '.matrices { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }',
      '.matrix-card, .camera-matrices > div { border: 1px solid #e5e7eb; border-radius: 6px; padding: 8px 10px; break-inside: avoid; }',
      '.matrix-card h3 { margin: 0 0 2px; font-size: 10.5pt; } .matrix-label { margin: 0 0 6px; color: #5b6472; font-family: Consolas, monospace; font-size: 9pt; }',
      '.camera-matrices { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }',
      '.matrix { position: relative; display: inline-grid; gap: 2px 14px; padding: 6px 12px; font-family: Consolas, monospace; font-size: 9.5pt; }',
      '.matrix-3 { grid-template-columns: repeat(3, auto); } .matrix-4 { grid-template-columns: repeat(4, auto); }',
      '.matrix::before, .matrix::after { content: ""; position: absolute; top: 0; bottom: 0; width: 6px; border: 1.5px solid #374151; }',
      '.matrix::before { left: 0; border-right: 0; } .matrix::after { right: 0; border-left: 0; }',
      '.matrix span { text-align: right; min-width: 3ch; } .m-translate { color: #0f766e; font-weight: 700; } .m-fixed { color: #9ca3af; }',
      '.product { font-family: Consolas, monospace; } .det { margin: 6px 0; } .hint { color: #5b6472; font-size: 9.5pt; margin: 4px 0; }',
      'pre { margin: 4px 0; padding: 7px 9px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; font-family: Consolas, monospace; font-size: 9pt; white-space: pre-wrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.steps { margin: 0; padding-left: 20px; } .result-line { margin: 6px 0; font-weight: 600; }',
      '.color-chip { display: inline-block; width: 14px; height: 14px; border-radius: 3px; margin-right: 6px; vertical-align: -2px; border: 1px solid #9ca3af; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.empty { color: #5b6472; }',
      'footer { margin-top: 24px; color: #6b7280; font-size: 9pt; text-align: center; }',
      '.print-bar { position: sticky; top: 0; display: flex; justify-content: flex-end; padding: 10px 0; background: #fff; }',
      '.print-bar button { padding: 8px 16px; border: 0; border-radius: 8px; background: #2563eb; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }',
      '@media print { .print-bar { display: none; } }',
      '@media screen { body { max-width: 900px; margin: 0 auto; padding: 0 20px 40px; } }'
    ].join('\n');

    function exportReportPDF() {
      // Se abre la ventana en el mismo clic para que el navegador no la bloquee.
      const win = window.open('', '_blank');
      if (!win) {
        o.setStatus('El navegador bloqueó la ventana del informe. Permite las ventanas emergentes e inténtalo de nuevo.', 'error');
        return;
      }
      const img = sceneImage();
      const frame = img.frame;
      const count = frame.original.vertices.length;

      const list = document.createElement('div');
      const composite = document.createElement('div');
      const cameraBox = document.createElement('div');
      Geo.Panels3D.renderMatrices(list, composite, cameraBox, frame);
      const body = document.createElement('tbody');
      Geo.Panels3D.renderCoordinates(body, frame);
      const explanation = document.createElement('div');
      Geo.Panels3D.renderExplanation(explanation, frame, { allOpen: true });

      const transforms = frame.composition.steps.length
        ? '<ol>' + frame.composition.steps.map(function (s) {
            return '<li><strong>' + Geo.Controls3D.TYPE_NAMES[s.transform.type] + '</strong>: <span class="mono">' +
              esc(Geo.Transforms3D.label(s.transform, frame.centroid)) + '</span></li>';
          }).join('') + '</ol>'
        : '<p class="empty">No hay transformaciones activas: el objeto no cambia (M = I).</p>';

      const L = state.lights, m = state.material;
      const onOff = function (x) { return x.on ? 'Encendida' : 'Apagada'; };
      const vec = function (p) { return '(' + f(p.x) + ', ' + f(p.y) + ', ' + f(p.z) + ')'; };
      const lightsTable = '<table><thead><tr><th>Luz</th><th>Estado</th><th>Color</th><th>Intensidad</th><th>Posición / dirección</th></tr></thead><tbody>' +
        '<tr><th>Ambiental</th><td>' + onOff(L.ambient) + '</td><td>' + L.ambient.color + '</td><td>' + f(L.ambient.intensity) + '</td><td>—</td></tr>' +
        '<tr><th>Puntual</th><td>' + onOff(L.point) + '</td><td>' + L.point.color + '</td><td>' + f(L.point.intensity) + '</td><td>' + vec(L.point.position) + '</td></tr>' +
        '<tr><th>Direccional</th><td>' + onOff(L.directional) + '</td><td>' + L.directional.color + '</td><td>' + f(L.directional.intensity) + '</td><td>' + vec(L.directional.direction) + '</td></tr>' +
        '</tbody></table>' +
        '<p>Material: color ' + m.color + ', ka = ' + f(m.ka) + ', kd = ' + f(m.kd) + ', ks = ' + f(m.ks) + ', n = ' + f(m.shininess) +
        '. Sombreado: ' + { plano: 'plano', gouraud: 'de Gouraud', phong: 'de Phong' }[state.shading] + '.</p>';

      const html = '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
        '<title>Informe GeoMatriz Studio 3D — ' + esc(timestamp()) + '</title><style>' + REPORT_CSS + '\n' + Geo.Tex.REPORT_CSS + '</style></head><body>' +
        '<div class="print-bar"><button onclick="window.print()">Guardar como PDF / Imprimir</button></div>' +
        '<header><div><h1>GeoMatriz Studio · 3D</h1><p>Informe de la transformación</p></div><p>' + esc(timestamp()) + '</p></header>' +
        '<h2>1. Escena</h2><img class="scene" src="' + img.canvas.toDataURL('image/png') + '" alt="Escena 3D con el objeto original y el transformado">' +
        '<h2>2. Objeto</h2><p>' + esc(Geo.Meshes.NAMES[state.mesh.type]) + ': ' + count + ' vértices, ' + frame.edges.length + ' aristas y ' + frame.faces.length +
        ' caras. Centroide ' + vec(frame.centroid) + '.</p>' +
        '<h2>3. Transformaciones (en orden de aplicación)</h2>' + transforms +
        '<h2>4. Matrices homogéneas 4×4</h2><div class="matrices">' + list.innerHTML + '</div>' + composite.innerHTML +
        '<h2>5. Cámara y proyección</h2>' + cameraBox.innerHTML.replace('<h3>Cámara</h3>', '') +
        '<h2>6. Iluminación</h2>' + lightsTable +
        '<h2>7. Coordenadas homogéneas</h2><table><thead><tr><th>Vértice</th><th>Original (x, y, z, 1)</th><th>Transformado (x′, y′, z′, 1)</th></tr></thead><tbody>' +
        body.innerHTML + '</tbody></table>' +
        '<h2>8. Cálculo paso a paso del vértice ' + Geo.Meshes.vertexName(frame.selectedVertex, count) + '</h2>' + explanation.innerHTML +
        '<footer>Generado con GeoMatriz Studio · ' + esc(timestamp()) + '</footer>' +
        '<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 300); });<\/script>' +
        '</body></html>';

      win.document.open();
      win.document.write(html);
      win.document.close();
      o.setStatus('Informe abierto. En la ventana de impresión elige «Guardar como PDF».', 'ok');
    }

    return { exportScenePNG: exportScenePNG, exportReportPDF: exportReportPDF };
  }

  Geo.Export3D = { create: create };
})(window.Geo = window.Geo || {});
