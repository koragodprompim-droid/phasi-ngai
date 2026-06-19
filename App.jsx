import React, { useState, useEffect, useMemo, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from "recharts";

/* ─────────────────────────────────────────────────────────────
   AI ผู้ช่วยบัญชี & ภาษี — สำหรับสายไลฟ์สด / รับงานแบรนด์
   อิงเกณฑ์ภาษีเงินได้บุคคลธรรมดาไทย ปีภาษี 2568 (ยื่นปี 2569)
   ───────────────────────────────────────────────────────────── */

const C = {
  paper: "var(--paper)", surface: "var(--surface)", surface2: "var(--surface2)",
  ink: "var(--ink)", inkSoft: "var(--inkSoft)", inkFaint: "var(--inkFaint)",
  accent: "var(--accent)", accentDeep: "var(--accentDeep)", green: "var(--green)", red: "var(--red)",
  line: "var(--line)", lineSoft: "var(--lineSoft)",
};

const BRACKETS = [
  { upTo: 150000, rate: 0 }, { upTo: 300000, rate: 0.05 }, { upTo: 500000, rate: 0.1 },
  { upTo: 750000, rate: 0.15 }, { upTo: 1000000, rate: 0.2 }, { upTo: 2000000, rate: 0.25 },
  { upTo: 5000000, rate: 0.3 }, { upTo: Infinity, rate: 0.35 },
];
const MONTHS = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const THMON = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
const thDate = (d) => `${d.getDate()} ${THMON[d.getMonth()]} ${d.getFullYear() + 543}`;

function nextDeadlines(now, has408) {
  const list = [];
  for (const y of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    list.push({ date: new Date(y, 3, 8, 23, 59, 59), label: "ยื่นภาษีประจำปี ภ.ง.ด.90 (ออนไลน์)", kind: "annual" });
    if (has408) list.push({ date: new Date(y, 9, 8, 23, 59, 59), label: "ยื่นภาษีครึ่งปี ภ.ง.ด.94 (ออนไลน์)", kind: "half" });
  }
  return list.filter(x => x.date >= now).sort((a, b) => a.date - b.date);
}

function marginalRate(net) {
  let prev = 0;
  for (const b of BRACKETS) { if (net <= b.upTo) return b.rate; prev = b.upTo; }
  return 0.35;
}

const DOC_LIST = [
  { id: "id", label: "บัตรประชาชน / เลขผู้เสียภาษี 13 หลัก" },
  { id: "wht", label: "ใบ 50 ทวิ จากทุกแบรนด์ (หนังสือรับรองหัก ณ ที่จ่าย)", note: "สำคัญที่สุด — ใช้เป็นเครดิตภาษีและยืนยันรายได้" },
  { id: "income", label: "สรุปรายได้ทั้งปี (ใช้จากแอปนี้ได้เลย)" },
  { id: "insure", label: "หนังสือรับรองเบี้ยประกันชีวิต / สุขภาพ" },
  { id: "fund", label: "หนังสือรับรองกองทุน RMF / Thai ESG" },
  { id: "sso", label: "หนังสือรับรองประกันสังคม (มาตรา 33/39/40)" },
  { id: "ereceipt", label: "ใบกำกับภาษี e-Tax / Easy E-Receipt", note: "ต้องเป็น e-Tax invoice เท่านั้นจึงลดหย่อนได้" },
  { id: "donate", label: "หลักฐานบริจาค (ระบบ e-Donation ดึงให้อัตโนมัติ)" },
  { id: "bank", label: "พร้อมเพย์ผูกเลขบัตรประชาชน (ไว้รับเงินคืนเร็ว)" },
];


const baht = (n) => "฿" + Math.round(n || 0).toLocaleString("th-TH");
const fmt = (n) => Math.round(n || 0).toLocaleString("th-TH");
const PORTAL = "#0E7C86";

/* แคตตาล็อกค่าลดหย่อน ปี 2568 (ส่วนตัว 60,000 คิดให้อัตโนมัติแล้ว) */
const DED_CATALOG = [
  { group: "ครอบครัว", items: [
    { id: "spouse", label: "คู่สมรส (ไม่มีเงินได้)", kind: "fixed", value: 60000 },
    { id: "child", label: "บุตร (อายุ ≤20 หรือกำลังศึกษา ≤25)", kind: "person", value: 30000, max: 10, note: "คนที่ 2 ขึ้นไปที่เกิดตั้งแต่ปี 2561 ลดได้ 60,000/คน — ปรับจำนวนเงินต่อคนได้" },
    { id: "parent", label: "บิดามารดา (อายุ 60+, รายได้ ≤30,000)", kind: "person", value: 30000, max: 4 },
    { id: "disabled", label: "อุปการะคนพิการ/ทุพพลภาพ", kind: "person", value: 60000, max: 4 },
    { id: "maternity", label: "ค่าฝากครรภ์ & คลอดบุตร", kind: "input", cap: 60000 },
  ]},
  { group: "ประกัน & การลงทุน", items: [
    { id: "sso", label: "ประกันสังคม", kind: "input", cap: 9000, def: 9000 },
    { id: "lifeIns", label: "ประกันชีวิต + สุขภาพตนเอง", kind: "input", cap: 100000, note: "ประกันสุขภาพตนเองส่วนนี้สูงสุด 25,000 รวมกับประกันชีวิตไม่เกิน 100,000" },
    { id: "parentHealth", label: "ประกันสุขภาพบิดามารดา", kind: "input", cap: 15000 },
    { id: "pension", label: "ประกันชีวิตแบบบำนาญ (≤15% ของเงินได้)", kind: "input", cap: 200000 },
    { id: "rmf", label: "กองทุน RMF (≤30% ของเงินได้)", kind: "input", cap: 500000, note: "รวมกลุ่มเกษียณ (บำนาญ+RMF+กบข./PVD+กอช.) ไม่เกิน 500,000" },
    { id: "nsf", label: "กองทุนการออมแห่งชาติ (กอช.)", kind: "input", cap: 30000 },
    { id: "thaiESG", label: "กองทุน Thai ESG / ESGX (≤30%)", kind: "input", cap: 300000 },
  ]},
  { group: "เงินบริจาค", items: [
    { id: "donateEdu", label: "บริจาคการศึกษา/กีฬา/รพ.รัฐ (ได้ 2 เท่า)", kind: "input", note: "ใส่ยอดบริจาคจริง ระบบคูณ 2 ให้ — รวมหมวดบริจาคไม่เกิน 10% ของเงินได้หลังหัก", x2: true },
    { id: "donateGeneral", label: "บริจาคทั่วไป", kind: "input" },
    { id: "party", label: "บริจาคพรรคการเมือง", kind: "input", cap: 10000 },
  ]},
  { group: "มาตรการกระตุ้นเศรษฐกิจ 2568", items: [
    { id: "easyReceipt", label: "Easy E-Receipt 2.0", kind: "input", cap: 50000 },
    { id: "homeLoan", label: "ดอกเบี้ยเงินกู้ซื้อบ้าน", kind: "input", cap: 100000 },
  ]},
];
const DED_META = {};
DED_CATALOG.forEach(g => g.items.forEach(it => { DED_META[it.id] = it; }));

const defaultDeductions = () => {
  const d = {};
  DED_CATALOG.forEach(g => g.items.forEach(it => {
    d[it.id] = { on: it.id === "sso", count: 1, amount: it.def ? String(it.def) : "" };
  }));
  return d;
};

function dedValue(id, st) {
  if (!st || !st.on) return 0;
  const m = DED_META[id];
  if (m.kind === "fixed") return m.value;
  if (m.kind === "person") return m.value * (st.count || 1);
  let a = +st.amount || 0;
  if (m.x2) a = a * 2;
  if (m.cap) a = Math.min(a, m.cap);
  return a;
}

function calcTax(net) {
  let remaining = Math.max(0, net), prev = 0, total = 0; const rows = [];
  for (const b of BRACKETS) {
    const span = b.upTo - prev, inThis = Math.min(remaining, span);
    if (inThis > 0) {
      const t = inThis * b.rate;
      rows.push({
        range: prev === 0 ? "0 – 150,000" : `${(prev + 1).toLocaleString()} – ${b.upTo === Infinity ? "ขึ้นไป" : b.upTo.toLocaleString()}`,
        rate: b.rate, tax: t,
      });
      total += t; remaining -= inThis;
    }
    prev = b.upTo; if (remaining <= 0) break;
  }
  return { total, rows };
}

const STORE_KEY = "influ_tax_v2";

const COACH = {
  dash: ["\ud83d\udc4b", "นี่คือภาพรวมเงิน & ภาษีของคุณ — เริ่มที่แท็บ \u201cรายได้\u201d เพื่อเพิ่มงานแรก แล้วระบบจะคำนวณภาษีให้อัตโนมัติ"],
  income: ["\ud83d\udcb0", "เพิ่มงานทีละชิ้น ระบบหักภาษี ณ ที่จ่าย 3% ให้อัตโนมัติ และแนบใบ 50 ทวิ/ใบเสร็จเก็บไว้รอวันยื่นได้"],
  tax: ["\ud83e\uddee", "ติ๊กค่าลดหย่อนที่คุณมี (ประกัน กองทุน บริจาค ฯลฯ) ระบบจะคำนวณภาษีใหม่ให้ทันที"],
  file: ["\ud83d\udce4", "มีคู่มือยื่น ภ.ง.ด.90 แบบจับมือทำทีละขั้น พร้อมปุ่มคัดลอกตัวเลขไปกรอกในระบบสรรพากร"],
  ai: ["\ud83e\udd16", "ถามผู้ช่วย AI เรื่องภาษีได้เลย เช่น \u201cเดือนนี้ควรกันเงินภาษีเท่าไหร่\u201d"],
};
function CoachTip({ tab, tips, setTips }) {
  const t = COACH[tab];
  if (!t || tips[tab]) return null;
  return (
    <div className="coach" style={{ display: "flex", gap: 12, alignItems: "flex-start", background: "linear-gradient(135deg, rgba(94,92,230,.13), rgba(142,140,255,.07))", border: `1px solid ${C.line}`, borderRadius: 16, padding: "13px 14px", marginBottom: 16 }}>
      <div style={{ fontSize: 22, lineHeight: 1, flexShrink: 0 }}>{t[0]}</div>
      <div style={{ flex: 1, fontSize: 13, color: C.ink, lineHeight: 1.55 }}>{t[1]}</div>
      <button onClick={() => setTips({ ...tips, [tab]: true })} title="ปิดคำแนะนำ" style={{ background: "none", border: "none", color: C.inkFaint, cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2, flexShrink: 0 }}>\u2715</button>
    </div>
  );
}

export default function App() {
  const year = 2568;
  const [tab, setTab] = useState("dash");
  const [loaded, setLoaded] = useState(false);
  const [entries, setEntries] = useState([]);
  const [deductions, setDeductions] = useState(defaultDeductions());
  const [member, setMember] = useState(null); // {name,email,handle,platform,plan,joined}
  const [docs, setDocs] = useState({});
  const [theme, setTheme] = useState("light");
  const [onboardSeen, setOnboardSeen] = useState(false);
  const [tips, setTips] = useState({});

  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(STORE_KEY);
        if (r && r.value) {
          const d = JSON.parse(r.value);
          if (d.entries) setEntries(d.entries);
          if (d.deductions) setDeductions({ ...defaultDeductions(), ...d.deductions });
          if (d.member) setMember(d.member);
          if (d.docs) setDocs(d.docs);
          if (d.theme) setTheme(d.theme);
          if (d.onboardSeen) setOnboardSeen(true);
          if (d.tips) setTips(d.tips);
        }
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);
  useEffect(() => {
    if (!loaded) return;
    (async () => { try { await window.storage.set(STORE_KEY, JSON.stringify({ entries, deductions, member, docs, theme, onboardSeen, tips })); } catch (e) {} })();
  }, [entries, deductions, member, docs, theme, onboardSeen, loaded]);

  const stats = useMemo(() => {
    const gross402 = entries.filter(e => e.type === "402").reduce((s, e) => s + (+e.amount || 0), 0);
    const gross408 = entries.filter(e => e.type === "408").reduce((s, e) => s + (+e.amount || 0), 0);
    const gross = gross402 + gross408;
    const whtPaid = entries.reduce((s, e) => s + (+e.wht || 0), 0);
    const ded402 = Math.min(gross402 * 0.5, 100000);
    const ded408 = gross408 * 0.6;
    const personal = 60000;
    let extraAllow = 0;
    Object.keys(deductions).forEach(id => { extraAllow += dedValue(id, deductions[id]); });
    const net = Math.max(0, gross402 - ded402 + gross408 - ded408 - personal - extraAllow);
    const { total: taxStep, rows } = calcTax(net);
    const minTax = gross > 1000000 ? gross * 0.005 : 0;
    const tax = Math.max(taxStep, minTax);
    const balance = tax - whtPaid;
    const monthly = MONTHS.map((m, i) => ({
      m, sum: entries.filter(e => new Date(e.date).getMonth() === i).reduce((s, e) => s + (+e.amount || 0), 0),
    }));
    return { gross, gross402, gross408, whtPaid, ded402, ded408, personal, extraAllow, net, taxStep, minTax, tax, balance, rows, monthly };
  }, [entries, deductions]);

  if (!loaded) return (
    <div style={{ ...wrap, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 300 }}>
      <Fonts /><span style={{ color: C.inkSoft, fontFamily: "'Anuphan', sans-serif" }}>กำลังเปิดสมุดบัญชี…</span>
    </div>
  );

  return (
    <div style={wrap} data-theme={theme}>
      <Fonts />
      {!onboardSeen && <Onboarding onDone={(go) => { setOnboardSeen(true); if (go) setTab("income"); }} />}
      <div style={sheet}>
        <header className="appbar" style={{ padding: "10px 10px 12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: `linear-gradient(135deg, ${C.accent}, #8E8CFF)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 20, boxShadow: "0 4px 12px -2px rgba(94,92,230,0.5)" }}>ภ</div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700, color: C.ink, letterSpacing: -0.5, lineHeight: 1 }}>ภาษีง่าย</div>
                <div style={{ color: C.inkSoft, fontSize: 12, marginTop: 2 }}>ผู้ช่วยเรื่องเงิน &amp; ภาษี · ฟรีแลนซ์/ครีเอเตอร์</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button onClick={() => setTheme(theme === "light" ? "dark" : "light")} title="สลับโหมดสว่าง/มืด" style={{ width: 38, height: 38, borderRadius: 999, border: "none", cursor: "pointer", background: C.surface2, color: C.ink, fontSize: 16 }}>{theme === "light" ? "🌙" : "☀️"}</button>
              <AccountButton member={member} onClick={() => setTab("profile")} active={tab === "profile"} />
            </div>
          </div>
          <nav style={{ display: "flex", gap: 4, marginTop: 18, background: C.surface2, padding: 4, borderRadius: 14, overflowX: "auto" }}>
            {[["dash","ภาพรวม","🏠"],["income","รายได้","💰"],["tax","คำนวณภาษี","🧮"],["file","ยื่นภาษี","📤"],["ai","ผู้ช่วย AI","🤖"]].map(([k,l,ic]) => (
              <button key={k} onClick={() => setTab(k)} style={{ ...tabBtn(tab === k), flex: "1 0 auto", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}><span style={{ fontSize: 13 }}>{ic}</span>{l}</button>
            ))}
          </nav>
        </header>
        <main style={{ padding: "18px 4px 26px" }}>
          <div className="tab-enter" key={tab}>
          <CoachTip tab={tab} tips={tips} setTips={setTips} />
          {tab === "dash" && <Dashboard stats={stats} member={member} setTab={setTab} />}
          {tab === "income" && <Income entries={entries} setEntries={setEntries} docs={docs} setDocs={setDocs} />}
          {tab === "tax" && <TaxView stats={stats} deductions={deductions} setDeductions={setDeductions} />}
          {tab === "file" && <FileTab stats={stats} entries={entries} member={member} setMember={setMember} deductions={deductions} setTab={setTab} />}
          {tab === "ai" && <Assistant stats={stats} entries={entries} />}
          {tab === "profile" && <ProfileTab member={member} setMember={setMember} stats={stats} setTab={setTab} />}
          </div>
        </main>
        <footer style={{ padding: "0 6px 8px", color: C.inkFaint, fontSize: 11.5, lineHeight: 1.6 }}>
          ประเมินภาษีเบื้องต้นตามเกณฑ์ภาษีเงินได้บุคคลธรรมดาไทย ปีภาษี {year} ไม่ใช่คำแนะนำทางภาษีอย่างเป็นทางการ ก่อนยื่นจริงควรตรวจสอบกับกรมสรรพากร (rd.go.th) หรือนักบัญชี
        </footer>
      </div>
      {onboardSeen && <button onClick={() => setOnboardSeen(false)} title="ดูวิธีใช้อีกครั้ง" aria-label="วิธีใช้" style={{ position: "fixed", right: 16, bottom: 16, width: 46, height: 46, borderRadius: 23, border: "none", cursor: "pointer", background: "linear-gradient(135deg, var(--accent), #8E8CFF)", color: "#fff", fontSize: 20, fontWeight: 700, boxShadow: "0 8px 20px -6px rgba(94,92,230,.6)", zIndex: 30 }}>?</button>}
    </div>
  );
}

const PLATFORMS = ["TikTok", "Instagram", "YouTube", "Facebook", "หลายแพลตฟอร์ม", "ไม่ระบุ"];
const OCCUPATIONS = ["ครีเอเตอร์/อินฟลูเอนเซอร์", "ฟรีแลนซ์ (ดีไซน์/เขียน/ตัดต่อ)", "ขายของออนไลน์", "ติวเตอร์/สอนพิเศษ", "ช่างภาพ/วิดีโอ", "รับงานทั่วไป", "อื่น ๆ"];
const initials = (n) => (n || "?").trim().slice(0, 1).toUpperCase();
const ACCT_KEY = "phasi_accounts_v1";
async function loadAccounts() { try { const r = await window.storage.get(ACCT_KEY); return r && r.value ? JSON.parse(r.value) : []; } catch (e) { return []; } }
async function saveAccounts(a) { try { await window.storage.set(ACCT_KEY, JSON.stringify(a)); } catch (e) {} }
async function updateAccount(m) { try { const accts = await loadAccounts(); const i = accts.findIndex(a => a.email === m.email); if (i >= 0) { accts[i] = { ...accts[i], ...m }; await saveAccounts(accts); } } catch (e) {} }

function AccountButton({ member, onClick, active }) {
  if (!member)
    return (
      <button onClick={onClick} style={{ ...primaryBtn, height: 38, padding: "0 16px", fontSize: 13.5, background: active ? C.accentDeep : C.accent }}>เข้าสู่ระบบ</button>
    );
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 8, background: active ? C.surface : "transparent", border: "none", cursor: "pointer", padding: "5px 7px 5px 5px", borderRadius: 999, boxShadow: active ? "0 1px 3px rgba(0,0,0,.12)" : "none" }}>
      <div style={{ width: 32, height: 32, borderRadius: 16, background: `linear-gradient(135deg, ${C.accent}, #8E8CFF)`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 15 }}>{initials(member.name)}</div>
    </button>
  );
}

