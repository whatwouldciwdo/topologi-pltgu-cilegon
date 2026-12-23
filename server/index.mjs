import 'dotenv/config';
import http from 'node:http';
import os from 'node:os';
import express from 'express';
import pg from 'pg';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createYjsRoomManager } from './yjsRooms.mjs';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.API_PORT || process.env.PORT || 3001);
const HOST = process.env.API_HOST || '0.0.0.0';
const PUBLIC_URL = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '') || null;
const DEFAULT_DB_NAME = (process.env.POSTGRES_DB || 'topologi_pltgu').trim() || 'topologi_pltgu';
const RAW_DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://pltgu_admin:pltgu_cilegon_2025@127.0.0.1:5432/pltgu_topologi';

function resolveDatabaseConfig(rawUrl, fallbackDbName) {
  try {
    const parsed = new URL(rawUrl);
    let dbName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
    if (!dbName) {
      dbName = fallbackDbName;
      parsed.pathname = `/${encodeURIComponent(dbName)}`;
    }
    const adminUrl = new URL(parsed.toString());
    adminUrl.pathname = '/postgres';
    const hostPort = `${parsed.hostname}:${parsed.port || '5432'}`;
    return {
      connectionString: parsed.toString(),
      adminConnectionString: adminUrl.toString(),
      dbName,
      displayTarget: `${hostPort}/${dbName}`,
    };
  } catch {
    return {
      connectionString: rawUrl,
      adminConnectionString: null,
      dbName: fallbackDbName,
      displayTarget: '(custom DATABASE_URL)',
    };
  }
}

const dbConfig = resolveDatabaseConfig(RAW_DATABASE_URL, DEFAULT_DB_NAME);
const sslOption =
  process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined;

const pool = new Pool({
  connectionString: dbConfig.connectionString,
  ssl: sslOption,
  max: 10,
  idleTimeoutMillis: 30000,
});

const yjsManager = createYjsRoomManager(pool);

const app = express();
app.use(express.json({ limit: '15mb' }));

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(id) {
  return typeof id === 'string' && UUID_RE.test(id);
}

function validateDoc(doc) {
  if (!doc || typeof doc !== 'object') return 'Dokumen topologi harus berupa objek.';
  if (!doc.meta || typeof doc.meta.projectTitle !== 'string') return 'Metadata dokumen tidak lengkap.';
  if (!Array.isArray(doc.vlans)) return 'Field vlans harus berupa array.';
  if (!Array.isArray(doc.nodes)) return 'Field nodes harus berupa array.';
  if (!Array.isArray(doc.edges)) return 'Field edges harus berupa array.';
  return null;
}

const SAFE_DB_NAME_RE = /^[a-zA-Z0-9_-]{1,63}$/;

async function ensureDatabaseExists() {
  if (!dbConfig.adminConnectionString || !SAFE_DB_NAME_RE.test(dbConfig.dbName)) {
    return false;
  }
  const adminPool = new Pool({
    connectionString: dbConfig.adminConnectionString,
    ssl: sslOption,
    max: 1,
    connectionTimeoutMillis: 8000,
  });
  try {
    const exists = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbConfig.dbName],
    );
    if (exists.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${dbConfig.dbName}"`);
      console.log(`[DB] Database "${dbConfig.dbName}" berhasil dibuat otomatis di PostgreSQL.`);
    }
    return true;
  } catch (err) {
    if (err && typeof err === 'object' && err.code === '42P04') {
      return true;
    }
    throw err;
  } finally {
    await adminPool.end().catch(() => {});
  }
}

async function ensureSchema() {
  const initSqlPath = path.resolve(__dirname, '../db/init.sql');
  if (fs.existsSync(initSqlPath)) {
    const sql = fs.readFileSync(initSqlPath, 'utf8');
    try {
      await pool.query(sql);
    } catch (err) {
      if (err && typeof err === 'object' && err.code === '3D000') {
        const created = await ensureDatabaseExists();
        if (created) {
          await pool.query(sql);
          return;
        }
      }
      throw err;
    }
  }
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const entries of Object.values(nets)) {
    for (const info of entries || []) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT NOW() AS server_time, (SELECT COUNT(*)::int FROM workspaces) AS workspace_count',
    );
    res.json({
      ok: true,
      database: 'postgresql',
      realtime: 'yjs-websocket',
      lanIps: getLanIps(),
      publicUrl: PUBLIC_URL,
      serverTime: result.rows[0].server_time,
      workspaceCount: result.rows[0].workspace_count,
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Database tidak dapat dihubungi',
    });
  }
});

