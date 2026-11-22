import UtilityCard from "@/components/home/UtilityCard";
import { useAppTheme } from "@/constants/theme";
import type { UtilityItem } from "@/mock/homeData";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
} from "react-native";

interface UtilityCarouselProps {
  items: UtilityItem[];
  onPressItem: (item: UtilityItem) => void;
  itemsPerPage?: number;
}

export default function UtilityCarousel({
  items,
  onPressItem,
  itemsPerPage = 8,
}: UtilityCarouselProps) {
  const theme = useAppTheme();
  const scrollRef = useRef<ScrollView>(null);
  const [pageWidth, setPageWidth] = useState(
    () => Dimensions.get("window").width - 24,
  );
  const [activePage, setActivePage] = useState(0);

  const pages = useMemo(() => {
    const chunked: UtilityItem[][] = [];
    for (let i = 0; i < items.length; i += itemsPerPage) {
      chunked.push(items.slice(i, i + itemsPerPage));
    }
    return chunked;
  }, [items, itemsPerPage]);

  useEffect(() => {
    if (pages.length === 0) {
      setActivePage(0);
      return;
    }
    if (activePage >= pages.length) {
      const clamped = pages.length - 1;
      setActivePage(clamped);
      scrollRef.current?.scrollTo({ x: clamped * pageWidth, animated: false });
    }
  }, [activePage, pages.length, pageWidth]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const measuredWidth = event.nativeEvent.layout.width;
    if (measuredWidth > 0 && Math.abs(measuredWidth - pageWidth) > 1) {
      setPageWidth(measuredWidth);
      scrollRef.current?.scrollTo({
        x: activePage * measuredWidth,
        animated: false,
      });
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextPage = Math.max(
      0,
      Math.min(pages.length - 1, Math.round(offsetX / pageWidth)),
    );
    if (nextPage !== activePage) {
      setActivePage(nextPage);
    }
  };

  const handleSelectPage = (pageIndex: number) => {
    setActivePage(pageIndex);
    scrollRef.current?.scrollTo({
      x: pageIndex * pageWidth,
      animated: true,
    });
  };

  const activeBarColor = theme.dark ? "#ffffff" : theme.colors.primary;
  const inactiveBarColor = theme.dark
    ? "rgba(255, 255, 255, 0.25)"
    : "rgba(15, 23, 42, 0.18)";

  return (
    <View onLayout={handleLayout}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onMomentumScrollEnd={handleScroll}
      >
        {pages.map((pageItems, pageIndex) => (
          <View
            key={`utility-page-${pageIndex}`}
            style={{ width: pageWidth }}
            className="flex-row flex-wrap content-start"
          >
            {pageItems.map((item) => (
              <UtilityCard
                key={item.id}
                item={item}
                onPress={() => onPressItem(item)}
              />
            ))}
          </View>
        ))}
      </ScrollView>

      {pages.length > 1 && (
        <View className="mt-2 flex-row items-center justify-center gap-1.5">
          {pages.map((_, index) => {
            const isActive = index === activePage;
            return (
              <Pressable
                key={`utility-indicator-${index}`}
                hitSlop={6}
                onPress={() => handleSelectPage(index)}
                style={{
                  width: isActive ? 18 : 12,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: isActive ? activeBarColor : inactiveBarColor,
                }}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}
