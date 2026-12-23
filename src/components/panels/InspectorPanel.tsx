import React, { useState } from 'react';
import { DOC_LOGOS } from '../../data/brandAssets';
import type {
  DeviceCategory,
  DeviceNodeData,
  DocumentMeta,
  LinkMode,
  NetworkEdgeData,
  OspfZoneData,
  TopologyEdge,
  TopologyNode,
  VendorKey,
  VlanEntry,
} from '../../types/topology';
import { ToolbarIcon } from '../icons/NetworkIcons';

interface InspectorPanelProps {
  selectedNode: TopologyNode | null;
  selectedEdge: TopologyEdge | null;
  allNodes: TopologyNode[];
  allEdges: TopologyEdge[];
  vlans: VlanEntry[];
  meta: DocumentMeta;
  onUpdateNode: (nodeId: string, updater: (prev: TopologyNode) => TopologyNode) => void;
  onDeleteNode: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onUpdateEdge: (
    edgeId: string,
    patch: Partial<NetworkEdgeData>,
    handles?: { sourceHandle?: string; targetHandle?: string },
  ) => void;
  onSwapEdgeDirection: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSelectEdgeById: (edgeId: string) => void;
  onFocusNode: (nodeId: string) => void;
  onUpdateMeta: (patch: Partial<DocumentMeta>) => void;
  onCloseDrawer?: () => void;
}

const VENDORS: { value: VendorKey; label: string }[] = [
  { value: 'hpe-aruba', label: 'HPE Aruba' },
  { value: 'cisco', label: 'Cisco' },
  { value: 'fortinet', label: 'Fortinet' },
  { value: 'tplink', label: 'TP-Link' },
  { value: 'mikrotik', label: 'MikroTik' },
  { value: 'zte', label: 'ZTE' },
  { value: 'indibiz', label: 'Indibiz' },
  { value: 'mymedia', label: 'MyMedia' },
  { value: 'iconplus', label: 'ICON+' },
  { value: 'ap-ac', label: 'AP AC' },
  { value: 'ap-reyee', label: 'AP REYYE' },
  { value: 'engenius', label: 'ENGENIUS' },
  { value: 'none', label: 'Generic' },
];

const CATEGORIES: { value: DeviceCategory; label: string }[] = [
  { value: 'core-switch', label: 'Core Switch L3' },
  { value: 'dist-switch', label: 'Distribution Switch' },
  { value: 'access-switch', label: 'Access Switch L2' },
  { value: 'firewall', label: 'Firewall' },
  { value: 'ap', label: 'Wireless AP' },
  { value: 'cctv', label: 'CCTV / Security Cam' },
  { value: 'nvr', label: 'NVR / VMS Server' },
  { value: 'isp', label: 'ISP Cloud' },
  { value: 'router-bridge', label: 'Router / Bridge' },
  { value: 'modem', label: 'Modem' },
  { value: 'office', label: 'Head Office' },
];

const LINK_MODES: { value: LinkMode; label: string }[] = [
  { value: 'trunk', label: 'TRUNK Allowed VLAN' },
  { value: 'trunk-native', label: 'TRUNK Native VLAN' },
  { value: 'access', label: 'ACCESS Single VLAN' },
  { value: 'ospf', label: 'OSPF Routing Link' },
  { value: 'wan', label: 'WAN / ISP Uplink' },
];

