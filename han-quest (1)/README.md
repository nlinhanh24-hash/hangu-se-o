# Hàn Quest

Web học tiếng Hàn: lộ trình 15 bài và flashcard, học liệu ngữ pháp có bài tập, đề kiểm tra, luyện nói phản xạ, phân tích câu, tra cứu, số đếm.

## Đưa lên GitHub Pages
1. Đăng nhập github.com, bấm **New repository**, đặt tên (vd. `han-quest`), chọn **Public**, bấm **Create repository**.
2. Bấm **uploading an existing file**, kéo `index.html`, `README.md` và `firestore.rules` vào, rồi **Commit changes**.
3. Vào **Settings > Pages**. Ở "Build and deployment": Source = **Deploy from a branch**, Branch = **main**, thư mục **/(root)**, bấm **Save**.
4. Đợi vài phút. Trang có địa chỉ `https://<tên-tài-khoản>.github.io/han-quest/`

## Cài Firebase (console.firebase.google.com, dự án tieng-ca2bf)
1. **Authentication > Get started > Sign-in method**: bật **Google**.
2. **Authentication > Settings > Authorized domains**: thêm `<tên-tài-khoản>.github.io`.
3. **Firestore Database > Create database** (chọn Production mode, vùng gần Việt Nam như asia-southeast1).
4. Tab **Rules**: dán nội dung `firestore.rules`, thay 2 email, bấm **Publish**.

## Lưu ý
- Chưa đăng nhập thì tiến độ chỉ lưu trên trình duyệt đang dùng.
- apiKey của Firebase web được phép công khai; dữ liệu được bảo vệ bằng Rules. 
- Repository công khai: đừng commit email thật trong `firestore.rules`, chỉ sửa trên Firebase Console.
