import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import NewsCard, { NewsCardSkeleton } from "@/components/home/NewsCard";
import UtilityCard from "@/components/home/UtilityCard";
import { useAppTheme } from "@/constants/theme";
import { useLatestNewsQuery, useMySOSRequestsQuery } from "@/hooks/queries";
import { UTILITIES } from "@/mock/homeData";
import { getNotifications } from "@/services/notification.service";
import type { RootState } from "@/store";
import type { NotificationItem } from "@/types/notification";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useSelector } from "react-redux";

export default function AppIndex() {
    const theme = useAppTheme();
    const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);

    const { data: serverNotifications = [] } = useQuery<NotificationItem[]>({
        queryKey: ["notifications", "home"],
        queryFn: async () => {
            const res = await getNotifications(0, 20);
            return res.data?.content || [];
        },
        enabled: isAuthenticated,
        staleTime: 1000 * 30,
    });

    const unreadNotificationCount = useMemo(() => {
        return serverNotifications.filter((n) => !n.isRead).length;
    }, [serverNotifications]);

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
                        <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-white/20 border border-white/30">
                            <Ionicons name="person" size={22} color="#ffffff" />
                        </View>
                    }
                    middle={
                        isAuthenticated && user ? (
                            <View>
                                <Text className="text-xs text-white/80 font-medium">Xin chào,</Text>
                                <Text className="text-base font-bold text-white" numberOfLines={1}>
                                    {user.fullName || user.phone || "Người dùng"}
                                </Text>
                            </View>
                        ) : (
                            <Pressable onPress={() => router.push("/(auth)/login")}>
                                <Text className="text-xs text-white/80 font-medium">Tài khoản</Text>
                                <Text className="text-base font-semibold text-white underline">
                                    Bạn muốn đăng nhập ?
                                </Text>
                            </Pressable>
                        )
                    }
                    right={
                        isAuthenticated ? (
                            <Pressable
                                className="relative h-10 w-10 items-center justify-center rounded-full bg-white/20 border border-white/30 active:opacity-70"
                                onPress={() => router.push("/(pages)/notifications")}
                            >
                                <Ionicons name="notifications-outline" size={20} color="#ffffff" />
                                {unreadNotificationCount > 0 && (
                                    <View className="absolute -right-1 -top-1 h-5 min-w-[20px] items-center justify-center rounded-full bg-white border border-danger px-1">
                                        <Text className="text-[10px] font-bold text-danger">
                                            {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                                        </Text>
                                    </View>
                                )}
                            </Pressable>
                        ) : null
                    }
                />
            }
        >

            <Section title="Các tiện ích">
                <View className="flex-row flex-wrap">
                    {visibleUtilities.map((item) => (
                        <UtilityCard
                            key={item.id}
                            item={item}
                            onPress={() => item.route && router.push(item.route as any)}
                        />
                    ))}
                </View>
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
