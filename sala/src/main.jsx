// Tema "Sala di controllo" di Hommet / Hommet's "Control room" theme.
// Si carica solo quando il tema è scelto e usa le funzioni già presenti in static/app.js.
// Loaded only when the theme is selected; it uses the functions already in static/app.js.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { motion, AnimatePresence, Reorder, useDragControls, useMotionValue, useTransform, animate, MotionConfig } from "motion/react";
import { entra, esce, sposta, apre, allarme, dito } from "./curve.js";
import { startLight, light } from "./light.js";
import { place, isPhone } from "./place.js";
import { house, card } from "./model.js";
import { Body } from "./body.jsx";
import { COL, rgb, Icon, Glyph } from "./bits.jsx";
/* global D, T, WIDGETS, SEARCH, EDIT_ICON, THEME_ICON, GEAR_ICON, layout, normLayout, saveLayout, goSearch, src, findMonitor, longDate, since, cleanMon, monitors */

const X = <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;

function useView() {
  const read = () => {
    const p = document.createElement("div");
    p.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)";
    document.body.append(p); const c = getComputedStyle(p), v = { W: innerWidth, H: innerHeight, st: parseFloat(c.paddingTop) || 0, sb: parseFloat(c.paddingBottom) || 0 }; p.remove(); return v;
  };
  const [v, set] = useState(read);
  useEffect(() => { const f = () => set(read()); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  return v;
}

/* La frase si compone parola per parola / the headline is composed word by word */
const Phrase = ({ text, delay }) => <AnimatePresence mode="wait"><motion.div key={text} role="heading" aria-level="1" aria-label={text} className="q-h" exit={{ opacity: 0, y: -14, filter: "blur(10px)", transition: { duration: .22, ease: esce } }}>
  {text.split(" ").map((w, i) => <React.Fragment key={i}><motion.span aria-hidden="true" initial={{ opacity: 0, y: 26, filter: "blur(14px)", fontVariationSettings: '"wdth" 70,"wght" 300' }}
    animate={{ opacity: 1, y: 0, filter: "blur(0px)", fontVariationSettings: '"wdth" 112,"wght" 620' }} transition={{ duration: .95, delay: delay + Math.min(i, 8) * .13, ease: entra }}>{w}</motion.span>{" "}</React.Fragment>)}</motion.div></AnimatePresence>;

function Clock() {
  const [t, set] = useState(() => new Date());
  useEffect(() => { const i = setInterval(() => set(new Date()), 10000); return () => clearInterval(i); }, []);
  return <span className="q-clk">{longDate(t).replace(" · ", ", ")}</span>;
}

const Search = ({ id, value, onChange, focus }) => <form className="q-search" autoComplete="off" onSubmit={e => { e.preventDefault(); goSearch(e.currentTarget.elements[0].value); }}>
  <Glyph svg={SEARCH} /><input id={id} value={value} onChange={onChange} autoFocus={focus} placeholder={T("Cerca su Google o tra le app", "Search Google or your apps")} aria-label={T("Cerca", "Search")} enterKeyHint="search" /></form>;

const appDown = a => { const m = findMonitor(a.monitor), st = a.truenas && ((src("truenas").data || {}).app || {})[a.truenas]; return (m && m.stato === 0) || st === "CRASHED"; };

function Tile({ id, r, m, hs, phone, open, off, W, cardW, pitch, i, first, hero, busy, back, onOpen, onClose }) {
  const me = open === id, z = me ? 30 : hero ? 10 : 5, s = hs.issues[id] || "ok", ko = s !== "ok";
  const wasMe = useRef(false), mv = me || wasMe.current ? apre : hero && s === "bad" ? allarme : sposta;
  const [top, setTop] = useState(z);
  useEffect(() => { wasMe.current = me; }, [me]);
  useEffect(() => { if (z > top) { setTop(z); return; } const t = setTimeout(() => setTop(z), 450); return () => clearTimeout(t); }, [z]);
  // sul telefono le schede seguono il dito e quelle ai lati si inclinano / on a phone cards follow the finger and the side ones tilt
  const k = useMotionValue(r.x), pull = useMotionValue(me ? 0 : 1);
  useEffect(() => { const a = animate(pull, me ? 0 : 1, apre); return () => a.stop(); }, [me]);
  useEffect(() => { const a = animate(k, r.x, mv); return () => a.stop(); }, [r.x]);
  const tx = useTransform(() => phone ? k.get() + off.get() * pull.get() : k.get());
  const lean = () => phone && pitch ? Math.max(-1.2, Math.min(1.2, (tx.get() - (W - cardW) / 2) / pitch)) * pull.get() : 0;
  const rot = useTransform(() => lean() * -16), sc = useTransform(() => 1 - Math.abs(lean()) * .07), dim = useTransform(() => 1 - Math.abs(lean()) * .45);
  const n = hs.p.down.length;
  const chip = !ko ? null : id === "svc" ? (hs.restarting ? T("in riavvio", "restarting") : n ? (n === 1 ? T("1 problema", "1 problem") : T(`${n} problemi`, `${n} problems`)) : T("dati vecchi", "old data")) : T("da controllare", "check this");
  const hide = busy && !me;
  return <motion.section className={`q-tile ${me ? "q-open" : ""} q-${r.mode}`} aria-label={m.title} inert={hide} data-id={id}
    style={{ x: tx, zIndex: top, rotateY: rot, scale: sc, transformPerspective: 1100, pointerEvents: hide ? "none" : "auto" }}
    initial={{ y: r.y + 90, width: r.w, height: r.h, opacity: 0 }}
    animate={{ y: r.y, width: r.w, height: r.h, opacity: hide ? 0 : 1, borderRadius: me && phone ? 0 : 28,
      backgroundColor: ko ? (s === "bad" ? "rgba(44,13,11,.72)" : "rgba(42,29,8,.72)") : me ? "rgba(9,14,12,.74)" : "rgba(12,17,15,.66)", borderColor: ko ? rgb(s, .5) : "rgba(230,255,240,.09)" }}
    transition={{ ...mv, opacity: { duration: first ? .7 : .3, delay: first ? .55 + Math.min(i, 9) * .08 : hide ? 0 : .12 }, y: { ...mv, delay: first ? .5 + Math.min(i, 9) * .08 : 0 }, backgroundColor: { duration: .5 }, borderColor: { duration: .5 } }}>
    <motion.div className="q-in" style={{ opacity: dim }}>
      <div className="q-cap"><span>{m.title}</span>{chip && <motion.em initial={{ opacity: 0, scale: .7 }} animate={{ opacity: 1, scale: 1 }} style={{ background: rgb(s) }}>{chip}</motion.em>}
        <AnimatePresence>{me && <motion.button type="button" className="q-x" aria-label={T("Chiudi", "Close")} autoFocus initial={{ opacity: 0, scale: .5, rotate: -90 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: .5 }} transition={sposta} onClick={onClose}>{X}</motion.button>}</AnimatePresence></div>
      {!me && <button type="button" className="q-hit" aria-label={T(`Apri ${m.title}`, `Open ${m.title}`)} onClick={onOpen} />}
      <AnimatePresence initial={false}><motion.div key={`${r.mode}-${id === "svc" ? s + (me && back ? "b" : "") : ""}`} className="q-body" style={{ width: r.w - 2, height: r.h - 2 }}
        initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)", transition: { duration: .45, delay: .14, ease: entra }, transitionEnd: { filter: "none" } }} exit={{ opacity: 0, filter: "blur(8px)", transition: { duration: .16, ease: esce } }}>
        <Body {...{ id, m, mode: r.mode, w: r.w, h: r.h, hs, phone, back }} /></motion.div></AnimatePresence>
    </motion.div>
  </motion.section>;
}

