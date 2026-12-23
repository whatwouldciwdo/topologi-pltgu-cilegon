import { createContext, useContext } from 'react';
import type { RemotePeer } from '../realtime/yjsClient';

export interface TopologyViewContextValue {
  activeVlanId: number | null;
  activeOspfArea: string | null;
  searchQuery: string;
  highlightedNodeIds: Set<string> | null;
  highlightedEdgeIds: Set<string> | null;
  nodeIssueMap: Map<string, { severity: 'error' | 'warning'; count: number }>;
  edgeIssueIds: Set<string>;
  remoteNodePeers: Map<string, RemotePeer[]>;
  showPortLabels: boolean;
  showLinkBadges: boolean;
  theme: 'light' | 'dark';
}

const defaultCtx: TopologyViewContextValue = {
  activeVlanId: null,
  activeOspfArea: null,
  searchQuery: '',
  highlightedNodeIds: null,
  highlightedEdgeIds: null,
  nodeIssueMap: new Map(),
  edgeIssueIds: new Set(),
  remoteNodePeers: new Map(),
  showPortLabels: true,
  showLinkBadges: true,
  theme: 'light',
};

export const TopologyViewContext = createContext<TopologyViewContextValue>(defaultCtx);

export const useTopologyView = (): TopologyViewContextValue => useContext(TopologyViewContext);
