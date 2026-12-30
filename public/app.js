const state = {
  catalog: { stops: [], adjacency: {}, nameByCode: {} },
  routes: [],
  selectedRouteId: null,
  editingStopId: null,
  transferringStopId: null
};

const els = {
  dbBadge: document.getElementById('dbBadge'),
  alertContainer: document.getElementById('alertContainer'),
  createRouteForm: document.getElementById('createRouteForm'),
  newRouteNumber: document.getElementById('newRouteNumber'),
  routeList: document.getElementById('routeList'),
  emptyRouteState: document.getElementById('emptyRouteState'),
  routeDetails: document.getElementById('routeDetails'),
  selectedRouteTitle: document.getElementById('selectedRouteTitle'),
  selectedRouteId: document.getElementById('selectedRouteId'),
  circularBadge: document.getElementById('circularBadge'),
  editRouteBtn: document.getElementById('editRouteBtn'),
  deleteRouteBtn: document.getElementById('deleteRouteBtn'),
  addStopForm: document.getElementById('addStopForm'),
  addStopSelect: document.getElementById('addStopSelect'),
  addStopPosition: document.getElementById('addStopPosition'),
  stopsCount: document.getElementById('stopsCount'),
  stopList: document.getElementById('stopList'),
  networkMap: document.getElementById('networkMap'),
  catalogTableBody: document.getElementById('catalogTableBody'),
  editRouteModal: document.getElementById('editRouteModal'),
  editRouteForm: document.getElementById('editRouteForm'),
  editRouteNumberInput: document.getElementById('editRouteNumberInput'),
  editStopModal: document.getElementById('editStopModal'),
  editStopMeta: document.getElementById('editStopMeta'),
  editStopForm: document.getElementById('editStopForm'),
  editStopSelect: document.getElementById('editStopSelect'),
  transferStopModal: document.getElementById('transferStopModal'),
  transferStopMeta: document.getElementById('transferStopMeta'),
  transferStopForm: document.getElementById('transferStopForm'),
  transferTargetRoute: document.getElementById('transferTargetRoute'),
  transferTargetPosition: document.getElementById('transferTargetPosition')
};

function notify(message, type = 'warning') {
  const div = document.createElement('div');
  div.className = `alert alert-${type}`;
  const text = document.createElement('span');
  text.textContent = message;
  const close = document.createElement('button');
  close.className = 'alert-close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть');
  close.textContent = '×';
  close.onclick = () => div.remove();
  div.append(text, close);
  els.alertContainer.appendChild(div);
  setTimeout(() => div.remove(), type === 'warning' ? 6500 : 3200);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Ошибка сервера (${res.status})`);
  }
  return data;
}

function getSelectedRoute() {
  return state.routes.find((r) => r.id === state.selectedRouteId) || null;
}

function pluralStops(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} остановка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} остановки`;
  return `${n} остановок`;
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function fillStopSelect(selectEl, selectedCode = '') {
  selectEl.innerHTML = '';
  for (const stop of state.catalog.stops) {
    const opt = document.createElement('option');
    opt.value = stop.code;
    opt.textContent = `${stop.name} (${stop.code})`;
    if (stop.code === selectedCode) opt.selected = true;
    selectEl.appendChild(opt);
  }
}

function fillPositionSelect(selectEl, stops) {
  selectEl.innerHTML = '';
  const startOpt = document.createElement('option');
  startOpt.value = '0';
  startOpt.textContent = 'В начало маршрута (позиция 1)';
  selectEl.appendChild(startOpt);

  for (let i = 0; i < stops.length; i++) {
    const opt = document.createElement('option');
    opt.value = String(i + 1);
    const isLast = i === stops.length - 1;
    opt.textContent = isLast
      ? `В конец (после «${stops[i].name}»)`
      : `После «${stops[i].name}» (позиция ${i + 2})`;
    if (isLast) opt.selected = true;
    selectEl.appendChild(opt);
  }

  if (stops.length === 0) {
    startOpt.selected = true;
  }
}

function renderCatalogTable() {
  els.catalogTableBody.innerHTML = '';
  for (const stop of state.catalog.stops) {
    const tr = document.createElement('tr');
    const codeTd = document.createElement('td');
    const codeEl = document.createElement('code');
    codeEl.textContent = stop.code;
    codeTd.appendChild(codeEl);

    const nameTd = document.createElement('td');
    nameTd.textContent = stop.name;

    const adjTd = document.createElement('td');
    const targets = (state.catalog.adjacency[stop.code] || [])
      .map((c) => `${state.catalog.nameByCode[c] || c} (${c})`)
      .join(', ');
    adjTd.textContent = targets || '— нет исходящих связей';

    tr.append(codeTd, nameTd, adjTd);
    els.catalogTableBody.appendChild(tr);
  }
}

