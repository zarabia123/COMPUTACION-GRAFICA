/**
 * viewport-input3d.js — Interacción con la escena 3D usando el ratón o el dedo.
 *
 *  - Arrastrar: la cámara gira alrededor del objetivo (coordenadas esféricas, camera.js).
 *  - Shift + arrastrar, o botón derecho: desplaza la cámara y el objetivo juntos.
 *  - Rueda o pellizco: acerca o aleja (en perspectiva cambia la distancia; en ortogonal,
 *    el tamaño de la vista).
 *  - Clic sin arrastrar: elige el vértice más cercano al puntero.
 *  - Doble clic: vuelve a la vista inicial.
 * Solo cambia state.camera; el dibujo lo hace main3d.js.
 */
(function (Geo) {
  'use strict';

  const V3 = Geo.Vec3;
  const Cam = Geo.Camera;

  /** Radianes de giro por píxel arrastrado. */
  const ORBIT_SPEED = 0.008;
  /** Elevación máxima (casi 90°): justo encima, la dirección «arriba» no estaría definida. */
  const MAX_ELEVATION = Geo.Transforms.toRadians(89.9);
  /** Límites de la distancia de la cámara al objetivo y del tamaño de la vista ortogonal. */
  const RADIUS_MIN = 1.5, RADIUS_MAX = 40;
  const ORTHO_MIN = 0.5, ORTHO_MAX = 20;
  /** Un clic se convierte en arrastre al moverse más de esto (píxeles). */
  const CLICK_TOLERANCE = 4;
  /** Distancia máxima (píxeles) para elegir un vértice con un clic. */
  const PICK_RADIUS = 16;
  /** El objetivo se mantiene dentro del rango que aceptan los campos de la cámara. */
  const TARGET_LIMIT = 40;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /**
   * @param {object} o
   *   canvas, state, onCameraChange() (redibujar y actualizar los campos), screenOf() → posiciones
   *   de los vértices en pantalla, onPick(index), onResetView()
   */
  function create(o) {
    const canvas = o.canvas;
    const pointers = new Map();
    let drag = null;
    let pinch = null;

    function cam() { return o.state.camera; }

    function orbitBy(dx, dy) {
      const c = cam();
      const orbit = Cam.toOrbit(c.eye, c.target);
      orbit.azimuth -= dx * ORBIT_SPEED;
      orbit.elevation = clamp(orbit.elevation + dy * ORBIT_SPEED, -MAX_ELEVATION, MAX_ELEVATION);
      c.eye = Cam.fromOrbit(c.target, orbit);
    }

    /** Desplaza ojo y objetivo sobre el plano de la pantalla (derecha y arriba de la cámara). */
    function panBy(dx, dy) {
      const c = cam();
      const height = canvas.getBoundingClientRect().height || 1;
      const dist = V3.length(V3.sub(c.eye, c.target));
      // Unidades del mundo por píxel a la distancia del objetivo.
      const perPixel = c.projection === 'ortogonal'
        ? 2 * c.orthoHeight / height
        : 2 * dist * Math.tan(Geo.Transforms.toRadians(c.fov) / 2) / height;
      const V = Cam.lookAt(c.eye, c.target);
      const right = { x: V[0][0], y: V[0][1], z: V[0][2] };
      const up = { x: V[1][0], y: V[1][1], z: V[1][2] };
      const move = V3.add(V3.scale(right, -dx * perPixel), V3.scale(up, dy * perPixel));
      const target = V3.add(c.target, move);
      ['x', 'y', 'z'].forEach(function (k) { target[k] = clamp(target[k], -TARGET_LIMIT, TARGET_LIMIT); });
      const applied = V3.sub(target, c.target);
      c.target = target;
      c.eye = V3.add(c.eye, applied);
    }

    /** factor > 1 aleja, factor < 1 acerca. */
    function zoomBy(factor) {
      const c = cam();
      if (c.projection === 'ortogonal') {
        c.orthoHeight = clamp(c.orthoHeight * factor, ORTHO_MIN, ORTHO_MAX);
      } else {
        const orbit = Cam.toOrbit(c.eye, c.target);
        orbit.radius = clamp(orbit.radius * factor, RADIUS_MIN, RADIUS_MAX);
        c.eye = Cam.fromOrbit(c.target, orbit);
      }
      o.onCameraChange();
    }

    function local(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function pick(p) {
      const screen = o.screenOf();
      let best = -1, bestD = PICK_RADIUS;
      screen.forEach(function (s, i) {
        if (!s) return;
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best >= 0) o.onPick(best);
    }

    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) };
        drag = null;
        return;
      }
      drag = {
        start: local(e), last: local(e), moved: false,
        mode: e.button === 2 || e.shiftKey ? 'pan' : 'orbit'
      };
      canvas.classList.add('is-dragging');
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      const p = local(e);
      pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const pts = Array.from(pointers.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (d > 0 && pinch.dist > 0) zoomBy(pinch.dist / d);
        pinch.dist = d;
        return;
      }
      if (!drag) return;
      const dx = p.x - drag.last.x, dy = p.y - drag.last.y;
      if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > CLICK_TOLERANCE) drag.moved = true;
      if (!drag.moved) return;
      if (drag.mode === 'pan') panBy(dx, dy); else orbitBy(dx, dy);
      drag.last = p;
      o.onCameraChange();
    });

    function end(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (drag && !drag.moved && e.type === 'pointerup') pick(drag.start);
      drag = null;
      canvas.classList.remove('is-dragging');
    }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomBy(e.deltaY > 0 ? 1.1 : 1 / 1.1);
    }, { passive: false });
    canvas.addEventListener('dblclick', function () { o.onResetView(); });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    return {
      zoomBy: zoomBy,
      orbitBy: orbitBy,
      RADIUS_MIN: RADIUS_MIN,
      RADIUS_MAX: RADIUS_MAX
    };
  }

  Geo.ViewportInput3D = { create: create };
})(window.Geo = window.Geo || {});
