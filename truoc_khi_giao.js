'use strict';
// S3 - Kiểm repo trước khi giao việc cho agent.
// Dùng: node truoc_khi_giao.js <thư mục>   (bỏ trống thì dùng thư mục hiện tại)
// Thoát mã 0 khi được giao việc, khác 0 khi chưa.
// Chỉ đọc và chạy npm test; không ghi gì vào repo.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function run(command, dir) {
  const r = spawnSync(command, { cwd: dir, shell: true, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function soLuong(out, ten) {
  const m = out.match(new RegExp('^\\s*(?:#|\u2139)\\s*' + ten + '\\s+(\\d+)', 'm'));
  return m ? Number(m[1]) : null;
}

const dir = path.resolve(process.argv[2] || process.cwd());
const dong = [];
let duocGiao = true;

function muc(ten, dat, chiTiet) {
  dong.push(`${dat ? 'OK  ' : 'FAIL'} | ${ten}${chiTiet ? ' - ' + chiTiet : ''}`);
  if (!dat) duocGiao = false;
}

if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
  console.log('FAIL | Thư mục không tồn tại hoặc không phải thư mục: ' + dir);
  process.exit(1);
}

// 1. Là repo git có ít nhất một commit.
const trongCay = run('git rev-parse --is-inside-work-tree', dir);
const laRepo = trongCay.code === 0 && trongCay.out.trim() === 'true';
muc('Là repo git', laRepo, laRepo ? '' : 'chưa chạy git init hoặc không phải repo');

let coCommit = false;
if (laRepo) {
  coCommit = run('git rev-parse --verify HEAD', dir).code === 0;
}
muc('Có ít nhất một commit', coCommit, coCommit ? '' : 'chưa có commit nào');

// 2. git status --short không in gì.
let sach = false;
let trangThai = '';
if (laRepo) {
  const st = run('git status --short', dir);
  trangThai = st.out.trim();
  sach = st.code === 0 && trangThai === '';
}
muc('git status --short không in gì', sach,
  sach ? '' : (trangThai || 'không kiểm tra được vì chưa phải repo'));

// 3. Nhắc các mục bị .gitignore bỏ qua (không chặn).
let boQua = [];
if (laRepo) {
  const ig = run('git status --short --ignored', dir);
  boQua = ig.out.split(/\r?\n/)
    .filter(l => l.startsWith('!!'))
    .map(l => l.slice(2).trim())
    .filter(Boolean);
}
if (boQua.length > 0) {
  dong.push('NHẮC | Bị .gitignore bỏ qua (không chặn): ' + boQua.join(', '));
}

// 4. npm test chạy ít nhất 1 test và không test nào lỗi.
let testDat = false;
let moTaTest = '';
if (fs.existsSync(path.join(dir, 'package.json'))) {
  const t = run('npm test', dir);
  const tests = soLuong(t.out, 'tests');
  const pass = soLuong(t.out, 'pass');
  const fail = soLuong(t.out, 'fail');
  testDat = t.code === 0 && tests !== null && tests >= 1 && fail === 0;
  moTaTest = `tests ${tests === null ? '?' : tests}, pass ${pass === null ? '?' : pass}, fail ${fail === null ? '?' : fail}`;
} else {
  moTaTest = 'không có package.json';
}
muc('npm test có ít nhất 1 test và không test nào lỗi', testDat, moTaTest);

console.log(dong.join('\n'));
console.log('');
console.log(duocGiao ? 'KẾT LUẬN: ĐƯỢC giao việc.' : 'KẾT LUẬN: CHƯA được giao việc.');
process.exit(duocGiao ? 0 : 1);
