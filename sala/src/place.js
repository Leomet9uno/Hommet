// Dove sta ogni riquadro. Un riquadro ha solo un rettangolo: cambiarlo basta a spostarlo, ingrandirlo o aprirlo.
// Where each card sits. A card is just a rectangle: changing it moves it, grows it or opens it.
const G = 14, P = 32;
export const isPhone = W => W < 700;

export function place({ W, H, sb, ids, focus, top, open, scroll, need }) {
  const home = ids.includes("nas") ? "nas" : ids[0], base = [home, ...ids.filter(x => x !== home)];
  const hot = focus && ids.includes(focus) ? focus : null, r = {};
  if (!ids.length) return { r, order: base, height: H, pitch: 0 };
  if (isPhone(W)) {
    const order = hot ? [hot, ...base.filter(x => x !== hot)] : base;
    const w = Math.min(W - 78, 350), pitch = w + 12, room = H - top - (134 + Math.max(sb, 12)), h = Math.max(236, Math.min(480, room)), y = top + Math.max(0, (room - h) / 2);
    order.forEach((id, i) => { r[id] = { x: (W - w) / 2 + i * pitch, y, w, h, mode: h < 300 ? "s" : "l" }; });
    if (r[open]) r[open] = { x: 0, y: 0, w: W, h: H, mode: "o" };
    return { r, order, height: H, pitch, w };
  }
  const slots = [], big = [], rest = base.length - 1, put = (x, y, w, h) => slots.push({ x, y, w, h, mode: "s" });
  let height;
  if (W >= 1100) {
    const bot = Math.max(top + 484, H - 104), hh = bot - top, side = Math.round(Math.max(270, Math.min(430, W * .227)) * (hot && hot !== home ? .88 : 1));
    const nS = Math.min(rest, 6), nL = Math.ceil(nS / 2), nR = nS - nL, strip = Math.max(0, Math.min(2, rest - 6));
    const lw = nL ? side + G : 0, rw = nR ? side + G : 0, row = (hh - 2 * G) / 3, cw = W - 2 * P - lw - rw;
    big.push({ x: P + lw, y: top, w: cw, h: strip ? hh - row - G : hh, mode: "l" });
    const lh = (hh - (nL - 1) * G) / nL, rh = (hh - (nR - 1) * G) / nR;
    for (let i = 0; i < nS; i++) { const k = i >> 1; if (i % 2) put(W - P - side, top + k * (rh + G), side, rh); else put(P, top + k * (lh + G), side, lh); }
    for (let i = 0; i < strip; i++) { const w = (cw - (strip - 1) * G) / strip; put(P + lw + i * (w + G), bot - row, w, row); }
    const more = rest - nS - strip, w4 = (W - 2 * P - 3 * G) / 4;
    for (let i = 0; i < more; i++) put(P + (i % 4) * (w4 + G), bot + G + (i >> 2) * (190 + G), w4, 190);
    height = more > 0 ? bot + Math.ceil(more / 4) * (190 + G) + 100 : bot + 104;
  } else {
    const w = (W - 2 * 24 - G) / 2, hh = 420;
    big.push({ x: 24, y: top, w: W - 48, h: hh, mode: "l" });
    for (let i = 0; i < rest; i++) put(24 + (i % 2) * (w + G), top + hh + G + (i >> 1) * (212 + G), i === rest - 1 && !(i % 2) ? W - 48 : w, 212);
    height = top + hh + Math.ceil(rest / 2) * (212 + G) + 110;
  }
  // il riquadro col guasto prende il posto grande, l'altro gli cede il suo / the failing card takes the big spot, the other one takes its place
  const order = [...base];
  if (hot && hot !== home) { const i = order.indexOf(hot); order[i] = home; order[0] = hot; }
  order.forEach((id, i) => { r[id] = i ? slots[i - 1] : big[0]; });
  if (r[open]) {
    const full = open === "nas" || open === "svc" || open === "adg";
    const w = Math.min(W - (W < 1100 ? 32 : 2 * P), full ? 1500 : 860), h = Math.min(H - 44, full ? 900 : Math.max(380, need || 0));
    r[open] = { x: (W - w) / 2, y: scroll + (H - h) / 2, w, h, mode: "o" };
  }
  return { r, order, height, pitch: 0 };
}
