import React, { useState } from 'react';
import { ToolbarIcon, WifiGlyph } from '../icons/NetworkIcons';

interface LegendOverlayProps {
  theme: 'light' | 'dark';
}

export const LegendOverlay: React.FC<LegendOverlayProps> = ({ theme }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="no-print hidden md:block rounded-md border border-[var(--border-strong)] bg-[var(--bg-panel)] text-[11px]"
      style={{ boxShadow: 'var(--shadow-float)' }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-2.5 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded-md"
      >
        <span className="inline-flex items-center gap-1.5">
          <ToolbarIcon name="layers" className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          <span>Legenda Simbol</span>
        </span>
        <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
          {expanded ? 'Tutup' : 'Lihat'}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[var(--border-subtle)] px-3 py-2.5 space-y-2 w-[236px]">
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'AP AC', color: 'var(--ap-ac)' },
              { label: 'AP REYYE', color: 'var(--ap-reyee)' },
              { label: 'ENGENIUS', color: 'var(--ap-engenius)' },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center gap-0.5 rounded border px-1 py-1"
                style={{ borderColor: item.color }}
              >
                <span style={{ color: item.color }}>
                  <WifiGlyph className="w-3.5 h-3.5" />
                </span>
                <span
                  className="rounded px-1 text-[8.5px] font-bold"
                  style={{
                    backgroundColor: item.color,
                    color: theme === 'dark' ? '#082F49' : '#FFFFFF',
                  }}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <span className="h-[3px] w-7 rounded bg-[var(--trunk-accent)] shrink-0" />
              <span className="text-[var(--text-secondary)] font-medium">Trunk Allowed VLAN</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-[3px] w-7 rounded bg-[var(--brand-primary)] shrink-0" />
              <span className="text-[var(--text-secondary)] font-medium">OSPF Area / Backbone</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="h-0 w-7 shrink-0 border-t-2 border-dashed"
                style={{ borderColor: 'var(--warn-accent)' }}
              />
              <span className="text-[var(--text-secondary)] font-medium">Access VLAN Link</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-[2px] w-7 bg-[var(--border-strong)] shrink-0" />
              <span className="text-[var(--text-secondary)] font-medium">WAN / ISP Uplink</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
