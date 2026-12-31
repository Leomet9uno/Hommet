// La luce della casa: un punto luminoso dietro al riquadro principale, dipinto dalla scheda grafica.
// The light of the home: one glow behind the main card, painted by the GPU.
import { animate } from "motion/react";

const st = { r: 74, g: 222, b: 150, x: .5, y: .55, i: 0, p: 1, ring: [74, 222, 150] };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let busyUntil = 0;
const move = (to, opt, sec) => {
  busyUntil = performance.now() + sec * 1000;
  if (calm()) Object.assign(st, to); else animate(st, to, opt);
};
export const light = {
  color: ([r, g, b]) => { st.ring = [r, g, b]; move({ r, g, b }, { duration: .45, ease: "easeOut" }, .6); },
  focus: (x, y, i) => move({ x, y, i }, { type: "spring", stiffness: 60, damping: 18 }, 2),
  pulse: () => { if (calm()) return; st.p = 0; move({ p: 1 }, { duration: 1.8, ease: [.15, .6, .3, 1] }, 2); },
};

const FRAG = `precision highp float;uniform vec2 R,F;uniform float T,I,P;uniform vec3 C,K;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/R;u.y=1.-u.y;float a=R.x/R.y;vec2 A=vec2(a,1.),q=(u-F)*A;if(a<1.)q*=1.25;
float w=n(u*A*2.2+vec2(T*.12,-T*.09)),v=n(u*A*4.1-vec2(T*.1,T*.07)+w*2.);
float d=length(q)+(w-.5)*.3+(v-.5)*.12;
float g=(exp(-d*d*4.2)*.62+exp(-d*d*16.)*.42)*(.94+.06*sin(T*1.1));
float e=(length(q)-P*1.5)*9.,ring=exp(-e*e)*(1.-P)*.75;
vec3 c=vec3(.018,.026,.023)+C*(g*I*.72+.02)+K*ring;
c=c/(1.+c*.35);c+=(h(gl_FragCoord.xy*.013)-.5)/110.;gl_FragColor=vec4(c,1.);}`;

// ritorna la funzione che la spegne / returns the function that stops it
export function startLight(cv) {
  let raf = 0, last = -1e9, on = true;
  const g = cv.getContext("webgl", { antialias: false, powerPreference: "low-power" });
  let draw;
  if (g) {
    const pr = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}"], [g.FRAGMENT_SHADER, FRAG]]) {
      const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); g.attachShader(pr, o);
    }
    g.bindAttribLocation(pr, 0, "p"); g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    const u = Object.fromEntries([..."RFTIPCK"].map(k => [k, g.getUniformLocation(pr, k)]));
    draw = t => {
      // mezza risoluzione: la luce è sfumata, non si nota / half resolution: it's a soft glow, nobody can tell
      const w = Math.round(innerWidth / 2), h = Math.round(innerHeight / 2);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; g.viewport(0, 0, w, h); }
      g.uniform2f(u.R, w, h); g.uniform2f(u.F, st.x, st.y); g.uniform1f(u.T, (t / 1000 + 20) % 3600); g.uniform1f(u.I, st.i); g.uniform1f(u.P, st.p);
      g.uniform3f(u.C, st.r / 255, st.g / 255, st.b / 255); g.uniform3f(u.K, ...st.ring.map(x => x / 255)); g.drawArrays(g.TRIANGLES, 0, 3);
    };
  } else {
    draw = () => { cv.style.background = `radial-gradient(circle at ${st.x * 100}% ${st.y * 100}%, rgba(${st.r | 0},${st.g | 0},${st.b | 0},${.4 * st.i}), #050807 70%)`; };
  }
  const loop = t => {
    if (!on) return;
    // piena velocità solo quando la luce si muove, poi 20 disegni al secondo (meno batteria)
    // full speed only while the light is moving, then 20 frames a second (saves battery)
    const still = calm() ? 1000 : 50;
    if (t < busyUntil || t - last >= still) { last = t; draw(t); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return () => { on = false; cancelAnimationFrame(raf); };
}
