import CheckboxOption from "@/components/common/CheckboxOption";
import FieldGroup from "@/components/common/FieldGroup";
import { FilterBottomSheet } from "@/components/common/FilterBottomSheet";
import FilterIconButton from "@/components/common/FilterIconButton";
import ScreenContainer from "@/components/common/ScreenContainer";
import SearchBar from "@/components/common/SearchBar";
import MapClusterMarker from "@/components/map/MapClusterMarker";
import MapPointDetailBottomSheet from "@/components/map/MapPointDetailBottomSheet";
import MapPointMarker from "@/components/map/MapPointMarker";
import UserLocationMarker from "@/components/map/UserLocationMarker";
import LocationSuggestionList from "@/components/sos/LocationSuggestionList";
import { MAP_STYLE_URL, TIME_OPTIONS } from "@/constants/mapConfig";
import { useLocation } from "@/hooks/useLocation";
import { useMapClustering } from "@/hooks/useMapClustering";
import { useMapPoints } from "@/hooks/useMapPoints";
import { useRescue } from "@/hooks/useRescue";
import {
    resolveAddress,
    searchGoongAutocomplete,
} from "@/services/dispatch.service";
import type { MapPointRes } from "@/types/map";
import type { GoongPrediction } from "@/types/sos";
import { Ionicons } from "@expo/vector-icons";
import { BottomSheetModal } from "@gorhom/bottom-sheet";
import {
    Camera,
    type CameraRef,
    Map,
    Marker,
} from "@maplibre/maplibre-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Keyboard,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useTheme } from "@/constants/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function MapScreen() {
    const insets = useSafeAreaInsets();
    const theme = useTheme();
    const cameraRef = useRef<CameraRef>(null);

    const criteriaSheetRef = useRef<BottomSheetModal>(null);
    const timeSheetRef = useRef<BottomSheetModal>(null);
    const detailSheetRef = useRef<BottomSheetModal>(null);

    // Vòng lặp animation nhấp nháy dùng chung cho toàn bộ điểm SOS trên bản đồ (chỉ chạy 1 loop duy nhất)
    const sharedPulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const pulseLoop = Animated.loop(
            Animated.timing(sharedPulseAnim, {
                toValue: 1,
                duration: 1800,
                useNativeDriver: true,
            })
        );
        pulseLoop.start();
        return () => pulseLoop.stop();
    }, [sharedPulseAnim]);

    const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
    const [zoomLevel] = useState<number>(14);

    // Thanh tìm kiếm địa điểm (Goong Autocomplete)
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [suggestions, setSuggestions] = useState<GoongPrediction[]>([]);
    const [isSearching, setIsSearching] = useState<boolean>(false);
    const [searchedLocation, setSearchedLocation] = useState<{
        latitude: number;
        longitude: number;
    } | null>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const searchAbortRef = useRef<AbortController | null>(null);
    const skipSearchRef = useRef(false);

    // User location hook
    const {
        coords,
        loading: isLocationLoading,
        isRealLocation,
        permissionDenied,
        refresh: refreshLocation,
        heading,
    } = useLocation();

    const currentLat = coords.latitude;
    const currentLng = coords.longitude;

    // Custom Hooks
    const {
        mapPoints,
        isPointsLoading,
        selectedHours,
        setSelectedHours,
        activeCriteriaCount,
        criteriaSections,
        handleClearCriteriaFilter,
        handleClearTimeFilter,
    } = useMapPoints();

    const {
        clustersToRender,
        handleRegionDidChange,
        handleClusterPress,
    } = useMapClustering({ mapPoints, cameraRef });

    const { handleRescue, isAccepting } = useRescue({
        isRealLocation,
        permissionDenied,
        refreshLocation,
        currentLat,
        currentLng,
        detailSheetRef,
    });

    const handleFlyToUserLocation = useCallback(() => {
        if (coords && cameraRef.current) {
            cameraRef.current.flyTo({
                center: [coords.longitude, coords.latitude],
                zoom: 15,
                duration: 1000,
            });
        }
    }, [coords]);

    const handleOpenCriteriaSheet = useCallback(() => {
        criteriaSheetRef.current?.present();
    }, []);

    const handleOpenTimeSheet = useCallback(() => {
        timeSheetRef.current?.present();
    }, []);

    const handleMarkerPress = useCallback((point: MapPointRes) => {
        if (Keyboard.isVisible()) {
            Keyboard.dismiss();
        }
        setSuggestions((prev) => (prev.length > 0 ? [] : prev));
        setSelectedPointId(point.id);
        detailSheetRef.current?.present();
    }, []);

    // Debounce tìm kiếm địa chỉ Goong Autocomplete
    useEffect(() => {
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
                const userLoc =
                    currentLat && currentLng
                        ? { latitude: currentLat, longitude: currentLng }
                        : undefined;
                const results = await searchGoongAutocomplete(
                    trimmed,
                    userLoc,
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
    }, [searchQuery, currentLat, currentLng]);

    const handleSelectSuggestion = useCallback(async (item: GoongPrediction) => {
        Keyboard.dismiss();
        setIsSearching(true);
        try {
            const { latitude, longitude, address } = await resolveAddress(
                item.description,
            );
            setSearchedLocation({ latitude, longitude });
            skipSearchRef.current = true;
            setSearchQuery(address);
            setSuggestions([]);
            cameraRef.current?.flyTo({
                center: [longitude, latitude],
                zoom: 16,
                duration: 700,
            });
        } catch {
            Toast.show({
                type: "error",
                text1: "Không thể định vị địa chỉ này",
                text2: "Vui lòng thử chọn một địa điểm khác.",
            });
        } finally {
            setIsSearching(false);
        }
    }, []);

    if (isLocationLoading) {
        return (
            <ScreenContainer className="flex-1 justify-center items-center">
                <ActivityIndicator size="large" />
            </ScreenContainer>
        );
    }

    return (
        <ScreenContainer isEdgeToEdge={true} className="flex-1">
            <Map
                style={StyleSheet.absoluteFillObject}
                mapStyle={MAP_STYLE_URL}
                onRegionDidChange={handleRegionDidChange}
                onPress={() => {
                    Keyboard.dismiss();
                    setSuggestions([]);
                }}
                compass={false}
                attribution={false}
                logo={false}
            >
                <Camera
                    ref={cameraRef}
                    initialViewState={{
                        center: [currentLng, currentLat],
                        zoom: zoomLevel,
                    }}
                />
                <UserLocationMarker
                    latitude={currentLat}
                    longitude={currentLng}
                    heading={heading}
                    permissionDenied={permissionDenied}
                />

                {clustersToRender.map((item) => {
                    if (
                        item.isCluster &&
                        item.clusterId !== undefined &&
                        item.pointCount !== undefined
                    ) {
                        return (
                            <MapClusterMarker
                                key={item.id}
                                id={item.id}
                                pointType={item.pointType}
                                count={item.pointCount}
                                coordinates={item.coordinates}
                                onPress={() =>
                                    handleClusterPress(
                                        item.pointType,
                                        item.clusterId!,
                                        item.coordinates,
                                    )
                                }
                            />
                        );
                    }

                    if (item.point) {
                        return (
                            <MapPointMarker
                                key={item.id}
                                point={item.point}
                                onPress={handleMarkerPress}
                                sharedPulseAnim={sharedPulseAnim}
                            />
                        );
                    }

                    return null;
                })}

                {searchedLocation && (
                    <Marker
                        id="map-searched-location"
                        lngLat={[searchedLocation.longitude, searchedLocation.latitude]}
                        anchor="bottom"
                    >
                        <Ionicons
                            name="location"
                            size={34}
                            color={theme.colors.primary}
                        />
                    </Marker>
                )}
            </Map>

            {/* Thanh tìm kiếm địa điểm */}
            <View
                className="absolute left-4 right-4 z-20"
                style={{ top: insets.top + 10 }}
            >
                <SearchBar
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    onClear={() => {
                        setSearchQuery("");
                        setSuggestions([]);
                        setSearchedLocation(null);
                    }}
                    placeholder="Tìm kiếm địa điểm, tên đường..."
                    isLoading={isSearching}
                />
                {suggestions.length > 0 && (
                    <View className="mt-1">
                        <LocationSuggestionList
                            suggestions={suggestions}
                            onSelectSuggestion={handleSelectSuggestion}
                        />
                    </View>
                )}
            </View>

            <View
                className="absolute right-4 flex-col gap-2.5 z-10"
                style={{ top: insets.top + 68 }}
            >
                <FilterIconButton
                    iconName="funnel"
                    onPress={handleOpenCriteriaSheet}
                    count={activeCriteriaCount}
                />
                <FilterIconButton
                    iconName="time"
                    onPress={handleOpenTimeSheet}
                    count={selectedHours ? 1 : 0}
                />
            </View>

            <Pressable
                onPress={handleFlyToUserLocation}
                className="absolute right-4 bg-white dark:bg-slate-800 w-12 h-12 rounded-full items-center justify-center elevation-5 active:opacity-70 z-10"
                style={{ bottom: 24 }}
            >
                <Ionicons name="locate" size={22} color={theme.colors.primary} />
            </Pressable>

            <FilterBottomSheet
                ref={criteriaSheetRef}
                title="Lọc Tiêu Chí"
                activeCount={activeCriteriaCount}
                onClear={handleClearCriteriaFilter}
                snapPoints={["65%", "90%"]}
            >
                {criteriaSections.map((section) => (
                    <FieldGroup
                        key={section.label}
                        label={section.label}
                        labelStyle={{ color: theme.colors.primary }}
                        className="flex-col gap-1"
                        fields={Object.entries(section.options).map(([key, label]) => (
                            <CheckboxOption
                                key={key}
                                label={label}
                                checked={section.selected?.includes(key) ?? false}
                                onToggle={() => section.onToggle(key)}
                            />
                        ))}
                    />
                ))}
            </FilterBottomSheet>

            <FilterBottomSheet
                ref={timeSheetRef}
                title="Thời Gian Đăng"
                activeCount={selectedHours ? 1 : 0}
                onClear={handleClearTimeFilter}
                snapPoints={["50%", "75%"]}
            >
                <FieldGroup
                    label="Hiển thị thông tin đăng trong"
                    labelStyle={{ color: theme.colors.primary }}
                    className="flex-col gap-1"
                    fields={TIME_OPTIONS.map((opt) => (
                        <CheckboxOption
                            key={opt.hours}
                            label={opt.label}
                            checked={selectedHours === opt.hours}
                            onToggle={() =>
                                setSelectedHours((prev) =>
                                    prev === opt.hours ? undefined : opt.hours,
                                )
                            }
                        />
                    ))}
                />
            </FilterBottomSheet>

            <MapPointDetailBottomSheet
                ref={detailSheetRef}
                pointId={selectedPointId}
                onDismiss={() => setSelectedPointId(null)}
                onRescue={handleRescue}
                isAccepting={isAccepting}
            />

            {isPointsLoading && (
                <View
                    className="absolute right-4 bg-white/90 dark:bg-gray-900/90 p-2 rounded-full elevation-4"
                    style={{ top: insets.top + 178 }}
                >
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                </View>
            )}
        </ScreenContainer>
    );
}
