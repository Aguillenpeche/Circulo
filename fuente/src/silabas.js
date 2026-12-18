// División silábica (la misma del Libro de oraciones): guiones invisibles que solo aparecen al justificar.
const VOC = 'aeiouáéíóúüæœ',
  FUE = 'aeoáéóíúæœ',
  JUN = {
    bl: 1,
    br: 1,
    cl: 1,
    cr: 1,
    dr: 1,
    fl: 1,
    fr: 1,
    gl: 1,
    gr: 1,
    kl: 1,
    kr: 1,
    pl: 1,
    pr: 1,
    tr: 1,
    ch: 1,
    ll: 1,
    rr: 1,
  };
function esV(w, i) {
  let c = w[i];
  if (VOC.indexOf(c) >= 0) return true;
  return (
    c === 'y' &&
    (i === w.length - 1 || VOC.indexOf(w[i + 1]) < 0) &&
    i > 0 &&
    VOC.indexOf(w[i - 1]) >= 0
  );
}
function cortes(w) {
  let l = w.toLowerCase(),
    n = l.length,
    nuc = [],
    i = 0;
  while (i < n) {
    if (!esV(l, i)) {
      i++;
      continue;
    }
    let a = i;
    i++;
    while (i < n && esV(l, i)) {
      if (FUE.indexOf(l[i - 1]) >= 0 && FUE.indexOf(l[i]) >= 0) {
        break;
      }
      i++;
    } /* dos vocales fuertes: hiato */
    nuc.push([a, i]);
  }
  let out = [];
  for (let k = 0; k + 1 < nuc.length; k++) {
    let e = nuc[k][1],
      b = nuc[k + 1][0],
      c = l.slice(e, b),
      pos;
    if (c.length === 0) pos = e;
    else if (c.length === 1) pos = e;
    else if (c.length === 2) pos = JUN[c] ? e : e + 1;
    else if (c.length === 3) pos = JUN[c.slice(1)] ? e + 1 : e + 2;
    else pos = e + 2;
    if (c === 'rr' || c === 'll' || c === 'ch') pos = e;
    if (pos >= 2 && n - pos >= 3) out.push(pos);
  }
  if (/^bien[aeiouáéíóú]/.test(l) && n >= 8) {
    out = out.filter(function (c) {
      return c > 4;
    });
    out.unshift(4);
  } /* bien-aventurados */
  return out;
}
function parte(w) {
  let cs = cortes(w);
  if (!cs.length) return w;
  let r = '',
    a = 0;
  cs.forEach(function (c) {
    r += w.slice(a, c) + '\u00ad';
    a = c;
  });
  return r + w.slice(a);
}
const SEL = '.parte p.tx,.parte p.rub,.fundido p.rub,.parte .vr,.parte .lat,.evangelio p,.plan dd,.preg>span,.nota';
// Se puede repetir sin riesgo: las palabras ya partidas no se vuelven a partir,
// así que también sirve cuando React cambia el texto (por ejemplo, al pasar del latín al castellano).
function trata(el) {
  if (el.closest('textarea,[contenteditable]')) return;
  const corta = el.querySelector('br') || el.matches('.st,.vs') || el.textContent.replace(/\u00ad/g, '').trim().length < 50;
  el.classList.toggle('verso', !!corta); /* versos y frases cortas: ni justificados ni partidos */
  if (corta) return;
  let tw = document.createTreeWalker(el, 4),
    n,
    L = [];
  while ((n = tw.nextNode())) L.push(n);
  L.forEach(function (t) {
    if (t.parentElement.closest('.m,.ant,a,button')) return;
    let v = t.nodeValue;
    let nv = v.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñæœÆŒ\u00ad]{6,}/g, (w) => (w.includes('\u00ad') ? w : parte(w)));
    if (nv !== v) t.nodeValue = nv;
  });
}

export function silabear(raiz) {
  raiz.querySelectorAll(SEL).forEach(trata);
}

// Aplica la división a todo lo que vaya apareciendo en la app.
export function vigilarSilabas(raiz) {
  silabear(raiz);
  let pendiente = 0;
  new MutationObserver(() => {
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => {
      pendiente = 0;
      silabear(raiz);
    });
  }).observe(raiz, { childList: true, subtree: true, characterData: true });
}
