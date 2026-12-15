// Kiểm thử đầu-cuối bằng Playwright. Chạy khi ứng dụng đang chạy ở http://localhost:3000 với dữ liệu mẫu mới: node tests/e2e.js
// Ảnh chụp màn hình lưu vào /tmp/claude-0/shots (sửa đường dẫn nếu cần).
const { chromium } = require('playwright');
const B = 'http://localhost:3000';
const results = [];
const ok = (name, cond, info='') => { results.push(`${cond ? 'PASS' : 'FAIL'} ${name} ${info}`); };

async function login(page, email, pw='Matkhau@123') {
  await page.goto(B + '/dang-nhap');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', pw);
  await Promise.all([page.waitForURL(/\/app/), page.click('button:has-text("Đăng nhập")')]);
}
async function visitAll(page, label, paths) {
  for (const p of paths) {
    const r = await page.goto(B + p);
    const txt = await page.content();
    const bad = r.status() >= 500 || /Application error|Unhandled Runtime Error|server-side exception/i.test(txt);
    ok(`${label} ${p}`, !bad, `status=${r.status()}`);
  }
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const mk = async () => { const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(e.message)); return { ctx, pg }; };

  // Public
  let { ctx, pg } = await mk();
  await pg.goto(B + '/'); await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/01-trang-chu.png', fullPage: true });
  ok('public home shows course', (await pg.content()).includes('Implant'));
  ok('public hides draft', !(await pg.content()).includes('dự thảo'));
  const r1 = await pg.goto(B + '/khoa-hoc/4'); ok('public draft 404', r1.status() === 404);
  // public file of public doc
  const pubFile = await pg.request.get(B + '/api/files/3'); ok('public file of public doc', pubFile.status() === 200, pubFile.status());
  const privFile = await pg.request.get(B + '/api/files/2'); ok('private file blocked anonymous', privFile.status() === 401, privFile.status());
  // Register
  await pg.goto(B + '/dang-ky');
  await pg.fill('input[name=fullName]', 'Bác sĩ Thử Nghiệm'); await pg.fill('input[name=email]', 'thu.nghiem@gmail.com');
  await pg.fill('input[name=password]', 'Abc12345'); await pg.fill('input[name=confirm]', 'Abc12345');
  await pg.click('button:has-text("Đăng ký")'); await pg.waitForSelector('text=Đăng ký thành công');
  ok('register', true);
  await pg.goto(B + '/dang-nhap'); await pg.fill('input[name=email]', 'thu.nghiem@gmail.com'); await pg.fill('input[name=password]', 'Abc12345');
  await pg.click('button:has-text("Đăng nhập")'); await pg.waitForSelector('text=chờ phòng');
  ok('pending cannot login', true);
  await ctx.close();

  // Staff
  ({ ctx, pg } = await mk());
  await login(pg, 'canbo@rhm.vn');
  await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/02-bang-dieu-khien-can-bo.png', fullPage: true });
  await visitAll(pg, 'staff', ['/app','/app/ho-so','/app/khoa-hoc','/app/khoa-hoc/1','/app/khoa-hoc/1?edit=1','/app/khoa-hoc/1/diem-danh','/app/khoa-hoc/moi','/app/diem-danh/qr/1','/app/kiem-tra/1/soan','/app/de-tai','/app/de-tai/1','/app/de-tai/2','/app/de-tai/moi','/app/tai-lieu','/app/tai-lieu/1','/app/tai-lieu/moi','/app/tai-lieu/2?edit=1','/app/tim-kiem?q=implant','/app/nguoi-dung','/app/nguoi-dung/3','/app/bao-cao','/app/thong-bao']);
  const nk = await pg.goto(B + '/app/nhat-ky'); ok('staff blocked from audit log', pg.url().includes('khong-co-quyen'));
  // approve pending user
  await pg.goto(B + '/app/nguoi-dung?status=PENDING');
  const n0 = await pg.locator('button:has-text("Duyệt")').count();
  await pg.locator('tr', { hasText: 'thu.nghiem@gmail.com' }).locator('button:has-text("Duyệt")').click();
  await pg.waitForLoadState('networkidle');
  ok('approve user', (await pg.locator('button:has-text("Duyệt")').count()) === n0 - 1);
  // thêm người dùng mới
  await pg.goto(B + '/app/nguoi-dung');
  await Promise.all([pg.waitForURL(/nguoi-dung\/them/), pg.click('a:has-text("Thêm người dùng")')]);
  await pg.fill('input[name=fullName]', 'Bác sĩ Mới Thêm'); await pg.fill('input[name=email]', 'bs.moi@rhm.vn');
  await pg.fill('input[name=phone]', '0912345678'); await pg.selectOption('select[name=role]', 'LECTURER');
  await pg.fill('input[name=password]', 'Moi12345'); await pg.fill('input[name=title]', 'ThS.BS');
  await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/07-them-nguoi-dung.png', fullPage: true });
  await Promise.all([pg.waitForURL(/nguoi-dung\/\d+\?msg/), pg.click('button:has-text("Thêm người dùng")')]);
  ok('create user', (await pg.content()).includes('Đã tạo tài khoản bs.moi@rhm.vn'));
  const newUserUrl = pg.url().split('?')[0];
  // email trùng bị chặn
  await pg.goto(B + '/app/nguoi-dung/them');
  await pg.fill('input[name=fullName]', 'Trùng'); await pg.fill('input[name=email]', 'bs.moi@rhm.vn');
  await pg.click('button:has-text("Thêm người dùng")');
  ok('duplicate email rejected', await pg.waitForSelector('text=đã có người dùng', { timeout: 10000 }).then(() => true, () => false));
  // sửa người dùng
  await pg.goto(newUserUrl);
  await Promise.all([pg.waitForURL(/\/sua/), pg.click('a:has-text("Sửa thông tin")')]);
  ok('edit form prefilled', (await pg.inputValue('input[name=phone]')) === '0912345678');
  await pg.fill('input[name=fullName]', 'TS. Bác sĩ Đã Sửa'); await pg.fill('input[name=email]', 'bs.dasua@rhm.vn');
  await pg.fill('input[name=position]', 'Phó khoa');
  await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/08-sua-nguoi-dung.png', fullPage: true });
  await Promise.all([pg.waitForURL(/nguoi-dung\/\d+\?msg/), pg.click('button:has-text("Lưu thay đổi")')]);
  ok('edit user', (await pg.content()).includes('TS. Bác sĩ Đã Sửa') && (await pg.content()).includes('bs.dasua@rhm.vn'));
  // cán bộ phòng không cấp được vai trò quản trị
  await pg.goto(newUserUrl + '/sua');
  ok('staff cannot pick admin role', (await pg.locator('select[name=role] option[value="ADMIN"]').count()) === 0);
  await pg.goto(B + '/app/nguoi-dung/1/sua'); ok('staff cannot edit admin', !pg.url().endsWith('/sua'));
  // người dùng mới đăng nhập bằng email mới
  { const c2 = await browser.newContext(); const p2 = await c2.newPage(); await login(p2, 'bs.dasua@rhm.vn', 'Moi12345'); ok('edited user can login', p2.url().includes('/app')); await c2.close(); }
  // create course
  await pg.goto(B + '/app/khoa-hoc/moi');
  await pg.fill('input[name=code]', 'DT-TEST-01'); await pg.fill('input[name=title]', 'Khoá thử nghiệm tự động');
  await pg.fill('input[name=startDate]', '2026-12-01'); await pg.fill('input[name=endDate]', '2026-12-30');
  await pg.selectOption('select[name=status]', 'OPEN');
  await pg.setInputFiles('input[name=files]', { name: 'tai-lieu.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
  await Promise.all([pg.waitForURL(/khoa-hoc\/\d+\?msg/), pg.click('button:has-text("Lưu")')]);
  ok('create course with file', (await pg.content()).includes('tai-lieu.pdf'));
  const newCourseUrl = pg.url().split('?')[0];
  // add session now
  const pad = n => String(n).padStart(2,'0');
  const vn = new Date(Date.now() + 7*3600e3); const s = new Date(vn.getTime() - 3600e3), e = new Date(vn.getTime() + 3*3600e3);
  const f = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  await pg.fill('input[name=startsAt]', f(s)); await pg.fill('input[name=endsAt]', f(e));
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("+ Thêm buổi")')]);
  const code = (await pg.locator('a.font-mono').first().textContent()).trim();
  ok('session created', /^[0-9A-F]{8}$/.test(code), code);
  // add quiz + question + publish
  await pg.fill('input[placeholder="Tên bài kiểm tra"]', 'Bài test');
  await Promise.all([pg.waitForURL(/soan/), pg.click('button:has-text("+ Tạo bài kiểm tra")')]);
  await pg.fill('textarea[name=content]', '1 + 1 = ?'); await pg.fill('textarea[name=options]', '1\n2\n3'); await pg.fill('input[name=correct]', '2');
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("+ Thêm câu hỏi")')]);
  await pg.check('input[name=published]');
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Lưu cài đặt")')]);
  const quizUrl = pg.url().split('/soan')[0];
  ok('quiz created', (await pg.content()).includes('1 + 1'));
  // project transition REGISTERED -> REVIEWING on project 2
  await pg.goto(B + '/app/de-tai/2');
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Đưa ra hội đồng xét duyệt")')]);
  ok('project transition', (await pg.content()).includes('Đang xét duyệt'));
  // exports
  for (const t of ['users','courses','projects','documents','course&id=1','report&year=2026','search&q=implant']) {
    const r = await pg.request.get(B + '/api/export?type=' + t);
    ok('export ' + t, r.status() === 200 && (r.headers()['content-type']||'').includes('spreadsheet'), r.status());
  }
  await pg.goto(B + '/app/khoa-hoc/1'); await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/03-chi-tiet-khoa-hoc.png', fullPage: true });
  await pg.goto(B + '/app/de-tai/1'); await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/04-chi-tiet-de-tai.png', fullPage: true });
  await pg.goto(B + '/app/bao-cao'); await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/05-bao-cao.png', fullPage: true });
  await ctx.close();

  // Learner (new approved user) enroll + approve flow
  ({ ctx, pg } = await mk());
  await login(pg, 'thu.nghiem@gmail.com', 'Abc12345');
  await pg.goto(newCourseUrl);
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Đăng ký")')]);
  ok('learner enroll', (await pg.content()).includes('Chờ duyệt'));
  ok('learner cannot see materials before approval', !(await pg.content()).includes('tai-lieu.pdf'));
  const cid = newCourseUrl.split('/').pop();
  await ctx.close();
  ({ ctx, pg } = await mk());
  await login(pg, 'canbo@rhm.vn');
  await pg.goto(newCourseUrl);
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Duyệt tất cả")')]);
  await ctx.close();
  ({ ctx, pg } = await mk());
  await login(pg, 'thu.nghiem@gmail.com', 'Abc12345');
  await pg.goto(newCourseUrl);
  ok('learner sees materials after approval', (await pg.content()).includes('tai-lieu.pdf'));
  await pg.goto(B + '/app/diem-danh?code=' + code);
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Xác nhận có mặt")')]);
  await pg.waitForSelector('text=Điểm danh thành công', {timeout:5000}).catch(()=>{}); ok('checkin', (await pg.content()).includes('Điểm danh thành công'));
  await pg.goto(quizUrl);
  await Promise.all([pg.waitForURL(quizUrl), pg.click('button:has-text("Bắt đầu làm bài")')]);
  await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/06-lam-bai-kiem-tra.png', fullPage: true });
  await pg.check('input[value="1"]');
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Nộp bài")')]);
  ok('quiz graded 10', (await pg.content()).includes('10/10'));
  await visitAll(pg, 'learner', ['/app','/app/ho-so','/app/khoa-hoc','/app/de-tai','/app/tai-lieu','/app/tim-kiem?q=a','/app/thong-bao']);
  await pg.goto(B + '/app/nguoi-dung'); ok('learner blocked users page', pg.url().includes('khong-co-quyen'));
  await pg.goto(B + '/app/tai-lieu/2'); ok('learner blocked staff-only doc', pg.url().includes('khong-co-quyen'));
  await pg.goto(B + '/app/de-tai/1'); ok('learner blocked private project', pg.url().includes('khong-co-quyen'));
  const fr = await pg.request.get(B + '/api/files/2'); ok('learner blocked project file', fr.status() === 403, fr.status());
  await ctx.close();

  // staff issues certificate
  ({ ctx, pg } = await mk());
  await login(pg, 'canbo@rhm.vn');
  await pg.goto(newCourseUrl);
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Cấp giấy chứng nhận")')]);
  await pg.waitForSelector('text=Đã cấp 1 giấy', {timeout:5000}).catch(()=>{}); ok('issue cert', (await pg.content()).includes('Đã cấp 1 giấy'), await pg.locator('.bg-emerald-50').first().textContent().catch(()=>''));
  await ctx.close();

  // Lecturer
  ({ ctx, pg } = await mk());
  await login(pg, 'gv.lan@rhm.vn');
  await visitAll(pg, 'lecturer', ['/app','/app/khoa-hoc/1','/app/kiem-tra/1/soan','/app/de-tai/1','/app/de-tai/moi']);
  await pg.goto(B + '/app/khoa-hoc/2?edit=1'); ok('lecturer cannot edit other course', !(await pg.content()).includes('Sửa khoá học'));
  await pg.goto(B + '/app/de-tai/1');
  await Promise.all([pg.waitForURL(/msg=/), pg.click('button:has-text("Đề nghị nghiệm thu")')]);
  ok('leader request acceptance', (await pg.content()).includes('Đang nghiệm thu'));
  await ctx.close();

  // Admin
  ({ ctx, pg } = await mk());
  await login(pg, 'admin@rhm.vn');
  await visitAll(pg, 'admin', ['/app/nhat-ky']);
  await pg.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/07-nhat-ky.png', fullPage: true });
  // mobile
  const m = await browser.newContext({ ...require('playwright').devices['iPhone 13'] });
  const mp = await m.newPage(); await mp.goto(B + '/'); await mp.screenshot({ path: (process.env.SHOTS || '/tmp/shots') + '/08-dien-thoai.png' });
  // lockout
  const lc = await browser.newContext(); const lp = await lc.newPage();
  for (let i = 0; i < 5; i++) { await lp.goto(B + '/dang-nhap'); await lp.fill('input[name=email]', 'gv.duc@rhm.vn'); await lp.fill('input[name=password]', 'sai'); await lp.click('button:has-text("Đăng nhập")'); await lp.waitForSelector('.bg-red-50'); }
  await lp.goto(B + '/dang-nhap'); await lp.fill('input[name=email]', 'gv.duc@rhm.vn'); await lp.fill('input[name=password]', 'Matkhau@123'); await lp.click('button:has-text("Đăng nhập")');
  await lp.waitForSelector('.bg-red-50'); ok('lockout after 5 fails', (await lp.content()).includes('tạm khoá'));

  await browser.close();
  console.log(results.join('\n'));
  console.log('PAGE ERRORS:', errors.length ? errors : 'none');
  console.log('FAILS:', results.filter(r => r.startsWith('FAIL')).length, '/', results.length);
})().catch(e => { console.log(results.join('\n')); console.error(e); process.exit(1); });
