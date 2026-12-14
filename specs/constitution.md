# Constitution – CTU Planner

Nguyên tắc bất biến. Mọi spec, plan, task phải tuân theo; muốn đổi phải sửa file này trước.

1. **Local-first.** Dữ liệu học tập chỉ nằm trên máy người dùng (IndexedDB của web app). Không có backend lưu dữ liệu sinh viên ở v1.
2. **Không bao giờ lưu mật khẩu / cookie / token CTU.** Người dùng tự đăng nhập trên trang trường. Extension chỉ dùng phiên đăng nhập đang có của trình duyệt.
3. **Tối thiểu hóa dữ liệu.** Chỉ thu thập trường cần cho tính năng. Không thu thập: ngày sinh, địa chỉ, số điện thoại, thông tin gia đình, email/SĐT cố vấn (chỉ lấy họ tên + mã cố vấn nếu cần hiển thị).
4. **Đồng ý rõ ràng.** Trước mỗi lần đồng bộ đầu tiên và trước khi lưu dữ liệu, hiển thị danh sách dữ liệu sẽ lấy/lưu và cần người dùng xác nhận. Có nút "Xóa toàn bộ dữ liệu".
5. **Chỉ đọc.** Extension không bao giờ gửi thao tác ghi lên hệ thống CTU (không đăng ký/rút học phần, không sửa thông tin, không nộp phiếu rèn luyện).
6. **Tách trách nhiệm.** Extension = thu thập + chuẩn hóa. Web = lưu trữ, tính toán, giao diện. Hai bên chỉ giao tiếp qua **schema JSON có `schemaVersion`**.
7. **Adapter cô lập.** Mỗi trang CTU có một adapter riêng (parser thuần, test được bằng HTML fixture). CTU đổi giao diện chỉ sửa adapter.
8. **Quy chế là cấu hình.** Thang điểm, ngưỡng xếp loại, giới hạn tín chỉ, công thức GPA nằm trong file config có version, không hard-code.
9. **Suy giảm êm ái.** Extension hỏng / không cài được → vẫn dùng được web qua import file (JSON/CSV/XLSX) hoặc nhập tay.
10. **Trung thực về độ tin cậy.** Mọi số liệu suy ra (GPA dự kiến, dự báo tốt nghiệp) hiển thị là *ước tính* và nêu rõ giả định. Số liệu chính thức của trường luôn được ưu tiên hơn số tự tính; nếu lệch thì cảnh báo.
11. **Chỉ Chromium ở v1** (Chrome, Edge, Brave, Cốc Cốc), Manifest V3. Không hỗ trợ Firefox/Safari.
12. **Dữ liệu mẫu phải ẩn danh.** Fixture trong repo không chứa dữ liệu cá nhân thật.
13. **Chỉ dữ liệu của chính người dùng, giữ nguyên luồng của trường.** Extension chỉ gửi các giá trị mà form của CTU tự sinh cho phiên đăng nhập hiện tại (kể cả token ẩn như `__ncforminfo`); không tự đổi `MaSinhVien` hay giả mạo/phát lại token cũ, không vượt qua kiểm tra nào của hệ thống. Nếu CTU thêm xác thực/captcha thì dừng và báo người dùng, không né.
14. **Giao diện Modern SaaS sạch, có chiều sâu thị giác.** Nền sáng `#F8FAFC` kết hợp card `#FFFFFF` bo góc `16px`, viền mảnh `#E2E8F0`, đổ bóng nhẹ; hỗ trợ đầy đủ chế độ tối. Màu chủ đạo xanh dương (`#1D4ED8`–`#2563EB`) và bộ màu ngữ nghĩa rõ ràng (xanh lá, vàng hổ phách, đỏ, tím pastel cho xếp loại/timeline); cho phép dùng gradient tinh tế ở điểm nhấn điều hướng, vùng biểu đồ và thẻ nổi bật. Mọi số liệu suy ra luôn mang nhãn "Ước tính".
15. **Không mạo danh trường.** Tên và logo sản phẩm không sử dụng nhận diện chính thức của CTU; luôn hiển thị tuyên bố "Không phải sản phẩm chính thức của Trường Đại học Cần Thơ" ở trang giới thiệu, chân trang web, popup tiện ích và mô tả cửa hàng.
