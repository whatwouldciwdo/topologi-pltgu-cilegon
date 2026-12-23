import React, { useEffect } from 'react';
import { ToolbarIcon } from '../icons/NetworkIcons';

interface ConfirmResetModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmResetModal: React.FC<ConfirmResetModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
          <h2 id="reset-dialog-title" className="text-[14px] font-bold text-[var(--text-primary)]">
            Reset Topologi ke LLD Asli V1.1
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog reset"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-primary)]"
          >
            <ToolbarIcon name="close" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
            Seluruh perubahan posisi perangkat, penambahan kabel, edit IP, dan perubahan tabel VLAN lokal akan dikembalikan ke dokumen awal V1.1 (13 September 2025). Anda dapat meng-export JSON terlebih dahulu jika ingin menyimpan revisi saat ini.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-4 text-[12.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="h-10 rounded px-4 text-[12.5px] font-semibold"
              style={{
                backgroundColor: 'var(--trunk-accent)',
                color: 'var(--trunk-ink)',
              }}
            >
              Ya, Reset ke V1.1
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