function renderRoutes() {
  els.routeList.innerHTML = '';
  if (state.routes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Маршрутов пока нет.';
    els.routeList.appendChild(empty);
    return;
  }

  for (const route of state.routes) {
    const card = document.createElement('div');
    card.className = `route-card ${route.id === state.selectedRouteId ? 'active' : ''}`;
    card.onclick = () => {
      state.selectedRouteId = route.id;
      renderAll();
    };

    const top = document.createElement('div');
    top.className = 'route-card-top';
    const title = document.createElement('span');
    title.textContent = `Маршрут №${route.number}`;
    top.appendChild(title);

    if (route.isCircular) {
      const badge = document.createElement('span');
      badge.className = 'badge badge-ring';
      badge.textContent = 'Кольцо';
      top.appendChild(badge);
    }

    const meta = document.createElement('div');
    meta.className = 'route-card-meta';
    const countSpan = document.createElement('span');
    countSpan.textContent = pluralStops(route.stops.length);
    const idSpan = document.createElement('code');
    idSpan.textContent = route.id;
    meta.append(countSpan, idSpan);

    card.append(top, meta);
    els.routeList.appendChild(card);
  }
}

function renderSelectedRoute() {
  const route = getSelectedRoute();
  if (!route) {
    els.emptyRouteState.classList.remove('hidden');
    els.routeDetails.classList.add('hidden');
    return;
  }

  els.emptyRouteState.classList.add('hidden');
  els.routeDetails.classList.remove('hidden');

  els.selectedRouteTitle.textContent = `Маршрут №${route.number}`;
  els.selectedRouteId.textContent = route.id;
  els.circularBadge.classList.toggle('hidden', !route.isCircular);
  els.stopsCount.textContent = pluralStops(route.stops.length);

  fillStopSelect(els.addStopSelect, els.addStopSelect.value);
  fillPositionSelect(els.addStopPosition, route.stops);

  els.stopList.innerHTML = '';
  if (route.stops.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'В маршруте пока нет остановок. Добавьте первую выше.';
    els.stopList.appendChild(li);
    return;
  }

  route.stops.forEach((stop, idx) => {
    const li = document.createElement('li');
    li.className = 'stop-item';

    const indexEl = document.createElement('div');
    indexEl.className = 'stop-index';
    indexEl.textContent = String(idx + 1);

    const infoEl = document.createElement('div');
    const nameEl = document.createElement('div');
    nameEl.className = 'stop-name';
    nameEl.textContent = `${stop.name} (${stop.stopCode})`;
    const idEl = document.createElement('div');
    idEl.className = 'id-chip';
    idEl.innerHTML = `ID: <code>${stop.id}</code>`;
    infoEl.append(nameEl, idEl);

    const controls = document.createElement('div');
    controls.className = 'stop-controls';

    const upBtn = document.createElement('button');
    upBtn.className = 'btn btn-secondary btn-sm';
    upBtn.textContent = '↑';
    upBtn.title = 'Переместить выше';
    upBtn.disabled = idx === 0;
    upBtn.onclick = () => moveStop(route.id, stop.id, idx - 1);

    const downBtn = document.createElement('button');
    downBtn.className = 'btn btn-secondary btn-sm';
    downBtn.textContent = '↓';
    downBtn.title = 'Переместить ниже';
    downBtn.disabled = idx === route.stops.length - 1;
    downBtn.onclick = () => moveStop(route.id, stop.id, idx + 1);

    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-secondary btn-sm';
    editBtn.textContent = 'Изменить';
    editBtn.onclick = () => openEditStopModal(stop);

    const transferBtn = document.createElement('button');
    transferBtn.className = 'btn btn-secondary btn-sm';
    transferBtn.textContent = 'Перенести';
    transferBtn.disabled = state.routes.length < 2;
    transferBtn.onclick = () => openTransferStopModal(stop);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-danger-outline btn-sm';
    delBtn.textContent = 'Удалить';
    delBtn.onclick = () => deleteStop(route.id, stop.id);

    controls.append(upBtn, downBtn, editBtn, transferBtn, delBtn);
    li.append(indexEl, infoEl, controls);
    els.stopList.appendChild(li);
  });
}

