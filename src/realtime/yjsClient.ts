import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import type {
  DocumentMeta,
  TopologyDocument,
  TopologyEdge,
  TopologyNode,
  VlanEntry,
} from '../types/topology';

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;
const MSG_PERSISTED = 2;

const LOCAL_ORIGIN = 'local-user';

export type RealtimeConnState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface RemotePeer {
  clientId: number;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
}

export const PEER_COLORS = [
  '#0B5384',
  '#047857',
  '#B45309',
  '#6D28D9',
  '#BE123C',
  '#0E7490',
];

function sanitizeNode(node: TopologyNode): TopologyNode {
  const copy = { ...node } as Record<string, unknown>;
  delete copy.selected;
  delete copy.dragging;
  delete copy.measured;
  return copy as TopologyNode;
}

function sanitizeEdge(edge: TopologyEdge): TopologyEdge {
  const copy = { ...edge } as Record<string, unknown>;
  delete copy.selected;
  return copy as TopologyEdge;
}

export interface YjsSessionCallbacks {
  onDocChange: (doc: TopologyDocument, isRemote: boolean) => void;
  onSynced: (doc: TopologyDocument) => void;
  onPeersChange: (peers: RemotePeer[]) => void;
  onConnectionChange: (state: RealtimeConnState) => void;
  onPersisted: (info: { revision: number; updatedAt: string }) => void;
  onUndoStateChange: (state: { canUndo: boolean; canRedo: boolean }) => void;
}

export class YjsWorkspaceSession {
  readonly workspaceId: string;
  readonly ydoc: Y.Doc;
  readonly awareness: awarenessProtocol.Awareness;
  readonly undoManager: Y.UndoManager;

  private readonly yMeta: Y.Map<string>;
  private readonly yVlans: Y.Map<VlanEntry>;
  private readonly yNodes: Y.Map<TopologyNode>;
  private readonly yEdges: Y.Map<TopologyEdge>;
  private readonly callbacks: YjsSessionCallbacks;

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnectDelay = 1000;
  private destroyed = false;
  private hasInitialSync = false;
  private lastCursorSentAt = 0;

