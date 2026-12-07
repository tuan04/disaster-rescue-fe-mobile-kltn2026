import { Stack } from "expo-router";
import React from "react";

export default function PagesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="sos-request" />
      <Stack.Screen name="sos-point" />
      <Stack.Screen name="hazard-point" />
      <Stack.Screen name="create-hazard" />
      <Stack.Screen name="safe-point" />
      <Stack.Screen name="warehouse-point" />
      <Stack.Screen name="mission-navigation" />
      <Stack.Screen name="rescue-chat" />
      <Stack.Screen name="my-sos-requests" />
      <Stack.Screen name="rescue-team-tracking" />
      <Stack.Screen name="pending-assignments" />
      <Stack.Screen name="news-list" />
      <Stack.Screen name="news-detail" />
      <Stack.Screen name="weather-forecast" />
      <Stack.Screen name="rescue-team" />
      <Stack.Screen name="team-inventory" />
      <Stack.Screen name="team-rescue-history" />
      <Stack.Screen name="team-invitations" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="emergency-contacts" />
      <Stack.Screen name="guide" />
      <Stack.Screen name="feedback" />
      <Stack.Screen name="terms" />
    </Stack>
  );
}
