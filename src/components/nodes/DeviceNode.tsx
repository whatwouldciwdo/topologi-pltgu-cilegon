import React, { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { DeviceNodeData } from '../../types/topology';
import { useTopologyView } from '../../context/TopologyViewContext';
import {
  CctvGlyph,
  CloudGlyph,
  FirewallGlyph,
  OfficeGlyph,
  ServerRackGlyph,
  SwitchGlyph,
  VendorBrandMark,
  WifiGlyph,
} from '../icons/NetworkIcons';

type DeviceProps = NodeProps & { data: DeviceNodeData };

const DualHandles: React.FC<{ multiPort?: boolean }> = ({ multiPort = false }) => (
  <>
    {/* Primary center handles on all 4 sides */}
    <Handle id="top-tgt" type="target" position={Position.Top} />
    <Handle id="top-src" type="source" position={Position.Top} />
    <Handle id="bottom-tgt" type="target" position={Position.Bottom} />
    <Handle id="bottom-src" type="source" position={Position.Bottom} />
    <Handle id="left-tgt" type="target" position={Position.Left} />
    <Handle id="left-src" type="source" position={Position.Left} />
    <Handle id="right-tgt" type="target" position={Position.Right} />
    <Handle id="right-src" type="source" position={Position.Right} />

    {multiPort && (
      <>
        {/* Top distributed slots (8%, 29%, 71%, 92%) leaving clear center lane for 50% uplink */}
        {[
          { idx: 1, pct: '8%' },
          { idx: 2, pct: '29%' },
          { idx: 3, pct: '71%' },
          { idx: 4, pct: '92%' },
        ].map(({ idx, pct }) => (
          <React.Fragment key={`t-${idx}`}>
            <Handle id={`top-${idx}-tgt`} type="target" position={Position.Top} style={{ left: pct }} />
            <Handle id={`top-${idx}-src`} type="source" position={Position.Top} style={{ left: pct }} />
          </React.Fragment>
        ))}

        {/* Bottom distributed slots (10%, 30%, 50%, 70%, 90%) */}
        {[
          { idx: 1, pct: '10%' },
          { idx: 2, pct: '30%' },
          { idx: 3, pct: '50%' },
          { idx: 4, pct: '70%' },
          { idx: 5, pct: '90%' },
        ].map(({ idx, pct }) => (
          <React.Fragment key={`b-${idx}`}>
            <Handle id={`bottom-${idx}-tgt`} type="target" position={Position.Bottom} style={{ left: pct }} />
            <Handle id={`bottom-${idx}-src`} type="source" position={Position.Bottom} style={{ left: pct }} />
          </React.Fragment>
        ))}

        {/* Left & Right upper/lower slots (32%, 72%) */}
        {[
          { idx: 1, pct: '32%' },
          { idx: 2, pct: '72%' },
        ].map(({ idx, pct }) => (
          <React.Fragment key={`lr-${idx}`}>
            <Handle id={`left-${idx}-tgt`} type="target" position={Position.Left} style={{ top: pct }} />
            <Handle id={`left-${idx}-src`} type="source" position={Position.Left} style={{ top: pct }} />
            <Handle id={`right-${idx}-tgt`} type="target" position={Position.Right} style={{ top: pct }} />
            <Handle id={`right-${idx}-src`} type="source" position={Position.Right} style={{ top: pct }} />
          </React.Fragment>
        ))}
      </>
    )}
  </>
);

const DeviceNodeComponent: React.FC<DeviceProps> = ({ id, data, selected }) => {
  const { highlightedNodeIds, nodeIssueMap, remoteNodePeers, theme } = useTopologyView();
  const isDimmed = highlightedNodeIds !== null && !highlightedNodeIds.has(id);
  const issue = nodeIssueMap.get(id);
  const editingPeers = remoteNodePeers.get(id);
  const primaryPeer = editingPeers && editingPeers.length > 0 ? editingPeers[0] : null;

  const selectionRing = selected
    ? 'ring-2 ring-[var(--brand-primary)] ring-offset-2 ring-offset-[var(--bg-canvas)]'
    : '';
  const dimClass = isDimmed ? 'topo-dimmed' : 'topo-highlighted';

  const peerBadge = primaryPeer ? (
    <span
      className="absolute -top-2.5 -left-2 z-20 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-xs whitespace-nowrap"
      style={{ backgroundColor: primaryPeer.color }}
      title={`Sedang dipilih oleh ${editingPeers!.map((p) => p.name).join(', ')}`}
    >
      {editingPeers!.length > 1
        ? `${primaryPeer.name} +${editingPeers!.length - 1}`
        : primaryPeer.name}
    </span>
  ) : null;

  const peerOutlineStyle: React.CSSProperties =
    !selected && primaryPeer
      ? { outline: `2px dashed ${primaryPeer.color}`, outlineOffset: '2px' }
      : {};

  const issueBadge = issue ? (
    <span
      className="absolute -top-2.5 -right-2 z-20 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-tight border"
      style={{
        backgroundColor: issue.severity === 'error' ? 'var(--trunk-accent)' : 'var(--warn-surface)',
        color: issue.severity === 'error' ? 'var(--trunk-ink)' : 'var(--warn-accent)',
        borderColor: issue.severity === 'error' ? 'var(--trunk-accent)' : 'var(--warn-accent)',
      }}
      title={`${issue.count} temuan audit pada perangkat ini`}
    >
      {issue.severity === 'error' ? 'KONFLIK' : 'AUDIT'}
      {issue.count > 1 ? ` ${issue.count}` : ''}
    </span>
  ) : null;

  // 1. Wireless Access Point compact schematic chip
  if (data.category === 'ap') {
    const apTag =
      data.vendor === 'ap-reyee'
        ? { label: 'AP REYYE', color: 'var(--ap-reyee)' }
        : data.vendor === 'engenius'
          ? { label: 'ENGENIUS', color: 'var(--ap-engenius)' }
          : { label: 'AP AC', color: 'var(--ap-ac)' };

    return (
      <div
        className={`relative w-[114px] rounded border bg-[var(--bg-elevated)] px-2 py-1.5 text-center transition-colors ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : apTag.color,
          boxShadow: 'var(--shadow-card)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles />
        {peerBadge}
        {issueBadge}
        <div className="flex items-center justify-center gap-1 mb-1">
          <span style={{ color: apTag.color }}>
            <WifiGlyph className="w-4 h-4" />
          </span>
          <span
            className="rounded px-1 py-px text-[9px] font-semibold leading-tight"
            style={{
              backgroundColor: apTag.color,
              color: theme === 'dark' ? '#082F49' : '#FFFFFF',
            }}
          >
            {apTag.label}
          </span>
        </div>
        <div className="text-[10px] font-semibold leading-tight text-[var(--text-primary)] break-words">
          {data.label}
        </div>
      </div>
    );
  }

  // 1b. CCTV Camera compact schematic node
  if (data.category === 'cctv') {
    const primaryVlan = data.vlans[0];
    return (
      <div
        className={`relative w-[138px] rounded border-2 bg-[var(--bg-elevated)] px-2.5 py-2 text-center transition-colors ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : 'var(--warn-accent)',
          boxShadow: 'var(--shadow-card)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles />
        {peerBadge}
        {issueBadge}
        <div className="flex items-center justify-center gap-1.5 mb-1">
          <span style={{ color: 'var(--warn-accent)' }}>
            <CctvGlyph className="w-5 h-4" />
          </span>
          <span
            className="font-mono-tech rounded px-1.5 py-px text-[9px] font-bold leading-tight"
            style={{
              backgroundColor: 'var(--warn-surface)',
              color: 'var(--warn-accent)',
              border: '1px solid var(--warn-accent)',
            }}
          >
            CCTV{primaryVlan ? ` V${primaryVlan}` : ''}
          </span>
        </div>
        <div className="text-[10.5px] font-bold leading-tight text-[var(--text-primary)] break-words">
          {data.label}
        </div>
        {data.ip && (
          <div className="mt-1 font-mono-tech text-[9.5px] font-semibold text-[var(--brand-primary)]">
            {data.ip}
          </div>
        )}
      </div>
    );
  }

  // 1c. NVR / VMS Server rack node
  if (data.category === 'nvr') {
    return (
      <div
        className={`relative w-[216px] rounded-md border-2 bg-[var(--bg-elevated)] ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : 'var(--brand-border)',
          boxShadow: 'var(--shadow-card)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles />
        {peerBadge}
        {issueBadge}
        <div
          className="flex items-center justify-between rounded-t-[4px] px-2.5 py-1 border-b"
          style={{
            backgroundColor: 'var(--warn-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <span
            className="font-mono-tech text-[10px] font-bold"
            style={{ color: 'var(--warn-accent)' }}
          >
            NVR / VMS SERVER
          </span>
          {data.vlans.length > 0 && (
            <span className="font-mono-tech text-[9.5px] font-semibold text-[var(--text-secondary)]">
              V{data.vlans.join(',')}
            </span>
          )}
        </div>
        <div className="px-2.5 py-2 flex items-start gap-2.5">
          <div className="shrink-0 text-[var(--brand-primary)]">
            <ServerRackGlyph className="w-8 h-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-medium text-[var(--text-muted)] truncate">
              {data.model}
            </div>
            <div className="text-[11px] font-bold text-[var(--text-primary)] leading-tight break-words">
              {data.label}
            </div>
            {data.ip && (
              <div className="mt-1 inline-block rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-px font-mono-tech text-[10.5px] font-semibold text-[var(--brand-primary)]">
                {data.ip}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. ISP Cloud uplink envelope
  if (data.category === 'isp') {
    return (
      <div
        className={`relative w-[184px] rounded-xl border-2 border-dashed bg-[var(--bg-elevated)] px-3 py-2 text-center ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles />
        {peerBadge}
        {issueBadge}
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
            <CloudGlyph className="w-4 h-4" />
            ISP
          </span>
          {data.bandwidth && (
            <span
              className="font-mono-tech rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--trunk-surface)',
                color: 'var(--trunk-accent)',
                border: '1px solid var(--trunk-accent)',
              }}
            >
              {data.bandwidth}
            </span>
          )}
        </div>
        <div className="flex h-10 items-center justify-center my-1 rounded bg-white px-2 py-1">
          <VendorBrandMark vendor={data.vendor} className="max-h-8 max-w-[120px]" />
        </div>
        <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate">
          {data.label}
        </div>
      </div>
    );
  }

  // 3. Perimeter Firewall (FortiGate 100F)
  if (data.category === 'firewall') {
    return (
      <div
        className={`relative w-[248px] rounded-md border-2 bg-[var(--bg-elevated)] ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : 'var(--firewall-accent)',
          boxShadow: 'var(--shadow-float)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles multiPort />
        {peerBadge}
        {issueBadge}
        <div
          className="flex items-center justify-between rounded-t-[4px] px-2.5 py-1 text-[10px] font-semibold"
          style={{
            backgroundColor: 'var(--firewall-accent)',
            color: theme === 'dark' ? '#1C0D06' : '#FFFFFF',
          }}
        >
          <span>FIREWALL PERIMETER</span>
          {data.ospfArea && <span className="font-mono-tech text-[9.5px]">{data.ospfArea}</span>}
        </div>
        <div className="px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="rounded bg-white px-1.5 py-1 border border-slate-200">
              <VendorBrandMark vendor={data.vendor} className="h-3.5 w-auto" />
            </div>
            <span style={{ color: 'var(--firewall-accent)' }}>
              <FirewallGlyph className="w-9 h-8" />
            </span>
          </div>
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">{data.model}</div>
          <div className="text-[12px] font-bold text-[var(--text-primary)] leading-snug break-all">
            {data.label}
          </div>
          {data.ip && (
            <div className="mt-1.5 inline-block rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono-tech text-[11px] font-semibold text-[var(--brand-primary)]">
              {data.ip}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. Head Office corporate endpoint
  if (data.category === 'office') {
    return (
      <div
        className={`relative w-[210px] rounded-md border-2 bg-[var(--bg-elevated)] px-3 py-3 text-center ${selectionRing} ${dimClass}`}
        style={{
          borderColor: selected ? 'var(--brand-primary)' : 'var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
          ...peerOutlineStyle,
        }}
      >
        <DualHandles />
        {peerBadge}
        {issueBadge}
        <div className="flex justify-center mb-1.5 text-[var(--brand-primary)]">
          <OfficeGlyph className="w-11 h-10" />
        </div>
        <div className="text-[12px] font-bold text-[var(--text-primary)]">{data.label}</div>
        <div className="text-[10.5px] text-[var(--text-muted)]">{data.model}</div>
      </div>
    );
  }

  // 5. Core Switch, Distribution Switch, Access Switch, Router Bridge, Modem
  const isBackbone = data.category === 'core-switch' || data.category === 'dist-switch';
  const tierLabel =
    data.category === 'core-switch'
      ? 'CORE L3'
      : data.category === 'dist-switch'
        ? 'DISTRIBUTION'
        : data.category === 'router-bridge'
          ? 'BRIDGE'
          : data.category === 'modem'
            ? 'MODEM'
            : 'ACCESS L2';

  const cardWidth = isBackbone ? 'w-[252px]' : 'w-[216px]';

  return (
    <div
      className={`relative ${cardWidth} rounded-md border bg-[var(--bg-elevated)] ${selectionRing} ${dimClass}`}
      style={{
        borderColor: selected
          ? 'var(--brand-primary)'
          : isBackbone
            ? 'var(--brand-border)'
            : 'var(--border-strong)',
        borderWidth: isBackbone ? '2px' : '1.5px',
        boxShadow: isBackbone ? 'var(--shadow-float)' : 'var(--shadow-card)',
        ...peerOutlineStyle,
      }}
    >
      <DualHandles multiPort />
      {peerBadge}
      {issueBadge}

      {/* Top technical header bar */}
      <div
        className="flex items-center justify-between gap-2 rounded-t-[4px] px-2.5 py-1 border-b"
        style={{
          backgroundColor: isBackbone ? 'var(--brand-surface)' : 'var(--bg-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center min-h-[18px] rounded bg-white px-1.5 py-0.5 border border-slate-200">
          <VendorBrandMark
            vendor={data.vendor}
            className={data.vendor === 'cisco' ? 'h-4 w-auto text-slate-900' : 'h-3.5 max-w-[74px]'}
          />
        </div>
        <span
          className="font-mono-tech text-[9.5px] font-semibold tracking-tight px-1.5 py-0.5 rounded"
          style={{
            backgroundColor: isBackbone ? 'var(--brand-primary)' : 'var(--bg-panel)',
            color: isBackbone ? 'var(--brand-primary-ink)' : 'var(--text-secondary)',
            border: isBackbone ? 'none' : '1px solid var(--border-subtle)',
          }}
        >
          {tierLabel}
        </span>
      </div>

      {/* Hardware glyph + identity */}
      <div className="px-2.5 py-2 flex items-start gap-2.5">
        <div className="shrink-0 pt-0.5 text-[var(--brand-primary)]">
          <SwitchGlyph className={isBackbone ? 'w-12 h-7' : 'w-10 h-6'} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-medium text-[var(--text-muted)] truncate">
            {data.model}
          </div>
          <div className="text-[11px] font-bold text-[var(--text-primary)] leading-tight break-words">
            {data.label}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {data.ip ? (
              <span className="font-mono-tech rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-px text-[10.5px] font-semibold text-[var(--brand-primary)]">
                {data.ip}
              </span>
            ) : (
              <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">No Mgmt IP</span>
            )}
            {data.vlans.length > 0 && (
              <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                {data.vlans.length} VLAN
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DeviceNode = memo(DeviceNodeComponent);