function HeroBalance({ stats }) {
  const due = stats.balance >= 0;
  return (
    <div style={{ background: "linear-gradient(135deg, #1C1C1E, #3A3A40)", color: "#fff", borderRadius: 22, padding: "20px 22px", boxShadow: "0 16px 36px -18px rgba(0,0,0,0.5)" }}>
      <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.6)" }}>{due ? "ภาษีที่ต้องจ่ายเพิ่ม (ประเมินปีนี้)" : "ขอคืนภาษีได้ (ประเมินปีนี้)"}</div>
      <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: -1, marginTop: 4, color: due ? "#FFD66B" : "#5BE08A" }}>{baht(Math.abs(stats.balance))}</div>
      <div style={{ display: "flex", gap: 18, marginTop: 12, flexWrap: "wrap" }}>
        <div><div style={{ fontSize: 11, color: "rgba(255,255,255,.55)" }}>รายได้รวม</div><div style={{ fontSize: 15, fontWeight: 600 }}>{baht(stats.gross)}</div></div>
        <div><div style={{ fontSize: 11, color: "rgba(255,255,255,.55)" }}>หัก ณ ที่จ่ายแล้ว</div><div style={{ fontSize: 15, fontWeight: 600 }}>{baht(stats.whtPaid)}</div></div>
        <div><div style={{ fontSize: 11, color: "rgba(255,255,255,.55)" }}>ภาษีทั้งปี</div><div style={{ fontSize: 15, fontWeight: 600 }}>{baht(stats.tax)}</div></div>
      </div>
    </div>
  );
}

function EmptyHero({ onStart }) {
  return (
    <div style={{ background: "linear-gradient(135deg, #1C1C1E, #3A3A40)", color: "#fff", borderRadius: 22, padding: "26px 22px", textAlign: "center" }}>
      <div style={{ fontSize: 34 }}>📈</div>
      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 8, letterSpacing: -0.3 }}>เริ่มต้นด้วยงานแรกของคุณ</div>
      <div style={{ fontSize: 13, color: "rgba(255,255,255,.7)", marginTop: 4, lineHeight: 1.5 }}>ใส่รายได้แต่ละงาน แล้ว ภาษีง่าย จะคำนวณภาษีที่ต้องเตรียมให้อัตโนมัติ</div>
      <button onClick={onStart} style={{ ...primaryBtn, marginTop: 16, padding: "0 22px", background: "#fff", color: "#1C1C1E" }}>＋ เพิ่มรายได้แรก</button>
    </div>
  );
}

function Onboarding({ onDone }) {
  const steps = [
    { ic: "💰", t: "บันทึกทุกงาน", d: "ใส่รายได้แต่ละงาน ระบบรวมยอดและแยกประเภทเงินได้ให้" },
    { ic: "🧮", t: "รู้ภาษีล่วงหน้า", d: "เห็นว่าต้องเตรียมเงินเท่าไหร่ พร้อมตัวช่วยวางแผนลดหย่อน ไม่ช็อกปลายปี" },
    { ic: "📤", t: "ยื่นง่าย เอกสารครบ", d: "แนบใบ 50 ทวิ/ใบเสร็จเก็บไว้ พร้อมคู่มือสอนยื่นแบบจับมือทำ" },
  ];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(4px)" }}>
      <div style={{ background: C.surface, borderRadius: 24, padding: "26px 24px", maxWidth: 380, width: "100%", boxShadow: "0 24px 60px -12px rgba(0,0,0,0.5)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 4 }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: `linear-gradient(135deg, ${C.accent}, #8E8CFF)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 21 }}>ภ</div>
          <div>
            <div style={{ fontSize: 19, fontWeight: 700, color: C.ink, letterSpacing: -0.4 }}>ยินดีต้อนรับสู่ ภาษีง่าย</div>
            <div style={{ fontSize: 12.5, color: C.inkSoft }}>ผู้ช่วยเรื่องเงิน &amp; ภาษีของคุณ</div>
          </div>
        </div>
        <div style={{ margin: "18px 0" }}>
          {steps.map((st, i) => (
            <div key={i} style={{ display: "flex", gap: 13, padding: "11px 0", borderBottom: i < steps.length - 1 ? `1px solid ${C.lineSoft}` : "none" }}>
              <div style={{ fontSize: 24, flexShrink: 0 }}>{st.ic}</div>
              <div>
                <div style={{ fontWeight: 600, color: C.ink, fontSize: 14.5 }}>{st.t}</div>
                <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2, lineHeight: 1.5 }}>{st.d}</div>
              </div>
            </div>
          ))}
        </div>
        <button onClick={() => onDone(true)} style={{ ...primaryBtn, width: "100%" }}>เริ่มเลย</button>
        <button onClick={() => onDone(false)} style={{ background: "none", border: "none", color: C.inkFaint, fontSize: 13, cursor: "pointer", width: "100%", marginTop: 10, padding: 6 }}>ข้ามไปก่อน</button>
      </div>
    </div>
  );
}

