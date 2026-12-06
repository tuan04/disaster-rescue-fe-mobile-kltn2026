import { useRescueChatBubble } from "@/contexts/RescueChatBubbleContext";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const BUBBLE_SIZE = 56;
const DISMISS_ZONE_SIZE = 60;
const DISMISS_HIT_RADIUS = 72;

/**
 * Bong bóng chat nổi phía người bị nạn.
 * - Chỉ hiện khi có ca cứu hộ đang hoạt động, chưa kéo xóa và không đang ở trang rescue-chat.
 * - Kéo xuống vùng X ở giữa-dưới màn hình để ẩn; sẽ tự hiện lại khi có tin nhắn mới hoặc khi mở chat từ màn theo dõi.
 */
export default function FloatingRescueChatBubble() {
  const {
    activeSession,
    isDismissed,
    unreadCount,
    isOnChatScreen,
    dismissBubble,
    activateAndOpenChat,
  } = useRescueChatBubble();

  if (!activeSession || isDismissed || isOnChatScreen) {
    return null;
  }

  return (
    <BubbleOverlay
      requestId={activeSession.requestId}
      peerTitle={activeSession.peerTitle}
      unreadCount={unreadCount}
      onDismiss={dismissBubble}
      onOpen={() =>
        activateAndOpenChat(activeSession.requestId, activeSession.peerTitle)
      }
    />
  );
}

function BubbleOverlay({
  unreadCount,
  onDismiss,
  onOpen,
}: {
  requestId: string;
  peerTitle: string;
  unreadCount: number;
  onDismiss: () => void;
  onOpen: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const initialX = screenWidth - BUBBLE_SIZE - 16;
  const initialY = Math.max(insets.top + 120, screenHeight * 0.52);

  const [pan] = useState(
    () => new Animated.ValueXY({ x: initialX, y: initialY }),
  );
  const currentPos = useRef({ x: initialX, y: initialY });

  const [isDragging, setIsDragging] = useState(false);
  const [isOverDismiss, setIsOverDismiss] = useState(false);
  const isOverDismissRef = useRef(false);

  const dismissCenterX = screenWidth / 2;
  const dismissBottomOffset = Math.max(insets.bottom, 16) + 28;
  const dismissCenterY =
    screenHeight - dismissBottomOffset - DISMISS_ZONE_SIZE / 2;

  const panResponder = useMemo(() => {
    const isInsideDismissZone = (bubbleX: number, bubbleY: number) => {
      const centerX = bubbleX + BUBBLE_SIZE / 2;
      const centerY = bubbleY + BUBBLE_SIZE / 2;
      const dx = centerX - dismissCenterX;
      const dy = centerY - dismissCenterY;
      return Math.hypot(dx, dy) <= DISMISS_HIT_RADIUS;
    };

    return PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) > 6 || Math.abs(gestureState.dy) > 6,
        onPanResponderGrant: () => {
          setIsDragging(true);
          pan.setOffset({
            x: currentPos.current.x,
            y: currentPos.current.y,
          });
          pan.setValue({ x: 0, y: 0 });
        },
        onPanResponderMove: (_, gestureState) => {
          pan.setValue({ x: gestureState.dx, y: gestureState.dy });
          const nextX = currentPos.current.x + gestureState.dx;
          const nextY = currentPos.current.y + gestureState.dy;
          const over = isInsideDismissZone(nextX, nextY);
          if (over !== isOverDismissRef.current) {
            isOverDismissRef.current = over;
            setIsOverDismiss(over);
            if (over) {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
            }
          }
        },
        onPanResponderRelease: (_, gestureState) => {
          pan.flattenOffset();
          const rawX = currentPos.current.x + gestureState.dx;
          const rawY = currentPos.current.y + gestureState.dy;

          setIsDragging(false);
          setIsOverDismiss(false);
          isOverDismissRef.current = false;

          if (isInsideDismissZone(rawX, rawY)) {
            onDismiss();
            return;
          }

          const minY = insets.top + 16;
          const maxY = screenHeight - BUBBLE_SIZE - insets.bottom - 24;
          const clampedY = Math.max(minY, Math.min(maxY, rawY));

          // Tự hít vào cạnh trái hoặc phải gần nhất
          const snapX =
            rawX + BUBBLE_SIZE / 2 < screenWidth / 2
              ? 14
              : screenWidth - BUBBLE_SIZE - 14;

          currentPos.current = { x: snapX, y: clampedY };
          Animated.spring(pan, {
            toValue: { x: snapX, y: clampedY },
            useNativeDriver: false,
            friction: 7,
            tension: 50,
          }).start();
        },
        onPanResponderTerminate: () => {
          pan.flattenOffset();
          setIsDragging(false);
          setIsOverDismiss(false);
          isOverDismissRef.current = false;
        },
      });
  }, [
      pan,
      insets.top,
      insets.bottom,
      screenWidth,
      screenHeight,
      onDismiss,
      dismissCenterX,
      dismissCenterY,
    ]);

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9998,
        elevation: 9998,
      }}
    >
      {/* Vùng nút X ở giữa-dưới màn hình để kéo thả xóa bong bóng */}
      {isDragging && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            bottom: dismissBottomOffset,
            left: dismissCenterX - DISMISS_ZONE_SIZE / 2,
            width: DISMISS_ZONE_SIZE,
            height: DISMISS_ZONE_SIZE,
          }}
          className={`items-center justify-center rounded-full border-2 shadow-lg ${
            isOverDismiss
              ? "bg-danger border-white scale-110"
              : "bg-slate-900/75 border-white/70"
          }`}
        >
          <Ionicons name="close" size={28} color="#ffffff" />
        </View>
      )}

      {/* Bong bóng chat kéo thả */}
      <Animated.View
        {...panResponder.panHandlers}
        style={{
          position: "absolute",
          width: BUBBLE_SIZE,
          height: BUBBLE_SIZE,
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
        }}
      >
        <Pressable
          onPress={onOpen}
          className="h-14 w-14 items-center justify-center rounded-full bg-primary shadow-xl border-2 border-white active:opacity-85"
          style={{ elevation: 12 }}
        >
          <Ionicons name="chatbubble-ellipses" size={26} color="#ffffff" />

          {unreadCount > 0 && (
            <View className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-danger items-center justify-center border border-white">
              <Text className="text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          )}
        </Pressable>
      </Animated.View>
    </View>
  );
}
