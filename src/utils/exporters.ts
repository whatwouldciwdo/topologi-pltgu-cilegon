import { toPng, toSvg } from 'html-to-image';
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import type { TopologyDocument, TopologyEdge, TopologyNode } from '../types/topology';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function exportTopologyJson(doc: TopologyDocument): void {
  const payload = JSON.stringify(doc, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `PLTGU-Cilegon-Topology-${doc.meta.version.replace(/\s+/g, '-')}.json`);
}

export function parseImportedJson(rawText: string): TopologyDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Format JSON tidak valid. Pastikan file merupakan hasil export editor topologi ini.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Struktur file JSON harus berupa objek dokumen topologi.');
  }
  const obj = parsed as Partial<TopologyDocument>;
  if (!Array.isArray(obj.nodes) || !Array.isArray(obj.edges) || !Array.isArray(obj.vlans)) {
    throw new Error('Field wajib (nodes, edges, vlans) tidak ditemukan di dalam file JSON.');
  }
  if (!obj.meta || typeof obj.meta.projectTitle !== 'string') {
    throw new Error('Metadata dokumen (meta.projectTitle) tidak lengkap.');
  }
  return obj as TopologyDocument;
}

export async function exportCanvasImage(
  nodes: TopologyNode[],
  format: 'png' | 'svg',
  theme: 'light' | 'dark',
): Promise<void> {
  const viewportEl = document.querySelector<HTMLElement>('.react-flow__viewport');
  if (!viewportEl) {
    throw new Error('Elemen viewport kanvas tidak ditemukan.');
  }
  const bounds = getNodesBounds(nodes);
  const width = Math.max(1600, Math.min(4800, Math.ceil(bounds.width + 240)));
  const height = Math.max(1100, Math.min(3600, Math.ceil(bounds.height + 240)));
  const viewport = getViewportForBounds(bounds, width, height, 0.25, 2, 0.08);
  const bg = theme === 'dark' ? '#0B1120' : '#F4F7FA';

  const options = {
    backgroundColor: bg,
    width,
    height,
    pixelRatio: format === 'png' ? 2 : 1,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
    },
  };

  if (format === 'png') {
    const dataUrl = await toPng(viewportEl, options);
    downloadDataUrl(dataUrl, 'PLTGU-Cilegon-Logical-Topology.png');
  } else {
    const dataUrl = await toSvg(viewportEl, options);
    downloadDataUrl(dataUrl, 'PLTGU-Cilegon-Logical-Topology.svg');
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportDrawioXml(doc: TopologyDocument): void {
  const cells: string[] = [
    '<mxCell id="0" />',
    '<mxCell id="1" parent="0" />',
  ];

  const nodeIdMap = new Map<string, string>();
  let seq = 2;

  for (const node of doc.nodes) {
    const mxId = `n_${seq++}`;
    nodeIdMap.set(node.id, mxId);

    if (node.type === 'ospfZone') {
      const style =
        node.data.tone === 'backbone'
          ? 'rounded=1;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0b5384;strokeWidth=2;verticalAlign=top;fontStyle=1;fontSize=14;'
          : 'rounded=1;whiteSpace=wrap;html=1;fillColor=#f1f5f9;strokeColor=#475569;dashed=1;strokeWidth=1.5;verticalAlign=top;fontStyle=1;fontSize=13;';
      const lbl = escapeXml(`${node.data.title} - ${node.data.areaLabel}`);
      cells.push(
        `<mxCell id="${mxId}" value="${lbl}" style="${style}" vertex="1" parent="1"><mxGeometry x="${Math.round(node.position.x)}" y="${Math.round(node.position.y)}" width="${node.data.width}" height="${node.data.height}" as="geometry" /></mxCell>`,
      );
      continue;
    }

    const d = node.data;
    const isAp = d.category === 'ap';
    const isCctv = d.category === 'cctv';
    const isIsp = d.category === 'isp';
    const isFw = d.category === 'firewall';
    const w = isAp ? 115 : isCctv ? 138 : isIsp ? 160 : 210;
    const h = isAp ? 60 : isCctv ? 70 : isIsp ? 78 : 96;

    let style =
      'rounded=1;whiteSpace=wrap;html=1;fillColor=#e0f2fe;strokeColor=#0b5384;strokeWidth=1.5;fontSize=11;fontFamily=IBM Plex Sans;';
    if (isIsp) {
      style =
        'ellipse;shape=cloud;whiteSpace=wrap;html=1;fillColor=#f8fafc;strokeColor=#64748b;strokeWidth=1.5;fontSize=11;';
    } else if (isFw) {
      style =
        'rounded=1;whiteSpace=wrap;html=1;fillColor=#ffedd5;strokeColor=#c2410c;strokeWidth=2;fontStyle=1;fontSize=11;';
    } else if (isCctv) {
      style =
        'rounded=1;whiteSpace=wrap;html=1;fillColor=#fffbeb;strokeColor=#b45309;strokeWidth=1.5;fontStyle=1;fontSize=10;';
    } else if (d.category === 'nvr') {
      style =
        'rounded=1;whiteSpace=wrap;html=1;fillColor=#fef3c7;strokeColor=#0b5384;strokeWidth=1.8;fontStyle=1;fontSize=11;';
    } else if (isAp) {
      const apColor =
        d.vendor === 'ap-reyee'
          ? '#ffedd5;strokeColor=#c2410c'
          : d.vendor === 'engenius'
            ? '#fae8ff;strokeColor=#a21caf'
            : '#e0f2fe;strokeColor=#0369a1';
      style = `rounded=1;whiteSpace=wrap;html=1;fillColor=${apColor};strokeWidth=1.5;fontSize=10;`;
    }

    const lines = [d.model, d.label, d.ip, d.bandwidth].filter(Boolean);
    const value = escapeXml(lines.join('\n'));
    cells.push(
      `<mxCell id="${mxId}" value="${value}" style="${style}" vertex="1" parent="1"><mxGeometry x="${Math.round(node.position.x)}" y="${Math.round(node.position.y)}" width="${w}" height="${h}" as="geometry" /></mxCell>`,
    );
  }

  for (const edge of doc.edges as TopologyEdge[]) {
    const src = nodeIdMap.get(edge.source);
    const tgt = nodeIdMap.get(edge.target);
    if (!src || !tgt) continue;
    const mxId = `e_${seq++}`;
    const ed = edge.data;
    const isTrunk = ed?.mode === 'trunk' || ed?.mode === 'trunk-native';
    const stroke =
      ed?.mode === 'trunk' || ed?.mode === 'trunk-native'
        ? '#b91c1c'
        : ed?.mode === 'ospf'
          ? '#0b5384'
          : ed?.mode === 'access'
            ? '#b45309'
            : '#475569';
    const parts: string[] = [];
    if (ed?.sourcePort) parts.push(ed.sourcePort);
    if (ed?.mode === 'trunk') parts.push('TRUNK');
    else if (ed?.mode === 'trunk-native') parts.push(`TRUNK NATIVE ${ed.nativeVlan ?? 1210}`);
    else if (ed?.mode === 'access') parts.push(ed.label || `ACCESS VLAN ${ed.accessVlan ?? ''}`);
    else if (ed?.ospfArea) parts.push(ed.ospfArea);
    else if (ed?.label) parts.push(ed.label);
    if (ed?.targetPort) parts.push(ed.targetPort);

    const lbl = escapeXml(parts.join(' | '));
    const style = `edgeStyle=orthogonalEdgeStyle;rounded=0;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=${stroke};strokeWidth=${isTrunk ? 2 : 1.5};endArrow=none;fontSize=9;`;
    cells.push(
      `<mxCell id="${mxId}" value="${lbl}" style="${style}" edge="1" parent="1" source="${src}" target="${tgt}"><mxGeometry relative="1" as="geometry" /></mxCell>`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="PLTGU-Cilegon-Topology-Editor" modified="${new Date().toISOString()}" version="1.2">
  <diagram id="pltgu-cilegon-lld" name="LLD/HLD">
    <mxGraphModel dx="1965" dy="2140" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="3600" pageHeight="2600">
      <root>
        ${cells.join('\n        ')}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`;
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  downloadBlob(blob, `PLTGU-Cilegon-Logical-Topology-${doc.meta.version.replace(/\s+/g, '-')}.drawio`);
}
