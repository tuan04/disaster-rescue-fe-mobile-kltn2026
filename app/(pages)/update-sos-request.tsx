import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import ReliefSupplySelector from "@/components/sos/ReliefSupplySelector";
import { useConfirmSOSSafeMutation, useUpdateSOSMutation } from "@/hooks/queries";
import {
  updateSOSSchema,
  type UpdateSOSFormValues,
} from "@/validations/sosValidation";
import { useNetInfo } from "@react-native-community/netinfo";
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

// ─── Screen ──────────────────────────────────────────────────────────────────

export default function UpdateSOSRequestScreen() {
  const updateMutation = useUpdateSOSMutation();
  const { mutateAsync: confirmSafe, isPending: isMarkingSafe } = useConfirmSOSSafeMutation();
  const { isConnected, isInternetReachable } = useNetInfo();
  const isOffline = isConnected === false || isInternetReachable === false;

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
    syncStatus: string;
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

    if (finalContent.length > 1000) {
      Toast.show({
        type: "error",
        text1: "Nội dung quá dài",
        text2: "Mô tả và danh sách nhu yếu phẩm phải có tổng độ dài tối đa 1000 ký tự.",
      });
      return;
    }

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
          text2: result.mode === "OFFLINE_FALLBACK"
            ? "Máy chủ chưa nhận được cập nhật. Dữ liệu đã lưu trên máy và sẽ được thử đồng bộ lại."
            : "Cập nhật đã được lưu trên máy và đang chờ đồng bộ lên hệ thống.",
          visibilityTime: 5000,
        });
      }
      router.back();
    } catch (error: unknown) {
      Toast.show({
        type: "error",
        text1: "Cập nhật thất bại",
        text2: error instanceof Error ? error.message : "Đã xảy ra lỗi, vui lòng thử lại.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Báo an toàn trực tiếp với máy chủ.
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
            try {
              const { savedLocally } = await confirmSafe(localId);
              Toast.show({
                type: savedLocally ? "success" : "info",
                text1: "Máy chủ đã ghi nhận bạn an toàn",
                text2: savedLocally
                  ? "Trạng thái yêu cầu cứu hộ đã được cập nhật."
                  : "Chưa lưu được trạng thái mới vào lịch sử trên thiết bị.",
                visibilityTime: 5000,
              });
              router.back();
            } catch (error) {
              Toast.show({
                type: "error",
                text1: "Chưa xác nhận được trạng thái an toàn",
                text2: error instanceof Error ? error.message : "Vui lòng thử lại.",
              });
            }
          },
        },
      ],
      { cancelable: true },
    );
  }, [localId, confirmSafe]);

  const isLoading = isSaving || isMarkingSafe || updateMutation.isPending;
  const isSafeAlready =
    rescueStatus === "SAFE" || rescueStatus === "COMPLETED";

  const canConfirmSafe = !isSafeAlready ||
    (rescueStatus === "SAFE" && !!params.syncStatus && params.syncStatus !== "SYNCED");

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      <ScreenContainer
        scrollable
        noPaddingHorizontal
        style={{ paddingTop: 0 }}
        header={
          <Header
            title="Cập nhật yêu cầu cứu hộ"
            onBackPress={() => router.back()}
          />
        }
      >
        <View style={{ gap: 4 }}>
          {/* ── Trạng thái hiện tại / Báo an toàn ── */}
          {!canConfirmSafe ? (
            <Section title="Trạng thái yêu cầu">
              <View className="flex-row items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60">
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color="#059669"
                />
                <Text className="flex-1 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                  Yêu cầu này đã được đánh dấu an toàn.
                </Text>
              </View>
            </Section>
          ) : (
            <Section>
              <View className="p-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40">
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
                      {isOffline
                        ? "Bạn đang ngoại tuyến. Hãy kết nối Internet để báo an toàn."
                        : "Xác nhận để thông báo cho đội cứu hộ và kết thúc yêu cầu."}
                    </Text>
                  </View>
                </View>
                <Button
                  title={isMarkingSafe ? "Đang xử lý..." : "TÔI ĐÃ AN TOÀN"}
                  variant="outline"
                  loading={isMarkingSafe}
                  disabled={isLoading || isOffline}
                  onPress={handleMarkSafe}
                  className="border-emerald-500 dark:border-emerald-600"
                />
              </View>
            </Section>
          )}

          {/* ── Số điện thoại ── */}
          <Section headerClassName="mb-0" title="Số điện thoại liên hệ">
            <FormInput
              control={control}
              name="reporterPhone"
              icon="phone"
              keyboardType="phone-pad"
              maxLength={11}
              editable={!isLoading && !isSafeAlready}
              error={errors.reporterPhone?.message}
            />
          </Section>

          {/* ── Nhu yếu phẩm ── */}
          {!isSafeAlready && (
            <Section>
              <ReliefSupplySelector
                selectedSupplies={selectedSupplies}
                onToggleSupply={toggleSupply}
                onClearAll={handleClearAllSupplies}
              />
            </Section>
          )}

          {/* ── Mô tả tình trạng ── */}
          <Section title="Mô tả tình trạng">
            <FormInput
              control={control}
              name="content"
              labelClassName="font-bold text-text"
              placeholder="Ví dụ: Số người bị nạn, nước ngập sâu bao nhiêu mét, có người già, trẻ nhỏ hoặc người bị thương..."
              multiline
              numberOfLines={3}
              maxLength={1000}
              showCharCount
              wrapperClassName="mb-1"
              editable={!isLoading && !isSafeAlready}
              error={errors.content?.message}
            />
          </Section>

          {/* ── Nút hành động ── */}
          <Section className="pb-4">
            <View className="flex-row gap-3">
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
          </Section>
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}