// List all workspaces (summary + live online peer counts)
app.get('/api/workspaces', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name,
        description,
        revision,
        (
          SELECT COUNT(*)::int
          FROM jsonb_array_elements(nodes) AS elem
          WHERE elem->>'type' = 'device'
        ) AS device_count,
        jsonb_array_length(edges) AS edge_count,
        jsonb_array_length(vlans) AS vlan_count,
        created_at,
        updated_at
      FROM workspaces
      ORDER BY updated_at DESC, created_at DESC
    `);

    const onlineCounts = yjsManager.getOnlineCounts();

    res.json({
      workspaces: result.rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        revision: r.revision,
        deviceCount: r.device_count,
        edgeCount: r.edge_count,
        vlanCount: r.vlan_count,
        onlinePeers: onlineCounts[r.id] || 0,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
    });
  } catch (err) {
    console.error('[GET /api/workspaces]', err);
    res.status(500).json({ error: 'Gagal mengambil daftar workspace dari PostgreSQL.' });
  }
});

// Get full workspace by ID
app.get('/api/workspaces/:id', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  try {
    await yjsManager.flushWorkspace(req.params.id);
    const result = await pool.query(
      `SELECT id, name, description, meta, vlans, nodes, edges, revision, created_at, updated_at
       FROM workspaces WHERE id = $1`,
      [req.params.id],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    const r = result.rows[0];
    res.json({
      id: r.id,
      name: r.name,
      description: r.description,
      revision: r.revision,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      doc: {
        meta: r.meta,
        vlans: r.vlans,
        nodes: r.nodes,
        edges: r.edges,
      },
    });
  } catch (err) {
    console.error('[GET /api/workspaces/:id]', err);
    res.status(500).json({ error: 'Gagal memuat workspace.' });
  }
});

// Create workspace (from doc or cloned from an existing workspace)
app.post('/api/workspaces', async (req, res) => {
  try {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const cloneFromId = req.body?.cloneFromId;

    if (!rawName) {
      res.status(400).json({ error: 'Nama workspace wajib diisi.' });
      return;
    }

    let doc = req.body?.doc;
    if (!doc && cloneFromId) {
      if (!isValidUuid(cloneFromId)) {
        res.status(400).json({ error: 'ID sumber duplikasi tidak valid.' });
        return;
      }
      await yjsManager.flushWorkspace(cloneFromId);
      const src = await pool.query(
        'SELECT meta, vlans, nodes, edges FROM workspaces WHERE id = $1',
        [cloneFromId],
      );
      if (src.rowCount === 0) {
        res.status(404).json({ error: 'Workspace sumber duplikasi tidak ditemukan.' });
        return;
      }
      doc = {
        meta: src.rows[0].meta,
        vlans: src.rows[0].vlans,
        nodes: src.rows[0].nodes,
        edges: src.rows[0].edges,
      };
    }

    const docErr = validateDoc(doc);
    if (docErr) {
      res.status(400).json({ error: docErr });
      return;
    }

    const inserted = await pool.query(
      `INSERT INTO workspaces (name, description, meta, vlans, nodes, edges)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb)
       RETURNING id, name, description, meta, vlans, nodes, edges, revision, created_at, updated_at`,
      [
        rawName,
        description,
        JSON.stringify(doc.meta),
        JSON.stringify(doc.vlans),
        JSON.stringify(doc.nodes),
        JSON.stringify(doc.edges),
      ],
    );
    const r = inserted.rows[0];
    res.status(201).json({
      id: r.id,
      name: r.name,
      description: r.description,
      revision: r.revision,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      doc: {
        meta: r.meta,
        vlans: r.vlans,
        nodes: r.nodes,
        edges: r.edges,
      },
    });
  } catch (err) {
    console.error('[POST /api/workspaces]', err);
    res.status(500).json({ error: 'Gagal membuat workspace baru di PostgreSQL.' });
  }
});

// Save/update workspace topology document (fallback REST save; also pushes to live Yjs room)
app.put('/api/workspaces/:id', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  const doc = req.body?.doc ?? req.body;
  const docErr = validateDoc(doc);
  if (docErr) {
    res.status(400).json({ error: docErr });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE workspaces
       SET meta = $2::jsonb,
           vlans = $3::jsonb,
           nodes = $4::jsonb,
           edges = $5::jsonb,
           yjs_state = NULL,
           revision = revision + 1
       WHERE id = $1
       RETURNING id, revision, updated_at`,
      [
        req.params.id,
        JSON.stringify(doc.meta),
        JSON.stringify(doc.vlans),
        JSON.stringify(doc.nodes),
        JSON.stringify(doc.edges),
      ],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    await yjsManager.syncRestDocToRoom(req.params.id, doc);
    res.json({
      id: result.rows[0].id,
      revision: result.rows[0].revision,
      updatedAt: result.rows[0].updated_at,
    });
  } catch (err) {
    console.error('[PUT /api/workspaces/:id]', err);
    res.status(500).json({ error: 'Gagal menyimpan perubahan ke PostgreSQL.' });
  }
});

