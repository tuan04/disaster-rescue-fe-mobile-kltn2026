import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import { useAppTheme } from "@/constants/theme";
import { formatRouteDistance } from "@/helpers/route";
import type {
  AssignmentStatus,
  EmergencyLevel,
  TeamAssignmentHistoryItem,
} from "@/types/assignment";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";

const STATUS_BADGE: Record<
  AssignmentStatus,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  COMPLETED: { label: "Hoàn thành", variant: "success" },
  CANCELED: { label: "Đã hủy", variant: "danger" },
  REJECTED: { label: "Từ chối", variant: "neutral" },
  ACCEPTED: { label: "Đang xử lý", variant: "warning" },
  ASSIGNED: { label: "Chờ tiếp nhận", variant: "neutral" },
};

const EMERGENCY_BADGE: Record<
  EmergencyLevel,
  { label: string; variant: "danger" | "warning" | "neutral" }
> = {
  HIGH: { label: "Khẩn cấp cao", variant: "danger" },
  MEDIUM: { label: "Trung bình", variant: "warning" },
  LOW: { label: "Thấp", variant: "neutral" },
};

export function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return "--";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "--";
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  const mo = String(parsed.getMonth() + 1).padStart(2, "0");
  return `${hh}:${mm} ${dd}/${mo}`;
}

export interface TeamRescueHistoryCardProps {
  item: TeamAssignmentHistoryItem;
  onViewTrack: (item: TeamAssignmentHistoryItem) => void;
}

const TeamRescueHistoryCard = React.memo<TeamRescueHistoryCardProps>(
  ({ item, onViewTrack }) => {
    const theme = useAppTheme();

    const statusMeta = STATUS_BADGE[item.status] ?? {
      label: item.status,
      variant: "neutral" as const,
    };
    const emergencyMeta = item.emergencyLevel
      ? EMERGENCY_BADGE[item.emergencyLevel]
      : null;
    const timeStart = formatDateTimeShort(item.respondedAt || item.assignedAt);
    const timeEnd = formatDateTimeShort(item.completedAt);
    const notesText = item.notes?.replace(/\s+/g, " ").trim();
    const noteLabel =
      item.status === "CANCELED"
        ? "Lý do hủy"
        : item.status === "REJECTED"
          ? "Lý do từ chối"
          : "Ghi chú";

    return (
      <View className="py-3.5 gap-2.5">
        {/* Badges */}
        <View className="flex-row items-center gap-1.5 flex-wrap">
          {emergencyMeta ? (
            <Badge
              label={emergencyMeta.label}
              variant={emergencyMeta.variant}
              size="sm"
            />
          ) : null}
          <Badge
            label={statusMeta.label}
            variant={statusMeta.variant}
            size="sm"
          />
        </View>

        {/* Địa chỉ 100% trên một dòng */}
        <View className="w-full flex-row items-center gap-1.5">
          <Ionicons
            name="location-outline"
            size={15}
            color={theme.colors.primary}
          />
          <Text
            className="text-sm font-semibold text-text flex-1"
            numberOfLines={1}
          >
            {item.address?.trim() || "Chưa có địa chỉ"}
          </Text>
        </View>

        {/* Ghi chú xử lý / lý do hủy */}
        {notesText ? (
          <View
            style={{
              backgroundColor: `${theme.colors.primary}15`,
              borderColor: `${theme.colors.primary}30`,
            }}
            className="rounded-lg border px-2.5 py-1.5"
          >
            <Text className="text-xs text-primary">
              <Text className="font-semibold">{noteLabel}: </Text>
              {notesText}
            </Text>
          </View>
        ) : null}

        {/* Thời gian & Quãng đường */}
        <View className="pt-1 flex-row items-center justify-between gap-2">
          <View className="flex-1">
            {item.completedAt ? (
              <View className="flex-row items-center gap-1 flex-wrap">
                <Text className="text-[11px] text-text-muted">{timeStart}</Text>
                <Ionicons
                  name="arrow-forward"
                  size={11}
                  color={theme.colors.textMuted}
                />
                <Text className="text-[11px] text-text-muted">
                  {timeEnd}
                  {item.durationMinutes != null
                    ? ` (${item.durationMinutes} phút)`
                    : ""}
                </Text>
              </View>
            ) : (
              <Text className="text-[11px] text-text-muted">
                Tiếp nhận: {timeStart}
                {item.durationMinutes != null
                  ? ` (${item.durationMinutes} phút)`
                  : ""}
              </Text>
            )}
          </View>
          <View className="flex-row items-center gap-1">
            <Ionicons
              name="navigate-outline"
              size={12}
              color={theme.colors.secondary}
            />
            <Text className="text-xs font-bold text-text">
              {formatRouteDistance(item.distanceMeters)}
            </Text>
          </View>
        </View>

        {/* Action: Xem hành trình bên phải */}
        {item.status !== "REJECTED" ? (
          <View className="flex-row items-center justify-end pt-0.5">
            <Button
              title="Xem hành trình"
              variant="danger"
              size="sm"
              onPress={() => onViewTrack(item)}
              icon={({ size, color }) => (
                <Ionicons name="map-outline" size={size} color={color} />
              )}
            />
          </View>
        ) : null}
      </View>
    );
  },
);

TeamRescueHistoryCard.displayName = "TeamRescueHistoryCard";

export default TeamRescueHistoryCard;
