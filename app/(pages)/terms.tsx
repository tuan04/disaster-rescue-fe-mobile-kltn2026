import Header from "@/components/common/Header";
import ScreenContainer from "@/components/common/ScreenContainer";
import Section from "@/components/common/Section";
import React from "react";
import { Text, View } from "react-native";

const TERMS_SECTIONS = [
  {
    title: "1. Mục đích ứng dụng",
    paragraphs: [
      "Ứng dụng Vùng An Toàn hỗ trợ kết nối người dân gặp sự cố thiên tai với các đội cứu hộ, đồng thời cung cấp bản đồ cảnh báo điểm nguy hiểm, điểm an toàn và kho cứu trợ theo thời gian thực.",
      "Ứng dụng mang tính hỗ trợ cộng đồng và điều phối cứu nạn; trong các tình huống đe dọa tính mạng tức thời, người dùng vẫn nên ưu tiên gọi các đường dây nóng 112, 113, 114, 115.",
    ],
  },
  {
    title: "2. Trách nhiệm của người dùng",
    paragraphs: [
      "Cung cấp thông tin trung thực, chính xác về vị trí, tình trạng và số người cần cứu hộ.",
      "Nghiêm cấm hành vi gửi tín hiệu SOS giả, báo cáo điểm nguy hiểm sai sự thật hoặc đăng tải hình ảnh không liên quan gây nhiễu công tác cứu nạn.",
      "Người dùng đăng ký vai trò Cứu hộ viên cam kết cung cấp giấy tờ định danh hợp lệ và tuân thủ điều phối của Đội trưởng.",
    ],
  },
  {
    title: "3. Quyền truy cập thiết bị & Dữ liệu vị trí",
    paragraphs: [
      "Quyền vị trí (GPS): được dùng để xác định tọa độ gửi cứu hộ, hiển thị khoảng cách tới điểm nguy hiểm/điểm an toàn và dẫn đường cho đội cứu hộ.",
      "Quyền Camera & Thư viện ảnh: dùng khi người dùng đính kèm ảnh hiện trường điểm nguy hiểm, ảnh hồ sơ hoặc giấy tờ xác minh cứu hộ viên.",
      "Quyền gửi SMS (khi người dùng chủ động xác nhận): dùng làm phương án dự phòng khi mất kết nối mạng trong tình huống SOS khẩn cấp.",
    ],
  },
  {
    title: "4. Bảo mật thông tin cá nhân",
    paragraphs: [
      "Thông tin liên hệ (họ tên, số điện thoại, tọa độ SOS) chỉ được chia sẻ cho đội cứu hộ và bộ phận điều phối nhằm phục vụ công tác cứu nạn.",
      "Hệ thống không bán hoặc cung cấp dữ liệu cá nhân của người dùng cho bên thứ ba vì mục đích thương mại.",
    ],
  },
  {
    title: "5. Cập nhật điều khoản",
    paragraphs: [
      "Điều khoản sử dụng có thể được cập nhật theo quy trình vận hành thực tế của hệ thống. Phiên bản hiện hành: v1.0.0.",
    ],
  },
];

export default function TermsScreen() {
  return (
    <ScreenContainer
      scrollable
      noPaddingHorizontal
      style={{ paddingTop: 0, gap: 6 }}
      className="bg-background"
      header={
        <Header
          title="Điều khoản & Bảo mật"
          subtitle="Quy định sử dụng Hệ thống Cứu hộ Thiên tai"
        />
      }
    >
      <View className="gap-1.5 pb-6">
        {TERMS_SECTIONS.map((sec) => (
          <Section key={sec.title} title={sec.title}>
            <View className="gap-2">
              {sec.paragraphs.map((text, idx) => (
                <Text
                  key={idx}
                  className="text-xs text-text-muted leading-5"
                >
                  {text}
                </Text>
              ))}
            </View>
          </Section>
        ))}
      </View>
    </ScreenContainer>
  );
}
