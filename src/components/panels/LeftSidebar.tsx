import React, { useState } from 'react';
import type {
  AuditIssue,
  DeviceCategory,
  TopologyNode,
  VlanEntry,
} from '../../types/topology';
import { ToolbarIcon } from '../icons/NetworkIcons';

export type LeftSidebarTab = 'vlans' | 'inventory' | 'audit';

interface LeftSidebarProps {
  activeTab: LeftSidebarTab;
  onTabChange: (tab: LeftSidebarTab) => void;
  vlans: VlanEntry[];
  activeVlanId: number | null;
  onSelectVlan: (vlanId: number | null) => void;
  onAddVlan: (entry: VlanEntry) => void;
  onDeleteVlan: (vlanId: number) => void;
  activeOspfArea: string | null;
  onSelectOspfArea: (area: string | null) => void;
  nodes: TopologyNode[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onFocusNode: (nodeId: string) => void;
  auditIssues: AuditIssue[];
  onQuickRegisterVlan: (vlanId: number) => void;
  onCloseDrawer?: () => void;
}

const CATEGORY_FILTERS: { id: 'all' | DeviceCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'core-switch', label: 'Core/Metro' },
  { id: 'dist-switch', label: 'Distribusi' },
  { id: 'access-switch', label: 'Switch L2' },
  { id: 'ap', label: 'Access Point' },
  { id: 'cctv', label: 'CCTV' },
  { id: 'nvr', label: 'NVR/VMS' },
  { id: 'firewall', label: 'Firewall' },
  { id: 'isp', label: 'ISP' },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onTabChange,
  vlans,
  activeVlanId,
  onSelectVlan,
  onAddVlan,
  onDeleteVlan,
  activeOspfArea,
  onSelectOspfArea,
  nodes,
  searchQuery,
  onSearchChange,
  onFocusNode,
  auditIssues,
  onQuickRegisterVlan,
  onCloseDrawer,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | DeviceCategory>('all');
  const [showAddVlan, setShowAddVlan] = useState(false);
  const [newVlanId, setNewVlanId] = useState('');
  const [newVlanName, setNewVlanName] = useState('');
  const [newVlanSubnet, setNewVlanSubnet] = useState('');
  const [vlanFormError, setVlanFormError] = useState('');

  const deviceNodes = nodes.filter(
    (n): n is Extract<TopologyNode, { type: 'device' }> => n.type === 'device',
  );

  const q = searchQuery.trim().toLowerCase();
  const filteredDevices = deviceNodes.filter((n) => {
    if (catFilter !== 'all' && n.data.category !== catFilter) return false;
    if (!q) return true;
    return (
      n.data.label.toLowerCase().includes(q) ||
      n.data.model.toLowerCase().includes(q) ||
      n.data.ip.toLowerCase().includes(q) ||
      n.data.vendor.toLowerCase().includes(q)
    );
  });