function Panel({ title, onClose, phone, children }) {
  return <motion.section className="q-panel" role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0, y: phone ? 80 : 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: phone ? 60 : 20, transition: { duration: .18, ease: esce } }} transition={apre}>
    <div className="q-cap"><span>{title}</span><button type="button" className="q-x" aria-label={T("Chiudi", "Close")} onClick={onClose}>{X}</button></div>{children}</motion.section>;
}

function Apps({ focus }) {
  const [q, set] = useState(""), f = q.trim().toLowerCase();
  const groups = (D.app || []).map(g => ({ ...g, app: g.app.filter(a => !f || a.nome.toLowerCase().includes(f)) })).filter(g => g.app.length);
  return <><Search value={q} onChange={e => set(e.target.value)} focus={focus} /><div className="q-pb">
    {groups.map(g => <div key={g.gruppo}><h3>{g.gruppo}</h3><div className="q-grid">{g.app.map((a, i) => <a key={i} href={a.url}><Icon a={a} />{appDown(a) && <u />}<span>{a.nome}</span></a>)}</div></div>)}
    {!groups.length && <p className="q-line">{f ? T("Nessuna app con questo nome: premi Invio per cercare su Google.", "No app with this name: press Enter to search Google.") : T("Aggiungi le tue app dalle impostazioni.", "Add your apps from the settings.")}</p>}</div></>;
}

