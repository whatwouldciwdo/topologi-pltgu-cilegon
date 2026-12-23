import type { AuditIssue, DeviceNodeData, TopologyEdge, TopologyNode, VlanEntry } from '../types/topology';

export function runNetworkAudit(
  nodes: TopologyNode[],
  edges: TopologyEdge[],
  vlans: VlanEntry[],
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const deviceNodes = nodes.filter(
    (n): n is Extract<TopologyNode, { type: 'device' }> => n.type === 'device',
  );
  const nodeMap = new Map(deviceNodes.map((n) => [n.id, n]));
  const knownVlanIds = new Set(vlans.map((v) => v.id));

  // 1. Duplicate IP detection
  const ipBuckets = new Map<string, Extract<TopologyNode, { type: 'device' }>[]>();
  for (const node of deviceNodes) {
    const ip = (node.data.ip || '').trim();
    if (!ip) continue;
    const list = ipBuckets.get(ip) ?? [];
    list.push(node);
    ipBuckets.set(ip, list);
  }
  for (const [ip, list] of ipBuckets.entries()) {
    if (list.length > 1) {
      issues.push({
        id: `dup-ip-${ip}`,
        severity: 'error',
        code: 'DUPLICATE_IP',
        title: `IP Duplikat: ${ip}`,
        detail: `Digunakan bersama oleh ${list.map((n) => n.data.label).join(', ')}.`,
        nodeIds: list.map((n) => n.id),
      });
    }
  }

  // 2. Port conflict detection on the same device
  const portUsage = new Map<string, { nodeId: string; port: string; edgeIds: string[] }>();
  const registerPort = (nodeId: string, rawPort: string | undefined, edgeId: string) => {
    const port = (rawPort || '').trim();
    if (!port) return;
    const key = `${nodeId}::${port.toLowerCase()}`;
    const existing = portUsage.get(key);
    if (existing) {
      existing.edgeIds.push(edgeId);
    } else {
      portUsage.set(key, { nodeId, port, edgeIds: [edgeId] });
    }
  };

  for (const edge of edges) {
    registerPort(edge.source, edge.data?.sourcePort, edge.id);
    registerPort(edge.target, edge.data?.targetPort, edge.id);
  }

  for (const entry of portUsage.values()) {
    if (entry.edgeIds.length > 1) {
      const dev = nodeMap.get(entry.nodeId);
      const devName = dev ? dev.data.label : entry.nodeId;
      issues.push({
        id: `port-conflict-${entry.nodeId}-${entry.port}`,
        severity: 'error',
        code: 'PORT_CONFLICT',
        title: `Konflik Port ${entry.port} pada ${devName}`,
        detail: `Port ${entry.port} tercatat terhubung pada ${entry.edgeIds.length} link sekaligus.`,
        nodeIds: [entry.nodeId],
        edgeIds: entry.edgeIds,
      });
    }
  }

  // 3. Unregistered VLANs referenced on access / native links
  const unknownVlanEdges = new Map<number, { edgeIds: string[]; nodeIds: Set<string> }>();
  for (const edge of edges) {
    const checkVlan = (vid: number | undefined) => {
      if (vid !== undefined && !knownVlanIds.has(vid)) {
        const bucket = unknownVlanEdges.get(vid) ?? { edgeIds: [], nodeIds: new Set<string>() };
        bucket.edgeIds.push(edge.id);
        bucket.nodeIds.add(edge.source);
        bucket.nodeIds.add(edge.target);
        unknownVlanEdges.set(vid, bucket);
      }
    };
    checkVlan(edge.data?.accessVlan);
    checkVlan(edge.data?.nativeVlan);
  }

  for (const [vid, bucket] of unknownVlanEdges.entries()) {
    const names = Array.from(bucket.nodeIds)
      .map((id) => nodeMap.get(id)?.data.label ?? id)
      .join(', ');
    issues.push({
      id: `unknown-vlan-${vid}`,
      severity: 'warning',
      code: 'UNKNOWN_VLAN',
      title: `VLAN ${vid} Belum Terdaftar di Tabel VLAN`,
      detail: `Dipakai pada link (${names}), namun belum masuk daftar Tabel VLAN Core.`,
      nodeIds: Array.from(bucket.nodeIds),
      edgeIds: bucket.edgeIds,
    });
  }

  // 4. Orphan devices with 0 connections
  const connectedIds = new Set<string>();
  for (const edge of edges) {
    connectedIds.add(edge.source);
    connectedIds.add(edge.target);
  }
  for (const node of deviceNodes) {
    if (!connectedIds.has(node.id)) {
      const data: DeviceNodeData = node.data;
      issues.push({
        id: `orphan-${node.id}`,
        severity: 'warning',
        code: 'ORPHAN_DEVICE',
        title: `Perangkat Belum Terhubung: ${data.label}`,
        detail: `Belum memiliki kabel uplink atau downlink pada kanvas.`,
        nodeIds: [node.id],
      });
    }
  }

  return issues;
}
