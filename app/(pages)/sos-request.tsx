import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import SearchBar from "@/components/common/SearchBar";
import SegmentedTabs, {
  type SegmentedTabItem,
} from "@/components/common/SegmentedTabs";
import LocationSuggestionList from "@/components/sos/LocationSuggestionList";
import ReliefSupplySelector from "@/components/sos/ReliefSupplySelector";
import {
  type CreateSOSInput,
  hasPendingSelfSOSRequest,
} from "@/database/sos-request.repository";
import { useSubmitSOSMutation } from "@/hooks/queries/useSOSQueries";
import { resolveAddress, searchGoongAutocomplete } from "@/services/dispatch.service";
import {
  EMERGENCY_SMS_RECIPIENT,
  sendEmergencySOSviaSMS,
  type SOSMessageParams,
} from "@/services/sms.service";
import { SOSLocalSaveError } from "@/services/sos-sync.service";
import type { RootState } from "@/store";
import type { GoongPrediction, SOSFormValues } from "@/types/sos";
import { sosRequestSchema } from "@/validations/sosValidation";
import { Ionicons } from "@expo/vector-icons";
import { yupResolver } from "@hookform/resolvers/yup";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";

type LocationMode = "CURRENT_GPS" | "MANUAL_SEARCH";

const LOCATION_TABS: SegmentedTabItem<LocationMode>[] = [
  { key: "CURRENT_GPS", label: "Vị trí của tôi (GPS)", icon: "navigate" },
  { key: "MANUAL_SEARCH", label: "Hỗ trợ người khác", icon: "search" },
];

function offerEmergencySMS(
  input: SOSMessageParams,
  title: string,
  message: string,
  onDismiss?: () => void,
) {
  Alert.alert(
    title,
    `${message} Bạn có muốn mở tin nhắn cứu hộ tới ${EMERGENCY_SMS_RECIPIENT}?`,
    [
      { text: "Để sau", style: "cancel", onPress: onDismiss },
      {
        text: "Mở tin nhắn",
        onPress: async () => {
          try {
            await sendEmergencySOSviaSMS(input);
            onDismiss?.();
          } catch (error) {
            Toast.show({
              type: "error",
              text1: "Không thể mở tin nhắn SMS",
              text2: error instanceof Error ? error.message : `Vui lòng gửi SMS tới ${EMERGENCY_SMS_RECIPIENT}.`,
            });
          }
        },
      },
    ],
    { cancelable: false },
  );
}