function EditRow({ x, toggle, nudge }) {
  const c = useDragControls();
  return <Reorder.Item value={x} dragListener={false} dragControls={c} className={`q-er ${x.on ? "" : "is-dim"}`} transition={sposta} whileDrag={{ backgroundColor: "#16201c", scale: 1.02 }}>
    <button type="button" className="q-grab" aria-label={T(`Sposta ${WIDGETS[x.id][0]()} (frecce su e giù)`, `Move ${WIDGETS[x.id][0]()} (up and down arrows)`)} onPointerDown={e => c.start(e)} onKeyDown={e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); nudge(d); } }}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h12M2 11h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
    <span>{WIDGETS[x.id][0]()}</span><button type="button" role="switch" aria-checked={x.on} aria-label={WIDGETS[x.id][0]()} className={`q-sw ${x.on ? "is-on" : ""}`} onClick={toggle}><i /></button></Reorder.Item>;
}
function Edit({ done }) {
  const [l, set] = useState(() => normLayout(layout())), [st, setSt] = useState("");
  const nudge = (i, d) => { const j = i + d; if (j < 0 || j >= l.length) return; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; set(n); };
  const save = async () => { setSt("busy"); try { await saveLayout(l); done(); } catch (e) { setSt("err"); } };
  return <><p className="q-line">{T("Trascina per cambiare ordine, spegni quelli che non ti servono. Il NAS resta al centro. Ordine e scelte valgono per tutti i temi.", "Drag to reorder, switch off the ones you don't need. The NAS stays in the middle. Order and choices apply to every theme.")}</p>
    <div className="q-pb"><Reorder.Group axis="y" values={l} onReorder={set} className="q-el">{l.map((x, i) => <EditRow key={x.id} x={x} nudge={d => nudge(i, d)} toggle={() => { const n = [...l]; const y = { ...x, on: !x.on }; n[i] = y; set(n); }} />)}</Reorder.Group></div>
    <div className="q-acts"><button type="button" className="q-btn is-main" onClick={save}>{st === "err" ? T("Non riuscito, riprova", "Failed, try again") : T("Salva", "Save")}</button></div></>;
}

