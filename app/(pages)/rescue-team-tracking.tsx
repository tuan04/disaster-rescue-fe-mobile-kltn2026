import ScreenContainer from "@/components/common/ScreenContainer";
import RescueTeamMarker from "@/components/map/RescueTeamMarker";
import RescueTrackingBottomSheet from "@/components/map/RescueTrackingBottomSheet";
import RoutePolyline from "@/components/map/RoutePolyline";
import RouteHazardLayer from "@/components/map/RouteHazardLayer";
import TargetPointMarker from "@/components/map/TargetPointMarker";
import { MAP_STYLE_URL } from "@/constants/mapConfig";
import { useRescueChatBubble } from "@/contexts/RescueChatBubbleContext";
import { makePhoneCall } from "@/helpers/phone";
import { getCoordinatesBounds } from "@/helpers/route";
import { useRescueTracking } from "@/hooks/useRescueTracking";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import BottomSheet from "@gorhom/bottom-sheet";
import {
  Camera,
  type CameraRef,
  Map,
} from "@maplibre/maplibre-react-native";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
} from "react-native";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function RescueTeamTrackingScreen() {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraRef>(null);
  const trackingSheetRef = useRef<BottomSheet>(null);
  const {
    activateAndOpenChat,
    syncActiveSessionTitle,
    unreadCount: chatUnreadCount,
  } = useRescueChatBubble();

  // Nhận params từ router: requestId, targetLat, targetLng
  const params = useLocalSearchParams<{
    requestId?: string;
    targetLat?: string;
    targetLng?: string;
  }>();

  const requestId = params.requestId;
  const targetLat =
    params.targetLat && Number.isFinite(parseFloat(params.targetLat))
      ? parseFloat(params.targetLat)
      : null;
  const targetLng =
    params.targetLng && Number.isFinite(parseFloat(params.targetLng))
      ? parseFloat(params.targetLng)
      : null;

  // Hook theo dõi thời gian thực
  const {
    assignment,
    teamLocation,
    targetLocation,
    currentStatus,
    isLoading,
    distanceText,
    durationText,
    routeGeoJSON,
    routeHazards,
  } = useRescueTracking({
    requestId,
    targetLat,
    targetLng,
  });

  const isWaitingForTeam = currentStatus === "PENDING" || !assignment;

  const hasExitedRef = useRef(false);

  // Tự động đóng màn hình khi ca cứu hộ bị hủy hoặc đã hoàn thành
  useEffect(() => {
    if (hasExitedRef.current) return;

    if (currentStatus === "CANCELED" || currentStatus === "CANCELLED") {
      hasExitedRef.current = true;
      Alert.alert(
        "Ca cứu hộ đã bị hủy",
        "Ca cứu hộ này đã được hủy bởi đội cứu hộ hoặc điều phối viên.",
        [{ text: "Đóng" }],
      );
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(app)");
      }
      return;
    }

    if (currentStatus === "COMPLETED" || currentStatus === "SAFE") {
      hasExitedRef.current = true;
      Alert.alert(
        "Nhiệm vụ cứu hộ hoàn thành",
        "Đội cứu hộ đã hoàn thành nhiệm vụ và xác nhận an toàn.",
        [{ text: "Đồng ý" }],
      );
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/(app)");
      }
    }
  }, [currentStatus]);

  const [isFollowingTeam, setIsFollowingTeam] = useState<boolean>(true);
  const isFlyingRef = useRef<boolean>(false);

  // Căn chỉnh Camera khi mới vào hoặc khi bấm "Xem toàn cảnh"
  const handleFitBoundsAll = useCallback(() => {
    if (!cameraRef.current) return;

    const coordsList: number[][] = [];
    if (targetLng !== null && targetLat !== null) {
      coordsList.push([targetLng, targetLat]);
    }
    const loc = targetLocation || teamLocation;
    if (loc?.longitude && loc?.latitude) {
      coordsList.push([loc.longitude, loc.latitude]);
    }

    if (coordsList.length >= 2) {
      const bounds = getCoordinatesBounds(coordsList);
      if (bounds) {
        setIsFollowingTeam(false);
        isFlyingRef.current = true;
        cameraRef.current.setStop({
          bounds,
          pitch: 0,
          bearing: 0,
          padding: {
            top: insets.top + 80,
            left: 50,
            bottom: isWaitingForTeam ? insets.bottom + 120 : insets.bottom + 260,
            right: 50,
          },
          duration: 800,
        });
        setTimeout(() => {
          isFlyingRef.current = false;
        }, 850);
        return;
      }
    }

    // Fallback nếu chỉ có 1 tọa độ
    const centerLng = loc?.longitude || targetLng || 106.66;
    const centerLat = loc?.latitude || targetLat || 10.76;
    setIsFollowingTeam(false);
    isFlyingRef.current = true;
    cameraRef.current.flyTo({
      center: [centerLng, centerLat],
      zoom: 15,
      pitch: 0,
      bearing: 0,
      duration: 800,
    });
    setTimeout(() => {
      isFlyingRef.current = false;
    }, 850);
  }, [
    targetLat,
    targetLng,
    targetLocation,
    teamLocation,
    insets.top,
    insets.bottom,
    isWaitingForTeam,
  ]);

  // Lần đầu tải dữ liệu xong tự động fit camera để nhìn thấy cả 2 điểm
  const initialFitDoneRef = useRef(false);
  useEffect(() => {
    if (initialFitDoneRef.current) return;
    if (
      (targetLat && targetLng && (targetLocation?.latitude || teamLocation?.latitude)) ||
      (targetLat && targetLng && assignment)
    ) {
      initialFitDoneRef.current = true;
      setTimeout(() => {
        handleFitBoundsAll();
      }, 600);
    }
  }, [targetLat, targetLng, targetLocation?.latitude, teamLocation?.latitude, assignment, handleFitBoundsAll]);

  // Tự động di chuyển camera bám theo xe cứu hộ: Sử dụng targetLocation để MapLibre trượt mượt natively trong 1000ms
  useEffect(() => {
    const loc = targetLocation || teamLocation;
    if (!cameraRef.current || !loc || !isFollowingTeam || isFlyingRef.current) {
      return;
    }

    cameraRef.current.setStop({
      center: [loc.longitude, loc.latitude],
      zoom: 16,
      pitch: 45,
      bearing: loc.heading || 0,
      duration: 1000,
      padding: {
        top: insets.top + 70,
        bottom: insets.bottom + 260,
        left: 20,
        right: 20,
      },
    });
  }, [
    targetLocation?.latitude,
    targetLocation?.longitude,
    targetLocation?.heading,
    isFollowingTeam,
    insets.top,
    insets.bottom,
    targetLocation,
    teamLocation,
  ]);


  // Ưu tiên góc bám theo xe cứu hộ, nếu chưa có xe thì căn chỉnh về điểm cứu hộ
  const handleRecenter = useCallback(() => {
    if (!cameraRef.current) return;

    if (teamLocation?.longitude && teamLocation?.latitude) {
      setIsFollowingTeam(true);
      isFlyingRef.current = true;
      cameraRef.current.flyTo({
        center: [teamLocation.longitude, teamLocation.latitude],
        zoom: 16,
        pitch: 45,
        bearing: teamLocation.heading || 0,
        duration: 800,
      });
      setTimeout(() => {
        isFlyingRef.current = false;
      }, 850);
      return;
    }

    // Nếu chưa có vị trí đội cứu hộ thì đưa camera về điểm cứu hộ của người dân
    if (targetLng !== null && targetLat !== null) {
      setIsFollowingTeam(false);
      isFlyingRef.current = true;
      cameraRef.current.flyTo({
        center: [targetLng, targetLat],
        zoom: 15,
        pitch: 0,
        bearing: 0,
        duration: 800,
      });
      setTimeout(() => {
        isFlyingRef.current = false;
      }, 850);
    }
  }, [teamLocation, targetLat, targetLng]);

  const handleCallLeader = useCallback(() => {
    if (assignment?.leaderPhone) {
      makePhoneCall(assignment.leaderPhone);
    }
  }, [assignment?.leaderPhone]);

  const teamName =
    assignment?.assignedTeamName ||
    (isLoading ? "Đang tải dữ liệu..." : "Đang tìm đội cứu hộ gần nhất...");
  const leaderPhone = assignment?.leaderPhone || "";

  useEffect(() => {
    if (!isWaitingForTeam && requestId && assignment?.assignedTeamName) {
      syncActiveSessionTitle(requestId, assignment.assignedTeamName);
    }
  }, [isWaitingForTeam, requestId, assignment?.assignedTeamName, syncActiveSessionTitle]);

  const handleOpenChat = useCallback(() => {
    if (!requestId || isWaitingForTeam) return;
    activateAndOpenChat(requestId, assignment?.assignedTeamName || "Đội cứu hộ");
  }, [requestId, isWaitingForTeam, assignment?.assignedTeamName, activateAndOpenChat]);

  return (
    <ScreenContainer isEdgeToEdge={true} className="flex-1 bg-slate-100 dark:bg-slate-900">
      <Map
        style={StyleSheet.absoluteFillObject}
        mapStyle={MAP_STYLE_URL}
        compass={false}
        attribution={false}
        logo={false}
        onTouchMove={() => {
          if (isFollowingTeam) {
            setIsFollowingTeam(false);
          }
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [targetLng || 106.66, targetLat || 10.76],
            zoom: 14,
          }}
        />

        <RoutePolyline
          id="trackingRoute"
          data={routeGeoJSON}
          destinationCoordinate={
            targetLat !== null && targetLng !== null ? [targetLng, targetLat] : null
          }
        />

        <RouteHazardLayer hazards={routeHazards} />

        {targetLat !== null && targetLng !== null && (
          <TargetPointMarker
            id="citizen-sos-target-marker"
            latitude={targetLat}
            longitude={targetLng}
          />
        )}

        {teamLocation && (
          <RescueTeamMarker
            latitude={teamLocation.latitude}
            longitude={teamLocation.longitude}
            heading={teamLocation.heading}
            teamName={teamName}
            speed={teamLocation.speed}
          />
        )}
      </Map>

      <View
        className="absolute left-4 right-4 z-20 flex-row items-center justify-between"
        style={{ top: insets.top + 8 }}
      >
        <Pressable
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-white/95 dark:bg-slate-800/95 border border-slate-200 dark:border-slate-700 active:opacity-75"
        >
          <Ionicons name="arrow-back" size={20} color="#0f172a" />
        </Pressable>
      </View>

      {!isFollowingTeam && (
        <View
          pointerEvents="box-none"
          className="absolute right-4 z-40"
          style={{
            bottom:
              (isWaitingForTeam
                ? 76 + (insets.bottom > 0 ? insets.bottom : 12)
                : 255 + (insets.bottom > 0 ? insets.bottom : 16)) + 12,
          }}
        >
          <Pressable
            onPress={handleRecenter}
            className="h-11 w-11 items-center justify-center rounded-full bg-secondary shadow-md active:opacity-85"
          >
            <MaterialCommunityIcons name="crosshairs-gps" size={22} color="#ffffff" />
          </Pressable>
        </View>
      )}

      <RescueTrackingBottomSheet
        ref={trackingSheetRef}
        isWaitingForTeam={isWaitingForTeam}
        teamName={teamName}
        leaderName={assignment?.leaderName}
        leaderPhone={leaderPhone}
        durationText={durationText}
        distanceText={distanceText}
        onCallLeader={handleCallLeader}
        onOpenChat={!isWaitingForTeam && requestId ? handleOpenChat : undefined}
        unreadChatCount={chatUnreadCount}
      />
    </ScreenContainer>
  );
}
