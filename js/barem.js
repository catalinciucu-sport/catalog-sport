// Unelte comune pentru baremuri: fereastra normei (Home → Norme) și baremul propriu al unei clase (tabul Norme din clasă).
export const empty6 = () => ['', '', '', '', '', ''];
export const filled = a => a && a.some(x => x !== '' && x != null);
// unitatea „min” = minute.secunde (4.50 = 4'50"); se afișează mereu cu două zecimale
export const isMin = u => u === 'min';
export const shown2 = (v, u) => v === '' || v == null ? '' : isMin(u) ? (+v).toFixed(2) : v;
export const badSec = v => v !== '' && v != null && Math.round((+v % 1) * 100) >= 60;

// intervalul fiecărei note, calculat din limitele scrise (ex. nota 9: 8,0 – 8,3 s)
export function intervals(type, raw, unit) {
  const v = raw.map(x => x === '' ? null : +x), set = v.filter(x => x != null);
  const dec = isMin(unit) ? 2 : Math.max(0, ...set.map(x => (String(x).split('.')[1] || '').length));
  const f = x => isMin(unit) ? x.toFixed(2).replace('.', "'") + '"' : x.toFixed(dec).replace('.', ','), u = unit && !isMin(unit) ? ' ' + unit : '';
  // la minute.secunde, pasul de după x.00 e x-1.59 (nu x-1.99)
  const nextMin = (x, d) => { let s = Math.round(x * 100) + d; if (s % 100 > 59) s += d > 0 ? 40 : -40; return s / 100; };
  const step = 10 ** -dec, move = (x, d) => isMin(unit) ? nextMin(x, d) : x + d * step;
  let prev = null;
  return v.map(x => {
    if (x == null) return '';
    let s;
    if (isMin(unit) && badSec(x)) s = '⚠ secundele trec de 59';
    else if (prev == null) s = (type === 'low' ? 'până la ' : 'de la ') + f(x) + u;
    else if (type === 'low' ? x <= prev : x >= prev) s = '⚠ verifică ordinea';
    else { const a = move(prev, type === 'low' ? 1 : -1); s = (type === 'low' ? `${f(a)} – ${f(x)}` : `${f(x)} – ${f(a)}`) + u; }
    prev = x;
    return s;
  });
}