function renderMap() {
  const svg = els.networkMap;
  const ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';

  const defs = document.createElementNS(ns, 'defs');
  const markers = [
    { id: 'arrow-default', color: '#94a3b8' },
    { id: 'arrow-active', color: '#6d28d9' },
    { id: 'arrow-ring', color: '#0b8a7d' }
  ];
  for (const m of markers) {
    const marker = document.createElementNS(ns, 'marker');
    marker.setAttribute('id', m.id);
    marker.setAttribute('markerWidth', '9');
    marker.setAttribute('markerHeight', '9');
    marker.setAttribute('refX', '24');
    marker.setAttribute('refY', '3');
    marker.setAttribute('orient', 'auto');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M0,0 L0,6 L8,3 z');
    path.setAttribute('fill', m.color);
    marker.appendChild(path);
    defs.appendChild(marker);
  }
  svg.appendChild(defs);

  const byCode = Object.fromEntries(state.catalog.stops.map((s) => [s.code, s]));
  const activeRoute = getSelectedRoute();
  const activeEdgeSet = new Set();
  const activeNodeSet = new Set();

  if (activeRoute) {
    for (let i = 0; i < activeRoute.stops.length; i++) {
      activeNodeSet.add(activeRoute.stops[i].stopCode);
      if (i < activeRoute.stops.length - 1) {
        activeEdgeSet.add(`${activeRoute.stops[i].stopCode}->${activeRoute.stops[i + 1].stopCode}`);
      }
    }
  }

  const edges = [];
  for (const [fromCode, targets] of Object.entries(state.catalog.adjacency)) {
    for (const toCode of targets) {
      edges.push({ fromCode, toCode, key: `${fromCode}->${toCode}` });
    }
  }

  edges.sort((a, b) => Number(activeEdgeSet.has(a.key)) - Number(activeEdgeSet.has(b.key)));

  for (const edge of edges) {
    const from = byCode[edge.fromCode];
    const to = byCode[edge.toCode];
    if (!from || !to) continue;

    const isActive = activeEdgeSet.has(edge.key);
    const hasReverse = (state.catalog.adjacency[edge.toCode] || []).includes(edge.fromCode);

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const offset = hasReverse ? 10 : 0;
    const nx = (-dy / dist) * offset;
    const ny = (dx / dist) * offset;
    const cx = (from.x + to.x) / 2 + nx;
    const cy = (from.y + to.y) / 2 + ny;

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`);

    if (isActive) {
      const cls = activeRoute?.isCircular ? 'edge-line active-ring' : 'edge-line active-edge';
      const markerId = activeRoute?.isCircular ? 'url(#arrow-ring)' : 'url(#arrow-active)';
      path.setAttribute('class', cls);
      path.setAttribute('marker-end', markerId);
    } else {
      path.setAttribute('class', 'edge-line');
      path.setAttribute('marker-end', 'url(#arrow-default)');
    }
    svg.appendChild(path);
  }

  for (const stop of state.catalog.stops) {
    const isActive = activeNodeSet.has(stop.code);
    const g = document.createElementNS(ns, 'g');

    const title = document.createElementNS(ns, 'title');
    const outNames = (state.catalog.adjacency[stop.code] || [])
      .map((c) => state.catalog.nameByCode[c] || c)
      .join(', ');
    title.textContent = `${stop.name} (${stop.code}) → ${outNames || 'нет связей'}`;
    g.appendChild(title);

    const circle = document.createElementNS(ns, 'circle');
    circle.setAttribute('cx', stop.x);
    circle.setAttribute('cy', stop.y);
    circle.setAttribute('r', isActive ? 17 : 14);
    circle.setAttribute(
      'class',
      isActive
        ? activeRoute?.isCircular
          ? 'node-circle active-ring-node'
          : 'node-circle active-node'
        : 'node-circle'
    );

    const code = document.createElementNS(ns, 'text');
    code.setAttribute('x', stop.x);
    code.setAttribute('y', stop.y);
    code.setAttribute('class', `node-code ${isActive ? 'active-code' : ''}`);
    code.textContent = stop.code;

    const label = document.createElementNS(ns, 'text');
    label.setAttribute('x', stop.x);
    label.setAttribute('y', stop.y - 23);
    label.setAttribute('class', 'node-label');
    label.textContent = stop.name;

    g.append(circle, code, label);
    svg.appendChild(g);
  }
}

function renderAll() {
  renderRoutes();
  renderSelectedRoute();
  renderMap();
}

async function refreshRoutes(keepSelected = true) {
  state.routes = await api('/api/routes');
  if (!keepSelected || !state.routes.some((r) => r.id === state.selectedRouteId)) {
    state.selectedRouteId = state.routes[0]?.id || null;
  }
  renderAll();
}

async function moveStop(routeId, stopInstanceId, targetPosition) {
  try {
    await api(`/api/routes/${routeId}/stops/${stopInstanceId}/move`, {
      method: 'POST',
      body: JSON.stringify({ targetPosition })
    });
    await refreshRoutes();
    notify('Остановка перемещена.', 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
}

async function deleteStop(routeId, stopInstanceId) {
  try {
    await api(`/api/routes/${routeId}/stops/${stopInstanceId}`, { method: 'DELETE' });
    await refreshRoutes();
    notify('Остановка удалена из маршрута.', 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
}

function openEditStopModal(stop) {
  state.editingStopId = stop.id;
  els.editStopMeta.textContent = `Текущая остановка: ${stop.name} (ID: ${stop.id})`;
  fillStopSelect(els.editStopSelect, stop.stopCode);
  openModal('editStopModal');
}

function openTransferStopModal(stop) {
  state.transferringStopId = stop.id;
  const sourceRoute = getSelectedRoute();
  els.transferStopMeta.textContent = `Остановка «${stop.name}» из маршрута №${sourceRoute?.number}`;

  els.transferTargetRoute.innerHTML = '';
  const candidates = state.routes.filter((r) => r.id !== sourceRoute?.id);
  for (const r of candidates) {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = `Маршрут №${r.number} (${pluralStops(r.stops.length)})`;
    els.transferTargetRoute.appendChild(opt);
  }
  updateTransferPositions();
  openModal('transferStopModal');
}

function updateTransferPositions() {
  const targetRoute = state.routes.find((r) => r.id === els.transferTargetRoute.value);
  fillPositionSelect(els.transferTargetPosition, targetRoute ? targetRoute.stops : []);
}

els.createRouteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const number = Number(els.newRouteNumber.value);
    const created = await api('/api/routes', {
      method: 'POST',
      body: JSON.stringify({ number })
    });
    els.newRouteNumber.value = '';
    state.selectedRouteId = created.id;
    await refreshRoutes(true);
    notify(`Создан маршрут №${created.number}.`, 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

els.editRouteBtn.addEventListener('click', () => {
  const route = getSelectedRoute();
  if (!route) return;
  els.editRouteNumberInput.value = String(route.number);
  openModal('editRouteModal');
});

els.editRouteForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const route = getSelectedRoute();
  if (!route) return;
  try {
    const number = Number(els.editRouteNumberInput.value);
    await api(`/api/routes/${route.id}`, {
      method: 'PUT',
      body: JSON.stringify({ number })
    });
    closeModal('editRouteModal');
    await refreshRoutes(true);
    notify(`Номер маршрута обновлён на №${number}.`, 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

els.deleteRouteBtn.addEventListener('click', async () => {
  const route = getSelectedRoute();
  if (!route) return;
  if (!confirm(`Удалить маршрут №${route.number}?`)) return;
  try {
    await api(`/api/routes/${route.id}`, { method: 'DELETE' });
    await refreshRoutes(false);
    notify(`Маршрут №${route.number} удалён.`, 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

els.addStopForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const route = getSelectedRoute();
  if (!route) return;
  try {
    const stopCode = els.addStopSelect.value;
    const position = Number(els.addStopPosition.value);
    await api(`/api/routes/${route.id}/stops`, {
      method: 'POST',
      body: JSON.stringify({ stopCode, position })
    });
    await refreshRoutes(true);
    notify('Остановка добавлена в маршрут.', 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

els.editStopForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const route = getSelectedRoute();
  if (!route || !state.editingStopId) return;
  try {
    await api(`/api/routes/${route.id}/stops/${state.editingStopId}`, {
      method: 'PUT',
      body: JSON.stringify({ stopCode: els.editStopSelect.value })
    });
    closeModal('editStopModal');
    await refreshRoutes(true);
    notify('Остановка изменена.', 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

els.transferTargetRoute.addEventListener('change', updateTransferPositions);

els.transferStopForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.transferringStopId) return;
  try {
    await api(`/api/stops/${state.transferringStopId}/transfer`, {
      method: 'POST',
      body: JSON.stringify({
        targetRouteId: els.transferTargetRoute.value,
        targetPosition: Number(els.transferTargetPosition.value)
      })
    });
    closeModal('transferStopModal');
    await refreshRoutes(true);
    notify('Остановка успешно перенесена.', 'success');
  } catch (err) {
    notify(err.message, 'warning');
  }
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});

async function init() {
  try {
    const [health, catalog] = await Promise.all([api('/api/health'), api('/api/catalog')]);
    els.dbBadge.textContent = health.dbMode === 'mysql' ? 'БД: MySQL' : 'БД: JSON-демо';
    state.catalog = catalog;
    renderCatalogTable();
    await refreshRoutes(false);
  } catch (err) {
    els.dbBadge.textContent = 'Ошибка подключения';
    notify(`Не удалось загрузить данные: ${err.message}`, 'warning');
  }
}

init();
