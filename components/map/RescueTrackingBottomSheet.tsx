import SheetDetailRow from "@/components/map/SheetDetailRow";
import { useTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import React, {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { Image, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const vehicleIcon = require("@/assets/map-icons/sos_transportation.png");

export interface RescueTrackingBottomSheetProps {
  isWaitingForTeam: boolean;
  teamName: string;
  leaderName?: string | null;
  leaderPhone?: string;
  durationText: string;
  distanceText: string;
  onCallLeader: () => void;
  onOpenChat?: () => void;
  unreadChatCount?: number;
}

export const RescueTrackingBottomSheet = forwardRef<
  BottomSheet,
  RescueTrackingBottomSheetProps
>(function RescueTrackingBottomSheet(
  {
    isWaitingForTeam,
    teamName,
    leaderName,
    leaderPhone,
    durationText,
    distanceText,
    onCallLeader,
    onOpenChat,
    unreadChatCount = 0,
  },
  ref,
) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const internalRef = useRef<BottomSheet>(null);

  useImperativeHandle(ref, () => internalRef.current!, []);

  const collapsedSnapPoint = useMemo(() => {
    const bottomPad = insets.bottom > 0 ? insets.bottom : 12;
    return 76 + bottomPad;
  }, [insets.bottom]);

  const expandedSnapPoint = useMemo(() => {
    const bottomPad = insets.bottom > 0 ? insets.bottom : 16;
    return 255 + bottomPad;
  }, [insets.bottom]);

  const snapPoints = useMemo(
    () => (isWaitingForTeam ? [collapsedSnapPoint] : [expandedSnapPoint]),
    [isWaitingForTeam, collapsedSnapPoint, expandedSnapPoint],
  );

  return (
    <BottomSheet
      ref={internalRef}
      snapPoints={snapPoints}
      index={0}
      enablePanDownToClose={false}
      enableHandlePanningGesture={false}
      enableContentPanningGesture={false}
      style={{ zIndex: 50, elevation: 50 }}
      containerStyle={{ zIndex: 50, elevation: 50 }}
      handleIndicatorStyle={{
        backgroundColor: theme.dark ? "#64748b" : "#cbd5e1",
        width: 36,
        height: 4,
      }}
      handleStyle={{
        paddingTop: 8,
        paddingBottom: 4,
      }}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.18,
        shadowRadius: 14,
        elevation: 30,
      }}
    >
      <BottomSheetView
        style={{
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom, 16) + 8,
        }}
      >
        {isWaitingForTeam ? (
          <View className="flex-row items-center py-1.5">
            <Image
              source={vehicleIcon}
              className="w-10 h-10 mr-3"
              resizeMode="contain"
            />
            <View className="flex-1">
              <Text className="text-base font-bold text-text">
                Đang tìm đội cứu hộ...
              </Text>
              <Text className="text-xs text-text-muted mt-0.5">
                Hệ thống đang điều phối đội gần bạn nhất
              </Text>
            </View>
          </View>
        ) : (
          <>
            {/* Header tóm tắt (luôn thấy kể cả khi thu gọn) */}
            <View className="flex-row items-center justify-between pb-2.5">
                <Text className="text-sm font-bold text-text" numberOfLines={1}>
                  Đội cứu hộ đang trên đường tới
                </Text>
                <Text className="text-xs font-semibold text-primary mt-0.5">
                  {durationText || "--"} • {distanceText || "--"}
                </Text>
            </View>

            {/* Chi tiết đội (hiện khi mở rộng BottomSheet) */}
            <View className="border-t border-gray-100 dark:border-gray-800 pt-1">
              <SheetDetailRow label="Đội cứu hộ" value={teamName} />
              <SheetDetailRow
                label="Đội trưởng"
                value={leaderName || "Chưa cập nhật"}
              />
              <SheetDetailRow
                label="Số điện thoại"
                value={leaderPhone || "Chưa cập nhật"}
              />
            </View>

            <View className="mt-3 flex-row items-center">
              <Pressable
                onPress={onOpenChat}
                disabled={!onOpenChat}
                className="flex-1 flex-row items-center justify-between bg-slate-100 dark:bg-slate-800 px-3.5 h-10 rounded-md border border-slate-200 dark:border-slate-700 active:opacity-80"
              >
                <Text className="text-sm text-slate-400">
                  Nhập tin nhắn...
                </Text>
                {unreadChatCount > 0 && (
                  <View className="min-w-[20px] h-5 px-1.5 rounded-full bg-danger items-center justify-center">
                    <Text className="text-[10px] font-bold text-white">
                      {unreadChatCount > 9 ? "9+" : unreadChatCount}
                    </Text>
                  </View>
                )}
              </Pressable>
              <Pressable
                onPress={onCallLeader}
                disabled={!leaderPhone}
                className={`ml-2.5 h-10 w-10 items-center justify-center rounded-md ${
                  leaderPhone
                    ? "bg-emerald-500 active:bg-emerald-600"
                    : "bg-slate-300 dark:bg-slate-700 opacity-60"
                }`}
              >
                <Ionicons name="call" size={18} color="#ffffff" />
              </Pressable>
            </View>
          </>
        )}
      </BottomSheetView>
    </BottomSheet>
  );
});

export default RescueTrackingBottomSheet;
