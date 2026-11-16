import {
  changePassword,
  getMyProfile,
  updateMyProfile,
} from "@/services/user.service";
import { setProfile } from "@/store/authSlice";
import type {
  ChangePasswordRequest,
  UpdateMyProfileRequest,
  UserProfileResponse,
} from "@/types/user";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { useDispatch } from "react-redux";

export const userQueryKeys = {
  all: ["user"] as const,
  profile: ["user", "profile"] as const,
};

export function useMyProfileQuery(
  enabled = true,
  options?: Partial<UseQueryOptions<UserProfileResponse>>,
) {
  const dispatch = useDispatch();

  return useQuery<UserProfileResponse>({
    queryKey: userQueryKeys.profile,
    queryFn: async () => {
      const res = await getMyProfile();
      if (res.data) {
        dispatch(setProfile(res.data));
      }
      return res.data;
    },
    enabled,
    staleTime: 1000 * 60 * 5, // 5 phút
    ...options,
  });
}

export function useUpdateMyProfileMutation(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();
  const dispatch = useDispatch();

  return useMutation({
    mutationFn: (payload: UpdateMyProfileRequest) => updateMyProfile(payload),
    onSuccess: (res) => {
      if (res.data) {
        queryClient.setQueryData(userQueryKeys.profile, res.data);
        dispatch(setProfile(res.data));
      }
      queryClient.invalidateQueries({ queryKey: userQueryKeys.profile });
      Toast.show({
        type: "success",
        text1: "Thành công",
        text2: "Cập nhật thông tin cá nhân thành công!",
      });
      onSuccessCallback?.();
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Có lỗi xảy ra khi cập nhật thông tin.";
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: msg,
      });
    },
  });
}

export function useChangePasswordMutation(onSuccessCallback?: () => void) {
  return useMutation({
    mutationFn: (payload: ChangePasswordRequest) => changePassword(payload),
    onSuccess: (res) => {
      Toast.show({
        type: "success",
        text1: "Thành công",
        text2: res?.message || "Đổi mật khẩu thành công!",
      });
      onSuccessCallback?.();
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Có lỗi xảy ra khi đổi mật khẩu.";
      Toast.show({
        type: "error",
        text1: "Đổi mật khẩu thất bại",
        text2: msg,
      });
    },
  });
}