function SignUpCard({ setMember }) {
  const [mode, setMode] = useState("signup");
  const [f, setF] = useState({ name: "", email: "", password: "", occupation: OCCUPATIONS[0], handle: "", platform: "TikTok" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const up = (patch) => setF({ ...f, ...patch });
  const submit = async () => {
    setErr("");
    const email = f.email.trim().toLowerCase();
    if (mode === "signup") {
      if (!f.name.trim() || !email || !f.password) { setErr("กรอกชื่อ อีเมล และรหัสผ่านให้ครบ"); return; }
      if (f.password.length < 6) { setErr("รหัสผ่านอย่างน้อย 6 ตัวอักษร"); return; }
      setBusy(true);
      const accts = await loadAccounts();
      if (accts.some(a => a.email === email)) { setBusy(false); setErr("อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบ"); return; }
      const acct = { name: f.name.trim(), email, password: f.password, occupation: f.occupation, handle: f.handle.trim(), platform: f.platform, joined: new Date().toISOString() };
      await saveAccounts([...accts, acct]); setBusy(false);
      const { password, ...session } = acct; setMember(session);
    } else {
      if (!email || !f.password) { setErr("กรอกอีเมลและรหัสผ่าน"); return; }
      setBusy(true);
      const accts = await loadAccounts(); setBusy(false);
      const acct = accts.find(a => a.email === email);
      if (!acct) { setErr("ไม่พบบัญชีนี้ ลองสมัครสมาชิกก่อน"); return; }
      if (acct.password !== f.password) { setErr("รหัสผ่านไม่ถูกต้อง"); return; }
      const { password, ...session } = acct; setMember(session);
    }
  };
  return (
    <Card>
      <div style={{ textAlign: "center", padding: "6px 0 4px" }}>
        <div style={{ width: 54, height: 54, borderRadius: 16, background: `linear-gradient(135deg, ${C.accent}, #8E8CFF)`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 28, fontWeight: 700, margin: "0 auto 12px", boxShadow: "0 8px 20px -6px rgba(94,92,230,.6)" }}>ภ</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: C.ink, letterSpacing: -0.4 }}>{mode === "signup" ? "สร้างบัญชี ภาษีง่าย (ฟรี)" : "ยินดีต้อนรับกลับ"}</div>
        <div style={{ fontSize: 13, color: C.inkSoft, marginTop: 3 }}>ช่วงเปิดตัว ใช้ฟรีทุกฟีเจอร์</div>
      </div>
      <div style={{ display: "flex", background: C.surface2, borderRadius: 12, padding: 4, margin: "16px 0" }}>
        {[["signup", "สมัครสมาชิก"], ["login", "เข้าสู่ระบบ"]].map(([k, l]) => (
          <button key={k} onClick={() => { setMode(k); setErr(""); }} style={{ ...tabBtn(mode === k), flex: 1 }}>{l}</button>
        ))}
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        {mode === "signup" && <input placeholder="ชื่อที่ใช้แสดง" value={f.name} onChange={e => up({ name: e.target.value })} style={input} />}
        <input placeholder="อีเมล" type="email" value={f.email} onChange={e => up({ email: e.target.value })} style={input} />
        <input placeholder="รหัสผ่าน" type="password" value={f.password} onChange={e => up({ password: e.target.value })} onKeyDown={e => e.key === "Enter" && submit()} style={input} />
        {mode === "signup" && <>
          <select value={f.occupation} onChange={e => up({ occupation: e.target.value })} style={input}>
            {OCCUPATIONS.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
          <input placeholder="@ชื่อช่อง/แฮนเดิล (ไม่บังคับ)" value={f.handle} onChange={e => up({ handle: e.target.value })} style={input} />
          <select value={f.platform} onChange={e => up({ platform: e.target.value })} style={input}>
            {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </>}
      </div>
      {err && <div style={{ fontSize: 12.5, color: C.red, marginTop: 10, textAlign: "center" }}>{err}</div>}
      <button onClick={submit} disabled={busy} style={{ ...primaryBtn, width: "100%", marginTop: 16, opacity: busy ? 0.6 : 1 }}>{busy ? "กำลังดำเนินการ…" : (mode === "signup" ? "สร้างบัญชี" : "เข้าสู่ระบบ")}</button>
      <div style={{ fontSize: 11, color: C.inkFaint, marginTop: 10, textAlign: "center", lineHeight: 1.6 }}>ข้อมูลบัญชีถูกเก็บไว้ในเครื่อง/เบราว์เซอร์นี้เท่านั้น (ยังไม่ส่งขึ้นเซิร์ฟเวอร์) — เข้าสู่ระบบจากเครื่องเดิมได้</div>
    </Card>
  );
}
function ProfileTab({ member, setMember, stats, setTab }) {
  if (!member) return <SignUpCard setMember={setMember} />;
  const upd = (patch) => { const m = { ...member, ...patch }; setMember(m); updateAccount(m); };
  const joined = member.joined ? new Date(member.joined).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }) : "วันนี้";
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card style={{ textAlign: "center" }}>
        <div style={{ width: 76, height: 76, borderRadius: 24, background: `linear-gradient(135deg, ${C.accent}, #8E8CFF)`, color: "#fff", fontSize: 36, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", margin: "4px auto 12px", boxShadow: "0 10px 24px -8px rgba(94,92,230,.6)" }}>{initials(member.name)}</div>
        <div style={{ fontSize: 21, fontWeight: 700, color: C.ink, letterSpacing: -0.4 }}>{member.name}</div>
        <div style={{ fontSize: 13.5, color: C.inkSoft, marginTop: 2 }}>{member.occupation || "ฟรีแลนซ์/ครีเอเตอร์"}{member.handle ? " · " + (member.handle.startsWith("@") ? member.handle : "@" + member.handle) : ""}</div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 10, padding: "5px 13px", borderRadius: 999, background: "rgba(94,92,230,.1)", color: C.accentDeep, fontSize: 12.5, fontWeight: 600 }}>
          ใช้ฟรีทุกฟีเจอร์ · สมาชิกตั้งแต่ {joined}
        </div>
      </Card>

      <Card>
        <CardTitle>ข้อมูลโปรไฟล์</CardTitle>
        <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <Field label="ชื่อที่ใช้แสดง"><input value={member.name} onChange={e => upd({ name: e.target.value })} style={input} /></Field>
          <Field label="อาชีพ">
            <select value={member.occupation || OCCUPATIONS[0]} onChange={e => upd({ occupation: e.target.value })} style={input}>{OCCUPATIONS.map(o => <option key={o}>{o}</option>)}</select>
          </Field>
          <Field label="แฮนเดิล / ชื่อช่อง"><input value={member.handle || ""} placeholder="@yourname" onChange={e => upd({ handle: e.target.value })} style={input} /></Field>
          <Field label="แพลตฟอร์มหลัก">
            <select value={member.platform || "TikTok"} onChange={e => upd({ platform: e.target.value })} style={input}>{PLATFORMS.map(p => <option key={p}>{p}</option>)}</select>
          </Field>
          <Field label="อีเมล (ใช้เข้าสู่ระบบ)"><div style={{ ...input, color: C.inkSoft, display: "flex", alignItems: "center", background: C.surface2 }}>{member.email}</div></Field>
        </div>
      </Card>

      <Card>
        <CardTitle>แพ็กเกจ</CardTitle>
        <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(36,138,61,0.08)", borderRadius: 14, padding: "14px 16px" }}>
          <div>
            <div style={{ fontWeight: 700, color: C.ink }}>🎉 ใช้ฟรีทุกฟีเจอร์</div>
            <div style={{ fontSize: 12.5, color: C.inkSoft, marginTop: 2 }}>ช่วงเปิดตัว — สอนยื่น + วางแผนลดหย่อน + คลังเอกสาร ครบ ไม่มีค่าใช้จ่าย</div>
          </div>
          <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>ฟรี</span>
        </div>
      </Card>

      <Card style={{ background: "transparent", boxShadow: "none", padding: 0 }}>
        <div style={{ fontSize: 12.5, color: C.inkFaint, marginBottom: 10, paddingLeft: 4 }}>เร็ว ๆ นี้ใน ภาษีง่าย</div>
        <div style={{ display: "grid", gap: 8 }}>
          {[["🗓️", "ตารางงาน & เดดไลน์คอนเทนต์"], ["🤝", "จัดการดีลแบรนด์ & สัญญา"], ["📊", "สรุปยอดเอนเกจ & รายได้ต่อแพลตฟอร์ม"]].map(([i, t]) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 12, background: C.surface, borderRadius: 14, padding: "12px 15px", opacity: 0.7 }}>
              <span style={{ fontSize: 18 }}>{i}</span>
              <span style={{ flex: 1, fontSize: 13.5, color: C.ink }}>{t}</span>
              <span style={{ ...tag, color: C.inkFaint }}>เร็ว ๆ นี้</span>
            </div>
          ))}
        </div>
      </Card>

      <button onClick={() => { setMember(null); setTab("dash"); }} style={{ ...ghostBtn, width: "100%", color: C.red }}>ออกจากระบบ</button>
    </div>
  );
}

/* ───────────── ภาพรวม ───────────── */
function YearEndReminder() {
  const now = new Date();
  const m = now.getMonth(); // 0=ม.ค.
  if (m < 9) return null;    // แสดงเฉพาะ ต.ค.–ธ.ค.
  const endYear = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
  const days = Math.max(0, Math.ceil((endYear - now) / 86400000));
  return (
    <Card style={{ background: "linear-gradient(100deg, #8A5A12, #B07415)", color: "#fff", marginBottom: 16, border: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 26 }}>⏳</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 16.5, fontWeight: 600 }}>เหลืออีก {days} วัน ก่อนหมดสิทธิลดหย่อนปีนี้ (31 ธ.ค.)</div>
          <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.88)", marginTop: 3 }}>ประกันชีวิต/สุขภาพ, RMF, Thai ESG, บริจาค ต้องจ่ายภายในปีนี้ถึงใช้ลดหย่อนได้ — รีบเช็กแท็บ "คำนวณภาษี"</div>
        </div>
      </div>
    </Card>
  );
}

function Countdown({ has408 }) {
  const now = new Date();
  const future = nextDeadlines(now, has408);
  const main = future[0];
  if (!main) return null;
  const days = Math.ceil((main.date - now) / 86400000);
  const urgent = days <= 7, soon = days <= 30;
  const accent = urgent ? C.red : soon ? C.accent : C.green;
  const msg = urgent
    ? "เหลือไม่ถึงสัปดาห์ รีบเตรียมเอกสารแล้วยื่นเลย!"
    : soon
      ? "ใกล้ถึงกำหนดแล้ว เริ่มรวบรวมเอกสารได้เลย"
      : "ยังมีเวลาเตรียมตัว — เราจะเตือนล่วงหน้า 30 / 7 / 1 วัน";
  return (
    <Card style={{ background: "#1C1C1E", color: "#fff", padding: 0, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "stretch" }}>
        <div style={{ background: accent, padding: "18px 20px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minWidth: 104 }}>
          <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 40, fontWeight: 700, lineHeight: 1, color: "#fff" }}>{days}</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,.85)", marginTop: 2 }}>วัน</div>
        </div>
        <div style={{ padding: "16px 18px", flex: 1 }}>
          <div style={{ fontSize: 11, letterSpacing: 1.5, textTransform: "uppercase", color: "rgba(241,233,214,.6)" }}>นับถอยหลังวันยื่นภาษี</div>
          <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 17, fontWeight: 600, margin: "3px 0 2px" }}>{main.label}</div>
          <div style={{ fontSize: 13, color: "rgba(241,233,214,.8)" }}>กำหนดสุดท้าย {thDate(main.date)}</div>
          <div style={{ fontSize: 12.5, color: urgent ? "#F3B6A6" : soon ? "#F0C36B" : "#9FD3AE", marginTop: 7 }}>⏰ {msg}</div>
        </div>
      </div>
    </Card>
  );
}

