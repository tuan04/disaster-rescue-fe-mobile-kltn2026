import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import { useAppTheme } from "@/constants/theme";
import { makePhoneCall } from "@/helpers/phone";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View } from "react-native";

interface EmergencyContact {
  id: string;
  number: string;
  name: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bgClass: string;
}

const NATIONAL_HOTLINES: EmergencyContact[] = [
  {
    id: "112",
    number: "112",
    name: "Tìm kiếm & Cứu nạn toàn quốc",
    description: "Hỗ trợ khẩn cấp thiên tai, lũ lụt, sạt lở, người mất tích trên toàn quốc.",
    icon: "compass-outline",
    color: "#dc2626",
    bgClass: "bg-red-500/10",
  },
  {
    id: "113",
    number: "113",
    name: "Cảnh sát phản ứng nhanh",
    description: "An ninh trật tự, tai nạn nghiêm trọng, hỗ trợ bảo vệ người dân.",
    icon: "shield-outline",
    color: "#2563eb",
    bgClass: "bg-blue-500/10",
  },
  {
    id: "114",
    number: "114",
    name: "Cảnh sát PCCC & Cứu nạn cứu hộ",
    description: "Cháy nổ, mắc kẹt trong nhà/công trình sập đổ, cứu hộ đuối nước.",
    icon: "flame-outline",
    color: "#ea580c",
    bgClass: "bg-orange-500/10",
  },
  {
    id: "115",
    number: "115",
    name: "Cấp cứu y tế khẩn cấp",
    description: "Tai nạn thương tích, đuối nước, ngạt khí, cần xe cứu thương gấp.",
    icon: "medkit-outline",
    color: "#16a34a",
    bgClass: "bg-emerald-500/10",
  },
];

const SUPPORT_HOTLINES: EmergencyContact[] = [
  {
    id: "111",
    number: "111",
    name: "Tổng đài Quốc gia Bảo vệ Trẻ em",
    description: "Hỗ trợ khẩn cấp trẻ em bị lạc, gặp nguy hiểm trong vùng thiên tai.",
    icon: "heart-outline",
    color: "#db2777",
    bgClass: "bg-pink-500/10",
  },
  {
    id: "19001909",
    number: "19001909",
    name: "Tổng đài Điện lực (EVN)",
    description: "Báo sự cố đứt dây điện, rò rỉ điện, ngập trạm biến áp khi mưa bão.",
    icon: "flash-outline",
    color: "#d97706",
    bgClass: "bg-amber-500/10",
  },
  {
    id: "19009095",
    number: "19009095",
    name: "Đường dây nóng Bộ Y tế",
    description: "Tư vấn phòng chống dịch bệnh sau lũ và hỗ trợ y tế cộng đồng.",
    icon: "fitness-outline",
    color: "#0284c7",
    bgClass: "bg-sky-500/10",
  },
];

function ContactRow({
  item,
  isLast,
}: {
  item: EmergencyContact;
  isLast: boolean;
}) {
  return (
    <Pressable
      onPress={() => makePhoneCall(item.number)}
      className={`flex-row items-center py-3 active:opacity-75 ${
        !isLast ? "border-b border-gray-100 dark:border-slate-800" : ""
      }`}
    >
      <View
        className={`h-11 w-11 rounded-xl items-center justify-center mr-3 ${item.bgClass}`}
      >
        <Ionicons name={item.icon} size={22} color={item.color} />
      </View>

      <View className="flex-1 pr-3">
        <View className="flex-row items-center gap-2">
          <Text className="text-base font-extrabold text-danger">
            {item.number}
          </Text>
          <Text
            className="flex-1 text-sm font-bold text-text"
            numberOfLines={1}
          >
            {item.name}
          </Text>
        </View>
        <Text className="mt-0.5 text-xs text-text-muted leading-4">
          {item.description}
        </Text>
      </View>

      <Pressable
        onPress={() => makePhoneCall(item.number)}
        hitSlop={8}
        className="h-9 px-3 rounded-full bg-emerald-600 flex-row items-center justify-center active:opacity-80"
      >
        <Ionicons name="call" size={14} color="#ffffff" />
        <Text className="ml-1 text-xs font-bold text-white">Gọi</Text>
      </Pressable>
    </Pressable>
  );
}

export default function EmergencyContactsScreen() {
  const theme = useAppTheme();

  return (
    <ScreenContainer
      scrollable
      noPaddingHorizontal
      style={{ paddingTop: 0, gap: 6 }}
      className="bg-background"
      header={
        <Header
          title="Số điện thoại khẩn cấp"
          subtitle="Bấm trực tiếp để gọi đường dây nóng"
        />
      }
    >
      {/* Lưu ý khi gọi khẩn cấp */}
      <Section>
        <View className="flex-row items-start rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3">
          <Ionicons
            name="information-circle"
            size={20}
            color={theme.colors.danger}
            style={{ marginTop: 1 }}
          />
          <View className="flex-1 ml-2.5">
            <Text className="text-xs font-bold text-red-700 dark:text-red-300">
              Lưu ý khi gọi cứu nạn
            </Text>
            <Text className="mt-1 text-xs text-red-600/90 dark:text-red-300/90 leading-4">
              Giữ bình tĩnh, nói rõ vị trí (địa chỉ, mốc gần nhất), số người cần
              hỗ trợ và tình trạng hiện tại. Không cúp máy trước khi tổng đài
              xác nhận đủ thông tin.
            </Text>
          </View>
        </View>
      </Section>

      {/* Đường dây nóng quốc gia */}
      <Section title="Đường dây nóng Quốc gia (Miễn phí)">
        {NATIONAL_HOTLINES.map((item, idx) => (
          <ContactRow
            key={item.id}
            item={item}
            isLast={idx === NATIONAL_HOTLINES.length - 1}
          />
        ))}
      </Section>

      {/* Đường dây hỗ trợ cộng đồng */}
      <Section title="Hỗ trợ sự cố & Cộng đồng">
        {SUPPORT_HOTLINES.map((item, idx) => (
          <ContactRow
            key={item.id}
            item={item}
            isLast={idx === SUPPORT_HOTLINES.length - 1}
          />
        ))}
      </Section>
    </ScreenContainer>
  );
}
