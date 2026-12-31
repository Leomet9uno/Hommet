"use strict";
// ---------- Tema Classico rinnovato (0.11) / refreshed Classic theme ----------
// Un solo messaggio di stato, guasti davanti, riquadri che si aprono, numeri che scorrono, "tieni premuto".
// One status message, faults first, widgets that open, rolling numbers, press and hold.
// Usato da app.js solo con il tema Classico; lo stile è in classico.css, tutto sotto .t-classic.
// Used by app.js only with the Classic theme; styles are in classico.css, all under .t-classic.
(() => {
const HOLD_MS = 1300;
const EASE = "cubic-bezier(.22,.9,.24,1)";
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const phone = () => matchMedia("(max-width:899px)").matches;
const on = () => document.documentElement.classList.contains("t-classic");
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const byId = id => document.getElementById(id);
// animazione che si può aspettare; con "riduci movimento" non parte / awaitable animation; skipped with "reduce motion"
const anim = (el, frames, opt) => (calm.matches ? Promise.resolve() : el.animate(frames, { easing: EASE, ...opt }).finished.catch(() => {}));

// ------------------------------------------------------------ stato della casa / state of the home
const backups = () => ((src("backup").data || {}).attivita || []).filter(a => a.attiva);
const failed = a => a.stato === "FAILED" || a.stato === "ABORTED";
const blockerName = i => (/adguard|pi-?hole/i.test(i.nome) ? i.nome : `${i.tipo || "AdGuard"} ${i.nome}`);

// i problemi in ordine di importanza: il primo diventa il messaggio grande
// the problems, most important first: the first one becomes the big message
function problems(p) {
  const out = [], add = (k, t, s) => out.push({ k, t, s });
  const names = l => and(l.map(x => `<b>${esc(x)}</b>`));
  const mons = monitors(), up = mons.length - p.down.length;
  if (kumaBlind()) add("warn", T("Non so come stanno i servizi", "I can't tell how the services are"), T("Uptime Kuma non risponde.", "Uptime Kuma is not responding."));
  else if (p.dg) add("ko", p.dg.title.replace(/<\/?i>/g, "").replace(/\.$/, ""), p.dg.msg);
  else if (p.down.length === 1) {
    const d = p.down[0];
    add("ko", T(`${esc(d.nome)} non risponde`, `${esc(d.nome)} is down`),
      [d.giu_da ? T(`Da ${since(d.giu_da)}.`, `For ${since(d.giu_da)}.`) : "",
        up > 1 ? T(`Gli altri ${up} servizi funzionano.`, `The other ${up} services are fine.`) : ""].filter(Boolean).join(" ") + p.tail);
  } else if (p.down.length > 1) add("ko", T(`${p.down.length} servizi non rispondono`, `${p.down.length} services are down`), `${names(p.down.map(d => d.nome))}.`);
  if (p.bakKo.length) add("ko", T("Un backup non è riuscito", "A backup failed"), `${names(p.bakKo.map(a => a.nome))}.`);
  // un AdGuard già segnalato da Uptime Kuma non si ripete / an AdGuard already reported by Uptime Kuma is not repeated
  const all = blockers(), said = i => p.down.some(d => norm(d.nome).includes(norm(i.nome)) || norm(d.nome) === norm(i.tipo || "AdGuard"));
  const off = all.filter(i => !i.ok && !said(i));
  if (off.length) add("warn", T(`${and(off.map(i => esc(blockerName(i))))} ${off.length > 1 ? "non rispondono" : "non risponde"}`, `${and(off.map(i => esc(blockerName(i))))} ${off.length > 1 ? "are" : "is"} down`),
    all.some(i => i.ok) ? T("La pubblicità resta bloccata dall'altro server.", "Ads are still blocked by the other server.") : T("La pubblicità non è bloccata.", "Ads are not being blocked."));
  if (p.gravi.length) add("warn", T("TrueNAS segnala un problema", "TrueNAS reports a problem"),
    esc(p.gravi[0].testo) + (p.gravi.length > 1 ? " " + (p.gravi.length === 2 ? T("E un altro.", "And 1 more.") : T(`E altri ${p.gravi.length - 1}.`, `And ${p.gravi.length - 1} more.`)) : ""));
  const bak = backups();
  if (isActive("bak") && bak.length && !p.bakKo.length && !bak.some(a => a.stato === "RUNNING") && !recent(bak))
    add("warn", T("Nessun backup recente", "No recent backup"), T("Nelle ultime 36 ore non ne è riuscito nessuno.", "None in the last 36 hours."));
  return out;
}
const recent = bak => bak.every(a => a.fine && Date.now() / 1000 - a.fine < 36 * 3600);

// tutto bene: una riga sola con cosa funziona / all good: one line with what works
function allGood() {
  const mons = monitors(), bak = backups(), adg = blockers(), parts = [];
  if (mons.length) { const n = mons.filter(m => m.stato === 1 || m.stato === 3).length; parts.push(n === mons.length ? plural(n, T("1 servizio attivo", "1 service up"), T("# servizi attivi", "# services up")) : T(`${n} servizi attivi su ${mons.length}`, `${n} of ${mons.length} services up`)); }
  if (bak.length) parts.push(bak.some(a => a.stato === "RUNNING") ? T("backup in corso", "backup running") : T("backup riuscito stanotte", "backup done last night"));
  if (adg.length) parts.push(T("pubblicità bloccata", "ads blocked"));
  const s = parts.join(", ");
  return s && s[0].toUpperCase() + s.slice(1) + ".";
}

function classicHero() {
  const now = new Date(), who = D.persona || "", hi = greeting(now.getHours()), p = heroParts(), list = problems(p);
  const box = (k, ic, t, s) => `<div class="esito ${k}" role="status"><i>${ic}</i><div><b>${t}</b>${s ? `<span>${s}</span>` : ""}</div></div>`;
  let body, cta = p.cta;
  if (list.length) {
    body = box(list[0].k, "!", list[0].t, list[0].s) + (list.length > 1 ? `<ul class="altri">${list.slice(1).map(x => `<li class="${x.k}">${x.t}</li>`).join("")}</ul>` : "");
    const d = !p.dg && !kumaBlind() && p.down[0];
    if (d && d.truenas) {
      const l = p.down.length > 1 ? T(`Tieni premuto per riavviare ${esc(d.nome)}`, `Hold to restart ${esc(d.nome)}`) : T("Tieni premuto per riavviare", "Hold to restart");
      cta = `<div class="cta"><button class="btn light hold" data-restart="${esc(d.truenas)}" data-label="${l}">${l}</button>${d.url ? `<a class="btn ghost" href="${esc(d.url)}">${T("Apri", "Open")} ${esc(d.nome)}</a>` : ""}</div>`;
    }
  } else if (!["svc", "bak", "adg"].some(isActive)) {
    body = box("", "✓", T("Benvenuto nella tua casa", "Welcome home"), "");
    cta = `<div class="cta"><button class="btn ghost" data-settings>${T("Collega i tuoi servizi", "Connect your services")}</button></div>`;
  } else {
    const s = isActive("svc") && !src("kuma").data ? "" : allGood();
    body = s ? box("", "✓", T("Va tutto bene", "All is well"), s) : box("wait", "…", T("In attesa dei dati", "Waiting for data"), "");
  }
  return `<div class="hero" id="hero"><div class="eyebrow mono" id="clock">${longDate(now)}</div>
    <h1>${who ? `${hi},<br><em>${esc(who)}.</em>` : `<em>${hi}.</em>`}</h1>${body}${cta}</div>`;
}

// ------------------------------------------------------------ ordine e misure / order and sizes
// riquadri con un guasto: "ko" rosso, "warn" giallo / widgets with a fault: "ko" red, "warn" yellow
function faults() {
  const f = new Map(), t = src("truenas").data;
  if (EDIT) return f;
  if (isActive("svc") && (kumaBlind() || downList().length)) f.set("svc", kumaBlind() ? "warn" : "ko");
  if (isActive("bak") && backups().some(failed)) f.set("bak", "ko");
  if (isActive("nas") && t && (t.sano === false || t.allarmi.some(a => !a.lieve))) f.set("nas", t.sano === false ? "ko" : "warn");
  if (isActive("adg") && blockers().some(i => !i.ok)) f.set("adg", "ko");
  return f;
}
// Attività è "tranquilla" se nelle ultime 24 ore ci sono solo backup riusciti: su uno schermo largo si restringe
// Activity is "quiet" when the last 24 hours only have successful backups: on a wide screen it gets narrower
const quiet = () => !(D.eventi || []).some(e => e.k !== "bak_ok" && e.t > Date.now() / 1000 - 86400);

// l'ordine resta quello scelto: la riga con un guasto sale in cima, e lì il guasto è il primo
// the chosen order stays: a row with a fault moves to the top, and the fault goes first in it
function classicPlan(packed) {
  const bad = faults(), small = phone(), hit = c => bad.has(c.x.id);
  if (!small && bad.size) {
    const rows = packed.map(r => [...r.filter(hit), ...r.filter(c => !hit(c))]);
    packed = [...rows.filter(r => r.some(hit)), ...rows.filter(r => !r.some(hit))];
  }
  const span = new Map(), narrow = !EDIT && innerWidth >= 1700 && quiet();
  packed.forEach(r => {
    const s = r.map(c => [c.x.id, c.span * 3]), act = narrow && r.length > 1 && s.find(c => c[0] === "act");
    if (act) {
      const rest = s.filter(c => c !== act);
      for (; act[1] > 2; act[1]--) rest.reduce((a, c) => (c[1] < a[1] ? c : a))[1]++;
    }
    s.forEach(([id, n]) => span.set(id, n));
  });
  return {
    packed,
    up: small ? packed.flat().filter(hit).map(c => c.x.id) : [],
    deco: (h, id) => {
      const k = bad.get(id);
      h = h.replace('style="', `${EDIT ? "" : 'tabindex="0" '}style="--s:${span.get(id)};`);
      if (id === "act" && !(D.eventi || []).length) h = h.replace('class="card ', 'class="card vuota ');
      if (!k) return h;
      return h.replace('class="card ', `class="card alarm f-${k} `).replace(/<\/section>$/, '<i class="star"></i></section>');
    },
  };
}

// ------------------------------------------------------------ numeri che scorrono / rolling numbers
const digits = el => [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.data));
let shown = new Map();
function numbers() {
  const m = new Map();
  $$("#app .card .huge, #app .card .big, #app .dv .hl b").forEach(el => {
    const t = digits(el), row = el.closest(".dv");
    if (t) m.set(`${el.closest(".card").id}|${row ? row.querySelector(".t1").textContent : ""}|${[...el.parentNode.children].indexOf(el)}`, [el, t.data]);
  });
  return m;
}
function roll(el, from, to) {
  const t = digits(el), box = document.createElement("span");
  const val = s => +s.replace(/\D/g, ""), up = val(to) >= val(from);
  const old = from.padStart(to.length, " ").slice(-to.length);
  let last = 0;
  [...to].forEach((c, i) => {
    if (!/\d/.test(c) || old[i] === c) { box.append(c); return; }
    const a = /\d/.test(old[i]) ? +old[i] : 0, k = up ? (+c - a + 10) % 10 : (a - c + 10) % 10;
    const w = document.createElement("span"), ms = 900 + (to.length - i) * 110;
    w.className = "odo";
    w.innerHTML = `<s>${c}</s><u>${Array.from({ length: k + 1 }, (_, j) => `<b>${(up ? a + j : a - j + 10) % 10}</b>`).join("")}</u>`;
    box.append(w);
    last = Math.max(last, ms);
    w.lastChild.animate([{ transform: "none" }, { transform: `translateY(${-100 * k / (k + 1)}%)` }], { duration: ms, easing: "cubic-bezier(.2,.75,.2,1)", fill: "forwards" });
  });
  box.setAttribute("aria-hidden", "true");
  t.replaceWith(box);
  setTimeout(() => box.replaceWith(to), last + 60); // finito: torna testo normale / done: back to plain text
}

// ------------------------------------------------------------ prima e dopo ogni disegno / before and after each render
const BOXES = "#hero, #appbar, .bento>.card";
let wasEdit = false, size = "";
function classicBefore() {
  return { y: scrollY, edit: wasEdit, up: new Set($$(".bento.up>.card").map(e => e.id)), rect: new Map($$(BOXES).map(e => [e.id, e.getBoundingClientRect()])) };
}
function classicAfter(snap) {
  const nums = numbers();
  if (snap && !calm.matches) nums.forEach(([el, v], k) => { const o = shown.get(k); if (o && o[1] !== v) roll(el, o[1], v); });
  shown = new Map([...nums].map(([k, [, v]]) => [k, [null, v]]));
  const s = `${innerWidth}x${innerHeight}`;
  if (snap) settle(snap, s === size);
  wasEdit = EDIT; size = s;
  refreshSheet();
}
// i riquadri che cambiano posto ci scivolano / widgets that change place slide there
function settle(snap, sameSize) {
  const now = $$(BOXES), up = new Set($$(".bento.up>.card").map(e => e.id));
  // telefono, pagina già scorsa: quello che stai guardando resta fermo / phone, page scrolled: what you are looking at stays put
  if (phone() && snap.y > 150) {
    const a = now.find(e => { const r = snap.rect.get(e.id); return r && r.bottom > 40 && up.has(e.id) === snap.up.has(e.id); });
    if (a) { const d = a.getBoundingClientRect().top - snap.rect.get(a.id).top; if (Math.abs(d) > 1) scrollBy({ top: d, behavior: "instant" }); }
  }
  if (!sameSize || EDIT || snap.edit || calm.matches || document.documentElement.classList.contains("intro")) return;
  const wide = !phone(), seen = r => r.bottom > -40 && r.top < innerHeight + 40;
  now.map(e => [e, snap.rect.get(e.id), e.getBoundingClientRect()]).forEach(([e, a, b]) => {
    if (!a || !(seen(a) || seen(b))) return;
    const dx = a.left - b.left, dy = a.top - b.top, dw = Math.abs(a.width - b.width), dh = Math.abs(a.height - b.height);
    if (Math.abs(dx) + Math.abs(dy) + dw + dh < 3) return;
    const size = r => (wide && e.id !== "hero" ? { width: `${r.width}px`, height: `${r.height}px` } : {});
    if (e.classList.contains("alarm")) e.style.zIndex = 5;
    anim(e, [{ transform: `translate(${dx}px,${dy}px)`, ...size(a) }, { transform: "none", ...size(b) }], { duration: 800 }).then(() => { e.style.zIndex = ""; });
  });
}

// ------------------------------------------------------------ tieni premuto / press and hold
let hold = null;
const HOLD = "[data-shutdown],[data-restart]";
const holding = () => !!hold || !!(sheet && sheet.moving);
const tileLabel = b => b.classList.contains("badge") && b.closest(".app") && b.closest(".app").querySelector(".al");
document.addEventListener("pointerdown", e => {
  if (!on() || !D || EDIT || e.button) return;
  const b = e.target.closest(HOLD);
  if (!b || b.dataset.busy || b.classList.contains("ask")) return;
  release();
  clearTimeout(b._hint);
  const lab = tileLabel(b) || b;
  if (b.dataset.text == null) b.dataset.text = b.dataset.label || lab.textContent;
  lab.textContent = T("Tieni premuto…", "Keep holding…");
  b.classList.remove("hdone"); void b.offsetWidth;
  b.classList.add("hon");
  hold = { b, lab, id: e.pointerId, x: e.clientX, y: e.clientY, t: setTimeout(fire, HOLD_MS) };
});
function release() {
  if (!hold) return;
  const { b, lab, t } = hold;
  clearTimeout(t); hold = null;
  b.classList.remove("hon");
  b._hint = setTimeout(() => { if (!b.dataset.busy) lab.textContent = b.dataset.text; }, 1200); // il suggerimento resta un attimo / the hint stays for a moment
}
async function fire() {
  const { b, lab } = hold; hold = null;
  b.classList.remove("hon"); b.classList.add("hdone");
  if (lab !== b) lab.textContent = b.dataset.text;
  if (navigator.vibrate) navigator.vibrate(30);
  await (b.dataset.restart ? doRestart(b) : doShutdown(b));
  if (!b.dataset.busy) b.classList.remove("hdone"); // non riuscito / failed
}
document.addEventListener("pointermove", e => { if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 24) release(); }, { passive: true });
["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, e => { if (hold && e.pointerId === hold.id) release(); }));
addEventListener("blur", release);
["contextmenu", "dragstart"].forEach(t => document.addEventListener(t, e => { if (on() && e.target.closest && e.target.closest(HOLD)) e.preventDefault(); }));

// ------------------------------------------------------------ riquadro aperto / opened widget
let sheet = null; // { id, html, el, moving, from }
const OPEN = {
  nas: () => "TrueNAS", svc: () => "Uptime Kuma", adg: () => (D.link_adguard ? "AdGuard" : "Pi-hole"), bak: () => "TrueNAS", doc: () => "Paperless",
  cal: () => T("il calendario", "the calendar"), pve: () => "Proxmox", ha: () => "Home Assistant",
};
const tiles = l => `<div class="tiles">${l.filter(x => x[1] != null && x[1] !== "").map(([k, v, c]) => `<div class="${c || ""}"><span>${k}</span><b>${v}</b></div>`).join("")}</div>`;
const stale = (k, name) => (src(k).data && src(k).err ? errBox(src(k), name) : "");

const DETAIL = {
  nas() {
    const t = src("truenas").data, sc = src("scrutiny").data;
    if (!t) return null;
    const used = tib(t.usato), tot = tib(t.totale), p = used && tot ? used / tot * 100 : 0;
    const dev = ((src("dispositivi").data || {}).lista || []).find(x => x.online && x.spegni && [norm(t.nome), "nas", "truenas"].includes(norm(x.nome)));
    const off = T("Tieni premuto per spegnere", "Hold to shut down");
    return {
      body: `<div class="bn">${used != null ? dec(used, 1) : "–"} <small>${T("TiB su", "TiB of")} ${tot != null ? dec(tot, 1) : "–"}</small></div>
        <div class="cap"><i style="width:${p.toFixed(1)}%"></i></div>${forecast(t.previsione)}
        ${t.allarmi.map(a => `<div class="alm${a.lieve ? " lieve" : ""}">${a.lieve ? (a.aggiornamento ? "↑" : "ℹ") : "⚠"} ${esc(a.testo)}</div>`).join("")}
        ${sc && sc.dischi && sc.dischi.length ? tiles(sc.dischi.map(x => [`<i title="${esc(x.modello)}">${esc(x.nome)}</i>`, x.temp ? `${x.temp}°` : "–", x.stato ? "bad" : ""])) : ""}
        ${tiles([[T("Carico", "Load"), t.carico != null ? dec(t.carico, 2) : null], [T("Stato", "Status"), t.stato_pool ? esc(t.stato_pool) : null], [T("Acceso da", "Uptime"), t.acceso_da != null ? uptime(t.acceso_da) : null]])}
        ${stale("truenas", "TrueNAS")}`,
      act: dev ? `<button class="btn ghost hold" data-shutdown="${esc(dev.id)}" data-label="${off}">${off}</button>` : "",
    };
  },
  svc() {
    const mons = monitors();
    if (!mons.length) return null;
    const down = downList(), bad = mons.filter(m => m.stato === 0);
    const cells = m => (m.storia || []).map(v => `<i class="${v == null ? "n" : v === 0 ? "bad" : v === 2 ? "warn" : v === 3 ? "mnt" : ""}"></i>`).join("");
    const pc = m => (m.uptime24 == null ? "–" : m.uptime24 >= 0.9995 ? "100%" : dec(m.uptime24 * 100, 1) + "%");
    const hot = bad.map((m, i) => {
      const d = down[i], l = T("Tieni premuto per riavviare", "Hold to restart");
      return `<div class="giu"><div class="bn">${esc(d.nome)}</div><div class="say">${T("Non risponde", "Not responding")}${d.giu_da ? T(` da ${since(d.giu_da)}`, ` for ${since(d.giu_da)}`) : ""}.${m.ultimo_msg ? ` <span>${esc(m.ultimo_msg)}</span>` : ""}</div>
        <div class="st">${cells(m)}</div><div class="cta">${d.truenas ? `<button class="btn light hold" data-restart="${esc(d.truenas)}" data-label="${l}">${l}</button>` : ""}${d.url ? `<a class="btn ghost" href="${esc(d.url)}">${T("Apri", "Open")} ${esc(d.nome)}</a>` : ""}</div></div>`;
    }).join("");
    return {
      body: `${hot}<div class="svl">${mons.filter(m => m.stato !== 0).map(m => `<div title="${esc(m.ultimo_msg || "")}"><span>${esc(cleanMon(m.nome))}</span><b>${pc(m)}</b><div class="st">${cells(m)}</div></div>`).join("")}</div>
        ${stale("kuma", "Uptime Kuma")}`,
    };
  },
  adg() {
    const all = blockers(), ok = all.filter(i => i.ok);
    if (!all.length) return null;
    const box = tpl(renderAdguard()), sum = k => ok.reduce((a, i) => a + (i[k] || 0), 0), req = sum("richieste"), blk = sum("bloccate"), tops = {};
    ok.forEach(i => (i.top_bloccati || []).forEach(([k, v]) => { tops[k] = (tops[k] || 0) + v; }));
    const top = Object.entries(tops).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const row = (k, v) => `<div><span title="${esc(k)}">${esc(k)}</span><b>${v}</b></div>`;
    return {
      body: `<div class="bn lime">${num(blk)}</div><div class="say">${T(`su ${num(req)} richieste della casa`, `of ${num(req)} queries at home`)}, <b>${req ? dec(blk / req * 100, 0) : 0}%</b></div>
        ${box.querySelector(".bars").outerHTML}${box.querySelector(".axis").outerHTML}
        <div class="due">${top.length ? `<div class="tl"><h3>${T("Più bloccati", "Top blocked")}</h3>${top.map(([k, v]) => row(k.replace(/^www\./, ""), num(v))).join("")}</div>` : ""}
        <div class="tl"><h3>Server</h3>${all.map(i => row(blockerName(i), i.ok ? `${num(i.bloccate)} / ${num(i.richieste)}` : `<em>${T("non risponde", "down")}</em>`)).join("")}</div></div>
        ${stale("adguard", "AdGuard")}${stale("pihole", "Pi-hole")}`,
    };
  },
};
function tpl(h) { const t = document.createElement("template"); t.innerHTML = h; return t.content.firstElementChild; }

// contenuto del riquadro aperto: su misura, o lo stesso riquadro con gli elenchi completi
// content of the opened widget: tailored, or the same widget with complete lists
function sheetHtml(id) {
  FULL = true;
  try {
    const w = tpl(WIDGETS[id][1]()), head = w.querySelector(".ch"), d = DETAIL[id] && DETAIL[id]();
    const title = head.querySelector(".eyebrow").innerHTML, chip = head.querySelector(".chip");
    head.remove();
    const link = WIDGET_LINK[id] && WIDGET_LINK[id](), name = OPEN[id] ? OPEN[id]() : WIDGETS[id][0]();
    const acts = (link ? `<a class="btn light" href="${esc(link)}">${T("Apri", "Open")} ${esc(name)}</a>` : "") + ((d && d.act) || "");
    return `<div class="sh"><span class="eyebrow" id="sheet-t">${title}</span>${chip ? chip.outerHTML : ""}</div>
      <div class="sb ${[...w.classList].filter(c => c !== "card").join(" ")}">${d ? d.body : w.innerHTML}</div>${acts ? `<div class="sa">${acts}</div>` : ""}`;
  } finally { FULL = false; }
}
const px = r => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, right: "auto", bottom: "auto", margin: "0" });
const cardOf = id => byId("w-" + id);

