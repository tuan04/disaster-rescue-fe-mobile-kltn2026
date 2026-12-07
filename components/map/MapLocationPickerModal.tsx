import Button, { type ButtonVariant } from "@/components/common/Button";
import SearchBar from "@/components/common/SearchBar";
import UserLocationMarker from "@/components/map/UserLocationMarker";
import LocationSuggestionList from "@/components/sos/LocationSuggestionList";
import { MAP_STYLE_URL } from "@/constants/mapConfig";
import { useAppTheme } from "@/constants/theme";
import { createCircleGeoJsonFeature } from "@/helpers/route";
import {
  resolveAddress,
  reverseGeocode,
  searchGoongAutocomplete,
} from "@/services/dispatch.service";
import type { GoongPrediction } from "@/types/sos";
import { Ionicons } from "@expo/vector-icons";
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
} from "@maplibre/maplibre-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const DEFAULT_FALLBACK_LAT = 10.762622;
const DEFAULT_FALLBACK_LNG = 106.660172;
const PICKER_INITIAL_ZOOM = 16.5;
const QUICK_PICKER_RADII = [50, 100, 200, 500];

export interface MapLocationPickerModalProps {
  visible: boolean;
  initialLatitude?: number;
  initialLongitude?: number;
  userLatitude?: number;
  userLongitude?: number;
  hasRealUserLocation?: boolean;
  pinColor?: string;
  enableRadiusPicker?: boolean;
  initialRadiusMeters?: number;
  defaultRadiusMeters?: number;
  confirmButtonText?: string;
  confirmButtonVariant?: ButtonVariant;
  searchPlaceholder?: string;
  onClose: () => void;
  onConfirm: (location: {
    latitude: number;
    longitude: number;
    address: string;
    radiusMeters?: number;
  }) => void;
}

