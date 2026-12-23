import type { Edge, Node } from '@xyflow/react';

export type DeviceCategory =
  | 'isp'
  | 'firewall'
  | 'core-switch'
  | 'dist-switch'
  | 'access-switch'
  | 'router-bridge'
  | 'modem'
  | 'office'
  | 'ap'
  | 'cctv'
  | 'nvr';

export type VendorKey =
  | 'fortinet'
  | 'hpe-aruba'
  | 'cisco'
  | 'tplink'
  | 'mikrotik'
  | 'zte'
  | 'indibiz'
  | 'mymedia'
  | 'iconplus'
  | 'ap-ac'
  | 'ap-reyee'
  | 'engenius'
  | 'none';

export type LinkMode = 'trunk' | 'trunk-native' | 'access' | 'wan' | 'ospf';

export interface DeviceNodeData extends Record<string, unknown> {
  label: string;
  model: string;
  ip: string;
  category: DeviceCategory;
  vendor: VendorKey;
  bandwidth?: string;
  ospfArea?: string;
  vlans: number[];
  notes?: string;
}

export interface OspfZoneData extends Record<string, unknown> {
  title: string;
  areaLabel: string;
  processLabel?: string;
  tone: 'backbone' | 'area';
  width: number;
  height: number;
}

export interface NetworkEdgeData extends Record<string, unknown> {
  sourcePort?: string;
  targetPort?: string;
  mode: LinkMode;
  nativeVlan?: number;
  accessVlan?: number;
  allowedVlans: number[];
  ospfArea?: string;
  label?: string;
}

export type TopologyNode = Node<DeviceNodeData, 'device'> | Node<OspfZoneData, 'ospfZone'>;
export type TopologyEdge = Edge<NetworkEdgeData, 'network'>;

export interface VlanEntry {
  id: number;
  name: string;
  subnet: string;
  note?: string;
}

export interface DocumentMeta {
  company: string;
  createdBy: string;
  projectTitle: string;
  drawingTitle: string;
  drawnBy: string;
  approvedBy: string;
  version: string;
  date: string;
}

export interface TopologyDocument {
  meta: DocumentMeta;
  vlans: VlanEntry[];
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

export interface AuditIssue {
  id: string;
  severity: 'error' | 'warning';
  code: 'DUPLICATE_IP' | 'PORT_CONFLICT' | 'ORPHAN_DEVICE' | 'UNKNOWN_VLAN';
  title: string;
  detail: string;
  nodeIds: string[];
  edgeIds?: string[];
}
