import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import { useAppTheme } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

interface GuideTopic {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bgClass: string;
  steps: string[];
}

const DISASTER_GUIDES: GuideTopic[] = [
  {
    id: "flood",
    title: "Ứng phó ngập lụt & lũ quét",
    subtitle: "Di chuyển lên nơi cao, tránh dòng nước chảy xiết",
    icon: "water-outline",
    color: "#0284c7",
    bgClass: "bg-sky-500/10",
    steps: [
      "Ngắt cầu dao điện, khóa van gas ngay khi nước bắt đầu tràn vào nhà.",
      "Chuẩn bị túi khẩn cấp: nước uống, lương khô, đèn pin, sạc dự phòng, thuốc cá nhân và giấy tờ bọc kín chống nước.",
      "Tuyệt đối không lội bộ hoặc lái xe qua khu vực nước ngập sâu, dòng chảy xiết hoặc gần cống thoát nước.",
      "Di chuyển lên tầng cao hoặc điểm an toàn trên bản đồ; gọi SOS kèm vị trí GPS nếu bị cô lập.",
    ],
  },
  {
    id: "storm",
    title: "Ứng phó bão lớn & gió giật",
    subtitle: "Gia cố nhà cửa, tránh xa cây xanh và cột điện",
    icon: "thunderstorm-outline",
    color: "#6366f1",
    bgClass: "bg-indigo-500/10",
    steps: [
      "Chằng chống cửa kính, mái tôn, dọn gọn vật dễ bay ở ban công và sân thượng trước khi bão đổ bộ.",
      "Ở trong phòng kín, tránh đứng gần cửa kính lớn; không ra ngoài khi tâm bão đi qua (gió có thể đổi chiều đột ngột).",
      "Tránh xa cây to, biển quảng cáo, cột điện và dây điện bị đứt rơi xuống đường.",
    ],
  },
  {
    id: "landslide",
    title: "Phòng tránh sạt lở đất",
    subtitle: "Nhận biết dấu hiệu bất thường và sơ tán sớm",
    icon: "warning-outline",
    color: "#ea580c",
    bgClass: "bg-orange-500/10",
    steps: [
      "Cảnh giác khi thấy vết nứt mới trên sườn đồi/nền nhà, cây nghiêng bất thường, nước suối đột ngột đục hoặc nghe tiếng ầm từ lòng đất.",
      "Rời khỏi khu vực chân dốc, ven taluy ngay lập tức khi có mưa lớn kéo dài nhiều giờ.",
      "Báo cáo điểm nguy hiểm lên bản đồ ứng dụng để cảnh báo người dân đi qua khu vực đó.",
    ],
  },
  {
    id: "fire",
    title: "Thoát nạn khi cháy nổ",
    subtitle: "Hạ thấp người, che mũi miệng, không dùng thang máy",
    icon: "flame-outline",
    color: "#dc2626",
    bgClass: "bg-red-500/10",
    steps: [
      "Hô hoán báo động và gọi ngay 114 khi phát hiện cháy.",
      "Dùng khăn ướt che mũi miệng, cúi thấp người men theo tường để tránh hít khói độc.",
      "Tuyệt đối không dùng thang máy; dùng cầu thang bộ thoát hiểm. Nếu bị kẹt trong phòng, bịt kín khe cửa bằng khăn ướt và ra tín hiệu ở ban công/cửa sổ.",
    ],
  },
];

const APP_GUIDES: GuideTopic[] = [
  {
    id: "sos-usage",
    title: "Cách gửi yêu cầu cứu hộ (SOS)",
    subtitle: "Hỗ trợ gửi cả khi có mạng lẫn ngoại tuyến qua SMS",
    icon: "megaphone-outline",
    color: "#dc2626",
    bgClass: "bg-red-500/10",
    steps: [
      "Bấm nút 'Kêu gọi cứu hộ' ngay trên Trang chủ.",
      "Kiểm tra vị trí GPS hiện tại (hoặc chọn thủ công trên bản đồ nếu cần báo hộ người thân).",
      "Chọn mức độ khẩn cấp, số người cần hỗ trợ, vật tư cần thiết và mô tả ngắn tình huống.",
      "Nếu mất mạng, ứng dụng vẫn lưu cục bộ và cho phép gửi SMS khẩn cấp; khi có mạng trở lại sẽ tự động đồng bộ.",
    ],
  },
  {
    id: "map-usage",
    title: "Xem bản đồ & Báo điểm nguy hiểm",
    subtitle: "Theo dõi vùng nguy hiểm, vùng an toàn và kho cứu trợ",
    icon: "map-outline",
    color: "#16a34a",
    bgClass: "bg-emerald-500/10",
    steps: [
      "Mở tab Bản đồ để xem trực quan các điểm SOS, Điểm nguy hiểm, Vùng an toàn và Kho cứu trợ xung quanh.",
      "Chạm vào bất kỳ điểm nào để xem thông tin chi tiết, hình ảnh hiện trường và nút gọi điện hỗ trợ.",
      "Vào mục 'Điểm nguy hiểm' để báo cáo khu vực ngập sâu, sạt lở hoặc cây đổ kèm ảnh thực tế.",
    ],
  },
  {
    id: "chat-usage",
    title: "Nhắn tin trực tiếp với Đội cứu hộ",
    subtitle: "Cập nhật tình trạng và hướng dẫn đường vào theo thời gian thực",
    icon: "chatbubbles-outline",
    color: "#2563eb",
    bgClass: "bg-blue-500/10",
    steps: [
      "Khi yêu cầu SOS của bạn được một Đội cứu hộ tiếp nhận, bong bóng trò chuyện sẽ xuất hiện để bạn mở nhanh.",
      "Trao đổi ngắn gọn đặc điểm nhận diện, ngõ hẻm, mực nước để đội cứu hộ tiếp cận nhanh nhất.",
      "Khi đã an toàn, nhớ cập nhật trạng thái 'Tôi đã an toàn' để đội cứu hộ kịp hỗ trợ ca khác.",
    ],
  },
];