// Rename or update workspace description
app.patch('/api/workspaces/:id', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : undefined;
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : undefined;

  if (name !== undefined && !name) {
    res.status(400).json({ error: 'Nama workspace tidak boleh kosong.' });
    return;
  }
  try {
    const result = await pool.query(
      `UPDATE workspaces
       SET name = COALESCE($2, name),
           description = COALESCE($3, description)
       WHERE id = $1
       RETURNING id, name, description, revision, updated_at`,
      [req.params.id, name ?? null, description ?? null],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    res.json({
      id: result.rows[0].id,
      name: result.rows[0].name,
      description: result.rows[0].description,
      revision: result.rows[0].revision,
      updatedAt: result.rows[0].updated_at,
    });
  } catch (err) {
    console.error('[PATCH /api/workspaces/:id]', err);
    res.status(500).json({ error: 'Gagal memperbarui info workspace.' });
  }
});

// Delete workspace (prevent deleting the last workspace)
app.delete('/api/workspaces/:id', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  try {
    const countRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM workspaces');
    if (countRes.rows[0].cnt <= 1) {
      res.status(400).json({ error: 'Minimal harus tersisa 1 workspace aktif.' });
      return;
    }
    yjsManager.closeWorkspaceRoom(req.params.id);
    const delRes = await pool.query('DELETE FROM workspaces WHERE id = $1 RETURNING id', [
      req.params.id,
    ]);
    if (delRes.rowCount === 0) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    console.error('[DELETE /api/workspaces/:id]', err);
    res.status(500).json({ error: 'Gagal menghapus workspace.' });
  }
});

