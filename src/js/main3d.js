/**
 * main3d.js — Arranque y ciclo de actualización del laboratorio 3D.
 *
 * Pipeline (igual idea que en 2D, ahora con matrices 4×4):
 *   estado → M = Mn·…·M1 → P′ = M·P y n′ = (M⁻¹)ᵀ·n → V (vista) → Proy → pantalla
 *          → Three.js dibuja con esos datos y con la fórmula de Phong → paneles
 *
 * El laboratorio 3D se crea la primera vez que se abre su pestaña (ver shell.js), para
 * no iniciar WebGL si el usuario solo usa el 2D.
 */
(function (Geo) {
  'use strict';

  const M4 = Geo.Matrix4;
  const V3 = Geo.Vec3;
  const T3 = Geo.Transforms3D;
  const Meshes = Geo.Meshes;

  /** Tiempo que se muestra un aviso informativo antes de ocultarse. */
  const STATUS_MS = 4000;
  /** Hasta cuántos vértices se escriben sus nombres en la escena (la esfera tiene muchos). */
  const MAX_LABELS = 26;

  /** Posiciones de las vistas rápidas (azimut y elevación en grados). */
  const PRESETS = {
    frente: { azimuth: 0, elevation: 0, name: 'Vista de frente (desde +Z)' },
    lado: { azimuth: 90, elevation: 0, name: 'Vista de lado (desde +X)' },
    arriba: { azimuth: 0, elevation: 89.9, name: 'Vista desde arriba (desde +Y)' },
    iso: { azimuth: 45, elevation: 35.264, name: 'Vista isométrica' }
  };

  function start() {
    const state = Geo.State3D.initial();

    const dom = {
      canvas: document.getElementById('canvas3d'),
      canvasWrap: document.getElementById('canvasWrap3d'),
      labels: document.getElementById('labels3d'),
      legend: document.getElementById('legend3d'),
      status: document.getElementById('status3d'),
      webglError: document.getElementById('webglError'),
      matrixList: document.getElementById('matrixList3d'),
      composite: document.getElementById('composite3d'),
      cameraMatrices: document.getElementById('cameraMatrices'),
      coordBody: document.getElementById('coordBody3d'),
      explainVertex: document.getElementById('explainVertex3d'),
      explanation: document.getElementById('explanation3d'),
      presets: document.querySelectorAll('[data-preset]'),
      projectionButtons: document.querySelectorAll('[data-projection]'),
      zoomIn: document.getElementById('zoomIn3d'),
      zoomOut: document.getElementById('zoomOut3d'),
      centerView: document.getElementById('centerView3d')
    };

    let statusTimer = null;
    function setStatus(text, type) {
      clearTimeout(statusTimer);
      dom.status.textContent = text;
      dom.status.className = 'status-message' + (type === 'error' ? ' is-error' : '');
      if (text && type !== 'error') {
        statusTimer = setTimeout(function () { dom.status.textContent = ''; }, STATUS_MS);
      }
    }

    const renderer = Geo.Renderer3D.create(dom.canvas);
    if (!renderer.ok) {
      dom.webglError.textContent = renderer.error + ' Las matrices y los cálculos de abajo sí funcionan.';
      dom.webglError.hidden = false;
    }
    let size = { width: 1, height: 1 };

    // ------------------------------------------------------------ Cálculo

    /** Aristas de la malla: dependen solo de las caras, así que se calculan una vez por objeto. */
    function edgesOf(mesh) {
      if (!mesh.edges) mesh.edges = Meshes.edges(mesh.faces);
      return mesh.edges;
    }

    /** Calcula todo lo que se dibuja y se muestra a partir del estado. */
    function computeFrame() {
      const mesh = state.mesh;
      const vertices = mesh.vertices;
      const centroid = Meshes.centroid(vertices);
      const composition = T3.compose(state.transforms, centroid);
      const M = composition.matrix;
      const N = M4.normalMatrix(M);   // nunca es null: la escala no puede ser 0 (validación)
      const transformN = function (nv) { return V3.normalize(M4.applyMatrix3(N, nv)); };

      const faceNormals = Meshes.faceNormals(vertices, mesh.faces);
      const vertexNormals = Meshes.vertexNormals(vertices, mesh.faces, faceNormals);
      const result = {
        vertices: M4.applyToPoints(M, vertices),
        faceNormals: faceNormals.map(transformN),
        vertexNormals: vertexNormals.map(transformN)
      };

      let compare = null;
      if (state.view.compare && composition.steps.length > 1) {
        compare = M4.applyToPoints(T3.composeReversed(state.transforms, centroid).matrix, vertices);
      }

      const pivots = [];
      composition.steps.forEach(function (s) {
        if (s.transform.type === 'T') return;
        const p = T3.resolvePivot(s.transform.params.pivot, centroid);
        if (p.x !== 0 || p.y !== 0 || p.z !== 0) pivots.push(p);
      });

      const aspect = size.width / size.height;
      const camera = Object.assign({}, state.camera, { matrices: Geo.Camera.matrices(state.camera, aspect) });
      const PV = camera.matrices.viewProjection;
      const toScreen = function (p) { return Geo.Camera.toScreen(PV, p, size.width, size.height); };

      if (state.selectedVertex >= vertices.length) state.selectedVertex = 0;
      const sel = state.selectedVertex;
      const phong = [];
      phong[sel] = Geo.Lighting.phong(result.vertices[sel], result.vertexNormals[sel], state.camera, state.material, state.lights);

      return {
        view: state.view,
        shading: state.shading,
        lights: state.lights,
        material: state.material,
        faces: mesh.faces,
        edges: edgesOf(mesh),
        original: { vertices: vertices, faceNormals: faceNormals, vertexNormals: vertexNormals },
        result: result,
        centroid: centroid,
        composition: composition,
        det: M4.determinant(M),
        normalMatrix: N,
        flipped: M4.determinant(M) < 0,
        compare: compare,
        pivots: pivots,
        camera: camera,
        aspect: aspect,
        width: size.width,
        height: size.height,
        screen: result.vertices.map(toScreen),
        screenOriginal: vertices.map(toScreen),
        toScreen: toScreen,
        selectedVertex: sel,
        phong: phong,
        showOriginal: state.view.showOriginal && composition.steps.length > 0
      };
    }

    // ------------------------------------------------------------ Dibujo

    let pending = false;
    let lastFrame = null;

    function requestRender() {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        renderNow();
      });
    }

    /** Textos sobre la escena (ejes, vértices y luz), ubicados con nuestra proyección. */
    function labelsFor(frame) {
      const out = [];
      const add = function (p, text, cls) {
        const s = frame.toScreen(p);
        if (s && s.x >= -20 && s.y >= -20 && s.x <= frame.width + 20 && s.y <= frame.height + 20) out.push({ x: s.x, y: s.y, text: text, cls: cls });
      };
      if (frame.view.axes) {
        const g = Geo.Renderer3D.GRID_HALF + 0.6;
        add({ x: g, y: 0, z: 0 }, 'X', 'label-axis axis-x');
        add({ x: 0, y: g, z: 0 }, 'Y', 'label-axis axis-y');
        add({ x: 0, y: 0, z: g }, 'Z', 'label-axis axis-z');
      }
      const count = frame.original.vertices.length;
      const transformed = frame.composition.steps.length > 0;
      frame.result.vertices.forEach(function (p, i) {
        const selected = i === frame.selectedVertex;
        if (!selected && (!frame.view.vertices || count > MAX_LABELS)) return;
        add(p, Meshes.vertexName(i, count) + (transformed ? '′' : ''), 'label-vertex' + (selected ? ' is-selected' : ''));
      });
      if (frame.showOriginal && frame.view.vertices && count <= MAX_LABELS) {
        frame.original.vertices.forEach(function (p, i) { add(p, Meshes.vertexName(i, count), 'label-original'); });
      }
      if (frame.lights.point.on) add(frame.lights.point.position, 'Luz', 'label-light');
      return out;
    }

    function renderLabels(frame) {
      dom.labels.innerHTML = labelsFor(frame).map(function (l) {
        return '<span class="' + l.cls + '" style="left:' + l.x.toFixed(1) + 'px;top:' + l.y.toFixed(1) + 'px">' + Geo.Panels.esc(l.text) + '</span>';
      }).join('');
    }

    function renderLegend(frame) {
      const visible = {
        original: frame.showOriginal,
        result: true,
        normals: frame.view.normals !== 'ninguna',
        compare: !!frame.compare,
        pivot: frame.pivots.length > 0,
        light: frame.lights.point.on || frame.lights.directional.on
      };
      dom.legend.querySelectorAll('[data-legend]').forEach(function (item) {
        item.hidden = !visible[item.getAttribute('data-legend')];
      });
    }

    function renderExplainOptions(frame) {
      const count = frame.original.vertices.length;
      if (dom.explainVertex.options.length !== count || dom.explainVertex.getAttribute('data-mesh') !== state.mesh.type) {
        dom.explainVertex.innerHTML = '';
        for (let i = 0; i < count; i++) {
          const opt = document.createElement('option');
          opt.value = String(i);
          opt.textContent = Meshes.vertexName(i, count);
          dom.explainVertex.appendChild(opt);
        }
        dom.explainVertex.setAttribute('data-mesh', state.mesh.type);
      }
      dom.explainVertex.value = String(frame.selectedVertex);
    }

    function renderNow() {
      const frame = computeFrame();
      lastFrame = frame;
      if (renderer.ok) renderer.draw(frame);
      renderLabels(frame);
      renderLegend(frame);
      Geo.Panels3D.renderMatrices(dom.matrixList, dom.composite, dom.cameraMatrices, frame);
      Geo.Panels3D.renderCoordinates(dom.coordBody, frame);
      renderExplainOptions(frame);
      Geo.Panels3D.renderExplanation(dom.explanation, frame);
      controls.refreshTransformLabels();
      dom.projectionButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-projection') === state.camera.projection));
      });
      return frame;
    }

    // ------------------------------------------------------------ Cámara y vista

    function selectVertex(i) {
      state.selectedVertex = i;
      const count = state.mesh.vertices.length;
      setStatus('Vértice ' + Meshes.vertexName(i, count) + ' elegido: su cálculo está en «Paso a paso».', 'ok');
      requestRender();
    }

    function cameraChanged() {
      controls.syncCamera();
      requestRender();
    }

    /** Pone la cámara en una vista rápida, a la misma distancia del objetivo. */
    function applyPreset(key) {
      const p = PRESETS[key];
      const c = state.camera;
      const orbit = Geo.Camera.toOrbit(c.eye, c.target);
      c.eye = Geo.Camera.fromOrbit(c.target, {
        radius: orbit.radius,
        azimuth: Geo.Transforms.toRadians(p.azimuth),
        elevation: Geo.Transforms.toRadians(p.elevation)
      });
      setStatus(p.name + '.', 'ok');
      cameraChanged();
    }

    function resetView() {
      const fresh = Geo.State3D.initialCamera();
      fresh.projection = state.camera.projection;   // se conserva el tipo de proyección
      state.camera = fresh;
      controls.renderAll();
      setStatus('Cámara en la posición inicial.', 'ok');
      requestRender();
    }

    dom.presets.forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    dom.projectionButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        controls.setProjection(b.getAttribute('data-projection'));
        setStatus(b.getAttribute('data-projection') === 'ortogonal'
          ? 'Proyección ortogonal: las paralelas siguen paralelas y el tamaño no depende de la distancia.'
          : 'Proyección en perspectiva: lo lejano se ve más pequeño.', 'ok');
      });
    });
    dom.zoomIn.addEventListener('click', function () { input.zoomBy(1 / 1.25); });
    dom.zoomOut.addEventListener('click', function () { input.zoomBy(1.25); });
    dom.centerView.addEventListener('click', resetView);

    dom.explainVertex.addEventListener('change', function () {
      state.selectedVertex = Number(dom.explainVertex.value) || 0;
      requestRender();
    });
    // Clic en una fila de la tabla de vértices: también elige el vértice.
    dom.coordBody.addEventListener('click', function (e) {
      const row = e.target.closest('tr[data-vertex]');
      if (row) selectVertex(Number(row.getAttribute('data-vertex')));
    });

    const controls = Geo.Controls3D.create({
      state: state,
      onChange: requestRender,
      setStatus: setStatus,
      onReset: function () { state.selectedVertex = 0; }
    });

    const input = Geo.ViewportInput3D.create({
      canvas: dom.canvas,
      state: state,
      onCameraChange: cameraChanged,
      screenOf: function () { return lastFrame ? lastFrame.screen : []; },
      onPick: selectVertex,
      onResetView: resetView
    });

    // ------------------------------------------------------------ Exportar

    /**
     * Dibuja la escena con más densidad de píxeles para exportarla y devuelve el cuadro.
     * restore() vuelve a la densidad de la pantalla.
     */
    const EXPORT_DPR = 2;
    function renderForExport() {
      if (renderer.ok) renderer.resize(size.width, size.height, Math.max(EXPORT_DPR, window.devicePixelRatio || 1));
      return renderNow();
    }
    function restoreAfterExport() {
      if (renderer.ok) renderer.resize(size.width, size.height, window.devicePixelRatio || 1);
      renderNow();
    }

    const exporter = Geo.Export3D.create({
      state: state,
      renderNow: renderForExport,
      restore: restoreAfterExport,
      labelsFor: labelsFor,
      canvas: dom.canvas,
      rendererOk: renderer.ok,
      setStatus: setStatus
    });
    const exportBtn = document.getElementById('exportBtn3d');
    const exportMenu = document.getElementById('exportMenu3d');
    function setExportMenu(open) {
      exportMenu.hidden = !open;
      exportBtn.setAttribute('aria-expanded', String(open));
      if (open) exportMenu.querySelector('button').focus();
    }
    exportBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setExportMenu(exportMenu.hidden);
    });
    document.addEventListener('click', function (e) {
      if (!exportMenu.hidden && !exportMenu.contains(e.target)) setExportMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !exportMenu.hidden) { setExportMenu(false); exportBtn.focus(); }
    });
    exportMenu.querySelectorAll('[data-export3d]').forEach(function (b) {
      b.addEventListener('click', function () {
        setExportMenu(false);
        if (b.getAttribute('data-export3d') === 'escena') exporter.exportScenePNG();
        else exporter.exportReportPDF();
      });
    });

    // ------------------------------------------------------------ Tamaño

    function fitCanvas() {
      const rect = dom.canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;   // pestaña oculta
      size = { width: rect.width, height: rect.height };
      if (renderer.ok) renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
      renderNow();
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(fitCanvas).observe(dom.canvasWrap);
    } else {
      window.addEventListener('resize', fitCanvas);
    }

    controls.renderAll();
    fitCanvas();

    // Acceso para depuración y para medir rendimiento desde la consola.
    Geo.App3D = { state: state, renderNow: renderNow, computeFrame: computeFrame, exporter: exporter, fit: fitCanvas };
    return Geo.App3D;
  }

  Geo.Main3D = { start: start, PRESETS: PRESETS };
})(window.Geo = window.Geo || {});
