import Button from "@/components/common/Button";
import Dropdown, { type DropdownItem } from "@/components/common/Dropdown";
import ImagePreviewModal from "@/components/common/ImagePreviewModal";
import { HAZARD_DANGER_RADIUS } from "@/constants/mapPointMeta";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import MapLocationPickerModal from "@/components/map/MapLocationPickerModal";
import { useAppTheme } from "@/constants/theme";
import { useCreateHazardReportMutation } from "@/hooks/queries";
import { reverseGeocode } from "@/services/dispatch.service";
import type { RootState } from "@/store";
import type { HazardType } from "@/types/map";
import {
  hazardReportSchema,
  type HazardReportFormValues,
} from "@/validations/hazardValidation";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

interface ImageAsset {
  uri: string;
  name: string;
  type: string;
}

const MAX_IMAGES = 2;

const QUICK_RADIUS_OPTIONS = [50, 100, 200, 500];

const HAZARD_TYPE_OPTIONS: Array<{
  type: HazardType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  description: string;
}> = [
  {
    type: "FLOOD_DEEP",
    label: "Ngập sâu",
    icon: "water-outline",
    description: "Nước ngập sâu, phương tiện khó di chuyển",
  },
  {
    type: "LANDSLIDE",
    label: "Sạt lở",
    icon: "warning-outline",
    description: "Đất đá sạt lở, nguy cơ trượt dốc",
  },
  {
    type: "FALLEN_TREE",
    label: "Cây đổ",
    icon: "leaf-outline",
    description: "Cây xanh gãy đổ chắn ngang đường",
  },
  {
    type: "POWER_LINE_DOWN",
    label: "Đứt đường điện",
    icon: "flash-outline",
    description: "Dây điện chùng hoặc đứt nguy hiểm",
  },
];

