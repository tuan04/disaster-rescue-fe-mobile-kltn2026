import Button from "@/components/common/Button";
import FormInput from "@/components/common/FormInput";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import SearchBar from "@/components/common/SearchBar";
import LocationSuggestionList from "@/components/sos/LocationSuggestionList";
import ReliefSupplySelector from "@/components/sos/ReliefSupplySelector";
import { hasPendingSelfSOSRequest } from "@/database/sos-request.repository";
import { ApiError } from "@/services/api";
import {
  geocodeAddress,
  searchGoongAutocomplete,
} from "@/services/dispatch.service";
import { submitSOSRequest } from "@/services/sos-sync.service";
import type { RootState } from "@/store";
import type { GoongPrediction, SOSFormValues } from "@/types/sos";
import { sosRequestSchema } from "@/validations/sosValidation";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useSelector } from "react-redux";
import { sendEmergencySOSviaSMS } from "@/services/sms.service";

type LocationMode = "CURRENT_GPS" | "MANUAL_SEARCH";

export default function SOSRequestScreen() {
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const userPhone = user?.phone;

  const [locationMode, setLocationMode] = useState<LocationMode>("CURRENT_GPS");
  const [selectedSupplies, setSelectedSupplies] = useState<string[]>([]);
  const [hasPendingSelf, setHasPendingSelf] = useState(false);
  const queryClient = useQueryClient();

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
        // const hasPending = await hasPendingSelfSOSRequest();
        // setHasPendingSelf(hasPending);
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
        // 1. Gọi Goong Geocode API bằng địa chỉ gợi ý
        const geocodeResult = await geocodeAddress(suggestion.description);
        let lat: number | null = null;
        let lng: number | null = null;
        let resolvedAddress = suggestion.description;

        if (geocodeResult && geocodeResult.geometry?.location) {
          lat = geocodeResult.geometry.location.lat;
          lng = geocodeResult.geometry.location.lng;
          resolvedAddress =
            geocodeResult.formatted_address || suggestion.description;
        } else {
          // Fallback expo-location geocoder nếu Goong geocode không có kết quả
          const [expoResult] = await Location.geocodeAsync(
            suggestion.description,
          );
          if (expoResult) {
            lat = expoResult.latitude;
            lng = expoResult.longitude;
          }
        }

        if (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng)) {
          setValue("latitude", lat);
          setValue("longitude", lng);
          setValue("locationAddress", resolvedAddress);
          setSelectedLocationCoords({ lat, lng });
          setSuggestions([]);
          skipSearchRef.current = true;
          setSearchQuery(resolvedAddress);
          Toast.show({
            type: "success",
            text1: "Đã xác định vị trí",
            text2: resolvedAddress,
          });
        } else {
          Toast.show({
            type: "error",
            text1: "Lỗi địa chỉ",
            text2: "Không thể xác định tọa độ từ địa chỉ đã chọn.",
          });
        }
      } catch (err) {
        console.error("Lỗi lấy tọa độ từ địa chỉ Goong:", err);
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

  // Mutation quản lý gửi yêu cầu cứu hộ qua React Query
  const submitMutation = useMutation({
    mutationFn: async (data: SOSFormValues) => {
      const userDesc = (data.content || "").trim();
      const suppliesParagraph =
        selectedSupplies.length > 0
          ? `Nhu yếu phẩm cần hỗ trợ: ${selectedSupplies.join(", ")}.`
          : "";

      const finalContent = [userDesc, suppliesParagraph]
        .filter(Boolean)
        .join("\n\n");

      return await submitSOSRequest({
        requestType: locationMode === "CURRENT_GPS" ? "SELF" : "OTHER",
        reporterPhone: data.reporterPhone.trim(),
        content: finalContent,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        address: data.locationAddress || undefined,
      });
    },
    onSuccess: (result, variables) => {
      if (locationMode === "CURRENT_GPS") {
        setHasPendingSelf(true);
      }

      queryClient.invalidateQueries({ queryKey: ["my-sos-requests"] });
      queryClient.invalidateQueries({ queryKey: ["active-synced-sos"] });

      if (result.mode === "ONLINE") {
        Toast.show({
          type: "success",
          text1: "Gửi cứu hộ thành công!",
          text2: "Yêu cầu khẩn cấp của bạn đã được chuyển tới Đội cứu hộ.",
          visibilityTime: 6000,
        });
        handleBack();
      } else {
        // Mode OFFLINE hoặc OFFLINE_FALLBACK khi mất kết nối mạng
        Toast.show({
          type: "info",
          text1: "Đã lưu ngoại tuyến",
          text2:
            "Không có kết nối mạng. Yêu cầu cứu hộ đã được lưu an toàn trên máy.",
          visibilityTime: 4000,
        });

        const userDesc = (variables.content || "").trim();
        const suppliesParagraph =
          selectedSupplies.length > 0
            ? `Nhu yếu phẩm cần hỗ trợ: ${selectedSupplies.join(", ")}.`
            : "";
        const finalContent = [userDesc, suppliesParagraph]
          .filter(Boolean)
          .join("\n\n");

        if (isAuthenticated) {
          Alert.alert(
            "Mất kết nối Internet",
            "Yêu cầu đã được lưu vào máy. Bạn có muốn gửi tin nhắn SMS cứu hộ khẩn cấp tới tổng đài 0382452672 ngay bây giờ?",
            [
              {
                text: "Để sau",
                style: "cancel",
                onPress: () => handleBack(),
              },
              {
                text: "Gửi SMS ngay",
                style: "destructive",
                onPress: async () => {
                  try {
                    await sendEmergencySOSviaSMS({
                      content: finalContent,
                      latitude: Number(variables.latitude),
                      longitude: Number(variables.longitude),
                    });
                  } catch (smsErr: any) {
                    Toast.show({
                      type: "error",
                      text1: "Không thể mở tin nhắn SMS",
                      text2:
                        smsErr?.message || "Vui lòng tự gửi SMS tới 0382452672",
                    });
                  } finally {
                    handleBack();
                  }
                },
              },
            ],
            { cancelable: false },
          );
        } else {
          Alert.alert(
            "Mất kết nối Internet",
            "Yêu cầu cứu hộ đã được lưu an toàn vào máy. Tính năng gửi tin nhắn SMS cứu hộ khẩn cấp yêu cầu bạn phải đăng nhập tài khoản.",
            [
              {
                text: "Đóng",
                style: "cancel",
                onPress: () => handleBack(),
              },
              {
                text: "Đăng nhập",
                onPress: () => {
                  handleBack();
                  router.push("/(auth)/login");
                },
              },
            ],
            { cancelable: false },
          );
        }
      }
    },
    onError: (error: any, variables: SOSFormValues) => {
      console.error("SOS Submit Error:", error);
      const userDesc = (variables.content || "").trim();
      const suppliesParagraph =
        selectedSupplies.length > 0
          ? `Nhu yếu phẩm cần hỗ trợ: ${selectedSupplies.join(", ")}.`
          : "";
      const finalContent = [userDesc, suppliesParagraph]
        .filter(Boolean)
        .join("\n\n");

      const handleShowErrorToast = () => {
        if (error instanceof ApiError) {
          Toast.show({
            type: "error",
            text1: `Lỗi (${error.code})`,
            text2: error.message,
          });
        } else {
          Toast.show({
            type: "error",
            text1: "Lỗi gửi yêu cầu",
            text2: error?.message || "Đã xảy ra lỗi khi gửi yêu cầu cứu hộ.",
          });
        }
      };

      if (isAuthenticated) {
        Alert.alert(
          "Lỗi kết nối mạng",
          "Không thể gửi yêu cầu cứu hộ qua mạng. Bạn có muốn chuyển sang gửi tin nhắn SMS khẩn cấp tới 0382452672?",
          [
            {
              text: "Hủy",
              style: "cancel",
              onPress: handleShowErrorToast,
            },
            {
              text: "Gửi SMS ngay",
              style: "destructive",
              onPress: async () => {
                try {
                  await sendEmergencySOSviaSMS({
                    content: finalContent,
                    latitude: Number(variables.latitude),
                    longitude: Number(variables.longitude),
                  });
                } catch (smsErr: any) {
                  Toast.show({
                    type: "error",
                    text1: "Không thể mở tin nhắn SMS",
                    text2:
                      smsErr?.message || "Vui lòng tự gửi SMS tới 0382452672",
                  });
                } finally {
                  handleBack();
                }
              },
            },
          ],
          { cancelable: false },
        );
      } else {
        Alert.alert(
          "Lỗi gửi yêu cầu",
          "Không thể gửi yêu cầu cứu hộ qua mạng. Bạn cần đăng nhập tài khoản để sử dụng tính năng gửi SMS cứu hộ khẩn cấp.",
          [
            {
              text: "Đóng",
              style: "cancel",
              onPress: handleShowErrorToast,
            },
            {
              text: "Đăng nhập",
              onPress: () => {
                handleShowErrorToast();
                router.push("/(auth)/login");
              },
            },
          ],
          { cancelable: false },
        );
      }
    },

  });

  const onSubmit = useCallback(
    (data: SOSFormValues) => {
      if (submitMutation.isPending) return;
      submitMutation.mutate(data);
    },
    [submitMutation],
  );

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
        style={{
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 36,
        }}
      >

        {/* 1. Lựa chọn phương thức xác định vị trí */}
        <View>
          {/* Toggle 2 Tab Options */}
          <View className="flex-row rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
            <Pressable
              onPress={() => {
                setLocationMode("CURRENT_GPS");
                setSuggestions([]);
                setSelectedLocationCoords(null);
              }}
              className={`flex-1 flex-row items-center justify-center rounded-lg py-2.5 ${locationMode === "CURRENT_GPS"
                ? "bg-red-600"
                : "bg-transparent"
                }`}
            >
              <Ionicons
                name="navigate"
                size={16}
                color={locationMode === "CURRENT_GPS" ? "#ffffff" : "#64748b"}
              />
              <Text
                className={`ml-1.5 text-xs font-bold ${locationMode === "CURRENT_GPS"
                  ? "text-white"
                  : "text-gray-600 dark:text-gray-300"
                  }`}
              >
                Vị trí của tôi (GPS)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setLocationMode("MANUAL_SEARCH")}
              className={`flex-1 flex-row items-center justify-center rounded-lg py-2.5 ${locationMode === "MANUAL_SEARCH"
                ? "bg-red-600"
                : "bg-transparent"
                }`}
            >
              <Ionicons
                name="search"
                size={16}
                color={locationMode === "MANUAL_SEARCH" ? "#ffffff" : "#64748b"}
              />
              <Text
                className={`ml-1.5 text-xs font-bold ${locationMode === "MANUAL_SEARCH"
                  ? "text-white"
                  : "text-gray-600 dark:text-gray-300"
                  }`}
              >
                Hỗ trợ người khác
              </Text>
            </Pressable>
          </View>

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
                      Đã xác định tọa độ từ Goong:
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
