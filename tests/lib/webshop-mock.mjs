/**
 * ฐานปลอมของร้านออนไลน์ (migration 086 + 088 + 089) สำหรับ desk-webshop.mjs — จำลองสิทธิ์และกติกาของฟังก์ชันเท่าที่หน้าจอพึ่ง
 * เลือกคอลัมน์ที่ไม่มีจริง (เช่น parcel_size ที่ 088 ลบแล้ว) = error 42703 เหมือนฐานจริง
 * ข้อมูลทั้งหมดเป็นข้อมูลสมมติ (ชื่อ/เบอร์/บัญชีไม่ใช่ของจริง)
 *   cfg = { role: 'owner'|'admin'|'staff', xss: true|false, no086: true|false }
 */
export const mockFor = cfg => `<script>
const CFG = ${JSON.stringify(cfg)};
const CALLS = [];
const MODE = { role: CFG.role, hold: null, holdTable: null, fail: {}, uploadFail: false };
const NOW0 = Date.now();
const iso = min => new Date(NOW0 + min * 60000).toISOString();
const X = (tag) => CFG.xss ? '<img id="xss_' + tag + '" src=x onerror="window.__xss=\\'' + tag + '\\'">' : '';
const P = [
  { id: 'p-flx', sku: 'DDJ-FLX4', name: 'AlphaTheta DDJ-FLX4' + X('pname'), brand: 'AlphaTheta', category: 'controller', sell_price: 11900, cost_price: 0, is_active: true, stocked: true, reorder_point: 1 },
  { id: 'p-cdj', sku: 'CDJ-3000', name: 'Pioneer DJ CDJ-3000', brand: 'Pioneer DJ', category: 'player', sell_price: 89900, cost_price: 0, is_active: true, stocked: true, reorder_point: 1 },
  { id: 'p-cab', sku: 'NEO-A', name: 'NEO by OYAIDE d+ Class A', brand: 'NEO by OYAIDE', category: 'cable', sell_price: 1500, cost_price: 0, is_active: true, stocked: true, reorder_point: 1 },
];
const line = (pid, qty, price) => { const p = P.find(x => x.id === pid); return { product_id: pid, sku: p.sku, name: p.name, qty, unit_price: price, line_total: qty * price }; };
// กล่องพัสดุแบบที่ web_shop_calc เก็บใน web_orders.ship_boxes
const box = (no, kind, lines, o) => Object.assign({ no, kind, items: lines.map(l => ({ product_id: l.product_id, sku: l.sku + X('boxsku'), name: l.name + X('boxitem'), qty: l.qty })),
  weight_kg: 0.6, size_cm: null, rate_kg: 3, rate_cm: 60, fee: 140, value: lines.reduce((s, l) => s + l.line_total, 0), insurance: 10 }, o || {});
function order(no, status, extra) {
  const o = Object.assign({ id: 'o' + no, order_no: 'W-TEST-' + String(no).padStart(4, '0'), status, pay_method: 'qr', delivery: 'ship',
    buyer_name: 'ลูกค้าสมมติ ' + no + X('name' + no), buyer_phone: '0800000' + String(100 + no), ship_address: '99/9 ถนนสมมติ แขวงทดสอบ เขตตัวอย่าง 10000' + X('addr' + no),
    ship_province: 'เชียงใหม่' + X('prov' + no), ship_zone: 'upc', ship_boxes: null,
    subtotal: 0, ship_fee: 0, total: 0, expires_at: iso(60), is_test: false, paid_at: null, paid_amount: null, sale_id: null, void_sale_id: null, status_before_void: null,
    tracking_no: null, shipped_at: null, completed_at: null, cancelled_at: null, cancel_reason: null, pii_purged_at: null, created_at: iso(-100 + no),
    token_hash: 'SECRET-TOKEN-HASH', client_key: 'SECRET-CLIENT-KEY', web_order_items: [line('p-cab', 2, 1500)] }, extra || {});
  if (o.delivery === 'pickup') Object.assign(o, { ship_province: null, ship_zone: null, ship_boxes: [] });
  else if (!o.ship_boxes) o.ship_boxes = [box(1, 'combo', o.web_order_items)];
  o.subtotal = o.web_order_items.reduce((s, i) => s + i.line_total, 0);
  o.ship_fee = o.ship_boxes.reduce((s, b) => s + b.fee + b.insurance, 0); o.total = o.subtotal + o.ship_fee;
  if (o.paid_at && o.paid_amount === null) o.paid_amount = o.total;
  return o;
}
const cdj1 = line('p-cdj', 1, 89900), cab1 = line('p-cab', 1, 1500);
const big = no => box(no, 'single', [cdj1], { weight_kg: 8, size_cm: 110, rate_kg: 13, rate_cm: 120, fee: 180, insurance: 180 });
const paid = { paid_at: iso(-30) };
const FAKE = {
  admins: [{ id: 'u1', full_name: 'คนทดสอบ', role: CFG.role, is_active: true }],
  products: P,
  product_stock_levels: [{ product_id: 'p-flx', current_qty: 3 }, { product_id: 'p-cdj', current_qty: 2 }, { product_id: 'p-cab', current_qty: 5 }],
  product_units: [
    { id: 'un1', product_id: 'p-cdj', serial_no: 'TESTSN0001', status: 'in_stock' },
    { id: 'un2', product_id: 'p-cdj', serial_no: 'TESTSN0002', status: 'in_stock' },
    { id: 'un3', product_id: 'p-cdj', serial_no: 'TESTSN0003', status: 'sold' },
  ],
  web_orders: [
    order(1, 'pending'),
    order(2, 'pending', { expires_at: iso(-5) }),
    order(3, 'paid', Object.assign({ web_order_items: [line('p-cdj', 2, 89900), line('p-cab', 1, 1500)],
      ship_boxes: [big(1), big(2), box(3, 'single', [cab1], { weight_kg: 0.3, size_cm: 30, rate_kg: 1, rate_cm: 40, fee: 40, insurance: 0 })] }, paid)),
    order(4, 'paid', Object.assign({ delivery: 'pickup', ship_address: null, pay_method: 'beam', web_order_items: [line('p-cab', 1, 1500)] }, paid)),
    order(5, 'review', Object.assign({ paid_amount: 10 }, paid)),
    order(6, 'cancelled', Object.assign({ cancelled_at: iso(-10), cancel_reason: 'ลูกค้าขอยกเลิก' + X('reason') }, paid)),
    order(7, 'shipped', Object.assign({ sale_id: 's7', tracking_no: 'TRACK' + X('track'), shipped_at: iso(-20) }, paid)),
    order(8, 'review', Object.assign({ void_sale_id: 's8', status_before_void: 'shipped', shipped_at: iso(-200), web_order_items: [line('p-cdj', 1, 89900)] }, paid)),
    order(9, 'paid', Object.assign({ is_test: true }, paid)),
    order(10, 'cancelled', { cancelled_at: iso(-10), cancel_reason: 'หมดเวลา' }),
    order(11, 'completed', Object.assign({ pii_purged_at: iso(-1), buyer_name: null, buyer_phone: null, ship_address: null, ship_province: null, sale_id: 's11', completed_at: iso(-1) }, paid)),
  ],
  web_order_events: [
    { id: 1, order_id: 'o1', at: iso(-99), kind: 'create', note: null, admins: null },
    { id: 2, order_id: 'o4', at: iso(-20), kind: 'beam_extra', note: 'แจ้งจ่ายเพิ่ม' + X('note'), admins: null },
  ],
  web_payment_events: [{ id: 1, order_id: 'o5', provider: 'qr', amount: 10, matched: false, received_at: iso(-30), admins: { full_name: 'ผู้ดูแลสมมติ' + X('admin') } }],
  web_order_refunds: [],
  sales: [{ id: 's7', sale_no: 'S000007', total: 3000, status: 'completed' }, { id: 's8', sale_no: 'S000008', total: 89900, status: 'void' }],
  web_shop_items: [
    { product_id: 'p-cab', enabled: true, ship_kg: 0.3, ship_cm: 30, combinable: true, keep_qty: 1 },
    { product_id: 'p-cdj', enabled: true, ship_kg: 8, ship_cm: 110, combinable: false, keep_qty: 0 },
  ],
  web_shop_settings: [{ id: true, shop_open: false, qr_on: false, beam_on: true, qr_minutes: 60, beam_minutes: null,
    beam_min_total: null, beam_terms: [3, 6], max_qty_per_item: 5, max_pending_per_phone: 2, max_pending_per_client: 3, pii_days: 90,
    combo_max_items: 5, combo_max_kg: 3, combo_max_cm: 60, ins_free_upto: 2000, ins_t1_upto: 50000, ins_t1_per: 5000, ins_t1_fee: 10, ins_t2_upto: 100000, ins_t2_per: 10000, ins_t2_fee: 20,
    bank_name: null, bank_account_no: null, bank_account_name: null, qr_mode: 'none', promptpay_id: null, qr_image_path: null }],
  web_ship_rates: [[1, 40, 30, 40], [2, 50, 35, 45], [3, 60, 40, 50], [13, 120, 155, 180], [30, 205, 475, 535]].map(([max_kg, max_cm, bkk, upc]) => ({ max_kg, max_cm, bkk, upc })),
  v_daily_income: [
    { ref_id: 'i1', kind: 'manual', source: 'ค่าจัดส่ง', detail: 'ค่าจัดส่ง ออเดอร์เว็บ W-TEST-0007', payment_method: 'ผ่อน Beam', amount: 150, occurred_at: iso(-20) },
    { ref_id: 'i2', kind: 'manual', source: 'อื่นๆ', detail: 'รายรับกรอกมือ', payment_method: 'โอน', amount: 100, occurred_at: iso(-19) },
    { ref_id: 's7', kind: 'sale', source: 'ขายหน้าร้าน', detail: 'S000007', payment_method: 'ผ่อน Beam', amount: 3000, occurred_at: iso(-18) },
  ],
};
// ออเดอร์ที่มีเงินเข้าทุกใบต้องมีแถวเงินเข้า (view ของ 089 พึ่งตารางนี้)
FAKE.web_orders.filter(o => o.paid_at && o.id !== 'o5').forEach((o, i) => FAKE.web_payment_events.push({ id: i + 2, order_id: o.id, provider: o.pay_method, amount: o.paid_amount, matched: true, received_at: o.paid_at, admins: null }));
// view web_order_refund_due (089): ยกเลิก · มีเงินเข้า · เงินก้อนล่าสุดยังไม่มีรายการคืน
const lastPay = id => Math.max(0, ...FAKE.web_payment_events.filter(e => e.order_id === id).map(e => e.id));
const refundsOf = id => FAKE.web_order_refunds.filter(r => r.order_id === id);
Object.defineProperty(FAKE, 'web_order_refund_due', { get: () => FAKE.web_orders
  .filter(o => o.status === 'cancelled' && o.paid_amount > 0 && lastPay(o.id) && !refundsOf(o.id).some(r => r.upto_payment_id >= lastPay(o.id)))
  .map(o => ({ order_id: o.id, order_no: o.order_no, paid_amount: o.paid_amount, cancelled_at: o.cancelled_at, cancel_reason: o.cancel_reason, refunded_before: refundsOf(o.id).length })) });
const FILES = {};                       // ถัง web-shop-qr
const clone = o => o === undefined ? o : JSON.parse(JSON.stringify(o));
const NO086 = { data: null, error: { code: '42P01', message: 'relation "web_orders" does not exist' } };
const SCHEMA = {                        // คอลัมน์จริงหลัง 089
  web_order_refunds: 'id order_id upto_payment_id amount note admin_id refunded_at',
  web_order_refund_due: 'order_id order_no paid_amount cancelled_at cancel_reason refunded_before',
  web_shop_items: 'product_id enabled keep_qty ship_kg ship_cm combinable updated_by updated_at',
  web_ship_rates: 'max_kg max_cm bkk upc',
  web_order_items: 'order_id product_id sku name qty unit_price line_total',
  web_orders: 'id order_no token_hash status pay_method delivery buyer_name buyer_phone ship_address client_key subtotal ship_fee total expires_at is_test terms_accepted_at paid_at paid_amount sale_id ship_income_id void_sale_id status_before_void tracking_no shipped_at completed_at cancelled_at cancel_reason pii_purged_at created_at updated_at ship_province ship_zone ship_boxes',
};
function badColumn(table, cols) {
  if (!SCHEMA[table] || cols === '*') return null;
  const nested = [];
  const top = cols.replace(/(?:\\w+:)?(\\w+)\\(([^)]*)\\)/g, (m, t, c) => { if (SCHEMA[t]) nested.push([t, c]); return ''; });
  for (const [t, list] of [[table, top], ...nested]) for (const c of list.split(',').map(x => x.trim()).filter(x => x && x !== '*')) if (!SCHEMA[t].split(' ').includes(c)) return t + '.' + c;
  return null;
}
function builder(table) {
  const q = { _eq: {}, _in: {}, _cols: '*', _write: null };
  const match = () => (FAKE[table] || []).filter(r => Object.keys(q._eq).every(c => r[c] === q._eq[c]) && Object.keys(q._in).every(c => q._in[c].includes(r[c])));
  const exec = async single => {
    const role = MODE.role;                                  // ตัดสิน/ถ่ายสำเนา ณ ตอนส่งคำขอ
    const snap = match().map(clone);
    if (/^web_/.test(table)) CALLS.push({ op: 'select', table, cols: q._cols });
    if (MODE.hold && MODE.holdTable === table) await MODE.hold;
    if (CFG.no086 && /^web_(shop|order|payment|ship)/.test(table)) return NO086;
    const bad = badColumn(table, q._cols);
    if (bad) return { data: null, error: { code: '42703', message: 'column ' + bad + ' does not exist' } };
    if (MODE.fail[table]) return { data: null, error: { message: MODE.fail[table] } };
    if (MODE.failIn === table && Object.keys(q._in).length) return { data: null, error: { message: 'โหลดเพิ่มไม่ได้' } };
    if (q._write) { CALLS.push({ op: 'write', table, how: q._write }); return { data: null, error: { code: '42501', message: 'permission denied' } }; }
    let out = snap;
    if (table === 'web_orders' && MODE.orderCap && !Object.keys(q._in).length) out = out.slice(0, MODE.orderCap);   // จำลอง limit ของรายการล่าสุด
    if (/^web_/.test(table) && role === null) out = [];
    if (table === 'web_orders') out = out.map(o => { if (q._cols === '*') return o; const c = Object.assign({}, o); ['token_hash', 'client_key'].forEach(k => { if (!new RegExp('\\\\b' + k + '\\\\b').test(q._cols)) delete c[k]; }); return c; });
    return single ? { data: out[0] || null, error: null } : { data: out, error: null, count: out.length };
  };
  Object.assign(q, {
    select(c) { if (c) q._cols = c; return q; }, eq(c, v) { q._eq[c] = v; return q; }, in(c, v) { q._in[c] = v; return q; },
    is() { return q; }, contains() { return q; }, order() { return q; }, gte() { return q; }, lt() { return q; }, lte() { return q; }, gt() { return q; }, neq() { return q; }, not() { return q; },
    limit() { return q; }, range() { return q; }, or() { return q; }, ilike() { return q; },
    single() { return exec(true); }, maybeSingle() { return exec(true); }, then(res, rej) { return exec(false).then(res, rej); },
    insert() { q._write = 'insert'; return q; }, update() { q._write = 'update'; return q; }, upsert() { q._write = 'upsert'; return q; }, delete() { q._write = 'delete'; return q; },
  });
  return q;
}
const find = id => FAKE.web_orders.find(o => o.id === id);
const no = (reason, extra) => ({ data: Object.assign({ ok: false, reason }, extra || {}), error: null });
const yes = extra => ({ data: Object.assign({ ok: true }, extra || {}), error: null });
let evSeq = 100;
const ev = (o, kind, note) => FAKE.web_order_events.push({ id: ++evSeq, order_id: o.id, at: new Date().toISOString(), kind, note: note || null, admins: { full_name: 'คนทดสอบ' } });
async function rpcImpl(name, args) {
  if (!/^web_(order|shop|ship)_|^create_sale/.test(name)) return { data: null, error: null };
  CALLS.push({ op: 'rpc', name, args: clone(args) });
  const role = MODE.role, mgr = role === 'owner' || role === 'admin', a = clone(args) || {};
  if (MODE.hold && MODE.holdTable === name) await MODE.hold;
  await new Promise(r => setTimeout(r, 30));
  if (MODE.fail[name]) return { data: null, error: { code: 'P0001', message: MODE.fail[name] } };
  if (name === 'create_sale') return { data: 'newsale', error: null };
  if (name === 'web_order_confirm_payment') {
    if (!mgr) return no('forbidden');
    const o = find(a.p_order); if (!o) return no('not_found');
    if (['paid', 'shipped', 'completed'].includes(o.status)) return no('already_paid');
    if (o.void_sale_id && o.status === 'review') return no('bill_voided');
    let next;
    if (o.status === 'review') { if (a.p_amount !== o.total) return no('bad_amount'); next = 'paid'; }
    else next = o.status === 'pending' && Date.parse(o.expires_at) > Date.now() && a.p_amount === o.total ? 'paid' : 'review';
    FAKE.web_payment_events.push({ id: ++evSeq, order_id: o.id, provider: 'qr', amount: a.p_amount, matched: a.p_amount === o.total, received_at: new Date().toISOString(), admins: null });
    o.status = next; o.paid_at = o.paid_at || new Date().toISOString(); o.paid_amount = a.p_amount; ev(o, 'confirm_payment', a.p_note);
    return yes({ status: next });
  }
  if (name === 'web_order_cancel') {
    if (!mgr) return no('forbidden');
    if (!a.p_reason || !a.p_reason.trim()) return no('reason_required');
    const o = find(a.p_order); if (!['pending', 'expired', 'review', 'paid'].includes(o.status)) return no('bad_status');
    const due = !!o.paid_at; o.status = 'cancelled'; o.cancel_reason = a.p_reason; o.cancelled_at = new Date().toISOString(); ev(o, 'cancel', a.p_reason);
    return yes({ status: 'cancelled', refund_due: due });
  }
  if (name === 'web_order_refund') {
    if (!mgr) return no('forbidden');
    const note = String(a.p_note || '').trim();
    if (!note || note.length > 300) return no('note_required');
    if (!(a.p_amount > 0) || Math.round(a.p_amount * 100) / 100 !== a.p_amount) return no('bad_amount');
    const o = find(a.p_order); if (!o) return no('not_found');
    if (o.status !== 'cancelled') return no('bad_status', { status: o.status });
    const pay = lastPay(o.id); if (!pay || !(o.paid_amount > 0)) return no('nothing_to_refund');
    const old = refundsOf(o.id).filter(r => r.upto_payment_id >= pay).pop();
    if (old) return no('already_refunded', { refund_id: old.id, amount: old.amount, refunded_at: old.refunded_at });
    if (a.p_amount > o.paid_amount) return no('bad_amount', { max: o.paid_amount });
    const r = { id: ++evSeq, order_id: o.id, upto_payment_id: pay, amount: a.p_amount, note, admin_id: 'u1', refunded_at: new Date().toISOString(), admins: { full_name: 'คนทดสอบ' } };
    FAKE.web_order_refunds.push(r); ev(o, 'refund', 'คืนเงิน ' + a.p_amount + ' บาท · ' + note);
    return yes({ refund_id: r.id });
  }
  if (name === 'web_order_ship') {
    const o = find(a.p_order); if (o.status !== 'paid' || o.sale_id) return no('bad_status');
    if (o.is_test && role !== 'owner') return no('owner_only');
    if (o.delivery === 'ship' && !a.p_tracking) return no('tracking_required');
    for (const i of o.web_order_items) if (FAKE.product_units.some(u => u.product_id === i.product_id) && (!a.p_units || !a.p_units[i.product_id] || a.p_units[i.product_id].length !== i.qty)) return no('units_required', { product_id: i.product_id });
    o.status = 'shipped'; o.sale_id = 'snew' + o.id; o.tracking_no = a.p_tracking; o.shipped_at = new Date().toISOString();
    FAKE.sales.push({ id: o.sale_id, sale_no: 'S99' + o.id, total: o.subtotal, status: 'completed' }); ev(o, 'ship', a.p_tracking);
    Object.values(a.p_units || {}).flat().forEach(id => { FAKE.product_units.find(u => u.id === id).status = 'sold'; });
    return yes({ status: 'shipped', sale_id: o.sale_id });
  }
  if (name === 'web_order_complete') { const o = find(a.p_order); if (o.status !== 'shipped') return no('bad_status'); o.status = 'completed'; ev(o, 'complete'); return yes({ status: 'completed' }); }
  if (name === 'create_sale_replacing_void') {
    if (!mgr) return { data: null, error: { code: 'P0001', message: 'ลงบิลแทนบิลที่ยกเลิกได้เฉพาะผู้จัดการหรือเจ้าของร้าน' } };
    const o = FAKE.web_orders.find(x => x.void_sale_id === a.p_void_sale_id);
    if (!o) return { data: null, error: { message: 'บิลนี้ถูกลงแทนไปแล้ว' } };
    o.status = o.status_before_void; o.sale_id = 'srep'; o.void_sale_id = null; ev(o, 'bill_replaced');
    return { data: 'srep', error: null };
  }
  const covers = (rates, s) => rates.some(r => r.max_kg >= s.combo_max_kg && r.max_cm >= s.combo_max_cm);
  if (name === 'web_shop_item_set') {
    if (!mgr) return no('forbidden');
    if (Object.keys(a).sort().join() !== 'p_combinable,p_enabled,p_keep_qty,p_product,p_ship_cm,p_ship_kg') return { data: null, error: { code: 'PGRST202', message: 'Could not find the function web_shop_item_set' } };
    if ((a.p_ship_kg === null) !== (a.p_ship_cm === null)) return no('bad_size');
    const s = FAKE.web_shop_settings[0];
    if (a.p_combinable && (a.p_ship_kg === null || a.p_ship_kg > s.combo_max_kg || a.p_ship_cm > s.combo_max_cm)) return no('too_big_to_combine', { combo_max_kg: s.combo_max_kg, combo_max_cm: s.combo_max_cm });
    let r = FAKE.web_shop_items.find(x => x.product_id === a.p_product);
    if (!r) FAKE.web_shop_items.push(r = { product_id: a.p_product });
    Object.assign(r, { enabled: a.p_enabled, ship_kg: a.p_ship_kg, ship_cm: a.p_ship_cm, combinable: a.p_combinable, keep_qty: a.p_keep_qty });
    return yes();
  }
  if (name === 'web_ship_rates_set') {
    if (!mgr) return no('forbidden');
    const l = a.p_rates;
    if (!Array.isArray(l) || l.length < 1 || l.length > 60 || l.some(r => Object.keys(r).sort().join() !== 'bkk,max_cm,max_kg,upc' || Object.values(r).some(v => typeof v !== 'number' || !(v > 0)))) return no('bad_rates');
    const sorted = l.slice().sort((x, y) => x.max_kg - y.max_kg);
    if (sorted.some((r, i) => i && (r.max_kg === sorted[i - 1].max_kg || r.max_cm <= sorted[i - 1].max_cm))) return no('bad_rates');
    if (!covers(sorted, FAKE.web_shop_settings[0])) return no('combo_not_covered');
    FAKE.web_ship_rates.splice(0, FAKE.web_ship_rates.length, ...sorted);
    return yes();
  }
  if (name === 'web_shop_settings_set') {
    if (!mgr) return no('forbidden');
    const keys = ['shop_open', 'qr_on', 'beam_on', 'qr_minutes', 'beam_minutes', 'beam_min_total', 'beam_terms', 'max_qty_per_item', 'max_pending_per_phone', 'max_pending_per_client', 'pii_days',
      'combo_max_items', 'combo_max_kg', 'combo_max_cm', 'ins_free_upto', 'ins_t1_upto', 'ins_t1_per', 'ins_t1_fee', 'ins_t2_upto', 'ins_t2_per', 'ins_t2_fee',
      'bank_name', 'bank_account_no', 'bank_account_name', 'qr_mode', 'promptpay_id', 'qr_image_path'];
    const bank = ['bank_name', 'bank_account_no', 'bank_account_name', 'qr_mode', 'promptpay_id', 'qr_image_path'], s = FAKE.web_shop_settings[0];
    for (const k of Object.keys(a.p)) { if (!keys.includes(k)) return no('unknown_key', { key: k }); if (bank.includes(k) && role !== 'owner') return no('owner_only', { key: k }); }
    const next = Object.assign({}, s, a.p);
    if (next.qr_mode === 'image' && !FILES[next.qr_image_path]) return no('qr_image_missing');
    if (!covers(FAKE.web_ship_rates, next)) return no('combo_not_covered');
    if (!(next.ins_free_upto < next.ins_t1_upto && next.ins_t1_upto < next.ins_t2_upto)) return { data: null, error: { code: '23514', message: 'violates check constraint "web_shop_settings_ins_ck"' } };
    Object.assign(s, a.p);
    return yes();
  }
  return { data: null, error: { message: 'no mock ' + name } };
}
const storage = { from: bucket => ({
  async upload(path, blob, opt) { CALLS.push({ op: 'upload', bucket, path, type: opt && opt.contentType, size: blob.size });
    if (MODE.uploadFail || MODE.role !== 'owner') return { error: { message: 'new row violates row-level security policy' } }; FILES[path] = true; return { error: null }; },
  async remove(paths) { CALLS.push({ op: 'remove', bucket, paths }); paths.forEach(p => delete FILES[p]); return { error: null }; },
  async createSignedUrl(path) { CALLS.push({ op: 'signed', bucket, path }); return { data: { signedUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }, error: null }; },
  getPublicUrl() { return { data: { publicUrl: 'data:,' } }; },
}) };
let SESSION = null, authCb = null;
window.supabase = {
  createClient: () => ({
    from: builder, rpc: rpcImpl, storage,
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
    functions: { async invoke() { return { data: null, error: { message: 'no' } }; } },
    auth: {
      async getSession() { return { data: { session: SESSION } }; },
      async getUser() { return { data: { user: SESSION && SESSION.user } }; },
      onAuthStateChange(cb) { authCb = cb; },
      async signInWithPassword() { SESSION = { user: { id: 'u1' } }; setTimeout(() => authCb && authCb('SIGNED_IN', SESSION)); return { data: {}, error: null }; },
      async signOut() { SESSION = null; setTimeout(() => authCb && authCb('SIGNED_OUT', null)); return { error: null }; },
    },
  }),
};
</script>`;
