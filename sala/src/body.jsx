import React from "react";
import { motion } from "motion/react";
import { Num, Bars, Cells, Ticks, Ring, Forecast, Confirm, rgb } from "./bits.jsx";
import { plain, markRestart } from "./model.js";
import { entra } from "./curve.js";
/* global D, T, api, load, since, hhmm, and */

async function post(path, body) {
  const r = await api(path, body);
  let j = {}; try { j = await r.json(); } catch (e) { /* risposta vuota / empty reply */ }
  if (!r.ok) throw new Error(j.errore || T("errore", "error"));
}
const restart = app => post("/api/riavvia", { app }).then(() => { markRestart(app); render(); setTimeout(load, 5000); setTimeout(load, 15000); });
/* global render */

function Action({ a, nome }) {
  if (a.kind === "wake") return <Confirm cls="is-sm" label={T("Accendi", "Power on")} busy={T("Invio…", "Sending…")} done={T("Accensione inviata", "Power-on sent")} run={() => post("/api/accendi", { id: a.id })} />;
  return <Confirm cls="is-sm" label={<><span className="q-vh">{nome}: </span>{T("Spegni", "Shut down")}</>} busy={T("Spegnimento…", "Shutting down…")} done={T("Si sta spegnendo", "Shutting down")} run={() => post("/api/spegni", { id: a.id }).then(() => setTimeout(load, 30000))} />;
}

function Row({ r, open }) {
  const inner = <><span className="q-ra"><span className="q-rt">{r.a}</span>{r.sub && <small>{r.sub}</small>}</span>
    {r.cells && open && <Cells data={r.cells} h={20} />}
    {open && r.act ? <Action a={r.act} nome={r.a} /> : r.b !== "" && r.b != null && <em style={r.tone === "bad" || r.tone === "wait" ? { color: rgb(r.tone) } : undefined}>{r.b}</em>}</>;
  const cls = `q-row ${r.tone === "dim" ? "is-dim" : ""}`;
  return open && r.href ? <a className={cls} href={r.href} {...(r.ext ? { target: "_blank", rel: "noopener" } : {})}>{inner}</a> : <div className={cls}>{inner}</div>;
}
const Rows = ({ rows, open, spread }) => <div className={`q-rows ${open ? "is-all" : spread ? "is-spread" : "is-fit"}`}>{rows.map((r, i) => <Row key={i} r={open ? r : { ...r, sub: spread ? r.sub : null }} open={open} />)}</div>;

const Mons = ({ list, mode, w, h }) => {
  const fits = list.length * 34 <= h, n = w < 420 ? 16 : 24;
  return <div className={`q-mons ${mode === "o" ? "is-all" : fits ? "is-spread" : "is-fit"}`}>{list.map(m => <div key={m.nome} className="q-mon">
    <span>{m.nome}</span><Cells data={m.storia} n={n} h={mode === "o" ? 16 : 13} /><em style={m.stato === 0 ? { color: rgb("bad") } : undefined}>{m.stato === 0 ? T("giù", "down") : m.up}</em></div>)}</div>;
};
const Big = ({ id, m, below }) => m.say != null
  ? <div className="q-say">{m.say}</div>
  : m.big != null && <div className={`q-big ${below ? "is-below" : ""}`}><Num id={id} v={m.big} d={m.d} />{m.unit && <small>{m.unit}</small>}</div>;
const Open = ({ m, side }) => m.link ? <a className={`q-btn ${side ? "" : "is-main"}`} href={m.link}>{T("Apri", "Open")} {m.linkName || m.title}</a> : null;