const HANDLE_SIDES = ['top', 'bottom', 'left', 'right'] as const;

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedNode,
  selectedEdge,
  allNodes,
  allEdges,
  vlans,
  meta,
  onUpdateNode,
  onDeleteNode,
  onDuplicateNode,
  onUpdateEdge,
  onSwapEdgeDirection,
  onDeleteEdge,
  onSelectEdgeById,
  onFocusNode,
  onUpdateMeta,
  onCloseDrawer,
}) => {
  const [editingMeta, setEditingMeta] = useState(false);

  const deviceNodes = allNodes.filter(
    (n): n is Extract<TopologyNode, { type: 'device' }> => n.type === 'device',
  );
  const deviceMap = new Map(deviceNodes.map((n) => [n.id, n]));

  return (
    <aside
      aria-label="Inspektor Properti Topologi"
      className="no-print flex h-full flex-col bg-[var(--bg-panel)] border-l border-[var(--border-subtle)] w-full"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5 bg-[var(--bg-subtle)]">
        <h2 className="text-[13px] font-bold text-[var(--text-primary)]">
          {selectedNode
            ? selectedNode.type === 'ospfZone'
              ? 'Properti Zona OSPF'
              : 'Inspektor Perangkat'
            : selectedEdge
              ? 'Inspektor Link / Kabel'
              : 'Info Dokumen LLD'}
        </h2>
        {onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Tutup panel inspektor"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-primary)] lg:hidden"
          >
            <ToolbarIcon name="close" />
          </button>
        )}
      </div>

      {/* Scrollable inspector body */}
      <div className="flex-1 overflow-y-auto thin-scroll p-3.5 space-y-4">
        {/* CASE 1: Device Node selected */}
        {selectedNode && selectedNode.type === 'device' && (() => {
          const data: DeviceNodeData = selectedNode.data;
          const duplicatePeers = data.ip.trim()
            ? deviceNodes.filter(
                (n) => n.id !== selectedNode.id && n.data.ip.trim() === data.ip.trim(),
              )
            : [];
          const connectedEdges = allEdges.filter(
            (e) => e.source === selectedNode.id || e.target === selectedNode.id,
          );

          const patchData = (patch: Partial<DeviceNodeData>) => {
            onUpdateNode(selectedNode.id, (prev) =>
              prev.type === 'device' ? { ...prev, data: { ...prev.data, ...patch } } : prev,
            );
          };

          const toggleVlan = (vid: number) => {
            const exists = data.vlans.includes(vid);
            const next = exists
              ? data.vlans.filter((v) => v !== vid)
              : [...data.vlans, vid].sort((a, b) => a - b);
            patchData({ vlans: next });
          };

          return (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="dev-hostname"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Hostname / Label
                </label>
                <input
                  id="dev-hostname"
                  type="text"
                  value={data.label}
                  onChange={(e) => patchData({ label: e.target.value })}
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="dev-model"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Model Perangkat
                  </label>
                  <input
                    id="dev-model"
                    type="text"
                    value={data.model}
                    onChange={(e) => patchData({ model: e.target.value })}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12px] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dev-ip"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    IP Management
                  </label>
                  <input
                    id="dev-ip"
                    type="text"
                    value={data.ip}
                    onChange={(e) => patchData({ ip: e.target.value })}
                    placeholder="10.8.140.x"
                    className="w-full h-9 rounded border bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12px] text-[var(--text-primary)]"
                    style={{
                      borderColor:
                        duplicatePeers.length > 0 ? 'var(--trunk-accent)' : 'var(--border-strong)',
                    }}
                  />
                </div>
              </div>

              {duplicatePeers.length > 0 && (
                <div
                  role="alert"
                  className="rounded border p-2 text-[11.5px] font-medium"
                  style={{
                    backgroundColor: 'var(--trunk-surface)',
                    borderColor: 'var(--trunk-accent)',
                    color: 'var(--trunk-accent)',
                  }}
                >
                  Konflik IP: alamat <span className="font-mono-tech font-bold">{data.ip}</span> juga dipakai oleh{' '}
                  {duplicatePeers.map((p) => p.data.label).join(', ')}.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="dev-category"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="dev-category"
                    value={data.category}
                    onChange={(e) => patchData({ category: e.target.value as DeviceCategory })}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="dev-vendor"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Vendor / Tipe AP
                  </label>
                  <select
                    id="dev-vendor"
                    value={data.vendor}
                    onChange={(e) => patchData({ vendor: e.target.value as VendorKey })}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                  >
                    {VENDORS.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(data.category === 'isp' || data.bandwidth) && (
                <div>
                  <label
                    htmlFor="dev-bw"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Bandwidth Uplink
                  </label>
                  <input
                    id="dev-bw"
                    type="text"
                    value={data.bandwidth ?? ''}
                    onChange={(e) => patchData({ bandwidth: e.target.value })}
                    placeholder="300 Mbps"
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="dev-ospf"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  OSPF Area (Opsional)
                </label>
                <input
                  id="dev-ospf"
                  type="text"
                  value={data.ospfArea ?? ''}
                  onChange={(e) => patchData({ ospfArea: e.target.value })}
                  placeholder="Area 130 / Backbone Area 0"
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12px] text-[var(--text-primary)]"
                />
              </div>

              {/* Keyboard-accessible X / Y coordinates */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="dev-pos-x"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Posisi X (px)
                  </label>
                  <input
                    id="dev-pos-x"
                    type="number"
                    step={10}
                    value={Math.round(selectedNode.position.x)}
                    onChange={(e) => {
                      const x = Number(e.target.value) || 0;
                      onUpdateNode(selectedNode.id, (prev) => ({
                        ...prev,
                        position: { ...prev.position, x },
                      }));
                    }}
                    className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dev-pos-y"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Posisi Y (px)
                  </label>
                  <input
                    id="dev-pos-y"
                    type="number"
                    step={10}
                    value={Math.round(selectedNode.position.y)}
                    onChange={(e) => {
                      const y = Number(e.target.value) || 0;
                      onUpdateNode(selectedNode.id, (prev) => ({
                        ...prev,
                        position: { ...prev.position, y },
                      }));
                    }}
                    className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* VLAN Membership */}
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  VLAN Aktif ({data.vlans.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {vlans.map((v) => {
                    const checked = data.vlans.includes(v.id);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleVlan(v.id)}
                        title={`${v.name} (${v.subnet})`}
                        className="font-mono-tech rounded border px-2 py-1 text-[11px] font-semibold transition-colors"
                        style={{
                          backgroundColor: checked ? 'var(--brand-primary)' : 'var(--bg-subtle)',
                          borderColor: checked ? 'var(--brand-primary)' : 'var(--border-subtle)',
                          color: checked ? 'var(--brand-primary-ink)' : 'var(--text-secondary)',
                        }}
                      >
                        {v.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="dev-notes"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Catatan Teknis
                </label>
                <textarea
                  id="dev-notes"
                  rows={2}
                  value={data.notes ?? ''}
                  onChange={(e) => patchData({ notes: e.target.value })}
                  placeholder="Lokasi rak, gedung, atau keterangan port..."
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-2 text-[12px] text-[var(--text-primary)]"
                />
              </div>

              {/* Connected links list */}
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <div className="text-[11.5px] font-bold text-[var(--text-secondary)] mb-1.5">
                  Koneksi Terpasang ({connectedEdges.length})
                </div>
                {connectedEdges.length === 0 ? (
                  <p className="text-[11.5px] text-[var(--text-muted)]">
                    Belum ada kabel terhubung. Tarik handle titik di sisi perangkat untuk menyambungkan ke perangkat lain.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {connectedEdges.map((edge) => {
                      const isSrc = edge.source === selectedNode.id;
                      const peerId = isSrc ? edge.target : edge.source;
                      const peer = deviceMap.get(peerId);
                      const localPort = isSrc ? edge.data?.sourcePort : edge.data?.targetPort;
                      const remotePort = isSrc ? edge.data?.targetPort : edge.data?.sourcePort;
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => onSelectEdgeById(edge.id)}
                          className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-left hover:border-[var(--brand-primary)] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[var(--text-primary)]">
                            <span className="truncate">{peer?.data.label ?? peerId}</span>
                            <span className="font-mono-tech text-[10px] uppercase text-[var(--brand-primary)]">
                              {edge.data?.mode}
                            </span>
                          </div>
                          <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                            {localPort || '?'} {'<>'} {remotePort || '?'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => onDuplicateNode(selectedNode.id)}
                  className="h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[12px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Duplikasi
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNode(selectedNode.id)}
                  className="h-9 rounded border text-[12px] font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--trunk-surface)',
                    borderColor: 'var(--trunk-accent)',
                    color: 'var(--trunk-accent)',
                  }}
                >
                  Hapus Perangkat
                </button>
              </div>
            </div>
          );
        })()}

        {/* CASE 2: OSPF Zone selected */}
        {selectedNode && selectedNode.type === 'ospfZone' && (() => {
          const z: OspfZoneData = selectedNode.data;
          const patchZone = (patch: Partial<OspfZoneData>) => {
            onUpdateNode(selectedNode.id, (prev) =>
              prev.type === 'ospfZone' ? { ...prev, data: { ...prev.data, ...patch } } : prev,
            );
          };
          return (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="zone-title"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Judul Zona
                </label>
                <input
                  id="zone-title"
                  type="text"
                  value={z.title}
                  onChange={(e) => patchZone({ title: e.target.value })}
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="zone-area"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Label Area
                </label>
                <input
                  id="zone-area"
                  type="text"
                  value={z.areaLabel}
                  onChange={(e) => patchZone({ areaLabel: e.target.value })}
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="zone-w"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Lebar (px)
                  </label>
                  <input
                    id="zone-w"
                    type="number"
                    min={180}
                    step={20}
                    value={z.width}
                    onChange={(e) => patchZone({ width: Math.max(180, Number(e.target.value) || 200) })}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="zone-h"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Tinggi (px)
                  </label>
                  <input
                    id="zone-h"
                    type="number"
                    min={140}
                    step={20}
                    value={z.height}
                    onChange={(e) => patchZone({ height: Math.max(140, Number(e.target.value) || 180) })}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteNode(selectedNode.id)}
                className="w-full h-9 rounded border text-[12px] font-semibold"
                style={{
                  backgroundColor: 'var(--trunk-surface)',
                  borderColor: 'var(--trunk-accent)',
                  color: 'var(--trunk-accent)',
                }}
              >
                Hapus Zona OSPF
              </button>
            </div>
          );
        })()}

        {/* CASE 3: Edge selected */}
        {!selectedNode && selectedEdge && (() => {
          const ed: NetworkEdgeData = selectedEdge.data ?? {
            mode: 'trunk',
            allowedVlans: [],
          };
          const srcNode = deviceMap.get(selectedEdge.source);
          const tgtNode = deviceMap.get(selectedEdge.target);

          const srcSide = (selectedEdge.sourceHandle ?? 'bottom-src').split('-')[0];
          const tgtSide = (selectedEdge.targetHandle ?? 'top-tgt').split('-')[0];

          const toggleAllowedVlan = (vid: number) => {
            const cur = ed.allowedVlans ?? [];
            const next = cur.includes(vid)
              ? cur.filter((v) => v !== vid)
              : [...cur, vid].sort((a, b) => a - b);
            onUpdateEdge(selectedEdge.id, { allowedVlans: next });
          };

          return (
            <div className="space-y-3.5">
              {/* Endpoint summary */}
              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">Sumber</span>
                  <button
                    type="button"
                    onClick={() => onFocusNode(selectedEdge.source)}
                    className="text-[11.5px] font-bold text-[var(--brand-primary)] hover:underline truncate"
                  >
                    {srcNode?.data.label ?? selectedEdge.source}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold text-[var(--text-muted)]">Tujuan</span>
                  <button
                    type="button"
                    onClick={() => onFocusNode(selectedEdge.target)}
                    className="text-[11.5px] font-bold text-[var(--brand-primary)] hover:underline truncate"
                  >
                    {tgtNode?.data.label ?? selectedEdge.target}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onSwapEdgeDirection(selectedEdge.id)}
                  className="mt-1 w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Tukar Arah Sumber dan Tujuan
                </button>
              </div>

              <div>
                <label
                  htmlFor="edge-mode"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Mode Link
                </label>
                <select
                  id="edge-mode"
                  value={ed.mode}
                  onChange={(e) => onUpdateEdge(selectedEdge.id, { mode: e.target.value as LinkMode })}
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                >
                  {LINK_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="edge-src-port"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Port Sumber
                  </label>
                  <input
                    id="edge-src-port"
                    type="text"
                    value={ed.sourcePort ?? ''}
                    onChange={(e) => onUpdateEdge(selectedEdge.id, { sourcePort: e.target.value })}
                    placeholder="1/1/24"
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="edge-tgt-port"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Port Tujuan
                  </label>
                  <input
                    id="edge-tgt-port"
                    type="text"
                    value={ed.targetPort ?? ''}
                    onChange={(e) => onUpdateEdge(selectedEdge.id, { targetPort: e.target.value })}
                    placeholder="Gi0/1"
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {ed.mode === 'trunk-native' && (
                <div>
                  <label
                    htmlFor="edge-native-vlan"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Native VLAN ID
                  </label>
                  <input
                    id="edge-native-vlan"
                    type="number"
                    value={ed.nativeVlan ?? 1210}
                    onChange={(e) =>
                      onUpdateEdge(selectedEdge.id, { nativeVlan: Number(e.target.value) || 1 })
                    }
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              )}

              {ed.mode === 'access' && (
                <div>
                  <label
                    htmlFor="edge-access-vlan"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Access VLAN ID
                  </label>
                  <input
                    id="edge-access-vlan"
                    type="number"
                    value={ed.accessVlan ?? ''}
                    onChange={(e) => {
                      const vid = Number(e.target.value) || undefined;
                      onUpdateEdge(selectedEdge.id, {
                        accessVlan: vid,
                        allowedVlans: vid ? [vid] : [],
                        label: vid ? `ACCESS VLAN ${vid}` : 'ACCESS',
                      });
                    }}
                    className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12px] text-[var(--text-primary)]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="edge-custom-label"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Label Khusus / OSPF / Bandwidth
                </label>
                <input
                  id="edge-custom-label"
                  type="text"
                  value={ed.ospfArea ?? ed.label ?? ''}
                  onChange={(e) =>
                    onUpdateEdge(
                      selectedEdge.id,
                      ed.mode === 'ospf' ? { ospfArea: e.target.value } : { label: e.target.value },
                    )
                  }
                  placeholder="Contoh: 300 Mbps / Backbone Area 0"
                  className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12px] text-[var(--text-primary)]"
                />
              </div>

              {/* Cable exit/entry side routing */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="edge-src-side"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Sisi Keluar Sumber
                  </label>
                  <select
                    id="edge-src-side"
                    value={srcSide}
                    onChange={(e) =>
                      onUpdateEdge(selectedEdge.id, {}, { sourceHandle: `${e.target.value}-src` })
                    }
                    className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                  >
                    {HANDLE_SIDES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="edge-tgt-side"
                    className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Sisi Masuk Tujuan
                  </label>
                  <select
                    id="edge-tgt-side"
                    value={tgtSide}
                    onChange={(e) =>
                      onUpdateEdge(selectedEdge.id, {}, { targetHandle: `${e.target.value}-tgt` })
                    }
                    className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                  >
                    {HANDLE_SIDES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Allowed VLANs on link */}
              <div>
                <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  Allowed VLAN pada Link ({(ed.allowedVlans ?? []).length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {vlans.map((v) => {
                    const checked = (ed.allowedVlans ?? []).includes(v.id);
                    return (
                      <button
                        key={v.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleAllowedVlan(v.id)}
                        className="font-mono-tech rounded border px-2 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: checked ? 'var(--trunk-accent)' : 'var(--bg-subtle)',
                          borderColor: checked ? 'var(--trunk-accent)' : 'var(--border-subtle)',
                          color: checked ? 'var(--trunk-ink)' : 'var(--text-secondary)',
                        }}
                      >
                        {v.id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="w-full h-9 rounded border text-[12px] font-semibold"
                style={{
                  backgroundColor: 'var(--trunk-surface)',
                  borderColor: 'var(--trunk-accent)',
                  color: 'var(--trunk-accent)',
                }}
              >
                Hapus Link / Kabel
              </button>
            </div>
          );
        })()}

        {/* CASE 4: Empty selection -> Official Document Title Block & Quick Instructions */}
        {!selectedNode && !selectedEdge && (
          <div className="space-y-4">
            <div className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="rounded bg-white px-2 py-1 border border-slate-200">
                  <img
                    src={DOC_LOGOS.indonesiaPower.src}
                    alt={DOC_LOGOS.indonesiaPower.alt}
                    width={DOC_LOGOS.indonesiaPower.width}
                    height={DOC_LOGOS.indonesiaPower.height}
                    className="h-7 w-auto object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMeta((v) => !v)}
                  className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {editingMeta ? 'Selesai' : 'Edit Info'}
                </button>
              </div>

              {editingMeta ? (
                <div className="space-y-2">
                  <div>
                    <label htmlFor="meta-project" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      Project Title
                    </label>
                    <input
                      id="meta-project"
                      type="text"
                      value={meta.projectTitle}
                      onChange={(e) => onUpdateMeta({ projectTitle: e.target.value })}
                      className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="meta-drawing" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                      Drawing Title
                    </label>
                    <input
                      id="meta-drawing"
                      type="text"
                      value={meta.drawingTitle}
                      onChange={(e) => onUpdateMeta({ drawingTitle: e.target.value })}
                      className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="meta-ver" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Versi
                      </label>
                      <input
                        id="meta-ver"
                        type="text"
                        value={meta.version}
                        onChange={(e) => onUpdateMeta({ version: e.target.value })}
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="meta-date" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Tanggal
                      </label>
                      <input
                        id="meta-date"
                        type="text"
                        value={meta.date}
                        onChange={(e) => onUpdateMeta({ date: e.target.value })}
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="meta-drawn" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Drawing by
                      </label>
                      <input
                        id="meta-drawn"
                        type="text"
                        value={meta.drawnBy}
                        onChange={(e) => onUpdateMeta({ drawnBy: e.target.value })}
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="meta-approved" className="block text-[10.5px] font-semibold text-[var(--text-secondary)]">
                        Approved by
                      </label>
                      <input
                        id="meta-approved"
                        type="text"
                        value={meta.approvedBy}
                        onChange={(e) => onUpdateMeta({ approvedBy: e.target.value })}
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <dl className="space-y-2 text-[12px]">
                  <div>
                    <dt className="text-[10.5px] font-semibold text-[var(--text-muted)]">Project Title</dt>
                    <dd className="font-semibold text-[var(--text-primary)]">{meta.projectTitle}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] font-semibold text-[var(--text-muted)]">Drawing Title</dt>
                    <dd className="font-semibold text-[var(--text-primary)]">{meta.drawingTitle}</dd>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-[10.5px] font-semibold text-[var(--text-muted)]">Drawing by</dt>
                      <dd className="text-[var(--text-primary)]">{meta.drawnBy}</dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-semibold text-[var(--text-muted)]">Approved by</dt>
                      <dd className="text-[var(--text-primary)]">{meta.approvedBy}</dd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <span className="font-mono-tech text-[11px] font-semibold text-[var(--text-secondary)]">
                      {meta.version} ({meta.date})
                    </span>
                    <div className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                      <img
                        src={DOC_LOGOS.netdata.src}
                        alt={DOC_LOGOS.netdata.alt}
                        width={DOC_LOGOS.netdata.width}
                        height={DOC_LOGOS.netdata.height}
                        className="h-4 w-auto object-contain"
                      />
                    </div>
                  </div>
                </dl>
              )}
            </div>

            <div className="rounded border border-dashed border-[var(--border-strong)] p-3 space-y-1.5">
              <div className="text-[12px] font-bold text-[var(--text-primary)]">
                Belum Ada Elemen Dipilih
              </div>
              <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
                Klik perangkat atau kabel di kanvas untuk mengubah IP, port, mode trunk/access, dan VLAN. Tarik titik koneksi di tepi perangkat untuk menarik kabel baru.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