export default function SOSRequestScreen() {
  const userPhone = useSelector((state: RootState) => state.auth.user?.phone);

  const [locationMode, setLocationMode] = useState<LocationMode>("CURRENT_GPS");
  const [selectedSupplies, setSelectedSupplies] = useState<string[]>([]);
  const [hasPendingSelf, setHasPendingSelf] = useState(false);
  const submitMutation = useSubmitSOSMutation();

  // Search Address Goong states
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GoongPrediction[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedLocationCoords, setSelectedLocationCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const skipSearchRef = useRef(false);

  // Lấy coords và cờ vị trí thật từ Redux store
  const { coords: gpsCoords, isRealLocation } = useSelector(
    (state: RootState) => state.location,
  );

  const handleBack = useCallback(() => {
    router.back();
  }, []);

  // Kiểm tra xem đã có ca cứu hộ cho bản thân đang chờ xử lý hay chưa (chạy 1 lần khi mount)
  useEffect(() => {
    const checkPendingSelf = async () => {
      try {
        const hasPending = await hasPendingSelfSOSRequest();
        setHasPendingSelf(hasPending);
      } catch (err) {
        console.error("Lỗi kiểm tra yêu cầu cứu hộ tự thân:", err);
      }
    };
    checkPendingSelf();
  }, []);

  // React Hook Form (chỉ validate khi submit/blur, không ép validate từng phím gõ)
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<SOSFormValues>({
    resolver: yupResolver(sosRequestSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: {
      reporterPhone: userPhone || "",
      content: "",
      latitude: gpsCoords?.latitude || 0,
      longitude: gpsCoords?.longitude || 0,
      locationAddress: "Vị trí GPS hiện tại của thiết bị",
    },
  });

  // Cập nhật SĐT nếu user đăng nhập
  useEffect(() => {
    if (userPhone) {
      setValue("reporterPhone", userPhone);
    }
  }, [userPhone, setValue]);

  // Cập nhật tọa độ từ GPS thiết bị khi dùng chế độ GPS (không gọi API bên ngoài)
  useEffect(() => {
    if (locationMode === "CURRENT_GPS") {
      if (isRealLocation && gpsCoords?.latitude && gpsCoords?.longitude) {
        setValue("latitude", gpsCoords.latitude);
        setValue("longitude", gpsCoords.longitude);
        setValue("locationAddress", "Vị trí GPS hiện tại của thiết bị");
      } else if (!isRealLocation) {
        setValue("latitude", 0);
        setValue("longitude", 0);
        setValue("locationAddress", "");
      }
    }
  }, [
    locationMode,
    isRealLocation,
    gpsCoords?.latitude,
    gpsCoords?.longitude,
    setValue,
  ]);

  // Debounce (400ms) gọi API Goong Autocomplete khi gõ từ khóa kèm AbortController
  useEffect(() => {
    if (locationMode !== "MANUAL_SEARCH") return;

    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const trimmedQuery = searchQuery.trim();
    if (!trimmedQuery || trimmedQuery.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    let isCurrent = true;
    setIsSearching(true);

    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const userLoc =
          gpsCoords?.latitude && gpsCoords?.longitude
            ? { latitude: gpsCoords.latitude, longitude: gpsCoords.longitude }
            : undefined;

        const results = await searchGoongAutocomplete(
          trimmedQuery,
          userLoc,
          controller.signal,
        );
        if (isCurrent && !controller.signal.aborted) {
          setSuggestions(results);
        }
      } catch (err: any) {
        if (
          isCurrent &&
          !controller.signal.aborted &&
          err?.name !== "CanceledError"
        ) {
          console.error("Lỗi tìm kiếm gợi ý địa chỉ Goong:", err);
        }
      } finally {
        if (isCurrent && !controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 400);

    return () => {
      isCurrent = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [searchQuery, locationMode, gpsCoords?.latitude, gpsCoords?.longitude]);

  const toggleSupply = useCallback((supply: string) => {
    setSelectedSupplies((prev) =>
      prev.includes(supply)
        ? prev.filter((item) => item !== supply)
        : [...prev, supply],
    );
  }, []);

  const handleClearAllSupplies = useCallback(() => {
    setSelectedSupplies([]);
  }, []);

  // Xử lý khi chọn một địa chỉ gợi ý từ Goong: gọi Geocode API để lấy tọa độ GPS chính xác
  const handleSelectSuggestion = useCallback(
    async (suggestion: GoongPrediction) => {
      setIsSearching(true);
      try {
        const { latitude, longitude, address } = await resolveAddress(suggestion.description);
        setValue("latitude", latitude);
        setValue("longitude", longitude);
        setValue("locationAddress", address);
        setSelectedLocationCoords({ lat: latitude, lng: longitude });
        setSuggestions([]);
        skipSearchRef.current = true;
        setSearchQuery(address);
        Toast.show({ type: "success", text1: "Đã xác định vị trí", text2: address });
      } catch (err) {
        console.error("Lỗi lấy tọa độ từ địa chỉ:", err);
        Toast.show({
          type: "error",
          text1: "Lỗi định vị",
          text2: "Không thể lấy tọa độ của địa chỉ này.",
        });
      } finally {
        setIsSearching(false);
      }
    },
    [setValue],
  );

  // Xử lý khi validation thất bại (chưa có tọa độ)
  const onInvalid = useCallback((formErrors: any) => {
    if (formErrors.latitude || formErrors.longitude) {
      Toast.show({
        type: "warning",
        text1: "Chưa có vị trí",
        text2: "Vui lòng bật GPS để gửi cứu hộ.",
      });
    }
  }, []);

  const onSubmit = (data: SOSFormValues) => {
    if (submitMutation.isPending) return;

    const description = data.content.trim();
    const input: CreateSOSInput = {
      requestType: locationMode === "CURRENT_GPS" ? "SELF" : "OTHER",
      reporterPhone: data.reporterPhone.trim(),
      content: selectedSupplies.length
        ? `${description}\n\nNhu yếu phẩm cần hỗ trợ: ${selectedSupplies.join(", ")}.`
        : description,
      latitude: data.latitude,
      longitude: data.longitude,
      address: data.locationAddress,
    };

    submitMutation.mutate(input, {
      onSuccess: (result) => {
        if (input.requestType === "SELF") setHasPendingSelf(true);

        if (result.mode === "ONLINE") {
          Toast.show({
            type: "success",
            text1: "Gửi cứu hộ thành công!",
            text2: "Máy chủ đã tiếp nhận yêu cầu cứu hộ của bạn.",
            visibilityTime: 6000,
          });
          handleBack();
          return;
        }

        const message = result.mode === "OFFLINE"
          ? "Thiết bị đang ngoại tuyến."
          : "Chưa xác nhận được máy chủ đã nhận yêu cầu.";
        offerEmergencySMS(input, "Đã lưu yêu cầu trên máy", message, handleBack);
      },
      onError: (error) => {
        console.error("SOS Submit Error:", error);
        const title = error instanceof SOSLocalSaveError
          ? "Chưa lưu được yêu cầu trên máy"
          : "Chưa xác nhận được yêu cầu";
        offerEmergencySMS(input, title, "Bạn có thể giữ lại nội dung để thử lại.");
      },
    });
  };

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
            title="Gửi cứu hộ khẩn cấp"
            subtitle="Thông tin sẽ được gửi lập tức đến đội cứu hộ gần nhất"
            onBackPress={handleBack}
          />
        }
      >

        {/* 1. Lựa chọn phương thức xác định vị trí */}
        <View>
          {/* Toggle 2 Tab Options */}
          <SegmentedTabs
            tabs={LOCATION_TABS}
            variant="underline"
            activeTab={locationMode}
            onChangeTab={(mode) => {
              setLocationMode(mode);
              if (mode === "CURRENT_GPS") {
                setSuggestions([]);
                setSelectedLocationCoords(null);
              }
            }}
          />

          {/* Thông báo nếu đã có ca cứu hộ cho bản thân đang chờ xử lý */}
          {locationMode === "CURRENT_GPS" && hasPendingSelf && (
            <View className="mt-2.5 flex-row items-center rounded-lg border border-amber-200 bg-amber-50 p-2.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <Ionicons name="time" size={16} color="#d97706" />
              <Text className="ml-2 flex-1 text-xs font-medium text-amber-800 dark:text-amber-200">
                Bạn đã có một yêu cầu cứu hộ cho bản thân đang chờ xử lý.
              </Text>
            </View>
          )}

          {/* Tab 2: Manual Goong Search */}
          {locationMode === "MANUAL_SEARCH" && (
            <View className="mt-4">
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                onClear={() => {
                  setSearchQuery("");
                  setSuggestions([]);
                  setSelectedLocationCoords(null);
                  setValue("latitude", 0);
                  setValue("longitude", 0);
                  setValue("locationAddress", "");
                }}
                placeholder="Nhập tên đường, phường/xã, quận/huyện..."
                isLoading={isSearching}
              />

              {/* Danh sách gợi ý từ Goong */}
              <LocationSuggestionList
                suggestions={suggestions}
                onSelectSuggestion={handleSelectSuggestion}
              />

              {/* Thông tin tọa độ sau khi chọn địa chỉ qua Goong */}
              {selectedLocationCoords && (
                <View className="mt-2.5 flex-row items-center rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <Ionicons name="checkmark-circle" size={16} color="#059669" />
                  <View className="ml-2 flex-1">
                    <Text className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                    Đã xác định tọa độ:
                    </Text>
                    <Text className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      Tọa độ: {selectedLocationCoords.lat.toFixed(5)},{" "}
                      {selectedLocationCoords.lng.toFixed(5)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* 2. Số điện thoại người gửi */}
        <FormInput
          control={control}
          name="reporterPhone"
          label="Số điện thoại liên hệ"
          icon="phone"
          keyboardType="phone-pad"
          maxLength={10}
          error={errors.reporterPhone?.message}
        />
        {/* 3. Nhu yếu phẩm cần hỗ trợ (Checkbox chọn nhanh) */}
        <ReliefSupplySelector
          selectedSupplies={selectedSupplies}
          onToggleSupply={toggleSupply}
          onClearAll={handleClearAllSupplies}
        />

        {/* 4. Mô tả chi tiết tình trạng cụ thể */}
        <FormInput
          control={control}
          name="content"
          label="Mô tả tình trạng cụ thể"
          labelClassName="font-bold text-text"
          placeholder="Ví dụ: Số lượng người bị nạn, nước ngập sâu bao nhiêu mét, có người già, trẻ nhỏ hoặc người bị thương..."
          multiline
          numberOfLines={3}
          maxLength={1000}
          showCharCount
          wrapperClassName="mt-1 mb-4"
          error={errors.content?.message}
        />

        {/* Lưu ý khẩn cấp */}
        <View className="mb-5 flex-row items-start rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/60 dark:bg-red-950/40">
          <Ionicons
            name="alert-circle"
            size={18}
            color="#dc2626"
            style={{ marginTop: 2 }}
          />
          <Text className="ml-2 flex-1 text-xs leading-4 text-red-800 dark:text-red-200">
            Vui lòng giữ liên lạc qua số điện thoại trên để đội cứu trợ xác nhận
            vị trí và hỗ trợ bạn tốt nhất.
          </Text>
        </View>

        {/* Action Buttons */}
        <View className="flex-row gap-3">
          <Button
            title="Đóng"
            variant="outline"
            disabled={submitMutation.isPending}
            onPress={handleBack}
            className="flex-1"
          />
          <Button
            title={
              submitMutation.isPending
                ? "Đang gửi ..."
                : locationMode === "CURRENT_GPS" && hasPendingSelf
                  ? "Đã gửi cứu hộ"
                  : "GỬI"
            }
            variant={
              locationMode === "CURRENT_GPS" && hasPendingSelf
                ? "outline"
                : "danger"
            }
            disabled={
              submitMutation.isPending ||
              (locationMode === "CURRENT_GPS" && hasPendingSelf)
            }
            loading={submitMutation.isPending}
            onPress={handleSubmit(onSubmit, onInvalid)}
            className="flex-[2]"
          />
        </View>
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}
