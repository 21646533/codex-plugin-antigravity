# Plugin Codex Companion cho Google Antigravity

[![CI](https://github.com/21646533/codex-plugin-antigravity/actions/workflows/ci.yml/badge.svg)](https://github.com/21646533/codex-plugin-antigravity/actions/workflows/ci.yml)
[![Node.js >= 18.18](https://img.shields.io/badge/Node.js-%3E%3D18.18-339933.svg)](https://nodejs.org/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

[English](./README.md) | **Tiếng Việt**

Gọi trực tiếp **OpenAI Codex** ngay từ trong **Google Antigravity** để review code (chỉ đọc), review phản biện kiến trúc (adversarial review), ủy quyền điều tra/sửa lỗi (rescue/task), và quản lý tác vụ chạy nền (background jobs).

Chuyển thể (port) và tối ưu từ plugin chính chủ [`openai/codex-plugin-cc`](https://github.com/openai/codex-plugin-cc) của OpenAI cho Claude Code sang **Native Antigravity Plugin** (`plugin.json` + `skills/` + `agents/`), **0 dependency npm**, tối ưu sâu cho Windows & POSIX.

---

## Tính năng nổi bật

- **Skill gốc cho Antigravity (`codex-companion`)**: Tự động kích hoạt khi bạn nhờ Antigravity hỏi Codex, review code bằng Codex, phản biện thiết kế, đẩy bug sang Codex xử lý hoặc xem tiến độ job nền.
- **Subagent chuyên trách (`codex-rescue`)**: Chạy trong ngữ cảnh cô lập để đẩy các tác vụ debug/sửa code phức tạp sang Codex mà không làm loãng hội thoại chính.
- **Bộ lệnh Runtime đầy đủ (`scripts/codex-companion.mjs`)**:
  - `setup` — kiểm tra Node.js, Codex CLI, trạng thái đăng nhập ChatGPT / API key và runtime dùng chung.
  - `review` — review code chỉ đọc bằng bộ review tích hợp của Codex (working tree hoặc so với `--base <ref>`).
  - `adversarial-review` — review phản biện sắc bén có thể định hướng trọng tâm (tìm race condition, lỗ hổng bảo mật, điểm gãy rollback, edge case), xuất kết quả JSON chuẩn hóa theo độ nghiêm trọng.
  - `task` — giao việc điều tra/nghiên cứu (read-only) hoặc cho phép sửa file (`--write`), hỗ trợ `--resume-last`, `--fresh`, `--model`, `--effort`, `--prompt-file`.
  - `status`, `result`, `cancel` — theo dõi job đang chạy, lấy báo cáo đã lưu, hoặc ngắt turn đang chạy và dọn sạch tiến trình con.
  - `broker <status|start|stop>` — quản lý daemon `codex app-server` dùng chung (Windows Named Pipe / Unix Socket).
- **Bộ bí kíp Prompt GPT-5.4 / Codex**: Tích hợp sẵn mẫu XML block, công thức prompt và danh sách lỗi cần tránh trong `skills/codex-companion/references/`.

---

## Yêu cầu hệ thống

- **Google Antigravity** (Desktop IDE hoặc CLI)
- **Tài khoản ChatGPT (kể cả gói Free) hoặc OpenAI API Key** — mức dùng tính chung vào hạn mức Codex của bạn ([xem giá](https://developers.openai.com/codex/pricing))
- **Node.js 18.18 trở lên**
- **OpenAI Codex CLI** (`npm install -g @openai/codex`)

---

## Cài đặt

### Cách 1: Cài bằng Antigravity CLI (`agy`) hoặc 1 dòng lệnh (Khuyên dùng)

**Qua Antigravity CLI (`agy`):**
```bash
agy plugin install https://github.com/21646533/codex-plugin-antigravity
```

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/21646533/codex-plugin-antigravity/main/install.ps1 | iex
```

**macOS / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/21646533/codex-plugin-antigravity/main/install.sh | bash
```

### Cách 2: `git clone` trực tiếp vào thư mục Plugin toàn cục của Antigravity

Kho mã nguồn này đã đóng gói chuẩn cấu trúc Antigravity Plugin ngay ở thư mục gốc — chỉ cần clone đúng vào `~/.gemini/config/plugins/codex-companion` là Antigravity tự nạp ngay từ lượt hội thoại tiếp theo (không cần khởi động lại):

**Windows (PowerShell):**
```powershell
git clone https://github.com/21646533/codex-plugin-antigravity.git "$env:USERPROFILE\.gemini\config\plugins\codex-companion"
```

**macOS / Linux:**
```bash
git clone https://github.com/21646533/codex-plugin-antigravity.git "$HOME/.gemini/config/plugins/codex-companion"
```

### Cài & đăng nhập Codex CLI (nếu máy chưa có)

```bash
npm install -g @openai/codex
codex login
```

Các cách đăng nhập thay thế khi trình duyệt bị chặn callback hoặc dùng API Key:
```bash
# Đăng nhập bằng mã thiết bị trên trình duyệt
codex login --device-auth

# Đăng nhập bằng OpenAI API Key (Windows PowerShell)
"sk-your-api-key" | codex login --with-api-key

# Đăng nhập bằng OpenAI API Key (macOS / Linux)
printf '%s' "$OPENAI_API_KEY" | codex login --with-api-key
```

Kiểm tra toàn bộ hệ thống đã sẵn sàng:
```powershell
# Windows
node "$env:USERPROFILE\.gemini\config\plugins\codex-companion\scripts\codex-companion.mjs" setup --cwd .

# macOS / Linux
node "$HOME/.gemini/config/plugins/codex-companion/scripts/codex-companion.mjs" setup --cwd .
```
Thấy `Status: ready` là chiến được ngay!

---

## Cách sử dụng trong Antigravity

Sau khi cài đặt, Antigravity tự nhận diện skill **`codex-companion`** và subagent **`codex-rescue`**. Bạn chỉ cần ra lệnh tự nhiên trong khung chat:

- *"Nhờ Codex review đống code đang sửa dở giúp anh"* → chạy `review` (chỉ đọc)
- *"Chạy Codex adversarial review so với nhánh `main`, soi kỹ bảo mật và race condition"* → chạy `adversarial-review`
- *"Đẩy lỗi test fail này sang Codex điều tra nguyên nhân giúp anh"* → chạy `task` hoặc `codex-rescue`
- *"Nhờ Codex sửa lỗi này với patch gọn nhất"* → chạy `task --write`
- *"Kiểm tra trạng thái / lấy kết quả / hủy job Codex đang chạy"* → chạy `status` / `result` / `cancel`

---

## Bảng lệnh CLI trực tiếp

Đặt biến rút gọn để gõ cho tiện:
```powershell
# Windows PowerShell
$CC = "$env:USERPROFILE\.gemini\config\plugins\codex-companion\scripts\codex-companion.mjs"
```
```bash
# macOS / Linux
CC="$HOME/.gemini/config/plugins/codex-companion/scripts/codex-companion.mjs"
```

### 1. `setup` — Kiểm tra môi trường & đăng nhập
```bash
node "$CC" setup --cwd .
node "$CC" setup --cwd . --json
```

### 2. `review` — Review code chuẩn (chỉ đọc)
```bash
node "$CC" review --cwd .
node "$CC" review --cwd . --base main
node "$CC" review --cwd . --scope working-tree
node "$CC" review --cwd . --background
```

### 3. `adversarial-review` — Review phản biện kiến trúc (chỉ đọc, xuất JSON chuẩn)
```bash
node "$CC" adversarial-review --cwd .
node "$CC" adversarial-review --cwd . --base main "kiểm tra rủi ro hỏng dữ liệu và cơ chế retry"
node "$CC" adversarial-review --cwd . --background "soi race condition, phân quyền và lỗi biên"
```

### 4. `task` — Giao việc điều tra / lập trình cho Codex
Hoạt động trên cả thư mục Git lẫn thư mục thường:
```bash
# Điều tra chỉ đọc
node "$CC" task --cwd . "tìm nguyên nhân gốc khiến test bị fail"

# Cho phép Codex tự sửa code trong workspace
node "$CC" task --cwd . --write "vá lỗi test với thay đổi tối thiểu an toàn nhất"

# Tiếp tục luồng Codex gần nhất trong dự án
node "$CC" task --cwd . --resume-last --write "áp dụng bản vá số 1 bạn vừa đề xuất"

# Chỉ định model / mức suy luận (`spark` tự ánh xạ sang `gpt-5.3-codex-spark`)
node "$CC" task --cwd . --model gpt-5.4-mini --effort medium "phân tích lỗi test chập chờn"
node "$CC" task --cwd . --model spark --write "sửa nhanh lỗi chính tả và chạy lại test"

# Chạy nền tách biệt (detached background)
node "$CC" task --cwd . --background --write "điều tra và sửa lỗi hồi quy"

# Đọc prompt nhiều dòng từ file (khuyên dùng trên PowerShell Windows)
node "$CC" task --cwd . --write --prompt-file ./prompt.txt
```

### 5. `status`, `result`, `cancel` — Quản lý tác vụ chạy nền
```bash
# Xem danh sách job đang chạy & gần đây
node "$CC" status --cwd .
node "$CC" status --cwd . --all

# Chờ tới khi một job hoàn tất
node "$CC" status --cwd . <job-id> --wait

# Lấy lại toàn bộ kết quả đã lưu + lệnh codex resume
node "$CC" result --cwd . [job-id]

# Hủy job đang chạy (ngắt turn trên app-server + diệt cây tiến trình)
node "$CC" cancel --cwd . [job-id]
```

### 6. `broker` — Bật/tắt daemon `codex app-server` dùng chung
```bash
node "$CC" broker status --cwd .
node "$CC" broker start --cwd .
node "$CC" broker stop --cwd .
```

---

## Cấu hình Codex (`config.toml`)

Plugin dùng trực tiếp file cấu hình chuẩn của Codex CLI:
- Toàn cục: `~/.codex/config.toml`
- Theo từng dự án (khi dự án được trust): `.codex/config.toml`

Ví dụ `.codex/config.toml`:
```toml
model = "gpt-5.4-mini"
model_reasoning_effort = "high"
```

### Tiếp tục làm việc ngay trong giao diện Codex CLI
Mỗi lần chạy xong `task` hoặc `result`, plugin luôn in ra mã phiên:
```text
Codex session ID: 01a249c8-...
Resume in Codex: codex resume 01a249c8-...
```
Chỉ cần chạy `codex resume <threadId>` trong terminal để mở lại nguyên vẹn phiên đó bên Codex CLI.

---

## Điểm nâng cấp so với bản gốc `codex-plugin-cc`

1. **Đóng gói chuẩn Antigravity Native Plugin**: Tích hợp sẵn `plugin.json`, `skills/codex-companion/SKILL.md`, `agents/codex-rescue.md` — không phụ thuộc Claude Code.
2. **Tối ưu sâu cho Windows**: `scripts/lib/process.mjs` tự giải shim `.cmd` của npm (`codex.cmd` → chạy thẳng `node.exe .../codex.js`) với `shell: false` và `windowsHide: true`, triệt tiêu hoàn toàn cảnh báo Node `[DEP0190]`, tránh lỗi escape ký tự của `cmd.exe` và không làm nhấp nháy cửa sổ đen.
3. **Hỗ trợ `--background` thực cho cả `review` & `adversarial-review`**: Thêm `review-worker` chạy tách nền hoàn toàn giống `task-worker`.
4. **Lưu lịch sử job bền vững**: Lưu tại `~/.codex/antigravity-companion/state` (có thể đổi bằng biến `CODEX_COMPANION_DATA`) thay vì thư mục tạm dễ bị xóa.
5. **Quản lý broker chủ động**: Bổ sung lệnh `broker status|start|stop`.

---

## Câu hỏi thường gặp (FAQ)

- **Có cần tài khoản Codex riêng không?** Không — dùng chung phiên đăng nhập `codex login` trên máy.
- **Đổi tài khoản ChatGPT thì làm sao?** Chạy `codex logout` rồi `codex login`, plugin nhận ngay lập tức.
- **Chạy kiểm thử tự động (Unit Test) thế nào?** Chạy `npm test` ngay trong thư mục plugin.
- **Muốn tắt hoặc gỡ plugin?** Vào mục **Plugins / Customizations** của Antigravity để tắt **Codex Companion**, hoặc xóa thư mục `~/.gemini/config/plugins/codex-companion`.

---

## Giấy phép & Ghi nhận

Phát hành theo giấy phép [Apache License 2.0](./LICENSE).
Chuyển thể từ dự án mã nguồn mở [`openai/codex-plugin-cc`](https://github.com/openai/codex-plugin-cc) — xem chi tiết ghi nhận tại [NOTICE](./NOTICE).