function Documents({ docs, setDocs }) {
  const done = DOC_LIST.filter(d => docs[d.id]).length;
  const toggle = (id) => setDocs({ ...docs, [id]: !docs[id] });
  return (
    <Card style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <CardTitle>เอกสารที่ต้องเก็บไว้ยื่นภาษี</CardTitle>
        <span style={{ fontSize: 12, color: done === DOC_LIST.length ? C.green : C.inkFaint }}>เก็บแล้ว {done}/{DOC_LIST.length}</span>
      </div>
      <div style={{ marginTop: 8 }}>
        {DOC_LIST.map(d => {
          const on = !!docs[d.id];
          return (
            <div key={d.id} onClick={() => toggle(d.id)} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderBottom: `1px solid ${C.lineSoft}`, cursor: "pointer" }}>
              <div style={{ width: 19, height: 19, borderRadius: 5, flexShrink: 0, marginTop: 1, border: `1px solid ${on ? C.green : C.line}`, background: on ? C.green : C.surface, color: "#fff", fontSize: 12.5, display: "flex", alignItems: "center", justifyContent: "center" }}>{on ? "✓" : ""}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, color: on ? C.inkFaint : C.ink, textDecoration: on ? "line-through" : "none" }}>{d.label}</div>
                {d.note && <div style={{ fontSize: 11.5, color: C.accentDeep, marginTop: 2 }}>{d.note}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Dashboard({ stats, member, setTab }) {
  const maxM = Math.max(...stats.monthly.map(d => d.sum), 1);
  const vatPct = Math.min(100, (stats.gross / 1800000) * 100);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      {member && <div style={{ fontSize: 15, color: C.inkSoft, padding: "0 2px" }}>สวัสดี <span style={{ color: C.ink, fontWeight: 600 }}>{member.name}</span> 👋</div>}
      <YearEndReminder />
      {stats.gross > 0 ? <HeroBalance stats={stats} /> : <EmptyHero onStart={() => setTab("income")} />}
      <Countdown has408={stats.gross408 > 0} />
      <Card>
        <CardTitle>รายได้รายเดือน — เห็นความผันผวนแต่ละเดือน</CardTitle>
        <div style={{ height: 200, marginTop: 8, marginLeft: -8 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.monthly}>
              <XAxis dataKey="m" tick={{ fill: C.inkSoft, fontSize: 11 }} axisLine={{ stroke: C.line }} tickLine={false} />
              <YAxis tickFormatter={(v) => v >= 1000 ? (v / 1000) + "k" : v} tick={{ fill: C.inkFaint, fontSize: 10 }} axisLine={false} tickLine={false} width={34} />
              <Tooltip cursor={{ fill: "rgba(94,92,230,0.08)" }} contentStyle={{ background: "#1C1C1E", border: "none", borderRadius: 12, color: "#fff" }} labelStyle={{ color: "#fff", fontSize: 12 }} itemStyle={{ color: "#9E9CFF" }} formatter={(v) => [baht(v), "รายได้"]} />
              <Bar dataKey="sum" radius={[5, 5, 0, 0]}>{stats.monthly.map((d, i) => <Cell key={i} fill={d.sum === maxM ? C.accent : "rgba(94,92,230,0.4)"} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card>
        <CardTitle>เกณฑ์จด VAT (1,800,000 บาท/ปี)</CardTitle>
        <div style={{ marginTop: 12 }}>
          <div style={{ height: 12, background: C.surface2, borderRadius: 8, overflow: "hidden", border: `1px solid ${C.line}` }}>
            <div style={{ width: vatPct + "%", height: "100%", background: vatPct > 85 ? C.red : C.green, transition: "width .4s" }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7, fontSize: 12.5, color: C.inkSoft }}>
            <span>{baht(stats.gross)} ({Math.round(vatPct)}%)</span>
            <span>{stats.gross >= 1800000 ? "⚠ ต้องจดทะเบียน VAT" : `เหลืออีก ${baht(1800000 - stats.gross)}`}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ───────────── บันทึกรายได้ ───────────── */
const fileKeyOf = (id) => STORE_KEY + "_file_" + id;
const readDataURL = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = rej;
  r.readAsDataURL(file);
});

function DocCell({ entry, label }) {
  const ref = useRef(null);
  const has = !!entry.fileName;
  const download = async () => {
    try {
      const r = await window.storage.get(fileKeyOf(entry.id));
      if (!r || !r.value) { alert("ไม่พบไฟล์ที่บันทึกไว้"); return; }
      const a = document.createElement("a");
      a.href = r.value; a.download = entry.fileName || "document"; a.click();
    } catch (e) { alert("ดาวน์โหลดไม่สำเร็จ"); }
  };
  if (has) {
    return (
      <div style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "rgba(36,138,61,0.1)", border: "1px solid rgba(36,138,61,0.3)", borderRadius: 999, padding: "4px 5px 4px 11px", maxWidth: 210 }}>
        <span style={{ fontSize: 12, color: C.green, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📎 {entry.fileName}</span>
        <button onClick={download} title="ดาวน์โหลด" style={{ ...delBtn, color: C.green, fontSize: 14 }}>⬇</button>
        <button onClick={() => entry._removeFile(entry.id)} title="ลบไฟล์" style={{ ...delBtn, fontSize: 12 }}>✕</button>
      </div>
    );
  }
  return (
    <>
      <button onClick={() => ref.current && ref.current.click()} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color: C.accentDeep, background: "rgba(94,92,230,.08)", border: `1px solid ${C.line}`, borderRadius: 999, padding: "6px 12px", cursor: "pointer" }}>⬆ อัปโหลด{label}</button>
      <input ref={ref} type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={e => { const f = e.target.files[0]; if (f) entry._attachFile(entry.id, f); e.target.value = ""; }} />
    </>
  );
}

function Income({ entries, setEntries, docs, setDocs }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ date: today, brand: "", amount: "", type: "402", wht: "", whtReceived: false, noWht: false });
  const amt = +form.amount || 0;
  const autoWht = Math.round(amt * 0.03);
  const add = () => {
    if (!amt) return;
    const wht = form.noWht ? 0 : (form.wht === "" ? autoWht : (+form.wht || 0));
    setEntries([{ ...form, amount: amt, wht, whtReceived: form.noWht ? false : form.whtReceived, id: Date.now() }, ...entries]);
    setForm({ date: today, brand: "", amount: "", type: "402", wht: "", whtReceived: false, noWht: false });
  };
  const del = async (id) => {
    try { await window.storage.delete(fileKeyOf(id)); } catch (e) {}
    setEntries(entries.filter(e => e.id !== id));
  };
  const attachFile = async (id, file) => {
    if (file.size > 3 * 1024 * 1024) { alert("ไฟล์ใหญ่เกิน 3MB — ลองถ่าย/บันทึกเป็นไฟล์เล็กลง หรือแคปหน้าจอเป็น JPG"); return; }
    let dataUrl;
    try { dataUrl = await readDataURL(file); } catch (e) { alert("อ่านไฟล์ไม่สำเร็จ"); return; }
    try { await window.storage.set(fileKeyOf(id), dataUrl); }
    catch (e) { alert("บันทึกไฟล์ไม่สำเร็จ (อาจใหญ่เกินไป)"); return; }
    setEntries(prev => prev.map(e => e.id === id ? { ...e, fileName: file.name, fileType: file.type } : e));
  };
  const removeFile = async (id) => {
    try { await window.storage.delete(fileKeyOf(id)); } catch (e) {}
    setEntries(prev => prev.map(e => e.id === id ? { ...e, fileName: undefined, fileType: undefined } : e));
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card>
        <CardTitle>เพิ่มงานใหม่</CardTitle>
        <div className="grid2" style={{ marginTop: 12 }}>
          <Field label="วันที่รับเงิน"><input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} style={input} /></Field>
          <Field label="ผู้จ้าง / ลูกค้า / งาน"><input placeholder="เช่น งานรีวิว Brand A, ลูกค้า X" value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} style={input} /></Field>
          <Field label="จำนวนเงิน (บาท)"><input type="number" placeholder="0" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} style={input} /></Field>
          <Field label={form.noWht ? "ภาษีหัก ณ ที่จ่าย" : `หัก ณ ที่จ่าย (auto 3% = ${baht(autoWht)})`}>
            <input type="number" disabled={form.noWht} placeholder={form.noWht ? "0" : String(autoWht)} value={form.noWht ? "0" : form.wht} onChange={e => setForm({ ...form, wht: e.target.value })} style={{ ...input, opacity: form.noWht ? 0.5 : 1 }} />
          </Field>
        </div>

        <div style={{ marginTop: 12 }}>
          <Field label="ประเภทเงินได้">
            <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} style={input}>
              <option value="402">40(2) — รับจ้าง/รีวิว/พรีเซนเตอร์ (หักเหมา 50% ≤100k)</option>
              <option value="408">40(8) — ธุรกิจ/รายได้แพลตฟอร์ม (หักเหมา 60%)</option>
            </select>
          </Field>
          <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 6, lineHeight: 1.5, background: C.surface2, borderRadius: 10, padding: "8px 11px" }}>
            💡 รับจ้าง / ฟรีแลนซ์ / รีวิว / พรีเซนเตอร์ / ค่าคอม → <b style={{ color: C.ink }}>40(2)</b><br />
            ธุรกิจ / ขายของ / ส่วนแบ่งรายได้แพลตฟอร์ม-โฆษณา (YouTube, TikTok) → <b style={{ color: C.ink }}>40(8)</b>
          </div>
        </div>

        <label style={{ display: "flex", alignItems: "flex-start", gap: 9, marginTop: 14, cursor: "pointer", background: form.noWht ? "rgba(94,92,230,.06)" : "transparent", border: `1px solid ${form.noWht ? C.accent : C.line}`, borderRadius: 12, padding: "11px 13px" }}>
          <input type="checkbox" checked={form.noWht} onChange={e => setForm({ ...form, noWht: e.target.checked })} style={{ marginTop: 2 }} />
          <div>
            <div style={{ fontSize: 13.5, color: C.ink, fontWeight: 500 }}>งานนี้ไม่ถูกหัก ณ ที่จ่าย</div>
            <div style={{ fontSize: 11.5, color: C.inkSoft, marginTop: 2, lineHeight: 1.5 }}>เช่น งานต่างประเทศ, รายได้แพลตฟอร์ม/โฆษณา, ผู้จ้างเป็นบุคคลทั่วไป — ไม่มีใบ 50 ทวิ ให้แนบใบเสร็จ/ใบรับเงิน/สลิปแทน</div>
          </div>
        </label>

        <button onClick={add} style={{ ...primaryBtn, width: "100%", marginTop: 16 }}>+ บันทึกงานนี้</button>
        <div style={{ fontSize: 11.5, color: C.inkFaint, marginTop: 8, textAlign: "center" }}>บันทึกงานก่อน แล้วค่อยแนบเอกสารทีหลังได้ — เก็บไว้รอวันยื่นภาษีค่อยดาวน์โหลดออกมา</div>
      </Card>

      <div>
        {entries.length === 0 ? (
          <div style={{ textAlign: "center", color: C.inkFaint, padding: "30px 0", fontSize: 14 }}>ยังไม่มีรายการ — เพิ่มงานแรกของคุณด้านบนได้เลย</div>
        ) : entries.map(e => {
          const ext = { ...e, _attachFile: attachFile, _removeFile: removeFile };
          const docLabel = e.noWht ? "ใบเสร็จ/ใบรับเงิน" : "ใบ 50 ทวิ";
          return (
            <div key={e.id} style={{ ...row, flexDirection: "column", alignItems: "stretch", gap: 11 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 600, color: C.ink, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.brand || "(ไม่ระบุชื่อ)"}</div>
                  <div style={{ fontSize: 12, color: C.inkFaint, marginTop: 2 }}>{new Date(e.date).toLocaleDateString("th-TH", { day: "numeric", month: "short" })} · {e.type === "402" ? "40(2)" : "40(8)"} · {e.noWht ? "ไม่ถูกหัก ณ ที่จ่าย" : `หัก ณ ที่จ่าย ${baht(e.wht)}`}</div>
                </div>
                <div style={{ fontWeight: 700, color: C.ink, fontSize: 15.5, minWidth: 88, textAlign: "right" }}>{baht(e.amount)}</div>
                <button onClick={() => del(e.id)} style={delBtn}>✕</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, borderTop: `1px solid ${C.lineSoft}`, paddingTop: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12, color: C.inkSoft }}>เอกสาร: {docLabel}</span>
                <DocCell entry={ext} label={docLabel} />
              </div>
            </div>
          );
        })}
      </div>

      <Documents docs={docs} setDocs={setDocs} />
    </div>
  );
}

