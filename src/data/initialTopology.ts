import type {
  DeviceCategory,
  DeviceNodeData,
  DocumentMeta,
  LinkMode,
  TopologyDocument,
  TopologyEdge,
  TopologyNode,
  VendorKey,
  VlanEntry,
} from '../types/topology';

export const INITIAL_META: DocumentMeta = {
  company: 'PT. Indonesia Power',
  createdBy: 'NETDATA',
  projectTitle: 'IP Address Migration and Network Improvement',
  drawingTitle: 'Low Level Diagram - Logical Migration',
  drawnBy: 'Mirza Rifqi',
  approvedBy: 'Abdullah Azizi Alfarizi',
  version: 'Ver 1.1',
  date: '13 September 2025',
};

export const INITIAL_VLANS: VlanEntry[] = [
  { id: 1, name: 'CCTV', subnet: '192.168.141.0/24' },
  { id: 120, name: 'Network Management', subnet: '10.8.140.0/26' },
  { id: 1201, name: 'Production Server', subnet: '10.8.140.64/26' },
  { id: 1202, name: 'Security Cam', subnet: '10.8.140.128/25' },
  { id: 1203, name: 'Production Area', subnet: '10.8.141.0/25' },
  { id: 1204, name: 'Admin Area 1', subnet: '10.8.141.128/25' },
  { id: 1205, name: 'Admin Area 2', subnet: '10.8.142.0/25' },
  { id: 1206, name: 'Admin Area 3', subnet: '10.8.142.128/25' },
  { id: 1207, name: 'Admin Area 4', subnet: '10.8.143.0/25' },
  { id: 1208, name: 'Admin Area 5', subnet: '10.8.143.128/27' },
  { id: 1209, name: 'VMS/FR', subnet: '172.16.115.128/26' },
  { id: 1210, name: 'Access-Points', subnet: '10.8.143.192/26' },
  { id: 1211, name: 'Guest 1', subnet: '192.168.30.0/25' },
  { id: 1212, name: 'Distribution Indibiz', subnet: 'Bridge / ISP' },
  { id: 88, name: 'Server', subnet: '192.168.140.0/24' },
  { id: 85, name: 'Icon+', subnet: '192.168.253.120/30' },
];

const CORE_TRUNK_VLANS = [
  1, 120, 1201, 1202, 1203, 1204, 1205, 1206, 1207, 1208, 1209, 1210, 1211, 1212, 88,
];
const PROD_TRUNK_VLANS = [1, 120, 1202, 1203, 1210, 1211];
const ADMIN_TRUNK_VLANS = [120, 1204, 1205, 1206, 1207, 1208, 1210, 1211, 1212];
const AP_NATIVE_VLANS = [1210, 1211];

function dev(
  id: string,
  x: number,
  y: number,
  label: string,
  model: string,
  ip: string,
  category: DeviceCategory,
  vendor: VendorKey,
  vlans: number[],
  extra?: Partial<DeviceNodeData>,
): TopologyNode {
  return {
    id,
    type: 'device',
    position: { x, y },
    zIndex: 10,
    data: {
      label,
      model,
      ip,
      category,
      vendor,
      vlans,
      ...extra,
    },
  };
}

function link(
  id: string,
  source: string,
  target: string,
  mode: LinkMode,
  opts: {
    sourceHandle?: string;
    targetHandle?: string;
    sourcePort?: string;
    targetPort?: string;
    nativeVlan?: number;
    accessVlan?: number;
    allowedVlans?: number[];
    ospfArea?: string;
    label?: string;
  } = {},
): TopologyEdge {
  const allowed =
    opts.allowedVlans ??
    (mode === 'trunk-native'
      ? AP_NATIVE_VLANS
      : mode === 'access' && opts.accessVlan
        ? [opts.accessVlan]
        : mode === 'ospf'
          ? [85]
          : mode === 'trunk'
            ? CORE_TRUNK_VLANS
            : []);

  return {
    id,
    type: 'network',
    source,
    target,
    sourceHandle: opts.sourceHandle ?? 'bottom-src',
    targetHandle: opts.targetHandle ?? 'top-tgt',
    data: {
      mode,
      sourcePort: opts.sourcePort,
      targetPort: opts.targetPort,
      nativeVlan: opts.nativeVlan,
      accessVlan: opts.accessVlan,
      allowedVlans: allowed,
      ospfArea: opts.ospfArea,
      label: opts.label,
    },
  };
}

