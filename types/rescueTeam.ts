export type CampaignStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";

export type TeamStatus = "READY" | "BUSY" | "OFFLINE" | "DISBANDED";

export type TeamApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type MemberRole = "LEADER" | "MEDIC" | "DRIVER" | "MEMBER";

export type MembershipType = "REGISTERED" | "GUEST";

export type MembershipStatus =
  | "INVITED"
  | "REQUESTED"
  | "ACCEPTED"
  | "DECLINED"
  | "CANCELLED";

export interface CampaignResponse {
  id: string;
  name: string;
  startDate?: string;
  endDate?: string;
  status: CampaignStatus;
}

export interface CreateTeamByLeaderRequest {
  campaignId: string;
  teamName: string;
  vehicles?: string[];
}

export interface UpdateTeamProfileRequest {
  teamName?: string;
  vehicles?: string[];
  image?: {
    uri: string;
    name?: string;
    type?: string;
  } | null;
}

export interface TeamResponse {
  id: string;
  campaignId: string;
  campaignName?: string;
  status: TeamStatus;
  createdAt: string;
  vehicles: string[];
  teamName: string;
  imageUrl?: string | null;
  leaderId: string;
  leaderName?: string;
  leaderPhone?: string;
  approvalStatus: TeamApprovalStatus;
  requestedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface TeamSummaryResponse {
  id: string;
  teamName: string;
  imageUrl?: string | null;
  leaderName?: string;
  leaderPhone?: string;
  vehicles: string[];
  campaignName?: string;
}

export interface MemberResponse {
  id: string;
  memberId: string;
  fullName: string;
  phone: string;
  roleInTeam: MemberRole;
  membershipStatus: MembershipStatus;
  membershipType: MembershipType;
  sex?: string;
  avatarUrl?: string;
  createdAt: string;
  modifiedAt?: string;
}

export interface UpdateTeamRequest {
  teamName?: string;
  vehicles?: string[];
}

export interface UpdateTeamProfileRequest {
  teamName?: string;
  vehicles?: string[];
  image?: {
    uri: string;
    name?: string;
    type?: string;
  } | null;
}

export interface TransferLeaderRequest {
  newLeaderId: string;
}

export interface UpdateTeamStatusRequest {
  status: "READY" | "OFFLINE";
}

export type SexEnum = "MALE" | "FEMALE" | "OTHER";

export interface AddMemberRequest {
  memberId?: string;
  fullName?: string;
  phone?: string;
  roleInTeam: "MEDIC" | "MEMBER" | "DRIVER";
  sex?: SexEnum;
}

export interface AddMembersRequest {
  members: AddMemberRequest[];
}

export interface JoinTeamRequest {
  roleInTeam?: MemberRole;
}

export interface TeamInvitationResponse {
  membershipId: string;
  teamId: string;
  teamName: string;
  campaignId?: string;
  campaignName?: string;
  leaderName?: string;
  leaderPhone?: string;
  roleInTeam: MemberRole;
  membershipStatus?: MembershipStatus;
  createdAt: string;
  avatarUrl?: string | null;
}

export interface VehicleOption {
  label: string;
  value: string;
}

export const COMMON_RESCUE_VEHICLES: VehicleOption[] = [
  { label: "Ca nô", value: "CANOE" },
  { label: "Thuyền cứu sinh", value: "BOAT" },
  { label: "Xe bán tải", value: "PICKUP_TRUCK" },
  { label: "Xe tải", value: "TRUCK" },
  { label: "Xe cứu thương", value: "AMBULANCE" },
  { label: "Mô tô nước", value: "JET_SKI" },
];

