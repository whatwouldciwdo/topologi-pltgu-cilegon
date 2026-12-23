import React from 'react';
import type { LeftSidebarTab } from '../panels/LeftSidebar';
import { ToolbarIcon } from '../icons/NetworkIcons';

interface MobileBottomBarProps {
  leftOpen: boolean;
  rightOpen: boolean;
  leftTab: LeftSidebarTab;
  auditCount: number;
  onSelectLeftTab: (tab: LeftSidebarTab) => void;
  onToggleInspector: () => void;
  onFitView: () => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  leftOpen,
  rightOpen,
  leftTab,
  auditCount,
  onSelectLeftTab,
  onToggleInspector,
  onFitView,
}) => {
  return (
    <nav
      aria-label="Navigasi Cepat Mobile"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1 py-1"
      style={{ paddingBottom: 'max(4px, env(safe-area-inset-bottom))' }}
    >
      <button
        type="button"
        onClick={() => onSelectLeftTab('vlans')}
        aria-pressed={leftOpen && leftTab === 'vlans'}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded px-2 text-[11px] font-semibold"
        style={{
          color: leftOpen && leftTab === 'vlans' ? 'var(--brand-primary)' : 'var(--text-secondary)',
          backgroundColor: leftOpen && leftTab === 'vlans' ? 'var(--bg-active)' : 'transparent',
        }}
      >
        <ToolbarIcon name="layers" className="w-4 h-4 mb-0.5" />
        <span>VLAN</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectLeftTab('inventory')}
        aria-pressed={leftOpen && leftTab === 'inventory'}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded px-2 text-[11px] font-semibold"
        style={{
          color:
            leftOpen && leftTab === 'inventory' ? 'var(--brand-primary)' : 'var(--text-secondary)',
          backgroundColor:
            leftOpen && leftTab === 'inventory' ? 'var(--bg-active)' : 'transparent',
        }}
      >
        <ToolbarIcon name="search" className="w-4 h-4 mb-0.5" />
        <span>Cari</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectLeftTab('audit')}
        aria-pressed={leftOpen && leftTab === 'audit'}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded px-2 text-[11px] font-semibold"
        style={{
          color:
            leftOpen && leftTab === 'audit'
              ? 'var(--brand-primary)'
              : auditCount > 0
                ? 'var(--trunk-accent)'
                : 'var(--text-secondary)',
          backgroundColor: leftOpen && leftTab === 'audit' ? 'var(--bg-active)' : 'transparent',
        }}
      >
        <ToolbarIcon name="alert" className="w-4 h-4 mb-0.5" />
        <span>Audit ({auditCount})</span>
      </button>

      <button
        type="button"
        onClick={onToggleInspector}
        aria-pressed={rightOpen}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded px-2 text-[11px] font-semibold"
        style={{
          color: rightOpen ? 'var(--brand-primary)' : 'var(--text-secondary)',
          backgroundColor: rightOpen ? 'var(--bg-active)' : 'transparent',
        }}
      >
        <ToolbarIcon name="panel-right" className="w-4 h-4 mb-0.5" />
        <span>Edit</span>
      </button>

      <button
        type="button"
        onClick={onFitView}
        className="flex min-h-[44px] min-w-[56px] flex-col items-center justify-center rounded px-2 text-[11px] font-semibold text-[var(--text-secondary)]"
      >
        <ToolbarIcon name="fit" className="w-4 h-4 mb-0.5" />
        <span>Fit</span>
      </button>
    </nav>
  );
};
