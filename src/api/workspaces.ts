import type { TopologyDocument } from '../types/topology';

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string;
  revision: number;
  deviceCount: number;
  edgeCount: number;
  vlanCount: number;
  onlinePeers?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  description: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  doc: TopologyDocument;
}

export interface WorkspaceSnapshot {
  id: string;
  workspaceId: string;
  revision: number;
  label: string;
  deviceCount: number;
  edgeCount: number;
  createdAt: string;
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  workspaceCount: number;
  lanIps?: string[];
  publicUrl?: string | null;
}> {
  return apiFetch('/api/health');
}

export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
  const res = await apiFetch<{ workspaces: WorkspaceSummary[] }>('/api/workspaces');
  return res.workspaces;
}

export async function getWorkspace(id: string): Promise<WorkspaceRecord> {
  return apiFetch(`/api/workspaces/${encodeURIComponent(id)}`);
}

export async function createWorkspace(payload: {
  name: string;
  description?: string;
  doc?: TopologyDocument;
  cloneFromId?: string;
}): Promise<WorkspaceRecord> {
  return apiFetch('/api/workspaces', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveWorkspaceDoc(
  id: string,
  doc: TopologyDocument,
): Promise<{ id: string; revision: number; updatedAt: string }> {
  return apiFetch(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({ doc }),
  });
}

export async function updateWorkspaceInfo(
  id: string,
  payload: { name?: string; description?: string },
): Promise<{ id: string; name: string; description: string; revision: number; updatedAt: string }> {
  return apiFetch(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteWorkspace(id: string): Promise<void> {
  await apiFetch(`/api/workspaces/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function listSnapshots(workspaceId: string): Promise<WorkspaceSnapshot[]> {
  const res = await apiFetch<{ snapshots: WorkspaceSnapshot[] }>(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/snapshots`,
  );
  return res.snapshots;
}

export async function createSnapshot(
  workspaceId: string,
  label: string,
  doc?: TopologyDocument,
): Promise<WorkspaceSnapshot> {
  return apiFetch(`/api/workspaces/${encodeURIComponent(workspaceId)}/snapshots`, {
    method: 'POST',
    body: JSON.stringify({ label, doc }),
  });
}

export async function restoreSnapshot(
  workspaceId: string,
  snapId: string,
): Promise<WorkspaceRecord> {
  return apiFetch(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/snapshots/${encodeURIComponent(snapId)}/restore`,
    { method: 'POST' },
  );
}

export async function deleteSnapshot(workspaceId: string, snapId: string): Promise<void> {
  await apiFetch(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/snapshots/${encodeURIComponent(snapId)}`,
    { method: 'DELETE' },
  );
}