  const handleVlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedId = Number(newVlanId.trim());
    if (!Number.isInteger(parsedId) || parsedId < 1 || parsedId > 4094) {
      setVlanFormError('VLAN ID harus angka 1 sampai 4094.');
      return;
    }
    if (vlans.some((v) => v.id === parsedId)) {
      setVlanFormError(`VLAN ${parsedId} sudah terdaftar.`);
      return;
    }
    if (!newVlanName.trim()) {
      setVlanFormError('Nama VLAN wajib diisi.');
      return;
    }
    onAddVlan({
      id: parsedId,
      name: newVlanName.trim(),
      subnet: newVlanSubnet.trim() || 'Belum ditentukan',
    });
    setNewVlanId('');
    setNewVlanName('');
    setNewVlanSubnet('');
    setVlanFormError('');
    setShowAddVlan(false);
  };

  return (
    <aside
      aria-label="Navigasi VLAN, Perangkat, dan Audit Jaringan"
      className="no-print flex h-full flex-col bg-[var(--bg-panel)] border-r border-[var(--border-subtle)] w-full"
    >
      {/* Mobile drawer top bar */}
      {onCloseDrawer && (
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2 lg:hidden">
          <span className="text-[13px] font-bold text-[var(--text-primary)]">
            Eksplorasi Topologi
          </span>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Tutup panel kiri"
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            <ToolbarIcon name="close" />
          </button>
        </div>
      )}

      {/* Real-count summary ribbon */}
      <div className="grid grid-cols-3 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-center">
        <div className="py-2 border-r border-[var(--border-subtle)]">
          <div className="font-mono-tech text-[14px] font-bold text-[var(--text-primary)]">
            {deviceNodes.length}
          </div>
          <div className="text-[10.5px] font-medium text-[var(--text-muted)]">Perangkat</div>
        </div>
        <div className="py-2 border-r border-[var(--border-subtle)]">
          <div className="font-mono-tech text-[14px] font-bold text-[var(--text-primary)]">
            {vlans.length}
          </div>
          <div className="text-[10.5px] font-medium text-[var(--text-muted)]">VLAN</div>
        </div>
        <div className="py-2">
          <div
            className="font-mono-tech text-[14px] font-bold"
            style={{
              color: auditIssues.length > 0 ? 'var(--trunk-accent)' : 'var(--brand-primary)',
            }}
          >
            {auditIssues.length}
          </div>
          <div className="text-[10.5px] font-medium text-[var(--text-muted)]">Audit</div>
        </div>
      </div>

      {/* Tab strip */}
      <div
        role="tablist"
        aria-label="Kategori Panel Kiri"
        className="grid grid-cols-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]"
      >
        {(
          [
            { id: 'vlans', label: 'VLAN & OSPF' },
            { id: 'inventory', label: 'Perangkat' },
            { id: 'audit', label: `Audit (${auditIssues.length})` },
          ] as const
        ).map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onTabChange(tab.id)}
              className="h-11 md:h-10 text-[12px] font-semibold border-b-2 transition-colors"
              style={{
                borderBottomColor: isSelected ? 'var(--brand-primary)' : 'transparent',
                color: isSelected ? 'var(--brand-primary)' : 'var(--text-muted)',
                backgroundColor: isSelected ? 'var(--bg-subtle)' : 'transparent',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto thin-scroll p-3">
        {activeTab === 'vlans' && (
          <div className="space-y-4">
            {/* OSPF Quick Zones */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h2 className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                  Sorot Zona OSPF
                </h2>
                {activeOspfArea && (
                  <button
                    type="button"
                    onClick={() => onSelectOspfArea(null)}
                    className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {['Backbone Area 0', 'Area 130'].map((area) => {
                  const active = activeOspfArea === area;
                  return (
                    <button
                      key={area}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectOspfArea(active ? null : area)}
                      className="rounded border px-2 py-2 text-left text-[11.5px] font-semibold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subtle)',
                        borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                        color: active ? 'var(--brand-primary-ink)' : 'var(--text-primary)',
                      }}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* VLAN Matrix */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[11.5px] font-bold text-[var(--text-secondary)]">
                  Tabel VLAN (Klik untuk Sorot Jalur)
                </h2>
                <div className="flex items-center gap-2">
                  {activeVlanId !== null && (
                    <button
                      type="button"
                      onClick={() => onSelectVlan(null)}
                      className="text-[11px] font-semibold text-[var(--trunk-accent)] hover:underline"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAddVlan((v) => !v)}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <ToolbarIcon name="plus" className="w-3 h-3" />
                    <span>VLAN</span>
                  </button>
                </div>
              </div>

              {showAddVlan && (
                <form
                  onSubmit={handleVlanSubmit}
                  className="mb-3 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="new-vlan-id"
                        className="block text-[10.5px] font-semibold text-[var(--text-secondary)] mb-0.5"
                      >
                        VLAN ID
                      </label>
                      <input
                        id="new-vlan-id"
                        type="number"
                        min={1}
                        max={4094}
                        value={newVlanId}
                        onChange={(e) => setNewVlanId(e.target.value)}
                        placeholder="4"
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="col-span-2">
                      <label
                        htmlFor="new-vlan-name"
                        className="block text-[10.5px] font-semibold text-[var(--text-secondary)] mb-0.5"
                      >
                        Nama VLAN
                      </label>
                      <input
                        id="new-vlan-name"
                        type="text"
                        value={newVlanName}
                        onChange={(e) => setNewVlanName(e.target.value)}
                        placeholder="Klinik / Operasional"
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="new-vlan-subnet"
                      className="block text-[10.5px] font-semibold text-[var(--text-secondary)] mb-0.5"
                    >
                      Network Address (CIDR)
                    </label>
                    <input
                      id="new-vlan-subnet"
                      type="text"
                      value={newVlanSubnet}
                      onChange={(e) => setNewVlanSubnet(e.target.value)}
                      placeholder="10.8.144.0/24"
                      className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 font-mono-tech text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                  {vlanFormError && (
                    <p role="alert" className="text-[11px] font-semibold text-[var(--trunk-accent)]">
                      {vlanFormError}
                    </p>
                  )}
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddVlan(false);
                        setVlanFormError('');
                      }}
                      className="h-8 rounded border border-[var(--border-strong)] px-2.5 text-[11.5px] font-medium text-[var(--text-primary)]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="h-8 rounded px-3 text-[11.5px] font-semibold"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary-ink)',
                      }}
                    >
                      Simpan VLAN
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-1">
                {vlans.map((vlan) => {
                  const isActive = activeVlanId === vlan.id;
                  return (
                    <div
                      key={vlan.id}
                      className="flex items-center gap-1 rounded border transition-colors"
                      style={{
                        backgroundColor: isActive ? 'var(--bg-active)' : 'var(--bg-panel)',
                        borderColor: isActive ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      }}
                    >
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectVlan(isActive ? null : vlan.id)}
                        className="flex-1 flex items-center justify-between gap-2 px-2.5 py-2 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="font-mono-tech shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: isActive
                                ? 'var(--brand-primary)'
                                : 'var(--bg-subtle)',
                              color: isActive
                                ? 'var(--brand-primary-ink)'
                                : 'var(--brand-primary)',
                              border: isActive ? 'none' : '1px solid var(--border-subtle)',
                            }}
                          >
                            {vlan.id}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                              {vlan.name}
                            </div>
                            <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] truncate">
                              {vlan.subnet}
                            </div>
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVlan(vlan.id)}
                        aria-label={`Hapus VLAN ${vlan.id} ${vlan.name}`}
                        title={`Hapus VLAN ${vlan.id}`}
                        className="mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--trunk-surface)] hover:text-[var(--trunk-accent)]"
                      >
                        <ToolbarIcon name="trash" className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-3">
            {/* Mobile-accessible search input inside drawer */}
            <div>
              <label
                htmlFor="sidebar-device-search"
                className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Filter Perangkat
              </label>
              <input
                id="sidebar-device-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Ketik nama switch, AP, atau IP..."
                className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>

            {/* Category filter buttons */}
            <div className="flex flex-wrap gap-1">
              {CATEGORY_FILTERS.map((cat) => {
                const active = catFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCatFilter(cat.id)}
                    className="rounded border px-2 py-1 text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subtle)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: active ? 'var(--brand-primary-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {filteredDevices.length === 0 ? (
              <div className="rounded border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 text-center">
                <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Tidak ada perangkat yang cocok
                </p>
                <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                  Filter kategori atau kata kunci pencarian tidak menemukan perangkat di topologi.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCatFilter('all');
                    onSearchChange('');
                  }}
                  className="mt-3 h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3 text-[12px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <ul className="space-y-1">
                {filteredDevices.map((node) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onFocusNode(node.id);
                        onCloseDrawer?.();
                      }}
                      className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 text-left hover:border-[var(--brand-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                          {node.data.label}
                        </span>
                        {node.data.ip && (
                          <span className="font-mono-tech shrink-0 text-[10.5px] font-semibold text-[var(--brand-primary)]">
                            {node.data.ip}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
                        <span className="truncate">{node.data.model}</span>
                        <span className="font-mono-tech uppercase">{node.data.category}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="space-y-2.5">
            <p className="text-[11.5px] text-[var(--text-muted)] leading-relaxed">
              Pemeriksaan otomatis IP duplikat, konflik port switch, VLAN yang belum terdaftar, dan perangkat tanpa koneksi.
            </p>

            {auditIssues.length === 0 ? (
              <div
                className="rounded border p-4 text-center"
                style={{
                  backgroundColor: 'var(--brand-surface)',
                  borderColor: 'var(--brand-primary)',
                }}
              >
                <div className="mx-auto mb-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]">
                  <ToolbarIcon name="check" />
                </div>
                <p className="text-[13px] font-bold text-[var(--text-primary)]">
                  Semua Validasi Bersih
                </p>
                <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                  Tidak ditemukan konflik IP, konflik port, maupun perangkat terisolasi.
                </p>
              </div>
            ) : (
              auditIssues.map((issue) => {
                const isError = issue.severity === 'error';
                const unknownVlanMatch =
                  issue.code === 'UNKNOWN_VLAN' ? issue.id.replace('unknown-vlan-', '') : null;

                return (
                  <div
                    key={issue.id}
                    className="rounded border p-2.5 space-y-2"
                    style={{
                      backgroundColor: isError ? 'var(--trunk-surface)' : 'var(--warn-surface)',
                      borderColor: isError ? 'var(--trunk-accent)' : 'var(--warn-accent)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="text-[12px] font-bold leading-snug"
                        style={{
                          color: isError ? 'var(--trunk-accent)' : 'var(--warn-accent)',
                        }}
                      >
                        {issue.title}
                      </span>
                      <span
                        className="font-mono-tech shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold"
                        style={{
                          backgroundColor: isError ? 'var(--trunk-accent)' : 'var(--warn-accent)',
                          color: '#FFFFFF',
                        }}
                      >
                        {isError ? 'ERROR' : 'WARN'}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[var(--text-primary)] leading-snug">
                      {issue.detail}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {issue.nodeIds.map((nid) => {
                        const targetNode = deviceNodes.find((n) => n.id === nid);
                        return (
                          <button
                            key={nid}
                            type="button"
                            onClick={() => {
                              onFocusNode(nid);
                              onCloseDrawer?.();
                            }}
                            className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            Fokus: {targetNode?.data.label.replace('PLTGU-CILEGON-', '') ?? nid}
                          </button>
                        );
                      })}
                      {unknownVlanMatch && (
                        <button
                          type="button"
                          onClick={() => onQuickRegisterVlan(Number(unknownVlanMatch))}
                          className="h-8 rounded px-2.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: 'var(--brand-primary)',
                            color: 'var(--brand-primary-ink)',
                          }}
                        >
                          Daftarkan VLAN {unknownVlanMatch}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
