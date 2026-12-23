import React, { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import type { NetworkEdgeData } from '../../types/topology';
import { useTopologyView } from '../../context/TopologyViewContext';

type NetworkEdgeProps = EdgeProps & { data?: NetworkEdgeData };

const NetworkEdgeComponent: React.FC<NetworkEdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}) => {
  const { highlightedEdgeIds, edgeIssueIds, showPortLabels, showLinkBadges, theme } =
    useTopologyView();

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 6,
  });

  const mode = data?.mode ?? 'trunk';
  const isDimmed = highlightedEdgeIds !== null && !highlightedEdgeIds.has(id);
  const hasIssue = edgeIssueIds.has(id);

  let strokeColor = 'var(--border-strong)';
  let strokeDasharray: string | undefined;
  let strokeWidth = selected ? 3 : 1.9;

  if (mode === 'trunk' || mode === 'trunk-native') {
    strokeColor = 'var(--trunk-accent)';
    strokeWidth = selected ? 3.2 : 2.1;
  } else if (mode === 'ospf') {
    strokeColor = 'var(--brand-primary)';
    strokeWidth = selected ? 3.4 : 2.4;
  } else if (mode === 'access') {
    strokeColor = 'var(--warn-accent)';
    strokeDasharray = '6 4';
    strokeWidth = selected ? 3 : 2;
  } else if (mode === 'wan') {
    strokeColor = 'var(--border-strong)';
    strokeWidth = selected ? 3 : 1.8;
  }

  if (hasIssue) {
    strokeDasharray = '4 3';
    strokeWidth = 3;
  }

  const badgeText =
    mode === 'trunk'
      ? 'TRUNK'
      : mode === 'trunk-native'
        ? `TRUNK N${data?.nativeVlan ?? 1210}`
        : mode === 'access'
          ? data?.label || `ACCESS V${data?.accessVlan ?? ''}`
          : mode === 'ospf'
            ? data?.ospfArea || 'OSPF'
            : data?.label || '';

  // Anchor port tags strictly outward from each handle border so wide labels never clip into cards
  const portPlacement = (
    x: number,
    y: number,
    pos: string,
    extraGap = 0,
  ): React.CSSProperties => {
    const gap = 8 + extraGap;
    if (pos === 'top') {
      return {
        position: 'absolute',
        transform: `translate(-50%, -100%) translate(${x}px, ${y - gap}px)`,
      };
    }
    if (pos === 'bottom') {
      return {
        position: 'absolute',
        transform: `translate(-50%, 0%) translate(${x}px, ${y + gap}px)`,
      };
    }
    if (pos === 'left') {
      return {
        position: 'absolute',
        transform: `translate(-100%, -50%) translate(${x - gap}px, ${y}px)`,
      };
    }
    if (pos === 'right') {
      return {
        position: 'absolute',
        transform: `translate(0%, -50%) translate(${x + gap}px, ${y}px)`,
      };
    }
    return {
      position: 'absolute',
      transform: `translate(-50%, -50%) translate(${x}px, ${y}px)`,
    };
  };

  // Lift center uplink target tag on busy top edge (e.g. ADM 1/1/11) above adjacent AP port tags
  const tgtExtraGap = id === 'e-ds1-adm' ? 18 : 0;

  const badgeBg =
    mode === 'trunk' || mode === 'trunk-native'
      ? 'var(--trunk-accent)'
      : mode === 'ospf'
        ? 'var(--brand-primary)'
        : mode === 'access'
          ? 'var(--warn-surface)'
          : 'var(--bg-panel)';

  const badgeTextColor =
    mode === 'trunk' || mode === 'trunk-native'
      ? 'var(--trunk-ink)'
      : mode === 'ospf'
        ? 'var(--brand-primary-ink)'
        : mode === 'access'
          ? 'var(--warn-accent)'
          : 'var(--text-secondary)';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray,
          opacity: isDimmed ? 0.15 : 1,
          transition: 'opacity 140ms ease, stroke-width 120ms ease',
        }}
      />
      <EdgeLabelRenderer>
        <div
          className={`nodrag nopan pointer-events-none ${isDimmed ? 'opacity-15' : 'opacity-100'}`}
          style={{ position: 'absolute', inset: 0, zIndex: 15 }}
        >
          {showLinkBadges && badgeText && (
            <div
              className="font-mono-tech rounded px-1.5 py-0.5 text-[9px] font-semibold leading-none whitespace-nowrap border shadow-xs"
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                backgroundColor: badgeBg,
                color: badgeTextColor,
                borderColor:
                  mode === 'access'
                    ? 'var(--warn-accent)'
                    : mode === 'wan'
                      ? 'var(--border-strong)'
                      : 'transparent',
                outline: selected
                  ? `2px solid ${theme === 'dark' ? '#38BDF8' : '#0B5384'}`
                  : 'none',
              }}
            >
              {hasIssue ? `! ${badgeText}` : badgeText}
            </div>
          )}

          {showPortLabels && data?.sourcePort && (
            <div
              className="font-mono-tech rounded px-1 py-px text-[9px] font-semibold leading-none whitespace-nowrap border"
              style={{
                ...portPlacement(sourceX, sourceY, sourcePosition),
                backgroundColor: 'var(--bg-panel)',
                color: 'var(--text-primary)',
                borderColor: hasIssue ? 'var(--trunk-accent)' : 'var(--border-subtle)',
              }}
            >
              {data.sourcePort}
            </div>
          )}

          {showPortLabels && data?.targetPort && (
            <div
              className="font-mono-tech rounded px-1 py-px text-[9px] font-semibold leading-none whitespace-nowrap border"
              style={{
                ...portPlacement(targetX, targetY, targetPosition, tgtExtraGap),
                backgroundColor: 'var(--bg-panel)',
                color: 'var(--text-primary)',
                borderColor: hasIssue ? 'var(--trunk-accent)' : 'var(--border-subtle)',
              }}
            >
              {data.targetPort}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
};

export const NetworkEdge = memo(NetworkEdgeComponent);
