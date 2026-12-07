import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import { useAppTheme } from "@/constants/theme";
import { useRescueChat } from "@/hooks/useRescueChat";
import type { RescueChatMessage } from "@/types/chat";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

function formatMessageTime(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function RescueChatScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<RescueChatMessage>>(null);
  const [draft, setDraft] = useState("");

  const params = useLocalSearchParams<{
    requestId?: string;
    peerTitle?: string;
  }>();

  const requestId = params.requestId;
  const {
    messages,
    mySenderKey,
    teamName,
    canSend,
    closedReason,
    isLoading,
    isError,
    errorMessage,
    isSending,
    isSocketConnected,
    sendMessage,
    refetch,
  } = useRescueChat(requestId);

  const headerTitle = params.peerTitle || teamName || "Nhắn tin cứu hộ";

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || !canSend || isSending) return;
    setDraft("");
    try {
      await sendMessage(trimmed);
    } catch (err: any) {
      setDraft(trimmed);
      Toast.show({
        type: "error",
        text1: "Không thể gửi tin nhắn",
        text2: err?.message || "Vui lòng kiểm tra kết nối mạng và thử lại.",
      });
    }
  };

  const renderItem = ({ item }: { item: RescueChatMessage }) => {
    const isMine = Boolean(mySenderKey && item.senderKey === mySenderKey);
    const timeText = formatMessageTime(item.createdAt);

    return (
      <View
        className={`mb-2.5 max-w-[82%] ${
          isMine ? "self-end items-end" : "self-start items-start"
        }`}
      >
        {!isMine && (
          <Text className="mb-1 ml-1 text-[11px] font-semibold text-text-muted">
            {item.senderName ||
              (item.senderRole === "RESCUER_TEAM"
                ? "Đội cứu hộ"
                : "Người bị nạn")}
          </Text>
        )}

        <View
          className={`rounded-2xl px-3.5 py-2.5 ${
            isMine
              ? "bg-primary rounded-br-sm"
              : "bg-surface border border-gray-200 dark:border-slate-700 rounded-bl-sm"
          }`}
        >
          <Text
            className={`text-sm leading-5 ${
              isMine ? "text-white" : "text-text"
            }`}
          >
            {item.content}
          </Text>
        </View>

        {timeText ? (
          <Text className="mt-1 mx-1 text-[10px] text-text-muted">
            {timeText}
          </Text>
        ) : null}
      </View>
    );
  };

  const headerSubtitle = closedReason
    ? "Đã đóng đoạn chat"
    : isSocketConnected
      ? "Đang kết nối trực tuyến"
      : "Đang kết nối lại...";

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        paddingTop: insets.top,
      }}
    >
      <Header
        title={headerTitle}
        subtitle={headerSubtitle}
        onBackPress={() => router.back()}
      />

      <KeyboardAvoidingView
        className="flex-1"
        behavior="padding"
        keyboardVerticalOffset={-insets.bottom}
      >
        {isLoading ? (
          <View className="flex-1 items-center justify-center px-6">
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text className="mt-3 text-sm text-text-muted">
              Đang tải đoạn trò chuyện...
            </Text>
          </View>
        ) : isError ? (
          <View className="flex-1 items-center justify-center px-6">
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={48}
              color={theme.colors.textMuted}
            />
            <Text className="mt-3 text-center text-sm font-medium text-text">
              {errorMessage}
            </Text>
            <Button
              title="Thử lại"
              variant="primary"
              onPress={() => refetch()}
              className="mt-4"
            />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingVertical: 14,
              flexGrow: 1,
            }}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center px-6 py-12">
                <View className="h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                  <Ionicons
                    name="chatbubbles-outline"
                    size={28}
                    color={theme.colors.primary}
                  />
                </View>
                <Text className="mt-3 text-center text-sm font-semibold text-text">
                  Chưa có tin nhắn nào
                </Text>
                <Text className="mt-1 text-center text-xs text-text-muted">
                  Trao đổi nhanh vị trí, đường vào hoặc tình trạng hiện tại trong suốt quá trình cứu hộ.
                </Text>
              </View>
            }
            onContentSizeChange={() =>
              listRef.current?.scrollToEnd({ animated: false })
            }
            onLayout={() => {
              if (messages.length > 0) {
                listRef.current?.scrollToEnd({ animated: false });
              }
            }}
          />
        )}

        {/* Thanh nhập tin hoặc thông báo đã đóng */}
        {closedReason ? (
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 14) }}
            className="border-t border-gray-200 dark:border-slate-800 bg-surface px-4 pt-3"
          >
            <View className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5">
              <Text className="text-center text-xs font-medium text-text-muted">
                {closedReason}
              </Text>
            </View>
          </View>
        ) : !isError ? (
          <View
            style={{ paddingBottom: Math.max(insets.bottom, 10) }}
            className="flex-row items-end gap-2 border-t border-gray-200 dark:border-slate-800 bg-surface px-3 pt-2.5"
          >
            <View className="flex-1 rounded-2xl border border-gray-200 dark:border-slate-700 bg-background px-3.5 py-2">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Nhập tin nhắn..."
                placeholderTextColor={theme.colors.textMuted}
                multiline
                maxLength={1000}
                editable={canSend && !isSending}
                className="max-h-24 text-sm text-text py-0"
              />
            </View>

            <Pressable
              onPress={handleSend}
              disabled={!draft.trim() || !canSend || isSending}
              className={`h-11 w-11 items-center justify-center rounded-full ${
                draft.trim() && canSend && !isSending
                  ? "bg-primary active:opacity-80"
                  : "bg-slate-300 dark:bg-slate-700 opacity-60"
              }`}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="send" size={18} color="#ffffff" />
              )}
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}
