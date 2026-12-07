import { Marker } from "@maplibre/maplibre-react-native";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, View } from "react-native";

interface UserLocationMarkerProps {
  id?: string;
  latitude?: number | null;
  longitude?: number | null;
  heading?: number;
  mapBearing?: number;
  permissionDenied?: boolean;
  showHeadingCone?: boolean;
  coneSize?: number;
  dotSize?: number;
}

export default function UserLocationMarker({
  id = "user-location",
  latitude,
  longitude,
  heading = 0,
  mapBearing = 0,
  permissionDenied = false,
  showHeadingCone = true,
  coneSize = 80,
  dotSize = 18,
}: UserLocationMarkerProps) {
  const effectiveHeading = Math.round((heading - mapBearing + 360) % 360);
  const currentAngleRef = useRef<number>(effectiveHeading);
  const rotateAnim = useRef(new Animated.Value(effectiveHeading)).current;

  useEffect(() => {
    // Tính độ lệch ngắn nhất theo vòng tròn để xoay qua mốc 0°/360° không bị quay ngược vòng
    const delta = ((effectiveHeading - currentAngleRef.current + 540) % 360) - 180;
    if (delta === 0) return;

    const nextAngle = currentAngleRef.current + delta;
    currentAngleRef.current = nextAngle;

    Animated.timing(rotateAnim, {
      toValue: nextAngle,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [effectiveHeading, rotateAnim]);

  if (permissionDenied || !latitude || !longitude) {
    return null;
  }

  const rotateDeg = rotateAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Marker id={id} lngLat={[longitude, latitude]} anchor="center">
      <View
        style={{
          width: coneSize,
          height: coneSize,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Vệt sáng hình cánh quạt */}
        {showHeadingCone && (
          <Animated.View
            style={{
              position: "absolute",
              width: coneSize,
              height: coneSize,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ rotate: rotateDeg }],
            }}
          >
            <Image
              source={require("@/assets/images/user-heading-cone.png")}
              style={{ width: coneSize, height: coneSize }}
              resizeMode="contain"
            />
          </Animated.View>
        )}

        {/* Chấm tròn định vị */}
        <View
          style={{
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            backgroundColor: "#1d4ed8",
            borderWidth: 2,
            borderColor: "#ffffff",
            shadowColor: "#1d4ed8",
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.85,
            shadowRadius: 6,
            elevation: 6,
          }}
        />
      </View>
    </Marker>
  );
}
