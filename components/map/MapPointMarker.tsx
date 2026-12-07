import {
  getHazardIconDetails,
  getSafePointIconDetails,
  getWarehouseIconDetails,
} from "@/constants/mapPointMeta";
import type { MapPointRes, SafeZoneMapPointRes } from "@/types/map";
import { Ionicons } from "@expo/vector-icons";
import { Marker } from "@maplibre/maplibre-react-native";
import React, { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";
import { useTheme } from "@/constants/theme";

interface MapPointMarkerProps {
  point: MapPointRes;
  onPress?: (point: MapPointRes) => void;
  sharedPulseAnim?: Animated.Value;
}

function MapPointMarker({ point, onPress, sharedPulseAnim }: MapPointMarkerProps) {
  const theme = useTheme() as any;

  // Pulse animation for active SOS points (ưu tiên dùng sharedPulseAnim để chỉ chạy 1 loop duy nhất)
  const localPulseAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = sharedPulseAnim || localPulseAnim;

  const isSos = point.pointType === "SOS";
  const isCompleted = point.status === "COMPLETED" || point.status === "SAFE";

  useEffect(() => {
    // Nếu component cha đã cấp sharedPulseAnim thì cha quản lý loop, không chạy thêm loop riêng
    if (sharedPulseAnim || !isSos || isCompleted) return;

    const animation = Animated.loop(
      Animated.timing(localPulseAnim, {
        toValue: 1,
        duration: 1800,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [sharedPulseAnim, isSos, isCompleted, localPulseAnim]);

  // Handle SOS points rendering
  if (isSos) {
    const dangerColor = theme.colors?.danger;
    const warningColor = theme.colors?.warning;
    const successColor = theme.colors?.success;

    let color = warningColor;
    if (isCompleted) {
      color = successColor;
    } else if (point.priority === "HIGH") {
      color = dangerColor;
    } else {
      color = warningColor;
    }

    const scale = pulseAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.6],
    });

    const opacity = pulseAnim.interpolate({
      inputRange: [0, 0.8, 1],
      outputRange: [0.5, 0.2, 0],
    });

    return (
      <Marker
        id={`sos-marker-${point.id}`}
        lngLat={[point.longitude, point.latitude]}
        anchor="center"
        onPress={() => onPress?.(point)}
      >
        <View style={styles.sosContainer}>
          {!isCompleted && (
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  backgroundColor: color,
                  transform: [{ scale }],
                  opacity,
                },
              ]}
            />
          )}
          <View
            style={[
              styles.sosCircle,
              {
                backgroundColor: color,
                width: isCompleted ? 20 : 22,
                height: isCompleted ? 20 : 22,
                borderRadius: isCompleted ? 13 : 11,
              },
            ]}
          >
            {isCompleted && (
              <Ionicons name="checkmark" size={14} color="#FFFFFF" />
            )}
          </View>
        </View>
      </Marker>
    );
  }

  // Handle non-SOS points (HAZARD, SAFE_ZONE, WARE_HOUSE)
  let iconDetails;
  if (point.pointType === "HAZARD") {
    iconDetails = getHazardIconDetails(point);
  } else if (point.pointType === "SAFE_ZONE") {
    iconDetails = getSafePointIconDetails(point as SafeZoneMapPointRes);
  } else if (point.pointType === "WARE_HOUSE") {
    iconDetails = getWarehouseIconDetails();
  }

  if (!iconDetails) return null;

  return (
    <Marker
      id={`marker-${point.id}`}
      lngLat={[point.longitude, point.latitude]}
      anchor="center"
      onPress={() => onPress?.(point)}
    >
      <View style={styles.markerTouchContainer}>
        {point.pointType === "HAZARD" ? (
          <View className="w-7 h-7 rounded-full bg-white/95 items-center justify-center border border-red-500 elevation-4">
            <Image
              className="w-4 h-4"
              source={iconDetails.iconUrl}
              resizeMode="contain"
            />
          </View>
        ) : (
          <Image
            className="w-6 h-6"
            source={iconDetails.iconUrl}
            resizeMode="contain"
          />
        )}
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  sosContainer: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  markerTouchContainer: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  pulseRing: {
    position: "absolute",
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  sosCircle: {
    borderColor: "#FFFFFF",
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
});

export default React.memo(MapPointMarker, (prevProps, nextProps) => {
  return (
    prevProps.point.id === nextProps.point.id &&
    prevProps.point.status === nextProps.point.status &&
    prevProps.point.priority === nextProps.point.priority &&
    prevProps.point.latitude === nextProps.point.latitude &&
    prevProps.point.longitude === nextProps.point.longitude &&
    prevProps.point.subType === nextProps.point.subType &&
    prevProps.onPress === nextProps.onPress &&
    prevProps.sharedPulseAnim === nextProps.sharedPulseAnim
  );
});
