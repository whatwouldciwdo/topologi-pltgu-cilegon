import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import { WebSocketServer } from 'ws';

export const MSG_SYNC = 0;
export const MSG_AWARENESS = 1;
export const MSG_PERSISTED = 2;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeNode(node) {
  if (!node || typeof node !== 'object') return node;
  const copy = { ...node };
  delete copy.selected;
  delete copy.dragging;
  delete copy.measured;
  return copy;
}

function sanitizeEdge(edge) {
  if (!edge || typeof edge !== 'object') return edge;
  const copy = { ...edge };
  delete copy.selected;
  return copy;
}

export function applyDocToYDoc(ydoc, doc, origin = 'replace') {
  ydoc.transact(() => {
    const yMeta = ydoc.getMap('meta');
    const yVlans = ydoc.getMap('vlans');
    const yNodes = ydoc.getMap('nodes');
    const yEdges = ydoc.getMap('edges');

    // Sync meta keys
    const nextMeta = doc.meta || {};
    for (const k of Array.from(yMeta.keys())) {
      if (!(k in nextMeta)) yMeta.delete(k);
    }
    for (const [k, v] of Object.entries(nextMeta)) {
      if (yMeta.get(k) !== v) yMeta.set(k, v);
    }

    // Sync VLANs keyed by string VLAN ID
    const nextVlanKeys = new Set();
    for (const v of doc.vlans || []) {
      const k = String(v.id);
      nextVlanKeys.add(k);
      yVlans.set(k, v);
    }
    for (const k of Array.from(yVlans.keys())) {
      if (!nextVlanKeys.has(k)) yVlans.delete(k);
    }

    // Sync Nodes keyed by node.id
    const nextNodeKeys = new Set();
    for (const n of doc.nodes || []) {
      nextNodeKeys.add(n.id);
      yNodes.set(n.id, sanitizeNode(n));
    }
    for (const k of Array.from(yNodes.keys())) {
      if (!nextNodeKeys.has(k)) yNodes.delete(k);
    }

    // Sync Edges keyed by edge.id
    const nextEdgeKeys = new Set();
    for (const e of doc.edges || []) {
      nextEdgeKeys.add(e.id);
      yEdges.set(e.id, sanitizeEdge(e));
    }
    for (const k of Array.from(yEdges.keys())) {
      if (!nextEdgeKeys.has(k)) yEdges.delete(k);
    }
  }, origin);
}

export function extractDocFromYDoc(ydoc) {
  const yMeta = ydoc.getMap('meta');
  const yVlans = ydoc.getMap('vlans');
  const yNodes = ydoc.getMap('nodes');
  const yEdges = ydoc.getMap('edges');

  const meta = {};
  yMeta.forEach((v, k) => {
    meta[k] = v;
  });

  const vlans = [];
  yVlans.forEach((v) => {
    if (v && typeof v === 'object') vlans.push(v);
  });
  vlans.sort((a, b) => Number(a.id) - Number(b.id));

  const nodes = [];
  yNodes.forEach((v) => {
    if (v && typeof v === 'object') nodes.push(sanitizeNode(v));
  });
  // Keep background ospfZone nodes first for deterministic z-order
  nodes.sort((a, b) => {
    const za = a.type === 'ospfZone' ? 0 : 1;
    const zb = b.type === 'ospfZone' ? 0 : 1;
    if (za !== zb) return za - zb;
    return String(a.id).localeCompare(String(b.id));
  });

  const edges = [];
  yEdges.forEach((v) => {
    if (v && typeof v === 'object') edges.push(sanitizeEdge(v));
  });
  edges.sort((a, b) => String(a.id).localeCompare(String(b.id)));

  return { meta, vlans, nodes, edges };
}

function sendSafe(ws, payload) {
  if (ws.readyState === 1) {
    try {
      ws.send(payload);
    } catch {
      // Socket closed mid-send
    }
  }
}

