import type { MemberRole, SexEnum } from "@/types/rescueTeam";
import { Ionicons } from "@expo/vector-icons";

export const VEHICLE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  CANOE: "boat-outline",
  BOAT: "boat-outline",
  PICKUP_TRUCK: "car-outline",
  TRUCK: "car-outline",
  AMBULANCE: "medkit-outline",
  JET_SKI: "water-outline",
};

/**
 * Bản đồ hiển thị tên tiếng Việt cho từng vai trò trong đội cứu hộ
 */
export const ROLE_LABEL_MAP: Record<MemberRole, string> = {
  LEADER: "Đội trưởng",
  MEDIC: "Hỗ trợ y tế",
  DRIVER: "Tài xế",
  MEMBER: "Người cứu hộ",
};

/**
 * Hàm tiện ích lấy nhãn vai trò an toàn
 */
export const getRoleLabel = (role?: MemberRole | string): string => {
  if (!role) return "";
  return ROLE_LABEL_MAP[role as MemberRole] || role;
};

/**
 * Các vai trò có thể chỉ định khi thêm thành viên mới
 */
export type TeamAssignableRole = "MEMBER" | "MEDIC" | "DRIVER";

export const ROLE_OPTIONS: { value: TeamAssignableRole; label: string }[] = [
  { value: "MEMBER", label: "Người cứu hộ" },
  { value: "MEDIC", label: "Hỗ trợ y tế" },
  { value: "DRIVER", label: "Tài xế" },
];

/**
 * Danh sách lựa chọn giới tính
 */
export const GENDERS: { value: SexEnum; label: string }[] = [
  { value: "MALE", label: "Nam" },
  { value: "FEMALE", label: "Nữ" },
  { value: "OTHER", label: "Khác" },
];