  constructor(
    workspaceId: string,
    user: { name: string; color: string },
    callbacks: YjsSessionCallbacks,
  ) {
    this.workspaceId = workspaceId;
    this.callbacks = callbacks;

    this.ydoc = new Y.Doc();
    this.yMeta = this.ydoc.getMap<string>('meta');
    this.yVlans = this.ydoc.getMap<VlanEntry>('vlans');
    this.yNodes = this.ydoc.getMap<TopologyNode>('nodes');
    this.yEdges = this.ydoc.getMap<TopologyEdge>('edges');

    this.awareness = new awarenessProtocol.Awareness(this.ydoc);
    this.awareness.setLocalState({
      name: user.name,
      color: user.color,
      cursor: null,
      selectedNodeId: null,
      selectedEdgeId: null,
    });

    this.undoManager = new Y.UndoManager(
      [this.yMeta, this.yVlans, this.yNodes, this.yEdges],
      {
        trackedOrigins: new Set([LOCAL_ORIGIN]),
        captureTimeout: 350,
      },
    );

    const emitUndoState = () => {
      this.callbacks.onUndoStateChange({
        canUndo: this.undoManager.undoStack.length > 0,
        canRedo: this.undoManager.redoStack.length > 0,
      });
    };
    this.undoManager.on('stack-item-added', emitUndoState);
    this.undoManager.on('stack-item-popped', emitUndoState);
    this.undoManager.on('stack-cleared', emitUndoState);

    this.ydoc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin === LOCAL_ORIGIN || origin === this.undoManager) {
        this.sendSyncUpdate(update);
      }
      const isRemote = origin !== LOCAL_ORIGIN && origin !== this.undoManager;
      this.callbacks.onDocChange(this.extractDoc(), isRemote);
      emitUndoState();
    });

    this.awareness.on(
      'update',
      (
        { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        if (origin === 'local') {
          const changed = added.concat(updated).concat(removed);
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_AWARENESS);
          encoding.writeVarUint8Array(
            encoder,
            awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed),
          );
          this.sendRaw(encoding.toUint8Array(encoder));
        }
        this.emitPeers();
      },
    );

    this.connect();
  }

  private buildWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/${encodeURIComponent(this.workspaceId)}`;
  }

  private sendRaw(payload: Uint8Array): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(payload);
    }
  }

  private sendSyncUpdate(update: Uint8Array): void {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, MSG_SYNC);
    syncProtocol.writeUpdate(encoder, update);
    this.sendRaw(encoding.toUint8Array(encoder));
  }

  private emitPeers(): void {
    const peers: RemotePeer[] = [];
    const localId = this.ydoc.clientID;
    this.awareness.getStates().forEach((state, clientId) => {
      if (clientId === localId || !state || typeof state !== 'object') return;
      const s = state as Record<string, unknown>;
      peers.push({
        clientId,
        name: typeof s.name === 'string' && s.name.trim() ? s.name : `Engineer ${clientId % 100}`,
        color: typeof s.color === 'string' ? s.color : PEER_COLORS[clientId % PEER_COLORS.length],
        cursor:
          s.cursor &&
          typeof s.cursor === 'object' &&
          typeof (s.cursor as { x?: unknown }).x === 'number' &&
          typeof (s.cursor as { y?: unknown }).y === 'number'
            ? {
                x: (s.cursor as { x: number }).x,
                y: (s.cursor as { y: number }).y,
              }
            : null,
        selectedNodeId: typeof s.selectedNodeId === 'string' ? s.selectedNodeId : null,
        selectedEdgeId: typeof s.selectedEdgeId === 'string' ? s.selectedEdgeId : null,
      });
    });
    this.callbacks.onPeersChange(peers);
  }

  private connect(): void {
    if (this.destroyed) return;
    this.callbacks.onConnectionChange(this.hasInitialSync ? 'reconnecting' : 'connecting');

    const ws = new WebSocket(this.buildWsUrl());
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed || this.ws !== ws) return;
      this.reconnectDelay = 1000;
      this.callbacks.onConnectionChange('connected');

      // Initiate bidirectional Yjs sync (automatically merges any offline local CRDT edits!)
      const syncEnc = encoding.createEncoder();
      encoding.writeVarUint(syncEnc, MSG_SYNC);
      syncProtocol.writeSyncStep1(syncEnc, this.ydoc);
      this.sendRaw(encoding.toUint8Array(syncEnc));

      // Push local awareness presence immediately
      const awEnc = encoding.createEncoder();
      encoding.writeVarUint(awEnc, MSG_AWARENESS);
      encoding.writeVarUint8Array(
        awEnc,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, [this.ydoc.clientID]),
      );
      this.sendRaw(encoding.toUint8Array(awEnc));
    };

    ws.onmessage = (event) => {
      if (this.destroyed || this.ws !== ws) return;
      try {
        const buf = new Uint8Array(event.data as ArrayBuffer);
        const decoder = decoding.createDecoder(buf);
        const msgType = decoding.readVarUint(decoder);

        if (msgType === MSG_SYNC) {
          const encoder = encoding.createEncoder();
          encoding.writeVarUint(encoder, MSG_SYNC);
          const syncType = syncProtocol.readSyncMessage(decoder, encoder, this.ydoc, 'remote');
          if (encoding.length(encoder) > 1) {
            this.sendRaw(encoding.toUint8Array(encoder));
          }
          if (syncType === syncProtocol.messageYjsSyncStep2 && !this.hasInitialSync) {
            this.hasInitialSync = true;
            this.undoManager.clear();
            this.callbacks.onSynced(this.extractDoc());
          }
        } else if (msgType === MSG_AWARENESS) {
          awarenessProtocol.applyAwarenessUpdate(
            this.awareness,
            decoding.readVarUint8Array(decoder),
            'remote',
          );
        } else if (msgType === MSG_PERSISTED) {
          const raw = decoding.readVarString(decoder);
          const info = JSON.parse(raw) as { revision: number; updatedAt: string };
          this.callbacks.onPersisted(info);
        }
      } catch (err) {
        console.error('[YjsClient] Gagal memproses pesan sync:', err);
      }
    };

    ws.onclose = () => {
      if (this.destroyed) return;
      if (this.ws === ws) this.ws = null;
      this.callbacks.onConnectionChange('reconnecting');
      const delay = this.reconnectDelay;
      this.reconnectDelay = Math.min(5000, this.reconnectDelay * 1.6);
      this.reconnectTimer = window.setTimeout(() => {
        this.reconnectTimer = null;
        this.connect();
      }, delay);
    };

    ws.onerror = () => {
      // onclose will schedule reconnect cleanly
    };
  }

  extractDoc(): TopologyDocument {
    const meta = {} as Record<string, string>;
    this.yMeta.forEach((v, k) => {
      meta[k] = v;
    });

    const vlans: VlanEntry[] = [];
    this.yVlans.forEach((v) => {
      if (v && typeof v === 'object') vlans.push(v);
    });
    vlans.sort((a, b) => a.id - b.id);

    const nodes: TopologyNode[] = [];
    this.yNodes.forEach((v) => {
      if (v && typeof v === 'object') nodes.push(sanitizeNode(v));
    });
    nodes.sort((a, b) => {
      const za = a.type === 'ospfZone' ? 0 : 1;
      const zb = b.type === 'ospfZone' ? 0 : 1;
      if (za !== zb) return za - zb;
      return a.id.localeCompare(b.id);
    });

    const edges: TopologyEdge[] = [];
    this.yEdges.forEach((v) => {
      if (v && typeof v === 'object') edges.push(sanitizeEdge(v));
    });
    edges.sort((a, b) => a.id.localeCompare(b.id));

    return {
      meta: meta as unknown as DocumentMeta,
      vlans,
      nodes,
      edges,
    };
  }

  // Granular CRDT Mutations (key-level merges prevent conflicts between concurrent engineers)
  upsertNode(node: TopologyNode): void {
    this.ydoc.transact(() => {
      this.yNodes.set(node.id, sanitizeNode(node));
    }, LOCAL_ORIGIN);
  }

  upsertNodes(nodes: TopologyNode[]): void {
    if (nodes.length === 0) return;
    this.ydoc.transact(() => {
      for (const n of nodes) {
        this.yNodes.set(n.id, sanitizeNode(n));
      }
    }, LOCAL_ORIGIN);
  }

  deleteNode(nodeId: string): void {
    this.ydoc.transact(() => {
      this.yNodes.delete(nodeId);
      const edgesToDelete: string[] = [];
      this.yEdges.forEach((edge, id) => {
        if (edge.source === nodeId || edge.target === nodeId) {
          edgesToDelete.push(id);
        }
      });
      for (const eid of edgesToDelete) {
        this.yEdges.delete(eid);
      }
    }, LOCAL_ORIGIN);
  }

  upsertEdge(edge: TopologyEdge): void {
    this.ydoc.transact(() => {
      this.yEdges.set(edge.id, sanitizeEdge(edge));
    }, LOCAL_ORIGIN);
  }

  deleteEdge(edgeId: string): void {
    this.ydoc.transact(() => {
      this.yEdges.delete(edgeId);
    }, LOCAL_ORIGIN);
  }

  upsertVlan(entry: VlanEntry): void {
    this.ydoc.transact(() => {
      this.yVlans.set(String(entry.id), entry);
    }, LOCAL_ORIGIN);
  }

  deleteVlan(vlanId: number): void {
    this.ydoc.transact(() => {
      this.yVlans.delete(String(vlanId));
    }, LOCAL_ORIGIN);
  }

  patchMeta(patch: Partial<DocumentMeta>): void {
    this.ydoc.transact(() => {
      for (const [k, v] of Object.entries(patch)) {
        if (typeof v === 'string') {
          this.yMeta.set(k, v);
        }
      }
    }, LOCAL_ORIGIN);
  }

  replaceDocument(doc: TopologyDocument): void {
    this.ydoc.transact(() => {
      const nextMeta = doc.meta as unknown as Record<string, string>;
      for (const k of Array.from(this.yMeta.keys())) {
        if (!(k in nextMeta)) this.yMeta.delete(k);
      }
      for (const [k, v] of Object.entries(nextMeta)) {
        this.yMeta.set(k, v);
      }

      const nextVlanKeys = new Set<string>();
      for (const v of doc.vlans) {
        const k = String(v.id);
        nextVlanKeys.add(k);
        this.yVlans.set(k, v);
      }
      for (const k of Array.from(this.yVlans.keys())) {
        if (!nextVlanKeys.has(k)) this.yVlans.delete(k);
      }

      const nextNodeKeys = new Set<string>();
      for (const n of doc.nodes) {
        nextNodeKeys.add(n.id);
        this.yNodes.set(n.id, sanitizeNode(n));
      }
      for (const k of Array.from(this.yNodes.keys())) {
        if (!nextNodeKeys.has(k)) this.yNodes.delete(k);
      }

      const nextEdgeKeys = new Set<string>();
      for (const e of doc.edges) {
        nextEdgeKeys.add(e.id);
        this.yEdges.set(e.id, sanitizeEdge(e));
      }
      for (const k of Array.from(this.yEdges.keys())) {
        if (!nextEdgeKeys.has(k)) this.yEdges.delete(k);
      }
    }, LOCAL_ORIGIN);
  }

  undo(): void {
    this.undoManager.undo();
  }

  redo(): void {
    this.undoManager.redo();
  }

  // Awareness presence helpers
  setLocalUser(name: string, color: string): void {
    const cur = (this.awareness.getLocalState() as Record<string, unknown>) || {};
    this.awareness.setLocalState({ ...cur, name, color });
  }

  setCursor(x: number, y: number): void {
    const now = performance.now();
    if (now - this.lastCursorSentAt < 45) return;
    this.lastCursorSentAt = now;
    const cur = (this.awareness.getLocalState() as Record<string, unknown>) || {};
    this.awareness.setLocalState({
      ...cur,
      cursor: { x: Math.round(x), y: Math.round(y) },
    });
  }

  clearCursor(): void {
    const cur = (this.awareness.getLocalState() as Record<string, unknown>) || {};
    if (cur.cursor === null) return;
    this.awareness.setLocalState({ ...cur, cursor: null });
  }

  setSelection(nodeId: string | null, edgeId: string | null): void {
    const cur = (this.awareness.getLocalState() as Record<string, unknown>) || {};
    if (cur.selectedNodeId === nodeId && cur.selectedEdgeId === edgeId) return;
    this.awareness.setLocalState({
      ...cur,
      selectedNodeId: nodeId,
      selectedEdgeId: edgeId,
    });
  }

  destroy(): void {
    this.destroyed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      awarenessProtocol.removeAwarenessStates(this.awareness, [this.ydoc.clientID], 'local');
    } catch {
      // ignore
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.undoManager.destroy();
    this.awareness.destroy();
    this.ydoc.destroy();
  }
}
