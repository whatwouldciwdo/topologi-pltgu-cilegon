import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  reconnectEdge,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
} from '@xyflow/react';
import { INITIAL_META, INITIAL_TOPOLOGY, INITIAL_VLANS } from './data/initialTopology';
import { DOC_LOGOS } from './data/brandAssets';
import { TopologyViewContext } from './context/TopologyViewContext';
import { DeviceNode } from './components/nodes/DeviceNode';
import { OspfZoneNode } from './components/nodes/OspfZoneNode';
import { NetworkEdge } from './components/edges/NetworkEdge';
import { RemoteCursorsLayer } from './components/canvas/RemoteCursorsLayer';
import { TopToolbar, type SaveStatus } from './components/layout/TopToolbar';
import { LeftSidebar, type LeftSidebarTab } from './components/panels/LeftSidebar';
import { InspectorPanel } from './components/panels/InspectorPanel';
import { LegendOverlay } from './components/layout/LegendOverlay';
import { MobileBottomBar } from './components/layout/MobileBottomBar';
import { AddDeviceModal } from './components/modals/AddDeviceModal';
import { ConfirmResetModal } from './components/modals/ConfirmResetModal';
import { WorkspaceModal } from './components/modals/WorkspaceModal';
import { runNetworkAudit } from './utils/networkAudit';
import {
  exportCanvasImage,
  exportDrawioXml,
  exportTopologyJson,
  parseImportedJson,
} from './utils/exporters';
import {
  checkApiHealth,
  createSnapshot,
  createWorkspace,
  deleteSnapshot,
  deleteWorkspace,
  getWorkspace,
  listSnapshots,
  listWorkspaces,
  restoreSnapshot,
  updateWorkspaceInfo,
  type WorkspaceSnapshot,
  type WorkspaceSummary,
} from './api/workspaces';
import {
  PEER_COLORS,
  YjsWorkspaceSession,
  type RealtimeConnState,
  type RemotePeer,
} from './realtime/yjsClient';
import type {
  DeviceCategory,
  DocumentMeta,
  NetworkEdgeData,
  TopologyDocument,
  TopologyEdge,
  TopologyNode,
  VendorKey,
  VlanEntry,
} from './types/topology';

const STORAGE_KEY = 'pltgu-cilegon-topology-doc-v1.3';
const LEGACY_STORAGE_KEYS = [
  'pltgu-cilegon-topology-doc-v1.3',
  'pltgu-cilegon-topology-doc-v1.2',
  'pltgu-cilegon-topology-doc-v1.1',
  'pltgu-cilegon-topology-doc-v1',
];
const ACTIVE_WS_KEY = 'pltgu-cilegon-active-workspace-id';
const PG_MIGRATED_FLAG = 'pltgu-cilegon-pg-migrated-v1';
const USER_IDENTITY_KEY = 'pltgu-cilegon-engineer-identity';
const THEME_KEY = 'pltgu-cilegon-topology-theme';
const MAX_HISTORY = 40;

const nodeTypes = {
  device: DeviceNode,
  ospfZone: OspfZoneNode,
};

const edgeTypes = {
  network: NetworkEdge,
};

interface HistorySnapshot {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  vlans: VlanEntry[];
  meta: DocumentMeta;
}

function cloneDoc(doc: TopologyDocument): TopologyDocument {
  return JSON.parse(JSON.stringify(doc)) as TopologyDocument;
}

function formatClock(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function loadOrCreateLocalUser(): { name: string; color: string } {
  try {
    const raw = localStorage.getItem(USER_IDENTITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { name?: string; color?: string };
      if (parsed.name && parsed.color) {
        return { name: parsed.name, color: parsed.color };
      }
    }
  } catch {
    // ignore
  }
  const suffix = Math.floor(10 + Math.random() * 89);
  const created = {
    name: `Engineer ${suffix}`,
    color: PEER_COLORS[suffix % PEER_COLORS.length],
  };
  try {
    localStorage.setItem(USER_IDENTITY_KEY, JSON.stringify(created));
  } catch {
    // ignore
  }
  return created;
}

function findLocalBackupDoc(): TopologyDocument | null {
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      return parseImportedJson(raw);
    } catch {
      continue;
    }
  }
  return null;
}

function hasMeaningfulDiffFromBaseline(doc: TopologyDocument): boolean {
  const stripSelection = (d: TopologyDocument) => ({
    meta: d.meta,
    vlans: d.vlans,
    nodes: d.nodes.map(({ id, type, position, data }) => ({
      id,
      type,
      x: Math.round(position.x),
      y: Math.round(position.y),
      data,
    })),
    edges: d.edges.map(({ id, source, target, data }) => ({
      id,
      source,
      target,
      data,
    })),
  });
  return JSON.stringify(stripSelection(doc)) !== JSON.stringify(stripSelection(INITIAL_TOPOLOGY));
}

let bootstrapLock = false;