// List snapshots for workspace
app.get('/api/workspaces/:id/snapshots', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  try {
    const result = await pool.query(
      `SELECT
         id,
         workspace_id,
         revision,
         label,
         (
           SELECT COUNT(*)::int
           FROM jsonb_array_elements(doc->'nodes') AS elem
           WHERE elem->>'type' = 'device'
         ) AS device_count,
         jsonb_array_length(doc->'edges') AS edge_count,
         created_at
       FROM workspace_snapshots
       WHERE workspace_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.params.id],
    );
    res.json({
      snapshots: result.rows.map((r) => ({
        id: r.id,
        workspaceId: r.workspace_id,
        revision: r.revision,
        label: r.label,
        deviceCount: r.device_count,
        edgeCount: r.edge_count,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('[GET /api/workspaces/:id/snapshots]', err);
    res.status(500).json({ error: 'Gagal mengambil riwayat snapshot.' });
  }
});

// Create checkpoint snapshot for workspace
app.post('/api/workspaces/:id/snapshots', async (req, res) => {
  if (!isValidUuid(req.params.id)) {
    res.status(400).json({ error: 'ID workspace tidak valid.' });
    return;
  }
  const label =
    typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim()
      : 'Checkpoint Manual';

  try {
    await yjsManager.flushWorkspace(req.params.id);
    const ws = await pool.query(
      'SELECT meta, vlans, nodes, edges, revision FROM workspaces WHERE id = $1',
      [req.params.id],
    );
    if (ws.rowCount === 0) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    const r = ws.rows[0];
    const doc =
      req.body?.doc && !validateDoc(req.body.doc)
        ? req.body.doc
        : { meta: r.meta, vlans: r.vlans, nodes: r.nodes, edges: r.edges };

    const ins = await pool.query(
      `INSERT INTO workspace_snapshots (workspace_id, revision, label, doc)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id, workspace_id, revision, label, created_at`,
      [req.params.id, r.revision, label, JSON.stringify(doc)],
    );
    const snap = ins.rows[0];
    res.status(201).json({
      id: snap.id,
      workspaceId: snap.workspace_id,
      revision: snap.revision,
      label: snap.label,
      deviceCount: doc.nodes.filter((n) => n.type === 'device').length,
      edgeCount: doc.edges.length,
      createdAt: snap.created_at,
    });
  } catch (err) {
    console.error('[POST /api/workspaces/:id/snapshots]', err);
    res.status(500).json({ error: 'Gagal menyimpan checkpoint snapshot.' });
  }
});

// Restore workspace from snapshot (also live-broadcasts restored doc to all Yjs peers!)
app.post('/api/workspaces/:id/snapshots/:snapId/restore', async (req, res) => {
  if (!isValidUuid(req.params.id) || !isValidUuid(req.params.snapId)) {
    res.status(400).json({ error: 'ID workspace atau snapshot tidak valid.' });
    return;
  }
  await yjsManager.flushWorkspace(req.params.id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const curWs = await client.query(
      'SELECT meta, vlans, nodes, edges, revision FROM workspaces WHERE id = $1 FOR UPDATE',
      [req.params.id],
    );
    if (curWs.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    const snapRes = await client.query(
      'SELECT id, label, revision, doc FROM workspace_snapshots WHERE id = $1 AND workspace_id = $2',
      [req.params.snapId, req.params.id],
    );
    if (snapRes.rowCount === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Snapshot tidak ditemukan.' });
      return;
    }

    const cur = curWs.rows[0];
    await client.query(
      `INSERT INTO workspace_snapshots (workspace_id, revision, label, doc)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [
        req.params.id,
        cur.revision,
        `Auto-backup sebelum restore (${snapRes.rows[0].label})`,
        JSON.stringify({ meta: cur.meta, vlans: cur.vlans, nodes: cur.nodes, edges: cur.edges }),
      ],
    );

    const restoredDoc = snapRes.rows[0].doc;
    const upd = await client.query(
      `UPDATE workspaces
       SET meta = $2::jsonb,
           vlans = $3::jsonb,
           nodes = $4::jsonb,
           edges = $5::jsonb,
           yjs_state = NULL,
           revision = revision + 1
       WHERE id = $1
       RETURNING id, name, description, meta, vlans, nodes, edges, revision, created_at, updated_at`,
      [
        req.params.id,
        JSON.stringify(restoredDoc.meta),
        JSON.stringify(restoredDoc.vlans),
        JSON.stringify(restoredDoc.nodes),
        JSON.stringify(restoredDoc.edges),
      ],
    );
    await client.query('COMMIT');
    const r = upd.rows[0];
    const finalDoc = { meta: r.meta, vlans: r.vlans, nodes: r.nodes, edges: r.edges };
    await yjsManager.syncRestDocToRoom(req.params.id, finalDoc);

    res.json({
      id: r.id,
      name: r.name,
      description: r.description,
      revision: r.revision,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      doc: finalDoc,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[POST /restore]', err);
    res.status(500).json({ error: 'Gagal memulihkan snapshot.' });
  } finally {
    client.release();
  }
});

// Delete snapshot
app.delete('/api/workspaces/:id/snapshots/:snapId', async (req, res) => {
  if (!isValidUuid(req.params.id) || !isValidUuid(req.params.snapId)) {
    res.status(400).json({ error: 'ID tidak valid.' });
    return;
  }
  try {
    await pool.query('DELETE FROM workspace_snapshots WHERE id = $1 AND workspace_id = $2', [
      req.params.snapId,
      req.params.id,
    ]);
    res.json({ deleted: true });
  } catch (err) {
    console.error('[DELETE /snapshots/:snapId]', err);
    res.status(500).json({ error: 'Gagal menghapus snapshot.' });
  }
});

// Production static serving when dist/ exists (Express 5 compatible)
const distDir = path.resolve(__dirname, '../dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

async function start() {
  for (let attempt = 1; attempt <= 20; attempt++) {
    try {
      await ensureSchema();
      break;
    } catch (err) {
      if (attempt === 20) {
        console.error('[API] Gagal terhubung ke PostgreSQL:', err);
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  const httpServer = http.createServer(app);
  const wss = yjsManager.attachWebSocketServer(httpServer);

  httpServer.listen(PORT, HOST, () => {
    const mode = process.env.NODE_ENV === 'production' ? 'PRODUCTION' : 'DEV';
    console.log(
      `[API+WS] [${mode}] PostgreSQL (${dbConfig.displayTarget}) + Yjs Realtime Server aktif di http://${HOST}:${PORT}`,
    );
    if (mode !== 'PRODUCTION') {
      const ips = getLanIps();
      if (ips.length > 0) {
        console.log(`[LAN] Akses rekan tim via jaringan lokal: http://${ips[0]}:5173`);
      }
    }
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[API+WS] Menerima ${signal}, menyimpan state Yjs dan menutup server...`);
    try {
      await yjsManager.flushAllAndClose();
      wss.close();
      await new Promise((resolve) => httpServer.close(() => resolve()));
      await pool.end();
    } catch (err) {
      console.error('[API+WS] Error saat shutdown:', err);
    }
    process.exit(0);
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

start();
