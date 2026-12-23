import React, { useEffect, useRef, useState } from 'react';
import { DOC_LOGOS } from '../../data/brandAssets';
import type { DocumentMeta } from '../../types/topology';
import { PEER_COLORS, type RealtimeConnState, type RemotePeer } from '../../realtime/yjsClient';
import { ToolbarIcon } from '../icons/NetworkIcons';

export type SaveStatus = 'loading' | 'saving' | 'saved' | 'local-only' | 'error';

interface TopToolbarProps {
  meta: DocumentMeta;
  activeWorkspaceName: string;
  saveStatus: SaveStatus;
  realtimeState: RealtimeConnState;
  lastSavedTime: string | null;
  localUser: { name: string; color: string };
  onUpdateLocalUser: (name: string, color: string) => void;
  remotePeers: RemotePeer[];
  lanUrl: string | null;
  onOpenWorkspaces: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenAddModal: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showPortLabels: boolean;
  onTogglePortLabels: () => void;
  showLinkBadges: boolean;
  onToggleLinkBadges: () => void;
  onFitView: () => void;
  onExportJson: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportDrawio: () => void;
  onPrintPdf: () => void;
  onImportJsonFile: (file: File) => void;
  onRequestReset: () => void;
  isExporting: boolean;
  leftOpen: boolean;
  onToggleLeft: () => void;
  rightOpen: boolean;
  onToggleRight: () => void;
  auditCount: number;
  onOpenAuditTab: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  meta,
  activeWorkspaceName,
  saveStatus,
  realtimeState,
  lastSavedTime,
  localUser,
  onUpdateLocalUser,
  remotePeers,
  lanUrl,
  onOpenWorkspaces,
  theme,
  onToggleTheme,
  searchQuery,
  onSearchChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenAddModal,
  showGrid,
  onToggleGrid,
  showPortLabels,
  onTogglePortLabels,
  showLinkBadges,
  onToggleLinkBadges,
  onFitView,
  onExportJson,
  onExportPng,
  onExportSvg,
  onExportDrawio,
  onPrintPdf,
  onImportJsonFile,
  onRequestReset,
  isExporting,
  leftOpen,
  onToggleLeft,
  rightOpen,
  onToggleRight,
  auditCount,
  onOpenAuditTab,
}) => {
  const [ioMenuOpen, setIoMenuOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [draftName, setDraftName] = useState(localUser.name);
  const [copiedLan, setCopiedLan] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const collabRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(localUser.name);
  }, [localUser.name]);

  useEffect(() => {
    if (!ioMenuOpen && !collabOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (ioMenuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIoMenuOpen(false);
      }
      if (collabOpen && collabRef.current && !collabRef.current.contains(e.target as Node)) {
        setCollabOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIoMenuOpen(false);
        setCollabOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [ioMenuOpen, collabOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
      e.target.value = '';
    }
    setIoMenuOpen(false);
  };

  return (
    <header
      className="no-print relative z-30 flex items-center justify-between gap-2 border-b px-3 py-2 bg-[var(--bg-panel)] border-[var(--border-subtle)] min-h-[56px]"
      role="banner"
    >
      {/* Left: Drawer toggle + Real PT. Indonesia Power identity */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleLeft}
          aria-expanded={leftOpen}
          aria-label={leftOpen ? 'Tutup panel kiri VLAN dan Audit' : 'Buka panel kiri VLAN dan Audit'}
          className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 items-center justify-center rounded border transition-colors"
          style={{
            backgroundColor: leftOpen ? 'var(--bg-active)' : 'var(--bg-subtle)',
            borderColor: leftOpen ? 'var(--brand-primary)' : 'var(--border-subtle)',
            color: leftOpen ? 'var(--brand-primary)' : 'var(--text-primary)',
          }}
        >
          <ToolbarIcon name="panel-left" />
        </button>

        <div className="hidden sm:flex items-center rounded bg-white px-2 py-1 border border-slate-200 shrink-0">
          <img
            src={DOC_LOGOS.indonesiaPower.src}
            alt={DOC_LOGOS.indonesiaPower.alt}
            width={DOC_LOGOS.indonesiaPower.width}
            height={DOC_LOGOS.indonesiaPower.height}
            fetchPriority="high"
            className="h-6 w-auto object-contain"
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-[14px] md:text-[15px] font-bold tracking-tight text-[var(--text-primary)] truncate">
              PLTGU Cilegon Logical Topology
            </h1>
            <button
              type="button"
              onClick={onOpenWorkspaces}
              title="Kelola Workspace dan Checkpoint PostgreSQL"
              className="hidden lg:inline-flex h-7 items-center gap-1.5 rounded border px-2 text-[11px] font-semibold transition-colors max-w-[230px]"
              style={{
                backgroundColor:
                  saveStatus === 'error' || saveStatus === 'local-only'
                    ? 'var(--warn-surface)'
                    : 'var(--bg-subtle)',
                borderColor:
                  saveStatus === 'error' || saveStatus === 'local-only'
                    ? 'var(--warn-accent)'
                    : 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <ToolbarIcon name="folder" className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
              <span className="truncate">{activeWorkspaceName}</span>
            </button>
          </div>
          <div className="hidden lg:flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="truncate">
              {meta.version} ({meta.date})
            </span>
            <span aria-hidden="true">|</span>
            <span
              className="font-mono-tech font-medium"
              style={{
                color:
                  saveStatus === 'error'
                    ? 'var(--trunk-accent)'
                    : realtimeState === 'reconnecting' || saveStatus === 'local-only'
                      ? 'var(--warn-accent)'
                      : 'var(--brand-primary)',
              }}
            >
              {realtimeState === 'reconnecting'
                ? 'Menyambung ulang (Offline Merge)...'
                : saveStatus === 'loading'
                  ? 'Menghubungkan Yjs + PG...'
                  : saveStatus === 'saving'
                    ? 'Menyimpan PG...'
                    : saveStatus === 'saved' && realtimeState === 'connected'
                      ? `Realtime PG${lastSavedTime ? ` ${lastSavedTime}` : ''}`
                      : saveStatus === 'saved'
                        ? `Tersimpan PG${lastSavedTime ? ` ${lastSavedTime}` : ''}`
                        : saveStatus === 'local-only'
                          ? 'Mode Lokal (DB Offline)'
                          : 'Gagal Sync PG'}
            </span>
          </div>
        </div>
      </div>

      {/* Center: Quick search */}
      <div className="hidden md:flex flex-1 max-w-[300px] items-center relative">
        <label htmlFor="topo-search-input" className="sr-only">
          Cari perangkat berdasarkan hostname, IP, atau model
        </label>
        <span className="pointer-events-none absolute left-2.5 text-[var(--text-muted)]">
          <ToolbarIcon name="search" className="w-3.5 h-3.5" />
        </span>
        <input
          id="topo-search-input"
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari hostname, IP, atau model..."
          className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] pl-8 pr-7 text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Hapus pencarian"
            className="absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          >
            <ToolbarIcon name="close" className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Right: Engineering editing actions */}
      <nav aria-label="Toolbar Editor Topologi" className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenWorkspaces}
          aria-label="Buka manajer Workspace PostgreSQL"
          title="Workspace PostgreSQL"
          className="lg:hidden inline-flex h-11 md:h-9 w-11 md:w-9 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--brand-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ToolbarIcon name="folder" />
        </button>

        {/* Realtime Collaborators & Local Engineer Identity Popover */}
        <div className="relative" ref={collabRef}>
          <button
            type="button"
            onClick={() => setCollabOpen((v) => !v)}
            aria-expanded={collabOpen}
            aria-label={`Kolaborasi realtime: ${remotePeers.length + 1} pengguna aktif`}
            title="Kolaborasi Realtime & Nama Engineer"
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white"
              style={{ backgroundColor: localUser.color }}
            >
              {localUser.name.slice(0, 1).toUpperCase()}
            </span>
            {remotePeers.slice(0, 2).map((p) => (
              <span
                key={p.clientId}
                className="-ml-1 inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white border border-[var(--bg-panel)]"
                style={{ backgroundColor: p.color }}
                title={p.name}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </span>
            ))}
            <span className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
              {remotePeers.length + 1} online
            </span>
          </button>

          {collabOpen && (
            <div
              role="dialog"
              aria-label="Pengaturan Kolaborasi Realtime"
              className="absolute right-0 mt-1.5 w-72 rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] p-3 z-50 space-y-3"
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <div>
                <label
                  htmlFor="collab-name-input"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Nama Engineer Anda
                </label>
                <form
                  className="flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleaned = draftName.trim();
                    if (cleaned) onUpdateLocalUser(cleaned, localUser.color);
                  }}
                >
                  <input
                    id="collab-name-input"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={28}
                    className="flex-1 h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    className="h-8 rounded px-2.5 text-[11.5px] font-semibold"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-primary-ink)',
                    }}
                  >
                    Simpan
                  </button>
                </form>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="text-[10.5px] text-[var(--text-muted)]">Warna kursor:</span>
                  {PEER_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Pilih warna kursor ${color}`}
                      aria-pressed={localUser.color === color}
                      onClick={() => onUpdateLocalUser(localUser.name, color)}
                      className="h-5 w-5 rounded border-2"
                      style={{
                        backgroundColor: color,
                        borderColor:
                          localUser.color === color ? 'var(--text-primary)' : 'transparent',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-2.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  Aktif di Workspace Ini ({remotePeers.length + 1})
                </div>
                <ul className="space-y-1 text-[12px]">
                  <li className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                        style={{ backgroundColor: localUser.color }}
                      >
                        {localUser.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)] truncate">
                        {localUser.name}
                      </span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      Anda
                    </span>
                  </li>
                  {remotePeers.map((peer) => (
                    <li key={peer.clientId} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                          style={{ backgroundColor: peer.color }}
                        >
                          {peer.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="font-medium text-[var(--text-primary)] truncate">
                          {peer.name}
                        </span>
                      </span>
                      <span className="font-mono-tech text-[10px] text-[var(--brand-primary)]">
                        {peer.selectedNodeId ? 'Mengedit' : 'Online'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {lanUrl && (
                <div className="border-t border-[var(--border-subtle)] pt-2.5 space-y-1">
                  <div className="text-[10.5px] font-semibold text-[var(--text-secondary)]">
                    Akses Rekan Tim (LAN)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono-tech flex-1 truncate rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] text-[var(--text-primary)]">
                      {lanUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(lanUrl);
                        setCopiedLan(true);
                        window.setTimeout(() => setCopiedLan(false), 1800);
                      }}
                      className="h-7 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      {copiedLan ? 'Disalin' : 'Salin'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex h-11 md:h-9 items-center gap-1.5 rounded px-3 text-[12.5px] font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-primary-ink)',
          }}
        >
          <ToolbarIcon name="plus" className="w-4 h-4" />
          <span className="hidden sm:inline">Perangkat</span>
        </button>

        {/* Undo / Redo */}
        <div className="hidden sm:flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo perubahan terakhir (Ctrl+Z)"
            title="Undo (Ctrl+Z)"
            className="inline-flex h-9 w-9 items-center justify-center border-r border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            <ToolbarIcon name="undo" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo perubahan (Ctrl+Y)"
            title="Redo (Ctrl+Y)"
            className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
          >
            <ToolbarIcon name="redo" />
          </button>
        </div>

        {/* Display toggles (desktop) */}
        <div className="hidden xl:flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5">
          <button
            type="button"
            onClick={onToggleGrid}
            aria-pressed={showGrid}
            title="Tampilkan atau sembunyikan grid kanvas"
            className="h-8 px-2 rounded text-[11.5px] font-medium transition-colors"
            style={{
              backgroundColor: showGrid ? 'var(--bg-active)' : 'transparent',
              color: showGrid ? 'var(--brand-primary)' : 'var(--text-secondary)',
            }}
          >
            Grid
          </button>
          <button
            type="button"
            onClick={onTogglePortLabels}
            aria-pressed={showPortLabels}
            title="Tampilkan atau sembunyikan label port interface"
            className="h-8 px-2 rounded text-[11.5px] font-medium transition-colors"
            style={{
              backgroundColor: showPortLabels ? 'var(--bg-active)' : 'transparent',
              color: showPortLabels ? 'var(--brand-primary)' : 'var(--text-secondary)',
            }}
          >
            Port
          </button>
          <button
            type="button"
            onClick={onToggleLinkBadges}
            aria-pressed={showLinkBadges}
            title="Tampilkan atau sembunyikan badge TRUNK dan ACCESS"
            className="h-8 px-2 rounded text-[11.5px] font-medium transition-colors"
            style={{
              backgroundColor: showLinkBadges ? 'var(--bg-active)' : 'transparent',
              color: showLinkBadges ? 'var(--brand-primary)' : 'var(--text-secondary)',
            }}
          >
            Badge
          </button>
          <button
            type="button"
            onClick={onFitView}
            aria-label="Sesuaikan tampilan ke seluruh topologi"
            title="Fit View"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          >
            <ToolbarIcon name="fit" className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Live Audit indicator button (only highlights real detected count) */}
        {auditCount > 0 && (
          <button
            type="button"
            onClick={onOpenAuditTab}
            aria-label={`Lihat ${auditCount} temuan audit jaringan`}
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded border px-2.5 text-[12px] font-semibold transition-colors"
            style={{
              backgroundColor: 'var(--trunk-surface)',
              borderColor: 'var(--trunk-accent)',
              color: 'var(--trunk-accent)',
            }}
          >
            <ToolbarIcon name="alert" className="w-3.5 h-3.5" />
            <span className="font-mono-tech">{auditCount}</span>
            <span className="hidden lg:inline">Audit</span>
          </button>
        )}

        {/* Export / Import menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setIoMenuOpen((v) => !v)}
            aria-expanded={ioMenuOpen}
            aria-haspopup="menu"
            disabled={isExporting}
            className="inline-flex h-11 md:h-9 items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60"
          >
            <ToolbarIcon name="download" className="w-4 h-4" />
            <span className="hidden lg:inline">{isExporting ? 'Memproses...' : 'Export / Import'}</span>
          </button>

          {ioMenuOpen && (
            <div
              role="menu"
              aria-label="Menu Export dan Import"
              className="absolute right-0 mt-1.5 w-56 rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] py-1 z-50"
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <div className="px-3 py-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                Export Topologi
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onExportJson();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span>Simpan Data JSON</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">.json</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onExportDrawio();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span>Export ke Draw.io</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">.drawio</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onExportPng();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span>Export Gambar HD</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">.png</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onExportSvg();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span>Export Vektor</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">.svg</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onPrintPdf();
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <span>Cetak / Simpan PDF</span>
                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">A3</span>
              </button>

              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <div className="px-3 py-1 text-[10.5px] font-semibold text-[var(--text-muted)]">
                Data & Pemulihan
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <ToolbarIcon name="upload" className="w-3.5 h-3.5" />
                <span>Import File JSON</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIoMenuOpen(false);
                  onRequestReset();
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12.5px] text-[var(--trunk-accent)] hover:bg-[var(--trunk-surface)]"
              >
                <ToolbarIcon name="reset" className="w-3.5 h-3.5" />
                <span>Reset ke LLD Asli V1.1</span>
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-hidden="true"
          />
        </div>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Beralih ke mode gelap NOC' : 'Beralih ke mode terang Studio'}
          title={theme === 'light' ? 'Mode Gelap (NOC)' : 'Mode Terang (Drafting Studio)'}
          className="inline-flex h-11 w-11 md:h-9 md:w-9 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <ToolbarIcon name={theme === 'light' ? 'moon' : 'sun'} />
        </button>

        {/* Right Inspector Toggle */}
        <button
          type="button"
          onClick={onToggleRight}
          aria-expanded={rightOpen}
          aria-label={rightOpen ? 'Tutup panel inspektor properti' : 'Buka panel inspektor properti'}
          className="inline-flex h-11 w-11 md:h-9 md:w-9 shrink-0 items-center justify-center rounded border transition-colors"
          style={{
            backgroundColor: rightOpen ? 'var(--bg-active)' : 'var(--bg-subtle)',
            borderColor: rightOpen ? 'var(--brand-primary)' : 'var(--border-subtle)',
            color: rightOpen ? 'var(--brand-primary)' : 'var(--text-primary)',
          }}
        >
          <ToolbarIcon name="panel-right" />
        </button>
      </nav>
    </header>
  );
};
