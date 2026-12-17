import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import ScreenContainer from "@/components/common/ScreenContainer";
import TextLink from "@/components/common/TextLink";
import { saveTokens } from "@/helpers/secureStore";
import { sosQueryKeys } from "@/hooks/queries/useSOSQueries";
import { userQueryKeys } from "@/hooks/queries/useUserQueries";
import { loginAccount } from "@/services/auth.service";
import { handleAuthLoginSOSSync } from "@/services/sos-sync.service";
import type { AppDispatch } from "@/store";
import { login, setProfile } from "@/store/authSlice";
import { clearNotifications } from "@/store/notificationSlice";
import type { LoginFormValues } from "@/types/auth";
import { getMyProfile } from "@/services/user.service";
import { loginSchema } from "@/validations/registerValidation";
import { yupResolver } from "@hookform/resolvers/yup";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useForm } from "react-hook-form";
import { Image, Pressable, Text, View } from "react-native";
import Toast from "react-native-toast-message";
import { useDispatch } from "react-redux";

const appLogo = require("@/assets/images/vung_an_toan_logo.png");

export default function LoginScreen() {
  const dispatch = useDispatch<AppDispatch>();
  const queryClient = useQueryClient();

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: yupResolver(loginSchema),
    defaultValues: {
      phoneNumber: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const response = await loginAccount({
        phoneNumber: values.phoneNumber.trim(),
        password: values.password,
      });

      await saveTokens(response.data.accessToken, response.data.refreshToken);
      queryClient.clear();
      dispatch(clearNotifications());
      dispatch(login(response.data.userInfoResponse));

      await handleAuthLoginSOSSync();
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.all });
      queryClient.invalidateQueries({ queryKey: sosQueryKeys.activeSynced });

      try {
        const profileRes = await getMyProfile();
        if (profileRes.success && profileRes.data) {
          dispatch(setProfile(profileRes.data));
          queryClient.setQueryData(userQueryKeys.profile, profileRes.data);
        }
      } catch (profileError) {
        console.warn("Could not fetch full profile on login:", profileError);
      }

      Toast.show({
        type: "success",
        text1: "Đăng nhập thành công",
        text2: `Chào mừng ${response.data.userInfoResponse.fullName || "bạn"}!`,
      });

      router.replace("/(app)");
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "Đăng nhập thất bại",
        text2:
          error instanceof Error
            ? error.message
            : "Đã xảy ra lỗi, vui lòng thử lại.",
      });
    }
  };

  return (
    <ScreenContainer scrollable keyboardAware>
      <View className="flex-1 justify-center py-6">
        <View className="mb-6 items-center">
          <View className="h-32 w-32 overflow-hidden rounded-full">
            <Image
              source={appLogo}
              className="h-full w-full"
              resizeMode="cover"
            />
          </View>
        </View>

        <Text className="text-2xl font-bold text-text">Đăng nhập</Text>
        <Text className="mt-2 text-text-muted">
          Nhập số điện thoại và mật khẩu để tiếp tục.
        </Text>

        <View className="mt-4">
          <FormInput
            control={control}
            name="phoneNumber"
            icon="phone"
            error={errors.phoneNumber?.message}
            keyboardType="phone-pad"
            placeholder="Nhập số điện thoại"
          />
          <FormInput
            control={control}
            name="password"
            icon="lock-outline"
            error={errors.password?.message}
            secureTextEntry
            placeholder="Nhập mật khẩu"
          />
        </View>

        <TextLink
          title="Quên mật khẩu?"
          align="right"
          onPress={() => router.push("/(auth)/forgot-password")}
          className="mt-3 mb-3"
        />

        <Button
          title={isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
          loading={isSubmitting}
          onPress={handleSubmit(onSubmit)}
        />

        <TextLink
          text="Chưa có tài khoản?"
          title="Đăng ký"
          onPress={() => router.push("/(auth)/register")}
          className="mt-6"
        />

        <View className="my-6 flex-row items-center">
          <View className="h-[1px] flex-1 bg-slate-200 dark:bg-slate-700" />
          <Text className="mx-3 text-xs font-medium text-text-muted">Hoặc</Text>
          <View className="h-[1px] flex-1 bg-slate-200 dark:bg-slate-700" />
        </View>

        <View className="items-center">
          <Pressable
            onPress={() => router.replace("/(app)")}
            className="items-center active:opacity-75"
          >
            <View className="h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <Ionicons name="person-outline" size={22} color="#64748b" />
            </View>
            <Text className="mt-2 text-xs font-medium text-text-muted">
              Sử dụng với tư cách khách
            </Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}
