import AppModal from "@/components/common/AppModal";
import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import { useAppTheme } from "@/constants/theme";
import type { RootState } from "@/store";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

const FEEDBACK_CATEGORIES = [
  { id: "BUG", label: "Báo lỗi ứng dụng", icon: "bug-outline" as const },
  { id: "FEATURE", label: "Đề xuất tính năng", icon: "bulb-outline" as const },
  { id: "MAP", label: "Dữ liệu bản đồ", icon: "map-outline" as const },
  { id: "OTHER", label: "Góp ý khác", icon: "chatbox-ellipses-outline" as const },
];

export default function FeedbackScreen() {
  const theme = useAppTheme();
  const user = useSelector((state: RootState) => state.auth.user);

  const [category, setCategory] = useState<string>("BUG");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [contact, setContact] = useState(user?.phone || "");
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const handleSubmit = () => {
    if (!title.trim()) {
      Toast.show({
        type: "warning",
        text1: "Thiếu tiêu đề",
        text2: "Vui lòng nhập tiêu đề ngắn gọn cho phản hồi.",
      });
      return;
    }

    if (content.trim().length < 10) {
      Toast.show({
        type: "warning",
        text1: "Nội dung quá ngắn",
        text2: "Vui lòng mô tả chi tiết ít nhất 10 ký tự để đội ngũ dễ hỗ trợ.",
      });
      return;
    }

    setShowSuccessModal(true);
  };

  const handleCloseSuccess = () => {
    setShowSuccessModal(false);
    setTitle("");
    setContent("");
    router.back();
  };

  return (
    <>
      <ScreenContainer
        scrollable
        keyboardAware
        noPaddingHorizontal
        style={{ paddingTop: 0, gap: 6 }}
        className="bg-background"
        header={
          <Header
            title="Góp ý / Báo lỗi"
            subtitle="Phản hồi giúp hệ thống cứu hộ hoạt động ổn định hơn"
          />
        }
      >
        <Section title="Loại phản hồi">
          <View className="flex-row flex-wrap gap-2">
            {FEEDBACK_CATEGORIES.map((item) => {
              const isSelected = category === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setCategory(item.id)}
                  className={`flex-row items-center rounded-md border px-3 py-2 active:opacity-80 ${
                    isSelected
                      ? "bg-primary/10 border-primary"
                      : "bg-background border-slate-200 dark:border-slate-700"
                  }`}
                >
                  <Ionicons
                    name={item.icon}
                    size={15}
                    color={
                      isSelected ? theme.colors.primary : theme.colors.textMuted
                    }
                  />
                  <Text
                    className={`ml-1.5 text-xs font-semibold ${
                      isSelected ? "text-primary" : "text-text"
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="Chi tiết phản hồi">
          <View className="mb-4">
            <Text className="mb-1.5 text-xs font-semibold text-text-muted">
              Tiêu đề <Text className="text-danger">*</Text>
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Ví dụ: Không tải được bản đồ ở khu vực..."
              placeholderTextColor={theme.colors.textMuted}
              maxLength={120}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-background px-3.5 py-2.5 text-sm text-text"
            />
          </View>

          <View className="mb-4">
            <Text className="mb-1.5 text-xs font-semibold text-text-muted">
              Nội dung mô tả <Text className="text-danger">*</Text>
            </Text>
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="Mô tả bước tái hiện lỗi hoặc đề xuất cải thiện của bạn..."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={1000}
              className="min-h-[120px] rounded-md border border-slate-300 dark:border-slate-700 bg-background px-3.5 py-2.5 text-sm text-text"
            />
            <Text className="mt-1 text-right text-[11px] text-text-muted">
              {content.length}/1000
            </Text>
          </View>

          <View className="mb-5">
            <Text className="mb-1.5 text-xs font-semibold text-text-muted">
              Số điện thoại / Email liên hệ (không bắt buộc)
            </Text>
            <TextInput
              value={contact}
              onChangeText={setContact}
              placeholder="Nhập SĐT hoặc email để nhận phản hồi"
              placeholderTextColor={theme.colors.textMuted}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-background px-3.5 py-2.5 text-sm text-text"
            />
          </View>

          <Button
            title="Gửi phản hồi"
            variant="primary"
            onPress={handleSubmit}
            icon={({ size, color }) => (
              <Ionicons name="send-outline" size={size} color={color} />
            )}
          />
        </Section>
      </ScreenContainer>

      <AppModal
        visible={showSuccessModal}
        title="Đã ghi nhận phản hồi"
        description="Cảm ơn bạn đã đóng góp ý kiến. Đội ngũ phát triển sẽ xem xét và cải thiện ứng dụng trong thời gian sớm nhất."
        onClose={handleCloseSuccess}
      >
        <Button
          title="Đóng"
          variant="primary"
          onPress={handleCloseSuccess}
          className="flex-1"
        />
      </AppModal>
    </>
  );
}
