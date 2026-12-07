import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface ImagePreviewModalProps {
  visible: boolean;
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;

interface ZoomableSlideProps {
  uri: string;
  width: number;
  height: number;
  isActive: boolean;
  isZoomed: boolean;
  onZoomChange: (zoomed: boolean) => void;
}

function ZoomableSlide({
  uri,
  width,
  height,
  isActive,
  isZoomed,
  onZoomChange,
}: ZoomableSlideProps) {
  const [loading, setLoading] = useState(true);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Reset zoom khi chuyển sang ảnh khác
  useEffect(() => {
    if (!isActive) {
      scale.value = 1;
      savedScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
      onZoomChange(false);
    }
  }, [
    isActive,
    onZoomChange,
    scale,
    savedScale,
    translateX,
    translateY,
    savedTranslateX,
    savedTranslateY,
  ]);

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      const next = Math.min(MAX_ZOOM, Math.max(0.85, savedScale.value * e.scale));
      scale.value = next;
    })
    .onEnd(() => {
      if (scale.value <= 1.05) {
        scale.value = withTiming(1);
        savedScale.value = 1;
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        runOnJS(onZoomChange)(false);
      } else {
        savedScale.value = scale.value;
        runOnJS(onZoomChange)(true);
      }
    });

  const panGesture = Gesture.Pan()
    .enabled(isZoomed)
    .minPointers(1)
    .maxPointers(2)
    .onUpdate((e) => {
      if (savedScale.value <= 1.05) return;
      const maxX = ((savedScale.value - 1) * width) / 2;
      const maxY = ((savedScale.value - 1) * height) / 2;
      const nextX = savedTranslateX.value + e.translationX;
      const nextY = savedTranslateY.value + e.translationY;
      translateX.value = Math.max(-maxX, Math.min(maxX, nextX));
      translateY.value = Math.max(-maxY, Math.min(maxY, nextY));
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.1) {
        scale.value = withTiming(1);
        savedScale.value = 1;
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        runOnJS(onZoomChange)(false);
      } else {
        scale.value = withTiming(DOUBLE_TAP_ZOOM);
        savedScale.value = DOUBLE_TAP_ZOOM;
        runOnJS(onZoomChange)(true);
      }
    });

  const composedGesture = Gesture.Simultaneous(
    pinchGesture,
    panGesture,
    doubleTapGesture,
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <View
      style={{ width, height }}
      className="items-center justify-center overflow-hidden"
    >
      {loading && (
        <ActivityIndicator
          size="large"
          color="#ffffff"
          style={{ position: "absolute", zIndex: 1 }}
        />
      )}
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          style={[{ width, height }, animatedStyle]}
          className="items-center justify-center"
        >
          <Image
            source={{ uri }}
            style={{ width, height: height * 0.78 }}
            resizeMode="contain"
            onLoadEnd={() => setLoading(false)}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export default function ImagePreviewModal({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: ImagePreviewModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<string>>(null);

  const safeInitialIndex = Math.max(
    0,
    Math.min(initialIndex, Math.max(0, images.length - 1)),
  );
  const [currentIndex, setCurrentIndex] = useState(safeInitialIndex);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    if (!visible) {
      setIsZoomed(false);
      return;
    }
    const target = Math.max(
      0,
      Math.min(initialIndex, Math.max(0, images.length - 1)),
    );
    setCurrentIndex(target);
    setIsZoomed(false);
    const timer = setTimeout(() => {
      listRef.current?.scrollToIndex({ index: target, animated: false });
    }, 30);
    return () => clearTimeout(timer);
  }, [visible, initialIndex, images.length]);

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextIndex = Math.round(e.nativeEvent.contentOffset.x / width);
      if (nextIndex >= 0 && nextIndex < images.length) {
        setCurrentIndex(nextIndex);
      }
    },
    [width, images.length],
  );

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= images.length) return;
      setIsZoomed(false);
      setCurrentIndex(nextIndex);
      listRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    },
    [images.length],
  );

  if (!visible || images.length === 0) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView
        style={{ backgroundColor: "rgba(0, 0, 0, 0.72)" }}
        className="flex-1"
      >
        <FlatList
          ref={listRef}
          data={images}
          horizontal
          pagingEnabled
          scrollEnabled={!isZoomed && images.length > 1}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, idx) => `${item}-${idx}`}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          renderItem={({ item, index }) => (
            <ZoomableSlide
              uri={item}
              width={width}
              height={height}
              isActive={index === currentIndex}
              isZoomed={isZoomed && index === currentIndex}
              onZoomChange={setIsZoomed}
            />
          )}
        />

        {/* Top Bar: Chỉ số ảnh + Nút đóng */}
        <View
          style={{ paddingTop: insets.top + 10 }}
          className="absolute top-0 left-0 right-0 flex-row items-center justify-between px-4"
        >
          <View className="rounded-full bg-black/60 px-3 py-1.5">
            <Text className="text-xs font-bold text-white">
              {currentIndex + 1} / {images.length}
            </Text>
          </View>

          <Pressable
            onPress={onClose}
            hitSlop={8}
            className="h-10 w-10 items-center justify-center rounded-full bg-black/60 active:opacity-75"
          >
            <Ionicons name="close" size={22} color="#ffffff" />
          </Pressable>
        </View>

        {/* Nút chuyển ảnh trái/phải khi có nhiều ảnh */}
        {images.length > 1 && currentIndex > 0 && (
          <Pressable
            onPress={() => goToIndex(currentIndex - 1)}
            style={{ top: height / 2 - 22 }}
            className="absolute left-3 h-11 w-11 items-center justify-center rounded-full bg-black/55 active:opacity-75"
          >
            <Ionicons name="chevron-back" size={24} color="#ffffff" />
          </Pressable>
        )}

        {images.length > 1 && currentIndex < images.length - 1 && (
          <Pressable
            onPress={() => goToIndex(currentIndex + 1)}
            style={{ top: height / 2 - 22 }}
            className="absolute right-3 h-11 w-11 items-center justify-center rounded-full bg-black/55 active:opacity-75"
          >
            <Ionicons name="chevron-forward" size={24} color="#ffffff" />
          </Pressable>
        )}

        {/* Bottom hint + chấm chỉ báo trang */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
          pointerEvents="none"
          className="absolute bottom-0 left-0 right-0 items-center px-4"
        >
          {images.length > 1 && (
            <View className="mb-2 flex-row items-center gap-1.5">
              {images.map((_, idx) => (
                <View
                  key={idx}
                  className={`h-2 rounded-full ${
                    idx === currentIndex
                      ? "w-5 bg-white"
                      : "w-2 bg-white/40"
                  }`}
                />
              ))}
            </View>
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
