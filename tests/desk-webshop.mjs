/**
 * เทสต์หมวด "ร้านออนไลน์" ของ desk.html (migration 086 + 088 + 089) — รัน: node tests/desk-webshop.mjs
 *
 * ไฟล์จริงทุกบรรทัด สลับเฉพาะแท็ก Supabase เป็นฐานปลอม (lib/webshop-mock.mjs · ข้อมูลสมมติทั้งหมด · ไม่แตะฐานจริง)
 *   WS_ROOT=<โฟลเดอร์ที่มี desk.html อีกฉบับ>   ใช้ทำ mutation
 *   WS_SHOTS=<โฟลเดอร์>                        ถ่ายภาพหน้าจอ (ข้อมูลสมมติ) เพิ่มหลังเทสต์
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPage, HARNESS } from './lib/page-test.mjs';
import { runCdpPage } from './lib/cdp-page.mjs';
import { mockFor } from './lib/webshop-mock.mjs';

const root = process.env.WS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');

const BASE = `
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
const toast = () => $('toast').textContent;
const rpcs = name => CALLS.filter(c => c.op === 'rpc' && (!name || c.name === name));
async function login() { $('loginEmail').value = 'owner@djlabsiam.com'; $('loginPassword').value = 'x'; await doLogin(); await sleep(500); }
const redOf = () => { const t = document.createElement('span'); t.style.color = 'var(--red)'; document.body.appendChild(t); const c = getComputedStyle(t).color; t.remove(); return c; };
const redBold = e => !!e && getComputedStyle(e).color === redOf() && parseInt(getComputedStyle(e).fontWeight, 10) >= 700;
const fatal = () => { const f = $('fatalError'); return f ? f.textContent : ''; };
const noFatal = () => { const f = $('fatalError'); if (f) f.remove(); };
(() => { const d = $('confirmDialog'); d.removeAttribute('onclose'); d.addEventListener('close', () => { if (!d.open) confirmFn = null; }); })();
async function clickOk() { $('confirmOkBtn').click(); await sleep(500); }
async function cancelDlg() { if ($('confirmDialog').open) $('confirmDialog').close(); await sleep(80); }
const dlg = () => $('confirmDialog').open ? $('confirmBody').textContent : '';
const rows = () => Array.from($('shpRows').querySelectorAll('tr[data-shp]'));
const row = n => rows().find(r => r.dataset.shp === 'o' + n);
const filt = f => $('shpFilter').querySelector('[data-f="' + f + '"]');
const count = f => +filt(f).textContent.replace(/\\D+/g, '');
async function pick(n) { filt('all').click(); row(n).querySelector('button').click(); await sleep(300); }
const det = () => $('shpDet') ? $('shpDet').textContent : '';
const act = a => $('shpDet') && $('shpDet').querySelector('[data-shp-act="' + a + '"]');
const type = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
const ord = n => FAKE.web_orders.find(o => o.id === 'o' + n);
const codes = s => s.split('').map(c => /\\d/.test(c) ? 'Digit' + c : 'Key' + c);
async function scan(s) { if (document.activeElement) document.activeElement.blur(); burst(codes(s)); await sleep(150); }
const smallText = root => Array.from(root.querySelectorAll('*')).filter(e => e.offsetParent !== null && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.tagName + '.' + e.className);
async function openSec() { showSection('webshop'); await sleep(450); }
// คืนเงิน (089)
const reload = async () => { await shpLoad(); await sleep(150); };
const addPay = (n, amt) => FAKE.web_payment_events.push({ id: ++evSeq, order_id: 'o' + n, provider: 'qr', amount: amt, matched: true, received_at: new Date().toISOString(), admins: null });
const addRefund = (n, amt, note, upto) => FAKE.web_order_refunds.push({ id: ++evSeq, order_id: 'o' + n, upto_payment_id: upto === undefined ? lastPay('o' + n) : upto, amount: amt, note, admin_id: 'u1', refunded_at: new Date().toISOString(), admins: { full_name: 'คนทดสอบ' } });
const dueOrder = n => { FAKE.web_orders.push(order(n, 'cancelled', { cancelled_at: iso(-3), cancel_reason: 'ทดสอบ', paid_at: iso(-4) })); addPay(n, ord(n).total); };
const tryRefund = async (amt, note) => { type('shpRefAmt', amt); type('shpRefNote', note); $('toast').textContent = ''; act('refund').click(); await sleep(120); return $('confirmDialog').open; };
`;
const page = body => `<script>
window.addEventListener('load', () => setTimeout(runTests, 300));
${HARNESS}
${BASE}
async function runTests() {
  try {
${body}
  } catch (e) { ok('สคริปต์เทสต์รันจบโดยไม่โยน error', false, e && (e.message + ' @ ' + String(e.stack).split('\\n')[1])); }
  L('RESULT:' + (fail ? 'FAIL' : 'PASS') + ' pass=' + pass + ' fail=' + fail);
}
</script>`;

// ───────── หน้า 1: เจ้าของ — รายการ · XSS · ยืนยันเงิน · ยกเลิก ─────────
const T_LIST = page(`
  L('=== ร้านออนไลน์: เจ้าของ — รายการและเงิน ===');
  await login();
  ok('มีเมนู "ร้านออนไลน์" ในกลุ่มการขาย · คีย์ R', !!document.querySelector('.nav-item[data-s="webshop"]') && SECTIONS.find(s => s.id === 'webshop').key === 'R' && SECTIONS.filter(s => s.key === 'R').length === 1);
  ok('ยังไม่เปิดหมวด = ยังไม่โหลดออเดอร์ (ไม่ดึงชื่อ/ที่อยู่ลูกค้า)', !CALLS.some(c => c.table === 'web_orders' && /buyer_name/.test(c.cols)));
  await openSec();
  ok('เปิดหมวดได้ · ชื่อหน้า · hash · แท็บสามอัน', !$('sec-webshop').hidden && $('pageTitle').textContent === 'ร้านออนไลน์' && location.hash === '#webshop' && !$('shpTabs').hidden);
  const sel = CALLS.filter(c => c.table === 'web_orders' && /buyer_name/.test(c.cols));
  ok('คิวรีออเดอร์ไม่ดึง token_hash / client_key', sel.length > 0 && sel.every(c => c.cols !== '*' && !/token_hash|client_key/.test(c.cols)), JSON.stringify(sel[0]));
  ok('ตัวกรองเริ่มต้น "งานค้าง": รอชำระ(ยังไม่หมดเวลา) · รอส่ง · ต้องตรวจ · ต้องคืนเงิน', rows().map(r => r.dataset.shp).sort().join() === 'o1,o3,o4,o5,o6,o8,o9', rows().map(r => r.dataset.shp).join());
  ok('จำนวนตามตัวกรอง (pending ที่เลยเวลานับเป็นหมดเวลา)', count('all') === 11 && count('pending') === 1 && count('expired') === 1 && count('paid') === 3 && count('review') === 2 && count('refund') === 1 && count('cancelled') === 2, $('shpFilter').textContent);
  ok('ธงแดงตัวหนา: ต้องคืนเงิน 1 + Beam จ่ายซ้ำ (บอกเลขออเดอร์)', /ต้องคืนเงิน 1 ออเดอร์/.test($('shpFlags').textContent) && /Beam แจ้งจ่ายซ้ำ.*W-TEST-0004/.test($('shpFlags').textContent) && Array.from($('shpFlags').children).every(redBold));
  filt('all').click();
  ok('แถวออเดอร์ทดสอบ/บิลถูกยกเลิกมีป้าย · ออเดอร์ที่ลบข้อมูลแล้วบอกว่าลบ', /ทดสอบ/.test(row(9).textContent) && /บิลถูกยกเลิก/.test(row(8).textContent) && /ลบข้อมูลผู้ซื้อแล้ว/.test(row(11).textContent) && /หมดเวลา/.test(row(2).textContent));
  type('shpSearch', '0800000103');
  ok('ค้นด้วยเบอร์ได้', rows().length === 1 && !!row(3), rows().length);
  type('shpSearch', '');
  for (const n of [1, 4, 5, 6, 7, 8]) { await pick(n); await sleep(100); }
  await pick(7);
  ok('XSS: ชื่อ/ที่อยู่/เลขพัสดุ/เหตุผล/หมายเหตุ/ชื่อสินค้า/ชื่อแอดมิน ไม่กลายเป็น element ใด ๆ', !document.querySelector('[id^="xss_"]') && window.__xss === undefined, window.__xss);
  ok('ข้อความอันตรายแสดงเป็นตัวหนังสือ', /<img id="xss_name7"/.test(det()) && /<img id="xss_addr7"/.test(det()) && /<img id="xss_track"/.test(det()));
  ok('XSS จังหวัด/ชื่อและ SKU ในกล่องพัสดุเป็นตัวหนังสือ', /<img id="xss_prov7"/.test(det()) && /<img id="xss_boxitem"/.test(det()) && /<img id="xss_boxsku"/.test(det()));

  // กล่องพัสดุ + ประกัน (088)
  const boxes = () => Array.from($('shpDet').querySelectorAll('.shp-box'));
  const top = () => $('shpDet').querySelector('.shp-insure-top');
  await pick(3);
  ok('แพ็กของ: 3 กล่อง บอกจังหวัดและโซน', /แพ็กของ 3 กล่อง/.test(det()) && /ส่งจังหวัดเชียงใหม่/.test(det()) && /โซนค่าส่งต่างจังหวัด/.test(det()) && boxes().length === 3, det());
  ok('ต่อกล่อง: ของข้างใน น้ำหนัก ขนาด แถวอัตรา ค่าส่ง', /กล่องที่ 1 จาก 3/.test(boxes()[0].textContent) && /CDJ-3000.* × 1/.test(boxes()[0].textContent) && /น้ำหนัก 8 กก\\. · ขนาด 110 ซม\\. · คิดแถวไม่เกิน 13 กก\\. \\/ 120 ซม\\. · ค่าส่ง 180\\.00/.test(boxes()[0].textContent), boxes()[0] && boxes()[0].textContent);
  const ins0 = boxes()[0].querySelector('.shp-insure');
  ok('กล่องที่ต้องซื้อประกัน: แดงตัวหนา มีกรอบ วงเงิน = มูลค่าของในกล่อง', redBold(ins0) && parseInt(getComputedStyle(ins0).borderTopWidth, 10) >= 2 && /ต้องซื้อประกันกับ KEX วงเงิน 89,900\\.00 บาท \\(ค่าประกันที่คิดจากลูกค้า 180\\.00 บาท\\)/.test(ins0.textContent), ins0 && ins0.textContent);
  ok('กล่องประกัน 0: บอกว่าไม่ต้องซื้อ ไม่มีกรอบเตือน', /ไม่ต้องซื้อประกัน · มูลค่าของในกล่อง 1,500\\.00/.test(boxes()[2].textContent) && !boxes()[2].querySelector('.shp-insure'));
  ok('สรุปเตือนด้านบน (จ่ายแล้วรอส่ง): เฉพาะกล่องที่ต้องซื้อ', redBold(top()) && /ต้องซื้อประกันกับ KEX: กล่องที่ 1 วงเงิน 89,900\\.00 บาท · กล่องที่ 2 วงเงิน 89,900\\.00 บาท$/.test(top().textContent), top() && top().textContent);
  ok('ค่าจัดส่งแยกให้เห็นค่าส่ง + ประกัน', /760\\.00 บาท \\(ค่าส่ง 400\\.00 \\+ ประกัน 360\\.00\\)/.test(det()), det());
  await pick(1);
  ok('กล่องรวม: บอกว่าเป็นกล่องรวม ไม่โชว์ขนาดรายกล่อง', /กล่องที่ 1 จาก 1 · กล่องรวม/.test(boxes()[0].textContent) && !/ขนาด \\d/.test(boxes()[0].textContent));
  ok('รอชำระ: บอกในกล่อง แต่ยังไม่ขึ้นสรุปเตือนด้านบน', !!boxes()[0].querySelector('.shp-insure') && !top());
  await pick(4); ok('รับที่ร้าน: ไม่มีส่วนแพ็กของ/ประกัน', !/แพ็กของ/.test(det()) && boxes().length === 0 && !top() && !/ประกัน/.test(det()));
  await pick(6); ok('ยกเลิกแล้ว: ไม่สั่งให้ซื้อประกัน', boxes().length === 1 && !boxes()[0].querySelector('.shp-insure') && /ออเดอร์นี้ไม่ต้องส่ง/.test(boxes()[0].textContent) && !top());
  await pick(2); ok('หมดเวลาชำระ: ไม่สั่งให้ซื้อประกัน', !boxes()[0].querySelector('.shp-insure') && /ออเดอร์นี้ไม่ต้องส่ง/.test(boxes()[0].textContent));
  await pick(8); ok('บิลถูกยกเลิกหลังส่งไปแล้ว: ไม่ขึ้นสรุปเตือนซื้อประกันซ้ำ', !!ord(8).shipped_at && !top() && boxes().length === 1);
  await pick(5); ok('ต้องตรวจ (ยังไม่ส่ง): ขึ้นสรุปเตือน', redBold(top()));
  await pick(11); ok('ล้างข้อมูลผู้ซื้อแล้ว: จังหวัดขึ้น "ลบแล้ว" โซนและกล่องยังอยู่', /ส่งจังหวัดลบแล้ว/.test(det()) && /ต่างจังหวัด/.test(det()) && boxes().length === 1, det());
  await pick(4); ok('XSS หมายเหตุประวัติเป็นตัวหนังสือ + ธง Beam จ่ายซ้ำในรายละเอียด', /<img id="xss_note"/.test(det()) && /Beam แจ้งจ่ายซ้ำ/.test(det()));
  await pick(5); ok('XSS ชื่อแอดมินในการแจ้งชำระเป็นตัวหนังสือ', /<img id="xss_admin"/.test(det()) && /ยอด\\/วิธีไม่ตรง/.test(det()));
  ok('ยอดเงินเข้าไม่ตรง = แดงตัวหนา', Array.from($('shpDet').querySelectorAll('.wk-red')).some(e => /10\\.00 บาท \\(ไม่ตรง/.test(e.textContent) && redBold(e)));

  // ยืนยันรับเงิน
  await pick(1);
  ok('ช่องยอดเงินเข้าไม่เติมยอดให้เอง (ต้องพิมพ์จากแอปธนาคาร)', $('shpAmt').value === '' && !/placeholder="[\\d,]+/.test($('shpAmt').outerHTML));
  act('pay').click(); await sleep(100);
  ok('ไม่ใส่ยอด = ไม่เปิดหน้าต่าง ไม่ยิงฟังก์ชัน', !$('confirmDialog').open && rpcs('web_order_confirm_payment').length === 0);
  type('shpAmt', '12abc'); act('pay').click(); await sleep(100);
  ok('ยอดไม่ใช่ตัวเลข = ไม่ผ่าน', !$('confirmDialog').open);
  type('shpAmt', '3,000'); act('pay').click(); await sleep(150);
  ok('ยอดไม่ตรง: หน้ายืนยันแสดงยอดออเดอร์ เทียบยอดเข้า และผลต่าง', /ยอดออเดอร์3,150\\.00/.test(dlg()) && /ยอดเงินเข้า \\(ที่พิมพ์\\)3,000\\.00/.test(dlg()) && /ผลต่าง−150\\.00/.test(dlg()) && /ยอดไม่ตรง ขาด 150\\.00/.test(dlg()), dlg());
  ok('คำเตือนในหน้าต่างเป็นแดงตัวหนา', Array.from($('confirmBody').querySelectorAll('.wk-red')).filter(redBold).length >= 3);
  await cancelDlg();
  ok('ปิดหน้าต่าง = ไม่ยิงฟังก์ชัน', rpcs('web_order_confirm_payment').length === 0);
  type('shpNote', 'โอนเช้า'); type('shpAmt', '3150.00'); act('pay').click(); await sleep(150);
  ok('ยอดตรง: บอกว่าตรงกัน ไม่มีคำเตือนยอดไม่ตรง', /ผลต่างตรงกัน/.test(dlg()) && !/ยอดไม่ตรง/.test(dlg()), dlg());
  $('confirmOkBtn').click(); $('confirmOkBtn').click(); runConfirm(); await sleep(600);
  const c1 = rpcs('web_order_confirm_payment');
  ok('กดซ้ำ = ยิงครั้งเดียว · ส่งยอดเป็นตัวเลข + หมายเหตุ', c1.length === 1 && c1[0].args.p_order === 'o1' && c1[0].args.p_amount === 3150 && c1[0].args.p_note === 'โอนเช้า', JSON.stringify(c1));
  ok('หลังยืนยัน: สถานะจ่ายแล้ว + มีปุ่มออกบิล', ord(1).status === 'paid' && /จ่ายแล้ว รอส่ง/.test(det()) && !!act('ship-open') && /บันทึกว่าจ่ายแล้ว/.test(toast()));
  await pick(2); type('shpAmt', '3150'); act('pay').click(); await sleep(150);
  ok('ออเดอร์หมดเวลา: เตือนว่าจะเป็น "ต้องตรวจ"', /หมดเวลาชำระแล้ว/.test(dlg()), dlg());
  await clickOk();
  ok('ผลเป็นต้องตรวจ ข้อความบอกตามจริง (ไม่บอกว่าจ่ายแล้ว)', ord(2).status === 'review' && /ต้องตรวจ/.test(toast()), toast());
  noFatal(); await pick(5); type('shpAmt', '10'); act('pay').click(); await sleep(150);
  ok('ต้องตรวจ + ยอดไม่ตรง: เตือนว่าฐานจะไม่รับ', /ฐานจะไม่รับ/.test(dlg()), dlg());
  await clickOk();
  ok('ฐานปฏิเสธ = แถบแดง ไม่บอกว่าสำเร็จ', /ยอดต้องเท่ายอดออเดอร์/.test(fatal()) && ord(5).status === 'review', fatal()); noFatal();
  await pick(8);
  ok('บิลถูกยกเลิก: ไม่มีช่องยืนยันเงิน · มีปุ่มลงบิลแทน + ยกเลิก', !$('shpAmt') && !!act('replace-open') && !!act('cancel') && /S000008/.test(det()));

  // ยกเลิก
  await pick(3); act('cancel').click(); await sleep(150);
  ok('ยกเลิกออเดอร์ที่จ่ายแล้ว: เตือนแดงว่าต้องคืนเงิน', /ต้องคืนเงินลูกค้า/.test(dlg()) && redBold($('confirmBody').querySelector('.wk-red')));
  await clickOk();
  ok('ไม่ใส่เหตุผล = ไม่ยิง หน้าต่างค้างพร้อมข้อความ', rpcs('web_order_cancel').length === 0 && $('confirmDialog').open && /ใส่เหตุผลก่อน/.test(dlg()));
  $('shpCancelWhy').value = 'ของมีตำหนิ'; await clickOk();
  ok('ใส่เหตุผลแล้วยกเลิกได้ · บอกว่าต้องคืนเงิน · ธงคืนเงินเพิ่มเป็น 2', rpcs('web_order_cancel').length === 1 && rpcs('web_order_cancel')[0].args.p_reason === 'ของมีตำหนิ' && /ต้องคืนเงิน/.test(toast()) && /ต้องคืนเงิน 2 ออเดอร์/.test($('shpFlags').textContent));
  await pick(6);
  ok('ออเดอร์ยกเลิกที่มีเงินแล้ว: ไม่มีปุ่มยกเลิก/ยืนยันซ้ำ', !act('cancel') && !$('shpAmt') && /ต้องคืนเงินลูกค้า/.test(det()));
  await pick(10);
  ok('ยกเลิกที่ยังไม่มีเงิน: บันทึกเงินเข้าหลังยกเลิกได้', !!$('shpAmt') && /บันทึกเงินที่เข้าหลังยกเลิก/.test(det()));
  ok('ตัวหนังสือในหน้าและแผงไม่เล็กกว่า 14px', smallText($('sec-webshop')).length === 0 && smallText($('detail')).length === 0, smallText($('sec-webshop')).concat(smallText($('detail'))).slice(0, 5).join());
  ok('ไม่มีการเขียนตารางตรง ๆ', !CALLS.some(c => c.op === 'write'));

  // ออกจากระบบ
  await pick(1); act('cancel').click(); await sleep(150);
  shpTok; await db.auth.signOut(); await sleep(500);
  const left = ['sec-webshop', 'detail', 'confirmDialog'].map(id => $(id).innerHTML).join('');
  ok('ออกจากระบบ: ไม่มีชื่อ/เบอร์/ที่อยู่ลูกค้าค้างในหน้า แผง หรือหน้าต่าง', !/ลูกค้าสมมติ|0800000|ถนนสมมติ/.test(left) && !$('confirmDialog').open && shp.orders.length === 0, (left.match(/ลูกค้าสมมติ|0800000|ถนนสมมติ/) || [''])[0]);
  await login(); await sleep(500);
  ok('เข้าสู่ระบบใหม่ขณะอยู่หมวดนี้: โหลดรายการให้เอง ไม่ค้างว่าง', current === 'webshop' && rows().length > 0, current + ' ' + rows().length);
  await db.auth.signOut(); await sleep(500);
  MODE.holdTable = 'web_orders'; let release; await login(); MODE.hold = new Promise(r => release = r); showSection('webshop'); await sleep(150);
  await db.auth.signOut(); await sleep(300); release(); MODE.hold = null; await sleep(400);
  ok('ผลโหลดที่มาหลังออกจากระบบถูกทิ้ง', shp.orders.length === 0 && !/ลูกค้าสมมติ/.test($('sec-webshop').innerHTML));
`);

// ───────── หน้า 2: เจ้าของ — ออกบิล · ซีเรียล · ลงบิลแทน · สินค้า · ตั้งค่า · ขายหน้าร้าน · สรุปรายวัน ─────────
const T_OPS = page(`
  L('=== ร้านออนไลน์: เจ้าของ — ออกบิล สินค้า ตั้งค่า ===');
  await login(); await openSec();
  await pick(3); act('ship-open').click(); await sleep(150);
  ok('ฟอร์มออกบิล: มีเลขพัสดุ + ช่องซีเรียลเฉพาะรุ่นที่แยกเครื่อง', !!$('shpTrack') && !!$('shpSerial') && /CDJ-3000 — 0\\/2/.test(det()) && !/Class A — 0\\//.test(det()), det());
  act('ship').click(); await sleep(100);
  ok('ไม่ใส่เลขพัสดุ = ไม่ออกบิล', !$('confirmDialog').open && /เลขพัสดุ/.test(toast()));
  ok('ฟอร์มออกบิลเตือนซื้อประกันก่อนส่ง', redBold($('shpActs').querySelector('.shp-insure-top')) && /กล่องที่ 1 วงเงิน/.test($('shpActs').textContent));
  type('shpTrack', 'TH123456');
  act('ship').click(); await sleep(100);
  ok('ซีเรียลไม่ครบ = ไม่ออกบิล', !$('confirmDialog').open && /ยิงซีเรียล/.test(toast()), toast());
  await scan('TESTSN0001');
  ok('เครื่องยิง: ซีเรียลเข้ารายการ · เลขพัสดุที่พิมพ์ไว้ไม่หาย', /1\\/2/.test(det()) && /TESTSN0001/.test(det()) && $('shpTrack').value === 'TH123456', det());
  $('shpTrack').focus(); clock += 5000; for (const c of codes('TESTSN0002')) { clock += 6; press(c); $('shpTrack').value += 'x'; } clock += 6; press('Enter', { key: 'Enter' }); await sleep(200);
  ok('ยิงขณะโฟกัสช่องเลขพัสดุ: ค่าช่องไม่ถูกทำให้เพี้ยน และซีเรียลเข้าครบ 2/2', $('shpTrack').value === 'TH123456' && shp.det.tracking === 'TH123456' && /ครบ 2\\/2/.test(det()), $('shpTrack').value);
  await scan('TESTSN0001'); ok('ยิงซ้ำ = ปฏิเสธ', /ยิงแล้ว/.test(toast()));
  await scan('TESTSN0003'); ok('ซีเรียลขายแล้ว = ปฏิเสธ', /ไม่พร้อมขาย/.test(toast()), toast());
  await scan('ZZZ999999'); ok('ซีเรียลไม่ใช่ของออเดอร์ = ปฏิเสธ', /ไม่ใช่เครื่อง/.test(toast()));
  $('shpDet').querySelector('[data-shp-unit="un2"]').click(); await sleep(80);
  ok('เอาซีเรียลออกได้', /1\\/2/.test(det()));
  type('shpSerial', 'testsn0002'); $('shpSerial').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); await sleep(100);
  ok('พิมพ์ซีเรียล (ตัวเล็ก) แล้ว Enter ได้', /ครบ 2\\/2/.test(det()));
  act('ship').click(); await sleep(150);
  ok('หน้ายืนยันออกบิล: รายการ ซีเรียล เลขพัสดุ ค่าส่งแยกรายรับ คำเตือนตัดสต็อกจริง', /TESTSN0001, TESTSN0002/.test(dlg()) && /TH123456/.test(dlg()) && /ค่าจัดส่ง/.test(dlg()) && /ตัดสต็อกจริง/.test(dlg()));
  ok('หน้ายืนยันออกบิลย้ำกล่องที่ต้องซื้อประกัน', /ต้องซื้อประกันกับ KEX: กล่องที่ 1 วงเงิน 89,900\\.00 บาท · กล่องที่ 2/.test(dlg()) && redBold($('confirmBody').querySelector('.shp-insure-top')), dlg());
  $('confirmOkBtn').click(); runConfirm(); await sleep(600);
  const sh = rpcs('web_order_ship');
  ok('ส่งฐานครั้งเดียว: p_tracking + p_units ตามรุ่น (ไม่มีรุ่นที่ไม่แยกเครื่อง)', sh.length === 1 && sh[0].args.p_tracking === 'TH123456' && JSON.stringify(sh[0].args.p_units) === JSON.stringify({ 'p-cdj': ['un1', 'un2'] }), JSON.stringify(sh));
  ok('หลังออกบิล: ส่งแล้ว + เลขบิล + ปุ่มปิดงาน · ยิงต่อไม่ได้แล้ว', /ส่งแล้ว/.test(det()) && /S99o3/.test(det()) && !!act('complete') && wedgeRoute() === 'wrongpage', wedgeRoute());
  act('complete').click(); await sleep(100); await clickOk();
  ok('ปิดงานได้', ord(3).status === 'completed' && rpcs('web_order_complete').length === 1);
  await pick(4); act('ship-open').click(); await sleep(100);
  ok('รับที่ร้าน: ไม่มีช่องเลขพัสดุ', !$('shpTrack') && !$('shpSerial'));
  MODE.fail.web_order_ship = 'สต็อกไม่พอ'; noFatal(); act('ship').click(); await sleep(100); await clickOk();
  ok('ฐาน raise ตอนออกบิล = แถบแดงมีข้อความฐาน สถานะไม่เปลี่ยน', /สต็อกไม่พอ/.test(fatal()) && ord(4).status === 'paid', fatal()); delete MODE.fail.web_order_ship; noFatal();
  if (!act('ship')) { act('ship-open').click(); await sleep(100); }
  act('ship').click(); await sleep(100);
  ok('รับที่ร้าน: หน้ายืนยันไม่พูดถึงประกัน', $('confirmDialog').open && !/ประกัน/.test(dlg()), dlg());
  await clickOk();
  const s4 = rpcs('web_order_ship').pop();
  ok('รับที่ร้าน/ไม่มีซีเรียล: p_tracking และ p_units เป็น null', s4.args.p_tracking === null && s4.args.p_units === null && ord(4).status === 'shipped', JSON.stringify(s4));

  // ลงบิลแทน
  FAKE.product_units[0].status = 'in_stock';
  await pick(8); act('replace-open').click(); await sleep(150);
  act('replace').click(); await sleep(100);
  ok('ลงบิลแทนต้องใส่เหตุผล', !$('confirmDialog').open && /เหตุผล/.test(toast()));
  type('shpWhy', 'แก้ชื่อในบิล'); await scan('TESTSN0001');
  act('replace').click(); await sleep(150); await clickOk();
  const rp = rpcs('create_sale_replacing_void');
  ok('เรียก create_sale_replacing_void: บิลเดิม · ส่วนลด 0 · วิธีชำระโอน · ราคา ณ ตอนสั่ง + ซีเรียล · เหตุผลมีเลขออเดอร์', rp.length === 1 && rp[0].args.p_void_sale_id === 's8' && rp[0].args.p_discount === 0 && rp[0].args.p_payment_method === 'โอน' &&
    JSON.stringify(rp[0].args.p_items) === JSON.stringify([{ product_id: 'p-cdj', qty: 1, unit_price: 89900, unit_ids: ['un1'] }]) && /W-TEST-0008 — แก้ชื่อในบิล/.test(rp[0].args.p_reason), JSON.stringify(rp));
  ok('ออเดอร์กลับเป็นส่งแล้ว', ord(8).status === 'shipped' && /ส่งแล้ว/.test(det()));

  // สินค้าบนเว็บ
  $('shpTabs').querySelector('[data-tab="items"]').click(); await sleep(400);
  const ir = id => $('shpItemRows').querySelector('tr[data-shp-item="' + id + '"]');
  ok('สินค้า: เริ่มแสดงเฉพาะรุ่นที่เปิดขาย', !!ir('p-cab') && !!ir('p-cdj') && !ir('p-flx'), $('shpItemRows').textContent);
  ok('เว็บจองนับเฉพาะออเดอร์ที่ยังกันของ (ไม่นับที่หมดเวลา)', /เว็บจอง 6\\b|เว็บจอง 6ขาย/.test(ir('p-cab').textContent), ir('p-cab').textContent);
  ok('ปุ่มบันทึกปิดจนกว่าจะแก้', ir('p-cab').querySelector('button').disabled);
  const inp = (id, k) => ir(id).querySelector('[data-k="' + k + '"]');
  const put = (id, k, v) => { const e = inp(id, k); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const save = async id => { ir(id).querySelector('button[data-shp-save]').click(); await sleep(350); };
  const nosize = id => ir(id).querySelector('.shp-nosize');
  const itemCalls = () => rpcs('web_shop_item_set');
  const lastItem = () => JSON.stringify(itemCalls().length ? itemCalls()[itemCalls().length - 1].args : null);
  ok('แต่ละรุ่นแสดงน้ำหนัก ขนาด ติ๊กใส่รวม ตามแถวจริง', inp('p-cab', 'ship_kg').value === '0.3' && inp('p-cab', 'ship_cm').value === '30' && inp('p-cab', 'combinable').checked && inp('p-cdj', 'ship_kg').value === '8' && !inp('p-cdj', 'combinable').checked && nosize('p-cab').hidden);
  ok('กติกาแดงตัวหนา: ไม่กรอกขนาด = รับที่ร้านเท่านั้น', redBold($('shpNoSizeRule')) && /รับที่ร้าน/.test($('shpNoSizeRule').textContent));
  ok('ไม่มีช่องขนาดแบบเก่า (S/M/L/XL)', !$('shpItemRows').querySelector('select') && !/parcel_size/.test($('shpPane-items').innerHTML));
  FAKE.web_shop_items[0].ship_kg = 0.5;                    // อีกคนเพิ่งแก้น้ำหนักในฐาน ขณะหน้านี้ยังโชว์ 0.3
  put('p-cab', 'keep_qty', '3'); await save('p-cab');
  ok('แก้ช่องเดียว: ช่องอื่นส่งค่าปัจจุบันของแถว (ไม่ล้าง ไม่ทับของคนอื่น)', lastItem() === JSON.stringify({ p_product: 'p-cab', p_enabled: true, p_ship_kg: 0.5, p_ship_cm: 30, p_combinable: true, p_keep_qty: 3 }), lastItem());
  ok('บันทึกแล้วแสดงค่าล่าสุด ปุ่มปิด', inp('p-cab', 'ship_kg').value === '0.5' && ir('p-cab').querySelector('button').disabled);
  type('shpItemSearch', 'flx');
  ok('ค้นรุ่นที่ยังไม่เปิดขายได้', !!ir('p-flx') && !ir('p-cab'));
  ok('รุ่นยังไม่กรอกขนาด: เตือนแดงตัวหนาในแถว', !nosize('p-flx').hidden && redBold(nosize('p-flx')));
  const n0 = itemCalls().length;
  inp('p-flx', 'enabled').click(); put('p-flx', 'keep_qty', 'abc'); await save('p-flx');
  ok('กันไว้หน้าร้านไม่ใช่ตัวเลข = ไม่ยิง', itemCalls().length === n0);
  put('p-flx', 'keep_qty', '2'); put('p-flx', 'ship_kg', '4.5'); await save('p-flx');
  ok('กรอกน้ำหนักอย่างเดียว = ไม่ยิง บอกให้กรอกทั้งคู่ · ปุ่มยังกดได้ · คำเตือนยังอยู่', itemCalls().length === n0 && /ทั้งคู่/.test(toast()) && !ir('p-flx').querySelector('button').disabled && !nosize('p-flx').hidden, toast());
  put('p-flx', 'ship_cm', '0'); await save('p-flx');
  ok('ขนาด 0 = ไม่ยิง', itemCalls().length === n0 && /ขนาดต้องเป็นตัวเลข/.test(toast()), toast());
  put('p-flx', 'ship_cm', '90.55'); await save('p-flx');
  ok('ขนาดทศนิยมเกิน = ไม่ยิง', itemCalls().length === n0);
  put('p-flx', 'ship_cm', '90.5'); put('p-flx', 'ship_kg', '4.555'); await save('p-flx');
  ok('น้ำหนักทศนิยมเกิน = ไม่ยิง', itemCalls().length === n0 && /น้ำหนักต้องเป็นตัวเลข/.test(toast()), toast());
  put('p-flx', 'ship_kg', '4.5');
  ok('กรอกครบแล้วคำเตือนในแถวหาย', nosize('p-flx').hidden);
  inp('p-flx', 'combinable').click(); noFatal(); await save('p-flx');
  ok('ใหญ่เกินกล่องรวม: ฐานปฏิเสธ บอกเพดาน แก้ต่อได้', /ไม่เกิน 3 กก\\. \\/ 60 ซม\\./.test(fatal()) && !ir('p-flx').querySelector('button').disabled && inp('p-flx', 'ship_kg').value === '4.5', fatal()); noFatal();
  inp('p-flx', 'combinable').click(); await save('p-flx');
  ok('บันทึกรุ่นใหม่ครบ 6 ค่าตาม 088', lastItem() === JSON.stringify({ p_product: 'p-flx', p_enabled: true, p_ship_kg: 4.5, p_ship_cm: 90.5, p_combinable: false, p_keep_qty: 2 }), lastItem());
  type('shpItemSearch', 'cdj'); put('p-cdj', 'ship_kg', ''); put('p-cdj', 'ship_cm', ''); await save('p-cdj');
  ok('ล้างขนาดทั้งคู่ได้ → ส่ง null และขึ้นเตือนรับที่ร้าน', lastItem() === JSON.stringify({ p_product: 'p-cdj', p_enabled: true, p_ship_kg: null, p_ship_cm: null, p_combinable: false, p_keep_qty: 0 }) && !nosize('p-cdj').hidden, lastItem());

  // ตั้งค่า
  $('shpTabs').querySelector('[data-tab="settings"]').click(); await sleep(400);
  const box = () => $('shpSetBox');
  ok('ไม่มีช่องพร้อมเพย์ · ไม่มีช่องค่าส่งแบบเก่า', !/พร้อมเพย์|promptpay/i.test(box().innerHTML) && !/ship_(mode|s|m|l|xl)/.test(box().innerHTML) && !$('shpSetBox').querySelector('#shpS_combo_max_kg'));
  ok('ป้ายใช้ "โอนเข้าบัญชีร้าน" ไม่ใช้คำว่า qr เป็นชื่อช่องจ่าย', /โอนเข้าบัญชีร้าน/.test(box().textContent) && !!$('shpS_bank_name') && !!$('shpS_bank_account_no') && !!$('shpS_bank_account_name'));
  ok('ช่องบัญชีว่าง (ไม่มีค่าฝังในโค้ด) · รูป QR ไม่ติ๊กตั้งแต่ต้น', $('shpS_bank_account_no').value === '' && $('shpS_bank_account_name').value === '' && !$('shpS_qrimg').checked);
  ok('บอกว่าค่าส่งแก้ที่แท็บค่าส่ง ไม่มีคำเตือนค่าส่งแบบเก่า', /แท็บ "ค่าส่ง"/.test(box().textContent) && !/ค่าส่งยังไม่ครบ/.test(box().textContent));
  $('shpSetSave').click(); await sleep(200);
  ok('ไม่มีอะไรเปลี่ยน = ไม่ยิง', rpcs('web_shop_settings_set').length === 0 && /ไม่มีอะไรเปลี่ยน/.test(toast()));
  type('shpS_max_pending_per_phone', '3'); type('shpS_max_qty_per_item', '100'); $('shpSetSave').click(); await sleep(150);
  ok('ค่าเกินช่วง = ปฏิเสธพร้อมข้อความแดง', /สั่งได้สูงสุด/.test($('shpSetErr').textContent) && redBold($('shpSetErr')) && rpcs('web_shop_settings_set').length === 0);
  type('shpS_max_qty_per_item', ''); $('shpSetSave').click(); await sleep(150);
  ok('ช่องลิมิตห้ามว่าง', /ห้ามว่าง/.test($('shpSetErr').textContent));
  type('shpS_max_qty_per_item', '5'); $('shpSetSave').click(); await sleep(500);
  ok('แก้ค่าธรรมดา: ส่งเฉพาะคีย์ที่เปลี่ยน ไม่ต้องยืนยัน', JSON.stringify(rpcs('web_shop_settings_set')[0].args) === JSON.stringify({ p: { max_pending_per_phone: 3 } }), JSON.stringify(rpcs('web_shop_settings_set')));
  type('shpS_beam_terms', '3,x'); $('shpSetSave').click(); await sleep(150); ok('งวดผิดรูป = ปฏิเสธ', /จำนวนงวด/.test($('shpSetErr').textContent)); type('shpS_beam_terms', '3, 6, 10');
  type('shpS_bank_account_no', '12ab'); $('shpSetSave').click(); await sleep(150); ok('เลขบัญชีผิดรูป = ปฏิเสธ', /เลขบัญชี/.test($('shpSetErr').textContent));
  type('shpS_bank_name', 'ธนาคารสมมติ'); type('shpS_bank_account_name', 'บัญชีทดสอบ <b>x</b>'); type('shpS_bank_account_no', '000-0-00000-0'); $('shpS_qr_on').click(); $('shpS_shop_open').click();
  $('shpSetSave').click(); await sleep(150);
  ok('เปิดสวิตช์/เปลี่ยนบัญชี: ยืนยันก่อน แดงตัวหนา แสดงค่าที่จะบันทึก (escape)', /กำลังจะเปิด/.test(dlg()) && /000-0-00000-0/.test(dlg()) && /<b>x<\\/b>/.test(dlg()) && redBold($('confirmBody').querySelector('.wk-red')) && rpcs('web_shop_settings_set').length === 1, dlg());
  await clickOk();
  const p2 = rpcs('web_shop_settings_set')[1].args.p;
  ok('patch ครบและไม่มี ship_mode/promptpay_id/qr_mode', p2.shop_open === true && p2.qr_on === true && p2.bank_account_no === '000-0-00000-0' && JSON.stringify(p2.beam_terms) === '[3,6,10]' && !('ship_mode' in p2) && !('promptpay_id' in p2) && !('qr_mode' in p2), JSON.stringify(p2));
  // รูป QR
  const cv = document.createElement('canvas'); cv.width = cv.height = 40; const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const setFile = () => { const dt = new DataTransfer(); dt.items.add(new File([blob], 'qr.png', { type: 'image/png' })); $('shpS_qrfile').files = dt.files; };
  $('shpS_qrimg').click(); $('shpSetSave').click(); await sleep(150);
  ok('ติ๊กรูป QR แต่ไม่เลือกไฟล์ = ปฏิเสธ', /ต้องเลือกไฟล์/.test($('shpSetErr').textContent));
  setFile(); MODE.uploadFail = true; noFatal(); $('shpSetSave').click(); await sleep(150); await clickOk(); await sleep(300);
  ok('อัปโหลดไม่ผ่าน = แถบแดง ไม่บันทึกตั้งค่า', /อัปโหลดรูป QR ไม่สำเร็จ/.test(fatal()) && rpcs('web_shop_settings_set').length === 2, fatal()); MODE.uploadFail = false; noFatal();
  setFile(); $('shpSetSave').click(); await sleep(150); await clickOk(); await sleep(500);
  const up = CALLS.filter(c => c.op === 'upload').pop(), p3 = rpcs('web_shop_settings_set').pop().args.p;
  ok('อัปโหลดเข้าถัง web-shop-qr ชื่อไฟล์ผ่านกติกาฐาน แล้วชี้ qr_mode=image', up.bucket === 'web-shop-qr' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(up.path) && p3.qr_mode === 'image' && p3.qr_image_path === up.path, JSON.stringify([up, p3]));
  ok('แสดงรูปที่ใช้อยู่ผ่านลิงก์ชั่วคราว', !!box().querySelector('img.shp-qr') && CALLS.some(c => c.op === 'signed' && c.path === up.path));
  MODE.fail.web_shop_settings_set = 'ฐานล่ม'; setFile(); noFatal(); $('shpSetSave').click(); await sleep(150); await clickOk(); await sleep(500);
  const up2 = CALLS.filter(c => c.op === 'upload').pop();
  ok('บันทึกไม่ผ่านหลังอัปโหลด: ลบไฟล์ใหม่ทิ้ง ไม่ลบของเดิม', CALLS.some(c => c.op === 'remove' && c.paths[0] === up2.path) && !!FILES[up.path] && !FILES[up2.path] && /ฐานล่ม/.test(fatal())); delete MODE.fail.web_shop_settings_set; noFatal();
  $('shpS_qrfile').value = ''; $('shpS_qrimg').click(); $('shpSetSave').click(); await sleep(500);
  const p4 = rpcs('web_shop_settings_set').pop().args.p;
  ok('เลิกใช้รูป QR: qr_mode none + ล้างพาธ + ลบไฟล์เก่า', p4.qr_mode === 'none' && p4.qr_image_path === null && !FILES[up.path], JSON.stringify(p4));
  ok('ตัวหนังสือในหน้าตั้งค่า/สินค้าไม่เล็กกว่า 14px', smallText($('sec-webshop')).length === 0, smallText($('sec-webshop')).join());

  // ค่าส่ง (088)
  $('shpTabs').querySelector('[data-tab="ship"]').click(); await sleep(400);
  const rtr = () => Array.from($('shpRateBox').querySelectorAll('tbody tr[data-i]'));
  const cell = (i, k) => rtr()[i].querySelector('[data-rate="' + k + '"]');
  const setCell = (i, k, v) => { const e = cell(i, k); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const delRow = async i => { rtr()[i].querySelector('[data-rate-del]').click(); await sleep(50); };
  const rsave = async () => { $('shpRateSave').click(); await sleep(200); };
  const rerr = () => $('shpRateErr').textContent;
  const nRate = () => rpcs('web_ship_rates_set').length;
  ok('แท็บค่าส่งเปิดอยู่ แท็บอื่นซ่อน', !$('shpPane-ship').hidden && $('shpPane-settings').hidden && $('shpPane-orders').hidden);
  ok('ตารางค่าส่ง: ครบทุกแถวเรียงตามน้ำหนัก', rtr().length === 5 && cell(0, 'max_kg').value === '1' && cell(0, 'bkk').value === '30' && cell(4, 'upc').value === '535');
  await rsave(); ok('ไม่มีอะไรเปลี่ยน = ไม่ยิง', nRate() === 0 && !$('confirmDialog').open && /ไม่มีอะไรเปลี่ยน/.test(toast()));
  setCell(0, 'bkk', ''); await rsave(); ok('ช่องว่าง = ปฏิเสธ บอกแถว แดงตัวหนา', /แถว 1/.test(rerr()) && redBold($('shpRateErr')) && !$('confirmDialog').open);
  setCell(0, 'bkk', '0'); await rsave(); ok('ราคา 0 = ปฏิเสธ', /แถว 1/.test(rerr()) && !$('confirmDialog').open);
  setCell(0, 'bkk', '35'); setCell(1, 'max_cm', '40'); await rsave(); ok('ขนาดไม่เพิ่มขึ้น = ปฏิเสธ', /ต้องเพิ่มขึ้นทุกแถว/.test(rerr()) && !$('confirmDialog').open, rerr());
  setCell(1, 'max_cm', '50'); setCell(1, 'max_kg', '1'); await rsave(); ok('น้ำหนักซ้ำ = ปฏิเสธ', /ต้องเพิ่มขึ้นทุกแถว/.test(rerr()) && !$('confirmDialog').open, rerr());
  setCell(1, 'max_kg', '2');
  $('shpRateAdd').click(); await sleep(50); ok('เพิ่มแถวได้ ค่าที่พิมพ์ไว้ไม่หาย', rtr().length === 6 && cell(0, 'bkk').value === '35');
  setCell(5, 'max_kg', '20'); setCell(5, 'max_cm', '155'); setCell(5, 'bkk', '225'); setCell(5, 'upc', '285');
  await delRow(1); ok('ลบแถวได้', rtr().length === 5 && !rtr().some((r, i) => cell(i, 'max_kg').value === '2'));
  await rsave();
  ok('หน้ายืนยัน: แดงตัวหนา บอกแถวที่แก้/เพิ่ม/ลบ ราคาเก่า→ใหม่', /แก้ ไม่เกิน 1 กก\\. \\/ 40 ซม\\.: กทม\\. 30\\.00 · ตจว\\. 40\\.00 → กทม\\. 35\\.00 · ตจว\\. 40\\.00/.test(dlg()) && /เพิ่ม ไม่เกิน 20 กก\\./.test(dlg()) && /ลบ ไม่เกิน 2 กก\\./.test(dlg()) && redBold($('confirmBody').querySelector('.wk-red')) && nRate() === 0, dlg());
  await cancelDlg(); ok('ปิดหน้าต่าง = ไม่ยิง', nRate() === 0);
  await rsave(); $('confirmOkBtn').click(); $('confirmOkBtn').click(); runConfirm(); await sleep(600);
  const want = [[1, 40, 35, 40], [3, 60, 40, 50], [13, 120, 155, 180], [20, 155, 225, 285], [30, 205, 475, 535]].map(([max_kg, max_cm, bkk, upc]) => ({ max_kg, max_cm, bkk, upc }));
  ok('ส่งทั้งชุดครั้งเดียว เรียงตามน้ำหนัก เป็นตัวเลข', nRate() === 1 && JSON.stringify(rpcs('web_ship_rates_set')[0].args.p_rates) === JSON.stringify(want), JSON.stringify(rpcs('web_ship_rates_set')));
  ok('หลังบันทึก: ตารางเรียงใหม่ หน้าต่างปิด บอกสำเร็จ', cell(3, 'max_kg').value === '20' && !$('confirmDialog').open && /บันทึกแล้ว/.test(toast()));
  FAKE.web_ship_rates[0].upc = 41; setCell(0, 'upc', '45'); noFatal(); await rsave(); await clickOk();
  ok('ตารางในฐานถูกแก้จากที่อื่น = ไม่เขียนทับ', nRate() === 1 && /ถูกแก้จากที่อื่น/.test(rerr()) && /ถูกแก้จากที่อื่น/.test(fatal()) && FAKE.web_ship_rates[0].upc === 41, rerr()); noFatal();
  $('shpRefresh').click(); await sleep(500); ok('รีเฟรชโหลดตารางล่าสุด', cell(0, 'upc').value === '41');
  while (rtr().length > 1) await delRow(rtr().length - 1);
  await rsave(); await clickOk();
  ok('ฐานตอบ combo_not_covered: บอกเป็นภาษาคน ตารางในฐานไม่เปลี่ยน', /ไม่มีแถวที่รับกล่องรวม/.test(rerr()) && FAKE.web_ship_rates.length === 5, rerr()); noFatal();
  await delRow(0); await rsave(); ok('ลบหมดทุกแถว = ปฏิเสธ', /1–60 แถว/.test(rerr()) && !$('confirmDialog').open);
  $('shpRefresh').click(); await sleep(500);

  // กล่องรวม + ประกัน
  const bsave = async () => { $('shpBoxSave').click(); await sleep(200); };
  const berr = () => $('shpBoxErr').textContent;
  const nSet = () => rpcs('web_shop_settings_set').length;
  const n1 = nSet();
  ok('กล่องรวม/ประกัน: ค่าตามฐาน คำอธิบายภาษาคน', $('shpS_combo_max_items').value === '5' && $('shpS_combo_max_cm').value === '60' && $('shpS_ins_t1_fee').value === '10' && $('shpS_ins_t2_upto').value === '100000' && /ร้านต้องซื้อกับ KEX/.test($('shpBoxRules').textContent) && !/combo_|ins_t/.test($('shpBoxRules').textContent));
  await bsave(); ok('ไม่มีอะไรเปลี่ยน = ไม่ยิง', nSet() === n1 && !$('confirmDialog').open);
  type('shpS_ins_t1_upto', '1000'); await bsave(); ok('ช่วงประกันไม่เรียง = ปฏิเสธ', /ต้องเรียงจากน้อยไปมาก/.test(berr()) && redBold($('shpBoxErr')) && !$('confirmDialog').open, berr());
  type('shpS_ins_t1_upto', '50000'); type('shpS_combo_max_cm', '60.55'); await bsave(); ok('ขนาดกล่องรวมทศนิยมเกิน = ปฏิเสธ', /ขนาดกล่องรวม/.test(berr()) && !$('confirmDialog').open, berr());
  type('shpS_combo_max_cm', '60'); type('shpS_ins_t1_per', ''); await bsave(); ok('ช่องว่าง = ปฏิเสธ', /ห้ามว่าง/.test(berr()));
  type('shpS_ins_t1_per', '0'); await bsave(); ok('คิดทุกๆ 0 บาท = ปฏิเสธ', /ค่าไม่ถูกต้อง/.test(berr()) && !$('confirmDialog').open);
  type('shpS_ins_t1_per', '5000'); type('shpS_combo_max_items', '4'); type('shpS_ins_t1_fee', '15'); setCell(0, 'bkk', '99'); await bsave();
  ok('ยืนยันก่อน แดงตัวหนา แสดงค่าเก่า → ใหม่', /กล่องรวมใส่ได้สูงสุดกี่ชิ้น \\(1–20\\): 5 → 4/.test(dlg()) && /: 10 → 15/.test(dlg()) && redBold($('confirmBody').querySelector('.wk-red')) && nSet() === n1, dlg());
  await clickOk();
  ok('ส่งเฉพาะคีย์ที่เปลี่ยน · ตารางที่พิมพ์ค้างไว้ไม่หาย', nSet() === n1 + 1 && JSON.stringify(rpcs('web_shop_settings_set').pop().args) === JSON.stringify({ p: { combo_max_items: 4, ins_t1_fee: 15 } }) && cell(0, 'bkk').value === '99' && $('shpS_combo_max_items').value === '4', JSON.stringify(rpcs('web_shop_settings_set').pop()));
  await bsave(); ok('บันทึกแล้วกดซ้ำ = ไม่มีอะไรเปลี่ยน', !$('confirmDialog').open && nSet() === n1 + 1);
  type('shpS_combo_max_kg', '100'); noFatal(); await bsave(); await clickOk();
  ok('กล่องรวมใหญ่เกินตาราง: บอกเป็นภาษาคน ฐานไม่เปลี่ยน', /ไม่มีแถวที่รับกล่องรวม/.test(berr()) && FAKE.web_shop_settings[0].combo_max_kg === 3, berr()); noFatal();
  ok('ตัวหนังสือในแท็บค่าส่งไม่เล็กกว่า 14px', smallText($('sec-webshop')).length === 0, smallText($('sec-webshop')).join());

  // ขายหน้าร้าน: ชนของที่เว็บจอง
  FAKE.web_orders.push(order(20, 'pending', { web_order_items: [line('p-flx', 2, 11900)] }));
  showSection('pos'); await sleep(450); cart = []; addToCart('p-flx'); await sleep(100);
  const warn = () => $('cartList').querySelector('.web-resv');
  ok('ซื้อ 1 จากสต็อก 3 ที่เว็บจอง 2: ยังไม่เตือน', !warn() && webResv['p-flx'] === 2, JSON.stringify(webResv));
  changeQty(0, 1);
  ok('ซื้อ 2: เตือนแดงตัวหนาว่าชนออเดอร์เว็บ', !!warn() && redBold(warn()) && /ขายหน้าร้านได้ 1/.test(warn().textContent));
  await submitSale(); await sleep(150);
  ok('กดบันทึกการขาย: ถามก่อน ยังไม่ออกบิล', /ชนกับออเดอร์เว็บ|ถูกออเดอร์เว็บจอง/.test(dlg()) && rpcs('create_sale').length === 0, dlg());
  await cancelDlg(); await submitSale(); await sleep(150);
  ok('ยกเลิกแล้วกดใหม่ = ถามอีก', $('confirmDialog').open && rpcs('create_sale').length === 0);
  await clickOk();
  ok('ยืนยันขายต่อ = ออกบิลครั้งเดียว', rpcs('create_sale').length === 1 && !$('confirmDialog').open, rpcs('create_sale').length);
  MODE.fail.web_orders = 'เน็ตล่ม'; cart = []; addToCart('p-flx'); setQty(0, 3); noFatal(); await submitSale(); await sleep(400);
  ok('อ่านยอดจองไม่ได้ = ขายต่อได้ตามปกติ ไม่ขวาง', rpcs('create_sale').length === 2 && !fatal(), fatal()); delete MODE.fail.web_orders;

  // ระหว่างรออ่านยอดจอง / รอออกบิล: ตะกร้าแก้ไม่ได้ บิลตรงกับตะกร้าบนจอ ไม่มีชิ้นไหนหายเงียบ
  FAKE.web_orders = FAKE.web_orders.filter(o => o.id !== 'o20');
  const cdj = () => products.find(x => x.id === 'p-cdj');
  const unit = n => ({ id: 'busy' + n, serial_no: 'BUSYSN000' + n, status: 'in_stock' });
  const snap = () => JSON.stringify(cart.map(c => [c.product_id, c.qty, c.unit_price, c.serials || null]));
  const sales = () => rpcs('create_sale');
  const sb = () => $('saveSaleBtn');
  const idle = () => !sb().disabled && /บันทึกการขาย/.test(sb().textContent) && !!sb().querySelector('kbd');
  let msg = '';
  const pokes = [['เพิ่มรุ่นใหม่', () => addToCart('p-cab')], ['เพิ่มรุ่นเดิม', () => addToCart('p-flx')], ['กด +', () => changeQty(0, 1)], ['พิมพ์จำนวน', () => setQty(0, 7)], ['แก้ราคา', () => setPrice(0, 1)],
    ['ลบแถว', () => removeFromCart(0)], ['เอาซีเรียลออก', () => removeUnitFromCart(1, 'busy1')], ['ยิงซีเรียลเพิ่ม', () => { msg = addUnitToCart(cdj(), unit(2)); }]];
  // → ชื่อการกระทำที่เปลี่ยนตะกร้าได้ (ต้องว่าง) · คืนตะกร้าเดิมหลังลองแต่ละอย่าง
  const poke = () => pokes.filter(([, f]) => { const keep = JSON.stringify(cart); $('toast').textContent = ''; f(); const changed = JSON.stringify(cart) !== keep; cart = JSON.parse(keep); return changed; }).map(x => x[0]).join(', ');
  async function newCart() { closeConfirm(); showSection('pos'); await sleep(300); cart = []; $('discountInput').value = ''; addToCart('p-flx'); addUnitToCart(cdj(), unit(1)); await sleep(100); }
  let release2;
  const holdOn = t => { MODE.holdTable = t; MODE.hold = new Promise(r => release2 = r); };
  const letGo = async () => { release2(); MODE.hold = null; await sleep(500); };

  await newCart(); let n = sales().length;
  holdOn('web_orders'); submitSale(); await sleep(100);
  ok('ระหว่างตรวจยอดจอง: ปุ่มล็อกและบอกว่ากำลังตรวจ', sb().disabled && /กำลังตรวจยอดจอง/.test(sb().textContent) && sales().length === n, sb().textContent);
  let bad = poke();
  ok('ระหว่างตรวจยอดจอง: ตะกร้าแก้ไม่ได้สักทาง', bad === '', bad);
  addToCart('p-cab');
  ok('บอกผู้ใช้ว่าทำไมแก้ไม่ได้ (รวมทางยิงซีเรียล)', /กำลังบันทึกการขาย/.test(toast()) && /กำลังบันทึกการขาย/.test(msg), toast() + ' | ' + msg);
  submitSale(); await sleep(100); ok('กดบันทึกซ้ำระหว่างรอ = ไม่ออกบิล', sales().length === n);
  $('discountInput').value = '100';
  await letGo();
  const a = sales()[sales().length - 1].args;
  ok('บิลตรงกับตะกร้าบนจอครบทุกชิ้น และใช้ส่วนลดที่เห็นหลังรอ', sales().length === n + 1 && JSON.stringify(a.p_items) === JSON.stringify([{ product_id: 'p-flx', qty: 1, unit_price: 11900 }, { product_id: 'p-cdj', qty: 1, unit_price: 89900, unit_ids: ['busy1'] }]) && a.p_discount === 100, JSON.stringify(a));
  ok('เสร็จแล้ว: ปุ่มกลับมาเหมือนเดิม ตะกร้าว่าง', idle() && cart.length === 0, sb().textContent);
  addToCart('p-flx'); ok('บิลถัดไปแก้ตะกร้าได้ตามปกติ', cart.length === 1);

  await newCart(); n = sales().length;
  holdOn('create_sale'); submitSale(); await sleep(400);
  bad = poke();
  ok('ระหว่างออกบิล: ตะกร้าแก้ไม่ได้สักทาง', sales().length === n + 1 && sb().disabled && bad === '', bad);
  await letGo(); ok('ออกบิลเสร็จ: ล้างตะกร้า ปุ่มใช้ได้', cart.length === 0 && idle());

  await newCart(); MODE.fail.create_sale = 'สต็อกไม่พอ'; noFatal(); await submitSale(); await sleep(400); addToCart('p-flx');
  ok('ออกบิลไม่ผ่าน: ของอยู่ครบ แก้ต่อได้', cart.length === 2 && cart[0].qty === 2 && idle(), snap()); delete MODE.fail.create_sale; noFatal();

  await newCart(); n = sales().length; $('discountInput').value = '999999'; await submitSale(); await sleep(300);
  const t1 = toast(); addToCart('p-flx');
  ok('ตรวจไม่ผ่านหลังรอ (ส่วนลดเกิน): ไม่ออกบิล ปลดล็อก', sales().length === n && /ส่วนลด/.test(t1) && cart[0].qty === 2 && idle(), t1);

  await newCart(); n = sales().length; MODE.holdTable = 'web_orders'; MODE.hold = new Promise(() => {}); submitSale(); await sleep(4600); MODE.hold = null;
  ok('อ่านยอดจองค้างเกิน 4 วินาที = ขายต่อได้', sales().length === n + 1 && idle(), sales().length - n);

  await newCart(); n = sales().length; holdOn('web_orders'); submitSale(); await sleep(100);
  await db.auth.signOut(); await sleep(400); await letGo();
  ok('ออกจากระบบระหว่างรอ = ไม่ออกบิล ปลดล็อก', sales().length === n && !submittingSale && idle(), sales().length - n);
  await login(); await sleep(400);

  // สรุปรายวัน
  showSection('daily'); await sleep(450);
  const inc = Array.from($('incomeTableBody').querySelectorAll('tr'));
  const sr = inc.find(r => /ค่าจัดส่ง ออเดอร์เว็บ/.test(r.textContent)), mr = inc.find(r => /รายรับกรอกมือ/.test(r.textContent));
  ok('ค่าส่งของออเดอร์เว็บ: ป้าย "ออเดอร์เว็บ" ไม่มีปุ่มแก้/ลบ · รายรับกรอกมืออื่นยังแก้/ลบได้', /ออเดอร์เว็บ\\)/.test(sr.textContent) && sr.querySelectorAll('button').length === 0 && mr.querySelectorAll('button').length === 2);
  openIncomeModal('i1'); await sleep(80);
  ok('เปิดฟอร์มแก้แถวค่าส่งตรง ๆ ก็ไม่ได้', !document.querySelector('dialog[open]'));
  const pb = Array.from($('paymentBreakdown').querySelectorAll('.sum-row')).map(r => r.textContent);
  ok('แยกวิธีชำระ: ผ่อน Beam มีแถวของตัวเอง 3,150 · อื่นๆ = 0', pb.some(t => /^ผ่อน Beam3,150\\.00/.test(t)) && pb.some(t => /^อื่นๆ0\\.00/.test(t)), pb.join('|'));

  // ออกจากระบบระหว่างบันทึกตารางค่าส่ง
  showSection('webshop'); await sleep(450); shpTab('ship'); await sleep(450);
  setCell(0, 'bkk', '31'); await rsave(); const before = nRate();
  MODE.holdTable = 'web_ship_rates'; let rel; MODE.hold = new Promise(r => rel = r); $('confirmOkBtn').click(); await sleep(100);
  await db.auth.signOut(); await sleep(300); rel(); MODE.hold = null; await sleep(400);
  ok('ออกจากระบบระหว่างบันทึก: ไม่เขียนตาราง หน้าค่าส่งและหน้าต่างถูกล้าง', nRate() === before && !$('shpShipBox').innerHTML && !$('confirmDialog').open && shp.ship === null, nRate() + ' ' + before);
`);

// ───────── หน้า 3: ผู้ดูแล ─────────
const T_ADMIN = page(`
  L('=== ร้านออนไลน์: ผู้ดูแล ===');
  await login(); await openSec();
  ok('ผู้ดูแลเห็นแท็บสินค้า/ค่าส่ง/ตั้งค่า', !$('shpTabs').hidden && Array.from($('shpTabs').querySelectorAll('button')).map(b => b.dataset.tab).join() === 'orders,items,ship,settings');
  const nq = () => CALLS.filter(c => c.table === 'web_orders' && /buyer_name/.test(c.cols)).length;
  let q0 = nq(); await sleep(61000); ok('แท็บออเดอร์: โหลดใหม่เองทุก 1 นาที', nq() > q0, q0 + ' ' + nq());
  shpTab('ship'); await sleep(450); q0 = nq(); await sleep(61000); ok('แท็บอื่น: ไม่โหลดออเดอร์เองระหว่างกรอก', nq() === q0, q0 + ' ' + nq());
  const c0 = $('shpRateBox').querySelector('[data-rate="upc"]'); c0.value = '42'; c0.dispatchEvent(new Event('input', { bubbles: true })); $('shpRateSave').click(); await sleep(200); await clickOk();
  ok('ผู้ดูแลแก้ตารางค่าส่งได้', rpcs('web_ship_rates_set').length === 1 && FAKE.web_ship_rates[0].upc === 42);
  shpTab('orders'); await sleep(300);
  await pick(9);
  ok('ออเดอร์ทดสอบ: ผู้ดูแลออกบิลไม่ได้ (บอกว่าเจ้าของเท่านั้น)', !act('ship-open') && /เฉพาะเจ้าของร้าน/.test(det()));
  await pick(1); ok('ผู้ดูแลยืนยันเงิน/ยกเลิกได้', !!$('shpAmt') && !!act('cancel'));
  FAKE.web_shop_settings[0].beam_on = true;
  $('shpTabs').querySelector('[data-tab="settings"]').click(); await sleep(400);
  ok('บัญชีรับเงินและรูป QR ล็อก (เจ้าของเท่านั้น)', $('shpS_bank_name').disabled && $('shpS_bank_account_no').disabled && $('shpS_bank_account_name').disabled && $('shpS_qrimg').disabled && !$('shpS_qrfile'));
  const sw = () => ['shop_open', 'qr_on', 'beam_on'].map(k => $('shpS_' + k));
  ok('ผู้ดูแลเปิดและปิดสวิตช์ได้ทุกตัว (089) · ข้อความบอกสิทธิ์ตรง', sw().every(e => !e.disabled) && /ผู้ดูแลเปิดและปิดสวิตช์ได้/.test($('shpSetBox').textContent) && !/การเปิดเป็นสิทธิ์เจ้าของ/.test($('shpSetBox').textContent));
  $('shpS_beam_on').click(); type('shpS_pii_days', '60'); $('shpSetSave').click(); await sleep(500);
  const p = rpcs('web_shop_settings_set')[0].args.p;
  ok('patch ของผู้ดูแลไม่มีคีย์บัญชีเลย · ปิดสวิตช์ไม่ต้องยืนยัน', JSON.stringify(Object.keys(p).sort()) === '["beam_on","pii_days"]' && FAKE.web_shop_settings[0].beam_on === false, JSON.stringify(p));
  $('shpS_beam_on').click(); $('shpS_shop_open').click(); $('shpSetSave').click(); await sleep(200);
  ok('ผู้ดูแลกำลังจะเปิด: ยังต้องยืนยันก่อน แดงตัวหนา', /กำลังจะเปิด: เปิดร้านออนไลน์.*รับผ่อนผ่าน Beam/.test(dlg()) && redBold($('confirmBody').querySelector('.wk-red')) && rpcs('web_shop_settings_set').length === 1, dlg());
  await clickOk();
  ok('ยืนยันแล้วเปิดได้จริง', FAKE.web_shop_settings[0].shop_open === true && FAKE.web_shop_settings[0].beam_on === true && sw()[0].checked && !fatal(), fatal());

  shpTab('orders'); await sleep(300); await pick(6);
  act('refund-open').click(); await sleep(100); await tryRefund('3150', 'อ้างอิง ADMIN-1'); await clickOk();
  ok('ผู้ดูแลบันทึกคืนเงินได้', rpcs('web_order_refund').length === 1 && FAKE.web_order_refunds.length === 1 && /คืนเงินแล้ว/.test(det()), fatal());
`);

// ───────── หน้า 4: พนักงาน ─────────
const T_STAFF = page(`
  L('=== ร้านออนไลน์: พนักงาน ===');
  await login(); await openSec();
  ok('พนักงานเปิดหมวดได้ ไม่มีแท็บสินค้า/ตั้งค่า', !$('sec-webshop').hidden && $('shpTabs').hidden);
  shpTab('settings'); shpTab('items'); shpTab('ship'); await sleep(200);
  await shpLoadShip(); await shpLoadSettings(); await shpLoadItems();          // เรียกตัวโหลดตรง ๆ ก็ต้องไม่ดึง
  ok('บังคับเปิดแท็บผ่านโค้ดก็ไม่ได้ และไม่โหลดตั้งค่า/ค่าส่ง', shp.tab === 'orders' && $('shpPane-ship').hidden && !CALLS.some(c => /^web_(shop_settings|shop_items|ship_rates)$/.test(c.table)));
  await pick(3);
  ok('พนักงานเห็นกล่องพัสดุและกล่องที่ต้องซื้อประกัน (คนแพ็กของ)', $('shpDet').querySelectorAll('.shp-box').length === 3 && $('shpDet').querySelectorAll('.shp-insure').length === 2);
  for (const n of [1, 5, 8]) { await pick(n); ok('ออเดอร์ ' + n + ': ไม่มีปุ่มยืนยันเงิน/ยกเลิก/ลงบิลแทน + บอกว่าใครทำได้', !$('shpAmt') && !act('cancel') && !act('replace-open') && /เจ้าของร้าน/.test(det())); }
  await pick(1); shpAct('pay'); shpAct('cancel'); shpAct('replace-open'); await sleep(100);
  ok('เรียกฟังก์ชันของหน้าตรง ๆ ก็ไม่เปิดหน้าต่าง', !$('confirmDialog').open && shp.det.mode === null);
  const r = await db.rpc('web_order_cancel', { p_order: 'o1', p_reason: 'x' });
  ok('ฐานปฏิเสธพนักงานที่เรียกตรง', r.data.reason === 'forbidden');
  await pick(4); act('ship-open').click(); await sleep(100); act('ship').click(); await sleep(100); await clickOk();
  ok('พนักงานออกบิล/ส่งได้', ord(4).status === 'shipped');
  await pick(7); act('complete').click(); await sleep(100); await clickOk();
  ok('พนักงานปิดงานได้', ord(7).status === 'completed');
  // คืนเงิน: เห็นว่าต้องคืนและประวัติ แต่ไม่มีปุ่ม
  addRefund(6, 100, 'ประวัติเก่า', 0); await reload(); await pick(6);
  ok('พนักงานเห็นว่าต้องคืนเงิน + ประวัติคืน แต่ไม่มีปุ่ม', /ต้องคืนเงิน 1 ออเดอร์/.test($('shpFlags').textContent) && /ต้องคืนเงินลูกค้า 3,150\\.00/.test(det()) && /ประวัติคืนเงิน.*ประวัติเก่า/.test(det()) && /บันทึกคืนเงินทำได้เฉพาะ/.test(det()) && !act('refund-open') && !$('shpRefAmt'), det());
  shpAct('refund-open'); shp.det.mode = 'refund'; shp.det.ramount = '1'; shp.det.rnote = 'x'; shpAct('refund'); shpDetRender(); await sleep(100);
  ok('บังคับผ่านโค้ดก็ไม่มีฟอร์ม/หน้าต่าง', !$('confirmDialog').open && !$('shpRefAmt') && rpcs('web_order_refund').length === 0);
  const rr = await db.rpc('web_order_refund', { p_order: 'o6', p_amount: 1, p_note: 'x' });
  ok('ฐานปฏิเสธพนักงานบันทึกคืนเงิน', rr.data.reason === 'forbidden');
  ok('พนักงานไม่เห็นคำบอกเรื่องบันทึกคืนก้อนนี้ก่อน (ทำเองไม่ได้)', !$('shpDet').querySelector('.shp-extra-hint'));
  dueOrder(30); addRefund(30, 3150, 'คืนแล้ว'); await reload(); await pick(30);
  const n0 = rpcs('web_order_confirm_payment').length;
  shp.det.amount = '100'; shpAct('pay'); await sleep(100);
  ok('ใบคืนแล้ว: พนักงานไม่มีฟอร์มบันทึกเงินเข้า บังคับผ่านโค้ดก็ไม่ได้ · บอกว่าใครทำได้', /ประวัติคืนเงิน/.test(det()) && !$('shpAmt') && !act('pay') && !$('confirmDialog').open && rpcs('web_order_confirm_payment').length === n0 && /ทำได้เฉพาะเจ้าของร้านหรือผู้ดูแล/.test(det()), det());
`);

// ───────── หน้า 8: เงินเข้าหลังบันทึกคืนแล้ว ─────────
const T_AFTER = page(`
  L('=== ร้านออนไลน์: เงินเข้าหลังบันทึกคืน ===');
  await login(); await openSec();
  const nPay = () => rpcs('web_order_confirm_payment').length;
  const form = () => !!$('shpAmt') && !!act('pay');
  const flags = () => $('shpFlags').textContent;
  const payAsk = async v => { type('shpAmt', v); $('toast').textContent = ''; act('pay').click(); await sleep(150); return $('confirmDialog').open; };

  // ยังต้องคืน = ไม่มีฟอร์ม
  await pick(6);
  const hint = () => $('shpDet').querySelector('.shp-extra-hint');
  ok('ใบยังต้องคืน: ไม่มีฟอร์มบันทึกเงินเข้า · มีคำบอกแดงตัวหนาให้บันทึกคืนก่อน', !form() && redBold(hint()) && /ถ้ามีเงินเข้าเพิ่ม ให้บันทึกคืนก้อนนี้ก่อน หรือเขียนยอดรวมจริงในหมายเหตุ/.test(hint().textContent), det());
  shp.det.amount = '100'; shpAct('pay'); await sleep(100);
  ok('บังคับผ่านโค้ดบนใบยังต้องคืน = ไม่เปิดหน้าต่าง', !$('confirmDialog').open && nPay() === 0);
  act('refund-open').click(); await sleep(100); ok('คำบอกยังอยู่ตอนเปิดฟอร์มคืน', !!hint());
  await pick(10);
  ok('ยกเลิกที่ไม่เคยมีเงิน: ฟอร์มเดิม ไม่มีคำเตือนของเงินก้อนใหม่', form() && !$('shpDet').querySelector('.shp-after-hint'));
  await payAsk('0'); ok('ฟอร์มเดิม: หน้ายืนยันไม่มีข้อความของกรณีคืนแล้ว', $('confirmDialog').open && !$('confirmBody').querySelector('.shp-after-warn') && /บันทึกแล้วจะเป็น "ต้องตรวจ"/.test(dlg()), dlg()); await cancelDlg();
  FAKE.web_orders.push(order(31, 'cancelled', { cancelled_at: iso(-3), paid_at: iso(-4) })); await reload(); await pick(31);
  ok('เคยมีเงิน ฐานไม่นับว่าต้องคืน แต่ไม่มีประวัติคืน = ไม่มีฟอร์ม', !form() && !/ต้องคืนเงินลูกค้า/.test(det()), det());

  // บันทึกคืน → ฟอร์มโผล่
  await pick(6); act('refund-open').click(); await sleep(100); await tryRefund('3150', 'คืนรอบแรก'); await clickOk();
  const ah = () => $('shpDet').querySelector('.shp-after-hint');
  ok('คืนแล้ว: มีฟอร์ม "บันทึกเงินที่เข้าหลังยกเลิก" + เตือนแดงว่าเฉพาะเงินก้อนใหม่', form() && $('shpAmt').value === '' && /บันทึกเงินที่เข้าหลังยกเลิก/.test(det()) && redBold(ah()) && /ห้ามพิมพ์ยอดก้อนที่คืนไปแล้ว/.test(ah().textContent), det());

  // โหลดรายการต้องคืน / ประวัติไม่ได้ = ไม่มีฟอร์ม
  MODE.fail.web_order_refund_due = 'x'; await reload(); await pick(6); ok('โหลดรายการต้องคืนไม่ได้ = ไม่มีฟอร์ม', !form());
  delete MODE.fail.web_order_refund_due; MODE.fail.web_order_refunds = 'x'; await reload(); await pick(6); ok('โหลดประวัติคืนไม่ได้ = ไม่มีฟอร์ม', !form());
  delete MODE.fail.web_order_refunds; noFatal(); await reload(); await pick(6); ok('โหลดได้อีกครั้ง = ฟอร์มกลับมา', form());

  ok('ยอด 0 = ไม่เปิดหน้าต่าง', !(await payAsk('0')) && /มากกว่า 0/.test(toast()), toast());
  await payAsk('500');
  const aw = () => $('confirmBody').querySelector('.shp-after-warn');
  ok('หน้ายืนยัน: จะเป็น "ต้องตรวจ" + จะคืนก้อนใหม่ให้ยกเลิกอีกครั้งแล้วบันทึกคืน (แดงตัวหนา)', redBold(aw()) && /จะเป็น "ต้องตรวจ"/.test(aw().textContent) && /ยกเลิกออเดอร์อีกครั้ง แล้วบันทึกคืน/.test(aw().textContent), dlg());
  ok('หน้ายืนยัน: ให้เทียบกับรายการที่คืนแล้ว', /ตรวจว่าเป็นเงินก้อนใหม่/.test(dlg()) && /บันทึกคืนไปแล้ว 1 รายการ.*คืนรอบแรก/.test(dlg()), dlg());
  await cancelDlg(); ok('ปิดหน้าต่าง = ไม่ยิง', nPay() === 0);
  await payAsk('500'); $('confirmOkBtn').click(); $('confirmOkBtn').click(); runConfirm(); await sleep(700);
  const c = rpcs('web_order_confirm_payment');
  ok('กดซ้ำ = ยิงครั้งเดียว', c.length === 1 && c[0].args.p_order === 'o6' && c[0].args.p_amount === 500, JSON.stringify(c));
  ok('ออเดอร์เป็น "ต้องตรวจ" · ประวัติคืนยังอยู่ · ไม่ติดป้ายคืนแล้ว · มีปุ่มยกเลิก', ord(6).status === 'review' && /ต้องตรวจ/.test(toast()) && /ประวัติคืนเงิน.*คืนรอบแรก/.test(det()) && !$('shpDet').firstElementChild.textContent.includes('คืนเงินแล้ว') && !!act('cancel') && !/ต้องคืนเงิน \\d+ ออเดอร์/.test(flags()), toast() + ' ' + det());
  act('cancel').click(); await sleep(150); $('shpCancelWhy').value = 'จะคืนเงินก้อนใหม่'; await clickOk();
  ok('ยกเลิกอีกครั้ง → กลับมาต้องคืน ด้วยยอดก้อนใหม่', ord(6).status === 'cancelled' && /ต้องคืนเงิน 1 ออเดอร์/.test(flags()) && /ต้องคืนเงินลูกค้า 500\\.00/.test(det()) && !!act('refund-open'), flags() + ' ' + det());
  ok('ยังต้องคืนและเคยคืนมาแล้ว: ไม่มีฟอร์มบันทึกเงินเข้า', !form() && !!hint() && /ประวัติคืนเงิน/.test(det()));
  act('refund-open').click(); await sleep(100); await tryRefund('500', 'คืนรอบสอง'); await clickOk();
  ok('บันทึกคืนรอบสองได้ ประวัติสองรายการ ฟอร์มกลับมา', FAKE.web_order_refunds.filter(r => r.order_id === 'o6').length === 2 && /คืนรอบสอง/.test(det()) && form() && !/ต้องคืนเงิน \\d+ ออเดอร์/.test(flags()), det());

  // แผงเปิดค้างแล้วสถานะเปลี่ยน: ตรวจอีกครั้งก่อนเขียน
  dueOrder(32); addRefund(32, 3150, 'r32'); await reload(); await pick(32); await payAsk('700');
  addPay(32, 900); ord(32).paid_amount = 900; noFatal(); let n = nPay(); await clickOk();
  ok('ระหว่างนั้นกลับมาค้างคืน = ไม่เขียนทับยอด', nPay() === n && ord(32).paid_amount === 900 && /สถานะออเดอร์เปลี่ยนไปแล้ว ยังไม่ได้บันทึก/.test(fatal()) && !form() && /ต้องคืนเงินลูกค้า 900\\.00/.test(det()), fatal() + ' ' + det()); noFatal();
  dueOrder(33); addRefund(33, 3150, 'r33'); await reload(); await pick(33); await payAsk('3150');
  ord(33).status = 'review'; n = nPay(); await clickOk();
  ok('ระหว่างนั้นสถานะเป็นอย่างอื่น = ไม่ยิง (กันกลายเป็น "จ่ายแล้ว")', nPay() === n && ord(33).status === 'review' && /สถานะออเดอร์เปลี่ยนไปแล้ว/.test(fatal()), fatal()); noFatal();
  dueOrder(34); addRefund(34, 3150, 'r34'); await reload(); await pick(34); await payAsk('700');
  MODE.fail.web_order_refund_due = 'x'; n = nPay(); await clickOk();
  ok('ตรวจรายการต้องคืนไม่ได้ = ไม่ยิง บอกตามจริง', nPay() === n && /ตรวจสถานะล่าสุดไม่ได้ ยังไม่ได้บันทึก/.test(fatal()) && !/บันทึกยอดแล้ว/.test(toast()), fatal()); delete MODE.fail.web_order_refund_due; noFatal();
  await reload(); await pick(34); await payAsk('700'); MODE.fail.web_orders = 'x'; await clickOk();
  ok('อ่านสถานะออเดอร์ไม่ได้ = ไม่ยิง ขึ้นแถบแดง ไม่บอกว่าสำเร็จ', nPay() === n && /ไม่สำเร็จ/.test(fatal()) && !/บันทึกยอดแล้ว/.test(toast()), fatal()); delete MODE.fail.web_orders; noFatal();   // แถบแดงล่าสุดคือผลโหลดรายการใหม่
  await reload(); await pick(34); await payAsk('700');
  MODE.holdTable = 'web_order_refund_due'; let rel; MODE.hold = new Promise(r => rel = r); $('confirmOkBtn').click(); await sleep(100);
  await db.auth.signOut(); await sleep(300); rel(); MODE.hold = null; await sleep(500);
  ok('ออกจากระบบระหว่างตรวจ = ไม่เขียน', nPay() === n, nPay() - n);
`);

// ───────── หน้า 7: เจ้าของ — บันทึกคืนเงิน (089) ─────────
const T_REFUND = page(`
  L('=== ร้านออนไลน์: คืนเงิน ===');
  await login(); await openSec();
  const flags = () => $('shpFlags').textContent;
  const badges = n => Array.from(row(n).querySelectorAll('.st')).map(e => e.textContent);
  const top = () => Array.from($('shpDet').firstElementChild.querySelectorAll('.st')).map(e => e.textContent);
  ok('แถบเตือนต้องคืนเงินมาจาก view · ไม่มีข้อความ "ยังไม่มีปุ่ม" แล้ว', /ต้องคืนเงิน 1 ออเดอร์/.test(flags()) && !/ยังไม่มีปุ่ม/.test(flags()) && CALLS.some(c => c.table === 'web_order_refund_due'), flags());

  // ยกเลิก + มีเงินเข้า แต่บันทึกคืนแล้ว = ฐานไม่นับ หน้าจอต้องไม่คำนวณเองจาก paid_at
  dueOrder(21); addRefund(21, 3150, 'REF-21'); await reload(); filt('all').click();
  ok('ใบที่คืนแล้ว: ป้าย "คืนเงินแล้ว" ไม่ใช่ "ต้องคืนเงิน" · ไม่นับในตัวกรอง', badges(21).includes('คืนเงินแล้ว') && !badges(21).includes('ต้องคืนเงิน') && badges(6).includes('ต้องคืนเงิน') && !badges(6).includes('คืนเงินแล้ว') && !badges(10).includes('คืนเงินแล้ว') && !badges(10).includes('ต้องคืนเงิน') && count('refund') === 1, badges(21).join() + ' ' + count('refund'));
  filt('open').click(); ok('งานค้างไม่รวมใบที่คืนแล้ว', !row(21) && !!row(6));

  // view โหลดไม่ได้
  MODE.fail.web_order_refund_due = 'ฐานล่มชั่วคราว'; noFatal(); await reload();
  ok('โหลด view ไม่ได้: เตือนแดงตัวหนา บอกว่ายังไม่ทราบ ตัวกรองขึ้น ?', /โหลดรายการต้องคืนเงินไม่สำเร็จ/.test(flags()) && /ฐานล่มชั่วคราว/.test(flags()) && redBold($('shpFlags').firstElementChild) && /ต้องคืนเงิน \\?/.test(filt('refund').textContent), flags() + ' | ' + filt('refund').textContent);
  filt('refund').click();
  ok('ตัวกรองต้องคืนเงินตอนโหลดไม่ได้: ไม่บอกว่าไม่มีรายการ', /โหลดรายการต้องคืนเงินไม่สำเร็จ/.test($('shpRows').textContent) && !/ไม่มีออเดอร์ในตัวกรองนี้/.test($('shpRows').textContent), $('shpRows').textContent);
  filt('all').click();
  ok('ไม่รู้ว่าคืนครบไหม = ไม่ติดป้าย "คืนเงินแล้ว" · ออเดอร์ยังแสดงครบ', !!row(21) && !badges(21).includes('คืนเงินแล้ว'));
  await pick(6);
  ok('รายละเอียด: เตือนว่าตรวจสอบไม่ได้ ไม่มีปุ่มคืนเงิน', /ตรวจสอบไม่ได้ว่าออเดอร์นี้ต้องคืนเงินหรือไม่/.test(det()) && !act('refund-open'), det());
  await pick(21); ok('ใบที่คืนแล้วตอน view ล่ม: ไม่ยืนยันว่าคืนแล้ว', !top().includes('คืนเงินแล้ว') && /ตรวจสอบไม่ได้/.test(det()));
  await pick(1); ok('ออเดอร์ที่ไม่ได้ยกเลิกไม่ขึ้นเตือนคืนเงิน', !/ตรวจสอบไม่ได้ว่าออเดอร์/.test(det()));
  delete MODE.fail.web_order_refund_due; closeDetail(); noFatal(); await reload();
  ok('โหลดได้อีกครั้ง: เตือนหาย ตัวเลขกลับมา', !/ไม่สำเร็จ/.test(flags()) && count('refund') === 1);

  // ประวัติคืน / รายการเงินเข้าโหลดไม่ได้
  MODE.fail.web_order_refunds = 'x'; await reload(); await pick(6);
  ok('ประวัติคืนโหลดไม่ได้: บอกในหน้ารายการ · ในออเดอร์ไม่ให้บันทึก', /โหลดประวัติคืนเงินไม่สำเร็จ/.test($('shpAlert').textContent) && /ยังบันทึกคืนไม่ได้/.test(det()) && /โหลดประวัติคืนเงินไม่สำเร็จ/.test(det()) && !act('refund-open'), det());
  delete MODE.fail.web_order_refunds; MODE.fail.web_payment_events = 'x'; await reload(); await pick(6);
  ok('รายการเงินเข้าโหลดไม่ได้: ไม่ให้บันทึก (เตือนก่อนโอนไม่ได้)', /ยังบันทึกคืนไม่ได้/.test(det()) && !act('refund-open'), det());
  delete MODE.fail.web_payment_events; closeDetail();

  // เก่ากว่ารายการล่าสุดที่ดึงมา
  MODE.orderCap = 5; await reload(); filt('refund').click();
  ok('ออเดอร์ต้องคืนที่เก่ากว่ารายการล่าสุด: ดึงเพิ่มและเปิดได้', rows().map(r => r.dataset.shp).join() === 'o6' && count('refund') === 1 && !/ล่าสุด\\)/.test($('shpStamp').textContent), rows().map(r => r.dataset.shp).join());
  MODE.failIn = 'web_orders'; await reload();
  ok('ดึงออเดอร์เก่าเพิ่มไม่ได้: เตือน ไม่ทำเหมือนไม่มี', /โหลดรายการต้องคืนเงินไม่สำเร็จ/.test(flags()) && /\\?/.test(filt('refund').textContent), flags());
  MODE.failIn = null; MODE.orderCap = 0; await reload(); filt('all').click();

  // ฟอร์ม
  await pick(6);
  ok('ต้องคืน: เตือนแดงบอกยอด + ปุ่มบันทึกคืนเงิน · ยังไม่มีประวัติ', /ต้องคืนเงินลูกค้า 3,150\\.00 บาท/.test(det()) && !!act('refund-open') && !/ประวัติคืนเงิน/.test(det()) && !$('shpRefAmt'), det());
  act('refund-open').click(); await sleep(150);
  const hint = Array.from($('shpDet').querySelectorAll('.wk-red')).find(e => /ไม่ใช่เลขบัญชีหรือชื่อลูกค้า/.test(e.textContent));
  ok('ยอดตั้งต้น = ยอดที่รับไว้ · หมายเหตุว่าง จำกัด 300 · คำบอกแดงตัวหนา', $('shpRefAmt').value === '3150.00' && $('shpRefNote').value === '' && $('shpRefNote').maxLength === 300 && redBold(hint) && /เลขอ้างอิงการโอน/.test(hint.textContent) && /ระบบไม่โอนเงินให้/.test(det()));
  for (const v of ['', '0', '-1', '3150.01', '12.345', 'abc']) ok('ยอด "' + v + '" = ไม่เปิดหน้าต่าง', !(await tryRefund(v, 'TX')) && /ยอดคืน/.test(toast()), toast());
  for (const [name, v] of [['ว่าง', ''], ['เว้นวรรคล้วน', '   '], ['ยาว 301', 'ก'.repeat(301)]]) ok('หมายเหตุ' + name + ' = ไม่เปิดหน้าต่าง', !(await tryRefund('3150', v)) && /หมายเหตุ/.test(toast()), toast());
  ok('หมายเหตุยาว 300 ผ่าน', await tryRefund('3150', 'ก'.repeat(300))); await cancelDlg();
  ok('ยังไม่ยิงฟังก์ชันเลย', rpcs('web_order_refund').length === 0);
  await tryRefund('3,150', 'อ้างอิง TX-1');
  ok('หน้ายืนยัน: ยอดรับไว้ ยอดคืน หมายเหตุ · บันทึกอย่างเดียว ลบ/แก้ไม่ได้ (แดงตัวหนา)', /ยอดที่รับไว้ \\(ก้อนล่าสุด\\)3,150\\.00/.test(dlg()) && /ยอดที่บันทึกว่าคืน3,150\\.00/.test(dlg()) && /อ้างอิง TX-1/.test(dlg()) && /เป็นการบันทึกเท่านั้น ระบบไม่โอนเงิน · บันทึกแล้วลบหรือแก้ไม่ได้/.test(dlg()) && Array.from($('confirmBody').querySelectorAll('.wk-red')).every(redBold) && !!$('confirmBody').querySelector('.wk-red'), dlg());
  ok('คืนครั้งแรก เงินเข้าแถวเดียว: ไม่ขึ้นคำเตือนซ้ำ/คืนไม่เต็ม', !$('confirmBody').querySelector('.shp-refund-again') && !/คืนไม่เต็มยอด/.test(dlg()));
  await cancelDlg();
  ok('ปิดหน้าต่าง = ไม่ยิง ค่าที่พิมพ์ยังอยู่', rpcs('web_order_refund').length === 0 && $('shpRefAmt').value === '3,150' && $('shpRefNote').value === 'อ้างอิง TX-1');
  const evil = 'TX-2 <img id="xss_rnote" src=x onerror="window.__xss=1">';
  await tryRefund('3000', '  ' + evil + '  ');
  ok('คืนไม่เต็มยอด: เตือนแดงว่ารายการจะปิด', /คืนไม่เต็มยอด ขาด 150\\.00 บาท/.test(dlg()) && /รายการนี้ปิด/.test(dlg()), dlg());
  ok('หมายเหตุอันตรายในหน้าต่างเป็นตัวหนังสือ', !document.querySelector('[id^="xss_"]') && /<img id="xss_rnote"/.test(dlg()));
  $('confirmOkBtn').click(); $('confirmOkBtn').click(); runConfirm(); await sleep(700);
  const c = rpcs('web_order_refund');
  ok('กดซ้ำ = ยิงครั้งเดียว ส่ง 3 ค่าตาม 089 (ตัดเว้นวรรค)', c.length === 1 && JSON.stringify(c[0].args) === JSON.stringify({ p_order: 'o6', p_amount: 3000, p_note: evil }), JSON.stringify(c));
  ok('บันทึกแล้ว: บอกสำเร็จ แถบต้องคืนหาย แถวและแผงขึ้น "คืนเงินแล้ว" ปุ่มหาย', /บันทึกคืนเงินแล้ว/.test(toast()) && !/ต้องคืนเงิน \\d+ ออเดอร์/.test(flags()) && badges(6).includes('คืนเงินแล้ว') && top().includes('คืนเงินแล้ว') && !act('refund-open') && !$('shpRefAmt') && !/ต้องคืนเงินลูกค้า/.test(det()) && count('refund') === 0, toast() + ' ' + flags());
  const hist = () => $('shpDet').querySelector('.shp-refunds');
  ok('ประวัติคืน: ยอด คนบันทึก เวลา หมายเหตุ', !!hist() && /3,000\\.00 บาท · คนทดสอบ/.test(hist().textContent) && /\\d{1,2}:\\d{2}/.test(hist().textContent) && hist().textContent.includes(evil), hist() && hist().textContent);
  ok('หมายเหตุอันตรายในประวัติและเหตุการณ์เป็นตัวหนังสือ', !document.querySelector('[id^="xss_"]') && window.__xss === undefined && /บันทึกคืนเงิน/.test(det()), window.__xss);

  // อีกคนบันทึกไปก่อน
  dueOrder(22); await reload(); await pick(22); act('refund-open').click(); await sleep(100); await tryRefund('3150', 'ของเรา');
  addRefund(22, 100, 'อีกคนบันทึก'); noFatal(); await clickOk();
  ok('already_refunded: บอกเป็นภาษาคน โหลดใหม่ ปุ่มหาย เห็นรายการของอีกคน', /บันทึกว่าคืนแล้ว \\(100\\.00 บาท/.test(fatal()) && /ไม่ได้บันทึกซ้ำ/.test(fatal()) && !act('refund-open') && !$('shpRefAmt') && /อีกคนบันทึก/.test(det()) && shp.det.mode === null && FAKE.web_order_refunds.filter(r => r.order_id === 'o22').length === 1, fatal()); noFatal();

  // ฐานปฏิเสธแบบอื่น
  dueOrder(23); await reload(); await pick(23); act('refund-open').click(); await sleep(100); await tryRefund('3150', 'TX-23');
  ord(23).paid_amount = 2000; await clickOk();
  ok('ยอดเกินที่ฐานรับ: บอกยอดสูงสุด และฟอร์มยังอยู่พร้อมเพดานใหม่', /ไม่เกินยอดที่รับไว้ 2,000\\.00/.test(fatal()) && !!$('shpRefAmt') && /ไม่เกิน 2,000\\.00/.test(det()), fatal()); noFatal();
  MODE.fail.web_order_refund = 'เน็ตล่ม'; await tryRefund('2000', 'TX-23'); await clickOk();
  ok('เรียกฐานล้ม: แถบแดง ไม่บอกว่าสำเร็จ ยังต้องคืนอยู่', /บันทึกคืนเงินไม่สำเร็จ: เน็ตล่ม/.test(fatal()) && !/บันทึกคืนเงินแล้ว/.test(toast()) && /ต้องคืนเงินลูกค้า/.test(det()), fatal()); delete MODE.fail.web_order_refund; noFatal();
  await tryRefund('2000', 'TX-23'); ord(23).status = 'review'; await clickOk();
  ok('สถานะเปลี่ยนระหว่างนั้น: บอกสถานะปัจจุบันเป็นภาษาคน', /เฉพาะออเดอร์ที่ยกเลิกแล้ว \\(ตอนนี้: ต้องตรวจ\\)/.test(fatal()) && !act('refund-open') && !/ต้องคืนเงินลูกค้า/.test(det()), fatal()); noFatal();
  const said = ['forbidden', 'not_found', 'note_required', 'bad_amount', 'nothing_to_refund'].map(reason => shpRefundReason({ reason }));
  ok('reason ที่เหลือแปลเป็นไทยทุกตัว', said.every(t => /[ก-๙]/.test(t) && !/ฐานข้อมูลตอบว่า|[a-z]+_[a-z]+/.test(t)) && !/ออเดอร์ที่ต้องตรวจ/.test(said[3]), said.join(' | '));

  // เตือนตรวจก่อนโอน
  dueOrder(24); addPay(24, 500); await reload(); await pick(24); act('refund-open').click(); await sleep(100); await tryRefund('3150', 'TX-24');
  const again = () => $('confirmBody').querySelector('.shp-refund-again');
  ok('เงินเข้า 2 แถว: เตือนแดงตัวหนาให้ตรวจก่อนโอน + แสดงรายการ', redBold(again()) && /ตรวจยอดและรายการที่คืนไปแล้วก่อนโอน/.test(again().textContent) && /เงินก้อนล่าสุด/.test(again().textContent) && /เขียนยอดจริงในหมายเหตุ/.test(again().textContent) && /เงินเข้า 2 รายการ.*500\\.00 บาท/.test(dlg()) && /บันทึกคืนไปแล้ว 0 รายการ/.test(dlg()), dlg());
  await cancelDlg();
  dueOrder(25); addRefund(25, 77, 'รอบก่อน', 0); await reload();
  ok('เคยคืนแล้วแต่มีเงินก้อนใหม่: ป้ายยังเป็น "ต้องคืนเงิน"', (filt('all').click(), badges(25).includes('ต้องคืนเงิน') && !badges(25).includes('คืนเงินแล้ว')));
  await pick(25); ok('แผง: ประวัติเดิมแสดง ไม่ติดป้ายคืนแล้ว', /รอบก่อน/.test(det()) && !top().includes('คืนเงินแล้ว') && !!act('refund-open'));
  act('refund-open').click(); await sleep(100); await tryRefund('3150', 'TX-25');
  ok('refunded_before > 0 (เงินเข้าแถวเดียว): ก็เตือน', redBold(again()) && /บันทึกคืนไปแล้ว 1 รายการ.*77\\.00 บาท/.test(dlg()), dlg());
  await cancelDlg();
  addRefund(24, 10, 'คืนบางส่วน'); ord(24).status = 'review'; await reload(); await pick(24);
  ok('ออเดอร์กลับมา "ต้องตรวจ" หลังเคยคืน: เห็นประวัติ ไม่ติดป้ายคืนแล้ว ไม่มีปุ่มคืน', /ประวัติคืนเงิน.*คืนบางส่วน/.test(det()) && !top().includes('คืนเงินแล้ว') && !act('refund-open') && (filt('all').click(), !badges(24).includes('คืนเงินแล้ว')));
  await pick(25); act('refund-open').click(); await sleep(100);
  ok('ตัวหนังสือในแผงคืนเงินไม่เล็กกว่า 14px', smallText($('detail')).length === 0, smallText($('detail')).join());
  ok('ไม่มีการเขียนตารางตรง ๆ', !CALLS.some(c => c.op === 'write'));

  // ออกจากระบบ
  await tryRefund('3150', 'ความลับก่อนออก'); const n = rpcs('web_order_refund').length;
  await db.auth.signOut(); await sleep(500);
  ok('ออกจากระบบตอนหน้าต่างเปิด: ปิดและล้าง ไม่ยิง', !$('confirmDialog').open && !/ความลับก่อนออก|รอบก่อน/.test(['sec-webshop', 'detail', 'confirmDialog'].map(id => $(id).innerHTML).join('')) && Object.keys(shp.due).length === 0 && rpcs('web_order_refund').length === n);
  await login(); await sleep(500); await pick(25); act('refund-open').click(); await sleep(100); await tryRefund('3150', 'TX-25');
  MODE.holdTable = 'web_order_refund'; let rel; MODE.hold = new Promise(r => rel = r); $('confirmOkBtn').click(); await sleep(100);
  await db.auth.signOut(); await sleep(300); $('toast').textContent = ''; noFatal(); rel(); MODE.hold = null; await sleep(500);
  ok('ผลที่มาหลังออกจากระบบถูกทิ้ง (ไม่ขึ้นข้อความของคนก่อน)', !/คืนเงิน/.test(toast()) && !fatal() && shp.orders.length === 0, toast() + fatal());
`);

// ───────── หน้า 5: ยังไม่รัน 086 ─────────
const T_NO086 = page(`
  L('=== ยังไม่รัน 086 ===');
  await login(); noFatal(); await openSec();
  ok('แถบเหลืองบอกให้รัน 086 ไม่ใช่แถบแดง', /ยังไม่ได้รัน migration 086/.test($('shpAlert').textContent) && !!$('shpAlert').querySelector('.alert-warn') && !fatal(), fatal());
  shpTab('ship'); await sleep(450);
  ok('แท็บค่าส่ง: แถบเหลือง ไม่ใช่แถบแดง', !!$('shpShipBox').querySelector('.alert-warn') && !fatal(), $('shpShipBox').textContent);
  showSection('pos'); await sleep(400); cart = []; addToCart('p-flx'); await submitSale(); await sleep(500);
  ok('ขายหน้าร้านใช้ได้ปกติ', rpcs('create_sale').length === 1 && !$('confirmDialog').open);
`);

const R_PHONE = `
  L('=== ร้านออนไลน์: มือถือ ===');
  await login(); await openSec();
  const seen = () => Array.from($('sec-webshop').querySelectorAll('button, input:not([type=checkbox]):not([type=file]), select, label.shp-check')).filter(e => e.offsetParent !== null);
  const check = name => {
    const small = seen().filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }).map(e => (e.id || e.dataset.k || e.dataset.rate || e.textContent.trim().slice(0, 12)) + ' ' + Math.round(e.getBoundingClientRect().height));
    ok(name + ': หน้าไม่ล้นกว้าง', document.documentElement.scrollWidth <= innerWidth && $('sec-webshop').getBoundingClientRect().right <= innerWidth + 0.5, document.documentElement.scrollWidth + ' ' + $('sec-webshop').scrollWidth);
    ok(name + ': เป้ากด ≥ 44px', small.length === 0, small.slice(0, 6).join(' | '));
    const tiny = Array.from($('sec-webshop').querySelectorAll('input, select')).filter(e => e.offsetParent !== null && !/checkbox|file/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16).length;
    ok(name + ': ช่องกรอก ≥ 16px · ตัวหนังสือ ≥ 14px', tiny === 0 && smallText($('sec-webshop')).length === 0, tiny + ' ' + smallText($('sec-webshop')).slice(0, 4).join());
  };
  check('ออเดอร์');
  shpTab('items'); await sleep(500); check('สินค้าบนเว็บ');
  shpTab('ship'); await sleep(500); check('ค่าส่ง');
  ok('ค่าส่ง: ตารางเลื่อนดูได้ครบในกรอบของมัน', (() => { const w = $('shpRateBox').querySelector('.tablewrap'); return w.getBoundingClientRect().right <= innerWidth + 0.5 && ['auto', 'scroll'].includes(getComputedStyle(w).overflowX); })());
  shpTab('settings'); await sleep(500); check('ตั้งค่า');
  shpTab('orders'); await sleep(300); await pick(3);
  const d = $('detail').getBoundingClientRect(), b = Array.from($('shpDet').querySelectorAll('.shp-box'));
  ok('แผงออเดอร์: กล่องพัสดุอยู่ในจอ', b.length === 3 && b.every(x => x.getBoundingClientRect().right <= innerWidth + 0.5 && x.scrollWidth <= x.clientWidth + 1), Math.round(d.right));
  await pick(6); act('refund-open').click(); await sleep(200);
  const f = Array.from($('shpDet').querySelectorAll('button, input, textarea')).filter(e => e.offsetParent !== null);
  ok('ฟอร์มคืนเงินบนมือถือ: เป้ากด ≥ 44px · ช่องกรอก ≥ 16px · อยู่ในจอ', !!$('shpRefAmt') && f.every(e => { const r = e.getBoundingClientRect(); return r.height >= 43.5 && r.right <= innerWidth + 0.5 && (e.tagName === 'BUTTON' || parseFloat(getComputedStyle(e).fontSize) >= 16); }),
    f.map(e => (e.id || e.textContent.trim().slice(0, 10)) + ' ' + Math.round(e.getBoundingClientRect().height) + '/' + Math.round(e.getBoundingClientRect().right)).join(' | '));
`;

let allOk = true;
const only = process.env.WS_ONLY ? new RegExp(process.env.WS_ONLY) : null;
for (const [name, cfg, tests] of [['1 เจ้าของ รายการ/เงิน', { role: 'owner', xss: true }, T_LIST], ['2 เจ้าของ ออกบิล/ตั้งค่า', { role: 'owner' }, T_OPS], ['3 ผู้ดูแล', { role: 'admin' }, T_ADMIN], ['4 พนักงาน', { role: 'staff' }, T_STAFF], ['5 ยังไม่รัน 086', { role: 'owner', no086: true }, T_NO086], ['7 คืนเงิน', { role: 'owner' }, T_REFUND], ['8 เงินเข้าหลังคืน', { role: 'owner' }, T_AFTER]]) {
  if (only && !only.test(name)) continue;
  console.log('\n── ' + name + ' ──');
  const r = runPage({ root, file: 'desk.html', mock: mockFor(cfg), tests, flags: ['--virtual-time-budget=240000', '--window-size=1440,900'] });
  if (!r.ok) allOk = false;
}

// ── หน้า 6: จอโทรศัพท์ (สัมผัส 390×844) — ทุกแท็บ + แผงกล่องพัสดุ ──
if (!only || only.test('6 มือถือ')) {
  console.log('\n── 6 มือถือ ──');
  const PHONE = page(R_PHONE);
  const r = await runCdpPage({ root, file: 'desk.html', mock: mockFor({ role: 'owner' }), tests: PHONE, width: 390, height: 844 });
  if (!r.ok) allOk = false;
}

if (process.env.WS_SHOTS) {
  const SHOTS = page(`
  await login(); await openSec();
  const shot = n => new Promise(r => { window.__shot = r; console.log('[SHOT] ' + n); });
  const wait = async () => { await sleep(500); $('toast').classList.remove('show'); await sleep(300); };
  await wait(); await shot('webshop-1-orders.png');
  await pick(3); filt('open').click(); act('ship-open').click(); type('shpTrack', 'TH000000000'); shpSerialAdd('TESTSN0001'); await wait(); $('shpActs').scrollIntoView(); await wait(); await shot('webshop-2-ship.png');
  await pick(1); filt('open').click(); type('shpAmt', '3000'); act('pay').click(); await wait(); await shot('webshop-3-confirm-payment.png'); await cancelDlg();
  await pick(8); filt('open').click(); await wait(); await shot('webshop-4-voided-bill.png'); closeDetail();
  await pick(3); filt('open').click(); $('shpDet').querySelector('.shp-box').previousElementSibling.scrollIntoView(); await wait(); await shot('webshop-5-pack-boxes.png'); closeDetail();
  shpTab('items'); await wait(); await shot('webshop-6-items.png');
  shpTab('ship'); await wait(); await shot('webshop-7-ship-rates.png');
  $('shpBoxSave').scrollIntoView(); await wait(); await shot('webshop-8-ship-box-insurance.png');
  const c = $('shpRateBox').querySelector('[data-rate="bkk"]'); c.value = '35'; c.dispatchEvent(new Event('input', { bubbles: true })); $('shpRateSave').click(); await wait(); await shot('webshop-9-ship-confirm.png'); await cancelDlg();
  shpTab('settings'); await wait(); await shot('webshop-10-settings.png');
  $('shpSetSave').scrollIntoView(); await wait(); await shot('webshop-11-settings-bottom.png');
  FAKE.web_orders.push(order(20, 'pending', { web_order_items: [line('p-flx', 2, 11900)] }));
  showSection('pos'); await sleep(400); cart = []; addToCart('p-flx'); changeQty(0, 1); await wait(); await shot('webshop-12-pos-warning.png');
  closeDetail(); await openSec(); shpTab('orders'); addRefund(6, 1000,'โอนคืนรอบแรก อ้างอิง TEST-REF-001', 0); await reload();
  filt('refund').click(); await wait(); await shot('webshop-13-refund-list.png');
  await pick(6); filt('refund').click(); act('refund-open').click(); type('shpRefNote', 'อ้างอิง TEST-REF-002'); await wait(); await shot('webshop-14-refund-form.png');
  act('refund').click(); await wait(); await shot('webshop-15-refund-confirm.png');
  await clickOk(); await wait(); filt('all').click(); await wait(); await shot('webshop-16-refund-history.png');
  type('shpAmt', '500'); $('shpActs').scrollIntoView(); await wait(); await shot('webshop-17-pay-after-refund.png');
  act('pay').click(); await wait(); await shot('webshop-18-pay-after-refund-confirm.png'); await cancelDlg();
  ok('ถ่ายภาพครบ', true);
`);
  const r = await runCdpPage({ root, file: 'desk.html', mock: mockFor({ role: 'owner' }), tests: SHOTS, width: 1440, height: 900, coarse: false, shotDir: process.env.WS_SHOTS });
  if (!r.ok) allOk = false;
}
console.log(allOk ? '\nผ่านทั้งหมด' : '\nมีข้อที่ไม่ผ่าน');
process.exit(allOk ? 0 : 1);