export default function GuideScreen() {
  const theme = useAppTheme();
  const [activeTab, setActiveTab] = useState<"DISASTER" | "APP">("DISASTER");
  const [expandedId, setExpandedId] = useState<string>("flood");

  const topics = activeTab === "DISASTER" ? DISASTER_GUIDES : APP_GUIDES;

  const handleSwitchTab = (tab: "DISASTER" | "APP") => {
    setActiveTab(tab);
    setExpandedId(tab === "DISASTER" ? DISASTER_GUIDES[0].id : APP_GUIDES[0].id);
  };

  return (
    <ScreenContainer
      scrollable
      noPaddingHorizontal
      style={{ paddingTop: 0, gap: 6 }}
      className="bg-background"
      header={
        <Header
          title="Hướng dẫn & Kỹ năng"
          subtitle="Cẩm nang ứng phó thiên tai và sử dụng ứng dụng"
        />
      }
    >
      {/* Thanh chuyển 2 nhóm hướng dẫn */}
      <Section>
        <View className="flex-row rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <Pressable
            onPress={() => handleSwitchTab("DISASTER")}
            className={`flex-1 py-2.5 rounded-lg items-center justify-center ${
              activeTab === "DISASTER"
                ? "bg-primary"
                : "bg-transparent"
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === "DISASTER" ? "text-white" : "text-text-muted"
              }`}
            >
              Ứng phó thiên tai
            </Text>
          </Pressable>
          <Pressable
            onPress={() => handleSwitchTab("APP")}
            className={`flex-1 py-2.5 rounded-lg items-center justify-center ${
              activeTab === "APP"
                ? "bg-primary"
                : "bg-transparent"
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                activeTab === "APP" ? "text-white" : "text-text-muted"
              }`}
            >
              Sử dụng ứng dụng
            </Text>
          </Pressable>
        </View>
      </Section>

      {/* Danh sách chủ đề có thể đóng/mở */}
      <View className="gap-1.5 pb-6">
        {topics.map((topic) => {
          const isOpen = expandedId === topic.id;
          return (
            <Section key={topic.id}>
              <Pressable
                onPress={() => setExpandedId(isOpen ? "" : topic.id)}
                className="flex-row items-center active:opacity-75"
              >
                <View
                  className={`h-10 w-10 rounded-xl items-center justify-center mr-3 ${topic.bgClass}`}
                >
                  <Ionicons name={topic.icon} size={20} color={topic.color} />
                </View>

                <View className="flex-1 pr-2">
                  <Text className="text-sm font-bold text-text">
                    {topic.title}
                  </Text>
                  <Text
                    className="mt-0.5 text-xs text-text-muted"
                    numberOfLines={1}
                  >
                    {topic.subtitle}
                  </Text>
                </View>

                <Ionicons
                  name={isOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={theme.colors.textMuted}
                />
              </Pressable>

              {isOpen && (
                <View className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-800 gap-2.5">
                  {topic.steps.map((step, index) => (
                    <View key={index} className="flex-row items-start">
                      <View className="h-5 w-5 rounded-full bg-primary/15 items-center justify-center mr-2.5 mt-0.5">
                        <Text className="text-[11px] font-bold text-primary">
                          {index + 1}
                        </Text>
                      </View>
                      <Text className="flex-1 text-xs text-text leading-5">
                        {step}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Section>
          );
        })}
      </View>
    </ScreenContainer>
  );
}
