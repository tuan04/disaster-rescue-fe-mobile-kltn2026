import type { SexEnum } from "@/types/rescueTeam";
import * as yup from "yup";

export const VIETNAM_PHONE_REGEX = /^(0|\+84)[35789][0-9]{8}$/;
export const FULL_NAME_REGEX =
  /^[a-zA-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠàáâãèéêìíòóôõùúăđĩũơƯĂẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼỀỀỂưăạảấầẩẫậắằẳẵặẹẻẽềềểỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪễệỉịọỏốồổỗộớờởỡợụủứừỬỮỰỲỴÝỶỸửữựỳỵỷỹ\s]+$/;

export const guestMemberSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .required("Vui lòng nhập họ và tên")
    .min(2, "Họ và tên phải có ít nhất 2 ký tự")
    .max(100, "Họ và tên không được quá 100 ký tự")
    .matches(FULL_NAME_REGEX, "Họ và tên chỉ được chứa chữ cái và khoảng trắng"),
  phone: yup
    .string()
    .trim()
    .required("Vui lòng nhập số điện thoại")
    .matches(
      VIETNAM_PHONE_REGEX,
      "Số điện thoại không đúng định dạng (VD: 0912345678)",
    ),
  sex: yup
    .mixed<SexEnum>()
    .oneOf(["MALE", "FEMALE", "OTHER"], "Giới tính không hợp lệ")
    .required("Vui lòng chọn giới tính"),
  roleInTeam: yup
    .mixed<"MEMBER" | "MEDIC" | "DRIVER">()
    .oneOf(["MEMBER", "MEDIC", "DRIVER"], "Vai trò không hợp lệ")
    .required("Vui lòng chọn vai trò"),
});

export type GuestMemberFormValues = yup.InferType<typeof guestMemberSchema>;
