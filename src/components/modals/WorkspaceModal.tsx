import React, { useEffect, useState } from 'react';
import type { WorkspaceSnapshot, WorkspaceSummary } from '../../api/workspaces';
import { ToolbarIcon } from '../icons/NetworkIcons';

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  dbConnected: boolean;
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: string | null;
  snapshots: WorkspaceSnapshot[];
  loadingSnapshots: boolean;
  onSwitchWorkspace: (id: string) => Promise<void>;
  onCreateWorkspace: (payload: {
    name: string;
    description: string;
    source: 'clone-current' | 'baseline-v1' | 'blank';
  }) => Promise<void>;
  onRenameWorkspace: (id: string, name: string, description: string) => Promise<void>;
  onDeleteWorkspace: (id: string) => Promise<void>;
  onCreateSnapshot: (label: string) => Promise<void>;
  onRestoreSnapshot: (snapId: string) => Promise<void>;
  onDeleteSnapshot: (snapId: string) => Promise<void>;
  onRetryConnection: () => Promise<void>;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  open,
  onClose,
  dbConnected,
  workspaces,
  activeWorkspaceId,
  snapshots,
  loadingSnapshots,
  onSwitchWorkspace,
  onCreateWorkspace,
  onRenameWorkspace,
  onDeleteWorkspace,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onRetryConnection,
}) => {
  const [tab, setTab] = useState<'workspaces' | 'snapshots'>('workspaces');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSource, setNewSource] = useState<'clone-current' | 'baseline-v1' | 'blank'>(
    'clone-current',
  );
  const [snapLabel, setSnapLabel] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setErrorMsg('Nama workspace wajib diisi.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onCreateWorkspace({
        name: newName.trim(),
        description: newDesc.trim(),
        source: newSource,
      });
      setNewName('');
      setNewDesc('');
      setShowCreateForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editName.trim()) {
      setErrorMsg('Nama workspace tidak boleh kosong.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onRenameWorkspace(id, editName.trim(), editDesc.trim());
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah nama workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleSnapshotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      await onCreateSnapshot(snapLabel.trim() || `Checkpoint Rev ${activeWs?.revision ?? 1}`);
      setSnapLabel('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan checkpoint.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <ToolbarIcon name="database" className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <div className="min-w-0">
              <h2
                id="workspace-modal-title"
                className="text-[14px] font-bold text-[var(--text-primary)] truncate"
              >
                Workspace & Database PostgreSQL
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {dbConnected
                  ? `Terhubung ke PostgreSQL (${workspaces.length} workspace tersimpan)`
                  : 'Database PostgreSQL belum terhubung (Mode Lokal)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog workspace"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <ToolbarIcon name="close" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Menu Workspace dan Checkpoint"
          className="grid grid-cols-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'workspaces'}
            onClick={() => setTab('workspaces')}
            className="h-10 text-[12.5px] font-semibold border-b-2 transition-colors"
            style={{
              borderBottomColor: tab === 'workspaces' ? 'var(--brand-primary)' : 'transparent',
              color: tab === 'workspaces' ? 'var(--brand-primary)' : 'var(--text-muted)',
              backgroundColor: tab === 'workspaces' ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            Daftar Workspace ({workspaces.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'snapshots'}
            onClick={() => setTab('snapshots')}
            className="h-10 text-[12.5px] font-semibold border-b-2 transition-colors"
            style={{
              borderBottomColor: tab === 'snapshots' ? 'var(--brand-primary)' : 'transparent',
              color: tab === 'snapshots' ? 'var(--brand-primary)' : 'var(--text-muted)',
              backgroundColor: tab === 'snapshots' ? 'var(--bg-subtle)' : 'transparent',
            }}
          >
            Checkpoint / Riwayat ({snapshots.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-4 space-y-4">
          {!dbConnected && (
            <div
              role="alert"
              className="rounded border p-3 flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--trunk-surface)',
                borderColor: 'var(--trunk-accent)',
                color: 'var(--trunk-accent)',
              }}
            >
              <div className="text-[12px] font-medium">
                Koneksi ke API PostgreSQL gagal. Pastikan container Docker PostgreSQL dan server API aktif.
              </div>
              <button
                type="button"
                onClick={() => void onRetryConnection()}
                className="h-8 rounded border border-[var(--trunk-accent)] bg-[var(--bg-panel)] px-3 text-[11.5px] font-semibold text-[var(--text-primary)]"
              >
                Coba Sambung Ulang
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded border p-2.5 text-[12px] font-semibold"
              style={{
                backgroundColor: 'var(--trunk-surface)',
                borderColor: 'var(--trunk-accent)',
                color: 'var(--trunk-accent)',
              }}
            >
              {errorMsg}
            </div>
          )}

          {tab === 'workspaces' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] text-[var(--text-muted)]">
                  Pisahkan skenario edit (misal Baseline V1.1 vs Rencana Penambahan CCTV) di workspace berbeda.
                </p>
                <button
                  type="button"
                  disabled={!dbConnected || busy}
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded px-3 text-[12px] font-semibold disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-primary-ink)',
                  }}
                >
                  <ToolbarIcon name="plus" className="w-3.5 h-3.5" />
                  <span>Workspace Baru</span>
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={(e) => void handleCreateSubmit(e)}
                  className="rounded border border-[var(--brand-primary)] bg-[var(--bg-subtle)] p-3 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="ws-new-name"
                        className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                      >
                        Nama Workspace
                      </label>
                      <input
                        id="ws-new-name"
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Contoh: Rencana CCTV Area Turbin V1.2"
                        className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ws-new-source"
                        className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                      >
                        Isi Awal Workspace
                      </label>
                      <select
                        id="ws-new-source"
                        value={newSource}
                        onChange={(e) =>
                          setNewSource(e.target.value as 'clone-current' | 'baseline-v1' | 'blank')
                        }
                        className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                      >
                        <option value="clone-current">Duplikasi Workspace Aktif</option>
                        <option value="baseline-v1">Dokumen Asli LLD V1.1</option>
                        <option value="blank">Kanvas Kosong (Tabel VLAN Saja)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="ws-new-desc"
                      className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      Catatan / Deskripsi (Opsional)
                    </label>
                    <input
                      id="ws-new-desc"
                      type="text"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="Tujuan revisi atau area yang dikerjakan..."
                      className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[12px] text-[var(--text-primary)]"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-3 text-[12px] font-semibold text-[var(--text-primary)]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-9 rounded px-4 text-[12px] font-semibold disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary-ink)',
                      }}
                    >
                      {busy ? 'Membuat...' : 'Buat & Buka'}
                    </button>
                  </div>
                </form>
              )}

              {workspaces.length === 0 ? (
                <div className="rounded border border-dashed border-[var(--border-strong)] p-6 text-center text-[12.5px] text-[var(--text-muted)]">
                  Belum ada workspace di database. Klik Workspace Baru untuk memulai.
                </div>
              ) : (
                <div className="space-y-2">
                  {workspaces.map((ws) => {
                    const isActive = ws.id === activeWorkspaceId;
                    const isEditing = editingId === ws.id;
                    return (
                      <div
                        key={ws.id}
                        className="rounded border p-3 transition-colors"
                        style={{
                          backgroundColor: isActive ? 'var(--bg-active)' : 'var(--bg-panel)',
                          borderColor: isActive ? 'var(--brand-primary)' : 'var(--border-subtle)',
                        }}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <div>
                              <label
                                htmlFor={`rename-${ws.id}`}
                                className="block text-[10.5px] font-semibold text-[var(--text-secondary)] mb-0.5"
                              >
                                Nama Workspace
                              </label>
                              <input
                                id={`rename-${ws.id}`}
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12.5px] font-semibold text-[var(--text-primary)]"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`redesc-${ws.id}`}
                                className="block text-[10.5px] font-semibold text-[var(--text-secondary)] mb-0.5"
                              >
                                Deskripsi
                              </label>
                              <input
                                id={`redesc-${ws.id}`}
                                type="text"
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                                className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 text-[12px] text-[var(--text-primary)]"
                              />
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)]"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveRename(ws.id)}
                                className="h-8 rounded px-3 text-[11.5px] font-semibold"
                                style={{
                                  backgroundColor: 'var(--brand-primary)',
                                  color: 'var(--brand-primary-ink)',
                                }}
                              >
                                Simpan
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[13px] font-bold text-[var(--text-primary)]">
                                  {ws.name}
                                </span>
                                {isActive && (
                                  <span
                                    className="font-mono-tech rounded px-1.5 py-0.5 text-[10px] font-bold"
                                    style={{
                                      backgroundColor: 'var(--brand-primary)',
                                      color: 'var(--brand-primary-ink)',
                                    }}
                                  >
                                    AKTIF
                                  </span>
                                )}
                                <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                                  Rev {ws.revision}
                                </span>
                                {(ws.onlinePeers ?? 0) > 0 && (
                                  <span
                                    className="font-mono-tech rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                                    style={{
                                      borderColor: 'var(--brand-primary)',
                                      color: 'var(--brand-primary)',
                                      backgroundColor: 'var(--bg-panel)',
                                    }}
                                  >
                                    {ws.onlinePeers} online
                                  </span>
                                )}
                              </div>
                              {ws.description && (
                                <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                                  {ws.description}
                                </p>
                              )}
                              <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-tech text-[11px] text-[var(--text-muted)]">
                                <span>{ws.deviceCount} perangkat</span>
                                <span>{ws.edgeCount} kabel</span>
                                <span>{ws.vlanCount} VLAN</span>
                                <span>Diperbarui {formatDateTime(ws.updatedAt)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isActive && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      await onSwitchWorkspace(ws.id);
                                      onClose();
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="h-8 rounded px-3 text-[11.5px] font-semibold"
                                  style={{
                                    backgroundColor: 'var(--brand-primary)',
                                    color: 'var(--brand-primary-ink)',
                                  }}
                                >
                                  Buka
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingId(ws.id);
                                  setEditName(ws.name);
                                  setEditDesc(ws.description);
                                }}
                                className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                              >
                                Ubah Nama
                              </button>
                              <button
                                type="button"
                                disabled={busy || workspaces.length <= 1}
                                title={
                                  workspaces.length <= 1
                                    ? 'Minimal 1 workspace harus tersisa'
                                    : `Hapus workspace ${ws.name}`
                                }
                                aria-label={`Hapus workspace ${ws.name}`}
                                onClick={async () => {
                                  setBusy(true);
                                  setErrorMsg('');
                                  try {
                                    await onDeleteWorkspace(ws.id);
                                  } catch (err) {
                                    setErrorMsg(
                                      err instanceof Error ? err.message : 'Gagal menghapus workspace.',
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--trunk-surface)] hover:text-[var(--trunk-accent)] disabled:opacity-40"
                              >
                                <ToolbarIcon name="trash" className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'snapshots' && (
            <div className="space-y-3.5">
              <form
                onSubmit={(e) => void handleSnapshotSubmit(e)}
                className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3 space-y-2"
              >
                <label
                  htmlFor="snap-label-input"
                  className="block text-[11.5px] font-semibold text-[var(--text-secondary)]"
                >
                  Simpan Checkpoint Baru untuk &quot;{activeWs?.name ?? 'Workspace Aktif'}&quot;
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="snap-label-input"
                    type="text"
                    value={snapLabel}
                    onChange={(e) => setSnapLabel(e.target.value)}
                    placeholder="Contoh: Sebelum tambah 8 kamera CCTV area GT1"
                    className="flex-1 h-9 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2.5 text-[12px] text-[var(--text-primary)]"
                  />
                  <button
                    type="submit"
                    disabled={!dbConnected || !activeWorkspaceId || busy}
                    className="h-9 rounded px-4 text-[12px] font-semibold shrink-0 disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-primary-ink)',
                    }}
                  >
                    Simpan Checkpoint
                  </button>
                </div>
              </form>

              {loadingSnapshots ? (
                <p className="py-4 text-center text-[12px] text-[var(--text-muted)]">
                  Memuat riwayat checkpoint dari PostgreSQL...
                </p>
              ) : snapshots.length === 0 ? (
                <div className="rounded border border-dashed border-[var(--border-strong)] p-5 text-center">
                  <p className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                    Belum ada checkpoint tersimpan
                  </p>
                  <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">
                    Buat checkpoint sebelum melakukan perubahan besar agar Anda bisa kembali ke versi sebelumnya kapan saja.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-bold text-[var(--text-primary)]">
                            {snap.label}
                          </span>
                          <span className="font-mono-tech rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-px text-[10px] font-semibold text-[var(--text-secondary)]">
                            Rev {snap.revision}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-tech text-[11px] text-[var(--text-muted)]">
                          {snap.deviceCount} perangkat · {snap.edgeCount} kabel ·{' '}
                          {formatDateTime(snap.createdAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            setErrorMsg('');
                            try {
                              await onRestoreSnapshot(snap.id);
                              onClose();
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error ? err.message : 'Gagal memulihkan checkpoint.',
                              );
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="h-8 rounded border border-[var(--brand-primary)] bg-[var(--bg-subtle)] px-2.5 text-[11.5px] font-semibold text-[var(--brand-primary)] hover:bg-[var(--bg-active)]"
                        >
                          Pulihkan
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Hapus checkpoint ${snap.label}`}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onDeleteSnapshot(snap.id);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--trunk-surface)] hover:text-[var(--trunk-accent)]"
                        >
                          <ToolbarIcon name="trash" className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
