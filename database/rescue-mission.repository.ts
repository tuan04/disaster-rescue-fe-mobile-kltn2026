import type { RouteResponse } from "@/types/map";
import { getDatabaseAsync } from "./connection";

// Retry local cleanup on the next read if SQLite was busy after server completion.
const pendingCompletions = new Set<string>();
const recentlyFinishedMissions = new Map<string, number>();
let completionVersion = 0;

export function getCompletionVersion() {
  return completionVersion;
}

export function markMissionCompleted(id?: string | null, requestId?: string | null): void {
  const now = Date.now();
  completionVersion++;
  if (id) recentlyFinishedMissions.set(id, now);
  if (requestId) recentlyFinishedMissions.set(requestId, now);
}

export function isMissionRecentlyCompleted(id?: string | null, requestId?: string | null): boolean {
  const now = Date.now();
  const TTL = 60000; // 60s bảo vệ chống xung đột đồng bộ ngầm
  for (const [key, timestamp] of recentlyFinishedMissions.entries()) {
    if (now - timestamp > TTL) {
      recentlyFinishedMissions.delete(key);
    }
  }
  return (
    (Boolean(id) && recentlyFinishedMissions.has(id!)) ||
    (Boolean(requestId) && recentlyFinishedMissions.has(requestId!))
  );
}

async function deleteCompletedMission(id: string): Promise<void> {
  const db = await getDatabaseAsync();
  await db.runAsync("DELETE FROM active_rescue_mission WHERE id = ? OR request_id = ?", id, id);
  pendingCompletions.delete(id);
}

export function removeCompletedMission(id: string, requestId?: string): Promise<void> {
  markMissionCompleted(id, requestId);
  pendingCompletions.add(id);
  if (requestId) pendingCompletions.add(requestId);
  return deleteCompletedMission(id);
}

export interface ActiveMissionEntity {
  id: string;
  request_id: string;
  campaign_team_id: string | null;
  target_latitude: number;
  target_longitude: number;
  address: string | null;
  reporter_phone: string | null;
  route_json: string | null; // JSON string of RouteResponse
  started_at: number;
  updated_at: number;
}

export interface ActiveMissionParsed extends Omit<
  ActiveMissionEntity,
  "route_json"
> {
  route: RouteResponse | null;
}

export interface SaveActiveMissionInput {
  id: string;
  requestId: string;
  campaignTeamId: string | null;
  targetLatitude: number;
  targetLongitude: number;
  address?: string | null;
  reporterPhone?: string | null;
  routeData?: RouteResponse | null;
}

/**
 * Lưu ca cứu hộ đang thực hiện và lộ trình dẫn đường vào SQLite
 */
export async function saveActiveMission(
  input: SaveActiveMissionInput,
  previousMissionId?: string | null,
  expectedCompletionVersion?: number,
): Promise<ActiveMissionParsed | null> {
  const db = await getDatabaseAsync();
  if (expectedCompletionVersion !== undefined && expectedCompletionVersion !== completionVersion) {
    return null;
  }

  // Nếu là thao tác nhận ca mới chủ động (không phải sync nền), xóa cờ vừa kết thúc cũ
  // để tránh trường hợp hủy rồi nhận lại cùng 1 SOS bị sync xóa nhầm.
  if (previousMissionId === undefined) {
    recentlyFinishedMissions.delete(input.id);
    recentlyFinishedMissions.delete(input.requestId);
    pendingCompletions.delete(input.id);
    pendingCompletions.delete(input.requestId);
  }

  const now = Date.now();
  const routeJson = input.routeData ? JSON.stringify(input.routeData) : null;
  // During server recovery a new acceptance can be saved while details are loading.
  const guard = previousMissionId === undefined ? "" :
    "WHERE (SELECT id FROM active_rescue_mission ORDER BY updated_at DESC LIMIT 1) IS ?";

  await db.runAsync(
    `INSERT OR REPLACE INTO active_rescue_mission (
      id, request_id, campaign_team_id,
      target_latitude, target_longitude, address,
      reporter_phone, route_json, started_at, updated_at
    ) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ? ${guard}`,
    [
      input.id,
      input.requestId,
      input.campaignTeamId,
      input.targetLatitude,
      input.targetLongitude,
      input.address || null,
      input.reporterPhone || null,
      routeJson,
      now,
      now,
      ...(previousMissionId === undefined ? [] : [previousMissionId]),
    ],
  );

  return {
    id: input.id,
    request_id: input.requestId,
    campaign_team_id: input.campaignTeamId,
    target_latitude: input.targetLatitude,
    target_longitude: input.targetLongitude,
    address: input.address || null,
    reporter_phone: input.reporterPhone || null,
    route: input.routeData ?? null,
    started_at: now,
    updated_at: now,
  };
}

/**
 * Lấy ca cứu hộ đang hoạt động từ SQLite
 */
export async function getActiveMission(): Promise<ActiveMissionParsed | null> {
  for (const id of pendingCompletions) await deleteCompletedMission(id);
  const db = await getDatabaseAsync();
  const row = await db.getFirstAsync<ActiveMissionEntity>(
    `SELECT * FROM active_rescue_mission ORDER BY updated_at DESC LIMIT 1`,
  );

  if (!row) {
    return null;
  }

  let route: RouteResponse | null = null;
  if (row.route_json) {
    try {
      route = JSON.parse(row.route_json);
    } catch (e) {
      console.warn(
        "[SQLite] Failed to parse route_json from active_rescue_mission",
        e,
      );
    }
  }

  return {
    ...row,
    route,
  };
}

/**
 * Xóa hoặc đánh dấu hoàn tất ca cứu hộ hiện tại trong SQLite
 */
export async function clearActiveMission(): Promise<void> {
  completionVersion++;
  pendingCompletions.clear();
  const db = await getDatabaseAsync();
  await db.runAsync(`DELETE FROM active_rescue_mission`);
}

// A delayed reroute must not recreate a completed mission or overwrite a newer route.
export async function updateMissionRoute(id: string, updatedAt: number, route: RouteResponse): Promise<boolean> {
  const db = await getDatabaseAsync();
  const result = await db.runAsync(
    `UPDATE active_rescue_mission SET route_json = ?, updated_at = ?
     WHERE id = ? AND updated_at = ?
       AND id = (SELECT id FROM active_rescue_mission ORDER BY updated_at DESC LIMIT 1)`,
    JSON.stringify(route), Math.max(Date.now(), updatedAt + 1), id, updatedAt,
  );
  return result.changes > 0;
}

export async function clearSyncedMission(mission: ActiveMissionParsed): Promise<void> {
  const db = await getDatabaseAsync();
  await db.runAsync(
    `DELETE FROM active_rescue_mission
     WHERE id = ? AND campaign_team_id IS ? AND updated_at = ?`,
    mission.id, mission.campaign_team_id, mission.updated_at,
  );
}

export async function setLegacyMissionTeam(assignmentId: string, teamId: string): Promise<void> {
  const db = await getDatabaseAsync();
  await db.runAsync(
    "UPDATE active_rescue_mission SET campaign_team_id = ? WHERE id = ? AND campaign_team_id IS NULL",
    teamId, assignmentId,
  );
}
