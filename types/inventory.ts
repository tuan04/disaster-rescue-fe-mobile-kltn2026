import type { ItemUnit } from "./item";

export interface TeamMobileInventoryResponse {
  id: string;
  campaignTeamId: string;
  teamName?: string;
  itemId: string;
  itemName: string;
  itemImageUrl?: string | null;
  itemUnit: ItemUnit;
  currentQuantity: number;
  isDeleted: boolean;
  createdAt: string;
  modifiedAt: string;
}

export interface TeamItemImportRequest {
  itemId: string;
  currentQuantity: number;
}

export interface CreateTeamMobileInventoryRequest {
  campaignTeamId: string;
  items: TeamItemImportRequest[];
}

export interface UpdateTeamMobileInventoryRequest {
  id: string;
  currentQuantity: number;
  isDeleted?: boolean;
}