const TopologyEditorInner: React.FC = () => {
  const { fitView, setCenter, screenToFlowPosition } = useReactFlow();

  const initialLocal = useMemo(() => findLocalBackupDoc() ?? cloneDoc(INITIAL_TOPOLOGY), []);
  const [nodes, setNodes] = useState<TopologyNode[]>(initialLocal.nodes);
  const [edges, setEdges] = useState<TopologyEdge[]>(initialLocal.edges);
  const [vlans, setVlans] = useState<VlanEntry[]>(initialLocal.vlans);
  const [meta, setMeta] = useState<DocumentMeta>(initialLocal.meta);

  // PostgreSQL Workspace + Yjs Realtime state
  const [dbConnected, setDbConnected] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<WorkspaceSnapshot[]>([]);
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [realtimeState, setRealtimeState] = useState<RealtimeConnState>('disconnected');
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [lanUrl, setLanUrl] = useState<string | null>(null);

  // Collaboration Identity & Peers
  const [localUser, setLocalUser] = useState<{ name: string; color: string }>(() =>
    loadOrCreateLocalUser(),
  );
  const localUserRef = useRef(localUser);
  localUserRef.current = localUser;
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);

  // Yjs session + per-user UndoManager state
  const sessionRef = useRef<YjsWorkspaceSession | null>(null);
  const [yjsUndoState, setYjsUndoState] = useState({ canUndo: false, canRedo: false });
  const dragBroadcastTsRef = useRef(0);

  // Offline fallback undo/redo stacks (used only when PostgreSQL/Yjs is offline)
  const [past, setPast] = useState<HistorySnapshot[]>([]);
  const [future, setFuture] = useState<HistorySnapshot[]>([]);

  // Selection
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const selectedNodeIdRef = useRef<string | null>(null);
  const selectedEdgeIdRef = useRef<string | null>(null);
  selectedNodeIdRef.current = selectedNodeId;
  selectedEdgeIdRef.current = selectedEdgeId;

  const latestDocRef = useRef<TopologyDocument>({ meta, vlans, nodes, edges });
  latestDocRef.current = { meta, vlans, nodes, edges };

  // Theme (Light Engineering Drafting Studio default + full Dark NOC mode)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  // View & Filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVlanId, setActiveVlanId] = useState<number | null>(null);
  const [activeOspfArea, setActiveOspfArea] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showPortLabels, setShowPortLabels] = useState(true);
  const [showLinkBadges, setShowLinkBadges] = useState(true);

  // Responsive drawers
  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1100 : true,
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true,
  );
  const [leftTab, setLeftTab] = useState<LeftSidebarTab>('vlans');

  useEffect(() => {
    let prevWide = window.innerWidth >= 1100;
    const onResize = () => {
      const isWide = window.innerWidth >= 1100;
      if (prevWide && !isWide) {
        setLeftOpen(false);
        setRightOpen(false);
      }
      prevWide = isWide;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Modals & feedback states (R-27)
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'error';
    message: string;
  } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);

  const showBanner = useCallback((type: 'info' | 'error', message: string) => {
    setStatusBanner({ type, message });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setStatusBanner(null);
    }, 5500);
  }, []);

  // Sync HTML data-theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const applyDocToReactState = useCallback((doc: TopologyDocument) => {
    const selNode = selectedNodeIdRef.current;
    const selEdge = selectedEdgeIdRef.current;
    setMeta(doc.meta);
    setVlans(doc.vlans);
    setNodes(
      doc.nodes.map((n) => (selNode && n.id === selNode ? { ...n, selected: true } : n)),
    );
    setEdges(
      doc.edges.map((e) => (selEdge && e.id === selEdge ? { ...e, selected: true } : e)),
    );
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // ignore storage quota
    }
  }, []);

  const refreshWorkspacesList = useCallback(async () => {
    const list = await listWorkspaces();
    setWorkspaces(list);
    return list;
  }, []);

  const refreshSnapshotsList = useCallback(async (wsId: string) => {
    setLoadingSnapshots(true);
    try {
      const list = await listSnapshots(wsId);
      setSnapshots(list);
    } catch {
      setSnapshots([]);
    } finally {
      setLoadingSnapshots(false);
    }
  }, []);

  // Bootstrap PostgreSQL connection + LAN IP discovery + seamless localStorage migration
  const bootstrapDatabase = useCallback(async () => {
    setSaveStatus('loading');
    try {
      const health = await checkApiHealth();
      const hostname = window.location.hostname;
      const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
      if (!isLoopback) {
        setLanUrl(window.location.origin);
      } else if (health.publicUrl) {
        setLanUrl(health.publicUrl);
      } else if (health.lanIps && health.lanIps.length > 0) {
        const port = window.location.port ? `:${window.location.port}` : '';
        setLanUrl(`${window.location.protocol}//${health.lanIps[0]}${port}`);
      }

      let wsList = await listWorkspaces();

      if (wsList.length === 0) {
        await createWorkspace({
          name: 'PLTGU Cilegon - LLD V1.1 (Baseline)',
          description: 'Dokumen awal hasil ekstraksi PDF V1.1 (13 September 2025)',
          doc: cloneDoc(INITIAL_TOPOLOGY),
        });
        wsList = await listWorkspaces();
      }

      const alreadyMigrated = localStorage.getItem(PG_MIGRATED_FLAG) === '1';
      const localDoc = findLocalBackupDoc();
      let targetWsId: string | null = null;

      if (!alreadyMigrated && localDoc && hasMeaningfulDiffFromBaseline(localDoc)) {
        const migrated = await createWorkspace({
          name: 'Workspace Edit Lokal (Migrasi Browser)',
          description: 'Hasil perubahan lokal di browser yang otomatis dimigrasikan ke PostgreSQL',
          doc: localDoc,
        });
        await createSnapshot(migrated.id, 'Auto-migrasi dari browser localStorage', localDoc);
        localStorage.setItem(PG_MIGRATED_FLAG, '1');
        wsList = await listWorkspaces();
        targetWsId = migrated.id;
        applyDocToReactState(migrated.doc);
        setLastSavedTime(formatClock(migrated.updatedAt));
        showBanner(
          'info',
          'Perubahan lokal Anda di browser berhasil dimigrasikan ke PostgreSQL sebagai workspace baru.',
        );
      } else {
        if (!alreadyMigrated) {
          localStorage.setItem(PG_MIGRATED_FLAG, '1');
        }
        const savedActiveId = localStorage.getItem(ACTIVE_WS_KEY);
        const match = wsList.find((w) => w.id === savedActiveId) ?? wsList[0];
        if (match) {
          const full = await getWorkspace(match.id);
          targetWsId = full.id;
          applyDocToReactState(full.doc);
          setLastSavedTime(formatClock(full.updatedAt));
        }
      }

      setWorkspaces(wsList);
      setDbConnected(true);
      if (targetWsId) {
        setActiveWorkspaceId(targetWsId);
        localStorage.setItem(ACTIVE_WS_KEY, targetWsId);
        void refreshSnapshotsList(targetWsId);
      }
      setSaveStatus('saved');
    } catch {
      setDbConnected(false);
      setRealtimeState('disconnected');
      setSaveStatus('local-only');
      showBanner(
        'error',
        'PostgreSQL / Realtime API belum terhubung. Editor berjalan di Mode Lokal (localStorage).',
      );
    }
  }, [applyDocToReactState, refreshSnapshotsList, showBanner]);

  useEffect(() => {
    if (bootstrapLock) return;
    bootstrapLock = true;
    void bootstrapDatabase().finally(() => {
      window.setTimeout(() => {
        bootstrapLock = false;
      }, 1500);
    });
  }, [bootstrapDatabase]);

  // Attach live Yjs CRDT + WebSocket session for the active workspace
  useEffect(() => {
    if (!dbConnected || !activeWorkspaceId) {
      sessionRef.current?.destroy();
      sessionRef.current = null;
      setRemotePeers([]);
      setRealtimeState('disconnected');
      return;
    }

    const session = new YjsWorkspaceSession(activeWorkspaceId, localUserRef.current, {
      onDocChange: (doc, isRemote) => {
        applyDocToReactState(doc);
        if (!isRemote) {
          setSaveStatus('saving');
        }
      },
      onSynced: (doc) => {
        applyDocToReactState(doc);
        setSaveStatus('saved');
      },
      onPeersChange: (peers) => {
        setRemotePeers(peers);
      },
      onConnectionChange: (connState) => {
        setRealtimeState(connState);
      },
      onPersisted: ({ revision, updatedAt }) => {
        setSaveStatus('saved');
        setLastSavedTime(formatClock(updatedAt));
        setWorkspaces((prev) =>
          prev.map((w) =>
            w.id === activeWorkspaceId
              ? {
                  ...w,
                  revision,
                  updatedAt,
                  deviceCount: latestDocRef.current.nodes.filter((n) => n.type === 'device').length,
                  edgeCount: latestDocRef.current.edges.length,
                  vlanCount: latestDocRef.current.vlans.length,
                }
              : w,
          ),
        );
      },
      onUndoStateChange: (state) => {
        setYjsUndoState(state);
      },
    });

    sessionRef.current = session;

    return () => {
      session.destroy();
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
      setRemotePeers([]);
      setYjsUndoState({ canUndo: false, canRedo: false });
    };
  }, [dbConnected, activeWorkspaceId, applyDocToReactState]);

  // Broadcast local selection into Yjs Awareness whenever selection changes
  useEffect(() => {
    sessionRef.current?.setSelection(selectedNodeId, selectedEdgeId);
  }, [selectedNodeId, selectedEdgeId]);

  const handleUpdateLocalUser = useCallback((name: string, color: string) => {
    const next = { name, color };
    setLocalUser(next);
    try {
      localStorage.setItem(USER_IDENTITY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    sessionRef.current?.setLocalUser(name, color);
  }, []);

  // Offline local-only fallback undo/redo history (when DB is disconnected)
  const pushOfflineHistory = useCallback(() => {
    if (sessionRef.current) return;
    setPast((prev) => [
      ...prev.slice(-(MAX_HISTORY - 1)),
      {
        nodes: JSON.parse(JSON.stringify(nodes)),
        edges: JSON.parse(JSON.stringify(edges)),
        vlans: JSON.parse(JSON.stringify(vlans)),
        meta: { ...meta },
      },
    ]);
    setFuture([]);
  }, [nodes, edges, vlans, meta]);

  // Persist to localStorage automatically in offline mode
  useEffect(() => {
    if (dbConnected) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ meta, vlans, nodes, edges }));
      } catch {
        // ignore
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [dbConnected, meta, vlans, nodes, edges]);

  const handleUndo = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.undo();
      return;
    }
    setPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setFuture((f) => [
        {
          nodes: JSON.parse(JSON.stringify(nodes)),
          edges: JSON.parse(JSON.stringify(edges)),
          vlans: JSON.parse(JSON.stringify(vlans)),
          meta: { ...meta },
        },
        ...f.slice(0, MAX_HISTORY - 1),
      ]);
      setNodes(last.nodes);
      setEdges(last.edges);
      setVlans(last.vlans);
      setMeta(last.meta);
      return prev.slice(0, -1);
    });
  }, [nodes, edges, vlans, meta]);

  const handleRedo = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.redo();
      return;
    }
    setFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[0];
      setPast((p) => [
        ...p.slice(-(MAX_HISTORY - 1)),
        {
          nodes: JSON.parse(JSON.stringify(nodes)),
          edges: JSON.parse(JSON.stringify(edges)),
          vlans: JSON.parse(JSON.stringify(vlans)),
          meta: { ...meta },
        },
      ]);
      setNodes(next.nodes);
      setEdges(next.edges);
      setVlans(next.vlans);
      setMeta(next.meta);
      return prev.slice(1);
    });
  }, [nodes, edges, vlans, meta]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditingInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isEditingInput) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isEditingInput) {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Escape' && !addModalOpen && !resetModalOpen && !workspaceModalOpen) {
        if (window.innerWidth < 1100) {
          setLeftOpen(false);
          setRightOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, addModalOpen, resetModalOpen, workspaceModalOpen]);

  // Workspace Manager Actions
  const handleSwitchWorkspace = useCallback(
    async (wsId: string) => {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      const full = await getWorkspace(wsId);
      applyDocToReactState(full.doc);
      setActiveWorkspaceId(full.id);
      localStorage.setItem(ACTIVE_WS_KEY, full.id);
      setLastSavedTime(formatClock(full.updatedAt));
      await refreshWorkspacesList();
      void refreshSnapshotsList(full.id);
      showBanner('info', `Berpindah ke workspace "${full.name}".`);
      window.setTimeout(() => fitView({ padding: 0.08, duration: 280 }), 100);
    },
    [applyDocToReactState, refreshWorkspacesList, refreshSnapshotsList, showBanner, fitView],
  );

  const handleCreateWorkspace = useCallback(
    async (payload: {
      name: string;
      description: string;
      source: 'clone-current' | 'baseline-v1' | 'blank';
    }) => {
      let doc: TopologyDocument;
      if (payload.source === 'clone-current') {
        doc = cloneDoc(latestDocRef.current);
      } else if (payload.source === 'baseline-v1') {
        doc = cloneDoc(INITIAL_TOPOLOGY);
      } else {
        doc = {
          meta: {
            ...INITIAL_META,
            drawingTitle: payload.name,
            version: 'Ver 1.0',
          },
          vlans: JSON.parse(JSON.stringify(INITIAL_VLANS)),
          nodes: [],
          edges: [],
        };
      }
      const created = await createWorkspace({
        name: payload.name,
        description: payload.description,
        doc,
      });
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      applyDocToReactState(created.doc);
      setActiveWorkspaceId(created.id);
      localStorage.setItem(ACTIVE_WS_KEY, created.id);
      setLastSavedTime(formatClock(created.updatedAt));
      await refreshWorkspacesList();
      void refreshSnapshotsList(created.id);
      showBanner('info', `Workspace "${created.name}" berhasil dibuat di PostgreSQL.`);
      window.setTimeout(() => fitView({ padding: 0.1, duration: 280 }), 100);
    },
    [applyDocToReactState, refreshWorkspacesList, refreshSnapshotsList, showBanner, fitView],
  );

  const handleRenameWorkspace = useCallback(
    async (id: string, name: string, description: string) => {
      await updateWorkspaceInfo(id, { name, description });
      await refreshWorkspacesList();
      showBanner('info', `Workspace diperbarui menjadi "${name}".`);
    },
    [refreshWorkspacesList, showBanner],
  );

  const handleDeleteWorkspace = useCallback(
    async (id: string) => {
      await deleteWorkspace(id);
      const list = await refreshWorkspacesList();
      if (id === activeWorkspaceId && list.length > 0) {
        const next = await getWorkspace(list[0].id);
        applyDocToReactState(next.doc);
        setActiveWorkspaceId(next.id);
        localStorage.setItem(ACTIVE_WS_KEY, next.id);
        void refreshSnapshotsList(next.id);
      }
      showBanner('info', 'Workspace dihapus dari PostgreSQL.');
    },
    [refreshWorkspacesList, activeWorkspaceId, applyDocToReactState, refreshSnapshotsList, showBanner],
  );

  const handleCreateSnapshot = useCallback(
    async (label: string) => {
      if (!activeWorkspaceId) return;
      await createSnapshot(activeWorkspaceId, label, latestDocRef.current);
      await refreshSnapshotsList(activeWorkspaceId);
      showBanner('info', `Checkpoint "${label}" tersimpan di PostgreSQL.`);
    },
    [activeWorkspaceId, refreshSnapshotsList, showBanner],
  );

  const handleRestoreSnapshot = useCallback(
    async (snapId: string) => {
      if (!activeWorkspaceId) return;
      const restored = await restoreSnapshot(activeWorkspaceId, snapId);
      applyDocToReactState(restored.doc);
      setLastSavedTime(formatClock(restored.updatedAt));
      await refreshWorkspacesList();
      await refreshSnapshotsList(restored.id);
      showBanner('info', 'Checkpoint dipulihkan dan disinkronkan realtime ke semua pengguna.');
      window.setTimeout(() => fitView({ padding: 0.08, duration: 280 }), 80);
    },
    [activeWorkspaceId, applyDocToReactState, refreshWorkspacesList, refreshSnapshotsList, showBanner, fitView],
  );

  const handleDeleteSnapshot = useCallback(
    async (snapId: string) => {
      if (!activeWorkspaceId) return;
      await deleteSnapshot(activeWorkspaceId, snapId);
      await refreshSnapshotsList(activeWorkspaceId);
    },
    [activeWorkspaceId, refreshSnapshotsList],
  );

  // Live Network Audit
  const auditIssues = useMemo(() => runNetworkAudit(nodes, edges, vlans), [nodes, edges, vlans]);

  const { nodeIssueMap, edgeIssueIds } = useMemo(() => {
    const nMap = new Map<string, { severity: 'error' | 'warning'; count: number }>();
    const eSet = new Set<string>();
    for (const issue of auditIssues) {
      for (const nid of issue.nodeIds) {
        const cur = nMap.get(nid);
        if (!cur) {
          nMap.set(nid, { severity: issue.severity, count: 1 });
        } else {
          nMap.set(nid, {
            severity: cur.severity === 'error' || issue.severity === 'error' ? 'error' : 'warning',
            count: cur.count + 1,
          });
        }
      }
      for (const eid of issue.edgeIds ?? []) {
        eSet.add(eid);
      }
    }
    return { nodeIssueMap: nMap, edgeIssueIds: eSet };
  }, [auditIssues]);

  // Remote peer selections grouped by nodeId for visual indicator badges on cards
  const remoteNodePeers = useMemo(() => {
    const map = new Map<string, RemotePeer[]>();
    for (const peer of remotePeers) {
      if (!peer.selectedNodeId) continue;
      const list = map.get(peer.selectedNodeId) ?? [];
      list.push(peer);
      map.set(peer.selectedNodeId, list);
    }
    return map;
  }, [remotePeers]);

  // Highlight sets for active VLAN, OSPF Area, or Search
  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hasFilter = activeVlanId !== null || activeOspfArea !== null || q.length > 0;
    if (!hasFilter) {
      return { highlightedNodeIds: null, highlightedEdgeIds: null };
    }

    const nSet = new Set<string>();
    const eSet = new Set<string>();

    if (activeVlanId !== null) {
      for (const edge of edges) {
        const ed = edge.data;
        if (
          ed?.allowedVlans?.includes(activeVlanId) ||
          ed?.nativeVlan === activeVlanId ||
          ed?.accessVlan === activeVlanId
        ) {
          eSet.add(edge.id);
          nSet.add(edge.source);
          nSet.add(edge.target);
        }
      }
      for (const node of nodes) {
        if (node.type === 'device' && node.data.vlans.includes(activeVlanId)) {
          nSet.add(node.id);
        }
      }
    } else if (activeOspfArea !== null) {
      const needle = activeOspfArea.toLowerCase();
      for (const edge of edges) {
        if (edge.data?.ospfArea?.toLowerCase().includes(needle)) {
          eSet.add(edge.id);
          nSet.add(edge.source);
          nSet.add(edge.target);
        }
      }
      for (const node of nodes) {
        if (node.type === 'device' && node.data.ospfArea?.toLowerCase().includes(needle)) {
          nSet.add(node.id);
        }
      }
    } else if (q.length > 0) {
      for (const node of nodes) {
        if (node.type === 'device') {
          const d = node.data;
          if (
            d.label.toLowerCase().includes(q) ||
            d.model.toLowerCase().includes(q) ||
            d.ip.toLowerCase().includes(q) ||
            d.vendor.toLowerCase().includes(q)
          ) {
            nSet.add(node.id);
          }
        }
      }
      for (const edge of edges) {
        if (
          nSet.has(edge.source) ||
          nSet.has(edge.target) ||
          edge.data?.sourcePort?.toLowerCase().includes(q) ||
          edge.data?.targetPort?.toLowerCase().includes(q)
        ) {
          eSet.add(edge.id);
        }
      }
    }

    return { highlightedNodeIds: nSet, highlightedEdgeIds: eSet };
  }, [activeVlanId, activeOspfArea, searchQuery, nodes, edges]);

  // React Flow change handlers synced to Yjs CRDT
  const onNodesChange = useCallback((changes: NodeChange<TopologyNode>[]) => {
    let nextSnapshot: TopologyNode[] = [];
    setNodes((nds) => {
      nextSnapshot = applyNodeChanges(changes, nds);
      return nextSnapshot;
    });

    const session = sessionRef.current;
    if (!session) return;

    const removedIds: string[] = [];
    const movedIds: string[] = [];
    let isDragFinish = false;

    for (const ch of changes) {
      if (ch.type === 'remove') {
        removedIds.push(ch.id);
      } else if (ch.type === 'position') {
        if (ch.dragging === false) {
          isDragFinish = true;
          movedIds.push(ch.id);
        } else if (ch.position) {
          movedIds.push(ch.id);
        }
      }
    }

    for (const id of removedIds) {
      session.deleteNode(id);
    }

    if (movedIds.length > 0) {
      const now = performance.now();
      if (isDragFinish || now - dragBroadcastTsRef.current >= 45) {
        dragBroadcastTsRef.current = now;
        const movedSet = new Set(movedIds);
        const toSync = nextSnapshot.filter((n) => movedSet.has(n.id));
        if (toSync.length > 0) {
          session.upsertNodes(toSync);
        }
      }
    }
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange<TopologyEdge>[]) => {
    setEdges((eds) => applyEdgeChanges(changes, eds));
    const session = sessionRef.current;
    if (!session) return;
    for (const ch of changes) {
      if (ch.type === 'remove') {
        session.deleteEdge(ch.id);
      }
    }
  }, []);

  const onNodeDragStart = useCallback(() => {
    pushOfflineHistory();
  }, [pushOfflineHistory]);

  const onConnect = useCallback(
    (connection: Connection) => {
      pushOfflineHistory();
      const newEdge: TopologyEdge = {
        id: `e-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        type: 'network',
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? 'bottom-src',
        targetHandle: connection.targetHandle ?? 'top-tgt',
        data: {
          mode: 'trunk',
          sourcePort: '',
          targetPort: '',
          allowedVlans: [120, 1210],
        },
      };
      if (sessionRef.current) {
        sessionRef.current.upsertEdge(newEdge);
      } else {
        setEdges((eds) => addEdge(newEdge, eds));
      }
      setSelectedNodeId(null);
      setSelectedEdgeId(newEdge.id);
      setRightOpen(true);
      showBanner('info', 'Kabel baru terhubung. Silakan atur port dan mode VLAN di Inspektor.');
    },
    [pushOfflineHistory, showBanner],
  );

  const onReconnect = useCallback(
    (oldEdge: TopologyEdge, newConnection: Connection) => {
      pushOfflineHistory();
      const updatedList = reconnectEdge(oldEdge, newConnection, latestDocRef.current.edges);
      const updatedEdge = updatedList.find((e) => e.id === oldEdge.id);
      if (sessionRef.current && updatedEdge) {
        sessionRef.current.upsertEdge(updatedEdge);
      } else {
        setEdges(updatedList);
      }
    },
    [pushOfflineHistory],
  );

  // Node & Edge CRUD routed through Yjs CRDT when online
  const handleUpdateNode = useCallback(
    (nodeId: string, updater: (prev: TopologyNode) => TopologyNode) => {
      const cur = latestDocRef.current.nodes.find((n) => n.id === nodeId);
      if (!cur) return;
      const next = updater(cur);
      if (sessionRef.current) {
        sessionRef.current.upsertNode(next);
      } else {
        setNodes((nds) => nds.map((n) => (n.id === nodeId ? next : n)));
      }
    },
    [],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      pushOfflineHistory();
      if (sessionRef.current) {
        sessionRef.current.deleteNode(nodeId);
      } else {
        setNodes((nds) => nds.filter((n) => n.id !== nodeId));
        setEdges((eds) => eds.filter((e) => e.source !== nodeId && e.target !== nodeId));
      }
      setSelectedNodeId(null);
      showBanner('info', 'Perangkat beserta kabel terkait telah dihapus.');
    },
    [pushOfflineHistory, showBanner],
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const orig = latestDocRef.current.nodes.find((n) => n.id === nodeId);
      if (!orig || orig.type !== 'device') return;
      pushOfflineHistory();
      const copy: TopologyNode = {
        ...JSON.parse(JSON.stringify(orig)),
        id: `dev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        position: { x: orig.position.x + 48, y: orig.position.y + 48 },
        data: {
          ...orig.data,
          label: `${orig.data.label}-COPY`,
          ip: '',
        },
      };
      setSelectedNodeId(copy.id);
      setSelectedEdgeId(null);
      if (sessionRef.current) {
        sessionRef.current.upsertNode(copy);
      } else {
        setNodes((nds) => [
          ...nds.map((n) => ({ ...n, selected: false })),
          { ...copy, selected: true },
        ]);
      }
      showBanner('info', `Duplikat ${copy.data.label} dibuat (IP dikosongkan agar tidak bentrok).`);
    },
    [pushOfflineHistory, showBanner],
  );

  const handleAddDevice = useCallback(
    (payload: {
      label: string;
      model: string;
      ip: string;
      category: DeviceCategory;
      vendor: VendorKey;
      bandwidth?: string;
      vlans: number[];
    }) => {
      pushOfflineHistory();
      const pos = screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const newNode: TopologyNode = {
        id: `dev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        type: 'device',
        position: { x: Math.round(pos.x - 100), y: Math.round(pos.y - 45) },
        zIndex: 10,
        data: {
          label: payload.label,
          model: payload.model,
          ip: payload.ip,
          category: payload.category,
          vendor: payload.vendor,
          bandwidth: payload.bandwidth,
          vlans: payload.vlans,
        },
      };
      setSelectedNodeId(newNode.id);
      setSelectedEdgeId(null);
      setRightOpen(true);
      if (sessionRef.current) {
        sessionRef.current.upsertNode(newNode);
      } else {
        setNodes((nds) => [
          ...nds.map((n) => ({ ...n, selected: false })),
          { ...newNode, selected: true },
        ]);
      }
      showBanner('info', `Perangkat ${payload.label} ditambahkan ke tengah kanvas.`);
    },
    [pushOfflineHistory, screenToFlowPosition, showBanner],
  );

  const handleUpdateEdge = useCallback(
    (
      edgeId: string,
      patch: Partial<NetworkEdgeData>,
      handles?: { sourceHandle?: string; targetHandle?: string },
    ) => {
      const cur = latestDocRef.current.edges.find((e) => e.id === edgeId);
      if (!cur) return;
      const next: TopologyEdge = {
        ...cur,
        ...(handles?.sourceHandle ? { sourceHandle: handles.sourceHandle } : {}),
        ...(handles?.targetHandle ? { targetHandle: handles.targetHandle } : {}),
        data: {
          mode: 'trunk',
          allowedVlans: [],
          ...cur.data,
          ...patch,
        },
      };
      if (sessionRef.current) {
        sessionRef.current.upsertEdge(next);
      } else {
        setEdges((eds) => eds.map((e) => (e.id === edgeId ? next : e)));
      }
    },
    [],
  );

  const handleSwapEdgeDirection = useCallback(
    (edgeId: string) => {
      const cur = latestDocRef.current.edges.find((e) => e.id === edgeId);
      if (!cur) return;
      pushOfflineHistory();
      const oldSrcSide = (cur.sourceHandle ?? 'bottom-src').split('-')[0];
      const oldTgtSide = (cur.targetHandle ?? 'top-tgt').split('-')[0];
      const next: TopologyEdge = {
        ...cur,
        source: cur.target,
        target: cur.source,
        sourceHandle: `${oldTgtSide}-src`,
        targetHandle: `${oldSrcSide}-tgt`,
        data: {
          mode: 'trunk',
          allowedVlans: [],
          ...cur.data,
          sourcePort: cur.data?.targetPort,
          targetPort: cur.data?.sourcePort,
        },
      };
      if (sessionRef.current) {
        sessionRef.current.upsertEdge(next);
      } else {
        setEdges((eds) => eds.map((e) => (e.id === edgeId ? next : e)));
      }
    },
    [pushOfflineHistory],
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      pushOfflineHistory();
      if (sessionRef.current) {
        sessionRef.current.deleteEdge(edgeId);
      } else {
        setEdges((eds) => eds.filter((e) => e.id !== edgeId));
      }
      setSelectedEdgeId(null);
      showBanner('info', 'Link kabel telah dihapus.');
    },
    [pushOfflineHistory, showBanner],
  );

  const handleAddVlan = useCallback(
    (entry: VlanEntry) => {
      pushOfflineHistory();
      if (sessionRef.current) {
        sessionRef.current.upsertVlan(entry);
      } else {
        setVlans((prev) => [...prev, entry].sort((a, b) => a.id - b.id));
      }
      showBanner('info', `VLAN ${entry.id} (${entry.name}) ditambahkan ke tabel.`);
    },
    [pushOfflineHistory, showBanner],
  );

  const handleDeleteVlan = useCallback(
    (vlanId: number) => {
      pushOfflineHistory();
      if (sessionRef.current) {
        sessionRef.current.deleteVlan(vlanId);
      } else {
        setVlans((prev) => prev.filter((v) => v.id !== vlanId));
      }
      if (activeVlanId === vlanId) setActiveVlanId(null);
      showBanner('info', `VLAN ${vlanId} dihapus dari tabel.`);
    },
    [pushOfflineHistory, activeVlanId, showBanner],
  );

  const handleQuickRegisterVlan = useCallback(
    (vlanId: number) => {
      if (vlans.some((v) => v.id === vlanId)) return;
      const defaultName =
        vlanId === 4 ? 'Klinik Access' : vlanId === 7 ? 'Bridge MikroTik MMD' : `VLAN ${vlanId}`;
      handleAddVlan({ id: vlanId, name: defaultName, subnet: 'Perlu konfirmasi CIDR' });
    },
    [vlans, handleAddVlan],
  );

  const handleUpdateMeta = useCallback((patch: Partial<DocumentMeta>) => {
    if (sessionRef.current) {
      sessionRef.current.patchMeta(patch);
    } else {
      setMeta((prev) => ({ ...prev, ...patch }));
    }
  }, []);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      const target = nodes.find((n) => n.id === nodeId);
      if (!target) return;
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
      setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === nodeId })));
      setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));
      setRightOpen(true);
      setCenter(target.position.x + 110, target.position.y + 45, { zoom: 1.1, duration: 320 });
    },
    [nodes, setCenter],
  );

  const handleSelectEdgeById = useCallback((edgeId: string) => {
    setSelectedNodeId(null);
    setSelectedEdgeId(edgeId);
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
    setEdges((eds) => eds.map((e) => ({ ...e, selected: e.id === edgeId })));
    setRightOpen(true);
  }, []);

  // Import / Export Handlers
  const handleExportJson = useCallback(() => {
    exportTopologyJson({ meta, vlans, nodes, edges });
    showBanner('info', 'File JSON topologi berhasil diunduh.');
  }, [meta, vlans, nodes, edges, showBanner]);

  const handleExportDrawio = useCallback(() => {
    exportDrawioXml({ meta, vlans, nodes, edges });
    showBanner('info', 'File .drawio berhasil diunduh dan siap dibuka di diagrams.net.');
  }, [meta, vlans, nodes, edges, showBanner]);

  const handleExportImage = useCallback(
    async (format: 'png' | 'svg') => {
      setIsExporting(true);
      try {
        await exportCanvasImage(nodes, format, theme);
        showBanner('info', `Gambar topologi (${format.toUpperCase()}) berhasil diekspor.`);
      } catch (err) {
        showBanner(
          'error',
          `Gagal mengekspor ${format.toUpperCase()}: ${err instanceof Error ? err.message : 'kesalahan tidak diketahui'}.`,
        );
      } finally {
        setIsExporting(false);
      }
    },
    [nodes, theme, showBanner],
  );

  const handleImportJsonFile = useCallback(
    async (file: File) => {
      setIsImporting(true);
      try {
        const text = await file.text();
        const doc = parseImportedJson(text);
        pushOfflineHistory();
        if (sessionRef.current) {
          sessionRef.current.replaceDocument(doc);
        } else {
          applyDocToReactState(doc);
        }
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        setActiveVlanId(null);
        setActiveOspfArea(null);
        showBanner('info', `Berhasil mengimpor "${file.name}" (${doc.nodes.length} elemen).`);
        window.setTimeout(() => fitView({ padding: 0.12, duration: 300 }), 80);
      } catch (err) {
        showBanner(
          'error',
          err instanceof Error ? err.message : 'Gagal membaca file JSON topologi.',
        );
      } finally {
        setIsImporting(false);
      }
    },
    [pushOfflineHistory, applyDocToReactState, showBanner, fitView],
  );

  const handleConfirmReset = useCallback(() => {
    pushOfflineHistory();
    const fresh = cloneDoc(INITIAL_TOPOLOGY);
    if (sessionRef.current) {
      sessionRef.current.replaceDocument(fresh);
    } else {
      applyDocToReactState(fresh);
    }
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setActiveVlanId(null);
    setActiveOspfArea(null);
    setSearchQuery('');
    setResetModalOpen(false);
    showBanner('info', 'Workspace aktif dikembalikan ke dokumen asli LLD V1.1.');
    window.setTimeout(() => fitView({ padding: 0.1, duration: 300 }), 80);
  }, [pushOfflineHistory, applyDocToReactState, showBanner, fitView]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId],
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId],
  );

  const activeVlanObj = useMemo(
    () => (activeVlanId !== null ? vlans.find((v) => v.id === activeVlanId) ?? null : null),
    [activeVlanId, vlans],
  );

  const activeWorkspaceName = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? 'Mode Lokal',
    [workspaces, activeWorkspaceId],
  );

  const canUndo = dbConnected ? yjsUndoState.canUndo : past.length > 0;
  const canRedo = dbConnected ? yjsUndoState.canRedo : future.length > 0;

  const contextValue = useMemo(
    () => ({
      activeVlanId,
      activeOspfArea,
      searchQuery,
      highlightedNodeIds,
      highlightedEdgeIds,
      nodeIssueMap,
      edgeIssueIds,
      remoteNodePeers,
      showPortLabels,
      showLinkBadges,
      theme,
    }),
    [
      activeVlanId,
      activeOspfArea,
      searchQuery,
      highlightedNodeIds,
      highlightedEdgeIds,
      nodeIssueMap,
      edgeIssueIds,
      remoteNodePeers,
      showPortLabels,
      showLinkBadges,
      theme,
    ],
  );

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#topology-canvas"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-[var(--brand-primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--brand-primary-ink)]"
      >
        Langsung ke Kanvas Topologi
      </a>

      <TopToolbar
        meta={meta}
        activeWorkspaceName={activeWorkspaceName}
        saveStatus={saveStatus}
        realtimeState={realtimeState}
        lastSavedTime={lastSavedTime}
        localUser={localUser}
        onUpdateLocalUser={handleUpdateLocalUser}
        remotePeers={remotePeers}
        lanUrl={lanUrl}
        onOpenWorkspaces={() => {
          setWorkspaceModalOpen(true);
          if (dbConnected) {
            void refreshWorkspacesList();
            if (activeWorkspaceId) void refreshSnapshotsList(activeWorkspaceId);
          }
        }}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (q.trim()) {
            setActiveVlanId(null);
            setActiveOspfArea(null);
          }
        }}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenAddModal={() => setAddModalOpen(true)}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((v) => !v)}
        showPortLabels={showPortLabels}
        onTogglePortLabels={() => setShowPortLabels((v) => !v)}
        showLinkBadges={showLinkBadges}
        onToggleLinkBadges={() => setShowLinkBadges((v) => !v)}
        onFitView={() => fitView({ padding: 0.08, duration: 280 })}
        onExportJson={handleExportJson}
        onExportPng={() => handleExportImage('png')}
        onExportSvg={() => handleExportImage('svg')}
        onExportDrawio={handleExportDrawio}
        onPrintPdf={() => window.print()}
        onImportJsonFile={handleImportJsonFile}
        onRequestReset={() => setResetModalOpen(true)}
        isExporting={isExporting || isImporting}
        leftOpen={leftOpen}
        onToggleLeft={() => {
          setLeftOpen((v) => {
            const next = !v;
            if (next && window.innerWidth < 1100) setRightOpen(false);
            return next;
          });
        }}
        rightOpen={rightOpen}
        onToggleRight={() => {
          setRightOpen((v) => {
            const next = !v;
            if (next && window.innerWidth < 1100) setLeftOpen(false);
            return next;
          });
        }}
        auditCount={auditIssues.length}
        onOpenAuditTab={() => {
          setLeftTab('audit');
          setLeftOpen(true);
          if (window.innerWidth < 1100) setRightOpen(false);
        }}
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden pb-[52px] md:pb-0">
        {(leftOpen || rightOpen) && (
          <div
            aria-hidden="true"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
            className="no-print fixed inset-0 top-[56px] z-20 bg-black/35 lg:hidden"
          />
        )}

        {leftOpen && (
          <div className="no-print fixed inset-y-[56px] bottom-[52px] md:bottom-0 left-0 z-20 w-[300px] max-w-[88vw] lg:static lg:inset-auto lg:w-[292px] lg:shrink-0 h-auto lg:h-full">
            <LeftSidebar
              activeTab={leftTab}
              onTabChange={setLeftTab}
              vlans={vlans}
              activeVlanId={activeVlanId}
              onSelectVlan={(vid) => {
                setActiveVlanId(vid);
                if (vid !== null) {
                  setActiveOspfArea(null);
                  setSearchQuery('');
                }
              }}
              onAddVlan={handleAddVlan}
              onDeleteVlan={handleDeleteVlan}
              activeOspfArea={activeOspfArea}
              onSelectOspfArea={(area) => {
                setActiveOspfArea(area);
                if (area !== null) {
                  setActiveVlanId(null);
                  setSearchQuery('');
                }
              }}
              nodes={nodes}
              searchQuery={searchQuery}
              onSearchChange={(q) => {
                setSearchQuery(q);
                if (q.trim()) {
                  setActiveVlanId(null);
                  setActiveOspfArea(null);
                }
              }}
              onFocusNode={handleFocusNode}
              auditIssues={auditIssues}
              onQuickRegisterVlan={handleQuickRegisterVlan}
              onCloseDrawer={() => {
                if (window.innerWidth < 1100) setLeftOpen(false);
              }}
            />
          </div>
        )}

        <main
          id="topology-canvas"
          tabIndex={-1}
          aria-label="Kanvas Topologi Jaringan PLTGU Cilegon"
          className="relative flex-1 min-w-0 h-full"
          onMouseMove={(e) => {
            if (!sessionRef.current) return;
            const pt = screenToFlowPosition({ x: e.clientX, y: e.clientY });
            sessionRef.current.setCursor(pt.x, pt.y);
          }}
          onMouseLeave={() => {
            sessionRef.current?.clearCursor();
          }}
        >
          {(isImporting || isExporting) && (
            <div
              role="status"
              aria-live="polite"
              className="no-print absolute top-3 left-1/2 -translate-x-1/2 z-40 rounded border border-[var(--brand-primary)] bg-[var(--bg-panel)] px-4 py-2 text-[12.5px] font-semibold text-[var(--text-primary)]"
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              {isImporting ? 'Memuat dan memvalidasi file JSON...' : 'Merender ekspor topologi...'}
            </div>
          )}

          {statusBanner && !isImporting && !isExporting && (
            <div
              role={statusBanner.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className="no-print absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded border px-3.5 py-2 text-[12px] font-semibold max-w-[92%]"
              style={{
                backgroundColor:
                  statusBanner.type === 'error' ? 'var(--trunk-surface)' : 'var(--bg-panel)',
                borderColor:
                  statusBanner.type === 'error' ? 'var(--trunk-accent)' : 'var(--brand-primary)',
                color:
                  statusBanner.type === 'error' ? 'var(--trunk-accent)' : 'var(--text-primary)',
                boxShadow: 'var(--shadow-float)',
              }}
            >
              <span>{statusBanner.message}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                aria-label="Tutup notifikasi"
                className="underline text-[11px]"
              >
                Tutup
              </button>
            </div>
          )}

          {(activeVlanObj || activeOspfArea || searchQuery.trim()) && (
            <div
              className="no-print absolute top-3 left-3 z-20 flex items-center gap-2 rounded border border-[var(--brand-primary)] bg-[var(--bg-panel)] px-3 py-1.5 text-[12px]"
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <span className="font-semibold text-[var(--text-primary)]">
                {activeVlanObj
                  ? `Sorotan VLAN ${activeVlanObj.id}: ${activeVlanObj.name} (${activeVlanObj.subnet})`
                  : activeOspfArea
                    ? `Sorotan OSPF: ${activeOspfArea}`
                    : `Pencarian: "${searchQuery}" (${highlightedNodeIds?.size ?? 0} cocok)`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveVlanId(null);
                  setActiveOspfArea(null);
                  setSearchQuery('');
                }}
                className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-hover)]"
              >
                Hapus Filter
              </button>
            </div>
          )}

          <TopologyViewContext.Provider value={contextValue}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeDragStart={onNodeDragStart}
              onConnect={onConnect}
              onReconnect={onReconnect}
              onNodeClick={(_, node) => {
                setSelectedNodeId(node.id);
                setSelectedEdgeId(null);
                if (window.innerWidth >= 1100) setRightOpen(true);
              }}
              onEdgeClick={(_, edge) => {
                setSelectedNodeId(null);
                setSelectedEdgeId(edge.id);
                setRightOpen(true);
              }}
              onPaneClick={() => {
                setSelectedNodeId(null);
                setSelectedEdgeId(null);
              }}
              fitView
              fitViewOptions={{ padding: 0.08 }}
              minZoom={0.18}
              maxZoom={2.2}
              snapToGrid={showGrid}
              snapGrid={[10, 10]}
              deleteKeyCode={['Delete', 'Backspace']}
              proOptions={{ hideAttribution: true }}
            >
              {showGrid && (
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={24}
                  size={1.2}
                  color="var(--grid-dot)"
                />
              )}
              <RemoteCursorsLayer peers={remotePeers} />
              <Controls position="bottom-right" showInteractive={false} />
              <MiniMap
                position="top-right"
                className="no-print hidden xl:block"
                nodeStrokeWidth={2}
                pannable
                zoomable
                maskColor={
                  theme === 'dark' ? 'rgba(11, 17, 32, 0.72)' : 'rgba(244, 247, 250, 0.72)'
                }
                nodeColor={(n) => {
                  if (n.type === 'ospfZone') return 'transparent';
                  const cat = (n.data as { category?: DeviceCategory })?.category;
                  if (cat === 'firewall') return '#c2410c';
                  if (cat === 'core-switch' || cat === 'dist-switch') return '#0b5384';
                  if (cat === 'cctv' || cat === 'nvr') return '#b45309';
                  if (cat === 'ap') return '#0369a1';
                  return '#64748b';
                }}
              />
              <Panel position="bottom-left">
                <LegendOverlay theme={theme} />
              </Panel>
            </ReactFlow>
          </TopologyViewContext.Provider>

          <div className="hidden print:flex items-center justify-between fixed bottom-3 left-3 right-3 border-2 border-slate-800 bg-white px-4 py-2 text-slate-900 z-50">
            <div className="flex items-center gap-4">
              <img
                src={DOC_LOGOS.indonesiaPower.src}
                alt={DOC_LOGOS.indonesiaPower.alt}
                width={DOC_LOGOS.indonesiaPower.width}
                height={DOC_LOGOS.indonesiaPower.height}
                className="h-9 w-auto"
              />
              <div>
                <div className="text-xs font-bold">{meta.projectTitle}</div>
                <div className="text-[11px]">{meta.drawingTitle}</div>
              </div>
            </div>
            <div className="text-right text-[11px]">
              <div>
                <strong>Drawing by:</strong> {meta.drawnBy} | <strong>Approved by:</strong>{' '}
                {meta.approvedBy}
              </div>
              <div className="font-mono-tech">
                {meta.version} ({meta.date})
              </div>
            </div>
          </div>
        </main>

        {rightOpen && (
          <div className="no-print fixed inset-y-[56px] bottom-[52px] md:bottom-0 right-0 z-20 w-[320px] max-w-[90vw] lg:static lg:inset-auto lg:w-[312px] lg:shrink-0 h-auto lg:h-full">
            <InspectorPanel
              selectedNode={selectedNode}
              selectedEdge={selectedEdge}
              allNodes={nodes}
              allEdges={edges}
              vlans={vlans}
              meta={meta}
              onUpdateNode={handleUpdateNode}
              onDeleteNode={handleDeleteNode}
              onDuplicateNode={handleDuplicateNode}
              onUpdateEdge={handleUpdateEdge}
              onSwapEdgeDirection={handleSwapEdgeDirection}
              onDeleteEdge={handleDeleteEdge}
              onSelectEdgeById={handleSelectEdgeById}
              onFocusNode={handleFocusNode}
              onUpdateMeta={handleUpdateMeta}
              onCloseDrawer={() => setRightOpen(false)}
            />
          </div>
        )}
      </div>

      <MobileBottomBar
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        leftTab={leftTab}
        auditCount={auditIssues.length}
        onSelectLeftTab={(tab) => {
          if (leftOpen && leftTab === tab) {
            setLeftOpen(false);
          } else {
            setLeftTab(tab);
            setLeftOpen(true);
            setRightOpen(false);
          }
        }}
        onToggleInspector={() => {
          setRightOpen((v) => {
            const next = !v;
            if (next) setLeftOpen(false);
            return next;
          });
        }}
        onFitView={() => fitView({ padding: 0.08, duration: 280 })}
      />

      <AddDeviceModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAddDevice={handleAddDevice}
      />
      <ConfirmResetModal
        open={resetModalOpen}
        onCancel={() => setResetModalOpen(false)}
        onConfirm={handleConfirmReset}
      />
      <WorkspaceModal
        open={workspaceModalOpen}
        onClose={() => setWorkspaceModalOpen(false)}
        dbConnected={dbConnected}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        snapshots={snapshots}
        loadingSnapshots={loadingSnapshots}
        onSwitchWorkspace={handleSwitchWorkspace}
        onCreateWorkspace={handleCreateWorkspace}
        onRenameWorkspace={handleRenameWorkspace}
        onDeleteWorkspace={handleDeleteWorkspace}
        onCreateSnapshot={handleCreateSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onRetryConnection={bootstrapDatabase}
      />
    </div>
  );
};

export const App: React.FC = () => (
  <ReactFlowProvider>
    <TopologyEditorInner />
  </ReactFlowProvider>
);

export default App;