/* ───────────── คำนวณภาษี + ตัวเลือกลดหย่อน ───────────── */
function TaxView({ stats, deductions, setDeductions }) {
  const set = (id, patch) => setDeductions({ ...deductions, [id]: { ...deductions[id], ...patch } });
  const Line = ({ label, value, minus, strong }) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${C.lineSoft}` }}>
      <span style={{ color: strong ? C.ink : C.inkSoft, fontSize: 13.5, fontWeight: strong ? 600 : 400 }}>{label}</span>
      <span style={{ fontWeight: strong ? 600 : 500, color: minus ? C.red : C.ink, fontSize: 14 }}>{minus ? "− " : ""}{baht(value)}</span>
    </div>
  );
  return (
    <div>
      <Card>
        <CardTitle>ขั้นตอนการคำนวณ</CardTitle>
        <div style={{ marginTop: 6 }}>
          <Line label="รายได้รวม 40(2) — รับจ้าง/รีวิว/ไลฟ์" value={stats.gross402} />
          <Line label="หักค่าใช้จ่ายเหมา 50% (สูงสุด 100,000)" value={stats.ded402} minus />
          {stats.gross408 > 0 && <>
            <Line label="รายได้รวม 40(8) — ธุรกิจ" value={stats.gross408} />
            <Line label="หักค่าใช้จ่ายเหมา 60%" value={stats.ded408} minus />
          </>}
          <Line label="ลดหย่อนส่วนตัว (อัตโนมัติ)" value={stats.personal} minus />
          <Line label="ลดหย่อนที่เลือกไว้ด้านล่าง" value={stats.extraAllow} minus />
          <Line label="เงินได้สุทธิ (ฐานคำนวณภาษี)" value={stats.net} strong />
        </div>
      </Card>

      <Card style={{ marginTop: 16 }}>
        <CardTitle>เลือกค่าลดหย่อน — ติ๊กรายการที่คุณมี ระบบใส่จำนวนมาตรฐานให้</CardTitle>
        <div style={{ marginTop: 6 }}>
          {DED_CATALOG.map(g => (
            <div key={g.group} style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11.5, color: C.accentDeep, fontWeight: 600, marginBottom: 6 }}>{g.group}</div>
              {g.items.map(it => {
                const st = deductions[it.id];
                return (
                  <div key={it.id} style={{ padding: "8px 0", borderBottom: `1px solid ${C.lineSoft}` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 9, cursor: "pointer", flex: 1, minWidth: 0 }}>
                        <input type="checkbox" checked={st.on} onChange={e => set(it.id, { on: e.target.checked })} />
                        <span style={{ fontSize: 13.5, color: st.on ? C.ink : C.inkSoft }}>{it.label}</span>
                      </label>
                      {st.on && it.kind === "fixed" && <span style={{ fontWeight: 600, color: C.ink, fontSize: 13.5 }}>{baht(it.value)}</span>}
                      {st.on && it.kind === "person" && (
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <Stepper value={st.count} onChange={v => set(it.id, { count: Math.max(1, Math.min(it.max, v)) })} />
                          <span style={{ fontWeight: 600, color: C.ink, fontSize: 13.5, minWidth: 70, textAlign: "right" }}>{baht(dedValue(it.id, st))}</span>
                        </div>
                      )}
                      {st.on && it.kind === "input" && (
                        <input type="number" value={st.amount} placeholder={it.cap ? `≤${it.cap.toLocaleString()}` : "บาท"} onChange={e => set(it.id, { amount: e.target.value })} style={{ ...input, width: 110, padding: "6px 9px" }} />
                      )}
                    </div>
                    {st.on && it.note && <div style={{ fontSize: 11.5, color: C.inkFaint, marginTop: 4, paddingLeft: 27 }}>{it.note}</div>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, paddingTop: 10, borderTop: `1.5px solid ${C.line}` }}>
          <span style={{ fontWeight: 600, color: C.ink }}>รวมลดหย่อนที่เลือก</span>
          <span style={{ fontFamily: "'Anuphan', sans-serif", fontWeight: 600, fontSize: 18, color: C.accentDeep }}>{baht(stats.extraAllow)}</span>
        </div>
      </Card>

      <Card style={{ marginTop: 16 }}>
        <CardTitle>ภาษีแบบขั้นบันได</CardTitle>
        <div style={{ marginTop: 8 }}>
          {stats.rows.length === 0 ? (
            <div style={{ color: C.green, fontSize: 14, padding: "6px 0" }}>เงินได้สุทธิไม่ถึง 150,000 บาท — ได้รับยกเว้นภาษี 🎉</div>
          ) : stats.rows.map((r, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: `1px solid ${C.lineSoft}`, fontSize: 13 }}>
              <span style={{ color: C.inkSoft }}>{r.range}</span>
              <span style={{ color: C.inkFaint, width: 50, textAlign: "right" }}>{r.rate * 100}%</span>
              <span style={{ color: C.ink, width: 90, textAlign: "right", fontWeight: 500 }}>{baht(r.tax)}</span>
            </div>
          ))}
          {stats.minTax > stats.taxStep && <div style={{ marginTop: 8, fontSize: 12, color: C.red }}>* ใช้ภาษีขั้นต่ำ 0.5% ของเงินได้ (รายได้ 40(2)-(8) เกิน 1 ล้าน)</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14, paddingTop: 12, borderTop: `1.5px solid ${C.line}` }}>
          <span style={{ fontWeight: 600, color: C.ink }}>ภาษีทั้งปี</span>
          <span style={{ fontFamily: "'Anuphan', sans-serif", fontWeight: 600, fontSize: 20, color: C.ink }}>{baht(stats.tax)}</span>
        </div>
        <Line label="หัก ภาษีที่ถูกหัก ณ ที่จ่ายไปแล้ว" value={stats.whtPaid} minus />
        <div style={{ marginTop: 12, background: stats.balance >= 0 ? "rgba(166,68,46,0.08)" : "rgba(61,107,77,0.1)", borderRadius: 12, padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontWeight: 600, color: stats.balance >= 0 ? C.red : C.green }}>{stats.balance >= 0 ? "ต้องจ่ายเพิ่มเมื่อยื่น" : "ขอคืนภาษีได้"}</span>
          <span style={{ fontFamily: "'Anuphan', sans-serif", fontWeight: 600, fontSize: 22, color: stats.balance >= 0 ? C.red : C.green }}>{baht(Math.abs(stats.balance))}</span>
        </div>
      </Card>
    </div>
  );
}

/* ───────────── ยื่นภาษี: คู่มือภาพ + เตรียมยื่น (Premium) ───────────── */
function buildSteps(stats) {
  return [
    { url: "efiling.rd.go.th", heading: "เข้าสู่ระบบ e-Filing",
      fields: [
        { type: "input", label: "เลขประจำตัวประชาชน (ใช้เป็นชื่อผู้ใช้)", value: "1 2345 67890 12 3", hi: true, badge: 1 },
        { type: "input", label: "รหัสผ่าน", value: "••••••••" },
        { type: "button", label: "เข้าสู่ระบบ" },
        { type: "link", label: "ยังไม่มีบัญชี? กดสมัครสมาชิก", hi: true, badge: 2 },
      ],
      notes: [
        { n: 1, text: "กรอกเลขบัตรประชาชน 13 หลัก — ใช้เป็นชื่อผู้ใช้งาน" },
        { n: 2, text: "ยื่นครั้งแรก ต้องกด \"สมัครสมาชิก\" สร้างรหัสผ่านก่อน 1 ครั้ง (ครั้งต่อไปไม่ต้อง)" },
      ]},
    { url: "efiling.rd.go.th", heading: "ยืนยันตัวตนด้วย OTP",
      fields: [
        { type: "otp", hi: true, badge: 1 },
        { type: "button", label: "ยืนยัน" },
        { type: "link", label: "ขอรหัส OTP ใหม่", badge: 2 },
      ],
      notes: [
        { n: 1, text: "ใส่รหัส OTP 6 หลักที่ส่งเข้า SMS มือถือคุณ" },
        { n: 2, text: "ถ้ารหัสหมดอายุกด \"ขอรหัสใหม่\" — จำไว้: สรรพากรไม่ส่งลิงก์ให้กดทางอีเมลเด็ดขาด" },
      ]},
    { url: "efiling.rd.go.th › ยื่นแบบ", heading: "เลือกแบบที่จะยื่น",
      fields: [
        { type: "card", title: "ภ.ง.ด.90", desc: "มีเงินได้หลายประเภท / นอกเหนือเงินเดือน", hi: true, badge: 1, action: "ยื่นแบบ" },
        { type: "card", title: "ภ.ง.ด.91", desc: "มีเฉพาะเงินเดือน 40(1) อย่างเดียว" },
      ],
      notes: [
        { n: 1, text: "อินฟลูฯ รับงานแบรนด์ = มีเงินได้ 40(2) ต้องเลือก \"ภ.ง.ด.90\" แล้วกด \"ยื่นแบบ\"" },
      ]},
    { url: "ภ.ง.ด.90 › ข้อมูลผู้มีเงินได้", heading: "ข้อมูลผู้เสียภาษี & สถานภาพ",
      fields: [
        { type: "info", label: "ชื่อ–สกุล / ที่อยู่", value: "ระบบดึงให้อัตโนมัติ", badge: 1 },
        { type: "select", label: "สถานภาพสมรส", value: "โสด", hi: true, badge: 2 },
      ],
      notes: [
        { n: 1, text: "ตรวจชื่อ-ที่อยู่ที่ระบบดึงมาให้ถูกต้อง" },
        { n: 2, text: "เลือกสถานภาพให้ตรง — มีผลกับสิทธิลดหย่อนคู่สมรส" },
      ]},
    { url: "ภ.ง.ด.90 › เงินได้", heading: "เงินได้ประเภทที่ 2 — รับจ้าง / รับทำงานให้",
      fields: [
        { type: "input", label: "เงินได้ทั้งปี ประเภท 40(2)", value: fmt(stats.gross402 || 850000), hi: true, badge: 1 },
        { type: "input", label: "ภาษีหัก ณ ที่จ่าย (เครดิตคืน)", value: fmt(stats.whtPaid || 25500), hi: true, badge: 2 },
        { type: "input", label: "เลขผู้เสียภาษีผู้จ่ายเงินได้ (แบรนด์)", value: "0 1055 xxxxx xx x", badge: 3 },
      ],
      note: "ไม่ต้องลบค่าใช้จ่ายเอง — ระบบหักเหมา 50% (สูงสุด 100,000) ให้อัตโนมัติ",
      notes: [
        { n: 1, text: "รวมรายได้รับงานแบรนด์/รีวิว/ไลฟ์ทั้งปี ใส่ในช่อง 40(2)" },
        { n: 2, text: "ใส่ยอดภาษีหัก ณ ที่จ่ายรวม (จากใบ 50 ทวิ) เพื่อเป็นเครดิตลดภาษี/ขอคืน" },
        { n: 3, text: "กรอกเลขผู้เสียภาษี 13 หลักของแบรนด์ผู้จ่าย ดูได้จากใบ 50 ทวิ (เพิ่มได้หลายราย)" },
      ]},
    { url: "ภ.ง.ด.90 › ค่าลดหย่อน", heading: "ค่าลดหย่อน",
      fields: [
        { type: "check", label: "ลดหย่อนส่วนตัว 60,000", checked: true, locked: true },
        { type: "check", label: "ประกันสังคม", checked: true, value: fmt(9000), hi: true, badge: 1 },
        { type: "check", label: "RMF / Thai ESG / ประกัน", checked: false, badge: 1 },
      ],
      notes: [
        { n: 1, text: "ติ๊กเฉพาะรายการที่คุณมี แล้วกรอกยอด — ใช้ตัวเลขชุดเดียวกับแท็บ \"คำนวณภาษี\" ในแอปนี้ได้เลย" },
      ]},
    { url: "ภ.ง.ด.90 › สรุป & ยืนยัน", heading: "สรุปการคำนวณ & ยืนยันการยื่น",
      fields: [
        { type: "summary", label: "เงินได้สุทธิ", value: fmt(stats.net) },
        { type: "summary", label: stats.balance >= 0 ? "ภาษีที่ต้องชำระเพิ่ม" : "ภาษีที่ขอคืน", value: fmt(Math.abs(stats.balance)), hi: true, badge: 1 },
        { type: "button", label: "ยืนยันการยื่นแบบ", hi: true, badge: 2 },
      ],
      notes: [
        { n: 1, text: "ตรวจยอดให้ตรงกับที่แอปคำนวณไว้ ถ้าต้องจ่าย ≥3,000 เลือกผ่อน 3 งวดได้ / ถ้าขอคืนผูกพร้อมเพย์ด้วยเลขบัตรประชาชน" },
        { n: 2, text: "กด \"ยืนยันการยื่นแบบ\" แล้วบันทึก/พิมพ์หลักฐานการยื่นเก็บไว้ = เสร็จเรียบร้อย!" },
      ]},
  ];
}

const Badge = ({ n }) => (
  <div style={{ width: 20, height: 20, borderRadius: 10, background: C.accent, color: "#fff", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 1px 4px rgba(176,116,21,.45)" }}>{n}</div>
);
const hiRing = { boxShadow: `0 0 0 2px ${C.accent}, 0 0 0 5px rgba(176,116,21,.2)`, borderColor: C.accent };

function MockField({ f }) {
  const labelEl = f.label ? <div style={{ fontSize: 11.5, color: "#5b6b6e", marginBottom: 4 }}>{f.label}</div> : null;
  const wrapRow = (control) => (
    <div style={{ marginBottom: 12 }}>
      {labelEl}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {control}
        {f.badge && <Badge n={f.badge} />}
      </div>
    </div>
  );
  const box = { flex: 1, background: "#fff", border: "1px solid #d4dadb", borderRadius: 7, padding: "9px 11px", fontSize: 13, color: "#1d2a2c" };
  if (f.type === "input" || f.type === "select")
    return wrapRow(<div style={{ ...box, ...(f.hi ? hiRing : {}), display: "flex", justifyContent: "space-between" }}><span>{f.value}</span>{f.type === "select" && <span style={{ color: "#7c8a8c" }}>▾</span>}</div>);
  if (f.type === "info")
    return wrapRow(<div style={{ ...box, color: "#7c8a8c", fontStyle: "italic" }}>{f.value}</div>);
  if (f.type === "otp")
    return wrapRow(
      <div style={{ display: "flex", gap: 6, padding: f.hi ? 4 : 0, borderRadius: 9, ...(f.hi ? hiRing : {}) }}>
        {[2,4,9,1,7,5].map((d, i) => <div key={i} style={{ width: 30, height: 36, background: "#fff", border: "1px solid #d4dadb", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 600, color: "#1d2a2c" }}>{d}</div>)}
      </div>
    );
  if (f.type === "button")
    return wrapRow(<div style={{ background: PORTAL, color: "#fff", borderRadius: 7, padding: "10px 18px", fontSize: 13.5, fontWeight: 600, ...(f.hi ? hiRing : {}) }}>{f.label}</div>);
  if (f.type === "link")
    return wrapRow(<div style={{ color: PORTAL, fontSize: 13, textDecoration: "underline", padding: "2px 0", ...(f.hi ? { textShadow: "0 0 0", fontWeight: 600 } : {}) }}>{f.label}</div>);
  if (f.type === "card")
    return (
      <div style={{ marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ flex: 1, background: "#fff", border: "1px solid #d4dadb", borderRadius: 9, padding: "11px 13px", display: "flex", justifyContent: "space-between", alignItems: "center", ...(f.hi ? hiRing : {}) }}>
            <div>
              <div style={{ fontWeight: 700, color: "#1d2a2c", fontSize: 14 }}>{f.title}</div>
              <div style={{ fontSize: 11.5, color: "#7c8a8c", marginTop: 1 }}>{f.desc}</div>
            </div>
            {f.action && <div style={{ background: f.hi ? PORTAL : "#e6ebeb", color: f.hi ? "#fff" : "#7c8a8c", fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 6 }}>{f.action}</div>}
          </div>
          {f.badge && <Badge n={f.badge} />}
        </div>
      </div>
    );
  if (f.type === "check")
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, flex: 1, padding: f.hi ? "4px 6px" : 0, borderRadius: 7, ...(f.hi ? hiRing : {}) }}>
          <div style={{ width: 18, height: 18, borderRadius: 4, border: "1px solid " + (f.checked ? PORTAL : "#c2caca"), background: f.checked ? PORTAL : "#fff", color: "#fff", fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{f.checked ? "✓" : ""}</div>
          <span style={{ fontSize: 13, color: f.locked ? "#9aa6a6" : "#1d2a2c", flex: 1 }}>{f.label}</span>
          {f.value && <span style={{ fontSize: 12.5, color: "#1d2a2c", background: "#fff", border: "1px solid #d4dadb", borderRadius: 6, padding: "3px 9px" }}>{f.value}</span>}
        </div>
        {f.badge && <Badge n={f.badge} />}
      </div>
    );
  if (f.type === "summary")
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 9 }}>
        <div style={{ flex: 1, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 11px", borderRadius: 7, background: f.hi ? "rgba(176,116,21,.1)" : "transparent", ...(f.hi ? { boxShadow: `0 0 0 2px ${C.accent}` } : { borderBottom: "1px solid #e6ebeb" }) }}>
          <span style={{ fontSize: 13, color: "#5b6b6e" }}>{f.label}</span>
          <span style={{ fontSize: 15, fontWeight: 700, color: "#1d2a2c" }}>{f.value}</span>
        </div>
        {f.badge && <Badge n={f.badge} />}
      </div>
    );
  return null;
}

function MockScreen({ step }) {
  return (
    <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid #cdd4d4", background: "#eef2f2", boxShadow: "0 10px 30px -12px rgba(20,40,42,.35)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px", background: "#dde4e4", borderBottom: "1px solid #cdd4d4" }}>
        <div style={{ display: "flex", gap: 5 }}>
          {["#e6705b","#e7b14b","#5aa86a"].map(c => <div key={c} style={{ width: 10, height: 10, borderRadius: 5, background: c }} />)}
        </div>
        <div style={{ flex: 1, background: "#fff", borderRadius: 14, padding: "5px 12px", fontSize: 11.5, color: "#5b6b6e", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: "#5aa86a" }}>🔒</span>{step.url}
        </div>
      </div>
      <div style={{ padding: "16px 16px 18px" }}>
        <div style={{ fontSize: 14.5, fontWeight: 700, color: "#143b3f", marginBottom: 14 }}>{step.heading}</div>
        {step.fields.map((f, i) => <MockField key={i} f={f} />)}
        {step.note && <div style={{ fontSize: 11.5, color: "#5b6b6e", background: "#e3efef", borderRadius: 8, padding: "8px 11px", marginTop: 4 }}>💡 {step.note}</div>}
      </div>
    </div>
  );
}

function Tutorial({ steps }) {
  const [i, setI] = useState(0);
  const step = steps[i];
  return (
    <Card style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <CardTitle>★ สอนยื่น ภ.ง.ด.90 แบบจับมือทำ</CardTitle>
        <span style={{ fontSize: 12, color: C.inkFaint }}>ขั้นที่ {i + 1} / {steps.length}</span>
      </div>
      <div style={{ display: "flex", gap: 6, margin: "12px 0 16px", overflowX: "auto", paddingBottom: 4 }}>
        {steps.map((s, k) => (
          <button key={k} onClick={() => setI(k)} style={{
            flexShrink: 0, width: 26, height: 26, borderRadius: 13, cursor: "pointer", fontSize: 12, fontWeight: 600,
            border: "none", fontFamily: "'Anuphan', sans-serif",
            background: k === i ? C.accent : (k < i ? "rgba(61,107,77,.18)" : C.surface2),
            color: k === i ? "#fff" : (k < i ? C.green : C.inkFaint),
          }}>{k < i ? "✓" : k + 1}</button>
        ))}
      </div>
      <MockScreen step={step} />
      <div style={{ marginTop: 16 }}>
        {step.notes.map(no => (
          <div key={no.n} style={{ display: "flex", gap: 10, marginBottom: 10 }}>
            <Badge n={no.n} />
            <div style={{ fontSize: 13.3, color: C.inkSoft, lineHeight: 1.55, flex: 1 }}>{no.text}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} style={{ ...ghostBtn, opacity: i === 0 ? 0.4 : 1 }}>← ก่อนหน้า</button>
        {i < steps.length - 1
          ? <button onClick={() => setI(i + 1)} style={{ ...primaryBtn, padding: "0 20px", background: C.accent }}>ขั้นต่อไป →</button>
          : <span style={{ alignSelf: "center", color: C.green, fontWeight: 600, fontSize: 13.5 }}>✓ ครบทุกขั้นแล้ว!</span>}
      </div>
    </Card>
  );
}

function PremiumGate({ steps, member, setMember, setTab }) {
  return (
    <Card style={{ marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 16 }}>🔒</span>
        <CardTitle>สอนยื่นจับมือทำ + เตรียมยื่นกึ่งอัตโนมัติ</CardTitle>
      </div>
      <div style={{ position: "relative", marginTop: 12, borderRadius: 16, overflow: "hidden", maxHeight: 210 }}>
        <div style={{ filter: "blur(3px)", opacity: 0.9, pointerEvents: "none", transform: "translateZ(0)" }}>
          <MockScreen step={steps[4]} />
        </div>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: "linear-gradient(180deg, rgba(245,245,247,0.25), rgba(245,245,247,0.94))" }}>
          <div style={{ fontSize: 26 }}>🔒</div>
          <div style={{ fontWeight: 700, fontSize: 17, color: C.ink, letterSpacing: -0.3 }}>สอนยื่นแบบจับมือทำ ทีละขั้น</div>
          <div style={{ fontSize: 12.5, color: C.inkSoft }}>เข้าสู่ระบบเพื่อใช้ฟรี — ภาพชี้ชัดว่ากรอกตรงไหน</div>
        </div>
      </div>
      <ul style={{ fontSize: 13, color: C.inkSoft, margin: "14px 0", paddingLeft: 18, lineHeight: 1.9 }}>
        <li>คู่มือภาพ {steps.length} ขั้น ตั้งแต่ล็อกอินจนกดยืนยันยื่น</li>
        <li>ตัววางแผนลดหย่อนสู่ภาษี 0 + สไลเดอร์จำลองซื้อ</li>
        <li>เตรียมยอดทุกช่อง ภ.ง.ด.90 พร้อมปุ่มคัดลอก + ลิงก์ e-Filing</li>
      </ul>
      <button onClick={() => setTab("profile")} style={{ ...primaryBtn, width: "100%" }}>เข้าสู่ระบบ / สมัครสมาชิก (ฟรี)</button>
      <div style={{ fontSize: 11, color: C.inkFaint, marginTop: 8, textAlign: "center" }}>ช่วงเปิดตัวใช้ฟรีทุกฟีเจอร์ — แค่สมัคร/เข้าสู่ระบบก็ใช้งานได้เลย</div>
    </Card>
  );
}

function PrepareTable({ stats, setTab }) {
  const [copied, setCopied] = useState("");
  const copy = (key, val) => { try { navigator.clipboard.writeText(String(Math.round(val))); setCopied(key); setTimeout(() => setCopied(""), 1400); } catch (e) {} };
  const fields = [
    ["เงินได้ 40(2) รับจ้าง/รีวิว", stats.gross402],
    ["เงินได้ 40(8) ธุรกิจ", stats.gross408],
    ["ค่าลดหย่อนรวม (ส่วนตัว+ที่เลือก)", stats.personal + stats.extraAllow],
    ["เงินได้สุทธิ", stats.net],
    ["ภาษีที่คำนวณได้", stats.tax],
    ["ภาษีหัก ณ ที่จ่าย (เครดิต)", stats.whtPaid],
    [stats.balance >= 0 ? "ยอดต้องชำระเพิ่ม" : "ยอดขอคืน", Math.abs(stats.balance)],
  ];
  return (
    <Card style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <CardTitle>★ เตรียมยื่น ภ.ง.ด.90 — คัดลอกไปวางในระบบ</CardTitle>
        <button onClick={() => setTab("profile")} style={{ ...delBtn, fontSize: 11.5 }}>จัดการบัญชี</button>
      </div>
      <div style={{ marginTop: 10 }}>
        {fields.map(([label, val], i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: `1px solid ${C.lineSoft}` }}>
            <span style={{ fontSize: 13.5, color: C.inkSoft, flex: 1 }}>{label}</span>
            <span style={{ fontWeight: 600, color: C.ink, fontSize: 14, minWidth: 90, textAlign: "right" }}>{baht(val)}</span>
            <button onClick={() => copy(label, val)} style={{ ...tag, cursor: "pointer", marginLeft: 10, background: copied === label ? "rgba(61,107,77,0.14)" : C.surface, color: copied === label ? C.green : C.accentDeep, borderColor: C.line }}>{copied === label ? "คัดลอกแล้ว ✓" : "คัดลอก"}</button>
          </div>
        ))}
      </div>
      <a href="https://efiling.rd.go.th/rd-cms/" target="_blank" rel="noopener noreferrer" style={{ display: "block", textDecoration: "none" }}>
        <button style={{ ...primaryBtn, width: "100%", marginTop: 14, background: C.accent }}>เปิดระบบ e-Filing กรมสรรพากร เพื่อยื่นจริง ↗</button>
      </a>
      <div style={{ fontSize: 11.5, color: C.inkFaint, marginTop: 8, lineHeight: 1.6 }}>คัดลอกตัวเลขแต่ละช่องไปวางในแบบฟอร์มสรรพากร แล้วยืนยันการยื่นในระบบทางการด้วยตัวคุณเอง (ด่าน OTP เป็นความปลอดภัยของบัญชีคุณ)</div>
    </Card>
  );
}

function AdviceCard({ stats, deductions }) {
  const [sim, setSim] = useState(0);
  const cur = (id) => dedValue(id, deductions[id]);
  const toZero = Math.max(0, stats.net - 150000);     // ลดหย่อนเพิ่มเท่านี้ → ภาษี 0
  const wht = stats.whtPaid;
  const simMax = Math.max(0, Math.round(toZero / 1000) * 1000);
  const simV = Math.min(sim, simMax);
  const newNet = Math.max(0, stats.net - simV);
  const newTax = Math.max(calcTax(newNet).total, stats.gross > 1000000 ? stats.gross * 0.005 : 0);
  const saved = Math.max(0, stats.tax - newTax);
  const newBalance = newTax - wht;

  // ช่องทางลดหย่อนที่ยังเหลือเพดาน
  const retireUsed = cur("pension") + cur("rmf") + cur("nsf");
  const opts = [
    { label: "ซื้อประกันชีวิต / สุขภาพเพิ่ม", room: Math.max(0, 100000 - cur("lifeIns")) },
    { label: "ซื้อกองทุน RMF / ประกันบำนาญเพิ่ม", room: Math.max(0, Math.min(stats.gross * 0.3, 500000) - retireUsed) },
    { label: "ซื้อกองทุน Thai ESG เพิ่ม", room: Math.max(0, Math.min(stats.gross * 0.3, 300000) - cur("thaiESG")) },
    { label: "บริจาคเพิ่ม (สถานศึกษา/รพ.รัฐ ได้ 2 เท่า)", room: Math.max(0, Math.round(stats.net * 0.1)) },
    { label: "ใช้สิทธิ Easy E-Receipt (e-Tax)", room: Math.max(0, 50000 - cur("easyReceipt")) },
  ].filter(o => o.room > 0);

  const refundSteps = [
    "ในแบบ ภ.ง.ด.90 เลือก \"มีความประสงค์ขอคืนภาษี\" (ติ๊กช่องขอคืน) ตอนยืนยันการยื่น",
    "ผูกพร้อมเพย์กับเลขบัตรประชาชน 13 หลักไว้ก่อน — ช่องทางที่เร็วที่สุด เงินเข้าตรงบัญชี",
    "ติดตามสถานะที่เมนู \"My Tax Account\" บน rd.go.th หรือแอป D-MyTax (ดูได้ว่าอนุมัติ/โอนแล้ว)",
    "ปกติได้เงินคืน ~3–7 วันทำการหลังอนุมัติ ถ้าถูกขอเอกสารเพิ่ม อัปโหลดผ่านระบบให้ครบจะได้เร็วขึ้น",
  ];

  // สถานการณ์: ได้คืน / ไม่เสีย / ต้องเสีย
  const refund = stats.balance < -0.5;
  const zeroTax = stats.tax <= 0.5;

  return (
    <Card style={{ marginTop: 16 }}>
      <CardTitle>★ วางแผนให้จ่ายภาษีน้อยที่สุด</CardTitle>

      {refund ? (
        <div style={{ marginTop: 12, background: "rgba(61,107,77,0.1)", border: `1px solid rgba(61,107,77,0.3)`, borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 18, fontWeight: 600, color: C.green }}>🎉 คุณได้เงินคืน ~{baht(-stats.balance)}</div>
          <div style={{ fontSize: 13, color: C.inkSoft, marginTop: 4 }}>อย่าลืม "ยื่นแบบเพื่อขอคืน" — ไม่ยื่น = ไม่ได้เงินคืนนะครับ เงินก้อนนี้เป็นของคุณ</div>
        </div>
      ) : zeroTax ? (
        <div style={{ marginTop: 12, background: "rgba(61,107,77,0.1)", border: `1px solid rgba(61,107,77,0.3)`, borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 18, fontWeight: 600, color: C.green }}>🎉 คุณไม่ต้องเสียภาษีแล้ว</div>
          {wht > 0 && <div style={{ fontSize: 13, color: C.inkSoft, marginTop: 4 }}>และยังขอคืนภาษีหัก ณ ที่จ่าย {baht(wht)} ได้ทั้งหมด — อย่าลืมยื่นเพื่อขอคืน!</div>}
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div style={{ background: "#1C1C1E", color: "#fff", borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ fontSize: 12, color: "rgba(241,233,214,.65)" }}>ตอนนี้ต้องจ่ายเพิ่ม {baht(stats.balance)}</div>
            <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 19, fontWeight: 600, marginTop: 3, lineHeight: 1.35 }}>
              ลดหย่อน/ลงทุนเพิ่มอีก <span style={{ color: "#F0C36B" }}>{baht(toZero)}</span> จะไม่ต้องเสียภาษีเลย
            </div>
            {wht > 0 && <div style={{ fontSize: 12.5, color: "#9FD3AE", marginTop: 5 }}>แถมได้ภาษีหัก ณ ที่จ่าย {baht(wht)} คืนเต็มจำนวนด้วย</div>}
          </div>
          <div style={{ fontSize: 12.5, color: C.inkSoft, margin: "12px 0 6px" }}>เลือกช่องทางไหนก็ได้ หรือผสมกันให้รวม ~{baht(toZero)} (ต้องทำก่อน 31 ธ.ค.):</div>
          {opts.map((o, i) => {
            const enough = o.room >= toZero;
            return (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${C.lineSoft}` }}>
                <span style={{ fontSize: 13.3, color: C.ink, flex: 1, paddingRight: 8 }}>{o.label}</span>
                <span style={{ fontSize: 12.5, color: C.inkSoft, whiteSpace: "nowrap" }}>ได้อีก ~{baht(o.room)}</span>
                {enough && <span style={{ ...tag, marginLeft: 8, background: "rgba(61,107,77,0.14)", color: C.green, borderColor: "rgba(61,107,77,0.3)" }}>พอเลย!</span>}
              </div>
            );
          })}
          <div style={{ fontSize: 12, color: C.inkFaint, marginTop: 8, lineHeight: 1.6 }}>เช่น บริจาคหรือซื้อประกัน/กองทุนเพิ่มอีก ~{baht(toZero)} แล้วกลับมาใส่ในแท็บ "คำนวณภาษี" ระบบจะอัปเดตให้เห็นว่าเหลือ 0</div>
          {simMax > 0 && (
            <div style={{ marginTop: 14, background: C.surface2, borderRadius: 12, padding: "14px 16px", border: `1px solid ${C.line}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.accentDeep }}>🧪 จำลองซื้อลดหย่อนเพิ่ม</span>
                <span style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 19, fontWeight: 600, color: C.ink }}>{baht(simV)}</span>
              </div>
              <input type="range" min={0} max={simMax} step={1000} value={simV} onChange={e => setSim(+e.target.value)} style={{ width: "100%", marginTop: 10, accentColor: C.accent }} />
              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                <div style={{ flex: 1, background: C.surface, borderRadius: 9, padding: "9px 11px" }}>
                  <div style={{ fontSize: 11, color: C.inkFaint }}>ภาษีใหม่</div>
                  <div style={{ fontWeight: 600, color: C.ink, fontSize: 15 }}>{baht(newTax)}</div>
                </div>
                <div style={{ flex: 1, background: C.surface, borderRadius: 9, padding: "9px 11px" }}>
                  <div style={{ fontSize: 11, color: C.inkFaint }}>ประหยัดได้</div>
                  <div style={{ fontWeight: 600, color: C.green, fontSize: 15 }}>{baht(saved)}</div>
                </div>
              </div>
              <div style={{ marginTop: 10, fontSize: 13, color: newTax <= 0.5 ? C.green : C.inkSoft, fontWeight: newTax <= 0.5 ? 600 : 400 }}>
                {newTax <= 0.5 ? "🎉 ภาษีเหลือ 0 แล้ว!" : (newBalance >= 0 ? `เหลือต้องจ่าย ${baht(newBalance)}` : `กลายเป็นได้คืน ${baht(-newBalance)}`)}
                {newBalance < 0 && newTax > 0.5 ? "" : ""}
              </div>
              <div style={{ fontSize: 11, color: C.inkFaint, marginTop: 6 }}>ลากเพื่อดูว่าถ้าซื้อประกัน/กองทุนหรือบริจาคเพิ่มเท่านี้ ภาษีจะลดเหลือเท่าไหร่</div>
            </div>
          )}
        </div>
      )}

      {/* วิธีขอเงินคืน */}
      {(refund || zeroTax || wht > 0) && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: C.accentDeep, marginBottom: 8 }}>💰 ได้เงินคืน — วิธีกดขอคืน</div>
          {refundSteps.map((t, i) => (
            <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8 }}>
              <div style={{ width: 18, height: 18, borderRadius: 9, background: C.green, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{i + 1}</div>
              <div style={{ fontSize: 13, color: C.inkSoft, lineHeight: 1.55, flex: 1 }}>{t}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ fontSize: 11, color: C.inkFaint, marginTop: 12, lineHeight: 1.6 }}>เพดานลดหย่อนคำนวณจากตัวเลขของคุณเพื่อเป็นไอเดียเบื้องต้น การซื้อประกัน/กองทุนมีเงื่อนไขและความเสี่ยง ควรศึกษาก่อนตัดสินใจ และนี่ไม่ใช่คำแนะนำการลงทุน/ภาษีอย่างเป็นทางการ</div>
    </Card>
  );
}

function FileTab({ stats, entries, member, setMember, deductions, setTab }) {
  const steps = buildSteps(stats);
  const missing50 = entries.filter(e => !e.noWht && e.wht > 0 && !e.fileName).length;
  const deadline = [
    { k: "ภ.ง.ด.90 (กระดาษ)", v: "1 ม.ค. – 31 มี.ค. 2569" },
    { k: "ภ.ง.ด.90 (ออนไลน์)", v: "1 ม.ค. – ~8 เม.ย. 2569" },
    { k: "ภ.ง.ด.94 ครึ่งปี", v: stats.gross408 > 0 ? "1 ก.ค. – 30 ก.ย. (มี 40(8) ต้องยื่น)" : "ไม่ต้องยื่น (รายได้เป็น 40(2))" },
  ];
  return (
    <div>
      <Card style={{ background: "#1C1C1E", color: "#fff" }}>
        <div style={{ fontSize: 12.5, color: "rgba(241,233,214,0.7)" }}>เคล็ดลับสำหรับรายได้ที่ไม่แน่นอน</div>
        <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 18, marginTop: 4, lineHeight: 1.4 }}>กันเงินไว้ {stats.gross > 0 ? Math.round((stats.tax / stats.gross) * 100) : 0}% ของทุกงาน ≈ {baht(stats.gross > 0 ? stats.tax / 12 : 0)}/เดือน เข้าบัญชี "เงินภาษี" แยกไว้</div>
      </Card>

      <Card style={{ marginTop: 16 }}>
        <CardTitle>กำหนดเวลายื่น (ฟรี)</CardTitle>
        <div style={{ marginTop: 8 }}>
          {deadline.map((d, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.lineSoft}`, fontSize: 13.5 }}>
              <span style={{ color: C.inkSoft }}>{d.k}</span><span style={{ color: C.ink, fontWeight: 500, textAlign: "right" }}>{d.v}</span>
            </div>
          ))}
          {missing50 > 0 && <div style={{ fontSize: 12.5, color: C.red, marginTop: 8 }}>⚠ ยังขาดใบ 50 ทวิ อีก {missing50} ใบ — ตามเก็บจากแบรนด์ก่อนยื่น</div>}
        </div>
        <div style={{ fontSize: 11.5, color: C.inkFaint, marginTop: 8, lineHeight: 1.6 }}>⚠ สรรพากรย้ำ: ไม่มีนโยบายส่งอีเมล/SMS ให้กดลิงก์คืนภาษี อย่าหลงกลมิจฉาชีพ ยื่นผ่าน efiling.rd.go.th เท่านั้น</div>
      </Card>

      {member ? (
        <>
          <Tutorial steps={steps} />
          <AdviceCard stats={stats} deductions={deductions} />
          <PrepareTable stats={stats} setTab={setTab} />
        </>
      ) : (
        <PremiumGate steps={steps} member={member} setMember={setMember} setTab={setTab} />
      )}
    </div>
  );
}


