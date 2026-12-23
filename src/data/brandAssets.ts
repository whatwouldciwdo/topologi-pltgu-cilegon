import type { VendorKey } from '../types/topology';

export interface BrandAssetInfo {
  label: string;
  src?: string;
  width: number;
  height: number;
}

export const BRAND_ASSETS: Record<VendorKey, BrandAssetInfo> = {
  fortinet: {
    label: 'Fortinet',
    src: '/assets/brands/fortinet.png',
    width: 263,
    height: 48,
  },
  'hpe-aruba': {
    label: 'HPE Aruba',
    src: '/assets/brands/hpe-aruba.png',
    width: 586,
    height: 152,
  },
  cisco: {
    label: 'Cisco',
    width: 64,
    height: 34,
  },
  tplink: {
    label: 'TP-Link',
    src: '/assets/brands/tplink.png',
    width: 1280,
    height: 488,
  },
  mikrotik: {
    label: 'MikroTik',
    src: '/assets/brands/mikrotik.png',
    width: 541,
    height: 93,
  },
  zte: {
    label: 'ZTE',
    src: '/assets/brands/zte.png',
    width: 666,
    height: 375,
  },
  indibiz: {
    label: 'Indibiz',
    src: '/assets/brands/indibiz.png',
    width: 150,
    height: 89,
  },
  mymedia: {
    label: 'MyMedia',
    src: '/assets/brands/mymedia.png',
    width: 380,
    height: 380,
  },
  iconplus: {
    label: 'ICON+',
    src: '/assets/brands/iconplus.png',
    width: 406,
    height: 224,
  },
  'ap-ac': {
    label: 'AP AC',
    width: 24,
    height: 24,
  },
  'ap-reyee': {
    label: 'AP REYYE',
    width: 24,
    height: 24,
  },
  engenius: {
    label: 'ENGENIUS',
    width: 24,
    height: 24,
  },
  none: {
    label: 'Generic',
    width: 24,
    height: 24,
  },
};

export const DOC_LOGOS = {
  indonesiaPower: {
    src: '/assets/brands/indonesia-power.png',
    width: 522,
    height: 187,
    alt: 'Logo PT. Indonesia Power',
  },
  netdata: {
    src: '/assets/brands/netdata.png',
    width: 2299,
    height: 638,
    alt: 'Logo Netdata',
  },
};
