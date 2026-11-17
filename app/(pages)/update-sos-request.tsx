import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import ReliefSupplySelector from "@/components/sos/ReliefSupplySelector";
import { useAppTheme } from "@/constants/theme";
import { useUpdateSOSMutation } from "@/hooks/queries";
import { Ionicons } from "@expo/vector-icons";
import { yupResolver } from "@hookform/resolvers/yup";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import * as yup from "yup";

// ─── Types & Validation ──────────────────────────────────────────────────────

const VIETNAM_PHONE_REGEX = /^(0[3|5|7|8|9])[0-9]{8}$/;

const updateSOSSchema = yup.object({
  reporterPhone: yup
    .string()
    .required("Vui lòng nhập số điện thoại liên hệ")
    .matches(
      VIETNAM_PHONE_REGEX,
      "Số điện thoại không hợp lệ (gồm 10 số, đầu số 03, 05, 07, 08, 09)",
    ),
  content: yup
    .string()
    .default("")
    .max(1000, "Mô tả tình trạng tối đa 1000 ký tự"),
});

type UpdateSOSFormValues = yup.InferType<typeof updateSOSSchema>;

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function UpdateSOSRequestScreen() {
  const theme = useAppTheme();
  const updateMutation = useUpdateSOSMutation();

  // Nhận params từ router
  const params = useLocalSearchParams<{
    serverId: string;
    localId: string;
    reporterPhone: string;
    content: string;
    address: string;
    latitude: string;
    longitude: string;
    rescueStatus: string;
  }>();

  const serverId = params.serverId ?? "";
  const localId = params.localId ?? "";
  const rescueStatus = params.rescueStatus ?? "PENDING";

  // Nhu yếu phẩm: parse từ content nếu có
  const [selectedSupplies, setSelectedSupplies] = useState<string[]>(() => {
    const raw = params.content ?? "";
    const match = raw.match(/Nhu yếu phẩm cần hỗ trợ: (.+)\./);
    if (match?.[1]) return match[1].split(", ");
    return [];
  });

  const [isSaving, setIsSaving] = useState(false);
  const [isMarkingSafe, setIsMarkingSafe] = useState(false);

  // ─── Form ───────────────────────────────────────────────────────────────
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<UpdateSOSFormValues>({
    resolver: yupResolver(updateSOSSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      reporterPhone: params.reporterPhone ?? "",
      // Lọc bỏ dòng "Nhu yếu phẩm..." khỏi content hiển thị
      content: (params.content ?? "").replace(
        /\n\nNhu yếu phẩm cần hỗ trợ: .+\./,
        "",
      ).trim(),
    },
  });

  const toggleSupply = useCallback((supply: string) => {
    setSelectedSupplies((prev) =>
      prev.includes(supply)
        ? prev.filter((s) => s !== supply)
        : [...prev, supply],
    );
  }, []);

  const handleClearAllSupplies = useCallback(() => {
    setSelectedSupplies([]);
  }, []);

  // ─── Submit cập nhật (Lưu SQLite trước -> Đồng bộ khi có mạng) ──────────
  const onSubmit = async (data: UpdateSOSFormValues) => {
    if (!localId) {
      Toast.show({
        type: "error",
        text1: "Lỗi",
        text2: "Không tìm thấy thông tin ca cứu hộ trên thiết bị.",
      });
      return;
    }

    const userDesc = data.content.trim();
    const suppliesParagraph =
      selectedSupplies.length > 0
        ? `Nhu yếu phẩm cần hỗ trợ: ${selectedSupplies.join(", ")}.`
        : "";
    const finalContent = [userDesc, suppliesParagraph]
      .filter(Boolean)
      .join("\n\n");

    setIsSaving(true);
    try {
      const result = await updateMutation.mutateAsync({
        localId,
        serverId: serverId || null,
        reporterPhone: data.reporterPhone.trim(),
        content: finalContent,
      });

      if (result.mode === "ONLINE") {
        Toast.show({
          type: "success",
          text1: "Cập nhật thành công",
          text2: "Thông tin yêu cầu cứu hộ đã được đồng bộ lên máy chủ.",
          visibilityTime: 4000,
        });
      } else {
        Toast.show({
          type: "info",
          text1: "Đã lưu vào bộ nhớ máy",
          text2:
            "Không có kết nối mạng. Yêu cầu cập nhật đã được lưu an toàn trên máy và sẽ tự động gửi lên hệ thống khi có mạng.",
          visibilityTime: 5000,
        });
      }
      router.back();
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: error?.message ?? "Đã xảy ra lỗi, vui lòng thử lại.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // ─── Báo an toàn (Lưu SQLite trước -> Đồng bộ khi có mạng) ──────────────
  const handleMarkSafe = useCallback(() => {
    Alert.alert(
      "Báo an toàn",
      "Bạn xác nhận bản thân và những người xung quanh đã được đưa đến nơi an toàn?\n\nHành động này sẽ kết thúc yêu cầu cứu hộ.",
      [
        { text: "Chưa", style: "cancel" },
        {
          text: "Xác nhận an toàn",
          style: "default",
          onPress: async () => {
            setIsMarkingSafe(true);
            try {
              const result = await updateMutation.mutateAsync({
                localId,
                serverId: serverId || null,
                status: "SAFE",
              });

              if (result.mode === "ONLINE") {
                Toast.show({
                  type: "success",
                  text1: "🎉 Đã báo an toàn!",
                  text2:
                    "Rất vui khi bạn đã an toàn. Yêu cầu cứu hộ đã được đóng lại trên hệ thống.",
                  visibilityTime: 5000,
                });
              } else {
                Toast.show({
                  type: "info",
                  text1: "Đã ghi nhận an toàn trên máy",
                  text2:
                    "Không có kết nối mạng. Trạng thái an toàn đã được lưu trên máy và sẽ tự động gửi lên máy chủ khi có mạng trở lại.",
                  visibilityTime: 5000,
                });
              }
              router.back();
            } catch (error: any) {
              Toast.show({
                type: "error",
                text1: "Báo an toàn thất bại",
                text2: error?.message ?? "Vui lòng thử lại.",
              });
            } finally {
              setIsMarkingSafe(false);
            }
          },
        },
      ],
      { cancelable: true },
    );
  }, [localId, serverId, updateMutation]);

  const isLoading = isSaving || isMarkingSafe || updateMutation.isPending;
  const isSafeAlready =
    rescueStatus === "SAFE" || rescueStatus === "COMPLETED";

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      <ScreenContainer
        scrollable
        header={
          <Header
            className="mb-2"
            title="Cập nhật yêu cầu cứu hộ"
            subtitle="Chỉnh sửa thông tin để đội cứu hộ hỗ trợ tốt hơn"
            onBackPress={() => router.back()}
          />
        }
      >

        {/* ── Trạng thái hiện tại ── */}
        {isSafeAlready && (
          <View className="mb-4 flex-row items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60">
            <Ionicons
              name="checkmark-circle"
              size={18}
              color="#059669"
            />
            <Text className="flex-1 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              Yêu cầu này đã được đánh dấu an toàn.
            </Text>
          </View>
        )}

        {/* ── Báo an toàn ── */}
        {!isSafeAlready && (
          <View className="mb-5 p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40">
            <View className="flex-row items-start gap-2.5 mb-3">
              <Ionicons
                name="shield-checkmark"
                size={18}
                color="#059669"
                style={{ marginTop: 1 }}
              />
              <View className="flex-1">
                <Text className="text-sm font-bold text-emerald-800 dark:text-emerald-200 mb-0.5">
                  Bạn đã an toàn?
                </Text>
                <Text className="text-xs leading-4 text-emerald-700 dark:text-emerald-300">
                  Nhấn nút bên dưới để thông báo cho đội cứu hộ biết bạn đã
                  được đưa đến nơi an toàn và kết thúc yêu cầu cứu hộ.
                </Text>
              </View>
            </View>
            <Button
              title={isMarkingSafe ? "Đang xử lý..." : "TÔI ĐÃ AN TOÀN"}
              variant="outline"
              loading={isMarkingSafe}
              disabled={isLoading}
              onPress={handleMarkSafe}
              className="border-emerald-500 dark:border-emerald-600"
            />
          </View>
        )}

        {/* ── Divider ── */}
        {!isSafeAlready && (
          <View className="flex-row items-center gap-3 mb-4">
            <View className="flex-1 h-px bg-gray-200 dark:bg-gray-700" />
            <Text className="text-xs text-textMuted font-medium">
              hoặc cập nhật thông tin
            </Text>
            <View className="flex-1 h-px bg-gray-200 dark:bg-gray-700" />
          </View>
        )}

        {/* ── Số điện thoại ── */}
        <FormInput
          control={control}
          name="reporterPhone"
          label="Số điện thoại liên hệ"
          icon="phone"
          keyboardType="phone-pad"
          maxLength={11}
          editable={!isLoading && !isSafeAlready}
          error={errors.reporterPhone?.message}
        />

        {/* ── Nhu yếu phẩm ── */}
        {!isSafeAlready && (
          <ReliefSupplySelector
            selectedSupplies={selectedSupplies}
            onToggleSupply={toggleSupply}
            onClearAll={handleClearAllSupplies}
          />
        )}

        {/* ── Mô tả tình trạng ── */}
        <FormInput
          control={control}
          name="content"
          label="Mô tả tình trạng cụ thể"
          labelClassName="font-bold text-text"
          placeholder="Ví dụ: Số người bị nạn, nước ngập sâu bao nhiêu mét, có người già, trẻ nhỏ hoặc người bị thương..."
          multiline
          numberOfLines={3}
          maxLength={1000}
          showCharCount
          wrapperClassName="mt-1 mb-4"
          editable={!isLoading && !isSafeAlready}
          error={errors.content?.message}
        />

        {/* ── Nút hành động ── */}
        <View className="flex-row gap-3 pb-2">
          <Button
            title="Hủy"
            variant="outline"
            disabled={isLoading}
            onPress={() => router.back()}
            className="flex-1"
          />
          {!isSafeAlready && (
            <Button
              title={isSaving ? "Đang lưu..." : "LƯU THAY ĐỔI"}
              variant="primary"
              loading={isSaving}
              disabled={isLoading}
              onPress={handleSubmit(onSubmit)}
              className="flex-[2]"
            />
          )}
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}
