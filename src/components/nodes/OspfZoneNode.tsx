import React, { memo } from 'react';
import type { NodeProps } from '@xyflow/react';
import type { OspfZoneData } from '../../types/topology';
import { useTopologyView } from '../../context/TopologyViewContext';

type ZoneProps = NodeProps & { data: OspfZoneData };

const OspfZoneNodeComponent: React.FC<ZoneProps> = ({ data, selected }) => {
  const { activeOspfArea } = useTopologyView();
  const isBackbone = data.tone === 'backbone';
  const isHighlighted =
    activeOspfArea !== null &&
    (data.areaLabel.toLowerCase().includes(activeOspfArea.toLowerCase()) ||
      data.title.toLowerCase().includes(activeOspfArea.toLowerCase()));
  const isDimmed = activeOspfArea !== null && !isHighlighted;

  const borderColor = isBackbone ? 'var(--ospf-backbone-border)' : 'var(--ospf-area-border)';
  const bgColor = isBackbone ? 'var(--ospf-backbone-bg)' : 'var(--ospf-area-bg)';

  return (
    <div
      className={`relative rounded-xl pointer-events-none select-none transition-opacity ${
        isDimmed ? 'opacity-25' : 'opacity-100'
      }`}
      style={{
        width: data.width,
        height: data.height,
        backgroundColor: bgColor,
        border: `${selected || isHighlighted ? 2.5 : 1.5}px ${isBackbone ? 'solid' : 'dashed'} ${borderColor}`,
      }}
    >
      {isBackbone ? (
        <div className="flex items-center justify-between px-4 py-2">
          <span
            className="font-mono-tech text-[12px] font-bold tracking-wide px-2.5 py-0.5 rounded border pointer-events-auto"
            style={{
              backgroundColor: 'var(--bg-panel)',
              color: borderColor,
              borderColor,
            }}
          >
            {data.title}: {data.areaLabel}
          </span>
        </div>
      ) : (
        <div
          className="absolute inset-x-3 flex items-center justify-between"
          style={{ top: '44%', transform: 'translateY(-50%)' }}
        >
          <span
            className="font-mono-tech text-[11px] font-bold tracking-wide px-2 py-0.5 rounded border pointer-events-auto"
            style={{
              backgroundColor: 'var(--bg-panel)',
              color: borderColor,
              borderColor,
            }}
          >
            {data.areaLabel}
          </span>
          {data.processLabel && (
            <span
              className="font-mono-tech text-[11px] font-semibold px-2 py-0.5 rounded pointer-events-auto"
              style={{
                backgroundColor: 'var(--bg-panel)',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {data.processLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const OspfZoneNode = memo(OspfZoneNodeComponent);
