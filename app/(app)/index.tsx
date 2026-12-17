import AppImage from "@/components/common/AppImage";
import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import NewsCard, { NewsCardSkeleton } from "@/components/home/NewsCard";
import UtilityCarousel from "@/components/home/UtilityCarousel";
import WeatherWidget from "@/components/home/WeatherWidget";
import { useAppTheme } from "@/constants/theme";
import { useLatestNewsQuery, useMySOSRequestsQuery } from "@/hooks/queries";
import { useMyProfileQuery } from "@/hooks/queries/useUserQueries";
import { UTILITIES } from "@/mock/homeData";
import type { RootState } from "@/store";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useSelector } from "react-redux";

export default function AppIndex() {
    const theme = useAppTheme();
    const { user, profile: reduxProfile, isAuthenticated } = useSelector((state: RootState) => state.auth);
    const { data: queriedProfile } = useMyProfileQuery(isAuthenticated);

    const avatarUrl = isAuthenticated
        ? queriedProfile?.avatarUrl || reduxProfile?.avatarUrl || null
        : null;
    const displayName =
        queriedProfile?.fullName ||
        reduxProfile?.fullName ||
        user?.fullName ||
        user?.phone ||
        "Người dùng";

    const handleOpenProfile = () => {
        if (isAuthenticated) {
            router.push("/(pages)/profile");
        } else {
            router.push("/(auth)/login");
        }
    };

    const { data: mySOSRequests = [], refetch: refetchMySOS } = useMySOSRequestsQuery();

    const {
        data: latestNews = [],
        isLoading: isLoadingNews,
        refetch: refetchNews,
    } = useLatestNewsQuery(3);

    useFocusEffect(
        useCallback(() => {
            refetchMySOS();
            refetchNews();
        }, [refetchMySOS, refetchNews]),
    );

    const hasPendingSOS = useMemo(() => {
        return mySOSRequests.some((req) => req.rescue_status === "PENDING");
    }, [mySOSRequests]);

    // Lọc tiện ích theo quyền: Khách chưa đăng nhập ẩn nhiệm vụ nội bộ đội cứu hộ
    const visibleUtilities = useMemo(() => {
        return UTILITIES.filter((item) => {
            if (item.id === "rescue-mission") {
                return (
                    isAuthenticated &&
                    (user?.role === "RESCUER" || user?.role === "LEADER")
                );
            }
            return true;
        });
    }, [isAuthenticated, user?.role]);

    const handleOpenSOS = () => {
        router.push("/(pages)/sos-request");
    };

    return (
        <ScreenContainer
            scrollable
            noPaddingHorizontal
            style={{ paddingTop: 0, gap: 5 }}
            className="bg-background"
            header={
                <Header
                    showBackButton={false}
                    left={
                        <Pressable
                            onPress={handleOpenProfile}
                            hitSlop={6}
                            className="mr-3 active:opacity-80"
                            accessibilityLabel={isAuthenticated ? "Mở hồ sơ cá nhân" : "Đăng nhập"}
                        >
                            {avatarUrl ? (
                                <AppImage
                                    variant="avatar"
                                    source={avatarUrl}
                                    width={44}
                                    height={44}
                                    style={{
                                        borderWidth: 1.5,
                                        borderColor: "rgba(255, 255, 255, 0.55)",
                                    }}
                                />
                            ) : (
                                <View className="h-11 w-11 items-center justify-center rounded-full bg-white/20 border border-white/30">
                                    <Ionicons name="person" size={22} color="#ffffff" />
                                </View>
                            )}
                        </Pressable>
                    }
                    middle={
                        isAuthenticated && user ? (
                            <Pressable onPress={handleOpenProfile} className="active:opacity-80">
                                <Text className="text-xs text-white/80 font-medium">Xin chào,</Text>
                                <Text className="text-base font-bold text-white" numberOfLines={1}>
                                    {displayName}
                                </Text>
                            </Pressable>
                        ) : (
                            <Pressable onPress={() => router.push("/(auth)/login")}>
                                <Text className="text-xs text-white/80 font-medium">Tài khoản</Text>
                                <Text className="text-base font-semibold text-white underline">
                                    Bạn muốn đăng nhập ?
                                </Text>
                            </Pressable>
                        )
                    }
                />
            }
        >

            <WeatherWidget />

            <Section title="Các tiện ích">
                <UtilityCarousel
                    items={visibleUtilities}
                    onPressItem={(item) => item.route && router.push(item.route as any)}
                />
            </Section>

            <Section className="gap-3">
                <Button
                    title="Kêu gọi cứu hộ"
                    variant="danger"
                    icon={({ color }) => (
                        <Ionicons name="megaphone-outline" size={24} color={color} />
                    )}
                    onPress={handleOpenSOS}
                />

                {/* Nút Yêu cầu cứu hộ của tôi: Hiển thị với user đã đăng nhập HOẶC khách nếu có lịch sử trên thiết bị */}
                {(isAuthenticated || mySOSRequests.length > 0) && (
                    <View className="relative">
                        <Button
                            title="Yêu cầu cứu hộ của tôi"
                            variant="secondary"
                            icon={({ size, color }) => (
                                <Ionicons name="list-circle-outline" size={24} color={color} />
                            )}
                            onPress={() => router.push("/(pages)/my-sos-requests")}
                        />

                        {/* Dấu chấm than bên trên góc phải */}
                        {hasPendingSOS && (
                            <View
                                pointerEvents="none"
                                className="absolute -top-1.5 -right-1.5 h-6 w-6 items-center justify-center rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 elevation-5"
                            >
                                <Ionicons name="alert" size={13} color="#ffffff" />
                            </View>
                        )}
                    </View>
                )}
            </Section>

            <Section
                title="Tin tức & Cảnh báo"
                headerRight={
                    <Pressable
                        hitSlop={8}
                        onPress={() => router.push("/(pages)/news-list" as any)}
                        className="flex-row items-center active:opacity-70"
                    >
                        <Text className="text-xs font-semibold text-primary mr-1">Xem tất cả</Text>
                        <Ionicons name="chevron-forward" size={14} color={theme.colors.primary} />
                    </Pressable>
                }
            >
                {isLoadingNews ? (
                    <View>
                        <NewsCardSkeleton />
                        <NewsCardSkeleton />
                        <NewsCardSkeleton />
                    </View>
                ) : (
                    <View className="gap-5">
                        {latestNews.map((news) => (
                            <NewsCard
                                key={news.id}
                                item={news}
                                onPress={() =>
                                    router.push({
                                        pathname: "/(pages)/news-detail" as any,
                                        params: { id: news.id },
                                    })
                                }
                            />
                        ))}
                    </View>
                )}
            </Section>
        </ScreenContainer>
    );
}
