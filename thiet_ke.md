# S3. Kiểm repo trước khi giao việc

## Mục tiêu

Một lệnh duy nhất thay cho việc kiểm bằng mắt, để trước khi giao việc cho agent biết chắc:
repo có mốc quay về, không còn thay đổi chưa commit, và bộ test thật sự chạy qua.

```text
node truoc_khi_giao.js <thư mục>
node truoc_khi_giao.js            (dùng thư mục hiện tại)
```

- Thoát mã `0`: **được** giao việc.
- Thoát mã `1`: **chưa** được giao việc.

## Điều kiện và lý do

| Thứ tự | Kiểm gì | Lý do | Chặn? |
|---|---|---|---|
| 1 | Thư mục tồn tại và là thư mục | Tránh lỗi khó hiểu khi gõ nhầm đường dẫn. | Có |
| 2 | Là repo git | Không phải repo thì không có `git status`, `git diff`, `git restore` để quay lui. | Có |
| 3 | Có ít nhất một commit (`git rev-parse --verify HEAD`) | Repo chưa có commit thì không có mốc sạch để quay về; đúng tinh thần "commit trước khi giao việc". | Có |
| 4 | `git status --short` không in gì | Còn thay đổi chưa commit thì phần agent sửa sẽ trộn với phần của mình, khó tách. | Có |
| 5 | Liệt kê mục bị `.gitignore` bỏ qua (`git status --short --ignored`) | Dữ liệu ngoài git dễ bị quên khi bàn giao; chỉ nhắc tên để mình tự quyết. | **Không** |
| 6 | `npm test` chạy ít nhất 1 test và `fail` bằng 0 | Test xanh giả (0 test) vẫn là chưa kiểm gì; test lỗi thì chưa nên giao. | Có |

### Vì sao thứ tự này

- Kiểm rẻ và nhanh trước (repo, commit, status) rồi mới chạy test (tốn thời gian). Nếu chưa là repo thì chạy test cũng vô nghĩa.
- Nhắc `.gitignore` đặt **sau** khi biết là repo và **trước** phần test, để người dùng thấy ngay dữ liệu nào đang nằm ngoài git mà không bị chặn oan.

### Cách đọc số test

Chấp nhận cả hai kiểu in của Node:

- kiểu spec: `ℹ tests 4`, `ℹ pass 4`, `ℹ fail 0`;
- kiểu TAP: `# tests 4`, `# pass 4`, `# fail 0`.

Chỉ được giao khi `tests >= 1`, `fail === 0` **và** `npm test` thoát mã 0. Nhờ vậy bắt được cả trường hợp lệnh test trỏ vào tệp không tồn tại (0 test, thoát mã 0) — đây là kiểu "xanh giả" hay gặp.

### Không đổi gì trong repo

Script chỉ đọc (`git rev-parse`, `git status`) và chạy `npm test`; không ghi tệp, không `git add`/`commit`/`restore`. Đã kiểm lại: sau khi chạy trên `repo_mau`, `git status --short` vẫn không in gì.

## Các tình huống tự thử và kết quả thật

Dựng các repo thử bằng tay trong thư mục tạm (không viết test tự động). `repo_mau` (repo mẫu 4 test) được giữ trong S3.

| # | Tình huống | Cách dựng | Kết quả thật | Mã thoát |
|---|---|---|---|---|
| 1 | Repo sạch, 4/4 test, có `data/` bị ignore | `repo_mau` | `OK` cả 4 mục; `NHẮC ... data/`; `tests 4, pass 4, fail 0` | **0** |
| 2 | Repo sạch, không có mục bị ignore | bản sao `repo_mau` bỏ `data/` | `OK` cả 4 mục, **không** có dòng `NHẮC` | **0** |
| 3 | Có thay đổi chưa commit | sửa `src/tasks.js` | `FAIL git status --short ... M src/tasks.js` | **1** |
| 4 | Không phải repo git | bỏ thư mục `.git` | `FAIL Là repo git`, `FAIL Có ít nhất một commit` | **1** |
| 5 | Repo git chưa có commit | `git init` nhưng chưa `commit` | `FAIL Có ít nhất một commit`; status in `?? package.json`... | **1** |
| 6 | `npm test` chạy 0 test | `"test": "node --test test/*.spec.js"` (không có tệp `.spec.js`) | `FAIL ... tests 0, pass 0, fail 0` | **1** |
| 7 | Test lỗi dù repo sạch | sửa tiêu đề nhưng giữ test cũ, đã commit | `FAIL ... tests 4, pass 3, fail 1` | **1** |

### Ví dụ kết quả

Tình huống 1 (được giao, có nhắc ignored):

```text
OK   | Là repo git
OK   | Có ít nhất một commit
OK   | git status --short không in gì
NHẮC | Bị .gitignore bỏ qua (không chặn): data/
OK   | npm test có ít nhất 1 test và không test nào lỗi - tests 4, pass 4, fail 0

KẾT LUẬN: ĐƯỢC giao việc.
```

Tình huống 3 (có thay đổi chưa commit):

```text
OK   | Là repo git
OK   | Có ít nhất một commit
FAIL | git status --short không in gì - M src/tasks.js
NHẮC | Bị .gitignore bỏ qua (không chặn): data/
OK   | npm test có ít nhất 1 test và không test nào lỗi - tests 4, pass 4, fail 0

KẾT LUẬN: CHƯA được giao việc.
```

Tình huống 6 (test xanh giả 0 test):

```text
OK   | Là repo git
OK   | Có ít nhất một commit
OK   | git status --short không in gì
FAIL | npm test có ít nhất 1 test và không test nào lỗi - tests 0, pass 0, fail 0

KẾT LUẬN: CHƯA được giao việc.
```

## Ghi chú

- Tình huống 1 và 2 cho thấy mục bị `.gitignore` chỉ được nhắc, không làm đổi mã thoát.
- Tình huống 6 và 7 cho thấy không thể chỉ nhìn "không có test lỗi": phải xem **số test** (0 test vẫn `fail 0`) rồi mới xem số lỗi.
- `repo_mau` là repo mẫu để chạy thử nhanh: `node truoc_khi_giao.js repo_mau`.
