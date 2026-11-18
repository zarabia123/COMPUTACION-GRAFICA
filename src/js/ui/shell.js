/**
 * shell.js — Pestañas «Laboratorio 2D | Laboratorio 3D» de GeoMatriz Studio.
 *
 * Cada laboratorio tiene su área de trabajo y sus botones de la barra superior
 * (elementos con data-mode="2d" o data-mode="3d"); aquí solo se muestra uno u otro.
 * El 3D se inicia la primera vez que se abre (main3d.js). El modo se recuerda en la
 * dirección (#3d), para poder abrir el programa directamente en el laboratorio 3D.
 */
(function (Geo) {
  'use strict';

  const TITLES = { '2d': 'GeoMatriz Studio · Laboratorio 2D', '3d': 'GeoMatriz Studio · Laboratorio 3D' };
  const tabs = Array.prototype.slice.call(document.querySelectorAll('[data-mode-tab]'));
  let mode = null;
  let app3d = null;

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    tabs.forEach(function (tab) {
      const active = tab.getAttribute('data-mode-tab') === mode;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll('[data-mode]').forEach(function (node) {
      node.hidden = node.getAttribute('data-mode') !== mode;
    });
    document.title = TITLES[mode];
    document.body.setAttribute('data-active-mode', mode);
    if (mode === '3d') {
      if (!app3d) app3d = Geo.Main3D.start();
      else app3d.fit();
    }
    try {
      history.replaceState(null, '', mode === '3d' ? '#3d' : '#2d');
    } catch (e) {
      // Algunos navegadores no permiten cambiar la dirección de un archivo local: no importa.
    }
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { setMode(tab.getAttribute('data-mode-tab')); });
    // Flechas izquierda y derecha para cambiar de pestaña con el teclado.
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      setMode(next.getAttribute('data-mode-tab'));
    });
  });

  // Ventana «Guía» del laboratorio 3D (la del 2D la maneja main.js).
  const guide3d = document.getElementById('guideDialog3d');
  document.getElementById('guideBtn3d').addEventListener('click', function () {
    if (typeof guide3d.showModal === 'function') guide3d.showModal();
    else guide3d.setAttribute('open', '');
  });
  function closeGuide() {
    if (typeof guide3d.close === 'function') guide3d.close();
    else guide3d.removeAttribute('open');
  }
  guide3d.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeGuide); });
  guide3d.addEventListener('click', function (e) { if (e.target === guide3d) closeGuide(); });

  setMode(location.hash === '#3d' ? '3d' : '2d');

  Geo.Shell = { setMode: setMode, mode: function () { return mode; } };
})(window.Geo = window.Geo || {});
