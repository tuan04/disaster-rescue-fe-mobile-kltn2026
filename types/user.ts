import type { Sex, UserRole } from "./auth";

export type RoleInTeam = "LEADER" | "MEMBER";
export type VerifiedStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface VolunteerProfileResponse {
  cccdNumber?: string;
  teamId?: string | null;
  teamName?: string | null;
  description?: string | null;
  currentRoleInTeam?: RoleInTeam | null;
  verifiedStatus?: VerifiedStatus | null;
}

export interface UserProfileResponse {
  id: string;
  fullName: string;
  phone: string;
  sex?: Sex | null;
  avatarUrl?: string | null;
  role: UserRole;
  birthDate?: string | null;
  volunteerProfile?: VolunteerProfileResponse | null;
}

export interface AvatarFile {
  uri: string;
  name?: string;
  type?: string;
  size?: number;
}

export interface UpdateMyProfileRequest {
  fullName?: string;
  sex?: Sex | null;
  birthDate?: string | null;
  avatar?: AvatarFile | null;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface RescuerCccdFile {
  uri: string;
  name?: string;
  type?: string;
  size?: number;
}

export interface UpgradeRescuerRequest {
  id: string;
  file?: RescuerCccdFile;
  CCCD?: string;
}

export interface UpgradeRescuerFormValues {
  id: string;
  CCCD?: string;
}

export interface UserListResponse {
  id: string;
  phone: string;
  fullName: string;
  avatarUrl?: string | null;
  role: string;
  cccdNumber?: string | null;
  currentRoleInTeam?: string | null;
  teamId?: string | null;
  teamName?: string | null;
  verifiedStatus?: VerifiedStatus | null;
  isValidated: boolean;
  isDeleted: boolean;
  createdAt?: string;
}

