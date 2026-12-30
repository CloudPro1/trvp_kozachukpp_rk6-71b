const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { INITIAL_CATALOG, INITIAL_ADJACENCY, INITIAL_ROUTES } = require('./seedData');
const { isCircularSequence } = require('./validator');

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function enrichRoutes(rawRoutes, catalog) {
  const byCode = Object.fromEntries(catalog.map((s) => [s.code, s]));
  return rawRoutes
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((route) => {
      const stops = route.stops.map((st, idx) => ({
        id: st.id,
        stopCode: st.stopCode,
        name: byCode[st.stopCode]?.name || st.stopCode,
        position: idx
      }));
      const codes = stops.map((s) => s.stopCode);
      return {
        id: route.id,
        number: route.number,
        isCircular: isCircularSequence(codes),
        stops
      };
    });
}

function createJsonStore(filePath) {
  function ensureFile() {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(filePath)) {
      const initial = {
        catalog: INITIAL_CATALOG,
        adjacency: INITIAL_ADJACENCY,
        routes: INITIAL_ROUTES
      };
      fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
    }
  }

  function read() {
    ensureFile();
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  function write(data) {
    ensureFile();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  return {
    mode: 'json',
    async init() {
      ensureFile();
    },
    async getCatalog() {
      const data = read();
      const nameByCode = Object.fromEntries(data.catalog.map((s) => [s.code, s.name]));
      return { stops: data.catalog, adjacency: data.adjacency, nameByCode };
    },
    async getRoutes() {
      const data = read();
      return enrichRoutes(data.routes, data.catalog);
    },
    async getRouteById(routeId) {
      const routes = await this.getRoutes();
      return routes.find((r) => r.id === routeId) || null;
    },
    async createRoute(number) {
      const data = read();
      if (data.routes.some((r) => r.number === number)) {
        const err = new Error(`Маршрут №${number} уже существует.`);
        err.status = 409;
        throw err;
      }
      const route = { id: makeId('route'), number, stops: [] };
      data.routes.push(route);
      write(data);
      return enrichRoutes([route], data.catalog)[0];
    },
    async updateRoute(routeId, number) {
      const data = read();
      const route = data.routes.find((r) => r.id === routeId);
      if (!route) return null;
      if (data.routes.some((r) => r.number === number && r.id !== routeId)) {
        const err = new Error(`Маршрут №${number} уже существует.`);
        err.status = 409;
        throw err;
      }
      route.number = number;
      write(data);
      return enrichRoutes([route], data.catalog)[0];
    },
    async deleteRoute(routeId) {
      const data = read();
      const idx = data.routes.findIndex((r) => r.id === routeId);
      if (idx === -1) return false;
      data.routes.splice(idx, 1);
      write(data);
      return true;
    },
    async replaceRouteStops(routeId, stopsInput) {
      const data = read();
      const route = data.routes.find((r) => r.id === routeId);
      if (!route) return null;
      route.stops = stopsInput.map((s) => ({
        id: s.id || makeId('rs'),
        stopCode: s.stopCode
      }));
      write(data);
      return enrichRoutes([route], data.catalog)[0];
    },
    async findStopLocation(stopInstanceId) {
      const data = read();
      for (const route of data.routes) {
        const index = route.stops.findIndex((s) => s.id === stopInstanceId);
        if (index !== -1) {
          return {
            routeId: route.id,
            index,
            stop: route.stops[index]
          };
        }
      }
      return null;
    },
    async transferStopAtomic(sourceRouteId, newSourceStops, targetRouteId, newTargetStops) {
      const data = read();
      const src = data.routes.find((r) => r.id === sourceRouteId);
      const tgt = data.routes.find((r) => r.id === targetRouteId);
      if (!src || !tgt) return null;
      src.stops = newSourceStops.map((s) => ({ id: s.id || makeId('rs'), stopCode: s.stopCode }));
      tgt.stops = newTargetStops.map((s) => ({ id: s.id || makeId('rs'), stopCode: s.stopCode }));
      write(data);
      return {
        sourceRoute: enrichRoutes([src], data.catalog)[0],
        targetRoute: enrichRoutes([tgt], data.catalog)[0]
      };
    }
  };
}

function createMysqlStore(config) {
  const mysql = require('mysql2/promise');
  let pool;

  async function getPool() {
    if (!pool) {
      pool = mysql.createPool({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: config.database,
        waitForConnections: true,
        connectionLimit: 10
      });
    }
    return pool;
  }

  return {
    mode: 'mysql',
    async init() {
      const p = await getPool();
      await p.query('SELECT 1');
    },
    async getCatalog() {
      const p = await getPool();
      const [stopRows] = await p.query(
        'SELECT code, name, pos_x AS x, pos_y AS y FROM stop_catalog ORDER BY code'
      );
      const [connRows] = await p.query(
        'SELECT from_stop_code AS fromCode, to_stop_code AS toCode FROM stop_connections ORDER BY from_stop_code, to_stop_code'
      );
      const adjacency = {};
      for (const s of stopRows) adjacency[s.code] = [];
      for (const c of connRows) {
        if (!adjacency[c.fromCode]) adjacency[c.fromCode] = [];
        adjacency[c.fromCode].push(c.toCode);
      }
      const nameByCode = Object.fromEntries(stopRows.map((s) => [s.code, s.name]));
      return { stops: stopRows, adjacency, nameByCode };
    },
    async getRoutes() {
      const p = await getPool();
      const [routeRows] = await p.query('SELECT id, number FROM routes ORDER BY number');
      const [stopRows] = await p.query(
        `SELECT rs.id, rs.route_id AS routeId, rs.stop_code AS stopCode, rs.position, sc.name
         FROM route_stops rs
         JOIN stop_catalog sc ON sc.code = rs.stop_code
         ORDER BY rs.route_id, rs.position`
      );
      const byRoute = {};
      for (const st of stopRows) {
        if (!byRoute[st.routeId]) byRoute[st.routeId] = [];
        byRoute[st.routeId].push({
          id: st.id,
          stopCode: st.stopCode,
          name: st.name,
          position: st.position
        });
      }
      return routeRows.map((r) => {
        const stops = byRoute[r.id] || [];
        return {
          id: r.id,
          number: r.number,
          isCircular: isCircularSequence(stops.map((s) => s.stopCode)),
          stops
        };
      });
    },
    async getRouteById(routeId) {
      const routes = await this.getRoutes();
      return routes.find((r) => r.id === routeId) || null;
    },
    async createRoute(number) {
      const p = await getPool();
      const id = makeId('route');
      try {
        await p.query('INSERT INTO routes (id, number) VALUES (?, ?)', [id, number]);
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          const e = new Error(`Маршрут №${number} уже существует.`);
          e.status = 409;
          throw e;
        }
        throw err;
      }
      return this.getRouteById(id);
    },
    async updateRoute(routeId, number) {
      const p = await getPool();
      try {
        const [res] = await p.query('UPDATE routes SET number = ? WHERE id = ?', [number, routeId]);
        if (res.affectedRows === 0) return null;
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
          const e = new Error(`Маршрут №${number} уже существует.`);
          e.status = 409;
          throw e;
        }
        throw err;
      }
      return this.getRouteById(routeId);
    },
    async deleteRoute(routeId) {
      const p = await getPool();
      const [res] = await p.query('DELETE FROM routes WHERE id = ?', [routeId]);
      return res.affectedRows > 0;
    },
    async replaceRouteStops(routeId, stopsInput) {
      const p = await getPool();
      const conn = await p.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM route_stops WHERE route_id = ?', [routeId]);
        for (let i = 0; i < stopsInput.length; i++) {
          const id = stopsInput[i].id || makeId('rs');
          await conn.query(
            'INSERT INTO route_stops (id, route_id, stop_code, position) VALUES (?, ?, ?, ?)',
            [id, routeId, stopsInput[i].stopCode, i]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return this.getRouteById(routeId);
    },
    async findStopLocation(stopInstanceId) {
      const p = await getPool();
      const [rows] = await p.query(
        'SELECT id, route_id AS routeId, stop_code AS stopCode, position FROM route_stops WHERE id = ?',
        [stopInstanceId]
      );
      if (rows.length === 0) return null;
      return {
        routeId: rows[0].routeId,
        index: rows[0].position,
        stop: { id: rows[0].id, stopCode: rows[0].stopCode }
      };
    },
    async transferStopAtomic(sourceRouteId, newSourceStops, targetRouteId, newTargetStops) {
      const p = await getPool();
      const conn = await p.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM route_stops WHERE route_id = ?', [sourceRouteId]);
        for (let i = 0; i < newSourceStops.length; i++) {
          const id = newSourceStops[i].id || makeId('rs');
          await conn.query(
            'INSERT INTO route_stops (id, route_id, stop_code, position) VALUES (?, ?, ?, ?)',
            [id, sourceRouteId, newSourceStops[i].stopCode, i]
          );
        }
        await conn.query('DELETE FROM route_stops WHERE route_id = ?', [targetRouteId]);
        for (let i = 0; i < newTargetStops.length; i++) {
          const id = newTargetStops[i].id || makeId('rs');
          await conn.query(
            'INSERT INTO route_stops (id, route_id, stop_code, position) VALUES (?, ?, ?, ?)',
            [id, targetRouteId, newTargetStops[i].stopCode, i]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return {
        sourceRoute: await this.getRouteById(sourceRouteId),
        targetRoute: await this.getRouteById(targetRouteId)
      };
    }
  };
}

function createStore() {
  const mode = (process.env.DB_MODE || 'json').toLowerCase();
  if (mode === 'mysql') {
    return createMysqlStore({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'trvp_013'
    });
  }
  return createJsonStore(path.join(__dirname, '..', 'data', 'db.json'));
}

module.exports = { createStore, makeId };