/* Un servizio che non risponde / a service that is down */
function Fault({ hs, m, mode, w, h, phone, back }) {
  const { p, state } = hs, o = mode === "o", one = p.down.length === 1 && !p.dg, d0 = p.down[0], ok = !p.down.length;
  const mon = ok ? m.mons && m.mons.find(x => x.nome === back.mon) : one && (m.mons || []).find(x => x.stato === 0);
  const names = p.down.map(x => x.nome);
  const title = ok ? back.title : p.dg ? and(names.slice(0, 3)) + (names.length > 3 ? T(` e altri ${names.length - 3}`, ` and ${names.length - 3} more`) : "") : one ? d0.nome : T(`${names.length} servizi giù`, `${names.length} services down`);
  let text;
  if (ok) text = T("Risponde di nuovo.", "It's responding again.") + (back.down ? T(` È rimasto giù ${back.down}.`, ` It was down for ${back.down}.`) : "");
  else if (hs.restarting) text = T("L'ho riavviato. Di solito torna in un minuto.", "Restarted. It usually comes back within a minute.");
  else if (p.dg) text = plain(p.dg.msg);
  else if (one) {
    const rv = D.riavvio || {}, last = (D.riavvii || {})[d0.truenas] || 0;
    text = d0.giu_da ? T(`Non risponde da ${since(d0.giu_da)}.`, `Not responding for ${since(d0.giu_da)}.`) : T("Non risponde.", "Not responding.");
    if (d0.truenas && d0.giu_da && last >= d0.giu_da) text += T(` L'ho riavviato alle ${hhmm(new Date(last * 1000))}, ma non risponde ancora.`, ` I restarted it at ${hhmm(new Date(last * 1000))}, but it's still not responding.`);
    else if (d0.truenas && rv.attivo && d0.giu_da) { const at = hhmm(new Date((d0.giu_da + rv.minuti * 60) * 1000)); text += T(` Se non riparte da solo, lo riavvio io alle ${at}.`, ` If it doesn't recover, I'll restart it at ${at}.`); }
  } else text = names.join(", ");
  const can = !p.dg && !hs.restarting ? p.down.filter(x => x.truenas).slice(0, o ? 4 : 1) : [];
  const others = (m.mons || []).filter(x => x !== mon && (o || x.stato !== 0 || !one));
  const left = h - (phone ? 330 : 320);
  return <>
    <div className="q-ft"><b className={title.length > 14 ? "is-long" : ""}>{title}</b><p>{text}</p></div>
    {mon && (o || h > 380) && <Cells data={mon.storia} n={phone ? 16 : 24} h={o ? 60 : phone ? 40 : 62} />}
    {ok ? <motion.div className="q-done" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2, ease: entra }}>
        <svg width="22" height="22" viewBox="0 0 22 22"><motion.path d="M4 11.5l5 5L18.5 6" fill="none" stroke={rgb("ok")} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: .35, duration: .5 }} /></svg>{T("Tutto risolto", "All sorted")}</motion.div>
      : hs.restarting ? <div className="q-btn is-act is-wait"><i />{T("Riavvio in corso…", "Restarting…")}</div>
      : (can.length > 0 || (o && (d0?.url || m.link))) && <div className="q-acts">
        {can.map(x => <Confirm key={x.truenas} cls="is-act is-main" label={T(`Riavvia ${x.nome}`, `Restart ${x.nome}`)} busy={T("Riavvio in corso…", "Restarting…")} done={T("Riavviato", "Restarted")} run={() => restart(x.truenas)} />)}
        {o && one && d0.url && <a className="q-btn" href={d0.url}>{T("Apri", "Open")} {d0.nome}</a>}{o && p.dg && p.dg.d.nas && p.dg.d.tipo !== "spento" && D.link_truenas && <a className="q-btn is-main" href={D.link_truenas}>{T("Apri TrueNAS", "Open TrueNAS")}</a>}{o && <Open m={m} side />}</div>}
    {(o || (left > 60 && (!phone || !one))) ? <Mons list={others} mode={o ? "o" : "l"} w={w} h={left} />
      : <p className="q-foot">{one ? T(`Gli altri ${(m.mons || []).length - 1} servizi rispondono`, `The other ${(m.mons || []).length - 1} services are fine`) : ""}</p>}
  </>;
}