function extractLngLatFromEvent(e: any): [number, number] | null {
  const candidates = [
    e?.nativeEvent?.center,
    e?.nativeEvent?.lngLat,
    e?.geometry?.coordinates,
    e?.properties?.center,
    e?.center,
    e?.lngLat,
  ];
  for (const item of candidates) {
    if (
      Array.isArray(item) &&
      item.length >= 2 &&
      typeof item[0] === "number" &&
      typeof item[1] === "number" &&
      Number.isFinite(item[0]) &&
      Number.isFinite(item[1]) &&
      item[0] !== 0 &&
      item[1] !== 0
    ) {
      return [item[0], item[1]];
    }
  }
  const bounds = e?.nativeEvent?.bounds || e?.properties?.bounds || e?.bounds;
  if (Array.isArray(bounds)) {
    if (
      bounds.length === 2 &&
      Array.isArray(bounds[0]) &&
      Array.isArray(bounds[1])
    ) {
      return [
        (bounds[0][0] + bounds[1][0]) / 2,
        (bounds[0][1] + bounds[1][1]) / 2,
      ];
    }
    if (bounds.length === 4 && bounds.every((v) => typeof v === "number")) {
      return [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
    }
  }
  return null;
}

export default function MapLocationPickerModal({
  visible,
  initialLatitude,
  initialLongitude,
  userLatitude,
  userLongitude,
  hasRealUserLocation = false,
  pinColor,
  enableRadiusPicker = false,
  initialRadiusMeters,
  defaultRadiusMeters = 100,
  confirmButtonText = "Xác nhận vị trí này",
  confirmButtonVariant = "primary",
  searchPlaceholder = "Tìm kiếm địa điểm, tên đường...",
  onClose,
  onConfirm,
}: MapLocationPickerModalProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const accentColor = pinColor || theme.colors.warning;
  const [isRadiusInputFocused, setIsRadiusInputFocused] = useState(false);

  const cameraRef = useRef<CameraRef>(null);
  const geocodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGeocodedKeyRef = useRef<string | null>(null);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const skipSearchRef = useRef(false);

  const startLat =
    initialLatitude && initialLatitude !== 0
      ? initialLatitude
      : userLatitude && userLatitude !== 0
        ? userLatitude
        : DEFAULT_FALLBACK_LAT;
  const startLng =
    initialLongitude && initialLongitude !== 0
      ? initialLongitude
      : userLongitude && userLongitude !== 0
        ? userLongitude
        : DEFAULT_FALLBACK_LNG;

  const [pickedLat, setPickedLat] = useState<number>(startLat);
  const [pickedLng, setPickedLng] = useState<number>(startLng);
  const [pickedRadiusText, setPickedRadiusText] = useState<string>(
    String(initialRadiusMeters ?? defaultRadiusMeters),
  );
  const [address, setAddress] = useState<string>("");
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<GoongPrediction[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  const resolveCoordsAddress = useCallback((lat: number, lng: number) => {
    const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    if (lastGeocodedKeyRef.current === key) return;
    lastGeocodedKeyRef.current = key;

    if (geocodeTimerRef.current) {
      clearTimeout(geocodeTimerRef.current);
    }

    setIsGeocoding(true);
    geocodeTimerRef.current = setTimeout(async () => {
      try {
        const addr = await reverseGeocode(lat, lng);
        setAddress(addr || `Vị trí: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      } catch {
        setAddress(`Vị trí: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      } finally {
        setIsGeocoding(false);
      }
    }, 350);
  }, []);

  useEffect(() => {
    if (!visible) {
      setIsRadiusInputFocused(false);
      return;
    }
    setIsRadiusInputFocused(false);
    setPickedLat(startLat);
    setPickedLng(startLng);
    setPickedRadiusText(
      initialRadiusMeters != null && Number.isFinite(initialRadiusMeters)
        ? String(initialRadiusMeters)
        : String(defaultRadiusMeters),
    );
    setSearchQuery("");
    setSuggestions([]);
    lastGeocodedKeyRef.current = null;
    resolveCoordsAddress(startLat, startLng);

    return () => {
      if (geocodeTimerRef.current) clearTimeout(geocodeTimerRef.current);
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (searchAbortRef.current) searchAbortRef.current.abort();
    };
  }, [visible, startLat, startLng, initialRadiusMeters, defaultRadiusMeters, resolveCoordsAddress]);

  // Debounce tìm kiếm địa chỉ Goong Autocomplete
  useEffect(() => {
    if (!visible) {
      setIsRadiusInputFocused(false);
      return;
    }
    setIsRadiusInputFocused(false);

    if (skipSearchRef.current) {
      skipSearchRef.current = false;
      return;
    }

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (searchAbortRef.current) searchAbortRef.current.abort();

    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    let isCurrent = true;
    setIsSearching(true);

    searchTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      try {
        const biasLoc =
          userLatitude && userLongitude
            ? { latitude: userLatitude, longitude: userLongitude }
            : { latitude: pickedLat, longitude: pickedLng };
        const results = await searchGoongAutocomplete(
          trimmed,
          biasLoc,
          controller.signal,
        );
        if (isCurrent) setSuggestions(results);
      } catch {
        if (isCurrent) setSuggestions([]);
      } finally {
        if (isCurrent) setIsSearching(false);
      }
    }, 400);

    return () => {
      isCurrent = false;
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
      if (searchAbortRef.current) searchAbortRef.current.abort();
    };
  }, [visible, searchQuery, userLatitude, userLongitude, pickedLat, pickedLng]);

  const handleSelectSuggestion = useCallback(async (item: GoongPrediction) => {
    Keyboard.dismiss();
    setIsSearching(true);
    try {
      const { latitude, longitude, address: resolved } = await resolveAddress(
        item.description,
      );
      setPickedLat(latitude);
      setPickedLng(longitude);
      setAddress(resolved);
      lastGeocodedKeyRef.current = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
      skipSearchRef.current = true;
      setSearchQuery(resolved);
      setSuggestions([]);
      cameraRef.current?.flyTo({
        center: [longitude, latitude],
        zoom: PICKER_INITIAL_ZOOM,
        duration: 450,
      });
    } catch {
      Toast.show({
        type: "error",
        text1: "Không thể định vị địa chỉ này",
        text2: "Vui lòng chọn địa điểm khác hoặc kéo trực tiếp trên bản đồ.",
      });
    } finally {
      setIsSearching(false);
    }
  }, []);

  const handleRegionDidChange = useCallback(
    (e: any) => {
      const lngLat = extractLngLatFromEvent(e);
      if (!lngLat) return;
      const [lng, lat] = lngLat;
      setPickedLat(lat);
      setPickedLng(lng);
      resolveCoordsAddress(lat, lng);
    },
    [resolveCoordsAddress],
  );

  const handleMapPress = useCallback(
    (e: any) => {
      Keyboard.dismiss();
      setSuggestions([]);
      const lngLat = extractLngLatFromEvent(e);
      if (!lngLat) return;
      const [lng, lat] = lngLat;
      setPickedLat(lat);
      setPickedLng(lng);
      cameraRef.current?.flyTo({
        center: [lng, lat],
        zoom: PICKER_INITIAL_ZOOM,
        duration: 350,
      });
      resolveCoordsAddress(lat, lng);
    },
    [resolveCoordsAddress],
  );

  const handleRecenterToUser = useCallback(() => {
    if (!userLatitude || !userLongitude) return;
    Keyboard.dismiss();
    setSuggestions([]);
    setPickedLat(userLatitude);
    setPickedLng(userLongitude);
    cameraRef.current?.flyTo({
      center: [userLongitude, userLatitude],
      zoom: PICKER_INITIAL_ZOOM,
      duration: 400,
    });
    resolveCoordsAddress(userLatitude, userLongitude);
  }, [userLatitude, userLongitude, resolveCoordsAddress]);

  const parsedCustomRadius = useMemo(() => {
    const trimmed = pickedRadiusText.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed);
    if (!Number.isInteger(num) || num < 10 || num > 1000) return undefined;
    return num;
  }, [pickedRadiusText]);

  const isRadiusInputInvalid = useMemo(() => {
    const trimmed = pickedRadiusText.trim();
    if (!trimmed) return false;
    return parsedCustomRadius === undefined;
  }, [pickedRadiusText, parsedCustomRadius]);

  const effectivePreviewRadius = enableRadiusPicker
    ? (parsedCustomRadius ?? defaultRadiusMeters)
    : 0;

  const previewRadiusGeoJSON = useMemo(() => {
    if (!enableRadiusPicker || effectivePreviewRadius <= 0 || !pickedLat || !pickedLng) {
      return null;
    }
    return {
      type: "FeatureCollection" as const,
      features: [createCircleGeoJsonFeature(pickedLng, pickedLat, effectivePreviewRadius)],
    };
  }, [enableRadiusPicker, effectivePreviewRadius, pickedLat, pickedLng]);

  const handleConfirm = () => {
    if (enableRadiusPicker && isRadiusInputInvalid) {
      Toast.show({
        type: "warning",
        text1: "Bán kính chưa hợp lệ",
        text2: "Vui lòng nhập số nguyên từ 10 đến 1000 mét (hoặc để trống).",
      });
      return;
    }
    onConfirm({
      latitude: pickedLat,
      longitude: pickedLng,
      address:
        address.trim() || `${pickedLat.toFixed(5)}, ${pickedLng.toFixed(5)}`,
      ...(enableRadiusPicker ? { radiusMeters: parsedCustomRadius } : {}),
    });
  };

  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-background">
        {/* MapLibre Fullscreen */}
        <Map
          style={StyleSheet.absoluteFillObject}
          mapStyle={MAP_STYLE_URL}
          onRegionDidChange={handleRegionDidChange}
          onPress={handleMapPress}
          compass={false}
          attribution={false}
          logo={false}
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: [startLng, startLat],
              zoom: PICKER_INITIAL_ZOOM,
            }}
          />
          {previewRadiusGeoJSON ? (
            <GeoJSONSource id="pickerRadiusCircleSource" data={previewRadiusGeoJSON}>
              <Layer
                id="pickerRadiusCircleFill"
                type="fill"
                paint={{
                  "fill-color": accentColor,
                  "fill-opacity": 0.18,
                }}
              />
              <Layer
                id="pickerRadiusCircleStroke"
                type="line"
                paint={{
                  "line-color": accentColor,
                  "line-width": 2,
                  "line-opacity": 0.85,
                  "line-dasharray": [3, 2],
                }}
              />
            </GeoJSONSource>
          ) : null}
          {hasRealUserLocation && userLatitude && userLongitude ? (
            <UserLocationMarker
              latitude={userLatitude}
              longitude={userLongitude}
            />
          ) : null}
        </Map>

        {/* Ghim cố định chính giữa màn hình */}
        <View
          pointerEvents="none"
          style={StyleSheet.absoluteFillObject}
          className="items-center justify-center"
        >
          <View className="items-center" style={{ marginBottom: 34 }}>
            <Ionicons
              name="location"
              size={42}
              color={accentColor}
              style={{
                textShadowColor: "rgba(0,0,0,0.35)",
                textShadowOffset: { width: 0, height: 2 },
                textShadowRadius: 4,
              }}
            />
          </View>
        </View>

        {/* Top Bar: Nút quay lại + Thanh tìm kiếm vị trí */}
        <View
          style={{ paddingTop: insets.top + 10 }}
          className="absolute top-0 left-0 right-0 px-4"
        >
          <View className="flex-row items-center gap-2.5">
            <Pressable
              onPress={onClose}
              className="h-11 w-11 items-center justify-center rounded-xl bg-surface shadow-md active:opacity-80"
            >
              <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
            </Pressable>

            <View className="flex-1">
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                onClear={() => {
                  setSearchQuery("");
                  setSuggestions([]);
                }}
                placeholder={searchPlaceholder}
                isLoading={isSearching}
              />
            </View>
          </View>

          {suggestions.length > 0 && (
            <View className="mt-1">
              <LocationSuggestionList
                suggestions={suggestions}
                onSelectSuggestion={handleSelectSuggestion}
              />
            </View>
          )}
        </View>

        {/* Bottom Overlay: Nút định vị dịch xuống phía trên card + Card xác nhận */}
        <KeyboardAvoidingView
          behavior="padding"
          enabled={isRadiusInputFocused}
          keyboardVerticalOffset={-insets.bottom}
          className="absolute bottom-0 left-0 right-0"
        >
          {hasRealUserLocation && userLatitude && userLongitude ? (
            <View className="items-end px-4 mb-3">
              <Pressable
                onPress={handleRecenterToUser}
                className="h-11 w-11 items-center justify-center rounded-full bg-surface shadow-lg border border-gray-200 dark:border-gray-700 active:opacity-80"
              >
                <Ionicons name="locate" size={21} color={accentColor} />
              </Pressable>
            </View>
          ) : null}

          <View
            style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
            className="rounded-t-3xl bg-surface px-5 pt-4 shadow-2xl border-t border-gray-200 dark:border-gray-800"
          >
            <View className="flex-row items-start mb-3.5">
              <View
                className="mr-3 mt-0.5 h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: accentColor + "20" }}
              >
                <Ionicons name="location-sharp" size={20} color={accentColor} />
              </View>
              <View className="flex-1">
                <Text className="text-xs font-semibold text-text-muted">
                  Vị trí đã chọn
                </Text>
                {isGeocoding ? (
                  <View className="mt-1 flex-row items-center">
                    <ActivityIndicator size="small" color={accentColor} />
                    <Text className="ml-2 text-xs text-text-muted">
                      Đang xác định địa chỉ...
                    </Text>
                  </View>
                ) : (
                  <Text
                    className="mt-0.5 text-sm font-semibold text-text"
                    numberOfLines={2}
                  >
                    {address || `${pickedLat.toFixed(5)}, ${pickedLng.toFixed(5)}`}
                  </Text>
                )}
              </View>
            </View>

            {enableRadiusPicker && (
              <View className="mb-3.5 pt-2.5 border-t border-gray-100 dark:border-gray-800">
                <View className="mb-2 flex-row items-center justify-between gap-2">
                  <Text className="text-xs font-semibold text-text-muted flex-1">
                    Bán kính mô phỏng: <Text className="text-text font-bold">{effectivePreviewRadius}m</Text>
                  </Text>
                  <View className="flex-row items-center rounded-lg border border-gray-300 dark:border-gray-700 bg-background px-2.5 h-8 w-32">
                    <TextInput
                      value={pickedRadiusText}
                      onChangeText={(text) => setPickedRadiusText(text.replace(/[^0-9]/g, ""))}
                      onFocus={() => setIsRadiusInputFocused(true)}
                      onBlur={() => setIsRadiusInputFocused(false)}
                      placeholder="Khác (10-1000)"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="numeric"
                      maxLength={4}
                      className="flex-1 text-xs text-text py-0"
                    />
                    <Text className="text-[11px] font-medium text-text-muted ml-1">m</Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() => setPickedRadiusText(String(defaultRadiusMeters))}
                    className={`rounded-lg border px-2.5 py-1 ${
                      parsedCustomRadius === defaultRadiusMeters
                        ? "border-warning bg-warning/15"
                        : "border-gray-200 dark:border-gray-700"
                    }`}
                  >
                    <Text className="text-xs font-medium text-text">
                      Mặc định ({defaultRadiusMeters}m)
                    </Text>
                  </Pressable>
                  {QUICK_PICKER_RADII.map((r) => (
                    <Pressable
                      key={r}
                      onPress={() => setPickedRadiusText(String(r))}
                      className={`rounded-lg border px-2.5 py-1 ${
                        parsedCustomRadius === r && r !== defaultRadiusMeters
                          ? "border-warning bg-warning/15"
                          : "border-gray-200 dark:border-gray-700"
                      }`}
                    >
                      <Text className="text-xs font-medium text-text">{r}m</Text>
                    </Pressable>
                  ))}
                </View>
                {isRadiusInputInvalid && (
                  <Text className="mt-1.5 text-[11px] text-danger">
                    Nhập số nguyên từ 10 đến 1000m (hoặc bấm Mặc định).
                  </Text>
                )}
              </View>
            )}

            <Button
              title={confirmButtonText}
              variant={confirmButtonVariant}
              onPress={handleConfirm}
              className="w-full"
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