/* ───────────── ผู้ช่วย AI ───────────── */
function Assistant({ stats, entries }) {
  const [msgs, setMsgs] = useState([{ role: "assistant", text: "สวัสดีครับ ผมเป็นผู้ช่วยภาษีของคุณ ถามได้เลย เช่น เดือนนี้ควรกันเงินภาษีเท่าไหร่ ได้งานก้อนใหญ่แล้วภาษีเพิ่มแค่ไหน หรือควรซื้อกองทุน/ประกันลดหย่อนเท่าไหร่ถึงคุ้ม" }]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView?.({ behavior: "smooth" }); }, [msgs, busy]);
  const context = `ข้อมูลภาษีปัจจุบัน (ปีภาษี 2568, บาท): รายได้รวม ${Math.round(stats.gross)} | 40(2) ${Math.round(stats.gross402)} | 40(8) ${Math.round(stats.gross408)} | ลดหย่อนที่เลือก ${Math.round(stats.extraAllow)} | เงินได้สุทธิ ${Math.round(stats.net)} | ภาษีทั้งปี ${Math.round(stats.tax)} | หัก ณ ที่จ่ายแล้ว ${Math.round(stats.whtPaid)} | คงเหลือ(บวก=จ่ายเพิ่ม) ${Math.round(stats.balance)} | จำนวนงาน ${entries.length}`;
  const ask = async () => {
    const text = q.trim(); if (!text || busy) return;
    const next = [...msgs, { role: "user", text }]; setMsgs(next); setQ(""); setBusy(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 1000,
          system: `คุณคือผู้ช่วยบัญชีและภาษีส่วนบุคคลสำหรับอินฟลูเอนเซอร์/สายไลฟ์สดในไทย ตอบภาษาไทย กระชับ ใช้ตัวเลขจริงจากบริบท อ้างเกณฑ์ภาษีเงินได้บุคคลธรรมดา 2568 (40(2) หักเหมา 50% ≤100,000, ลดหย่อนส่วนตัว 60,000, ขั้นบันได 0-35%, หัก ณ ที่จ่าย 3%, ภ.ง.ด.90 ยื่น ม.ค.-มี.ค. ออนไลน์ถึง ~8 เม.ย.). เตือนว่าเป็นการประเมินเบื้องต้น ไม่ใช่คำแนะนำทางภาษีอย่างเป็นทางการ ห้ามแต่งตัวเลขนอกบริบท\n\n${context}`,
          messages: next.map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text })),
        }),
      });
      const data = await res.json();
      const reply = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
      setMsgs([...next, { role: "assistant", text: reply || "ขออภัยครับ ตอบไม่ได้ตอนนี้ ลองใหม่นะครับ" }]);
    } catch (e) { setMsgs([...next, { role: "assistant", text: "เชื่อมต่อไม่ได้ตอนนี้ครับ ลองใหม่อีกครั้ง" }]); }
    finally { setBusy(false); }
  };
  const chips = ["เดือนนี้ควรกันเงินภาษีเท่าไหร่?", "ได้งานเพิ่ม 100,000 ภาษีเพิ่มเท่าไหร่?", "ซื้อ RMF เท่าไหร่ถึงคุ้ม?", "ต้องยื่นครึ่งปีไหม?"];
  return (
    <Card style={{ display: "flex", flexDirection: "column", height: 450 }}>
      <CardTitle>คุยกับผู้ช่วย AI</CardTitle>
      <div style={{ flex: 1, overflowY: "auto", margin: "10px -4px", padding: "0 4px" }}>
        {msgs.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", marginBottom: 10 }}>
            <div style={{ maxWidth: "82%", padding: "10px 13px", borderRadius: 14, fontSize: 13.8, lineHeight: 1.55, whiteSpace: "pre-wrap", background: m.role === "user" ? C.ink : C.surface2, color: m.role === "user" ? C.paper : C.ink, border: m.role === "user" ? "none" : `1px solid ${C.line}` }}>{m.text}</div>
          </div>
        ))}
        {busy && <div style={{ color: C.inkFaint, fontSize: 13, padding: "2px 4px" }}>กำลังคิด…</div>}
        <div ref={endRef} />
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {chips.map(c => <button key={c} onClick={() => setQ(c)} style={{ ...tag, cursor: "pointer", background: C.surface, color: C.accentDeep, borderColor: C.line }}>{c}</button>)}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && ask()} placeholder="พิมพ์คำถามเรื่องภาษี…" style={{ ...input, flex: 1 }} />
        <button onClick={ask} disabled={busy} style={{ ...primaryBtn, padding: "0 18px", opacity: busy ? 0.6 : 1 }}>ถาม</button>
      </div>
    </Card>
  );
}

