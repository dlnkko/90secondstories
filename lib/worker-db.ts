import { nowIso } from "./ids";
import { normalizeProject } from "./store";
import { createClient, databaseReady } from "./supabase/server";
import type { Project } from "./types";

export function workerEnabled() {
  return databaseReady();
}

// Every film being made, including the ones another run holds right now.
export async function activeProjectIds(): Promise<string[]> {
  const { data, error } = await (await createClient()).rpc("worker_active");
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data.map(String) : [];
}

// Stories whose preview is still being prepared.
export async function planningProjectIds(): Promise<string[]> {
  if (!databaseReady()) return [];
  const { data, error } = await (await createClient())
    .from("projects")
    .select("id")
    .not("payload->>planStage", "is", null)
    .order("created_at")
    .limit(20);
  if (error) throw new Error(error.message);
  return data.map((row) => String(row.id));
}

// Returns null while another invocation holds the lease.
export async function claimProject(id: string, leaseSeconds: number): Promise<Project | null> {
  const { data, error } = await (await createClient()).rpc("worker_claim", { p_id: id, p_seconds: leaseSeconds });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object") return null;
  return normalizeProject(data as Project);
}

export async function saveClaimedProject(project: Project, leaseSeconds: number) {
  normalizeProject(project);
  project.updatedAt = nowIso();
  const { error } = await (await createClient()).rpc("worker_save", {
    p_id: project.id,
    p_payload: project,
    p_lease_seconds: leaseSeconds,
  });
  if (error) throw new Error(error.message);
}
