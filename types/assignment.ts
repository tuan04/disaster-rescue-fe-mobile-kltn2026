export type AssignmentStatus =
  | "ASSIGNED"
  | "ACCEPTED"
  | "REJECTED"
  | "COMPLETED"
  | "CANCELED";

export interface AssignmentRes {
  id: string;
  requestId: string;
  campaignTeamId: string;
  assignedTeamName: string;
  leaderName?: string;
  leaderPhone: string;
  status: AssignmentStatus;
  assignedAt?: string;
  respondedAt?: string;
  completedAt?: string;
  notes?: string;
}

export interface AcceptRescuePayload {
  notes?: string;
}

export interface TeamLocationPayload {
  teamId: string;
  latitude: number;
  longitude: number;
  speed: number;
  heading: number;
  recordedAt?: string;
}

export interface UpdateTeamLocationRequest {
  latitude: number;
  longitude: number;
  speed?: number | null;
  heading?: number | null;
}

export type EmergencyLevel = "LOW" | "MEDIUM" | "HIGH";

export interface TeamRescueStatistics {
  totalCompletedCases: number;
  totalCanceledCases: number;
  totalRejectedCases: number;
  totalDistanceMeters: number;
  averageDurationMinutes: number | null;
}

export interface TeamAssignmentHistoryItem {
  assignmentId: string;
  requestCode: string | null;
  status: AssignmentStatus;
  emergencyLevel: EmergencyLevel | null;
  address: string | null;
  content: string | null;
  reporterPhone: string | null;
  targetLatitude: number | null;
  targetLongitude: number | null;
  distanceMeters: number;
  durationMinutes: number | null;
  assignedAt: string | null;
  respondedAt: string | null;
  completedAt: string | null;
  notes: string | null;
}

export interface AssignmentTrack {
  assignmentId: string;
  requestCode: string | null;
  targetLatitude: number | null;
  targetLongitude: number | null;
  targetAddress: string | null;
  totalDistanceMeters: number;
  startedAt: string | null;
  endedAt: string | null;
  coordinates: [number, number][];
}
