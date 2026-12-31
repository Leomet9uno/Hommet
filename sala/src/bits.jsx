import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { entra } from "./curve.js";
/* global T, dec, ICON_CDN, ROUTER */

export const COL = { ok: [74, 222, 150], wait: [255, 176, 46], bad: [255, 74, 56] };
export const rgb = (s, a = 1) => `rgba(${COL[s].join()},${a})`;
const cubic = `cubic-bezier(${entra})`;

// i numeri girano da zero solo la prima volta, poi solo le cifre che cambiano
// numbers roll from zero only the first time, then just the digits that change
const LAST = {};
export function Num({ id, v, d = 0 }) {
  const [n, set] = useState(LAST[id] ?? 0);
  useEffect(() => { const first = LAST[id] == null; LAST[id] = v; const t = setTimeout(() => set(v), first ? 120 : 0); return () => clearTimeout(t); }, [v]);
  if (typeof v !== "number") return <>{v ?? "–"}</>;
  return <NumberFlow value={n} locales={T("it-IT", "en-GB")} format={{ minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" }}
    transformTiming={{ duration: 1000, easing: cubic }} spinTiming={{ duration: 1100, easing: cubic }} opacityTiming={{ duration: 300, easing: "ease-out" }} />;
}

export const Bars = ({ data }) => {
  const max = Math.max(1, ...data);
  return <div className="q-bars">{data.map((v, i) => <motion.i key={i} className={i === data.length - 1 ? "is-hi" : ""} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }}
    transition={{ duration: .7, delay: .1 + i * .018, ease: entra }} style={{ height: Math.max(2, v / max * 100) + "%" }} />)}</div>;
};

const tone = v => (v === 0 ? rgb("bad") : v === 2 ? rgb("wait") : v == null ? "rgba(238,243,239,.1)" : undefined);
export const Cells = ({ data, h = 14, n }) => {
  const d = n ? data.slice(-n) : data;
  return <div className="q-cells" style={{ height: h }}>{d.map((v, i) => <motion.i key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * .012, duration: .3 }} style={{ background: tone(v) }} />)}</div>;
};
export const Ticks = ({ share, n = 40 }) => <div className="q-ticks">{Array.from({ length: n }, (_, i) => <i key={i} className={i < Math.round(share * n) ? "is-on" : ""} />)}</div>;

/* Anello a tacche: spazio usato / tick ring: used space */
export function Ring({ size, share, children }) {
  const N = 96;
  return <div className="q-ring" style={{ width: size, height: size }}>
    <svg viewBox="-100 -100 200 200" aria-hidden="true">{Array.from({ length: N }, (_, i) => {
      const on = i / N < share;
      return <motion.line key={i} x1="0" x2="0" y1="-97" transform={`rotate(${i / N * 360})`} strokeWidth="2.6" strokeLinecap="round" stroke="#eef3ef"
        initial={{ y2: -94, opacity: 0 }} animate={{ y2: on ? -78 : -87, opacity: on ? 1 : .24 }} transition={{ duration: .6, delay: .1 + i * .009, ease: entra }} />;
    })}</svg>
    <div className="q-mid">{children}</div></div>;
}

/* Da oggi al giorno in cui si riempie, al ritmo attuale / from today to the day it fills up, at the current pace */
export function Forecast({ used, tot, w, h }) {
  const y = v => h - 6 - v / tot * (h - 28), a = y(used), b = y(tot);
  return <svg className="q-growth" width={w} height={h}>
    <defs><linearGradient id="q-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
    <line x1="0" x2={w} y1={b} y2={b} stroke="#fff" strokeOpacity=".22" /><text x="0" y={b + 18}>{T("pieno", "full")}, {dec(tot, 1)} TiB</text>
    <motion.path d={`M6 ${a}L${w - 6} ${b}V${h}H6Z`} fill="url(#q-g)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .6, duration: .8 }} />
    <motion.line x1="6" y1={a} x2={w - 6} y2={b} stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5, duration: .7 }} />
    <circle cx="6" cy={a} r="5" fill="#fff" /><text x="18" y={Math.min(h - 4, a + 20)} className="is-now">{T("oggi", "today")}, {dec(used, 1)} TiB</text></svg>;
}

// Pulsante che chiede conferma: il primo tocco domanda, il secondo esegue / asks first: tap once to ask, twice to run
export function Confirm({ label, busy, done, run, cls = "" }) {
  const [s, set] = useState("idle"), [err, setErr] = useState(""), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const later = (x, ms) => { clearTimeout(t.current); t.current = setTimeout(() => set(x), ms); };
  const click = async e => {
    e.stopPropagation(); e.preventDefault();
    if (s === "busy" || s === "done") return;
    if (s !== "ask") { set("ask"); later("idle", 4000); return; }
    clearTimeout(t.current); set("busy");
    try { await run(); set("done"); later("idle", 30000); } catch (x) { setErr(x.message || ""); set("err"); later("idle", 8000); }
  };
  return <button type="button" className={`q-btn ${cls} is-${s}`} onClick={click} onPointerDown={e => e.stopPropagation()} aria-live="polite">
    {s === "idle" ? label : s === "ask" ? T("Tocca di nuovo per confermare", "Tap again to confirm") : s === "busy" ? busy : s === "done" ? done : T("Non riuscito: ", "Failed: ") + err}</button>;
}

export function Icon({ a }) {
  const [ko, set] = useState(false);
  useEffect(() => set(false), [a.icona]);
  if (a.icona === "router") return <span className="q-ico" dangerouslySetInnerHTML={{ __html: ROUTER }} />;
  if (!a.icona || ko) return <span className="q-ico">{a.nome.slice(0, 2)}</span>;
  return <span className="q-ico"><img src={a.icona.startsWith("http") ? a.icona : ICON_CDN + a.icona + ".png"} alt="" decoding="async" draggable="false" onError={() => set(true)} /></span>;
}
export const Glyph = ({ svg }) => <span className="q-gl" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
