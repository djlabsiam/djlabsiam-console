/**
 * เทสต์ราคาโปรในหน้าขายของ desk.html — รัน: node tests/desk-pospromo.mjs
 *
 * ไฟล์จริงทุกบรรทัด สลับเฉพาะแท็ก Supabase เป็นฐานปลอมในไฟล์นี้ (ข้อมูลสมมติทั้งหมด · ไม่แตะฐานจริง)
 *   POS_ROOT=<โฟลเดอร์ที่มี desk.html อีกฉบับ>   ใช้ทำ mutation
 *   POS_ONLY=<regex ชื่อหน้า>                    รันเฉพาะบางหน้า
 *   POS_SHOTS=<โฟลเดอร์>                         ถ่ายภาพตะกร้าที่มีของโปร (ข้อมูลสมมติ)
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPage, HARNESS } from './lib/page-test.mjs';
import { runCdpPage } from './lib/cdp-page.mjs';

const root = process.env.POS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');

const MOCK = `<script>
const CALLS = [];
const MODE = { fail: {}, hang: {}, holdSale: null, intervals: [] };
const realInterval = window.setInterval;
window.setInterval = (fn, ms, ...a) => { MODE.intervals.push({ name: fn && fn.name, ms }); return realInterval(fn, ms, ...a); };
const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
const clone = v => JSON.parse(JSON.stringify(v));
const prod = (id, name, price, extra) => Object.assign({ id, sku: 'SKU-' + id, name, brand: 'Pioneer DJ', category: 'player', barcode_ean13: null,
  sell_price: price, cost_price: 0, reorder_point: 1, is_active: true, stocked: true, model_code: null, bot_category: null }, extra || {});
const promo = (id, name, from, to, extra) => Object.assign({ id, code: id, name, starts_on: day(from), ends_on: day(to), conditions: [], source_note: '', is_enabled: true }, extra || {});
let dealSeq = 0;
const deal = (promotion_id, kind, product_ids, extra) => Object.assign({ id: 'd' + (++dealSeq), promotion_id, kind, product_ids, percent: null, set_price: null, gift_item: null, gift_value: null, sort_order: dealSeq }, extra || {});
const FAKE = {
  admins: [{ id: 'u1', full_name: 'พนักงานทดสอบ', role: 'staff', is_active: true }],
  products: [
    prod('a', 'เครื่องเล่นทดสอบ A', 109000), prod('b', 'มิกเซอร์ทดสอบ B', 2990), prod('f', 'หูฟังทดสอบ F', 2990),
    prod('g', 'คอนโทรลเลอร์ทดสอบ G', 20000), prod('x', 'รุ่นเลิกขาย X', 1000, { is_active: false }), prod('n', 'สายทดสอบ N', 590),
    prod('c', 'เซ็ตทดสอบ C', 1000), prod('d', 'เซ็ตทดสอบ D', 500), prod('e', 'เซ็ตทดสอบ E', 333.33), prod('h', 'ของเศษสตางค์ H', 99.6),
  ],
  product_units: [1, 2, 3].map(i => ({ id: 'un' + i, product_id: 'a', serial_no: 'TESTSN000' + i, barcode_code: 'TESTSN000' + i, status: 'in_stock' })),
  product_stock_levels: ['a', 'b', 'f', 'g', 'x', 'n', 'c', 'd', 'e', 'h'].map(id => ({ product_id: id, current_qty: 9 })),
  promotions: [
    promo('pr1', 'โปรใหญ่ทดสอบ', -1, 20, { conditions: ['เงื่อนไขข้อหนึ่ง: แถมกระเป๋าทดสอบ', 'เงื่อนไข <b id="xss_cond">สอง</b>'],
      source_note: 'บันทึกภายในทดสอบ: เก็บหลักฐานไว้เคลม\\n<img id="xss_note" src=x onerror="window.__xss=1">' }),
    promo('pr2', 'โปรซ้อนทดสอบ <img id="xss_name" src=x onerror="window.__xss=2">', -3, 3),
    promo('pr-next', 'โปรพรุ่งนี้', 1, 30), promo('pr-old', 'โปรเมื่อวาน', -30, -1), promo('pr-off', 'โปรที่ปิด', -5, 5, { is_enabled: false }),
  ],
  promotion_deals: [
    deal('pr1', 'percent', ['a'], { percent: 10 }), deal('pr1', 'percent', ['f'], { percent: 15 }), deal('pr1', 'percent', ['b'], { percent: 10 }),
    deal('pr1', 'gift', ['g'], { gift_item: 'กระเป๋า <i id="xss_gift">ทดสอบ</i>', gift_value: 1500 }), deal('pr1', 'percent', ['x'], { percent: 10 }),
    deal('pr2', 'percent', ['a'], { percent: 5 }), deal('pr2', 'percent', ['b'], { percent: 20 }),
    deal('pr1', 'percent', ['h'], { percent: 0.1 }), deal('pr-next', 'percent', ['n'], { percent: 50 }), deal('pr-old', 'percent', ['n'], { percent: 60 }), deal('pr-off', 'percent', ['n'], { percent: 70 }),
  ],
  web_orders: [], sales: [], sale_items: [], customers: [], stock_movements: [],
};
function builder(table) {
  const filters = [];
  const run = async () => {
    CALLS.push({ op: 'select', table });
    if (MODE.hang[table]) await new Promise(() => {});
    if (MODE.gate && table === 'promotions') await MODE.gate;
    if (MODE.fail[table]) return { data: null, error: { message: 'boom ' + table } };
    return { data: clone((FAKE[table] || []).filter(r => filters.every(f => f(r)))), error: null };
  };
  const q = {
    eq(c, v) { filters.push(r => r[c] === v); return p; },
    gte(c, v) { if (table === 'promotions') filters.push(r => r[c] >= v); return p; },
    in(c, vs) { filters.push(r => vs.includes(r[c])); return p; },
    maybeSingle: () => run().then(r => ({ data: (r.data && r.data[0]) || null, error: r.error })),
    single: () => run().then(r => ({ data: (r.data && r.data[0]) || null, error: r.error })),
    then: (res, rej) => run().then(res, rej),
  };
  const p = new Proxy(q, { get: (t, k) => k in t ? t[k] : typeof k === 'symbol' ? undefined : () => p });
  return p;
}
let SESSION = null, authCb = null;
window.supabase = { createClient: () => ({
  from: builder,
  rpc: async (fn, args) => {
    CALLS.push({ op: 'rpc', fn, args: args && clone(args) });
    if (fn !== 'create_sale') return { data: null, error: null };
    if (MODE.holdSale) await MODE.holdSale;
    const total = args.p_items.reduce((s, i) => s + i.qty * i.unit_price, 0) - args.p_discount;
    FAKE.sales.unshift({ id: 's-new', sale_no: 'S-TEST', total, status: 'completed', created_at: new Date().toISOString(), customers: null, admins: null });
    return { data: 's-new', error: null };
  },
  channel: () => ({ on() { return this; }, subscribe() { return this; } }),
  auth: {
    async getSession() { return { data: { session: SESSION } }; },
    onAuthStateChange(cb) { authCb = cb; },
    async signInWithPassword() { SESSION = { user: { id: 'u1' } }; setTimeout(() => authCb && authCb('SIGNED_IN', SESSION)); return { data: {}, error: null }; },
    async signOut() { SESSION = null; setTimeout(() => authCb && authCb('SIGNED_OUT', null)); return { error: null }; },
  },
}) };
</script>`;

const BASE = `
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
const toast = () => $('toast').textContent;
async function login() { $('loginEmail').value = 'staff@example.test'; $('loginPassword').value = 'x'; await doLogin(); await sleep(400); showSection('pos'); await sleep(200); }
const line = id => cart.find(c => c.product_id === id);
const price = id => line(id) ? line(id).unit_price : null;
const rowEl = id => document.querySelectorAll('#cartList tbody tr')[cart.findIndex(c => c.product_id === id)];
const rowText = id => rowEl(id).textContent;
const btnIn = (id, text) => Array.from(rowEl(id).querySelectorAll('button')).find(b => b.textContent === text);
const priceInput = id => rowEl(id).querySelector('.price-in');
const typePrice = (id, v) => { const e = priceInput(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
const box = () => $('posPromoBox').hidden ? '' : $('posPromoBox').textContent;
const note = () => $('posPriceNote').hidden ? '' : $('posPriceNote').textContent;
const warn = () => $('posPromoWarn').hidden ? '' : $('posPromoWarn').textContent;
const reload = async () => { await posPromoLoad(); await sleep(30); };
const reset = () => { cart = []; cartSel = -1; posPriceNotes = {}; posPriceHold = false; $('discountInput').value = ''; renderCart(); };
const add = (...ids) => ids.forEach(id => addToCart(id));
const saleCalls = () => CALLS.filter(c => c.op === 'rpc' && c.fn === 'create_sale');
const items = () => saleCalls()[saleCalls().length - 1].args.p_items;
const unitPriceSent = id => items().find(i => i.product_id === id).unit_price;
async function save() { $('toast').textContent = ''; await submitSale(); await sleep(150); if ($('successDialog').open) $('successDialog').close(); }
const PR = id => FAKE.promotions.find(p => p.id === id);
const P = id => FAKE.products.find(p => p.id === id);
const cents = n => Math.round(n * 100);
const redOf = () => { const t = document.createElement('span'); t.style.color = 'var(--red)'; document.body.appendChild(t); const c = getComputedStyle(t).color; t.remove(); return c; };
const redBold = e => !!e && getComputedStyle(e).color === redOf() && parseInt(getComputedStyle(e).fontWeight, 10) >= 700;
const redIn = (root, text) => Array.from(root.querySelectorAll('*')).some(e => e.textContent.includes(text) && redBold(e));
const smallText = root => Array.from(root.querySelectorAll('*')).filter(e => e.offsetParent !== null && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.tagName + '.' + e.className);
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

// ── 1. ใส่ราคาโปรอัตโนมัติ · ป้าย · กล่องเตือน ──
const T_APPLY = page(`
  await login();
  ok('กล่องโปรซ่อนเมื่อตะกร้าว่าง', $('posPromoBox').hidden && $('posPriceNote').hidden && $('posPromoWarn').hidden);
  add('a');
  ok('รุ่นที่ไม่มี model_code ได้ราคาโปรทันที (ลด 10% = 98,100)', price('a') === 98100, price('a'));
  ok('ช่องราคาแสดงราคาโปร', priceInput('a').value === '98100', priceInput('a').value);
  ok('ป้ายบอกชื่อโปร + ราคาปกติ', rowText('a').includes('โปร โปรใหญ่ทดสอบ') && rowText('a').includes('ราคาปกติ ฿109,000'), rowText('a'));
  ok('ป้ายชื่อโปรเป็นแดงตัวหนา', redIn(rowEl('a'), 'โปรใหญ่ทดสอบ'));
  ok('ยอดสุทธิคิดจากราคาโปร', cartTotals().net === 98100, cartTotals().net);
  ok('เพิ่มของใหม่ราคาโปรไม่ขึ้นแถบราคาเปลี่ยน', note() === '' && posPriceHold === false, note());
  add('f');
  ok('ปัดเศษแบบเดียวกับฐาน: 2,990 ลด 15% = 2,542', price('f') === 2542, price('f'));
  add('b');
  ok('หลายดีลลด % ของรุ่นเดียว = ราคาต่ำสุด ไม่ซ้อนกัน (20% = 2,392)', price('b') === 2392 && rowText('b').includes('โปรซ้อนทดสอบ'), price('b'));
  add('n');
  ok('โปรยังไม่เริ่ม / หมดแล้ว / ปิด ไม่ถูกใช้', price('n') === 590 && !rowText('n').includes('โปร'), price('n') + ' ' + rowText('n'));
  add('x');
  ok('รุ่นเลิกขาย ดีลพัก ราคาปกติ', price('x') === 1000 && !line('x').promo, price('x'));
  add('h');
  ok('ปัดเป็นบาทแล้วแพงกว่าราคาปกติ: ไม่ใช้ราคานั้น', price('h') === 99.6 && !line('h').promo, price('h'));
  add('g');
  ok('ดีลของแถม: ราคาไม่เปลี่ยน และขึ้นชื่อของแถมที่บรรทัด (แดงตัวหนา)', price('g') === 20000 && rowText('g').includes('ของแถม: กระเป๋า') && redIn(rowEl('g'), 'ของแถม'), rowText('g'));
  ok('กล่องโปรขึ้นชื่อของแถม + มูลค่า', box().includes('ของแถม: กระเป๋า') && box().includes('฿1,500'), box());
  const lis = () => Array.from($('posPromoBox').querySelectorAll('li')).map(e => e.textContent);
  ok('กล่องบอกว่าดีลที่แพงกว่าไม่ได้ใช้ (เฉพาะดีลนั้น)', lis().filter(s => s.includes('ไม่ได้ใช้')).length === 2 && lis().some(s => s.includes('฿103,550') && s.includes('ไม่ได้ใช้')) && lis().some(s => s.includes('มิกเซอร์ทดสอบ B') && s.includes('฿2,691') && s.includes('ไม่ได้ใช้')), lis().join(' | '));
  ok('กล่องโปรมีชื่อโปรทั้งสอง', box().includes('โปรใหญ่ทดสอบ') && box().includes('โปรซ้อนทดสอบ'));
  ok('กล่องโปรมีเงื่อนไขและที่มาภายใน', box().includes('แถมกระเป๋าทดสอบ') && box().includes('เก็บหลักฐานไว้เคลม'));
  ok('หัวกล่อง เงื่อนไข และที่มา เป็นแดงตัวหนา', redBold($('posPromoBox').firstElementChild) && redIn($('posPromoBox'), 'แถมกระเป๋าทดสอบ') && redIn($('posPromoBox'), 'เก็บหลักฐานไว้เคลม'));
  ok('กล่องโปรไม่พูดถึงโปรที่ไม่เกี่ยว', !box().includes('โปรพรุ่งนี้') && !box().includes('โปรเมื่อวาน') && !box().includes('โปรที่ปิด'));
  await sleep(100);
  ok('ข้อความจากฐานไม่กลายเป็น HTML', !window.__xss && !document.querySelector('[id^="xss_"]'));
  const dets = () => Array.from($('posPromoBox').querySelectorAll('details'));
  const first = () => dets()[0], src = () => $('posPromoBox').querySelector('details.pos-src');
  ok('กล่องกางอยู่ตั้งแต่แรก (โปร + ที่มา)', first().open && src().open);
  src().querySelector('summary').click(); await sleep(80);
  add('a'); add('g');
  ok('ย่อที่มาแล้ววาดตะกร้าใหม่ยังย่ออยู่', !src().open && first().open);
  first().querySelector('summary').click(); await sleep(80);
  add('a'); add('g'); await sleep(30);
  ok('ย่อโปรแล้ววาดใหม่ยังย่ออยู่', !first().open);
  first().querySelector('summary').click(); await sleep(80);
  add('a'); add('g'); await sleep(30);
  ok('กางกลับแล้วจำว่ากาง', first().open);
  ok('จำนวนเพิ่ม ราคาโปรคงอยู่', line('a').qty === 4 && price('a') === 98100, line('a').qty);
  ok('ตัวหนังสือในหน้าขายไม่เล็กกว่า 14px', smallText($('sec-pos')).length === 0, smallText($('sec-pos')).join());
  reset();
  ok('ล้างตะกร้า = กล่องโปรหาย', $('posPromoBox').hidden);
  add('n');
  ok('บิลที่ไม่มีของโปรไม่มีกล่อง', $('posPromoBox').hidden);
  // ซีเรียล
  reset();
  addUnitToCart(P('a'), FAKE.product_units[0]);
  ok('ยิงซีเรียลได้ราคาโปร', price('a') === 98100 && rowText('a').includes('TESTSN0001'), price('a'));
  addUnitToCart(P('a'), FAKE.product_units[1]);
  ok('ยิงเครื่องที่สอง ราคาโปรคงอยู่', price('a') === 98100 && line('a').qty === 2);
  ok('ฐานไม่ถูกเขียนเลยจากการใส่โปร', !CALLS.some(c => ['insert', 'update', 'delete', 'upsert'].includes(c.op)) && saleCalls().length === 0);
`);

// ── 2. พนักงานเลือกราคาเอง ──
const T_CHOICE = page(`
  await login();
  add('a');
  btnIn('a', 'ใช้ราคาปกติ').click();
  ok('กดใช้ราคาปกติ', price('a') === 109000 && !line('a').promo, price('a'));
  ok('มีปุ่มใช้ราคาโปรคืน พร้อมบอกราคาโปร (แดงตัวหนา)', !!btnIn('a', 'ใช้ราคาโปร') && rowText('a').includes('฿98,100') && redIn(rowEl('a'), 'ใช้ราคาที่กำหนดเอง'), rowText('a'));
  ok('กดเองไม่ขึ้นแถบราคาเปลี่ยน', note() === '', note());
  ok('กล่องเงื่อนไขโปรยังขึ้น (ยังเป็นสินค้าโปร)', box().includes('โปรใหญ่ทดสอบ'));
  changeQty(0, 1); setQty(0, 5); add('a'); renderAll(); await reload();
  ok('ราคาปกติที่เลือกไว้ไม่ถูกทับ (เพิ่มจำนวน/วาดใหม่/โหลดโปรใหม่)', price('a') === 109000 && line('a').qty === 6, price('a') + ' x' + line('a').qty);
  btnIn('a', 'ใช้ราคาโปร').click();
  ok('กดใช้ราคาโปรคืน', price('a') === 98100 && line('a').promo && !!btnIn('a', 'ใช้ราคาปกติ'), price('a'));
  ok('กดใช้ราคาโปรเองไม่ขึ้นแถบราคาเปลี่ยน', note() === '', note());
  typePrice('a', '99999');
  ok('พิมพ์ราคาเอง', price('a') === 99999 && !line('a').promo, price('a'));
  changeQty(0, -1); setQty(0, 2); add('a'); renderCart(); renderAll(); await reload(); await loadAll(); await sleep(80);
  ok('ราคาที่พิมพ์เองไม่ถูกทับ', price('a') === 99999 && priceInput('a').value === '99999', price('a'));
  addUnitToCart(P('a'), FAKE.product_units[0]);
  ok('ยิงซีเรียลเข้าบรรทัดที่พิมพ์ราคาไว้ ราคาคงเดิม', price('a') === 99999 && line('a').qty === 1, price('a'));
  PR('pr1').is_enabled = false; await reload();
  ok('ปิดโปรแล้ว ราคาที่พิมพ์เองยังคงอยู่ และไม่แจ้งเปลี่ยน', price('a') === 99999 && note() === '', price('a') + note());
  PR('pr1').is_enabled = true; await reload();
  ok('เปิดโปรใหม่ ก็ยังไม่ทับ', price('a') === 99999);
  reset(); add('a'); typePrice('a', '-5');
  ok('ราคาติดลบถูกปฏิเสธ บรรทัดยังเป็นราคาโปร', price('a') === 98100 && !line('a').priceHeld, price('a'));
  typePrice('a', '98100');
  PR('pr1').is_enabled = false; PR('pr2').is_enabled = false; await reload();
  ok('พิมพ์ตัวเลขเท่าราคาโปรก็นับว่าพิมพ์เอง', price('a') === 98100, price('a'));
  PR('pr1').is_enabled = true; PR('pr2').is_enabled = true; await reload();
  // กำลังพิมพ์ราคาค้างอยู่ ข้อมูลโปรเปลี่ยน ต้องไม่ทับช่องที่พิมพ์
  reset(); add('a');
  const inp = priceInput('a'); inp.focus(); inp.value = '12345';
  PR('pr1').is_enabled = false; await reload();
  ok('กำลังพิมพ์อยู่: โหลดโปรไม่วาดทับช่อง', document.activeElement === inp && inp.value === '12345', inp.value);
  renderAll();
  ok('กำลังพิมพ์อยู่: วาดใหม่จากข้อมูลไม่เปลี่ยนราคาบรรทัดนั้น', price('a') === 98100, price('a'));
  PR('pr1').is_enabled = true;
  // กด F9 ทั้งที่ช่องราคายังไม่ commit — พิมพ์แบบผู้ใช้จริง (execCommand) เบราว์เซอร์จึงยิง change ตอนเสียโฟกัส
  reset(); await reload(); add('a');
  const inp2 = priceInput('a'); inp2.focus(); inp2.select(); document.execCommand('insertText', false, '90000');
  ok('ค่าที่พิมพ์ยังไม่เข้าตะกร้าก่อนกดบันทึก', inp2.value === '90000' && price('a') === 98100, inp2.value + ' ' + price('a'));
  await save();
  ok('F9 ตอนพิมพ์ราคาค้าง: บันทึกด้วยราคาที่พิมพ์', saleCalls().length === 1 && unitPriceSent('a') === 90000, saleCalls().length && unitPriceSent('a'));
`);

// ── 3. โปรเปลี่ยน / ข้ามวัน / ตอนกดบันทึก / ล็อกตะกร้า ──
const T_CHANGE = page(`
  await login();
  ok('หน้าเปิดค้าง: ตั้งรอบโหลดโปรทุก 60 วินาที', MODE.intervals.some(i => i.name === 'posPromoTick' && i.ms === 60000));
  add('a');
  PR('pr1').is_enabled = false; await reload();
  ok('ปิดโปรหนึ่ง: ใช้ดีลที่ยังเหลือ (5% = 103,550)', price('a') === 103550, price('a'));
  PR('pr2').is_enabled = false; await reload();
  ok('ปิดโปรหมด: กลับเป็นราคาปกติเอง', price('a') === 109000 && !line('a').promo, price('a'));
  ok('แจ้งราคาเปลี่ยน: ชื่อรุ่น ราคาเดิม → ใหม่', note().includes('เครื่องเล่นทดสอบ A') && note().includes('฿98,100 → ฿109,000') && note().includes('กลับเป็นราคาปกติ'), note());
  ok('แถบราคาเปลี่ยนเป็นแดงตัวหนา + มี toast', redBold($('posPriceNote')) && toast().includes('ราคาในตะกร้าเปลี่ยน'), toast());
  $('posPriceNote').querySelector('button').click();
  ok('กดรับทราบ แถบหาย', note() === '' && posPriceHold === false);
  PR('pr1').is_enabled = true; await reload();
  ok('เปิดโปรกลับ: ของที่อยู่ในตะกร้าได้ราคาโปร และแจ้ง', price('a') === 98100 && note().includes('ราคาโปร โปรใหญ่ทดสอบ'), note());
  posPriceAck();
  P('a').sell_price = 100000; await loadAll(); await sleep(100);
  ok('ราคาปกติในฐานเปลี่ยน ราคาโปรคิดใหม่และแจ้ง', price('a') === 90000 && note().includes('฿90,000'), price('a') + ' ' + note());
  P('a').is_active = false; await loadAll(); await sleep(100);
  ok('รุ่นถูกติ๊กเลิกขาย: ถอนโปร กลับราคาปกติ', price('a') === 100000, price('a'));
  P('a').is_active = true; P('a').sell_price = 109000; await loadAll(); await sleep(100); posPriceAck();
  // ข้ามวัน
  reset(); add('n');
  const realToday = catToday;
  window.catToday = () => day(1);
  posPromoTick(); await sleep(60);
  ok('ข้ามวัน: โปรพรุ่งนี้เริ่มเอง (รอบโหลดเรียกเอง)', price('n') === 295 && note().includes('โปรพรุ่งนี้'), price('n'));
  window.catToday = () => day(31);
  posPromoTick(); await sleep(60);
  ok('ข้ามวัน: โปรหมดอายุกลับราคาปกติเอง', price('n') === 590, price('n'));
  window.catToday = () => day(30);
  await reload();
  ok('วันสุดท้ายของโปรยังได้ราคาโปร (นับรวมวันสิ้นสุด)', price('n') === 295, price('n'));
  window.catToday = realToday; await reload();
  ok('กลับมาวันนี้ ราคาปกติ', price('n') === 590, price('n'));
  P('n').sell_price = 650; await loadAll(); await sleep(150);
  ok('บรรทัดที่ไม่เคยมีโปรไม่ขยับตามราคาสินค้าที่เปลี่ยน (พฤติกรรมเดิม)', price('n') === 590 && note().indexOf('สายทดสอบ N: ฿590 → ฿650') === -1, price('n'));
  P('n').sell_price = 590; await loadAll(); await sleep(150);
  // ไม่โหลดเกินจำเป็น
  reset(); showSection('home'); await sleep(80);
  const c0 = CALLS.filter(c => c.table === 'promotions').length;
  await loadAll(); await sleep(150);
  ok('โหลดข้อมูลร้านใหม่ = โหลดโปรด้วย', CALLS.filter(c => c.table === 'promotions').length === c0 + 1);
  let before = CALLS.filter(c => c.table === 'promotions').length;
  posPromoTick(); await sleep(60);
  ok('ไม่ได้อยู่หน้าขายและตะกร้าว่าง: รอบโหลดไม่ยิง', CALLS.filter(c => c.table === 'promotions').length === before);
  add('n'); posPromoTick(); await sleep(60);
  ok('มีของในตะกร้า: รอบโหลดยิง', CALLS.filter(c => c.table === 'promotions').length === before + 1);
  reset(); before = CALLS.filter(c => c.table === 'promotions').length;
  showSection('pos'); await sleep(80);
  ok('เปิดหน้าขาย: โหลดโปรใหม่', CALLS.filter(c => c.table === 'promotions').length === before + 1);
  // กดบันทึกแล้วเพิ่งพบว่าโปรเปลี่ยน
  reset(); add('a'); $('discountInput').value = '100';
  PR('pr1').is_enabled = false; PR('pr2').is_enabled = false;
  await save();
  ok('โปรถูกปิดก่อนกดบันทึก: ไม่บันทึก', saleCalls().length === 0, saleCalls().length);
  ok('บอกว่ายังไม่ได้บันทึก และเห็นราคาใหม่', toast().includes('ยังไม่ได้บันทึก') && price('a') === 109000 && note().includes('฿109,000'), toast());
  ok('ตะกร้าไม่ล็อกค้าง ปุ่มกดได้', submittingSale === false && !$('saveSaleBtn').disabled && $('saveSaleBtn').textContent.includes('บันทึกการขาย'));
  await save();
  ok('กดอีกครั้ง บันทึกด้วยราคาที่เห็น', saleCalls().length === 1 && unitPriceSent('a') === 109000 && saleCalls()[0].args.p_discount === 100, JSON.stringify(saleCalls()[0] && saleCalls()[0].args));
  ok('บันทึกแล้วกล่องโปรและแถบแจ้งหาย', cart.length === 0 && $('posPromoBox').hidden && $('posPriceNote').hidden);
  // เปลี่ยนจากเบื้องหลังก่อนกดบันทึก (พนักงานอาจยังไม่เห็น)
  PR('pr1').is_enabled = true; PR('pr2').is_enabled = true; await reload();
  add('a'); PR('pr1').is_enabled = false; await reload();
  await save();
  ok('ราคาเปลี่ยนจากเบื้องหลัง: กดบันทึกครั้งแรกหยุดให้ตรวจ', saleCalls().length === 1 && toast().includes('ยังไม่ได้บันทึก'), saleCalls().length);
  await save();
  ok('ครั้งที่สองบันทึก', saleCalls().length === 2 && unitPriceSent('a') === 103550);
  PR('pr1').is_enabled = true; await reload();
  // ราคาที่เห็นคือราคาหลังเปลี่ยน แล้วเปลี่ยนกลับพอดีตอนกดบันทึก
  add('a'); PR('pr1').is_enabled = false; await reload();
  PR('pr1').is_enabled = true;
  await save();
  ok('เปลี่ยนกลับตอนกดบันทึก: ไม่บันทึกเงียบ บอกจากราคาที่เห็น', saleCalls().length === 2 && toast().includes('ยังไม่ได้บันทึก') && note().includes('฿103,550 → ฿98,100'), saleCalls().length + ' ' + note());
  reset();
  // โปรเปลี่ยนตอนกำลังพิมพ์ในตะกร้า แล้วกดบันทึกเลย (ช่องเสียโฟกัส → change → วาดตะกร้า) ต้องไม่บันทึกเงียบ
  add('a'); const q = rowEl('a').querySelector('.qty input'); q.focus(); q.select(); document.execCommand('insertText', false, '2');
  PR('pr1').is_enabled = false; PR('pr2').is_enabled = false; await reload();
  ok('กำลังพิมพ์จำนวน: ยังไม่ปรับราคา', price('a') === 98100 && line('a').qty === 1, price('a') + ' x' + line('a').qty);
  await save();
  ok('พิมพ์จำนวนค้างแล้วกดบันทึก: ราคาใหม่ไม่ถูกบันทึกเงียบ', saleCalls().length === 2 && toast().includes('ยังไม่ได้บันทึก') && price('a') === 109000 && line('a').qty === 2 && note().includes('฿109,000'), saleCalls().length + ' ' + price('a') + ' x' + line('a').qty);
  PR('pr1').is_enabled = true; PR('pr2').is_enabled = true; await reload(); reset();
  add('n'); window.catToday = () => day(1); changeQty(0, 1);
  await save();
  ok('ข้ามวันแล้วกดเพิ่มจำนวนก่อนมีรอบโหลด: กดบันทึกยังหยุดให้ตรวจ', saleCalls().length === 2 && toast().includes('ยังไม่ได้บันทึก') && price('n') === 295, saleCalls().length + ' ' + price('n'));
  window.catToday = realToday; await reload(); reset();
  add('a'); P('a').sell_price = 120000; await loadAll(); await sleep(150);
  await save();
  ok('ราคาสินค้าในฐานเปลี่ยน: กดบันทึกครั้งแรกหยุดให้ตรวจ', saleCalls().length === 2 && toast().includes('ยังไม่ได้บันทึก') && price('a') === 108000, saleCalls().length + ' ' + price('a'));
  P('a').sell_price = 109000; await loadAll(); await sleep(150); reset();
  // ปกติ: บันทึกครั้งเดียวด้วยราคาโปร
  add('a', 'g', 'n');
  await save();
  ok('โปรไม่เปลี่ยน: กดครั้งเดียวบันทึก ส่งราคาโปร', saleCalls().length === 3 && unitPriceSent('a') === 98100 && unitPriceSent('g') === 20000 && unitPriceSent('n') === 590, JSON.stringify(items()));
  ok('คำขอบันทึกไม่มีช่องใหม่', Object.keys(saleCalls()[2].args).sort().join() === 'p_customer_id,p_discount,p_items,p_note,p_payment_method' && items().every(i => Object.keys(i).sort().join() === 'product_id,qty,unit_price'), Object.keys(saleCalls()[2].args).join());
  // ล็อกตะกร้าระหว่างบันทึก
  add('a');
  let release; MODE.holdSale = new Promise(r => { release = r; });
  const saving = submitSale(); await sleep(150);
  PR('pr1').is_enabled = false; PR('pr2').is_enabled = false; await reload(); renderAll();
  ok('ระหว่างบันทึก โปรเปลี่ยนไม่แตะราคาในตะกร้า', submittingSale === true && price('a') === 98100 && note() === '', price('a'));
  btnIn('a', 'ใช้ราคาปกติ').click();
  ok('ระหว่างบันทึก กดสลับราคาไม่ได้', price('a') === 98100 && !line('a').priceHeld && toast().includes('กำลังบันทึกการขาย'), toast());
  release(); await saving; await sleep(150); if ($('successDialog').open) $('successDialog').close();
  ok('บันทึกสำเร็จด้วยราคาที่ส่งไป', unitPriceSent('a') === 98100 && cart.length === 0);
  MODE.holdSale = null;
`);

// ── 4. ราคาเซ็ต ──
const T_SET = page(`
  FAKE.promotions.push(promo('pr-set', 'โปรเซ็ตทดสอบ', -1, 10));
  FAKE.promotion_deals.push(deal('pr-set', 'set_price', ['c', 'd', 'e'], { set_price: 1500.01 }));
  await login();
  const sum = () => cents(price('c')) + cents(price('d')) + cents(price('e'));
  const regular = () => price('c') === 1000 && price('d') === 500 && price('e') === 333.33;
  add('c', 'd');
  ok('เซ็ตไม่ครบ: ราคาปกติ', price('c') === 1000 && price('d') === 500);
  ok('กล่องบอกว่ายังขาดรุ่นไหน', box().includes('ยังไม่ครบเซ็ต') && box().includes('เซ็ตทดสอบ E') && box().includes('฿1,500.01'), box());
  add('e');
  ok('ครบเซ็ต: ผลรวมตรงราคาเซ็ตถึงสตางค์', sum() === 150001, sum());
  ok('แบ่งตามสัดส่วนราคาปกติ (คลาดไม่เกิน 1 สตางค์)', ['c', 'd', 'e'].every(id => Math.abs(cents(price(id)) - 150001 * cents(P(id).sell_price) / 183333) < 1), [price('c'), price('d'), price('e')].join());
  ok('ทุกบรรทัดมีป้ายราคาเซ็ต + ราคาปกติ', ['c', 'd', 'e'].every(id => rowText(id).includes('(ราคาเซ็ต)') && rowText(id).includes('ราคาปกติ')));
  ok('บรรทัดที่อยู่ก่อนแล้วขยับราคา มีแจ้ง และไม่หยุดการบันทึก', note().includes('ราคาเซ็ต โปรเซ็ตทดสอบ') && posPriceHold === false, note());
  ok('กล่องบอกว่าใช้แล้ว 1 ชุด', box().includes('ใช้แล้ว 1 ชุด'), box());
  changeQty(cart.findIndex(c => c.product_id === 'c'), 1);
  ok('จำนวนไม่เท่ากัน: ไม่ใส่ราคาเซ็ต', regular(), [price('c'), price('d'), price('e')].join());
  ok('เตือนแดงตัวหนาที่บรรทัดและในกล่อง', redIn(rowEl('c'), 'จำนวนแต่ละรุ่นในเซ็ตไม่เท่ากัน') && redIn($('posPromoBox'), 'จำนวนไม่เท่ากัน'), rowText('c'));
  changeQty(cart.findIndex(c => c.product_id === 'd'), 1); changeQty(cart.findIndex(c => c.product_id === 'e'), 1);
  ok('จำนวนเท่ากัน 2 ชุด: ผลรวม = 2 × ราคาเซ็ต', cents(cartTotals().subtotal) === 300002 && box().includes('ใช้แล้ว 2 ชุด'), cartTotals().subtotal);
  await save();
  ok('บันทึก: ผลรวมที่ส่งตรงราคาเซ็ตถึงสตางค์', items().reduce((s, i) => s + i.qty * cents(i.unit_price), 0) === 300002 && items().every(i => cents(i.unit_price) / 100 === i.unit_price), JSON.stringify(items()));
  // เอาออกบางรุ่น
  add('c', 'd', 'e'); posPriceAck();
  removeFromCart(cart.findIndex(c => c.product_id === 'e'));
  ok('เอารุ่นหนึ่งออก: ที่เหลือกลับราคาปกติและแจ้ง', price('c') === 1000 && price('d') === 500 && note().includes('กลับเป็นราคาปกติ'), note());
  // พนักงานพิมพ์ราคาหนึ่งบรรทัดในเซ็ต
  reset(); add('c'); typePrice('c', '900'); add('d', 'e');
  ok('มีรายการพิมพ์ราคาเอง: ไม่ใส่ราคาเซ็ตบางส่วน', price('c') === 900 && price('d') === 500 && price('e') === 333.33, [price('c'), price('d'), price('e')].join());
  ok('เตือนที่บรรทัดอื่นในเซ็ต', redIn(rowEl('d'), 'มีรายการในเซ็ตที่ใช้ราคาที่กำหนดเอง'));
  btnIn('c', 'ใช้ราคาโปร').click();
  ok('กดใช้ราคาโปรคืน เซ็ตกลับมาครบ', sum() === 150001, sum());
  btnIn('d', 'ใช้ราคาปกติ').click();
  ok('กดราคาปกติรุ่นเดียว: รุ่นอื่นในเซ็ตกลับราคาปกติ', regular(), [price('c'), price('d'), price('e')].join());
  typePrice('c', '700'); btnIn('d', 'ใช้ราคาโปร').click();
  ok('ปุ่มของบรรทัดหนึ่งไม่ทับราคาที่พิมพ์ของอีกบรรทัด', price('c') === 700 && price('d') === 500, price('c'));
  // ลด % ถูกกว่าเซ็ต
  reset(); FAKE.promotion_deals.push(deal('pr-set', 'percent', ['c'], { percent: 60 })); await reload();
  add('c', 'd', 'e');
  ok('ซื้อแยกถูกกว่าราคาเซ็ต: ใช้ลด % ไม่ซ้อน', price('c') === 400 && price('d') === 500 && price('e') === 333.33 && box().includes('ไม่ใช้ราคาเซ็ต'), price('c'));
  FAKE.promotion_deals.pop(); FAKE.promotion_deals.push(deal('pr-set', 'percent', ['c'], { percent: 5 })); await reload();
  ok('เซ็ตถูกกว่าลด %: ใช้เซ็ต', sum() === 150001, sum());
  PR('pr-set').is_enabled = false; await reload();
  ok('ปิดโปรเซ็ต: กลับราคาปกติ', regular() && note() !== '', price('c'));
  // เซ็ตซ้อนรุ่นกัน
  reset(); FAKE.promotion_deals.pop();
  FAKE.promotions.push(promo('pr-two', 'โปรสองเซ็ต', -1, 10));
  FAKE.promotion_deals.push(deal('pr-two', 'set_price', ['c', 'd'], { set_price: 1400 }), deal('pr-two', 'set_price', ['d', 'e'], { set_price: 600 }));
  await reload(); add('c', 'd', 'e');
  ok('เซ็ตซ้อนรุ่น: ใช้เซ็ตที่ประหยัดกว่าอันเดียว', price('c') === 1000 && cents(price('d')) + cents(price('e')) === 60000, [price('c'), price('d'), price('e')].join());
  ok('กล่องบอกว่าอีกเซ็ตใช้ไม่ได้', box().includes('ใช้กับเซ็ตอื่นแล้ว'), box());
  PR('pr-two').is_enabled = false; FAKE.promotion_deals.splice(-2, 2); FAKE.promotion_deals.push(deal('pr-set', 'percent', ['c'], { percent: 5 }));
  // ราคาเซ็ตแพงกว่าราคาปกติรวม (ราคาปกติถูกลดภายหลัง) = พัก
  reset(); FAKE.promotion_deals.pop(); PR('pr-set').is_enabled = true; P('c').sell_price = 100; P('d').sell_price = 100; await loadAll(); await sleep(150);
  add('c', 'd', 'e');
  ok('ราคาเซ็ตไม่ต่ำกว่าราคาปกติรวม: ไม่ใช้', price('c') === 100 && price('d') === 100 && price('e') === 333.33, price('c'));
  // ตัวแบ่งสตางค์: สุ่มหลายชุด
  let bad = '', seed = 7;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 3000 && !bad; t++) {
    const regs = Array.from({ length: 2 + rnd(5) }, () => 1 + rnd(t % 2 ? 100000000 : 1000));
    const total = regs.reduce((a, b) => a + b, 0), setC = 1 + rnd(total - 1 || 1);
    const got = posSetSplit(setC, regs);
    if (got.reduce((a, b) => a + b, 0) !== setC || got.some((c, i) => !Number.isInteger(c) || c < 0 || c > regs[i] || Math.abs(c - setC * regs[i] / total) >= 1.001)) bad = setC + ' ' + regs + ' → ' + got;
  }
  ok('แบ่งราคาเซ็ต 3,000 ชุดสุ่ม: ผลรวมตรง ไม่เกินราคาปกติ ตามสัดส่วน', !bad, bad);
  ok('ตัวเลขใหญ่ระดับ numeric(12,2) ยังตรง', posSetSplit(99999999999, [60000000000, 60000000000, 1]).reduce((a, b) => a + b, 0) === 99999999999);
  ok('เศษเท่ากันแจกตามลำดับรุ่น', posSetSplit(100, [1, 1, 1]).join() === '34,33,33', posSetSplit(100, [1, 1, 1]).join());
  ok('เศษมากสุดได้ก่อน', posSetSplit(10, [1, 2]).join() === '3,7', posSetSplit(10, [1, 2]).join());
`);

// ── 5. โหลดโปรไม่ได้ · ออกจากระบบ ──
const T_FAIL = page(`
  MODE.fail.promotions = true;
  await login();
  ok('โหลดโปรไม่ได้: แถบเตือนแดงตัวหนา บอกให้ตรวจราคาเอง', warn().includes('โหลดโปรโมชันไม่ได้') && warn().includes('ตรวจราคาเอง') && redBold($('posPromoWarn')), warn());
  add('a');
  ok('ขายได้ตามปกติด้วยราคาปกติ', price('a') === 109000 && $('posPromoBox').hidden);
  await save();
  ok('บันทึกการขายได้ทันที (ไม่บล็อก)', saleCalls().length === 1 && unitPriceSent('a') === 109000, toast());
  MODE.fail.promotions = false;
  $('posPromoWarn').querySelector('button').click(); await sleep(80);
  ok('กดลองโหลดใหม่สำเร็จ แถบหาย', warn() === '');
  add('a');
  ok('ได้ราคาโปรหลังโหลดได้', price('a') === 98100);
  MODE.fail.promotion_deals = true; await reload();
  ok('ดีลโหลดไม่ได้ทีหลัง: ราคาที่ใส่ไว้คงอยู่ + เตือนว่าใช้ข้อมูลเมื่อกี่โมง', price('a') === 98100 && /ใช้ข้อมูลที่โหลดไว้เมื่อ \\d\\d:\\d\\d/.test(warn()), warn());
  await save();
  ok('ยังบันทึกได้', saleCalls().length === 2 && unitPriceSent('a') === 98100);
  // โหลดไม่ได้แต่ข้ามวัน: โปรหมดอายุยังถูกถอนจากข้อมูลที่มี
  add('a');
  window.catToday = () => day(25); await reload();
  ok('โหลดไม่ได้และข้ามวัน: โปรหมดอายุถูกถอนอยู่ดี', price('a') === 109000, price('a'));
  window.catToday = () => day(0); MODE.fail.promotion_deals = false; await reload(); reset();
  // ค้างไม่ตอบ
  MODE.hang.promotions = true;
  add('a');
  const t0 = Date.now(); await Promise.race([save(), sleep(7000)]);
  ok('โหลดโปรค้าง: รอไม่เกินราว 4 วินาทีแล้วบันทึกได้', saleCalls().length === 3 && Date.now() - t0 < 6000 && warn() !== '', (Date.now() - t0) + ' ' + saleCalls().length);
  MODE.hang.promotions = false; await reload();
  // ออกจากระบบ: เนื้อหาภายในต้องไม่ค้าง
  add('a', 'g'); P('a').sell_price = 110000; await loadAll(); await sleep(150);
  ok('ก่อนออกจากระบบมีกล่องและแถบ', box().includes('เก็บหลักฐานไว้เคลม') && note() !== '');
  const kept = price('a');
  await db.auth.signOut(); await sleep(150);
  ok('ออกจากระบบ: ไม่เหลือเงื่อนไข/ที่มาภายในในหน้า', !$('sec-pos').textContent.includes('เก็บหลักฐานไว้เคลม') && !$('sec-pos').textContent.includes('แถมกระเป๋าทดสอบ') && $('posPromoBox').hidden && $('posPriceNote').hidden && $('posPromoWarn').hidden);
  renderCart(); renderAll();
  ok('ตะกร้าและราคาคงเดิม (วาดใหม่ตอนยังไม่ล็อกอินก็ไม่เปลี่ยน)', price('a') === kept, price('a') + ' ' + kept);
  const n = CALLS.filter(c => c.table === 'promotions').length; posPromoTick(); await sleep(60);
  ok('ยังไม่ล็อกอิน: ไม่โหลดโปร', CALLS.filter(c => c.table === 'promotions').length === n);
  await login();
  ok('เข้าใหม่: กล่องกลับมา', box().includes('เก็บหลักฐานไว้เคลม') && price('a') === 99000, price('a'));
  // ผลที่มาช้าหลังออกจากระบบถูกทิ้ง
  let release; MODE.gate = new Promise(r => { release = r; });
  const late = posPromoLoad(); await db.auth.signOut(); await sleep(150); release(); await late; await sleep(80); MODE.gate = null;
  ok('ผลโหลดที่มาหลังออกจากระบบถูกทิ้ง', posPromo.loaded === false && $('posPromoBox').hidden);
`);

const PHONE = page(`
  await login();
  add('a', 'g'); typePrice('a', '100000'); add('b');
  PR('pr2').is_enabled = false; await reload(); await sleep(200);
  ok('iPhone: หน้าขายไม่ล้นจอ', document.documentElement.scrollWidth <= innerWidth + 1 && $('sec-pos').scrollWidth <= $('sec-pos').clientWidth + 1, document.documentElement.scrollWidth);
  const tooSmall = Array.from($('sec-pos').querySelectorAll('button, summary')).filter(e => e.offsetParent !== null).map(e => ({ t: e.textContent.trim().slice(0, 20), h: e.getBoundingClientRect().height })).filter(x => x.h < 43.5);
  ok('iPhone: ปุ่มและหัวกล่องโปรสูง ≥ 44px', tooSmall.length === 0, JSON.stringify(tooSmall));
  ok('iPhone: ตัวหนังสือ ≥ 14px', smallText($('sec-pos')).length === 0, smallText($('sec-pos')).join());
`);

const PAGES = [['1 ใส่โปร', T_APPLY], ['2 พนักงานเลือกราคา', T_CHOICE], ['3 โปรเปลี่ยน/บันทึก', T_CHANGE], ['4 ราคาเซ็ต', T_SET], ['5 โหลดไม่ได้', T_FAIL]];
const only = process.env.POS_ONLY ? new RegExp(process.env.POS_ONLY) : null;
let allOk = true;
for (const [name, tests] of PAGES) {
  if (only && !only.test(name)) continue;
  console.log('\n— ' + name);
  const r = runPage({ root, file: 'desk.html', mock: MOCK, tests });
  if (!r.ok) allOk = false;
}
if (!only || only.test('6 มือถือ')) {
  console.log('\n— 6 มือถือ');
  const r = await runCdpPage({ root, file: 'desk.html', mock: MOCK, tests: PHONE, width: 390, height: 844 });
  if (!r.ok) allOk = false;
}
if (process.env.POS_SHOTS) {
  const SHOTS = page(`
  FAKE.promotions[0] = promo('pr1', 'โปรตัวอย่าง (ข้อมูลสมมติ)', -1, 20, { conditions: ['เงื่อนไขตัวอย่าง: ซื้อเครื่องที่ร่วมรายการรับกระเป๋าตัวอย่าง', 'ของแถมมีจำนวนจำกัด (ข้อความสมมติ)'],
    source_note: 'ที่มาภายใน (สมมติ): แถมกระเป๋า — เก็บเลขซีเรียลและวันที่ซื้อไว้เคลมกับผู้นำเข้า' });
  FAKE.promotions[1].name = 'โปรซ้อนตัวอย่าง';
  FAKE.promotion_deals[3].gift_item = 'กระเป๋าตัวอย่าง';
  await login();
  const shot = n => new Promise(r => { window.__shot = r; console.log('[SHOT] ' + n); });
  const wait = async () => { await sleep(300); $('toast').classList.remove('show'); await sleep(300); };
  add('a', 'g', 'n'); await wait(); await shot('pospromo-1-cart.png');
  btnIn('a', 'ใช้ราคาปกติ').click(); add('f'); PR('pr1').is_enabled = false; await reload(); await wait(); await shot('pospromo-2-price-changed.png');
  PR('pr1').is_enabled = true; MODE.fail.promotions = true; await reload(); posPriceAck(); await wait(); await shot('pospromo-3-load-failed.png');
  MODE.fail.promotions = false;
  FAKE.promotions.push(promo('pr-set', 'โปรเซ็ตตัวอย่าง', -1, 10));
  FAKE.promotion_deals.push(deal('pr-set', 'set_price', ['c', 'd'], { set_price: 1200 }));
  await reload(); reset(); add('c', 'd', 'c'); await wait(); await shot('pospromo-4-set-qty-mismatch.png');
  ok('ถ่ายภาพครบ', true);
`);
  const r = await runCdpPage({ root, file: 'desk.html', mock: MOCK, tests: SHOTS, width: 1440, height: 1100, coarse: false, shotDir: process.env.POS_SHOTS });
  if (!r.ok) allOk = false;
}
console.log(allOk ? '\nผ่านทั้งหมด' : '\nมีข้อที่ไม่ผ่าน');
process.exit(allOk ? 0 : 1);
