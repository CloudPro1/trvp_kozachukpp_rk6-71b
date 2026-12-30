require('dotenv').config();
const path = require('path');
const express = require('express');
const { createStore, makeId } = require('./db');
const { validateRouteSequence } = require('./validator');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const store = createStore();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

function parseRouteNumber(value) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    return null;
  }
  return num;
}

function clampPosition(pos, maxLen) {
  if (pos === undefined || pos === null || pos === '') return maxLen;
  const n = Number(pos);
  if (!Number.isInteger(n) || n < 0) return null;
  return Math.min(n, maxLen);
}

app.get('/api/health', async (_req, res) => {
  res.json({ ok: true, dbMode: store.mode });
});

app.get('/api/catalog', async (_req, res, next) => {
  try {
    const catalog = await store.getCatalog();
    res.json(catalog);
  } catch (err) {
    next(err);
  }
});

app.get('/api/routes', async (_req, res, next) => {
  try {
    const routes = await store.getRoutes();
    res.json(routes);
  } catch (err) {
    next(err);
  }
});

app.get('/api/routes/:routeId', async (req, res, next) => {
  try {
    const route = await store.getRouteById(req.params.routeId);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });
    res.json(route);
  } catch (err) {
    next(err);
  }
});

app.post('/api/routes', async (req, res, next) => {
  try {
    const number = parseRouteNumber(req.body?.number);
    if (number === null) {
      return res.status(400).json({ error: 'Номер маршрута должен быть положительным целым числом.' });
    }
    const route = await store.createRoute(number);
    res.status(201).json(route);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

app.put('/api/routes/:routeId', async (req, res, next) => {
  try {
    const number = parseRouteNumber(req.body?.number);
    if (number === null) {
      return res.status(400).json({ error: 'Номер маршрута должен быть положительным целым числом.' });
    }
    const route = await store.updateRoute(req.params.routeId, number);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });
    res.json(route);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});

app.delete('/api/routes/:routeId', async (req, res, next) => {
  try {
    const deleted = await store.deleteRoute(req.params.routeId);
    if (!deleted) return res.status(404).json({ error: 'Маршрут не найден.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/routes/:routeId/stops', async (req, res, next) => {
  try {
    const route = await store.getRouteById(req.params.routeId);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });

    const { stops: catalogStops, adjacency, nameByCode } = await store.getCatalog();
    const stopCode = String(req.body?.stopCode || '').trim();
    if (!catalogStops.some((s) => s.code === stopCode)) {
      return res.status(400).json({ error: 'Выбранная остановка отсутствует в справочнике.' });
    }

    const insertPos = clampPosition(req.body?.position, route.stops.length);
    if (insertPos === null) {
      return res.status(400).json({ error: 'Некорректная позиция для вставки остановки.' });
    }

    const candidate = route.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    candidate.splice(insertPos, 0, { id: makeId('rs'), stopCode });

    const check = validateRouteSequence(
      candidate.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      insertPos,
      `Невозможно добавить остановку в маршрут №${route.number}`
    );
    if (!check.ok) {
      return res.status(400).json({ error: check.error, code: check.code });
    }

    const updated = await store.replaceRouteStops(route.id, candidate);
    res.status(201).json(updated);
  } catch (err) {
    next(err);
  }
});

app.put('/api/routes/:routeId/stops/:stopInstanceId', async (req, res, next) => {
  try {
    const route = await store.getRouteById(req.params.routeId);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });

    const idx = route.stops.findIndex((s) => s.id === req.params.stopInstanceId);
    if (idx === -1) return res.status(404).json({ error: 'Остановка не найдена в маршруте.' });

    const { stops: catalogStops, adjacency, nameByCode } = await store.getCatalog();
    const stopCode = String(req.body?.stopCode || '').trim();
    if (!catalogStops.some((s) => s.code === stopCode)) {
      return res.status(400).json({ error: 'Выбранная остановка отсутствует в справочнике.' });
    }

    const candidate = route.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    candidate[idx].stopCode = stopCode;

    const check = validateRouteSequence(
      candidate.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      idx,
      `Невозможно изменить остановку в маршруте №${route.number}`
    );
    if (!check.ok) {
      return res.status(400).json({ error: check.error, code: check.code });
    }

    const updated = await store.replaceRouteStops(route.id, candidate);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.post('/api/routes/:routeId/stops/:stopInstanceId/move', async (req, res, next) => {
  try {
    const route = await store.getRouteById(req.params.routeId);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });

    const currentIdx = route.stops.findIndex((s) => s.id === req.params.stopInstanceId);
    if (currentIdx === -1) return res.status(404).json({ error: 'Остановка не найдена в маршруте.' });

    const targetPos = Number(req.body?.targetPosition);
    if (!Number.isInteger(targetPos) || targetPos < 0 || targetPos >= route.stops.length) {
      return res.status(400).json({ error: 'Некорректная целевая позиция перемещения.' });
    }
    if (targetPos === currentIdx) {
      return res.json(route);
    }

    const { adjacency, nameByCode } = await store.getCatalog();
    const candidate = route.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    const [moved] = candidate.splice(currentIdx, 1);
    candidate.splice(targetPos, 0, moved);

    const check = validateRouteSequence(
      candidate.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      targetPos,
      `Невозможно переместить остановку в маршруте №${route.number}`
    );
    if (!check.ok) {
      return res.status(400).json({ error: check.error, code: check.code });
    }

    const updated = await store.replaceRouteStops(route.id, candidate);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete('/api/routes/:routeId/stops/:stopInstanceId', async (req, res, next) => {
  try {
    const route = await store.getRouteById(req.params.routeId);
    if (!route) return res.status(404).json({ error: 'Маршрут не найден.' });

    const idx = route.stops.findIndex((s) => s.id === req.params.stopInstanceId);
    if (idx === -1) return res.status(404).json({ error: 'Остановка не найдена в маршруте.' });

    const { adjacency, nameByCode } = await store.getCatalog();
    const candidate = route.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    candidate.splice(idx, 1);

    const check = validateRouteSequence(
      candidate.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      null,
      `Невозможно удалить остановку из маршрута №${route.number}`
    );
    if (!check.ok) {
      return res.status(400).json({ error: check.error, code: check.code });
    }

    const updated = await store.replaceRouteStops(route.id, candidate);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.post('/api/stops/:stopInstanceId/transfer', async (req, res, next) => {
  try {
    const location = await store.findStopLocation(req.params.stopInstanceId);
    if (!location) return res.status(404).json({ error: 'Остановка не найдена.' });

    const targetRouteId = String(req.body?.targetRouteId || '').trim();
    if (!targetRouteId || targetRouteId === location.routeId) {
      return res.status(400).json({ error: 'Выберите другой маршрут для переноса остановки.' });
    }

    const sourceRoute = await store.getRouteById(location.routeId);
    const targetRoute = await store.getRouteById(targetRouteId);
    if (!sourceRoute || !targetRoute) {
      return res.status(404).json({ error: 'Исходный или целевой маршрут не найден.' });
    }

    const insertPos = clampPosition(req.body?.targetPosition, targetRoute.stops.length);
    if (insertPos === null) {
      return res.status(400).json({ error: 'Некорректная позиция в целевом маршруте.' });
    }

    const { adjacency, nameByCode } = await store.getCatalog();

    const newSourceStops = sourceRoute.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    const [removed] = newSourceStops.splice(location.index, 1);

    const srcCheck = validateRouteSequence(
      newSourceStops.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      null,
      `Перенос нарушит исходный маршрут №${sourceRoute.number}`
    );
    if (!srcCheck.ok) {
      return res.status(400).json({ error: srcCheck.error, code: srcCheck.code });
    }

    const newTargetStops = targetRoute.stops.map((s) => ({ id: s.id, stopCode: s.stopCode }));
    newTargetStops.splice(insertPos, 0, removed);

    const tgtCheck = validateRouteSequence(
      newTargetStops.map((s) => s.stopCode),
      adjacency,
      nameByCode,
      insertPos,
      `Невозможно перенести остановку в маршрут №${targetRoute.number}`
    );
    if (!tgtCheck.ok) {
      return res.status(400).json({ error: tgtCheck.error, code: tgtCheck.code });
    }

    const result = await store.transferStopAtomic(
      sourceRoute.id,
      newSourceStops,
      targetRoute.id,
      newTargetStops
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error('[SERVER ERROR]', err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

store
  .init()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Сервер ТРВП-013 запущен: http://localhost:${PORT} (режим БД: ${store.mode})`);
    });
  })
  .catch((err) => {
    console.error('Не удалось подключиться к базе данных:', err.message);
    process.exit(1);
  });