export default function CreateHazardScreen() {
  const theme = useAppTheme();
  const userPhone = useSelector((state: RootState) => state.auth.user?.phone);
  const { coords, isRealLocation } = useSelector(
    (state: RootState) => state.location,
  );
  const lastGeocodedRef = useRef<string | null>(null);

  const { mutateAsync: createHazard, isPending: isSubmitting } =
    useCreateHazardReportMutation();

  const [dropdownWidth, setDropdownWidth] = useState<number>(
    Dimensions.get("window").width - 32,
  );
  const [isMapPickerVisible, setIsMapPickerVisible] = useState(false);
  const [isManualLocation, setIsManualLocation] = useState(false);
  const [selectedImages, setSelectedImages] = useState<ImageAsset[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [displayAddress, setDisplayAddress] = useState<string>("");
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number>(0);
  const [isPreviewVisible, setIsPreviewVisible] = useState<boolean>(false);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<HazardReportFormValues>({
    resolver: yupResolver(hazardReportSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      hazardType: "FLOOD_DEEP",
      reporterPhone: userPhone || "",
      address: "",
      latitude: isRealLocation && coords?.latitude ? coords.latitude : 0,
      longitude: isRealLocation && coords?.longitude ? coords.longitude : 0,
      radiusMeters: HAZARD_DANGER_RADIUS["FLOOD_DEEP"],
      description: "",
    },
  });

  const selectedHazardType = watch("hazardType");
  const watchedLat = watch("latitude");
  const watchedLng = watch("longitude");
  const watchedRadius = watch("radiusMeters");
  const prevHazardTypeRef = useRef<HazardType>(selectedHazardType);

  // Tự cập nhật bán kính mặc định vào ô nhập khi đổi loại hiểm họa (nếu chưa tùy chỉnh riêng)
  useEffect(() => {
    const prevType = prevHazardTypeRef.current;
    if (prevType === selectedHazardType) return;
    prevHazardTypeRef.current = selectedHazardType;

    const prevDefault = HAZARD_DANGER_RADIUS[prevType];
    const currentVal = watchedRadius !== undefined ? Number(watchedRadius) : undefined;
    if (
      watchedRadius === undefined ||
      String(watchedRadius ?? "").trim() === "" ||
      currentVal === prevDefault
    ) {
      setValue("radiusMeters", HAZARD_DANGER_RADIUS[selectedHazardType], {
        shouldValidate: true,
      });
    }
  }, [selectedHazardType, watchedRadius, setValue]);

  // Tự động điền SĐT nếu người dùng đã đăng nhập
  useEffect(() => {
    if (userPhone) {
      setValue("reporterPhone", userPhone);
    }
  }, [userPhone, setValue]);

  // Mặc định gán vị trí GPS hiện tại của người dùng (trừ khi họ đã chọn điểm khác trên bản đồ)
  useEffect(() => {
    if (isManualLocation) return;
    if (
      !isRealLocation ||
      !coords?.latitude ||
      !coords?.longitude ||
      coords.latitude === 0
    ) {
      return;
    }

    const coordKey = `${coords.latitude.toFixed(4)},${coords.longitude.toFixed(4)}`;
    setValue("latitude", coords.latitude);
    setValue("longitude", coords.longitude);

    if (lastGeocodedRef.current === coordKey) {
      return;
    }
    lastGeocodedRef.current = coordKey;

    let isMounted = true;
    setIsResolvingAddress(true);
    reverseGeocode(coords.latitude, coords.longitude)
      .then((addr) => {
        if (isMounted && addr) {
          setDisplayAddress(addr);
          setValue("address", addr);
        }
      })
      .catch((err) => {
        console.warn("Reverse geocode error:", err);
      })
      .finally(() => {
        if (isMounted) setIsResolvingAddress(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    isManualLocation,
    isRealLocation,
    coords?.latitude,
    coords?.longitude,
    setValue,
  ]);

  const selectedOption = useMemo(
    () =>
      HAZARD_TYPE_OPTIONS.find((opt) => opt.type === selectedHazardType) ||
      HAZARD_TYPE_OPTIONS[0],
    [selectedHazardType],
  );

  const hazardDropdownItems = useMemo<DropdownItem<HazardType>[]>(
    () =>
      HAZARD_TYPE_OPTIONS.map((opt) => ({
        value: opt.type,
        label: opt.label,
        subtitle: opt.description,
      })),
    [],
  );

  const handleConfirmMapLocation = useCallback(
    (loc: { latitude: number; longitude: number; address: string; radiusMeters?: number }) => {
      setIsManualLocation(true);
      setValue("latitude", loc.latitude, { shouldValidate: true });
      setValue("longitude", loc.longitude, { shouldValidate: true });
      setValue("address", loc.address);
      if ("radiusMeters" in loc) {
        setValue("radiusMeters", loc.radiusMeters, { shouldValidate: true });
      }
      setDisplayAddress(loc.address);
      setIsMapPickerVisible(false);
    },
    [setValue],
  );

  const handleTakePhoto = async () => {
    if (selectedImages.length >= MAX_IMAGES) {
      Toast.show({
        type: "info",
        text1: "Đã đạt giới hạn",
        text2: `Chỉ được tải lên tối đa ${MAX_IMAGES} ảnh.`,
      });
      return;
    }
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Quyền truy cập máy ảnh",
          "Vui lòng cho phép quyền sử dụng máy ảnh để chụp ảnh hiện trường.",
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.8,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newItems: ImageAsset[] = result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.fileName || `hazard_${Date.now()}_camera.jpg`,
          type: asset.mimeType || "image/jpeg",
        }));
        setSelectedImages((prev) => [...prev, ...newItems].slice(0, MAX_IMAGES));
        setImageError(null);
      }
    } catch (error) {
      console.error("Take photo error:", error);
      Toast.show({
        type: "error",
        text1: "Lỗi chụp ảnh",
        text2: "Không thể mở máy ảnh. Vui lòng thử lại.",
      });
    }
  };

  const handlePickImages = async () => {
    if (selectedImages.length >= MAX_IMAGES) {
      Toast.show({
        type: "info",
        text1: "Đã đạt giới hạn",
        text2: `Chỉ được tải lên tối đa ${MAX_IMAGES} ảnh.`,
      });
      return;
    }
    try {
      const remaining = MAX_IMAGES - selectedImages.length;
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Quyền truy cập thư viện",
          "Vui lòng cấp quyền truy cập thư viện ảnh trên thiết bị.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: remaining > 1,
        selectionLimit: remaining,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newItems: ImageAsset[] = result.assets
          .slice(0, remaining)
          .map((asset, index) => ({
            uri: asset.uri,
            name: asset.fileName || `hazard_${Date.now()}_${index}.jpg`,
            type: asset.mimeType || "image/jpeg",
          }));
        setSelectedImages((prev) => [...prev, ...newItems]);
        setImageError(null);
      }
    } catch (error) {
      console.error("Pick images error:", error);
      Toast.show({
        type: "error",
        text1: "Lỗi chọn ảnh",
        text2: "Không thể mở thư viện ảnh. Vui lòng thử lại.",
      });
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setSelectedImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const onSubmit = async (values: HazardReportFormValues) => {
    const lat = values.latitude;
    const lon = values.longitude;

    if (!lat || !lon || lat === 0 || lon === 0) {
      Toast.show({
        type: "warning",
        text1: "Chưa xác định vị trí",
        text2: "Vui lòng bấm vào ô vị trí để chọn điểm nguy hiểm trên bản đồ.",
      });
      return;
    }

    if (selectedImages.length === 0) {
      setImageError("Vui lòng chụp hoặc chọn ít nhất 1 hình ảnh hiện trường");
      Toast.show({
        type: "warning",
        text1: "Thiếu hình ảnh hiện trường",
        text2: "Hình ảnh hiện trường là bắt buộc để xác minh điểm nguy hiểm.",
      });
      return;
    }

    try {
      let finalAddress = displayAddress || values.address;
      if (!finalAddress) {
        finalAddress = await reverseGeocode(lat, lon);
      }

      const response = await createHazard({
        hazardType: values.hazardType,
        reporterPhone: values.reporterPhone.trim(),
        address:
          finalAddress ||
          `Vị trí tại tọa độ: ${lat.toFixed(5)}, ${lon.toFixed(5)}`,
        latitude: Number(lat),
        longitude: Number(lon),
        description: values.description ? values.description.trim() : undefined,
        radiusMeters:
          values.radiusMeters !== undefined ? Number(values.radiusMeters) : undefined,
        images: selectedImages,
      });

      if (
        response &&
        (response.success || (response as any).id || response.data)
      ) {
        Toast.show({
          type: "success",
          text1: "Báo cáo thành công!",
          text2: "Điểm nguy hiểm đã được ghi nhận trên bản đồ hệ thống.",
          visibilityTime: 4000,
        });
        router.back();
      } else {
        Toast.show({
          type: "error",
          text1: "Gửi thất bại",
          text2: response?.message || "Không thể gửi báo cáo điểm nguy hiểm.",
        });
      }
    } catch (error: any) {
      console.error("Create hazard report error:", error);
      Toast.show({
        type: "error",
        text1: "Không thể gửi báo cáo",
        text2: error?.message || "Đã xảy ra lỗi khi gửi báo cáo điểm nguy hiểm.",
      });
    }
  };

  const hasValidCoords = Boolean(
    watchedLat && watchedLng && watchedLat !== 0 && watchedLng !== 0,
  );
  const locationError = errors.latitude?.message || errors.longitude?.message;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1"
    >
      <ScreenContainer
        scrollable={true}
        header={
          <Header
            className="mb-2"
            title="Báo cáo điểm nguy hiểm"
            onBackPress={() => router.back()}
          />
        }
      >
        <View className="pb-8">
          {/* 1. Vị trí điểm nguy hiểm (gọn như FormInput, bấm vào mở bản đồ) */}
          <View className="mt-2">
            <Text
              className={`mb-1.5 text-sm font-medium ${
                locationError
                  ? "text-danger"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Vị trí điểm nguy hiểm <Text className="text-danger">*</Text>
            </Text>

            <Pressable
              onPress={() => setIsMapPickerVisible(true)}
              className={`flex-row items-center h-[48px] rounded-xl border px-3 bg-surface active:opacity-80 ${
                locationError
                  ? "border-danger"
                  : "border-slate-300 dark:border-slate-700"
              }`}
            >
              <MaterialCommunityIcons
                name="map-marker-outline"
                size={20}
                color={
                  locationError ? theme.colors.error : theme.colors.warning
                }
                style={{ marginRight: 10 }}
              />
              {isResolvingAddress && !displayAddress ? (
                <View className="flex-1 flex-row items-center">
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.warning}
                  />
                  <Text
                    className="ml-2 text-base text-text-muted"
                    numberOfLines={1}
                  >
                    Đang xác định vị trí...
                  </Text>
                </View>
              ) : (
                <Text
                  className={`flex-1 text-base ${
                    displayAddress ? "text-text" : "text-text-muted"
                  }`}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {displayAddress || "Chọn vị trí điểm nguy hiểm trên bản đồ"}
                </Text>
              )}
              <Ionicons
                name="chevron-forward"
                size={18}
                color={theme.colors.textMuted}
                style={{ marginLeft: 8 }}
              />
            </Pressable>

            {locationError ? (
              <Text className="mt-1 text-sm text-danger">{locationError}</Text>
            ) : null}
          </View>

          {/* 2. Số điện thoại liên hệ (FormInput đồng bộ với màn hình SOS) */}
          <FormInput
            control={control}
            name="reporterPhone"
            label="Số điện thoại liên hệ *"
            placeholder="Nhập số điện thoại (10 chữ số)"
            icon="phone"
            keyboardType="phone-pad"
            maxLength={10}
            error={errors.reporterPhone?.message}
          />

          {/* 3. Loại hiểm họa (dùng Dropdown common) */}
          <View
            className="mt-4"
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0) setDropdownWidth(w);
            }}
          >
            <Text className="mb-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
              Loại hiểm họa <Text className="text-danger">*</Text>
            </Text>

            <Dropdown<HazardType>
              items={hazardDropdownItems}
              value={selectedHazardType}
              width={dropdownWidth}
              maxHeight={280}
              onSelect={(item) => setValue("hazardType", item.value)}
              trigger={({ isOpen }) => (
                <View className="flex-row items-center justify-between h-[48px] rounded-xl border border-slate-300 bg-surface px-3 dark:border-slate-700">
                  <View className="flex-row items-center flex-1 mr-2">
                    <View className="mr-2.5 h-7 w-7 items-center justify-center rounded-lg bg-warning/10">
                      <Ionicons
                        name={selectedOption.icon}
                        size={17}
                        color={theme.colors.warning}
                      />
                    </View>
                    <Text
                      className="text-base text-text flex-1"
                      numberOfLines={1}
                    >
                      {selectedOption.label}
                    </Text>
                  </View>
                  <Ionicons
                    name={isOpen ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={theme.colors.textMuted}
                  />
                </View>
              )}
              renderItem={({ item, isSelected, onSelect }) => {
                const option = HAZARD_TYPE_OPTIONS.find(
                  (o) => o.type === item.value,
                );
                return (
                  <Pressable
                    onPress={onSelect}
                    className={`flex-row items-center justify-between px-3.5 py-2.5 active:bg-warning/10 ${
                      isSelected ? "bg-warning/10" : ""
                    }`}
                  >
                    <View className="flex-row items-center flex-1 mr-2">
                      <View
                        className={`mr-2.5 h-7 w-7 items-center justify-center rounded-lg ${
                          isSelected ? "bg-warning/20" : "bg-background"
                        }`}
                      >
                        <Ionicons
                          name={option?.icon || "warning-outline"}
                          size={16}
                          color={
                            isSelected
                              ? theme.colors.warning
                              : theme.colors.textMuted
                          }
                        />
                      </View>
                      <View className="flex-1">
                        <Text
                          className={`text-sm font-semibold ${
                            isSelected ? "text-warning" : "text-text"
                          }`}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                        {item.subtitle ? (
                          <Text
                            className="text-xs text-text-muted mt-0.5"
                            numberOfLines={1}
                          >
                            {item.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={theme.colors.warning}
                      />
                    )}
                  </Pressable>
                );
              }}
            />
            {errors.hazardType && (
              <Text className="mt-1 text-sm text-danger">
                {errors.hazardType.message}
              </Text>
            )}
          </View>

          {/* 3b. Bán kính ảnh hưởng (Tùy chọn) */}
          <View className="mt-4">
            <FormInput
              control={control}
              name="radiusMeters"
              label={`Bán kính ảnh hưởng (mét) — mặc định ${HAZARD_DANGER_RADIUS[selectedHazardType]}m`}
              placeholder={`Để trống để dùng mặc định (${HAZARD_DANGER_RADIUS[selectedHazardType]}m)`}
              keyboardType="numeric"
              formatValue={(text) => text.replace(/[^0-9]/g, "")}
              maxLength={4}
              error={errors.radiusMeters?.message}
            />
            <View className="mt-2 flex-row flex-wrap gap-2">
              <Pressable
                onPress={() =>
                  setValue("radiusMeters", HAZARD_DANGER_RADIUS[selectedHazardType], {
                    shouldValidate: true,
                  })
                }
                className={`rounded-lg border px-2.5 py-1 ${
                  Number(watch("radiusMeters")) === HAZARD_DANGER_RADIUS[selectedHazardType]
                    ? "border-warning bg-warning/15"
                    : "border-slate-300 bg-surface dark:border-slate-700"
                }`}
              >
                <Text className="text-xs font-medium text-text">
                  Mặc định ({HAZARD_DANGER_RADIUS[selectedHazardType]}m)
                </Text>
              </Pressable>
              {QUICK_RADIUS_OPTIONS.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => setValue("radiusMeters", r, { shouldValidate: true })}
                  className={`rounded-lg border px-2.5 py-1 ${
                    Number(watch("radiusMeters")) === r &&
                    r !== HAZARD_DANGER_RADIUS[selectedHazardType]
                      ? "border-warning bg-warning/15"
                      : "border-slate-300 bg-surface dark:border-slate-700"
                  }`}
                >
                  <Text className="text-xs font-medium text-text">{r}m</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* 4. Hình ảnh hiện trường (Bắt buộc) */}
          <View className="mt-4">
            <View className="flex-row items-center mb-1.5">
              <Text
                className={`text-sm font-medium ${
                  imageError
                    ? "text-danger"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Hình ảnh hiện trường <Text className="text-danger">*</Text>
              </Text>
              {selectedImages.length > 0 && (
                <View className="ml-2 rounded-full bg-warning/15 px-2 py-0.5">
                  <Text className="text-[10px] font-bold text-warning">
                    {selectedImages.length}/{MAX_IMAGES}
                  </Text>
                </View>
              )}
            </View>

            {selectedImages.length === 0 ? (
              <View
                className="rounded-2xl bg-warning/5 dark:bg-warning/10 p-4"
                style={{
                  borderWidth: 1.5,
                  borderStyle: "dashed",
                  borderColor: imageError
                    ? theme.colors.danger
                    : theme.colors.warning + "55",
                }}
              >
                <View className="items-center mb-3.5">
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-warning/15">
                    <Ionicons
                      name="image-outline"
                      size={22}
                      color={theme.colors.warning}
                    />
                  </View>
                  <Text className="text-xs text-text-muted mt-2 text-center">
                    Bắt buộc ít nhất 1 ảnh hiện trường (tối đa {MAX_IMAGES} ảnh)
                  </Text>
                </View>

                <View className="flex-row gap-3">
                  <Pressable
                    onPress={handleTakePhoto}
                    className="flex-1 flex-row items-center justify-center rounded-xl bg-warning/15 py-3 active:opacity-80"
                    style={{ gap: 6 }}
                  >
                    <Ionicons
                      name="camera"
                      size={18}
                      color={theme.colors.warning}
                    />
                    <Text className="text-xs font-bold text-warning">
                      Chụp ảnh
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handlePickImages}
                    className="flex-1 flex-row items-center justify-center rounded-xl bg-warning/15 py-3 active:opacity-80"
                    style={{ gap: 6 }}
                  >
                    <Ionicons
                      name="images"
                      size={18}
                      color={theme.colors.warning}
                    />
                    <Text className="text-xs font-bold text-warning">
                      Thư viện
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingVertical: 4, gap: 10 }}
              >
                {selectedImages.length < MAX_IMAGES && (
                  <>
                    <Pressable
                      onPress={handleTakePhoto}
                      className="h-[84px] w-[84px] items-center justify-center rounded-2xl bg-warning/5 dark:bg-warning/10 active:opacity-80"
                      style={{
                        borderWidth: 1.5,
                        borderStyle: "dashed",
                        borderColor: theme.colors.warning + "55",
                      }}
                    >
                      <Ionicons
                        name="camera"
                        size={22}
                        color={theme.colors.warning}
                      />
                      <Text className="text-[10px] font-semibold text-warning mt-1">
                        Chụp thêm
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={handlePickImages}
                      className="h-[84px] w-[84px] items-center justify-center rounded-2xl bg-warning/5 dark:bg-warning/10 active:opacity-80"
                      style={{
                        borderWidth: 1.5,
                        borderStyle: "dashed",
                        borderColor: theme.colors.warning + "55",
                      }}
                    >
                      <Ionicons
                        name="images"
                        size={20}
                        color={theme.colors.warning}
                      />
                      <Text className="text-[10px] font-semibold text-warning mt-1">
                        Thêm ảnh
                      </Text>
                    </Pressable>
                  </>
                )}

                {selectedImages.map((img, idx) => (
                  <View
                    key={`${img.uri}-${idx}`}
                    className="relative rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-surface"
                  >
                    <Pressable
                      onPress={() => {
                        setPreviewIndex(idx);
                        setIsPreviewVisible(true);
                      }}
                      className="active:opacity-80"
                    >
                      <Image
                        source={{ uri: img.uri }}
                        className="h-[84px] w-[84px] rounded-2xl"
                        resizeMode="cover"
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => handleRemoveImage(idx)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      className="absolute top-1 right-1 h-5 w-5 items-center justify-center rounded-full"
                      style={{ backgroundColor: "rgba(0,0,0,0.65)" }}
                    >
                      <Ionicons name="close" size={13} color="#ffffff" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            {imageError && (
              <Text className="mt-1 text-sm text-danger">{imageError}</Text>
            )}
          </View>

          {/* 5. Mô tả hiện trạng (FormInput đồng bộ với màn hình SOS) */}
          <FormInput
            control={control}
            name="description"
            label="Mô tả hiện trạng (Tùy chọn)"
            placeholder="Ví dụ: Nước ngập sâu hơn 1m, dòng chảy xiết, xe máy không qua được..."
            multiline
            numberOfLines={3}
            maxLength={1000}
            showCharCount
            wrapperClassName="mt-4 mb-6"
            error={errors.description?.message}
          />

          {/* Action Buttons */}
          <View className="flex-row gap-3">
            <Button
              title="Đóng"
              variant="outline"
              disabled={isSubmitting}
              onPress={() => router.back()}
              className="flex-1"
            />
            <Button
              title={isSubmitting ? "Đang gửi ..." : "GỬI BÁO CÁO"}
              variant="primary"
              disabled={isSubmitting}
              loading={isSubmitting}
              onPress={handleSubmit(onSubmit)}
              className="flex-[2]"
            />
          </View>
        </View>
      </ScreenContainer>

      {/* Modal chọn vị trí trên bản đồ (dùng chung toàn app) */}
      <MapLocationPickerModal
        visible={isMapPickerVisible}
        initialLatitude={hasValidCoords ? watchedLat : coords?.latitude}
        initialLongitude={hasValidCoords ? watchedLng : coords?.longitude}
        userLatitude={coords?.latitude}
        userLongitude={coords?.longitude}
        hasRealUserLocation={isRealLocation}
        pinColor={theme.colors.warning}
        enableRadiusPicker
        initialRadiusMeters={watchedRadius !== undefined ? Number(watchedRadius) : undefined}
        defaultRadiusMeters={HAZARD_DANGER_RADIUS[selectedHazardType]}
        onClose={() => setIsMapPickerVisible(false)}
        onConfirm={handleConfirmMapLocation}
      />

      <ImagePreviewModal
        visible={isPreviewVisible}
        images={selectedImages.map((img) => img.uri)}
        initialIndex={previewIndex}
        onClose={() => setIsPreviewVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}