/* ───────────── ชิ้นส่วน UI ───────────── */
function Stepper({ value, onChange }) {
  return (
    <div style={{ display: "flex", alignItems: "center", border: `1px solid ${C.line}`, borderRadius: 8, overflow: "hidden" }}>
      <button onClick={() => onChange(value - 1)} style={stepBtn}>−</button>
      <span style={{ minWidth: 22, textAlign: "center", fontSize: 13.5, color: C.ink }}>{value}</span>
      <button onClick={() => onChange(value + 1)} style={stepBtn}>+</button>
    </div>
  );
}
function Stat({ label, value, sub, accent }) {
  return (
    <Card>
      <div style={{ fontSize: 11.5, letterSpacing: 0.5, color: C.inkSoft }}>{label}</div>
      <div style={{ fontFamily: "'Anuphan', sans-serif", fontSize: 24, fontWeight: 600, color: accent ? C.accentDeep : C.ink, margin: "5px 0 2px" }}>{value}</div>
      <div style={{ fontSize: 11.5, color: C.inkFaint }}>{sub}</div>
    </Card>
  );
}
const Card = ({ children, style }) => <div style={{ background: C.surface, borderRadius: 20, padding: 20, boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px -16px rgba(0,0,0,0.18)", ...style }}>{children}</div>;
const CardTitle = ({ children }) => <div style={{ fontSize: 14.5, fontWeight: 700, color: C.ink, letterSpacing: -0.2 }}>{children}</div>;
const Field = ({ label, children }) => <label style={{ display: "block" }}><span style={{ fontSize: 12, color: C.inkSoft, display: "block", marginBottom: 5 }}>{label}</span>{children}</label>;

const wrap = { fontFamily: "'Anuphan', sans-serif", background: C.paper, minHeight: "100vh", padding: "20px 14px", boxSizing: "border-box", color: C.ink };
const sheet = { maxWidth: 720, margin: "0 auto", overflow: "visible" };
const grid3 = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 };
const input = { width: "100%", boxSizing: "border-box", padding: "11px 13px", borderRadius: 12, border: `1px solid ${C.line}`, background: C.paper, color: C.ink, fontSize: 14, fontFamily: "'Anuphan', sans-serif", outline: "none" };
const primaryBtn = { background: "linear-gradient(135deg, var(--accent), #8E8CFF)", color: "#fff", border: "none", borderRadius: 12, padding: "11px 16px", fontSize: 14.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Anuphan', sans-serif", height: 44, boxShadow: "0 6px 16px -7px rgba(94,92,230,.55)" };
const delBtn = { background: "none", border: "none", color: C.inkFaint, cursor: "pointer", fontSize: 13, padding: 4, lineHeight: 1 };
const ghostBtn = { background: C.surface2, color: C.ink, border: "none", borderRadius: 12, padding: "0 18px", height: 44, fontSize: 14.5, fontWeight: 600, cursor: "pointer", fontFamily: "'Anuphan', sans-serif" };
const stepBtn = { background: C.surface2, border: "none", color: C.ink, cursor: "pointer", width: 26, height: 28, fontSize: 16, lineHeight: 1, borderRadius: 7 };
const row = { display: "flex", alignItems: "center", gap: 12, background: C.surface, borderRadius: 16, padding: "13px 15px", marginBottom: 8, boxShadow: "0 1px 2px rgba(0,0,0,0.04)" };
const tag = { fontSize: 11.5, padding: "4px 10px", borderRadius: 999, border: `1px solid ${C.line}`, fontFamily: "'Anuphan', sans-serif", whiteSpace: "nowrap", fontWeight: 500 };
const tabBtn = (active) => ({ background: active ? C.surface : "transparent", border: "none", cursor: "pointer", padding: "8px 15px", fontSize: 13.5, fontFamily: "'Anuphan', sans-serif", color: active ? C.ink : C.inkSoft, fontWeight: active ? 600 : 500, borderRadius: 10, whiteSpace: "nowrap", boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none", transition: "all .15s" });

function Fonts() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Anuphan:wght@300;400;500;600;700&display=swap');
      [data-theme="light"]{--paper:#F5F5F7;--surface:#FFFFFF;--surface2:#F0F0F4;--ink:#1D1D1F;--inkSoft:#6E6E73;--inkFaint:#A1A1A8;--accent:#5E5CE6;--accentDeep:#4B49C8;--green:#248A3D;--red:#D83A2E;--line:rgba(0,0,0,0.08);--lineSoft:rgba(0,0,0,0.045);--bar:rgba(245,245,247,0.82);}
      [data-theme="dark"]{--paper:#0A0A0C;--surface:#1C1C1E;--surface2:#2C2C2E;--ink:#F5F5F7;--inkSoft:#A1A1AA;--inkFaint:#6E6E73;--accent:#7D7BFF;--accentDeep:#9E9CFF;--green:#32D74B;--red:#FF6961;--line:rgba(255,255,255,0.12);--lineSoft:rgba(255,255,255,0.07);--bar:rgba(10,10,12,0.82);}
      .grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
      @media (max-width:540px){ .grid2{grid-template-columns:1fr;} }
      @keyframes fadeUp{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:none;}}
      @keyframes pop{from{opacity:0;transform:scale(.97) translateY(6px);}to{opacity:1;transform:none;}}
      .tab-enter>*{animation:fadeUp .35s ease both;}
      .coach{animation:pop .3s ease both;}
      .appbar{position:sticky;top:0;z-index:20;background:var(--bar);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--lineSoft);}
      * { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; box-sizing: border-box; }
      input, button, select { font-family: 'Anuphan', sans-serif; }
      input::placeholder { color: ${C.inkFaint}; }
      input:focus, select:focus { border-color: ${C.accent} !important; box-shadow: 0 0 0 3px rgba(94,92,230,0.18); }
      button { transition: transform .12s ease, opacity .15s ease; }
      button:active { transform: scale(0.97); }
      input[type=range] { accent-color: ${C.accent}; height: 4px; }
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.18); border-radius: 8px; }
      ::-webkit-scrollbar-track { background: transparent; }
    `}</style>
  );
}