export function Body({ id, m, mode, w, h, hs, phone, back }) {
  const o = mode === "o", tall = h >= 200;
  if (id === "svc" && m.mons && mode !== "s" && (hs.p.down.length || (o && back))) return <Fault {...{ hs, m, mode, w, h, phone, back }} />;
  const warn = m.warn && (o || hs.issues[id]) ? <p className="q-warn">{m.warn}</p> : null;
  if (mode === "s") {
    if (id === "svc" && hs.p.down.length) return <><div className="q-say">{hs.title}</div><p className="q-line">{hs.restarting ? hs.sub : T("Tocca per i dettagli", "Tap for details")}</p></>;
    const low = (m.unit || "").length > 15, k = m.mons ? Math.min(m.mons.length, Math.floor((h - (low ? 162 : 136)) / 11)) : 0;
    if (m.dense && tall && m.rows.length <= Math.floor((h - 70) / 34)) return <Rows rows={m.rows.map(x => ({ ...x, sub: null }))} spread />;
    return <><Big id={id} m={m} below={low} />{warn || (m.line && (!tall || !m.bars) && <p className="q-line">{m.line}</p>)}
      {tall && (m.bars ? <Bars data={m.bars} /> : m.share != null ? <Ticks share={m.share} /> : m.mons ? <div className="q-mini">{m.mons.slice(0, k).map(x => <Cells key={x.nome} data={x.storia} h={Math.max(7, Math.min(16, (h - (low ? 162 : 136)) / k - 4))} />)}</div>
        : m.rows && <Rows rows={m.list ? m.rows.slice(1) : m.rows} />)}</>;
  }
  if (id === "nas" && m.share != null) {
    const mets = m.metrics.map(([k, v]) => <div className="q-met" key={k}><span>{k}</span><b>{v}</b></div>);
    const ring = s => <Ring size={s} share={m.share}><b style={{ fontSize: s * .27 }}><Num id={id} v={m.big} d={1} /></b><span>{m.unit}</span></Ring>;
    if (!o) return phone
      ? <div className="q-nasm">{ring(Math.min(w - 64, h - 166 - (warn ? 44 : 0)))}{warn || (h > 440 && m.fc && <p className="q-line">{m.fc}</p>)}<div className="q-mets">{mets}</div></div>
      : <div className="q-nasl">{ring(Math.min(h - 110, w * .52))}<div className="q-mcol">{mets}{warn || (m.fc && <p>{m.fc}</p>)}</div></div>;
    const cw = phone ? w - 48 : Math.min(620, w - Math.min(h - 200, w * .4) - 180);
    const more = <>{warn}{m.fc && <div><h3>{m.fc}</h3>{m.grows && <Forecast used={m.used} tot={m.tot} w={cw} h={phone ? 130 : 200} />}</div>}
      {m.disks.length > 0 && <div className="q-disks">{m.disks.map(x => <div key={x.nome}><span>{x.nome}</span><b>{x.temp ? x.temp + "°" : "–"}</b><i style={x.bad ? { color: rgb("bad") } : undefined}>{x.bad ? T("controlla", "check") : T("sano", "healthy")}</i></div>)}</div>}
      <div className="q-mets">{mets}</div>{m.note && <p className="q-line">{m.note}</p>}<div className="q-acts"><Open m={m} /></div></>;
    return phone ? <><div className="q-c">{ring(Math.min(214, w - 120))}</div>{more}</> : <div className="q-naso">{ring(Math.min(h - 200, w * .4))}<div className="q-ocol">{more}</div></div>;
  }
  if (m.mons) return <>{o && <Big id={id} m={m} />}<Mons list={m.mons} mode={mode} w={w} h={h - 84} />{o && <div className="q-acts"><Open m={m} /></div>}</>;
  const listy = m.list && m.rows;
  return <>{!(o && listy) && <Big id={id} m={m} below />}{warn}{m.line && !(o && listy) && <p className="q-line">{m.line}</p>}
    {m.bars && <Bars data={m.bars} />}
    {m.space && <div className="q-space"><p>{T("Spazio Hetzner", "Hetzner space")}<b>{m.space.text}</b></p><Ticks share={m.space.share} />{m.space.fc && <p>{m.space.fc}</p>}</div>}
    {m.rows && m.rows.length > 0 && <Rows rows={listy && !o ? m.rows.slice(1) : m.rows} open={o} />}
    {m.note && <p className="q-line">{m.note}</p>}{o && m.link && <div className="q-acts"><Open m={m} /></div>}</>;
}