export const INITIAL_NODES: TopologyNode[] = [
  // OSPF Background Zones
  {
    id: 'zone-ospf-backbone',
    type: 'ospfZone',
    position: { x: 1680, y: 200 },
    zIndex: 0,
    draggable: true,
    selectable: true,
    data: {
      title: 'OSPF',
      areaLabel: 'BACKBONE AREA 0',
      tone: 'backbone',
      width: 1180,
      height: 265,
    },
  },
  {
    id: 'zone-ospf-area130',
    type: 'ospfZone',
    position: { x: 1380, y: 395 },
    zIndex: 0,
    draggable: true,
    selectable: true,
    data: {
      title: 'OSPF 1',
      areaLabel: 'AREA 130',
      processLabel: 'OSPF 1',
      tone: 'area',
      width: 390,
      height: 335,
    },
  },

  // Row 0: ISP Clouds
  dev('isp-indibiz-1', 1100, 0, 'INDIBIZ 1', 'ISP Uplink 1', '', 'isp', 'indibiz', [], {
    bandwidth: '300 Mbps',
  }),
  dev('isp-indibiz-3', 1350, 0, 'INDIBIZ 3', 'ISP Uplink 3', '', 'isp', 'indibiz', [], {
    bandwidth: '300 Mbps',
  }),
  dev('isp-indibiz-meng2', 1600, 0, 'INDIBIZ MENG 2', 'ISP Meng 2', '', 'isp', 'indibiz', [1212], {
    bandwidth: '300 Mbps',
  }),
  dev('isp-mymedia', 1850, 0, 'MYMEDIA', 'ISP Uplink', '', 'isp', 'mymedia', [], {
    bandwidth: '100 Mbps',
  }),
  dev('isp-icon', 1050, 175, 'ICON+', 'Dedicated Link', '', 'isp', 'iconplus', [85], {
    bandwidth: '5 Mbps',
  }),

  // Row 1: Firewall, Metro Icon, Head Office
  dev(
    'fw-01',
    1445,
    275,
    'PLTGUCILEGON-HAR-SVR-FW01',
    'FORTIGATE 100F',
    '10.8.140.1',
    'firewall',
    'fortinet',
    [...CORE_TRUNK_VLANS, 85],
    { ospfArea: 'Area 0 / Area 130' },
  ),
  dev(
    'sw-metro-icon',
    2100,
    280,
    'METRO ICON',
    'Cisco Metro Router',
    '192.168.253.122',
    'core-switch',
    'cisco',
    [85],
    { ospfArea: 'Backbone Area 0' },
  ),
  dev('office-ho', 2580, 280, 'HEAD OFFICE', 'PT. Indonesia Power HQ', '', 'office', 'none', [85], {
    ospfArea: 'Backbone Area 0',
  }),

  // Row 2: Core Switch
  dev(
    'sw-cs1',
    1440,
    605,
    'PLTGUCILEGON-HAR-SVR-CS1',
    'ARUBA 6300M-48',
    '10.8.140.2',
    'core-switch',
    'hpe-aruba',
    CORE_TRUNK_VLANS,
    { ospfArea: 'Area 130 (OSPF 1)' },
  ),

  // Row 3: Distribution & Core-attached Access Switches
  dev(
    'sw-gt2',
    40,
    955,
    'PLTGU-CILEGON-GT2-01-AS1',
    'C1000-8P-2G-L',
    '10.8.140.35',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),
  dev(
    'sw-gt1',
    350,
    955,
    'PLTGU-CILEGON-GT1-01',
    'C2960C-8TC-L',
    '10.8.140.33',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),
  dev(
    'rt-mikrotik',
    635,
    770,
    'MIKROTIK MMD',
    'BRIDGE INT',
    '',
    'router-bridge',
    'mikrotik',
    [7],
    { notes: 'Access V7 bridge from POSR1' },
  ),
  dev(
    'sw-posr1',
    855,
    955,
    'PLTGU-CILEGON-POSR1-01-AS1',
    '6200F',
    '10.8.140.4',
    'access-switch',
    'hpe-aruba',
    [1, 120, 1202, 1203, 1209, 1210, 1211],
  ),
  dev(
    'sw-ds1',
    1440,
    955,
    'PLTGUCILEGON-HAR-SVR-DS1',
    'ARUBA 3810-48',
    '10.8.140.3',
    'dist-switch',
    'hpe-aruba',
    CORE_TRUNK_VLANS,
  ),
  dev(
    'sw-wks',
    2110,
    955,
    'PLTGU-CILEGON-WKS-01-AS1',
    '6100',
    '10.8.140.41',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),
  dev(
    'sw-lab',
    2600,
    955,
    'PLTGU-CILEGON-LAB-01-AS1',
    '6200F',
    '10.8.140.32',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),
  dev(
    'sw-dsl',
    2965,
    955,
    'PLTGU-CILEGON-DSL-01-AS1',
    'Aruba Switch',
    '10.8.140.34',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),

  // Row 3b: APs under GT2, GT1, LAB and mid-level switches GSN, GDG, CHL
  dev('ap-hrsg1-1', 80, 1185, 'PLTGU-AP-HRSG1-1', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev('ap-st1', 390, 1185, 'PLTGU-AP-ST1', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),

  dev('ap-gsn-temp', 605, 1150, 'PLTGU-AP-GSN-Temp', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev(
    'sw-gsn',
    555,
    1300,
    'PLTGU-CILEGON-GSN-01-AS1',
    '6100',
    '10.8.140.12',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),

  dev('ap-gdg-temp', 2225, 1145, 'PLTGU-AP-GDG-TEMP', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-gdg-new', 2390, 1145, 'PLTGU-AP-GDG-NEW', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev(
    'sw-gdg',
    2275,
    1295,
    'PLTGU-CILEGON-GDG-01-AS1',
    'C9200L-24',
    '10.8.140.42',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),

  dev('ap-lab-in', 2595, 1180, 'PLTGU-AP-LAB-IN', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-lab-out', 2745, 1180, 'PLTGU-AP-LAB-OUT', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev(
    'sw-chl',
    2965,
    1265,
    'PLTGU-CILEGON-CHL-01-AS1',
    '9200L-24P-4G',
    '10.8.140.56',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-chlorint', 3005, 1490, 'PLTGU-AP-CHLORINT', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),

  // Row 4: Second Access Tier (under POSR1, DS1, GDG)
  dev(
    'sw-k3c',
    555,
    1545,
    'PLTGU-CILEGON-K3C-01-AS1',
    '6100',
    '10.8.140.43',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-k3c', 605, 1775, 'PLTGU-AP-K3C', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  dev(
    'sw-mbs',
    960,
    1500,
    'PLTGU-CILEGON-MBS-01-AS1',
    'C2960CX-8PC-L',
    '10.8.140.5',
    'access-switch',
    'cisco',
    [120, 1203],
  ),
  dev(
    'sw-cr02',
    1255,
    1500,
    'PLTGU-CILEGON-CR-02-AS1',
    'C2960C-8TC-L',
    '10.8.140.31',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-ccr01', 1220, 1720, 'PLTGU-AP-CCR01', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-ccr02', 1370, 1720, 'PLTGU-AP-CCR02', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),

  dev(
    'sw-har-srv',
    1655,
    1500,
    'PLTGU-CILEGON-HAR-SRV-AS1',
    'C2960X-24PS-L',
    '10.8.140.44',
    'access-switch',
    'cisco',
    [120, 1201, 1203, 1210, 1211, 88],
  ),
  dev('ap-rapat-marina', 1685, 1720, 'PLTGU-AP-RAPAT MARINA', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  dev(
    'sw-eng',
    1995,
    1500,
    'PLTGU-CILEGON-ENG-01-AS1',
    'Aruba 6200F',
    '10.8.140.11',
    'access-switch',
    'hpe-aruba',
    [120, 1203, 1204, 1210, 1211],
  ),
  dev('ap-eng', 1905, 1720, 'PLTGU-AP-ENG', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-k3', 2045, 1720, 'PLTGU-AP-K3', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev('ap-kantin', 2180, 1720, 'PLTGU-AP-Kantin', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  dev(
    'sw-h2',
    2415,
    1545,
    'PLTGU-CILEGON-H2-01-AS1',
    'C2960CX-8PC-L',
    '10.8.140.52',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-h2p', 2770, 1580, 'PLTGU-AP-H2P', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),

  // Row 5: Lower Access Tier
  dev(
    'sw-scr',
    820,
    2030,
    'PLTGU-CILEGON-SCR-01-AS1',
    'Aruba 6100',
    '10.8.140.21',
    'access-switch',
    'hpe-aruba',
    [1, 120, 1202, 1209, 1210, 1211],
  ),
  dev('ap-scr-out', 795, 2260, 'PLTGU-SCR-OUT', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev('ap-scr-in', 945, 2260, 'PLTGU-SCR-IN', 'Wireless AP', '', 'ap', 'engenius', AP_NATIVE_VLANS),

  dev(
    'sw-cadm',
    1145,
    2030,
    'PLTGU-CILEGON-CADM-01-AS1',
    'Aruba 6100',
    '10.8.140.22',
    'access-switch',
    'hpe-aruba',
    ADMIN_TRUNK_VLANS,
  ),
  dev(
    'sw-kl',
    1145,
    2310,
    'PLTGU-CILEGON-KL-01-AS1',
    'C1000',
    '10.8.140.23',
    'access-switch',
    'cisco',
    [4, 120, 1210],
  ),
  dev('ap-klinik', 1195, 2535, 'PLTGU-AP-KLINIK', 'Wireless AP', '', 'ap', 'engenius', [4]),

  // ADM Upper AP Row
  dev('ap-keu', 1405, 1850, 'PLTGU-AP-KEU', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-mum1', 1530, 1850, 'PLTGU-AP-MUM1', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-mum2', 1655, 1850, 'PLTGU-AP-MUM2', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-pbj', 1780, 1850, 'PLTGU-AP-PBJ', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  dev(
    'sw-adm',
    1555,
    2030,
    'PLTGU-CILEGON-ADM-01-AS1',
    'Aruba 6100',
    '10.8.140.24',
    'access-switch',
    'hpe-aruba',
    ADMIN_TRUNK_VLANS,
  ),

  // ADM Lower AP Row
  dev('ap-mopn', 1405, 2260, 'PLTGU-AP-MOPN', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-carita', 1530, 2260, 'PLTGU-AP-CARITA', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev('ap-sdm', 1655, 2260, 'PLTGU-AP-SDM', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-madm', 1780, 2260, 'PLTGU-AP-MADM', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  dev(
    'mdm-zte',
    1660,
    2470,
    'MODEM ZTE INDIBIZ MENG 2',
    'ZTE Modem',
    '',
    'modem',
    'zte',
    [1212],
    { notes: 'Access VLAN 1212 Distribution Indibiz' },
  ),

  // HAR-03 & its 4 APs
  dev(
    'sw-har03',
    2010,
    2030,
    'PLTGU-CILEGON-HAR-03-AS2',
    'C2960X-24PS-L',
    '10.8.140.45',
    'access-switch',
    'cisco',
    [120, 1203, 1210, 1211],
  ),
  dev('ap-staff-har', 1920, 2260, 'PLTGU-STAFF HAR', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
  dev('ap-har', 2045, 2260, 'PLTGU-AP-HAR', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-ic', 2170, 2260, 'PLTGU-AP-I&C', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),
  dev('ap-pantry', 2295, 2260, 'PLTGU-AP-PANTRY', 'Wireless AP', '', 'ap', 'ap-ac', AP_NATIVE_VLANS),

  // HG2, CMS2, HG1, CMS1
  dev(
    'sw-hg2',
    2450,
    2030,
    'PLTGU-CILEGON-HG2-01-AS1',
    'SG-3210',
    '10.8.140.55',
    'access-switch',
    'tplink',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-hg2', 2495, 2260, 'PLTGU-AP-HG2', 'Wireless AP', '', 'ap', 'engenius', AP_NATIVE_VLANS),

  dev(
    'sw-cms2',
    2775,
    1855,
    'PLTGU-CILEGON-CMS2',
    'WS-C1000-8P-2G',
    '10.8.140.51',
    'access-switch',
    'cisco',
    PROD_TRUNK_VLANS,
    { notes: 'IP 10.8.140.51 tercatat sama dengan HG1 di LLD V1.1' },
  ),
  dev(
    'sw-hg1',
    2775,
    2180,
    'PLTGU-CILEGON-HG1-01-AS1',
    'SG-3210',
    '10.8.140.51',
    'access-switch',
    'tplink',
    PROD_TRUNK_VLANS,
    { notes: 'IP 10.8.140.51 tercatat sama dengan CMS2 di LLD V1.1' },
  ),
  dev(
    'sw-cms1',
    3110,
    2030,
    'PLTGU-CILEGON-CMS1-01-AS1',
    '6200',
    '10.8.140.53',
    'access-switch',
    'hpe-aruba',
    PROD_TRUNK_VLANS,
  ),
  dev('ap-kontainer', 3470, 2065, 'PLTGU-AP-KONTAINER', 'Wireless AP', '', 'ap', 'ap-reyee', AP_NATIVE_VLANS),
];

export const INITIAL_EDGES: TopologyEdge[] = [
  // WAN Uplinks -> Firewall (exact port mapping from PDF XML left-to-right: INT 3, INT 4, INT 5, W2, W1)
  link('e-isp-icon', 'isp-icon', 'fw-01', 'wan', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    targetPort: 'INT 3',
    label: '5 Mbps',
    allowedVlans: [85],
  }),
  link('e-isp-ind1', 'isp-indibiz-1', 'fw-01', 'wan', {
    targetHandle: 'top-1-tgt',
    targetPort: 'INT 4',
    label: '300 Mbps',
  }),
  link('e-isp-ind3', 'isp-indibiz-3', 'fw-01', 'wan', {
    targetHandle: 'top-2-tgt',
    targetPort: 'INT 5',
    label: '300 Mbps',
  }),
  link('e-isp-meng2', 'isp-indibiz-meng2', 'fw-01', 'wan', {
    targetHandle: 'top-3-tgt',
    targetPort: 'W2',
    label: '300 Mbps',
    allowedVlans: [1212],
  }),
  link('e-isp-mymedia', 'isp-mymedia', 'fw-01', 'wan', {
    targetHandle: 'top-4-tgt',
    targetPort: 'W1',
    label: '100 Mbps',
  }),

  // OSPF Backbone Area 0 & Area 130
  link('e-fw-metro', 'fw-01', 'sw-metro-icon', 'ospf', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    sourcePort: 'P3 (.121)',
    targetPort: '.122',
    ospfArea: 'Backbone Area 0',
    allowedVlans: [85],
  }),
  link('e-metro-ho', 'sw-metro-icon', 'office-ho', 'ospf', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    ospfArea: 'Backbone Area 0',
    allowedVlans: [85],
  }),
  link('e-fw-cs1', 'fw-01', 'sw-cs1', 'ospf', {
    sourcePort: 'Internal 2',
    targetPort: '1/1/45',
    ospfArea: 'Area 130 (OSPF 1)',
    allowedVlans: CORE_TRUNK_VLANS,
  }),

  // Core Switch CS1 -> Distribution & Core-Attached Access Switches
  link('e-cs1-ds1', 'sw-cs1', 'sw-ds1', 'trunk', {
    sourcePort: '1/1/1',
    targetPort: 'P5',
    allowedVlans: CORE_TRUNK_VLANS,
  }),
  link('e-cs1-gt1', 'sw-cs1', 'sw-gt1', 'trunk', {
    sourceHandle: 'left-1-src',
    targetHandle: 'top-tgt',
    sourcePort: '1/1/50',
    targetPort: 'Gi0/2',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-cs1-posr1', 'sw-cs1', 'sw-posr1', 'trunk', {
    sourceHandle: 'left-2-src',
    targetHandle: 'top-tgt',
    sourcePort: '1/1/50',
    targetPort: '1/1/26',
    allowedVlans: [1, 120, 1202, 1203, 1209, 1210, 1211],
  }),
  link('e-cs1-wks', 'sw-cs1', 'sw-wks', 'trunk', {
    sourceHandle: 'right-2-src',
    targetHandle: 'top-tgt',
    sourcePort: '1/1/51',
    targetPort: '1/1/16',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-cs1-lab', 'sw-cs1', 'sw-lab', 'trunk', {
    sourceHandle: 'right-1-src',
    targetHandle: 'top-tgt',
    sourcePort: '1/1/49',
    targetPort: '1/1/26',
    allowedVlans: PROD_TRUNK_VLANS,
  }),

  // GT1 & GT2 branch
  link('e-gt1-gt2', 'sw-gt1', 'sw-gt2', 'trunk', {
    sourceHandle: 'left-src',
    targetHandle: 'right-tgt',
    sourcePort: 'Gi0/1',
    targetPort: 'Gi0/9',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-gt1-st1', 'sw-gt1', 'ap-st1', 'trunk-native', {
    sourcePort: 'FA0/6',
    nativeVlan: 1210,
  }),
  link('e-gt2-hrsg', 'sw-gt2', 'ap-hrsg1-1', 'trunk-native', {
    sourcePort: 'Gi0/3',
    nativeVlan: 1210,
  }),

  // POSR1 branch
  link('e-posr1-mikrotik', 'sw-posr1', 'rt-mikrotik', 'access', {
    sourceHandle: 'top-1-src',
    targetHandle: 'right-tgt',
    sourcePort: '1/1/24',
    accessVlan: 7,
    label: 'ACCESS V7',
  }),
  link('e-posr1-gsn', 'sw-posr1', 'sw-gsn', 'trunk', {
    sourceHandle: 'bottom-1-src',
    targetHandle: 'right-tgt',
    sourcePort: '1/1/25',
    targetPort: '1/1/16',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-gsn-ap', 'sw-gsn', 'ap-gsn-temp', 'trunk-native', {
    sourceHandle: 'top-src',
    targetHandle: 'bottom-tgt',
    sourcePort: '1/1/5',
    nativeVlan: 1210,
  }),
  link('e-posr1-k3c', 'sw-posr1', 'sw-k3c', 'trunk', {
    sourceHandle: 'bottom-3-src',
    targetHandle: 'right-tgt',
    sourcePort: '1/1/19',
    targetPort: '1/1/16',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-k3c-ap', 'sw-k3c', 'ap-k3c', 'trunk-native', {
    sourcePort: '1/1/7',
    nativeVlan: 1210,
  }),
  link('e-posr1-scr', 'sw-posr1', 'sw-scr', 'trunk', {
    sourceHandle: 'bottom-5-src',
    sourcePort: '1/1/28',
    targetPort: '1/1/15',
    allowedVlans: [1, 120, 1202, 1209, 1210, 1211],
  }),

  // SCR, CADM, KL branch
  link('e-scr-out', 'sw-scr', 'ap-scr-out', 'trunk-native', {
    sourceHandle: 'bottom-2-src',
    sourcePort: '1/1/6',
    nativeVlan: 1210,
  }),
  link('e-scr-in', 'sw-scr', 'ap-scr-in', 'trunk-native', {
    sourceHandle: 'bottom-4-src',
    sourcePort: '1/1/2',
    nativeVlan: 1210,
  }),
  link('e-scr-cadm', 'sw-scr', 'sw-cadm', 'trunk', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    sourcePort: '1/1/16',
    targetPort: '1/1/28',
    allowedVlans: ADMIN_TRUNK_VLANS,
  }),
  link('e-cadm-adm', 'sw-cadm', 'sw-adm', 'trunk', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    sourcePort: '1/1/3',
    targetPort: '1/1/16',
    allowedVlans: ADMIN_TRUNK_VLANS,
  }),
  link('e-cadm-kl', 'sw-cadm', 'sw-kl', 'trunk-native', {
    targetPort: 'Gi1/0/1',
    nativeVlan: 1210,
    allowedVlans: [4, 120, 1210],
  }),
  link('e-kl-ap', 'sw-kl', 'ap-klinik', 'access', {
    sourceHandle: 'bottom-src',
    targetHandle: 'top-tgt',
    sourcePort: 'Gi1/0/2',
    accessVlan: 4,
    label: 'ACCESS VLAN 4',
  }),

  // Distribution Switch DS1 -> 5 Access Switches
  link('e-ds1-mbs', 'sw-ds1', 'sw-mbs', 'trunk', {
    sourceHandle: 'bottom-1-src',
    sourcePort: 'A1',
    targetPort: 'Gi0/11',
    allowedVlans: [120, 1203],
  }),
  link('e-ds1-cr02', 'sw-ds1', 'sw-cr02', 'trunk', {
    sourceHandle: 'bottom-2-src',
    sourcePort: 'P22',
    targetPort: 'FA0/1',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-ds1-adm', 'sw-ds1', 'sw-adm', 'trunk', {
    sourceHandle: 'bottom-3-src',
    targetHandle: 'top-tgt',
    sourcePort: 'A3',
    targetPort: '1/1/11',
    allowedVlans: ADMIN_TRUNK_VLANS,
  }),
  link('e-ds1-harsrv', 'sw-ds1', 'sw-har-srv', 'trunk', {
    sourceHandle: 'bottom-4-src',
    sourcePort: 'P23',
    targetPort: 'Gi0/23',
    allowedVlans: [120, 1201, 1203, 1210, 1211, 88],
  }),
  link('e-ds1-eng', 'sw-ds1', 'sw-eng', 'trunk', {
    sourceHandle: 'bottom-5-src',
    sourcePort: 'A2',
    targetPort: '1/1/27',
    allowedVlans: [120, 1203, 1204, 1210, 1211],
  }),

  // CR-02 APs
  link('e-cr02-ccr01', 'sw-cr02', 'ap-ccr01', 'trunk-native', {
    sourceHandle: 'bottom-2-src',
    sourcePort: 'FA0/2',
    nativeVlan: 1210,
  }),
  link('e-cr02-ccr02', 'sw-cr02', 'ap-ccr02', 'trunk-native', {
    sourceHandle: 'bottom-4-src',
    sourcePort: 'FA0/4',
    nativeVlan: 1210,
  }),

  // ADM APs & ZTE Modem
  link('e-adm-keu', 'sw-adm', 'ap-keu', 'trunk-native', {
    sourceHandle: 'top-1-src',
    targetHandle: 'bottom-tgt',
    sourcePort: '1/1/15',
    nativeVlan: 1210,
  }),
  link('e-adm-mum1', 'sw-adm', 'ap-mum1', 'trunk-native', {
    sourceHandle: 'top-2-src',
    targetHandle: 'bottom-tgt',
    sourcePort: '1/1/19',
    nativeVlan: 1210,
  }),
  link('e-adm-mum2', 'sw-adm', 'ap-mum2', 'trunk-native', {
    sourceHandle: 'top-3-src',
    targetHandle: 'bottom-tgt',
    sourcePort: '1/1/21',
    nativeVlan: 1210,
  }),
  link('e-adm-pbj', 'sw-adm', 'ap-pbj', 'trunk-native', {
    sourceHandle: 'top-4-src',
    targetHandle: 'bottom-tgt',
    sourcePort: '1/1/23',
    nativeVlan: 1210,
  }),
  link('e-adm-mopn', 'sw-adm', 'ap-mopn', 'trunk-native', {
    sourceHandle: 'bottom-1-src',
    sourcePort: '1/1/2',
    nativeVlan: 1210,
  }),
  link('e-adm-carita', 'sw-adm', 'ap-carita', 'trunk-native', {
    sourceHandle: 'bottom-2-src',
    sourcePort: '1/1/5',
    nativeVlan: 1210,
  }),
  link('e-adm-sdm', 'sw-adm', 'ap-sdm', 'trunk-native', {
    sourceHandle: 'bottom-4-src',
    sourcePort: '1/1/4',
    nativeVlan: 1210,
  }),
  link('e-adm-madm', 'sw-adm', 'ap-madm', 'trunk-native', {
    sourceHandle: 'bottom-5-src',
    sourcePort: '1/1/7',
    nativeVlan: 1210,
  }),
  link('e-adm-zte', 'sw-adm', 'mdm-zte', 'access', {
    sourceHandle: 'right-src',
    targetHandle: 'right-tgt',
    sourcePort: '1/1/17',
    targetPort: 'L1',
    accessVlan: 1212,
    label: 'ACCESS v1212',
  }),

  // HAR-SRV & HAR-03
  link('e-harsrv-marina', 'sw-har-srv', 'ap-rapat-marina', 'trunk-native', {
    sourcePort: 'Gi1/0/3',
    nativeVlan: 1210,
  }),
  link('e-harsrv-har03', 'sw-har-srv', 'sw-har03', 'trunk-native', {
    sourceHandle: 'right-src',
    targetHandle: 'top-tgt',
    sourcePort: 'Gi0/25',
    targetPort: 'Gi0/25',
    nativeVlan: 1210,
    allowedVlans: [120, 1203, 1210, 1211],
  }),
  link('e-har03-staff', 'sw-har03', 'ap-staff-har', 'trunk-native', {
    sourceHandle: 'bottom-1-src',
    sourcePort: 'Gi1/0/1',
    nativeVlan: 1210,
  }),
  link('e-har03-har', 'sw-har03', 'ap-har', 'trunk-native', {
    sourceHandle: 'bottom-2-src',
    sourcePort: 'Gi1/0/2',
    nativeVlan: 1210,
  }),
  link('e-har03-ic', 'sw-har03', 'ap-ic', 'trunk-native', {
    sourceHandle: 'bottom-4-src',
    sourcePort: 'Gi1/0/5',
    nativeVlan: 1210,
  }),
  link('e-har03-pantry', 'sw-har03', 'ap-pantry', 'trunk-native', {
    sourceHandle: 'bottom-5-src',
    sourcePort: 'Gi1/0/9',
    nativeVlan: 1210,
  }),

  // ENG APs
  link('e-eng-ap', 'sw-eng', 'ap-eng', 'trunk-native', {
    sourceHandle: 'bottom-1-src',
    sourcePort: 'Gi1/0/1',
    nativeVlan: 1210,
  }),
  link('e-eng-k3', 'sw-eng', 'ap-k3', 'trunk-native', {
    sourceHandle: 'bottom-3-src',
    sourcePort: 'Gi1/0/2',
    nativeVlan: 1210,
  }),
  link('e-eng-kantin', 'sw-eng', 'ap-kantin', 'trunk-native', {
    sourceHandle: 'bottom-5-src',
    sourcePort: 'Gi1/0/5',
    nativeVlan: 1210,
  }),

  // WKS -> GDG -> H2, CMS2 -> HG2 -> HG1 -> CMS1
  link('e-wks-gdg', 'sw-wks', 'sw-gdg', 'trunk', {
    targetHandle: 'left-1-tgt',
    sourcePort: '1/1/15',
    targetPort: 'Gi1/1/1',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-gdg-temp', 'sw-gdg', 'ap-gdg-temp', 'trunk-native', {
    sourceHandle: 'top-1-src',
    targetHandle: 'bottom-tgt',
    sourcePort: 'Gi1/0/8',
    nativeVlan: 1210,
  }),
  link('e-gdg-new', 'sw-gdg', 'ap-gdg-new', 'trunk-native', {
    sourceHandle: 'top-4-src',
    targetHandle: 'bottom-tgt',
    sourcePort: 'Gi1/0/3',
    nativeVlan: 1210,
  }),
  link('e-gdg-h2', 'sw-gdg', 'sw-h2', 'trunk', {
    sourcePort: 'Gi1/1/3',
    targetPort: 'Gi0/11',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-h2-ap', 'sw-h2', 'ap-h2p', 'trunk-native', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    nativeVlan: 1210,
  }),
  link('e-gdg-cms2', 'sw-gdg', 'sw-cms2', 'trunk', {
    sourceHandle: 'left-2-src',
    targetHandle: 'left-1-tgt',
    sourcePort: 'Gi1/1/2',
    targetPort: 'Gi0/9',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-cms2-hg2', 'sw-cms2', 'sw-hg2', 'trunk', {
    sourceHandle: 'left-2-src',
    targetHandle: 'right-1-tgt',
    sourcePort: 'Gi0/10',
    targetPort: 'Gi0/10',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-hg2-ap', 'sw-hg2', 'ap-hg2', 'trunk-native', {
    nativeVlan: 1210,
  }),
  link('e-hg2-hg1', 'sw-hg2', 'sw-hg1', 'trunk', {
    sourceHandle: 'right-2-src',
    targetHandle: 'left-tgt',
    sourcePort: 'Gi0/9',
    targetPort: 'Gi1/0/10',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-hg1-cms1', 'sw-hg1', 'sw-cms1', 'trunk', {
    sourceHandle: 'right-src',
    targetHandle: 'bottom-tgt',
    sourcePort: 'Gi1/0/10',
    targetPort: '1/1/15',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-cms1-ap', 'sw-cms1', 'ap-kontainer', 'trunk-native', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    sourcePort: '1/1/1',
    nativeVlan: 1210,
  }),

  // LAB -> DSL, CHL, LAB APs
  link('e-lab-dsl', 'sw-lab', 'sw-dsl', 'trunk', {
    sourceHandle: 'right-src',
    targetHandle: 'left-tgt',
    sourcePort: '1/1/28',
    targetPort: '1/1/15',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-lab-chl', 'sw-lab', 'sw-chl', 'trunk', {
    sourceHandle: 'bottom-5-src',
    sourcePort: '1/1/25',
    targetPort: 'Gi10/1',
    allowedVlans: PROD_TRUNK_VLANS,
  }),
  link('e-lab-in', 'sw-lab', 'ap-lab-in', 'trunk-native', {
    sourceHandle: 'bottom-1-src',
    sourcePort: '1/1/1',
    nativeVlan: 1210,
  }),
  link('e-lab-out', 'sw-lab', 'ap-lab-out', 'trunk-native', {
    sourceHandle: 'bottom-3-src',
    sourcePort: '1/1/9',
    nativeVlan: 1210,
  }),
  link('e-chl-ap', 'sw-chl', 'ap-chlorint', 'trunk-native', {
    sourcePort: 'Gi10/3',
    nativeVlan: 1210,
  }),
];

export const INITIAL_TOPOLOGY: TopologyDocument = {
  meta: INITIAL_META,
  vlans: INITIAL_VLANS,
  nodes: INITIAL_NODES,
  edges: INITIAL_EDGES,
};
