/**
 * controls3d.js — Controles del laboratorio 3D: objeto, transformaciones, cámara,
 * luces y material.
 *
 * Misma regla que en 2D (controls.js): un valor solo pasa al estado si es válido. Si no
 * lo es, el campo se marca en rojo, se explica el motivo y la escena conserva el último
 * valor válido.
 */
(function (Geo) {
  'use strict';

  const V = Geo.Validation;
  const f = Geo.Matrix.formatNumber;
  const S3 = Geo.State3D;

  /** Deslizadores de cada tipo de campo (el texto admite el rango completo de RULES). */
  const SLIDERS = {
    traslacion: { min: -10, max: 10, step: 0.5 },
    angulo: { min: -360, max: 360, step: 1 },
    escala: { min: -3, max: 3, step: 0.1 },
    campoVision: { min: 10, max: 120, step: 1 },
    tamanoVista: { min: 0.5, max: 20, step: 0.5 },
    intensidad: { min: 0, max: 3, step: 0.05 },
    coeficiente: { min: 0, max: 1, step: 0.05 },
    brillo: { min: 1, max: 256, step: 1 }
  };

  const TYPE_NAMES = { T: 'Traslación', R: 'Rotación', S: 'Escalado' };
  const AXES = ['x', 'y', 'z'];

  /** Crea un elemento con clase y atributos (igual que en controls.js). */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'className') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  /**
   * @param {object} options
   *   state                 — estado del laboratorio 3D (se modifica en el lugar)
   *   onChange()            — pide redibujar
   *   setStatus(text, type) — aviso sobre la escena
   *   onReset()             — se reinició todo (la vista vuelve a la inicial)
   */
  function create(options) {
    const state = options.state;
    const onChange = options.onChange;
    const setStatus = options.setStatus;

    const dom = {
      meshType: document.getElementById('meshType'),
      meshInfo: document.getElementById('meshInfo'),
      viewToggles: document.querySelectorAll('[data-view3d]'),
      normals: document.getElementById('normals3d'),
      transformList: document.getElementById('transformList3d'),
      transformLimit: document.getElementById('transformLimit3d'),
      addButtons: document.querySelectorAll('[data-add3d]'),
      compare: document.getElementById('compare3d'),
      examples: document.getElementById('examples3d'),
      projection: document.querySelectorAll('input[name="projection3d"]'),
      lens: document.getElementById('cameraLens'),
      eye: document.getElementById('cameraEye'),
      target: document.getElementById('cameraTarget'),
      shading: document.getElementById('shading3d'),
      lights: document.getElementById('lightControls'),
      material: document.getElementById('materialControls'),
      resetBtn: document.getElementById('resetBtn3d')
    };

    /** Errores activos: id del campo → mensaje. */
    const errors = new Map();
    let fieldCounter = 0;
    let showingError = false;

    function reportErrors() {
      if (errors.size) {
        setStatus(errors.values().next().value + ' Se mantiene el último valor válido.', 'error');
        showingError = true;
      } else if (showingError) {
        setStatus('', 'ok');
        showingError = false;
      }
    }

    function pruneErrors() {
      Array.from(errors.keys()).forEach(function (id) {
        if (!document.getElementById(id)) errors.delete(id);
      });
      reportErrors();
    }

    /**
     * Campo numérico validado, con deslizador opcional.
     * @param {object} cfg { label, rule, value, slider, compact, check(value) → error | '', onValid(value) }
     * @returns {{ element, set(value) }}  set() actualiza el campo desde fuera (p. ej. al girar la cámara)
     */
    function numberField(cfg) {
      const id = 'g' + (++fieldCounter);
      const input = el('input', {
        id: id, type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
        value: f(cfg.value, 4), 'aria-describedby': id + '-msg'
      });
      const message = el('p', { id: id + '-msg', className: 'field-message' });
      let range = null;

      function apply(value) {
        errors.delete(id);
        input.removeAttribute('aria-invalid');
        message.textContent = '';
        cfg.onValid(value);
        reportErrors();
      }
      function fail(error) {
        errors.set(id, error);
        input.setAttribute('aria-invalid', 'true');
        message.textContent = error;
        reportErrors();
      }
      function check(text) {
        const r = V.validate(text, cfg.rule);
        if (r.ok && cfg.check) {
          const extra = cfg.check(r.value);
          if (extra) return { ok: false, error: extra };
        }
        return r;
      }

      input.addEventListener('input', function () {
        const r = check(input.value);
        if (r.ok) {
          if (range) range.value = String(r.value);
          apply(r.value);
        } else {
          fail(r.error);
        }
      });
      input.addEventListener('blur', function () {
        if (errors.has(id)) return;
        const r = check(input.value);
        if (r.ok) input.value = f(r.value, 4);
      });

      const children = [el('label', { for: id, text: cfg.label })];
      if (cfg.slider) {
        const s = SLIDERS[cfg.rule];
        range = el('input', {
          type: 'range', min: s.min, max: s.max, step: s.step, value: cfg.value,
          'aria-label': cfg.label + ' (deslizador)', tabindex: '-1'
        });
        range.addEventListener('input', function () {
          input.value = range.value;
          const r = check(range.value);
          if (r.ok) apply(r.value); else fail(r.error);
        });
        children.push(el('div', { className: 'field-row' }, [range, input]));
      } else {
        children.push(input);
      }
      children.push(message);

      return {
        element: el('div', { className: 'field' + (cfg.compact ? ' field-compact' : '') }, children),
        /** Muestra un valor nuevo sin tocar el estado (el estado ya lo tiene). */
        set: function (value) {
          if (document.activeElement === input || errors.has(id)) return;
          input.value = f(value, 4);
          if (range) range.value = String(value);
        }
      };
    }

    /**
     * Tres campos x, y, z en una fila para un punto o una dirección.
     * @param {object} cfg { legend, vec, rule, check(candidate) → error | '', onValid() }
     */
    function vectorField(cfg) {
      const fields = AXES.map(function (axis) {
        return numberField({
          label: axis, rule: cfg.rule, value: cfg.vec[axis], compact: true,
          check: cfg.check ? function (value) {
            const candidate = Object.assign({}, cfg.vec);
            candidate[axis] = value;
            return cfg.check(candidate);
          } : null,
          onValid: function (value) { cfg.vec[axis] = value; cfg.onValid(); }
        });
      });
      const element = el('fieldset', { className: 'vector-field' }, [el('legend', { text: cfg.legend })]
        .concat([el('div', { className: 'vector-row' }, fields.map(function (x) { return x.element; }))]));
      return {
        element: element,
        set: function (vec) { fields.forEach(function (x, i) { x.set(vec[AXES[i]]); }); }
      };
    }

    // ------------------------------------------------------------------ Objeto

    Geo.Meshes.TYPES.forEach(function (type) {
      dom.meshType.appendChild(el('option', { value: type, text: Geo.Meshes.NAMES[type] }));
    });

    function renderMeshInfo() {
      const m = state.mesh;
      const c = Geo.Meshes.centroid(m.vertices);
      dom.meshType.value = m.type;
      dom.meshInfo.innerHTML =
        '<span><strong>' + m.vertices.length + '</strong> vértices</span>' +
        '<span><strong>' + Geo.Meshes.edges(m.faces).length + '</strong> aristas</span>' +
        '<span><strong>' + m.faces.length + '</strong> caras</span>' +
        '<span>Centroide <strong>(' + f(c.x) + ', ' + f(c.y) + ', ' + f(c.z) + ')</strong></span>';
    }

    dom.meshType.addEventListener('change', function () {
      state.mesh = Geo.Meshes.create(dom.meshType.value);
      state.selectedVertex = 0;
      renderMeshInfo();
      refreshTransformLabels();
      onChange();
    });

    function syncViewToggles() {
      dom.viewToggles.forEach(function (box) { box.checked = !!state.view[box.getAttribute('data-view3d')]; });
      dom.normals.value = state.view.normals;
      dom.compare.checked = state.view.compare;
    }
    dom.viewToggles.forEach(function (box) {
      box.addEventListener('change', function () {
        state.view[box.getAttribute('data-view3d')] = box.checked;
        onChange();
      });
    });
    dom.normals.addEventListener('change', function () { state.view.normals = dom.normals.value; onChange(); });
    dom.compare.addEventListener('change', function () {
      state.view.compare = dom.compare.checked;
      const active = state.transforms.filter(function (t) { return t.enabled; }).length;
      if (state.view.compare && active < 2) {
        setStatus('Para comparar el orden se necesitan al menos 2 transformaciones activas.', 'error');
      }
      onChange();
    });

    // --------------------------------------------------------- Transformaciones

    let cards = [];

    function refreshLabel(t, card) {
      const centroid = Geo.Meshes.centroid(state.mesh.vertices);
      card.querySelector('.transform-label').textContent = Geo.Transforms3D.label(t, centroid);
    }

    function refreshTransformLabels() {
      cards.forEach(function (c) { refreshLabel(c.transform, c.card); });
    }

    function pivotFields(t, card) {
      const pivot = t.params.pivot;
      const id = 'q' + (++fieldCounter);
      const select = el('select', { id: id });
      [['origen', 'Origen (0, 0, 0)'], ['centroide', 'Centroide del objeto'], ['personalizado', 'Punto personalizado']]
        .forEach(function (o) {
          const opt = el('option', { value: o[0], text: o[1] });
          if (pivot.mode === o[0]) opt.selected = true;
          select.appendChild(opt);
        });
      const custom = vectorField({
        legend: 'Coordenadas del pivote', vec: pivot, rule: 'coordenada',
        onValid: function () { refreshLabel(t, card); onChange(); }
      });
      custom.element.hidden = pivot.mode !== 'personalizado';
      select.addEventListener('change', function () {
        pivot.mode = select.value;
        custom.element.hidden = pivot.mode !== 'personalizado';
        if (custom.element.hidden) {
          custom.element.querySelectorAll('input[type="text"]').forEach(function (i) { errors.delete(i.id); i.removeAttribute('aria-invalid'); });
          custom.element.querySelectorAll('.field-message').forEach(function (m) { m.textContent = ''; });
          reportErrors();
        }
        refreshLabel(t, card);
        onChange();
      });
      return el('div', { className: 'field' }, [el('label', { for: id, text: 'Pivote (centro de la transformación)' }), select, custom.element]);
    }

    /** Selector del eje de rotación: X, Y o Z. */
    function axisControl(t, card) {
      const name = 'axis-' + t.id;
      const options = AXES.map(function (axis) {
        const id = name + '-' + axis;
        const input = el('input', { type: 'radio', name: name, value: axis, id: id });
        input.checked = t.params.axis === axis;
        input.addEventListener('change', function () { t.params.axis = axis; refreshLabel(t, card); onChange(); });
        return el('label', { className: 'segment axis-' + axis, for: id }, [input, el('span', { text: 'Eje ' + axis.toUpperCase() })]);
      });
      return el('fieldset', { className: 'segmented' }, [el('legend', { text: 'Eje de giro' })].concat(options));
    }

    function transformCard(t, index, total) {
      const card = el('li', { className: 'transform-card type-' + t.type + (t.enabled ? '' : ' disabled') });
      cards.push({ transform: t, card: card });
      const enabledId = 'en3-' + t.id;
      const enabled = el('input', { type: 'checkbox', id: enabledId });
      enabled.checked = t.enabled;
      enabled.addEventListener('change', function () {
        t.enabled = enabled.checked;
        card.classList.toggle('disabled', !t.enabled);
        onChange();
      });

      function action(text, title, disabled, handler) {
        const b = el('button', { type: 'button', className: 'icon-btn', title: title, 'aria-label': title, text: text });
        b.disabled = disabled;
        b.addEventListener('click', handler);
        return b;
      }

      card.appendChild(el('div', { className: 'card-head' }, [
        el('label', { className: 'check', for: enabledId }, [enabled, el('span', { text: (index + 1) + '. ' + TYPE_NAMES[t.type] })]),
        el('div', { className: 'card-actions' }, [
          action('↑', 'Aplicar antes', index === 0, function () { move(index, -1); }),
          action('↓', 'Aplicar después', index === total - 1, function () { move(index, 1); }),
          action('✕', 'Eliminar', false, function () { removeTransform(index); })
        ])
      ]));
      card.appendChild(el('p', { className: 'transform-label' }));

      const p = t.params;
      function update(key) {
        return function (value) { p[key] = value; refreshLabel(t, card); onChange(); };
      }
      if (t.type === 'T') {
        card.appendChild(numberField({ label: 'Desplazamiento en x (tx)', rule: 'traslacion', value: p.tx, slider: true, onValid: update('tx') }).element);
        card.appendChild(numberField({ label: 'Desplazamiento en y (ty)', rule: 'traslacion', value: p.ty, slider: true, onValid: update('ty') }).element);
        card.appendChild(numberField({ label: 'Desplazamiento en z (tz)', rule: 'traslacion', value: p.tz, slider: true, onValid: update('tz') }).element);
      } else if (t.type === 'R') {
        card.appendChild(axisControl(t, card));
        card.appendChild(numberField({ label: 'Ángulo θ (grados; positivo = antihorario)', rule: 'angulo', value: p.angle, slider: true, onValid: update('angle') }).element);
        card.appendChild(pivotFields(t, card));
      } else {
        card.appendChild(numberField({ label: 'Escala en x (sx)', rule: 'escala', value: p.sx, slider: true, onValid: update('sx') }).element);
        card.appendChild(numberField({ label: 'Escala en y (sy)', rule: 'escala', value: p.sy, slider: true, onValid: update('sy') }).element);
        card.appendChild(numberField({ label: 'Escala en z (sz)', rule: 'escala', value: p.sz, slider: true, onValid: update('sz') }).element);
        card.appendChild(pivotFields(t, card));
      }
      refreshLabel(t, card);
      return card;
    }

    function renderTransformList() {
      cards = [];
      dom.transformList.innerHTML = '';
      const list = state.transforms;
      if (!list.length) {
        dom.transformList.appendChild(el('li', { className: 'empty', text: 'Aún no hay transformaciones. Agrega una con los botones de arriba.' }));
      }
      list.forEach(function (t, i) { dom.transformList.appendChild(transformCard(t, i, list.length)); });
      const full = list.length >= S3.MAX_TRANSFORMS;
      dom.addButtons.forEach(function (b) { b.disabled = full; });
      dom.transformLimit.textContent = full ? 'Se alcanzó el máximo de ' + S3.MAX_TRANSFORMS + ' transformaciones.' : '';
      pruneErrors();
    }

    function move(index, delta) {
      const list = state.transforms;
      const j = index + delta;
      if (j < 0 || j >= list.length) return;
      const tmp = list[index]; list[index] = list[j]; list[j] = tmp;
      renderTransformList();
      onChange();
    }

    function removeTransform(index) {
      state.transforms.splice(index, 1);
      renderTransformList();
      onChange();
    }

    dom.addButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        if (state.transforms.length >= S3.MAX_TRANSFORMS) return;
        state.transforms.push(S3.makeTransform(b.getAttribute('data-add3d')));
        renderTransformList();
        onChange();
        const last = dom.transformList.lastElementChild;
        const first = last && last.querySelector('input[type="text"]');
        if (first) first.focus();
      });
    });

    // ------------------------------------------------------------------ Cámara

    // state.camera se reemplaza al reiniciar: por eso se lee siempre desde state.
    let cameraFields = null;

    /** La cámara no puede estar en el mismo punto que su objetivo: no habría dirección de mirada. */
    function distinctFrom(other) {
      return function (candidate) {
        const d = Geo.Vec3.length(Geo.Vec3.sub(candidate, other()));
        return d < 0.01 ? 'La cámara y el objetivo no pueden estar en el mismo punto.' : '';
      };
    }

    function renderCamera() {
      const c = state.camera;
      dom.projection.forEach(function (r) { r.checked = r.value === c.projection; });
      dom.lens.innerHTML = '';
      const fov = numberField({ label: 'Campo de visión vertical (grados)', rule: 'campoVision', value: c.fov, slider: true,
        onValid: function (v) { c.fov = v; onChange(); } });
      const ortho = numberField({ label: 'Mitad del alto visible (unidades)', rule: 'tamanoVista', value: c.orthoHeight, slider: true,
        onValid: function (v) { c.orthoHeight = v; onChange(); } });
      fov.element.hidden = c.projection !== 'perspectiva';
      ortho.element.hidden = c.projection !== 'ortogonal';
      dom.lens.appendChild(fov.element);
      dom.lens.appendChild(ortho.element);

      dom.eye.innerHTML = '';
      dom.target.innerHTML = '';
      const eye = vectorField({ legend: 'Posición de la cámara (ojo)', vec: c.eye, rule: 'coordenada',
        check: distinctFrom(function () { return state.camera.target; }), onValid: onChange });
      const target = vectorField({ legend: 'Objetivo (punto al que mira)', vec: c.target, rule: 'coordenada',
        check: distinctFrom(function () { return state.camera.eye; }), onValid: onChange });
      dom.eye.appendChild(eye.element);
      dom.target.appendChild(target.element);
      cameraFields = { fov: fov, ortho: ortho, eye: eye, target: target };
      pruneErrors();
    }

    dom.projection.forEach(function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        setProjection(r.value);
      });
    });

    /** Cambia de proyección (lo usan los botones del panel y los de la barra de la escena). */
    function setProjection(kind) {
      state.camera.projection = kind;
      dom.projection.forEach(function (x) { x.checked = x.value === kind; });
      cameraFields.fov.element.hidden = kind !== 'perspectiva';
      cameraFields.ortho.element.hidden = kind !== 'ortogonal';
      onChange();
    }

    /** Actualiza los números de la cámara cuando se gira o acerca con el ratón. */
    function syncCamera() {
      if (!cameraFields) return;
      cameraFields.eye.set(state.camera.eye);
      cameraFields.target.set(state.camera.target);
      cameraFields.fov.set(state.camera.fov);
      cameraFields.ortho.set(state.camera.orthoHeight);
    }

    // ---------------------------------------------------------- Luces y material

    function colorInput(label, hex, onValid) {
      const id = 'c' + (++fieldCounter);
      const input = el('input', { type: 'color', id: id, value: hex });
      input.addEventListener('input', function () { onValid(input.value); });
      return el('div', { className: 'field field-color' }, [el('label', { for: id, text: label }), input]);
    }

    function nonZero(candidate) {
      return Geo.Vec3.length(candidate) < 1e-6 ? 'La dirección de la luz no puede ser (0, 0, 0).' : '';
    }

    function lightBlock(key, title, help) {
      const light = state.lights[key];
      const id = 'l-' + key;
      const enabled = el('input', { type: 'checkbox', id: id });
      enabled.checked = light.on;
      const body = el('div', { className: 'light-body' });
      enabled.addEventListener('change', function () {
        light.on = enabled.checked;
        block.classList.toggle('disabled', !light.on);
        onChange();
      });
      body.appendChild(el('p', { className: 'hint', text: help }));
      body.appendChild(el('div', { className: 'field-pair-wide' }, [
        colorInput('Color', light.color, function (v) { light.color = v; onChange(); }),
        numberField({ label: 'Intensidad', rule: 'intensidad', value: light.intensity, slider: true,
          onValid: function (v) { light.intensity = v; onChange(); } }).element
      ]));
      if (key === 'point') {
        body.appendChild(vectorField({ legend: 'Posición de la luz', vec: light.position, rule: 'coordenada', onValid: onChange }).element);
      } else if (key === 'directional') {
        body.appendChild(vectorField({ legend: 'Dirección en la que viaja la luz', vec: light.direction, rule: 'coordenada', check: nonZero, onValid: onChange }).element);
      }
      const block = el('div', { className: 'light-card light-' + key + (light.on ? '' : ' disabled') }, [
        el('label', { className: 'check light-title', for: id }, [enabled, el('span', { text: title })]),
        body
      ]);
      return block;
    }

    function renderLights() {
      dom.shading.value = state.shading;
      dom.lights.innerHTML = '';
      dom.lights.appendChild(lightBlock('ambient', 'Luz ambiental', 'Ilumina todo por igual; sin ella, lo que no recibe luz directa queda negro.'));
      dom.lights.appendChild(lightBlock('point', 'Luz puntual', 'Sale de un punto hacia todas las direcciones (como un foco). Es el punto amarillo de la escena.'));
      dom.lights.appendChild(lightBlock('directional', 'Luz direccional', 'Rayos paralelos que llegan desde muy lejos (como el sol).'));

      const m = state.material;
      dom.material.innerHTML = '';
      dom.material.appendChild(colorInput('Color del material', m.color, function (v) { m.color = v; onChange(); }));
      [['ka', 'ka · ambiental'], ['kd', 'kd · difuso'], ['ks', 'ks · especular']].forEach(function (k) {
        dom.material.appendChild(numberField({ label: k[1], rule: 'coeficiente', value: m[k[0]], slider: true,
          onValid: function (v) { m[k[0]] = v; onChange(); } }).element);
      });
      dom.material.appendChild(numberField({ label: 'n · brillo (más alto = reflejo más pequeño)', rule: 'brillo', value: m.shininess, slider: true,
        onValid: function (v) { m.shininess = v; onChange(); } }).element);
      pruneErrors();
    }

    dom.shading.addEventListener('change', function () { state.shading = dom.shading.value; onChange(); });

    // ------------------------------------------------------ Ejemplos y reinicio

    Object.keys(S3.EXAMPLES).forEach(function (key) {
      dom.examples.appendChild(el('option', { value: key, text: S3.EXAMPLES[key].title }));
    });

    dom.examples.addEventListener('change', function () {
      const ex = S3.EXAMPLES[dom.examples.value];
      if (!ex) return;
      const built = ex.build();
      state.mesh = Geo.Meshes.create(built.meshType);
      state.transforms = built.transforms;
      state.view.compare = built.compare;
      state.view.normals = 'ninguna';
      state.view.vertices = true;
      Object.assign(state.view, built.view || {});
      state.selectedVertex = 0;
      renderAll();
      onChange();
      setStatus('Ejemplo cargado: ' + ex.title + '.', 'ok');
    });

    dom.resetBtn.addEventListener('click', function () {
      const fresh = S3.initial();
      Object.keys(fresh).forEach(function (k) { state[k] = fresh[k]; });
      dom.examples.value = '';
      errors.clear();
      renderAll();
      if (options.onReset) options.onReset();
      onChange();
      setStatus('Se reinició el laboratorio 3D: cubo sin transformaciones y cámara inicial.', 'ok');
    });

    function renderAll() {
      renderMeshInfo();
      syncViewToggles();
      renderTransformList();
      renderCamera();
      renderLights();
    }

    return {
      renderAll: renderAll,
      refreshTransformLabels: refreshTransformLabels,
      syncCamera: syncCamera,
      setProjection: setProjection
    };
  }

  Geo.Controls3D = { create: create, TYPE_NAMES: TYPE_NAMES };
})(window.Geo = window.Geo || {});
