import { HazardType } from "@/types/map";
import * as yup from "yup";

export const hazardReportSchema = yup.object({
  hazardType: yup
    .mixed<HazardType>()
    .oneOf(
      ["FLOOD_DEEP", "LANDSLIDE", "FALLEN_TREE", "POWER_LINE_DOWN"],
      "Vui lòng chọn loại hiểm họa",
    )
    .required("Vui lòng chọn loại hiểm họa"),
  reporterPhone: yup
    .string()
    .trim()
    .required("Vui lòng nhập số điện thoại liên hệ")
    .matches(
      /^0\d{9}$/,
      "Số điện thoại không hợp lệ (gồm 10 chữ số bắt đầu bằng 0)",
    ),
  address: yup.string().optional(),
  latitude: yup
    .number()
    .typeError("Tọa độ vĩ độ không hợp lệ")
    .required("Vui lòng xác định vị trí hiểm họa")
    .test(
      "non-zero-lat",
      "Vui lòng xác định vị trí hợp lệ qua GPS hoặc tìm kiếm",
      (value) => value !== undefined && value !== null && value !== 0,
    ),
  longitude: yup
    .number()
    .typeError("Tọa độ kinh độ không hợp lệ")
    .required("Vui lòng xác định vị trí hiểm họa")
    .test(
      "non-zero-lng",
      "Vui lòng xác định vị trí hợp lệ qua GPS hoặc tìm kiếm",
      (value) => value !== undefined && value !== null && value !== 0,
    ),
  description: yup
    .string()
    .max(1000, "Mô tả tình trạng tối đa 1000 ký tự")
    .optional(),
  radiusMeters: yup
    .number()
    .transform((value, originalValue) => {
      if (originalValue === "" || originalValue === null || originalValue === undefined) {
        return undefined;
      }
      return Number.isNaN(value) ? NaN : value;
    })
    .typeError("Bán kính phải là số nguyên (10 - 1000m)")
    .integer("Bán kính phải là số nguyên (mét)")
    .min(10, "Bán kính tối thiểu là 10m")
    .max(1000, "Bán kính tối đa là 1000m")
    .optional(),
});

export type HazardReportFormValues = yup.InferType<typeof hazardReportSchema>;
