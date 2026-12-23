import React from 'react';
import { BRAND_ASSETS } from '../../data/brandAssets';
import type { VendorKey } from '../../types/topology';

interface IconProps {
  className?: string;
  size?: number;
}

/** Crisp Cisco 9-bar bridge emblem + wordmark (offline SVG replacement for external URL) */
export const CiscoEmblem: React.FC<{ className?: string }> = ({ className = 'h-5 w-auto' }) => (
  <svg
    viewBox="0 0 92 48"
    className={className}
    aria-label="Cisco"
    role="img"
  >
    <g fill="#049FD9">
      <rect x="6" y="14" width="4.5" height="9" rx="2.2" />
      <rect x="16" y="9" width="4.5" height="16" rx="2.2" />
      <rect x="26" y="3" width="4.5" height="24" rx="2.2" />
      <rect x="36" y="9" width="4.5" height="16" rx="2.2" />
      <rect x="46" y="14" width="4.5" height="9" rx="2.2" />
      <rect x="56" y="9" width="4.5" height="16" rx="2.2" />
      <rect x="66" y="3" width="4.5" height="24" rx="2.2" />
      <rect x="76" y="9" width="4.5" height="16" rx="2.2" />
      <rect x="86" y="14" width="4.5" height="9" rx="2.2" />
    </g>
    <text
      x="46"
      y="44"
      textAnchor="middle"
      fontFamily="IBM Plex Sans, sans-serif"
      fontWeight="700"
      fontSize="14.5"
      letterSpacing="1.6"
      fill="currentColor"
    >
      CISCO
    </text>
  </svg>
);

/** Isometric L2/L3 Workgroup Switch technical glyph */
export const SwitchGlyph: React.FC<IconProps> = ({ className = 'w-11 h-6' }) => (
  <svg viewBox="0 0 64 34" className={className} aria-hidden="true">
    <polygon
      points="12,3 61,3 52,14 3,14"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <rect
      x="3"
      y="14"
      width="49"
      height="16"
      rx="1.5"
      fill="currentColor"
      fillOpacity="0.92"
    />
    <polygon
      points="52,14 61,3 61,19 52,30"
      fill="currentColor"
      fillOpacity="0.68"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Bidirectional switching arrows on top face */}
    <path
      d="M17 7h15m-3-2.2L32 7l-3 2.2M46 10.5H31m3-2.2-3 2.2 3 2.2"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    {/* Front Ethernet port row */}
    <g fill="#FFFFFF" fillOpacity="0.9">
      <rect x="8" y="19" width="4" height="5" rx="0.6" />
      <rect x="14" y="19" width="4" height="5" rx="0.6" />
      <rect x="20" y="19" width="4" height="5" rx="0.6" />
      <rect x="26" y="19" width="4" height="5" rx="0.6" />
      <rect x="36" y="19" width="4" height="5" rx="0.6" />
      <rect x="42" y="19" width="4" height="5" rx="0.6" />
    </g>
  </svg>
);

/** Perimeter Firewall brick + traffic shield glyph */
export const FirewallGlyph: React.FC<IconProps> = ({ className = 'w-11 h-10' }) => (
  <svg viewBox="0 0 48 44" className={className} aria-hidden="true">
    <rect
      x="3"
      y="6"
      width="42"
      height="32"
      rx="4"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="2"
    />
    {/* Brick courses */}
    <path
      d="M3 16.5h42M3 27.5h42M16 6v10.5M32 6v10.5M24 16.5v11M16 27.5V38M32 27.5V38"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    {/* Inspection packet arrows */}
    <path
      d="M10 11.5h12m-3-2.5 3 2.5-3 2.5M38 32.5H26m3-2.5-3 2.5 3 2.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

/** Wireless Access Point signal glyph */
export const WifiGlyph: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M2.5 8.8C7.8 4.4 16.2 4.4 21.5 8.8M5.8 12.4c3.5-2.9 8.9-2.9 12.4 0M9.2 16c1.6-1.3 4-1.3 5.6 0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <circle cx="12" cy="19.2" r="1.7" fill="currentColor" />
  </svg>
);

/** Head Office corporate building glyph */
export const OfficeGlyph: React.FC<IconProps> = ({ className = 'w-11 h-10' }) => (
  <svg viewBox="0 0 48 44" className={className} aria-hidden="true">
    <rect
      x="6"
      y="10"
      width="17"
      height="29"
      rx="1.5"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="23"
      y="4"
      width="19"
      height="35"
      rx="1.5"
      fill="currentColor"
      fillOpacity="0.24"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <g fill="currentColor">
      <rect x="10" y="15" width="3.5" height="3.5" />
      <rect x="15.5" y="15" width="3.5" height="3.5" />
      <rect x="10" y="22" width="3.5" height="3.5" />
      <rect x="15.5" y="22" width="3.5" height="3.5" />
      <rect x="10" y="29" width="3.5" height="3.5" />
      <rect x="15.5" y="29" width="3.5" height="3.5" />
      <rect x="27" y="9" width="4" height="4" />
      <rect x="34" y="9" width="4" height="4" />
      <rect x="27" y="16" width="4" height="4" />
      <rect x="34" y="16" width="4" height="4" />
      <rect x="27" y="23" width="4" height="4" />
      <rect x="34" y="23" width="4" height="4" />
      <rect x="30" y="31" width="5" height="8" />
    </g>
  </svg>
);

/** ISP Cloud silhouette */
export const CloudGlyph: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 20" className={className} aria-hidden="true">
    <path
      d="M7.5 17.5h13.5a4.5 4.5 0 0 0 .8-8.9A6 6 0 0 0 10.2 6.8a4.5 4.5 0 0 0-2.7 10.7Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