async function openSheet(id) {
  const c = cardOf(id);
  if (sheet || !c) return;
  const html = sheetHtml(id), el = document.createElement("div"), scrim = document.createElement("div"), x = T("Chiudi", "Close");
  scrim.id = "scrim"; el.id = "sheet";
  el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "sheet-t");
  el.innerHTML = `<div class="in">${html}</div><button class="x" type="button" aria-label="${x}" title="${x}">✕</button>`;
  const from = c.getBoundingClientRect();
  document.body.append(scrim, el);
  document.documentElement.classList.add("aperto");
  ["app", "tab"].forEach(i => { byId(i).inert = true; });
  const to = el.getBoundingClientRect(), box = el.querySelector(".in");
  sheet = { id, html, el, scrim, moving: true };
  c.style.visibility = "hidden";
  scrim.onclick = closeSheet;
  bindWake(el);
  el.querySelector(".x").onclick = closeSheet;
  el.querySelector(".x").focus({ preventScroll: true });
  // il contenuto ha già la misura finale, così il testo non si sposta mentre il riquadro cresce
  // the content already has its final size, so the text doesn't reflow while the box grows
  Object.assign(box.style, { width: `${el.clientWidth}px`, height: `${el.clientHeight}px` });
  anim(scrim, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  [...box.querySelectorAll(".sh, .sb>*, .sa")].slice(0, 12).forEach((e, i) => anim(e, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 80 + i * 40, fill: "backwards" }));
  await anim(el, [px(from), px(to)], { duration: 560 });
  box.style.width = box.style.height = "";
  if (sheet && sheet.el === el) sheet.moving = false;
}
async function closeSheet() {
  if (!sheet || sheet.closing) return;
  const s = sheet, box = s.el.querySelector(".in"), c = cardOf(s.id), a = s.el.getBoundingClientRect();
  s.closing = s.moving = true;
  document.documentElement.classList.remove("aperto");
  if (c) {
    const b = c.getBoundingClientRect();
    s.el.getAnimations().forEach(x => x.cancel());
    Object.assign(box.style, { width: `${s.el.clientWidth}px`, height: `${s.el.clientHeight}px` });
    anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    anim(s.scrim, [{ opacity: 1 }, { opacity: 0 }], { duration: 440, fill: "forwards" });
    await anim(s.el, [px(a), px(b)], { duration: 460, fill: "forwards" });
  }
  s.el.remove(); s.scrim.remove(); sheet = null;
  ["app", "tab"].forEach(i => { byId(i).inert = false; });
  const now = cardOf(s.id);
  if (now) {
    now.style.visibility = "";
    [...now.children].forEach(e => { if (!e.classList.contains("star")) anim(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); });
    now.focus({ preventScroll: true });
  }
}
// dati nuovi mentre è aperto / new data while it is open
function refreshSheet() {
  if (!sheet || sheet.closing) return;
  const c = cardOf(sheet.id);
  if (!c || !on()) return closeSheet();
  c.style.visibility = "hidden";
  const html = sheetHtml(sheet.id);
  if (html === sheet.html) return;
  const box = sheet.el.querySelector(".in"), y = box.querySelector(".sb").scrollTop;
  sheet.html = html; box.innerHTML = html; box.querySelector(".sb").scrollTop = y;
  bindWake(box);
}

// ------------------------------------------------------------ clic e tastiera / clicks and keyboard
// true = ci ha già pensato il Classico / true = Classic took care of it
function classicClick(e) {
  if (!on() || !D || EDIT) return false;
  const b = e.target.closest(HOLD);
  if (b) {
    e.preventDefault();
    return !(e.detail === 0 && !b.dataset.busy); // da tastiera resta la doppia conferma / from the keyboard, the two-step confirm stays
  }
  if (e.target.closest("#sheet, #scrim")) return true;
  const c = e.target.closest(".bento>.card[data-w]");
  if (!c || e.target.closest("a, button, input") || String(getSelection())) return false;
  openSheet(c.dataset.w);
  return true;
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && sheet) { e.preventDefault(); return closeSheet(); }
  if ((e.key === "Enter" || e.key === " ") && on() && !EDIT && e.target.matches && e.target.matches(".bento>.card[data-w]")) { e.preventDefault(); openSheet(e.target.dataset.w); }
});

Object.assign(window, { classicHero, classicPlan, classicBefore, classicAfter, classicClick, holding });
})();
