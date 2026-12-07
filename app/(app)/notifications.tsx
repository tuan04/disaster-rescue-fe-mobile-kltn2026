import Button from "@/components/common/Button";
import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import NotificationItem from "@/components/notification/NotificationItem";
import { useAppTheme } from "@/constants/theme";
import {
    deleteAllNotifications,
    deleteNotification,
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
} from "@/services/notification.service";
import type { AppDispatch, RootState } from "@/store";
import {
    markAllAsRead as reduxMarkAllAsRead,
    markAsRead as reduxMarkAsRead,
} from "@/store/notificationSlice";
import type { NotificationItem as NotificationItemType } from "@/types/notification";
import { Ionicons } from "@expo/vector-icons";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useMemo } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    RefreshControl,
    Text,
    View,
} from "react-native";
import Toast from "react-native-toast-message";
import { useDispatch, useSelector } from "react-redux";

const PAGE_SIZE = 10;

export default function NotificationsScreen() {
    const theme = useAppTheme();
    const queryClient = useQueryClient();
    const dispatch = useDispatch<AppDispatch>();

    const { isAuthenticated } = useSelector((state: RootState) => state.auth);

    // 1. Infinite Query: Lấy thông báo theo từng trang (10 thông báo/trang)
    const {
        data,
        isLoading,
        isFetchingNextPage,
        hasNextPage,
        fetchNextPage,
        refetch,
        isRefetching,
        isError,
        error,
    } = useInfiniteQuery({
        queryKey: ["notifications"],
        queryFn: async ({ pageParam = 0 }) => {
            const res = await getNotifications(pageParam, PAGE_SIZE);
            return res.data;
        },
        initialPageParam: 0,
        getNextPageParam: (lastPage) => {
            if (!lastPage || lastPage.isLast || lastPage.page + 1 >= lastPage.totalPages) {
                return undefined;
            }
            return lastPage.page + 1;
        },
        enabled: isAuthenticated,
        staleTime: 1000 * 30, // 30s
    });

    // Gom các trang thành một danh sách phẳng
    const notifications = useMemo(() => {
        return data?.pages.flatMap((page) => page?.content || []) || [];
    }, [data]);

    // Đếm số lượng thông báo chưa đọc từ danh sách hiện có
    const unreadCount = useMemo(() => {
        return notifications.filter((item) => !item.isRead).length;
    }, [notifications]);

    // Hàm xử lý cuộn xuống đáy để tải thêm trang kế tiếp
    const handleLoadMore = () => {
        if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
        }
    };

    // 2. Mutation: Đánh dấu 1 thông báo là đã đọc
    const markReadMutation = useMutation({
        mutationFn: (id: string) => markNotificationAsRead(id),
        onMutate: async (id) => {
            dispatch(reduxMarkAsRead(id));
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            queryClient.invalidateQueries({ queryKey: ["notifications", "home"] });
        },
    });

    // 3. Mutation: Đánh dấu tất cả thông báo là đã đọc
    const markAllReadMutation = useMutation({
        mutationFn: markAllNotificationsAsRead,
        onMutate: async () => {
            dispatch(reduxMarkAllAsRead());
        },
        onError: () => {
            Toast.show({
                type: "error",
                text1: "Lỗi",
                text2: "Không thể đánh dấu đã đọc tất cả",
            });
        },
        onSuccess: () => {
            Toast.show({
                type: "success",
                text1: "Thành công",
                text2: "Đã đánh dấu đọc tất cả thông báo",
            });
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            queryClient.invalidateQueries({ queryKey: ["notifications", "home"] });
        },
    });

    // 4. Mutation: Xóa 1 thông báo
    const deleteMutation = useMutation({
        mutationFn: (id: string) => deleteNotification(id),
        onError: () => {
            Toast.show({
                type: "error",
                text1: "Lỗi",
                text2: "Không thể xóa thông báo",
            });
        },
        onSuccess: () => {
            Toast.show({
                type: "success",
                text1: "Thành công",
                text2: "Đã xóa thông báo",
            });
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            queryClient.invalidateQueries({ queryKey: ["notifications", "home"] });
        },
    });

    // 5. Mutation: Xóa tất cả thông báo
    const deleteAllMutation = useMutation({
        mutationFn: deleteAllNotifications,
        onError: () => {
            Toast.show({
                type: "error",
                text1: "Lỗi",
                text2: "Không thể xóa tất cả thông báo",
            });
        },
        onSuccess: () => {
            Toast.show({
                type: "success",
                text1: "Thành công",
                text2: "Đã xóa toàn bộ thông báo",
            });
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            queryClient.invalidateQueries({ queryKey: ["notifications", "home"] });
        },
    });

    // Xử lý khi nhấn vào 1 thông báo
    const handleItemPress = (item: NotificationItemType) => {
        if (!item.isRead) {
            markReadMutation.mutate(item.id);
        }

        const typeUpper = (item.type || "").toUpperCase();
        const refId = item.referenceId;

        if (typeUpper.includes("SOS") || typeUpper.includes("RESCUE")) {
            router.push({
                pathname: "/(pages)/sos-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper === "TEAM_INVITED" || typeUpper === "TEAM_JOIN_REQUESTED") {
            router.push("/(pages)/team-invitations");
        } else if (typeUpper === "TEAM_INVENTORY_ALLOCATED") {
            router.push({
                pathname: "/(pages)/team-inventory",
                params: refId ? { teamId: refId } : undefined,
            });
        } else if (typeUpper.startsWith("TEAM_")) {
            router.push("/(pages)/rescue-team");
        } else if (typeUpper.includes("HAZARD")) {
            router.push({
                pathname: "/(pages)/hazard-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper.includes("SAFE")) {
            router.push({
                pathname: "/(pages)/safe-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else if (typeUpper.includes("WARE")) {
            router.push({
                pathname: "/(pages)/warehouse-point",
                params: refId ? { pointId: refId } : undefined,
            });
        } else {
            router.push({
                pathname: "/(pages)/sos-point",
                params: refId ? { pointId: refId } : undefined,
            });
        }
    };

    // Xác nhận xóa 1 thông báo
    const confirmDeleteItem = (id: string) => {
        Alert.alert("Xác nhận xóa", "Bạn có chắc chắn muốn xóa thông báo này?", [
            { text: "Hủy", style: "cancel" },
            {
                text: "Xóa",
                style: "destructive",
                onPress: () => deleteMutation.mutate(id),
            },
        ]);
    };

    // Xác nhận xóa toàn bộ thông báo
    const confirmDeleteAll = () => {
        if (notifications.length === 0) return;
        Alert.alert(
            "Xóa tất cả thông báo",
            "Bạn có chắc muốn xóa toàn bộ thông báo không? Hành động này không thể hoàn tác.",
            [
                { text: "Hủy", style: "cancel" },
                {
                    text: "Xóa tất cả",
                    style: "destructive",
                    onPress: () => deleteAllMutation.mutate(),
                },
            ],
        );
    };

    // Xác nhận đánh dấu đọc tất cả
    const confirmMarkAllRead = () => {
        if (unreadCount === 0) return;
        markAllReadMutation.mutate();
    };

    return (
        <ScreenContainer
            scrollable={false}
            noPaddingHorizontal
            className="flex-1 bg-background"
            header={
                <Header
                    showBackButton={false}
                    title="Thông báo"
                    right={
                        isAuthenticated ? (
                            <View className="flex-row items-center space-x-1 gap-1.5">
                                {unreadCount > 0 && (
                                    <Button
                                        title="Đọc hết"
                                        size="sm"
                                        variant="ghost"
                                        onPress={confirmMarkAllRead}
                                        loading={markAllReadMutation.isPending}
                                        icon={<Ionicons name="checkmark-done" size={16} color="#ffffff" />}
                                        className="h-9 min-h-0 px-3 rounded-full bg-white/20 border border-white/30"
                                        labelClassName="text-xs font-semibold text-white"
                                    />
                                )}

                                {notifications.length > 0 && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onPress={confirmDeleteAll}
                                        loading={deleteAllMutation.isPending}
                                        icon={<Ionicons name="trash-outline" size={18} color="#ffffff" />}
                                        className="h-9 w-9 min-h-0 px-0 rounded-full bg-white/20 border border-white/30"
                                    />
                                )}
                            </View>
                        ) : null
                    }
                />
            }
        >

            {isLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color={theme.colors.danger} />
                    <Text className="mt-3 text-xs text-text-muted">Đang tải thông báo...</Text>
                </View>
            ) : isError ? (
                <View className="flex-1 items-center justify-center px-6">
                    <Ionicons name="alert-circle-outline" size={48} color={theme.colors.danger} />
                    <Text className="mt-3 text-base font-bold text-text text-center">
                        Không thể tải thông báo
                    </Text>
                    <Text className="mt-1 text-xs text-text-muted text-center mb-4">
                        {error instanceof Error ? error.message : "Đã có lỗi xảy ra"}
                    </Text>
                    <Button
                        title="Thử lại"
                        size="sm"
                        variant="danger"
                        onPress={() => refetch()}
                    />
                </View>
            ) : (
                <FlatList
                    data={notifications}
                    keyExtractor={(item) => item.id}
                    ItemSeparatorComponent={() => (
                        <View className="h-[1px] bg-slate-200/70 dark:bg-slate-800 mx-4" />
                    )}
                    renderItem={({ item }) => (
                        <NotificationItem
                            notification={item}
                            onDelete={confirmDeleteItem}
                            onPress={handleItemPress}
                        />
                    )}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        isFetchingNextPage ? (
                            <View className="py-3 items-center justify-center">
                                <ActivityIndicator size="small" color={theme.colors.danger} />
                                <Text className="mt-1 text-[11px] text-text-muted">Đang tải thêm...</Text>
                            </View>
                        ) : null
                    }
                    contentContainerStyle={{
                        paddingTop: 8,
                        paddingBottom: 40,
                        flexGrow: notifications.length === 0 ? 1 : undefined,
                    }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={isRefetching && !isFetchingNextPage}
                            onRefresh={refetch}
                            colors={[theme.colors.danger]}
                            tintColor={theme.colors.danger}
                        />
                    }
                    ListEmptyComponent={
                        <View className="flex-1 items-center justify-center py-16">
                            <View className="mb-4 h-16 w-16 items-center justify-center rounded-3xl bg-slate-100 dark:bg-slate-800">
                                <Ionicons
                                    name="notifications-off-outline"
                                    size={32}
                                    color="#94a3b8"
                                />
                            </View>
                            <Text className="text-base font-bold text-text text-center">
                                Không có thông báo nào
                            </Text>
                            <Text className="mt-1 text-xs text-text-muted text-center max-w-xs leading-4">
                                Danh sách thông báo của bạn hiện đang trống
                            </Text>
                        </View>
                    }
                />
            )}
        </ScreenContainer>
    );
}