/** Industrial CCTV IP Camera schematic glyph */
export const CctvGlyph: React.FC<IconProps> = ({ className = 'w-6 h-5' }) => (
  <svg viewBox="0 0 32 24" className={className} aria-hidden="true">
    <path
      d="M4 8.5L21 5l2.5 7.5-15 3.5L4 8.5Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M23 7.5l4.5-1.2 1.2 4.2-4.5 1.2"
      fill="currentColor"
      fillOpacity="0.32"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M11 15.5V20H5.5M5.5 17.5v5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="square"
    />
  </svg>
);

/** NVR / VMS Rack Server schematic glyph */
export const ServerRackGlyph: React.FC<IconProps> = ({ className = 'w-9 h-8' }) => (
  <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
    <rect
      x="3"
      y="3"
      width="30"
      height="11"
      rx="1.5"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.7"
    />
    <rect
      x="3"
      y="18"
      width="30"
      height="11"
      rx="1.5"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.7"
    />
    <circle cx="8" cy="8.5" r="1.4" fill="currentColor" />
    <circle cx="8" cy="23.5" r="1.4" fill="currentColor" />
    <path
      d="M14 8.5h14M14 23.5h14"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="square"
    />
  </svg>
);

/** Renders the real extracted vendor PNG logo or crisp offline Cisco SVG */
export const VendorBrandMark: React.FC<{ vendor: VendorKey; className?: string }> = ({
  vendor,
  className = '',
}) => {
  if (vendor === 'cisco') {
    return <CiscoEmblem className={className || 'h-5 w-auto'} />;
  }
  const asset = BRAND_ASSETS[vendor];
  if (!asset?.src) return null;
  return (
    <img
      src={asset.src}
      alt={`Logo ${asset.label}`}
      width={asset.width}
      height={asset.height}
      className={`object-contain select-none ${className}`}
      draggable={false}
    />
  );
};

/* Minimal precision CAD toolbar glyphs (1.75px square-cap technical strokes) */
export const ToolbarIcon: React.FC<{
  name:
    | 'search'
    | 'undo'
    | 'redo'
    | 'plus'
    | 'download'
    | 'upload'
    | 'sun'
    | 'moon'
    | 'grid'
    | 'fit'
    | 'trash'
    | 'alert'
    | 'check'
    | 'close'
    | 'layers'
    | 'panel-left'
    | 'panel-right'
    | 'print'
    | 'reset'
    | 'folder'
    | 'database';
  className?: string;
}> = ({ name, className = 'w-4 h-4' }) => {
  const common = {
    viewBox: '0 0 20 20',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'square' as const,
    strokeLinejoin: 'miter' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'search':
      return (
        <svg {...common}>
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="M13 13l4.2 4.2" />
        </svg>
      );
    case 'undo':
      return (
        <svg {...common}>
          <path d="M7 5L3 9l4 4" />
          <path d="M4 9h9a4 4 0 0 1 0 8H9" />
        </svg>
      );
    case 'redo':
      return (
        <svg {...common}>
          <path d="M13 5l4 4-4 4" />
          <path d="M16 9H7a4 4 0 0 0 0 8h4" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M10 4v12M4 10h12" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M10 3v10m-3.5-3.5L10 13l3.5-3.5M4 16.5h12" />
        </svg>
      );
    case 'upload':
      return (
        <svg {...common}>
          <path d="M10 13V3m-3.5 3.5L10 3l3.5 3.5M4 16.5h12" />
        </svg>
      );
    case 'sun':
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4" />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M15.8 12.2A6.5 6.5 0 0 1 7.8 4.2a6.5 6.5 0 1 0 8 8Z" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="5.5" height="5.5" />
          <rect x="11.5" y="3" width="5.5" height="5.5" />
          <rect x="3" y="11.5" width="5.5" height="5.5" />
          <rect x="11.5" y="11.5" width="5.5" height="5.5" />
        </svg>
      );
    case 'fit':
      return (
        <svg {...common}>
          <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M4 5.5h12M7.5 5.5V3.5h5v2M6 5.5l.7 11h6.6l.7-11" />
        </svg>
      );
    case 'alert':
      return (
        <svg {...common}>
          <path d="M10 3L2.5 16.5h15L10 3Z" />
          <path d="M10 8v4M10 14.2v.4" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M4 10.5l4 4L16 6" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...common}>
          <path d="M10 3l7 4-7 4-7-4 7-4ZM3 11l7 4 7-4M3 14.5l7 4 7-4" />
        </svg>
      );
    case 'panel-left':
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="15" height="13" />
          <path d="M7.5 3.5v13" />
        </svg>
      );
    case 'panel-right':
      return (
        <svg {...common}>
          <rect x="2.5" y="3.5" width="15" height="13" />
          <path d="M12.5 3.5v13" />
        </svg>
      );
    case 'print':
      return (
        <svg {...common}>
          <path d="M6 7V3h8v4M5 14H3V7.5h14V14h-2" />
          <rect x="6" y="11" width="8" height="6" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...common}>
          <path d="M4 10a6 6 0 1 0 1.8-4.3L3.5 8" />
          <path d="M3.5 4v4h4" />
        </svg>
      );
    case 'folder':
      return (
        <svg {...common}>
          <path d="M2.5 5.5h5l1.8 2H17.5v8.5h-15V5.5Z" />
        </svg>
      );
    case 'database':
      return (
        <svg {...common}>
          <ellipse cx="10" cy="5" rx="6.5" ry="2.2" />
          <path d="M3.5 5v10c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2V5" />
          <path d="M3.5 10c0 1.2 2.9 2.2 6.5 2.2s6.5-1 6.5-2.2" />
        </svg>
      );
  }
};
