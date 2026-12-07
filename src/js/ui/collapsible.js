/**
 * Barra lateral de controles (2D y 3D), como el menú lateral de una aplicación.
 *
 * - Arriba tiene un botón para plegar la barra: plegada solo muestra los íconos de
 *   cada sección y el plano (o la escena) se agranda para ocupar el espacio.
 * - Desplegada, las secciones funcionan como acordeón: abrir una cierra las demás.
 * - Con la barra plegada, un clic en un ícono la despliega y abre esa sección.
 * La barra plegada o no, y la sección abierta, se recuerdan en el navegador.
 */
(function (Geo) {
  'use strict';

  const STORAGE_KEY = 'geomatriz.acordeon';

  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveState(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento */ }
  }

  function svg(paths) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }

  const CHEVRON = svg('<path d="M6 9l6 6 6-6"/>');
  const SIDEBAR = svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/>');

  // Ícono de cada sección (según el id de su título).
  const ICONS = {
    'figure-title': svg('<path d="M12 3l8.5 6.2-3.2 10H6.7L3.5 9.2z"/>'),
    'transforms-title': svg('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
    'object-title': svg('<path d="M12 2.8l8.5 4.7v9L12 21.2l-8.5-4.7v-9z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9.2"/>'),
    'transforms3d-title': svg('<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'),
    'camera-title': svg('<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.7-2.5h7l1.7 2.5h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.5"/>'),
    'light-title': svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')
  };

  // Convierte un panel en sección plegable y devuelve su función para abrir/cerrar.
  function makeSection(panel, key) {
    const head = panel.querySelector(':scope > .panel-head');

    // Todo lo que sigue al encabezado pasa a un cuerpo que se puede ocultar.
    const body = document.createElement('div');
    body.className = 'panel-body';
    body.id = key + '-body';
    while (head.nextSibling) body.appendChild(head.nextSibling);
    panel.appendChild(body);

    // El número del paso se cambia por el ícono de la sección.
    const step = head.querySelector('.step');
    if (step && ICONS[key]) { step.innerHTML = ICONS[key]; step.classList.add('step-icon'); }

    const title = document.getElementById(key);
    const name = title ? title.textContent : 'sección';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'panel-toggle';
    button.setAttribute('aria-controls', body.id);
    button.innerHTML = CHEVRON;
    head.appendChild(button);
    head.classList.add('is-collapsible');

    return function apply(open) {
      panel.classList.toggle('is-collapsed', !open);
      body.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', (open ? 'Ocultar ' : 'Mostrar ') + name);
      // También es la etiqueta flotante del ícono cuando la barra está plegada.
      button.title = name;
    };
  }

  function init() {
    const saved = loadState();
    document.querySelectorAll('.side').forEach(function (side) {
      const sections = [];
      side.querySelectorAll(':scope > .panel').forEach(function (panel) {
        const key = panel.getAttribute('aria-labelledby');
        if (!key || !panel.querySelector(':scope > .panel-head')) return;
        sections.push({ key: key, panel: panel, apply: makeSection(panel, key) });
      });
      if (!sections.length) return;

      // Identificador de la columna: la clave de su primera sección.
      const group = sections[0].key;
      const railKey = 'barra:' + group;
      const workspace = side.closest('.workspace');
      const mode = workspace ? workspace.getAttribute('data-mode') : '';

      // Encabezado de la barra: nombre y botón para plegarla.
      const bar = document.createElement('div');
      bar.className = 'side-head';
      bar.innerHTML = '<span class="side-head-title">Controles' + (mode ? ' ' + mode.toUpperCase() : '') + '</span>';
      const railButton = document.createElement('button');
      railButton.type = 'button';
      railButton.className = 'side-rail-toggle';
      railButton.innerHTML = SIDEBAR;
      bar.appendChild(railButton);
      side.insertBefore(bar, side.firstChild);

      function setRail(folded) {
        if (workspace) workspace.classList.toggle('side-collapsed', folded);
        railButton.setAttribute('aria-expanded', String(!folded));
        railButton.setAttribute('aria-label', folded ? 'Desplegar la barra de controles' : 'Plegar la barra de controles');
        railButton.title = folded ? 'Desplegar barra' : 'Plegar barra';
        saved[railKey] = folded;
        saveState(saved);
      }
      function isFolded() { return !!(workspace && workspace.classList.contains('side-collapsed')); }

      function openOnly(key) {
        sections.forEach(function (s) { s.apply(s.key === key); });
        saved[group] = key;
        saveState(saved);
      }

      // Primera vez: abierta la primera sección; después, la que se dejó abierta.
      const keys = sections.map(function (s) { return s.key; });
      const start = group in saved && (saved[group] === null || keys.indexOf(saved[group]) !== -1)
        ? saved[group] : group;
      sections.forEach(function (s) { s.apply(s.key === start); });
      setRail(saved[railKey] === true);

      railButton.addEventListener('click', function () { setRail(!isFolded()); });

      sections.forEach(function (s) {
        s.panel.querySelector(':scope > .panel-head').addEventListener('click', function () {
          if (isFolded()) {
            // Barra plegada: se despliega y se abre la sección elegida.
            setRail(false);
            openOnly(s.key);
            return;
          }
          openOnly(s.panel.classList.contains('is-collapsed') ? s.key : null);
        });
      });
    });
  }

  Geo.Collapsible = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.Geo = window.Geo || {});
