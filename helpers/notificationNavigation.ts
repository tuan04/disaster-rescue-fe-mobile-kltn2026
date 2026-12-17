import type { NotificationItem } from "@/types/notification";
import { router } from "expo-router";

/**
 * Chuẩn hóa loại thông báo hiệu lực.
 * Với `MAP_POINT_CREATED`, backend dùng chung 1 type cho HAZARD / SAFE_ZONE / WARE_HOUSE
 * nên cần suy ra đúng phân loại dựa vào title/content.
 */
export function resolveEffectiveNotificationType(
  item: Pick<NotificationItem, "type" | "title" | "content">,
): string {
  const typeUpper = (item.type || "").toUpperCase();

  if (typeUpper === "MAP_POINT_CREATED") {
    const text = `${item.title || ""} ${item.content || ""}`.toLowerCase();
    if (text.includes("nguy hiểm") || text.includes("hazard")) {
      return "HAZARD";
    }
    if (text.includes("an toàn") || text.includes("safe")) {
      return "SAFE_ZONE";
    }
    if (text.includes("kho cứu trợ") || text.includes("kho") || text.includes("ware")) {
      return "WARE_HOUSE";
    }
  }

  return typeUpper;
}

export interface NotificationNavigationOptions {
  activeMissionRequestId?: string | null;
}

/**
 * Điều hướng tới đúng màn hình tương ứng khi người dùng nhấn vào thông báo.
 */
export function navigateFromNotification(
  item: Pick<NotificationItem, "type" | "title" | "content" | "referenceId">,
  options?: NotificationNavigationOptions,
): void {
  const effectiveType = resolveEffectiveNotificationType(item);
  const refId = item.referenceId;

  if (effectiveType === "RESCUE_ASSIGNED") {
    router.push({
      pathname: "/(pages)/pending-assignments",
      params: refId ? { requestId: refId } : undefined,
    });
    return;
  }

  if (effectiveType === "RESCUE_ACCEPTED") {
    if (
      options?.activeMissionRequestId &&
      (!refId || options.activeMissionRequestId === refId)
    ) {
      router.push("/(pages)/mission-navigation");
      return;
    }
    router.push({
      pathname: "/(pages)/sos-point",
      params: refId ? { pointId: refId } : undefined,
    });
    return;
  }

  if (effectiveType.includes("SOS") || effectiveType.includes("RESCUE")) {
    router.push({
      pathname: "/(pages)/sos-point",
      params: refId ? { pointId: refId } : undefined,
    });
    return;
  }

  if (effectiveType === "TEAM_INVITED" || effectiveType === "TEAM_JOIN_REQUESTED") {
    router.push("/(pages)/team-invitations");
    return;
  }

  if (effectiveType === "TEAM_INVENTORY_ALLOCATED") {
    router.push({
      pathname: "/(pages)/team-inventory",
      params: refId ? { teamId: refId } : undefined,
    });
    return;
  }

  if (effectiveType.startsWith("TEAM_")) {
    router.push("/(pages)/rescue-team");
    return;
  }

  if (effectiveType.includes("HAZARD")) {
    router.push({
      pathname: "/(pages)/hazard-point",
      params: refId ? { pointId: refId } : undefined,
    });
    return;
  }

  if (effectiveType.includes("SAFE")) {
    router.push({
      pathname: "/(pages)/safe-point",
      params: refId ? { pointId: refId } : undefined,
    });
    return;
  }

  if (effectiveType.includes("WARE")) {
    router.push({
      pathname: "/(pages)/warehouse-point",
      params: refId ? { pointId: refId } : undefined,
    });
    return;
  }

  router.push("/(app)/map");
}
