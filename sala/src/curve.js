// Tutte le curve in un posto solo: ogni movimento ha la sua, in base a cosa racconta
export const entra=[.16,1,.3,1];      // compare: parte veloce, si posa piano
export const esce=[.5,0,.9,.4];       // sparisce: breve, accelera via
export const sposta={type:"spring",visualDuration:.42,bounce:.1};   // riquadri che cambiano posto
export const apre={type:"spring",visualDuration:.46,bounce:0};      // a tutto schermo: nessun rimbalzo
export const allarme={type:"spring",visualDuration:.5,bounce:.24};  // un guasto salta avanti
export const dito={type:"spring",visualDuration:.34,bounce:.14};    // carosello: eredita la velocità del dito
