export type ItemUnit = "THUNG" | "HOP" | "BAO" | "LIT" | "CAI" | "LOC" | "KG";

export const itemUnitLabels: Record<ItemUnit, string> = {
  THUNG: "Thùng",
  HOP: "Hộp",
  BAO: "Bao",
  LIT: "Lít",
  CAI: "Cái / Chiếc",
  LOC: "Lốc",
  KG: "Kilogram",
};

export const itemUnitList: { value: ItemUnit; label: string }[] = [
  { value: "CAI", label: "Cái / Chiếc" },
  { value: "THUNG", label: "Thùng" },
  { value: "HOP", label: "Hộp" },
  { value: "BAO", label: "Bao" },
  { value: "LIT", label: "Lít" },
  { value: "LOC", label: "Lốc" },
  { value: "KG", label: "Kilogram" },
];

export interface ItemResponse {
  id: string;
  name: string;
  imageUrl?: string | null;
  unit: ItemUnit;
  isDeleted: boolean;
  createdAt: string;
  modifiedAt: string;
}

export interface ItemFilterParams {
  keyword?: string;
  page?: number;
  size?: number;
}