export function createYjsRoomManager(pool) {
  const rooms = new Map();
  const loadingRooms = new Map();

  async function persistRoom(room) {
    if (room.destroyed) return;
    const state = Buffer.from(Y.encodeStateAsUpdate(room.ydoc));
    const doc = extractDocFromYDoc(room.ydoc);
    try {
      const res = await pool.query(
        `UPDATE workspaces
         SET meta = $2::jsonb,
             vlans = $3::jsonb,
             nodes = $4::jsonb,
             edges = $5::jsonb,
             yjs_state = $6::bytea,
             revision = revision + 1
         WHERE id = $1
         RETURNING revision, updated_at`,
        [
          room.workspaceId,
          JSON.stringify(doc.meta),
          JSON.stringify(doc.vlans),
          JSON.stringify(doc.nodes),
          JSON.stringify(doc.edges),
          state,
        ],
      );
      if (res.rowCount > 0) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_PERSISTED);
        encoding.writeVarString(
          encoder,
          JSON.stringify({
            revision: res.rows[0].revision,
            updatedAt: res.rows[0].updated_at,
          }),
        );
        const msg = encoding.toUint8Array(encoder);
        for (const ws of room.conns.keys()) {
          sendSafe(ws, msg);
        }
      }
    } catch (err) {
      console.error(`[Yjs] Gagal simpan workspace ${room.workspaceId}:`, err);
    }
  }

  function schedulePersist(room) {
    if (room.persistTimer) clearTimeout(room.persistTimer);
    room.persistTimer = setTimeout(() => {
      room.persistTimer = null;
      void persistRoom(room);
    }, 500);
  }

  async function flushRoom(room) {
    if (room.persistTimer) {
      clearTimeout(room.persistTimer);
      room.persistTimer = null;
      await persistRoom(room);
    }
  }

  async function loadRoom(workspaceId) {
    const res = await pool.query(
      'SELECT id, meta, vlans, nodes, edges, yjs_state FROM workspaces WHERE id = $1',
      [workspaceId],
    );
    if (res.rowCount === 0) return null;
    const row = res.rows[0];

    const ydoc = new Y.Doc();
    const awareness = new awarenessProtocol.Awareness(ydoc);
    awareness.setLocalState(null);

    const room = {
      workspaceId,
      ydoc,
      awareness,
      conns: new Map(), // ws -> Set<clientID>
      persistTimer: null,
      gcTimer: null,
      destroyed: false,
    };

    if (row.yjs_state && row.yjs_state.length > 0) {
      Y.applyUpdate(ydoc, new Uint8Array(row.yjs_state), 'db-load');
    } else {
      applyDocToYDoc(
        ydoc,
        { meta: row.meta, vlans: row.vlans, nodes: row.nodes, edges: row.edges },
        'db-load',
      );
      const initialBin = Buffer.from(Y.encodeStateAsUpdate(ydoc));
      await pool.query('UPDATE workspaces SET yjs_state = $2::bytea WHERE id = $1', [
        workspaceId,
        initialBin,
      ]);
    }

    // Broadcast CRDT deltas to peers and debounce PostgreSQL save
    ydoc.on('update', (update, origin) => {
      if (origin === 'db-load') return;
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_SYNC);
      syncProtocol.writeUpdate(encoder, update);
      const msg = encoding.toUint8Array(encoder);
      for (const ws of room.conns.keys()) {
        if (ws !== origin) {
          sendSafe(ws, msg);
        }
      }
      if (origin !== 'rest-sync') {
        schedulePersist(room);
      }
    });

    // Broadcast awareness (peer name, cursor, selected device) to all peers
    awareness.on('update', ({ added, updated, removed }, origin) => {
      const changed = added.concat(updated).concat(removed);
      if (origin && room.conns.has(origin)) {
        const controlled = room.conns.get(origin);
        for (const id of added) controlled.add(id);
        for (const id of removed) controlled.delete(id);
      }
      const encoder = encoding.createEncoder();
      encoding.writeVarUint(encoder, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        encoder,
        awarenessProtocol.encodeAwarenessUpdate(awareness, changed),
      );
      const msg = encoding.toUint8Array(encoder);
      for (const ws of room.conns.keys()) {
        sendSafe(ws, msg);
      }
    });

    rooms.set(workspaceId, room);
    return room;
  }

  async function getOrCreateRoom(workspaceId) {
    if (rooms.has(workspaceId)) {
      const existing = rooms.get(workspaceId);
      if (existing.gcTimer) {
        clearTimeout(existing.gcTimer);
        existing.gcTimer = null;
      }
      return existing;
    }
    if (loadingRooms.has(workspaceId)) {
      return loadingRooms.get(workspaceId);
    }
    const promise = loadRoom(workspaceId).finally(() => {
      loadingRooms.delete(workspaceId);
    });
    loadingRooms.set(workspaceId, promise);
    return promise;
  }

  function attachWebSocketServer(httpServer) {
    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        const match = url.pathname.match(/^\/ws\/([^/]+)$/);
        if (!match || !UUID_RE.test(match[1])) {
          socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
          socket.destroy();
          return;
        }
        const workspaceId = match[1];
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req, workspaceId);
        });
      } catch {
        socket.destroy();
      }
    });

    wss.on('connection', async (ws, _req, workspaceId) => {
      ws.binaryType = 'arraybuffer';
      const room = await getOrCreateRoom(workspaceId);
      if (!room) {
        ws.close(4004, 'Workspace tidak ditemukan');
        return;
      }

      room.conns.set(ws, new Set());

      // 1. Send SyncStep1 to initiate Yjs state synchronization
      {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, MSG_SYNC);
        syncProtocol.writeSyncStep1(encoder, room.ydoc);
        sendSafe(ws, encoding.toUint8Array(encoder));
      }

      // 2. Send current Awareness states of all active peers
      {
        const states = room.awareness.getStates();
        if (states.size > 0) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_AWARENESS);
          encoding.writeVarUint8Array(
            encoder,
            awarenessProtocol.encodeAwarenessUpdate(room.awareness, Array.from(states.keys())),
          );
          sendSafe(ws, encoding.toUint8Array(encoder));
        }
      }

      // Heartbeat to keep LAN/proxy connections alive
      ws.isAlive = true;
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('message', (raw) => {
        try {
          const data = raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(raw);
          const decoder = decoding.createDecoder(data);
          const msgType = decoding.readVarUint(decoder);

          if (msgType === MSG_SYNC) {
            const encoder = encoding.createEncoder();
            encoding.writeVarUint(encoder, MSG_SYNC);
            syncProtocol.readSyncMessage(decoder, encoder, room.ydoc, ws);
            if (encoding.length(encoder) > 1) {
              sendSafe(ws, encoding.toUint8Array(encoder));
            }
          } else if (msgType === MSG_AWARENESS) {
            awarenessProtocol.applyAwarenessUpdate(
              room.awareness,
              decoding.readVarUint8Array(decoder),
              ws,
            );
          }
        } catch (err) {
          console.error('[Yjs] Pesan WebSocket gagal diproses:', err);
        }
      });

      ws.on('close', () => {
        const controlled = room.conns.get(ws);
        room.conns.delete(ws);
        if (controlled && controlled.size > 0) {
          awarenessProtocol.removeAwarenessStates(
            room.awareness,
            Array.from(controlled),
            null,
          );
        }
        if (room.conns.size === 0) {
          void flushRoom(room);
          room.gcTimer = setTimeout(() => {
            if (room.conns.size === 0) {
              room.destroyed = true;
              room.awareness.destroy();
              room.ydoc.destroy();
              rooms.delete(workspaceId);
            }
          }, 20000);
        }
      });
    });

    // Periodic ping/pong heartbeat every 25s
    const heartbeat = setInterval(() => {
      for (const ws of wss.clients) {
        if (ws.isAlive === false) {
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        try {
          ws.ping();
        } catch {
          // ignore
        }
      }
    }, 25000);

    wss.on('close', () => clearInterval(heartbeat));
    return wss;
  }

  return {
    attachWebSocketServer,
    async syncRestDocToRoom(workspaceId, doc) {
      const room = rooms.get(workspaceId);
      if (!room) return;
      applyDocToYDoc(room.ydoc, doc, 'rest-sync');
      const bin = Buffer.from(Y.encodeStateAsUpdate(room.ydoc));
      await pool.query('UPDATE workspaces SET yjs_state = $2::bytea WHERE id = $1', [
        workspaceId,
        bin,
      ]);
    },
    async flushWorkspace(workspaceId) {
      const room = rooms.get(workspaceId);
      if (room) await flushRoom(room);
    },
    closeWorkspaceRoom(workspaceId) {
      const room = rooms.get(workspaceId);
      if (!room) return;
      if (room.persistTimer) clearTimeout(room.persistTimer);
      if (room.gcTimer) clearTimeout(room.gcTimer);
      room.destroyed = true;
      for (const ws of room.conns.keys()) {
        ws.close(4010, 'Workspace dihapus');
      }
      room.awareness.destroy();
      room.ydoc.destroy();
      rooms.delete(workspaceId);
    },
    getOnlineCounts() {
      const counts = {};
      for (const [wsId, room] of rooms.entries()) {
        counts[wsId] = room.conns.size;
      }
      return counts;
    },
    async flushAllAndClose() {
      const activeRooms = Array.from(rooms.values());
      for (const room of activeRooms) {
        if (room.gcTimer) clearTimeout(room.gcTimer);
        await flushRoom(room);
        room.destroyed = true;
        for (const ws of room.conns.keys()) {
          try {
            ws.close(1001, 'Server shutting down');
          } catch {
            // ignore
          }
        }
        room.awareness.destroy();
        room.ydoc.destroy();
      }
      rooms.clear();
    },
  };
}