function App() {
  const { W, H, st, sb } = useView(), phone = isPhone(W);
  const hs = house(), { state } = hs;
  const [open, setOpen] = useState(null), [panel, setPanel] = useState(null), [idx, setIdx] = useState(0), [ch, setCh] = useState(phone ? 210 : 190), [back, setBack] = useState(null);
  const chrome = useRef(null), scroller = useRef(null), first = useRef(true);
  useEffect(() => { const t = setTimeout(() => { first.current = false; }, 1600); return () => clearTimeout(t); }, []);
  useLayoutEffect(() => { const el = chrome.current, f = () => setCh(el.offsetHeight); f(); const o = new ResizeObserver(f); o.observe(el); return () => o.disconnect(); }, []);

  // un servizio è tornato: lo diciamo per due minuti / a service came back: we say so for two minutes
  const was = useRef(null);
  useEffect(() => {
    const d = hs.p.down;
    if (d.length) { const m = monitors().find(x => x.stato === 0); was.current = { title: d.length === 1 ? d[0].nome : T("Servizi", "Services"), mon: d.length === 1 && m ? cleanMon(m.nome) : null, down: d.length === 1 && d[0].giu_da ? since(d[0].giu_da) : "" }; setBack(null); }
    else if (was.current && state === "ok") { setBack(was.current); was.current = null; }
  });
  useEffect(() => { if (!back) return; const t = setTimeout(() => setBack(null), 120000); return () => clearTimeout(t); }, [back]);

  const ids = layout().filter(x => x.on).map(x => x.id), cards = Object.fromEntries(ids.map(id => [id, card(id)]));
  const shown = open && ids.includes(open) ? open : null, busy = !!(shown || panel);
  // finché guardi il servizio riparato, resta davanti / while you look at the repaired service, it stays in front
  const focus = hs.focus || (shown === "svc" && back ? "svc" : null);
  // da PC le righe stanno su due colonne / on a PC rows sit on two columns
  const need = shown && cards[shown] ? 250 + (cards[shown].rows || []).filter((r, i) => W < 900 || i % 2 === 0).reduce((a, r) => a + (r.sub || r.act ? 62 : 48), 0) + (cards[shown].space ? 130 : 0) : 0;
  const { r: R, order, height, pitch, w: cardW } = place({ W, H, sb, ids, focus, top: ch + (phone ? 8 : 20), open: shown, scroll: scroller.current ? scroller.current.scrollTop : 0, need });

  const off = useMotionValue(0), N = order.length, at = Math.min(idx, Math.max(0, N - 1));
  const go = i => { setIdx(i); animate(off, -i * pitch, dito); };
  useEffect(() => { if (phone) off.set(-at * pitch); else off.set(0); }, [pitch, phone]);
  useEffect(() => { if (at !== idx) go(at); }, [N]);

  // la luce segue lo stato e il riquadro principale / the light follows the state and the main card
  const prev = useRef(state);
  useEffect(() => { light.color(COL[state]); if (prev.current !== state) { light.pulse(); if (state === "bad" && phone && !shown) go(0); } prev.current = state; }, [state]);
  const f = R[order[0]], fx = busy ? .5 : f ? (phone ? .5 : (f.x + f.w / 2) / W) : .5, fy = busy ? (phone ? .2 : .4) : f ? (f.y + f.h * (phone ? .42 : .5)) / H : .5;
  useEffect(() => { light.focus(fx, fy, busy ? .95 : 1); }, [fx, fy, busy]);

  const close = () => { setOpen(null); setPanel(null); };
  useEffect(() => { if (!busy) return; const k = e => { if (e.key === "Escape") close(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [busy]);

  const drag = useRef(null), moved = useRef(false);
  const end = e => { const d = drag.current; drag.current = null; if (!d || !moved.current) return; const dx = e.type === "pointercancel" ? 0 : e.clientX - d.x, v = off.getVelocity(); go(Math.max(0, Math.min(N - 1, at + (dx < -50 || (dx < 0 && v < -350) ? 1 : dx > 50 || (dx > 0 && v > 350) ? -1 : 0)))); };
  const deck = phone && !busy ? {
    onPointerDown: e => { if (e.target.closest(".q-nav,.q-top")) { moved.current = false; return; } drag.current = { x: e.clientX, o: off.get() }; moved.current = false; off.stop(); },
    onPointerMove: e => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 7) moved.current = true; if (moved.current) { const x = d.o + dx, min = -(N - 1) * pitch; off.set(x > 0 ? x * .35 : x < min ? min + (x - min) * .35 : x); } },
    onPointerUp: end, onPointerCancel: end } : {};

  const apps = (D.app || []).flatMap(g => g.app);
  let fit = 0;
  if (phone) fit = apps.length > 5 ? 4 : apps.length;
  else { let room = Math.min(W - 64, 1400) - 90; for (const a of apps) { room -= 66 + Math.min(a.nome.length, 18) * 7.6; if (room < 0) break; fit++; } }
  const intro = first.current;
  const brand = (D.nome || "Hommet"), ver = D.versione && <small title={T("Versione di Hommet", "Hommet version")}>v{D.versione}</small>;
  const btn = (svg, label, props) => <button type="button" className="q-ib" title={label} aria-label={label} {...props}><Glyph svg={svg} /></button>;

  return <MotionConfig reducedMotion="user"><div className={`q-app ${phone ? "q-m" : ""}`} {...deck}>
    <div className={`q-scroll ${busy ? "" : "q-fade"}`} ref={scroller} style={{ overflowY: phone || busy ? "hidden" : "auto" }}><div style={{ height, position: "relative" }}>
      <motion.div className="q-chrome" ref={chrome} inert={busy} animate={{ opacity: busy ? 0 : 1, y: busy ? -20 : 0 }} transition={{ duration: .35 }} style={{ paddingTop: (phone ? 12 : 22) + st }}>
        <motion.header className="q-top" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .6, duration: .8 }}>
          <span className="q-brand">{brand}{ver}</span>{!phone && <Search id="q" />}
          <div className="q-tools">{!phone && <Clock />}{phone && btn(SEARCH, T("Cerca", "Search"), { onClick: () => setPanel("search") })}
            {btn(EDIT_ICON, T("Modifica la disposizione", "Edit layout"), { onClick: () => setPanel("edit") })}{btn(THEME_ICON, T("Cambia tema", "Switch theme"), { "data-theme-next": "" })}{btn(GEAR_ICON, T("Impostazioni", "Settings"), { "data-settings": "" })}</div></motion.header>
        <Phrase text={back && state === "ok" ? T("Di nuovo tutto a\u00a0posto.", "All good again.") : hs.title} delay={intro ? .25 : .1} />
        <motion.p className="q-sub" key={hs.sub} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: intro ? 1 : .5, duration: .6 }}>{hs.sub}</motion.p>
      </motion.div>
      {ids.map(id => <Tile key={id} {...{ id, r: R[id], m: cards[id], hs, phone, open: shown, off, W, cardW, pitch, i: order.indexOf(id), first: intro, hero: order[0] === id, busy, back, onOpen: () => { if (!moved.current) setOpen(id); }, onClose: close }} />)}
      {!ids.length && <p className="q-none">{T("Nessun riquadro acceso.", "No cards switched on.")} <button type="button" className="q-btn" onClick={() => setPanel("edit")}>{T("Scegli i riquadri", "Choose cards")}</button></p>}
    </div></div>
    <motion.nav className="q-nav" inert={busy} style={{ bottom: phone ? Math.max(sb - 6, 12) : 22 }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: busy ? 0 : 1, y: busy ? 40 : 0 }} transition={{ ...sposta, delay: intro ? 1.1 : 0 }}>
      {phone && <div className="q-dots">{order.map((id, i) => <button type="button" key={id} aria-label={cards[id].title} aria-current={i === at} onClick={() => go(i)}><motion.b animate={{ width: i === at ? 22 : 6, opacity: i === at ? 1 : .4, backgroundColor: hs.issues[id] ? rgb(hs.issues[id]) : "rgb(238,243,239)" }} transition={sposta} /></button>)}</div>}
      <div className="q-dock">{apps.slice(0, fit).map((a, i) => <a key={i} href={a.url} draggable="false"><Icon a={a} />{appDown(a) && <u />}<span>{a.nome}</span></a>)}
        {(fit < apps.length || !apps.length) && <button type="button" onClick={() => setPanel("apps")}><span className="q-ico q-all"><i /><i /><i /><i /></span><span>{apps.length ? T("Tutte", "All") : "App"}</span></button>}</div></motion.nav>
    <AnimatePresence>
      {(panel === "apps" || panel === "search") && <Panel key="apps" title="App" phone={phone} onClose={close}><Apps focus={panel === "search" || !phone} /></Panel>}
      {panel === "edit" && <Panel key="edit" title={T("Riquadri", "Cards")} phone={phone} onClose={close}><Edit done={() => { close(); }} /></Panel>}
    </AnimatePresence></div></MotionConfig>;
}

let root = null, box = null, stopLight = null, v = 0;
window.Sala = {
  render() {
    if (!root) {
      box = document.createElement("div"); box.id = "sala";
      const cv = document.createElement("canvas"), el = document.createElement("div");
      box.append(cv, el); document.body.append(box);
      stopLight = startLight(cv); root = createRoot(el);
    }
    root.render(<App v={++v} />);
  },
  stop() { if (!root) return; root.unmount(); stopLight(); box.remove(); root = null; },
};
