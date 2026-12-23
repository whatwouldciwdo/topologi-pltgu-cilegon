import React from 'react';
import { useViewport } from '@xyflow/react';
import type { RemotePeer } from '../../realtime/yjsClient';

interface RemoteCursorsLayerProps {
  peers: RemotePeer[];
}

export const RemoteCursorsLayer: React.FC<RemoteCursorsLayerProps> = ({ peers }) => {
  const { x: tx, y: ty, zoom } = useViewport();
  const withCursor = peers.filter((p) => p.cursor !== null);

  if (withCursor.length === 0) return null;

  return (
    <div
      className="no-print pointer-events-none absolute inset-0 z-30 overflow-hidden"
      aria-hidden="true"
    >
      {withCursor.map((peer) => {
        if (!peer.cursor) return null;
        const screenX = peer.cursor.x * zoom + tx;
        const screenY = peer.cursor.y * zoom + ty;
        return (
          <div
            key={peer.clientId}
            className="absolute top-0 left-0 transition-transform duration-75 ease-out"
            style={{
              transform: `translate(${screenX}px, ${screenY}px)`,
            }}
          >
            <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
              <path
                d="M1.5 1.5L15.5 9.2L8.8 11.1L6.2 17.8L1.5 1.5Z"
                fill={peer.color}
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="ml-3 -mt-1 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-white whitespace-nowrap shadow-xs"
              style={{ backgroundColor: peer.color }}
            >
              {peer.name}
            </span>
          </div>
        );
      })}
    </div>
  );
};
