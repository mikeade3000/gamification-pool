// Ten lab simulations. Every expected answer is calculated from the same model the student experiments with.
import { rng } from './util.js';
const P = (id, label, min, max, step, val, unit = '') => ({ id, label, min, max, step, val, unit });
const n = (id, o, q, a, unit, tol, hint, why, slips = []) => ({ id, o, t: 'n', q, a, unit, ...tol, hint, why, slips });
const m = (id, o, q, opts, hint, why, a = 0, fixed = false) => ({ id, o, t: 'm', q, opts, a, fixed, hint, why });
const f = (x, d = 2) => Number(x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const int = x => f(x, 0);
export const fmt = f;

// ---------- Physics: simple pendulum with large-angle correction
export const pendulumT = (L, g, deg) => { const t = deg * Math.PI / 180; return 2 * Math.PI * Math.sqrt(L / g) * (1 + t ** 2 / 16 + 11 * t ** 4 / 3072 + 173 * t ** 6 / 737280); };
const WORLDS = [['The Moon', 1.62], ['Mars', 3.71], ['Earth', 9.81], ['Jupiter', 24.79]];
const nearestWorld = g => WORLDS.reduce((b, w, i) => Math.abs(w[1] - g) < Math.abs(WORLDS[b][1] - g) ? i : b, 0);

// ---------- Chemistry: weak acid with strong base, exact charge balance
const KA = 1.74e-5, MR = 60.05;
export const dilutedConc = w => w * 10 / MR / 10;                 // % w/v in the bottle -> mol/L after tenfold dilution
export const equivalence = p => dilutedConc(p.strength) * 25 / p.naoh; // mL
export const titrationPH = (v, p) => {
  const ca = dilutedConc(p.strength); let a = 0, b = 14;
  for (let i = 0; i < 60; i++) { const x = (a + b) / 2, h = 10 ** -x, V = 25 + v, q = h + p.naoh * v / V - 1e-14 / h - (ca * 25 / V) * KA / (KA + h); q > 0 ? a = x : b = x; }
  return (a + b) / 2;
};
export const indicatorColour = (ind, pH) => ind === 'phenolphthalein' ? (pH < 8.2 ? ['Colourless', '#eef4f8'] : pH < 10 ? ['Pale pink', '#f9b3cf'] : ['Deep pink', '#e0457f'])
  : ind === 'methyl orange' ? (pH < 3.1 ? ['Red', '#e2574c'] : pH < 4.4 ? ['Orange', '#f2a154'] : ['Yellow', '#f4d95e'])
    : (pH < 6 ? ['Yellow', '#f4d95e'] : pH < 7.6 ? ['Green', '#7dbb8a'] : ['Blue', '#6fa5d8']);

// ---------- Industrial chemistry: ammonia synthesis. Equilibrium constant from Gillespie and Beattie (1930), ideal-gas mixture
export const ammoniaEq = (Tc, P) => {
  const T = Tc + 273.15, k = 10 ** (-2.691122 * Math.log10(T) - 5.519265e-5 * T + 1.848863e-7 * T * T + 2001.6 / T + 2.6899);
  const c = k * P * (0.25 ** 0.5) * (0.75 ** 1.5); let a = 0, b = 1; // y/(1-y)^2 = c
  for (let i = 0; i < 60; i++) { const y = (a + b) / 2; y / (1 - y) ** 2 < c ? a = y : b = y; }
  return 100 * (a + b) / 2;
};
export const ammoniaPass = (T, P, cat) => { const k = cat * Math.exp(-100000 / 8.314 * (1 / (T + 273.15) - 1 / 723.15)); return ammoniaEq(T, P) * (1 - Math.exp(-1.2 * k)); };
export const bestTemp = p => { let b = 300; for (let T = 300; T <= 600; T += 10) if (ammoniaPass(T, p.pmax, p.cat) > ammoniaPass(b, p.pmax, p.cat)) b = T; return b; };

// ---------- Astronomy: Planck curve
export const planck = (nm, T) => { const x = 1.4387769e7 / (nm * T); return 1 / (nm ** 5 * Math.expm1(x)); };
export const peakNm = T => 2.897772e6 / T;
const CLASS = [['M', 0], ['K', 3700], ['G', 5200], ['F', 6000], ['A', 7500], ['B', 10000]];
const classOf = T => CLASS.reduce((b, c, i) => T >= c[1] ? i : b, 0);

// ---------- Materials: tensile test
const AREA = Math.PI * 25, GAUGE = 50; // mm2 (10 mm diameter), mm
export const stress = (e, p) => { const ey = p.yield / (p.E * 1000), ef = p.ef / 100, eu = ey + 0.6 * (ef - ey); if (e > ef) return 0; if (e <= ey) return e * p.E * 1000; if (e <= eu) { const x = (e - ey) / (eu - ey); return p.yield + (p.uts - p.yield) * (1 - (1 - x) ** 2); } const x = (e - eu) / (ef - eu); return p.uts * (1 - 0.15 * x * x); };

// ---------- Mathematics: numerical integration of r0 e^(-kt)
export const leak = (t, p) => p.r0 * Math.exp(-p.k * t);
export const leakTotal = p => p.r0 / p.k * (1 - Math.exp(-p.k * p.T));
export const strips = (method, N, p) => { const h = p.T / N; let s = 0; for (let i = 0; i < N; i++) { const a = i * h; s += method === 'Left' ? leak(a, p) : method === 'Right' ? leak(a + h, p) : method === 'Midpoint' ? leak(a + h / 2, p) : (leak(a, p) + leak(a + h, p)) / 2; } return s * h; };
export const minStrips = p => { const T = leakTotal(p); for (let N = 1; N <= 60; N++) if (Math.abs(strips('Trapezium', N, p) / T - 1) < 0.01) return N; return null; };

// ---------- Applied mathematics: SIR epidemic
const sirCache = new Map();
export const sir = (R0, D, vacc) => {
  const key = `${R0}|${D}|${vacc}`; if (sirCache.has(key)) return sirCache.get(key);
  const b = R0 / D, g = 1 / D, h = 0.1; let s = 1 - vacc / 100, i = Math.min(0.0001, s), peak = i, day = 0; const s0 = s, pts = [[0, 100 * i]]; s -= i;
  const F = (s, i) => [-b * s * i, b * s * i - g * i];
  for (let k = 1; k <= 7300; k++) {
    const a = F(s, i), c = F(s + h / 2 * a[0], i + h / 2 * a[1]), d = F(s + h / 2 * c[0], i + h / 2 * c[1]), e = F(s + h * d[0], i + h * d[1]);
    s += h / 6 * (a[0] + 2 * c[0] + 2 * d[0] + e[0]); i += h / 6 * (a[1] + 2 * c[1] + 2 * d[1] + e[1]);
    if (i > peak) { peak = i; day = k * h; } if (k % 20 === 0 && k <= 2000) pts.push([k * h, 100 * i]); if (i < 1e-7) break;
  }
  const r = { peak: 100 * peak, day, total: 100 * (s0 - s), pts }; if (sirCache.size > 500) sirCache.clear(); sirCache.set(key, r); return r;
};
// Uses the peak as students see it, to one decimal place.
export const minVacc = p => { for (let v = 0; v <= 95; v++) if (Number(sir(p.R0, p.D, v).peak.toFixed(1)) <= p.beds) return v; return null; };

// ---------- Statistics: sample means from a skewed population (mean mu, sd sigma)
export const sampleMeans = (N, p) => { const r = rng(`means-${N}`), out = []; for (let k = 0; k < 1000; k++) { let s = 0; for (let i = 0; i < N; i++) s += -Math.log(1 - r()); out.push(p.mu - p.sigma + p.sigma * s / N); } return out; };
const meanSd = a => { const u = a.reduce((x, y) => x + y, 0) / a.length; return [u, Math.sqrt(a.reduce((x, y) => x + (y - u) ** 2, 0) / (a.length - 1))]; };
export const sampleN = p => Math.ceil((1.96 * p.sigma / p.E) ** 2 - 1e-9);

// ---------- Actuarial: Makeham mortality, annual steps
const MK = { A: 0.0005, B: 0.00004, c: 1.1 };
export const surv = (x, t) => Math.exp(-MK.A * t - MK.B / Math.log(MK.c) * MK.c ** x * (MK.c ** t - 1));
export const term = (x, N, i) => { const v = 1 / (1 + i / 100); let A = 0, a = 0; for (let k = 0; k < N; k++) { a += v ** k * surv(x, k); A += v ** (k + 1) * (surv(x, k) - surv(x, k + 1)); } return { A, a, P: A / a }; };

// ---------- Operations research: M/M/c queue
export const mmc = (lam, mu, c) => { const r = lam / mu, rho = r / c; if (rho >= 1) return { rho, Lq: Infinity, Wq: Infinity }; let s = 0, t = 1; for (let k = 0; k < c; k++) { s += t; t *= r / (k + 1); } const pw = t / (1 - rho) / (s + t / (1 - rho)); const Lq = pw * rho / (1 - rho); return { rho, Lq, Wq: Lq / lam * 60 }; };
export const queueCost = (lam, c, p) => c * p.cs + p.cw * mmc(lam, p.mu, c).Lq;
export const minServers = p => Math.floor(p.lam / p.mu + 1e-9) + 1;
export const bestServers = p => { let b = minServers(p); for (let c = b; c <= 24; c++) if (queueCost(p.lam, c, p) < queueCost(p.lam, b, p)) b = c; return b; };

export const LABS = {
  physics: {
    title: 'Which world is this?', brief: 'Your lander has touched down, but its navigation unit has failed. All you have is a pendulum and a timer. Use them to measure the strength of gravity and work out where you are.',
    outcomes: [['Relate the period of a pendulum to its length', 'Understand', 'Time swings at several lengths', 'Recorded readings and a period'], ['Determine gravitational field strength from measurements', 'Apply', 'Use the period formula with their own readings', 'Calculated value of g'], ['Judge when the small-angle model stops being good enough', 'Evaluate', 'Compare small and large release angles', 'Reasoned choice and written verdict']],
    params: [P('g', 'Gravity on this world', 1, 26, 0.01, 3.71, 'm/s²')],
    controls: [P('L', 'String length', 0.2, 2, 0.05, 0.5, 'm'), P('angle', 'Release angle', 5, 60, 5, 10, '°')],
    outs: [['t10', 'Time for 10 swings', 's', 2]], need: 3,
    model: (c, p) => ({ t10: 10 * pendulumT(c.L, p.g, c.angle) }),
    chart: { xl: 'Length (m)', yl: 'Period² (s²)', title: 'Period squared against length', pt: r => [r.c.L, (r.r.t10 / 10) ** 2], from: 0 },
    note: 'T = 2π√(L/g) for small angles. The simulation adds the correction for larger angles.',
    items: p => { const T1 = pendulumT(1, p.g, 5); return [
      n('period', 0, 'Set the string to 1.00 m and release from 5°. What is the period of one swing?', T1, 's', { rel: 0.02 }, 'The timer shows ten swings. One period is a tenth of that.', `Ten swings take ${f(10 * T1)} s, so one takes ${f(T1)} s.`, [[10 * T1, 'That is the time for ten swings. Divide by 10 to get one period.']]),
      n('g', 1, 'Use your readings to calculate the gravitational field strength on this world.', p.g, 'm/s²', { rel: 0.04 }, 'Rearrange T = 2π√(L/g) to g = 4π²L/T². Use a small angle.', `g = 4π²L/T² = 4π² × 1.00 / ${f(T1)}² ≈ ${f(p.g)} m/s².`, [[4 * Math.PI ** 2 / T1, 'It looks as if the period was not squared. Use g = 4π²L/T².'], [2 * Math.PI / T1 ** 2, 'Check the constant: squaring 2π gives 4π².'], [4 * Math.PI ** 2 / (10 * T1) ** 2, 'You used the time for ten swings. Divide by 10 first.']]),
      m('world', 1, 'Which world is the closest match?', WORLDS.map(w => `${w[0]} (${w[1]} m/s²)`), 'Compare your value of g with each option.', `Your lander is in gravity of ${f(p.g)} m/s², closest to ${WORLDS[nearestWorld(p.g)][0]}.`, nearestWorld(p.g), true),
      m('length', 0, 'You make the string four times longer. What happens to the period?', ['It doubles', 'It becomes four times longer', 'It halves', 'It does not change'], 'The period depends on the square root of the length.', 'T is proportional to √L, and √4 = 2.'),
      m('angle', 2, 'Keep the length fixed and compare 5° with 60°. What do you find?', ['It rises by about 7%, so the simple formula reads low', 'It is the same at both, so the simple formula is exact', 'It falls by about 7%, so the simple formula reads high', 'It doubles, so the simple formula cannot be used'], 'Record one reading at each angle with the same length.', 'The simple formula assumes sin θ ≈ θ. At 60° the true period is about 7% longer.')]; },
    written: 'Report to mission control: which world are you on, how sure are you, and what would make your measurement more reliable?',
    valid: p => WORLDS.slice(1).some((w, i) => Math.abs(p.g - (w[1] + WORLDS[i][1]) / 2) < 0.045 * p.g) ? ['This gravity is about halfway between two worlds, so a careful student could pick the wrong one. Move it closer to one of them.'] : [],
  },
  chemistry: {
    title: 'The vinegar case', brief: 'A shop sells vinegar with its strength printed on the label. Customers say it is weak. The consumer agency has sent you a sample, already diluted tenfold. Titrate it, calculate the strength and decide whether the label is honest.',
    outcomes: [['Explain why an indicator suits a titration', 'Understand', 'Compare three indicators', 'Indicator chosen'], ['Carry out a titration to within 0.15 mL', 'Apply', 'Control the burette in 0.05 mL drops', 'Recorded titre'], ['Calculate the original concentration', 'Apply', 'Work from titre to strength in the bottle', 'Each calculation step'], ['Judge whether the label is honest', 'Evaluate', 'Weigh the evidence and give a verdict', 'Choice and written verdict']],
    params: [P('strength', 'True strength of the vinegar', 2, 6, 0.1, 4.4, '% w/v'), P('label', 'Strength on the label', 2, 6, 0.1, 5, '% w/v'), P('naoh', 'Sodium hydroxide concentration', 0.08, 0.12, 0.001, 0.1, 'mol/L')],
    controls: [P('V', 'Sodium hydroxide added', 0, 40, 0.05, 0, 'mL'), { id: 'ind', label: 'Indicator', options: ['phenolphthalein', 'methyl orange', 'bromothymol blue'], val: 'phenolphthalein' }],
    outs: [['pH', 'pH', '', 2], ['colour', 'Colour', '']], need: 4,
    model: (c, p) => { const pH = titrationPH(c.V, p); return { pH, colour: indicatorColour(c.ind, pH)[0] }; },
    chart: { xl: 'Sodium hydroxide added (mL)', yl: 'pH', title: 'pH during this titration', pt: r => [r.c.V, r.r.pH], y: [0, 14], x: [0, 40], curve: (c, p) => { const o = []; for (let v = 0; v < c.V; v += 0.1) o.push([v, titrationPH(v, p)]); o.push([c.V, titrationPH(c.V, p)]); return o; } },
    note: 'Sample: 25.00 mL of vinegar diluted tenfold. Molar mass of ethanoic acid: 60.05 g/mol.',
    items: p => { const V = equivalence(p), c = dilutedConc(p.strength), d = p.strength / p.label - 1, a = d < -0.03 ? 0 : d > 0.03 ? 2 : 1; return [
      m('ind', 0, 'Which indicator should you use for this titration?', ['Phenolphthalein, because it changes between pH 8.2 and 10', 'Methyl orange, because it changes between pH 3.1 and 4.4', 'Bromothymol blue, because neutralisation ends at pH 7', 'Any of them, because they all show the same end point'], 'What is the pH at the steepest part of the curve? This is a weak acid with a strong base.', 'At the equivalence point the solution contains ethanoate ions, which are slightly basic. The pH is near 8.7, inside the phenolphthalein range.'),
      n('titre', 1, 'Find the end point. What volume of sodium hydroxide was needed?', V, 'mL', { abs: 0.15 }, 'Use large steps until the pH starts to climb, then add 0.05 mL at a time until a pale pink stays.', `The equivalence volume is ${f(V)} mL.`),
      n('conc', 2, 'What is the concentration of ethanoic acid in the diluted sample?', c, 'mol/L', { rel: 0.02 }, 'Moles of acid equal moles of alkali. Divide by the 25.00 mL sample volume.', `c = ${p.naoh} × ${f(V)} / 25.00 = ${f(c, 4)} mol/L.`, [[p.naoh * 25 / V, 'The volumes are the wrong way round. Divide by the 25.00 mL sample, not the titre.'], [p.naoh * V / 1000, 'That is the number of moles. Divide by 0.02500 L to get a concentration.']]),
      n('strength', 2, 'What is the strength of the vinegar in the bottle, in % w/v?', p.strength, '% w/v', { rel: 0.03 }, 'Undo the tenfold dilution, multiply by the molar mass to get g/L, then divide by 10 for g per 100 mL.', `${f(c, 4)} × 10 × 60.05 = ${f(p.strength * 10, 1)} g/L, which is ${f(p.strength, 1)}% w/v.`, [[p.strength / 10, 'Was this the vinegar from the bottle, or the diluted sample? Undo the tenfold dilution.'], [p.strength * 10, 'That is grams per litre. % w/v means grams per 100 mL.']]),
      m('verdict', 3, `The label says ${p.label}% w/v. Allowing 3% experimental uncertainty, what does the evidence show?`, ['The vinegar is weaker than the label claims', 'The label is honest within the uncertainty', 'The vinegar is stronger than the label claims'], 'Work out the percentage difference between your result and the label.', `The vinegar is ${f(p.strength, 1)}% against a label of ${f(p.label, 1)}%, a difference of ${f(100 * d, 1)}%.`, a, true)]; },
    written: 'Write your verdict for the consumer agency. State your result, the evidence for it and one source of uncertainty.',
    valid: p => Math.abs(Math.abs(p.strength / p.label - 1) - 0.03) < 0.0101 ? ['The label is too close to the 3% limit for a clear verdict. Change the label or the strength.'] : [],
  },
  'industrial-chemistry': {
    title: 'Run the ammonia plant', brief: 'You are the shift engineer at an ammonia plant. Hot reactors work fast but give up yield. Cool reactors promise yield but barely react. Find the operating point that makes the most ammonia in each pass, within the pressure limit of your vessel.',
    outcomes: [['Predict how temperature and pressure shift an equilibrium', 'Understand', 'Change one condition at a time', 'Prediction with readings'], ['Find the operating point with the best output', 'Analyse', 'Trade equilibrium yield against reaction rate', 'Chosen temperature and output'], ['Justify an operating decision under safety limits', 'Evaluate', 'Weigh yield, rate, cost and risk', 'Choice and written recommendation']],
    params: [P('pmax', 'Pressure limit of the vessel', 100, 350, 10, 200, 'atm'), P('cat', 'Catalyst activity', 0.5, 2, 0.1, 1, '× standard')],
    controls: [P('T', 'Temperature', 300, 600, 10, 400, '°C'), P('P', 'Pressure', 50, 400, 10, 100, 'atm')],
    outs: [['eq', 'Ammonia at equilibrium', '%', 1], ['pass', 'Ammonia after one pass', '%', 1]], need: 5,
    model: (c, p) => ({ eq: ammoniaEq(c.T, c.P), pass: ammoniaPass(c.T, c.P, p.cat) }),
    chart: { xl: 'Temperature (°C)', yl: 'Ammonia after one pass (%)', title: 'One-pass output against temperature', pt: r => [r.c.T, r.r.pass], x: [300, 600], from: 0 },
    note: 'N₂ + 3H₂ ⇌ 2NH₃, ΔH = −92 kJ/mol. The equilibrium uses published constants and assumes ideal gases, so real yields at high pressure are somewhat higher. The rate model is simplified for teaching.',
    items: p => { const T = bestTemp(p), y = ammoniaPass(T, p.pmax, p.cat), e = ammoniaEq(450, p.pmax); return [
      m('shift', 0, 'You raise the temperature and keep the pressure fixed. What happens at equilibrium?', ['Less ammonia, because the forward reaction gives out heat', 'More ammonia, because the molecules collide more often', 'No change, because the catalyst fixes the yield', 'More ammonia, because there are fewer gas molecules'], 'Compare two temperatures. Watch the equilibrium reading, not the one-pass reading.', 'The forward reaction is exothermic, so heating shifts the equilibrium back towards nitrogen and hydrogen.'),
      n('eq', 0, `What percentage of ammonia is present at equilibrium at 450 °C and ${p.pmax} atm?`, e, '%', { rel: 0.03 }, 'Set both controls and read the equilibrium value.', `The model gives ${f(e, 1)}%.`, [[ammoniaPass(450, p.pmax, p.cat), 'That is the one-pass value. The question asks about equilibrium.']]),
      n('best', 1, `At the ${p.pmax} atm limit, which temperature gives the most ammonia per pass?`, T, '°C', { abs: 10 }, 'Hold the pressure at the limit, record the one-pass output every 20 °C, then look for the peak on your chart.', `Output peaks at about ${T} °C. Below that the reaction is too slow; above it the equilibrium is unfavourable.`),
      n('output', 1, 'What is the one-pass percentage at that best temperature?', y, '%', { rel: 0.03 }, 'Read the one-pass value at the peak.', `About ${f(y, 1)}%.`, [[ammoniaEq(T, p.pmax), 'That is the equilibrium value. The reactor does not have time to reach it.']]),
      m('limit', 2, 'A manager asks you to run well above the pressure limit because the yield is higher. What is the best answer?', ['Refuse: the yield would rise, but the vessel is not rated for it', 'Agree: Le Chatelier’s principle shows that the yield would rise', 'Refuse: a higher pressure would lower the yield of ammonia', 'Agree: it is safe as long as the temperature is raised too'], 'Separate the chemistry from the engineering.', 'The chemistry is right, but the vessel limit is a safety limit. Recycling unreacted nitrogen and hydrogen raises overall conversion safely.')]; },
    written: 'Recommend a temperature and pressure for the next shift. Explain the trade-off you made.',
  },
  astronomy: {
    title: 'Take a star’s temperature', brief: 'A new star has appeared in your survey. You cannot visit it, but its light carries its temperature. Scan the spectrum, find where it shines brightest and work out what kind of star it is.',
    outcomes: [['Locate the peak of a black-body spectrum', 'Apply', 'Scan wavelengths and record brightness', 'Peak wavelength'], ['Calculate a star’s temperature and luminosity', 'Apply', 'Use Wien’s law and the Stefan–Boltzmann law', 'Both calculated values'], ['Classify a star from evidence', 'Analyse', 'Match temperature to spectral class', 'Class and written justification']],
    params: [P('T', 'Surface temperature', 3000, 12000, 100, 4500, 'K'), P('R', 'Radius', 0.2, 20, 0.1, 0.8, 'solar radii')],
    controls: [P('nm', 'Wavelength', 150, 1500, 5, 400, 'nm')],
    outs: [['I', 'Brightness', '% of peak', 1]], need: 5,
    model: (c, p) => ({ I: 100 * planck(c.nm, p.T) / planck(peakNm(p.T), p.T) }),
    chart: { xl: 'Wavelength (nm)', yl: 'Brightness (% of peak)', title: 'Your spectrum so far', pt: r => [r.c.nm, r.r.I], x: [150, 1500], y: [0, 100] },
    note: 'Wien’s law: peak wavelength × T = 2.898 × 10⁻³ m K. Luminosity scales as R²T⁴. The Sun is 5,772 K.',
    items: p => { const L = p.R ** 2 * (p.T / 5772) ** 4, pk = peakNm(p.T), k = classOf(p.T); return [
      n('peak', 0, 'At which wavelength is the star brightest?', pk, 'nm', { rel: 0.03 }, 'Take readings 100 nm apart first, then narrow in around the highest.', `The spectrum peaks at about ${int(pk)} nm.`),
      n('temp', 1, 'What is the star’s surface temperature?', p.T, 'K', { rel: 0.04 }, 'T = 2.898 × 10⁻³ / peak wavelength, with the wavelength in metres.', `T = 2.898 × 10⁻³ / (${int(pk)} × 10⁻⁹) ≈ ${int(p.T)} K.`, [[p.T * 1e-9, 'Convert nanometres to metres: 1 nm = 10⁻⁹ m.'], [p.T / 1e6, 'Check the unit conversion from nanometres to metres.']]),
      n('lum', 1, `Other observations give a radius of ${p.R} solar radii. How luminous is the star, compared with the Sun?`, L, '× Sun', { rel: 0.17 }, 'L = R² × (T / 5772)⁴, with R in solar radii.', `L = ${p.R}² × (${int(p.T)} / 5772)⁴ ≈ ${f(L, L < 1 ? 3 : 1)} times the Sun.`, [[p.R ** 2 * (p.T / 5772) ** 2, 'The temperature must be raised to the fourth power.'], [p.R * (p.T / 5772) ** 4, 'The radius must be squared.']]),
      m('class', 2, 'Which spectral class fits your temperature?', ['M (below 3,700 K)', 'K (3,700 to 5,200 K)', 'G (5,200 to 6,000 K)', 'F (6,000 to 7,500 K)', 'A (7,500 to 10,000 K)', 'B (above 10,000 K)'], 'Find the range that contains your calculated temperature.', `At ${int(p.T)} K this is a class ${CLASS[k][0]} star.`, k, true),
      m('hot', 2, 'A second star of the same radius peaks at half the wavelength. What follows?', ['It is twice as hot and 16 times as luminous', 'It is twice as hot and twice as luminous', 'It is half as hot and 16 times fainter', 'It is four times as hot and four times as luminous'], 'Use Wien’s law first, then the fourth-power law.', 'Half the peak wavelength means twice the temperature, and 2⁴ = 16.')]; },
    written: 'Write the catalogue entry for this star: its temperature, class and luminosity, and how you know.',
    valid: p => CLASS.some(c => c[1] && Math.abs(p.T / c[1] - 1) < 0.04) ? ['The temperature is within 4% of a class boundary, so a careful student could pick the wrong class. Move it slightly.'] : [],
  },
  'materials-science': {
    title: 'Pull it until it breaks', brief: 'A supplier has sent metal rod for a safety harness. Before anyone trusts their life to it, you must test it. Stretch the specimen, build its stress–strain curve and decide whether it is fit for the job.',
    outcomes: [['Calculate stress, strain and Young’s modulus', 'Apply', 'Take readings in the elastic region', 'Calculated modulus'], ['Interpret a stress–strain curve', 'Analyse', 'Identify yield, maximum stress and fracture', 'Yield and tensile strength'], ['Decide whether a material suits a load', 'Evaluate', 'Apply a safety factor to the yield stress', 'Choice and written recommendation']],
    params: [P('E', 'Young’s modulus', 40, 220, 1, 70, 'GPa'), P('yield', 'Yield stress', 100, 600, 5, 250, 'MPa'), P('uts', 'Tensile strength', 120, 900, 5, 310, 'MPa'), P('ef', 'Strain at fracture', 5, 22, 1, 16, '%'), P('load', 'Working stress in service', 20, 400, 5, 90, 'MPa')],
    controls: [P('x', 'Extension', 0, 12, 0.005, 0, 'mm')],
    outs: [['F', 'Force', 'kN', 3], ['state', 'Specimen', '']], need: 5,
    model: (c, p) => { const e = c.x / GAUGE, s = stress(e, p); return { F: s * AREA / 1000, state: e > p.ef / 100 ? 'Broken' : e > p.yield / (p.E * 1000) + 1e-9 ? 'Permanently stretched' : 'Springs back' }; },
    chart: { xl: 'Strain (%)', yl: 'Stress (MPa)', title: 'Stress–strain curve', pt: r => [100 * r.c.x / GAUGE, r.r.F * 1000 / AREA], from: 0, curve: (c, p) => { const o = [], N = 160; for (let i = 0; i <= N; i++) { const x = c.x * i / N; o.push([100 * x / GAUGE, stress(x / GAUGE, p)]); } return o; } },
    note: 'Specimen: 10.0 mm diameter (area 78.5 mm²), gauge length 50.0 mm. Stress = force / area. 1 MPa = 1 N/mm².',
    items: p => { const ok = p.load <= p.yield / 2; return [
      n('E', 0, 'What is Young’s modulus of this metal?', p.E, 'GPa', { rel: 0.05 }, 'Take a reading at a very small extension, while the specimen still springs back. E = stress / strain.', `Stress divided by strain in the elastic region gives ${int(p.E)} GPa.`, [[p.E * 1000, 'That is in MPa. Divide by 1,000 for GPa.'], [p.E / 100, 'Use strain as a fraction, not a percentage.']]),
      n('yield', 1, 'At what stress does the metal start to stretch permanently?', p.yield, 'MPa', { rel: 0.05 }, 'Step up in 0.005 mm extensions until the specimen stops springing back. Convert that force to stress.', `The yield stress is ${p.yield} MPa.`, [[p.yield * AREA / 1000, 'That is the force in kN. Divide the force in newtons by 78.5 mm².']]),
      n('uts', 1, 'What is the greatest stress the metal carries?', p.uts, 'MPa', { rel: 0.03 }, 'Look for the top of the curve, not the breaking point.', `The tensile strength is ${p.uts} MPa.`, [[p.uts * AREA / 1000, 'That is the force in kN. Convert it to stress.']]),
      m('ductile', 1, 'What does the long curve after yield tell you?', ['It is ductile: it stretches and gives warning before it breaks', 'It is brittle: it breaks suddenly, without giving any clear warning', 'It is elastic: it has gone back to its original length after the test', 'It is faulty: a sound metal would always break at its yield stress'], 'Think about how much the specimen stretches between yield and fracture.', `It reaches ${p.ef}% strain before breaking, far beyond its elastic limit.`),
      m('fit', 2, `In service the rod carries ${p.load} MPa. For this exercise, use a safety factor of 2 on yield. Is it acceptable?`, [`Yes: ${p.load} MPa is within half the yield stress`, `No: ${p.load} MPa is more than half the yield stress`, 'Yes, because it is below the tensile strength', 'It cannot be decided from this test'], 'Allowable stress = yield stress / 2.', `Allowable stress is ${p.yield} / 2 = ${f(p.yield / 2, 1)} MPa, so ${p.load} MPa is ${ok ? 'acceptable' : 'too high'} here. Real safety equipment must meet its own published standard.`, ok ? 0 : 1, true)]; },
    written: 'Write your recommendation to the harness maker: accept or reject the rod, with the numbers that support you.',
    valid: p => [...(p.uts <= p.yield ? ['Tensile strength must be higher than yield stress.'] : []), ...(p.yield / p.E / 1000 * GAUGE < 0.11 ? ['The elastic region is too short to measure. Raise the yield stress or lower the modulus.'] : [])],
  },
  mathematics: {
    title: 'How much leaked?', brief: 'A tank has been leaking. The flow slowed as the pressure fell, and nobody measured the total. The company has published its own figure. Use strips under the curve, then exact integration, to find out how much really escaped.',
    outcomes: [['Estimate an area using numerical strips', 'Apply', 'Change the method and number of strips', 'Recorded estimates'], ['Evaluate a definite integral exactly', 'Apply', 'Integrate the flow rate', 'Exact total'], ['Analyse how error depends on method and strip width', 'Analyse', 'Compare errors as strips double', 'Error ratio and smallest strip count'], ['Judge a published claim against a calculation', 'Evaluate', 'Compare the claim with the evidence', 'Choice and written verdict']],
    params: [P('r0', 'Flow rate at the start', 10, 100, 1, 40, 'L/h'), P('k', 'Decay constant', 0.05, 0.6, 0.01, 0.25, 'per hour'), P('T', 'Duration of the leak', 4, 24, 1, 8, 'h'), P('claim', 'Total claimed by the company', 10, 2000, 5, 100, 'L')],
    controls: [P('N', 'Number of strips', 1, 60, 1, 4, ''), { id: 'method', label: 'Method', options: ['Left', 'Right', 'Midpoint', 'Trapezium'], val: 'Left' }],
    outs: [['est', 'Estimated total', 'L', 5]], need: 4,
    model: (c, p) => ({ est: strips(c.method, c.N, p) }),
    chart: { xl: 'Number of strips', yl: 'Estimated total (L)', title: 'Estimates as strips increase', pt: r => [r.c.N, r.r.est], x: [0, 60] },
    note: p => `Flow rate r(t) = ${p.r0} e^(−${p.k}t) litres per hour, for 0 ≤ t ≤ ${p.T} hours.`,
    items: p => { const A = leakTotal(p), N = minStrips(p), d = p.claim / A - 1, a = d < -0.05 ? 0 : d > 0.05 ? 2 : 1; return [
      m('over', 0, 'Why does the left-hand method give too much?', ['The flow is falling, so each strip uses its highest value', 'The flow is rising, so each strip uses its lowest value', 'The strips overlap, so part of the area is counted twice', 'The left-hand method gives too much for every function'], 'Look at the tops of the strips against the curve.', 'For a decreasing function the left edge of each strip is its highest point.'),
      n('exact', 1, 'Integrate to find the exact volume that leaked.', A, 'L', { rel: 0.01 }, '∫ r₀e^(−kt) dt from 0 to T = (r₀/k)(1 − e^(−kT)).', `(${p.r0}/${p.k})(1 − e^(−${f(p.k * p.T)})) = ${f(A, 1)} L.`, [[p.r0 / p.k, 'You have the total for an endless leak. Subtract the value at the upper limit.'], [p.r0 * (1 - Math.exp(-p.k * p.T)), 'Divide by k when you integrate e^(−kt).'], [p.r0 / p.k * Math.exp(-p.k * p.T), 'That is only the upper limit. Subtract it from the value at t = 0.']]),
      n('ratio', 2, 'With the midpoint method, compare the error at 10 strips with the error at 20. By what factor does it shrink?', 4, 'times', { abs: 0.3 }, 'Error = estimate − exact total. Divide the error at 10 by the error at 20. Keep all the decimals shown.', 'The midpoint error is proportional to the strip width squared, so halving the width cuts the error by about 4.', [[2, 'That would be true if the error were proportional to the width. Check the values again.']]),
      n('least', 2, 'What is the smallest number of trapezium strips that gets within 1% of the exact total?', N, 'strips', { abs: 0.1 }, 'Start small and add one strip at a time. Compare each estimate with the exact value.', `${N} strips are enough. With ${N - 1 || 'fewer'}, the error is above 1%.`),
      m('claim', 3, `The company says ${int(p.claim)} L leaked. What does your calculation show?`, ['The company has understated the leak', 'The claim is right to within 5%', 'The company has overstated the leak'], 'Find the percentage difference between the claim and your exact total.', `The exact total is ${f(A, 1)} L; the claim differs by ${f(100 * d, 1)}%.`, a, true)]; },
    written: 'Write a short statement for the public inquiry. Give the total, explain how you found it and comment on the company’s figure.',
    valid: p => [...(minStrips(p) === null ? ['More than 60 strips would be needed. Reduce the decay constant or the duration.'] : []), ...(minStrips(p) < 2 ? ['One strip is already within 1%, so the question is too easy. Raise the decay constant or the duration.'] : []), ...(Math.abs(Math.abs(p.claim / leakTotal(p) - 1) - 0.05) < 0.012 ? ['The claim sits almost exactly on the 5% limit, so the verdict is unclear. Change it slightly.'] : [])],
  },
  'applied-mathematics': {
    title: 'Hold back the outbreak', brief: 'A new infection has reached your city. Hospitals can cope only if few people are ill at once. You have a vaccine that gives full protection. Use the epidemic model to find how many people must have it before the outbreak begins.',
    outcomes: [['Interpret the basic reproduction number', 'Understand', 'Connect R₀ to growth and thresholds', 'Threshold and effective R'], ['Use a differential-equation model to make predictions', 'Apply', 'Run the model at different vaccination levels', 'Predicted peaks'], ['Recommend a policy that meets a constraint', 'Evaluate', 'Find the lowest coverage that protects hospitals', 'Coverage chosen and written advice']],
    params: [P('R0', 'Basic reproduction number', 1.5, 6, 0.1, 3, ''), P('D', 'Days infectious', 2, 14, 1, 5, 'days'), P('beds', 'Most people ill at once that hospitals can manage', 2, 20, 1, 10, '%')],
    controls: [P('v', 'Vaccinated before the outbreak', 0, 95, 1, 0, '%')],
    outs: [['peak', 'Ill at the peak', '%', 1], ['day', 'Day of the peak', '', 0], ['total', 'Infected in total', '%', 1]], need: 4,
    model: (c, p) => { const { peak, day, total } = sir(p.R0, p.D, c.v); return { peak, day, total }; },
    chart: { xl: 'Day', yl: 'People ill (%)', title: 'Course of the outbreak', y: [0, null], x: [0, 200], curve: (c, p) => sir(p.R0, p.D, c.v).pts, line: p => [p.beds, 'Hospital limit'], pt: null },
    note: p => `SIR model: ds/dt = −βsi, di/dt = βsi − γi. Here R₀ = ${p.R0} and 1/γ = ${p.D} days. The outbreak starts with 0.01% infected.`,
    items: p => { const h = 100 * (1 - 1 / p.R0), v = minVacc(p), pk = sir(p.R0, p.D, 0).peak; return [
      n('herd', 0, 'What percentage must be immune for the infection to die out without growing?', h, '%', { abs: 1.5 }, 'The infection cannot grow once R₀ × (fraction susceptible) falls below 1.', `1 − 1/R₀ = 1 − 1/${p.R0} = ${f(h, 1)}%.`, [[100 / p.R0, 'That is the fraction that may stay susceptible. Subtract it from 100%.']]),
      n('reff', 0, 'If half the population is vaccinated, how many people does each case infect at the start?', p.R0 / 2, 'people', { rel: 0.03 }, 'Multiply R₀ by the fraction still susceptible.', `${p.R0} × 0.5 = ${f(p.R0 / 2)}.`),
      n('peak', 1, 'With no vaccination, what percentage of people are ill at the peak?', pk, '%', { rel: 0.03 }, 'Set vaccination to 0% and read the peak.', `The model gives ${f(pk, 1)}%.`, [[sir(p.R0, p.D, 0).total, 'That is everyone infected over the whole outbreak. The peak is the most at one time.']]),
      n('least', 2, `What is the lowest whole percentage vaccinated that keeps the peak at or below ${p.beds}%?`, v, '%', { abs: 0.1 }, 'Raise vaccination until the peak drops to the hospital limit, then step back by 1% to check.', `${v}% keeps the peak at ${f(sir(p.R0, p.D, v).peak, 1)}%.`, [[Math.round(h), 'That is the level that stops all growth. Hospitals can cope with a small outbreak, so less is enough.']]),
      m('limit', 2, 'Which assumption most weakens this model for a real city?', ['Everyone is equally likely to meet everyone else', 'People who have recovered stop spreading the infection', 'Time is measured in days', 'The population is counted in percentages, not in numbers of people'], 'Which simplification is furthest from how people live?', 'Real contacts cluster in homes, schools and workplaces, so uniform mixing can mislead.')]; },
    written: 'Advise the mayor. What level of vaccination do you recommend, and what are the limits of your model?',
    valid: p => minVacc(p) < 2 ? ['Hospitals can already cope without vaccination. Lower the hospital limit or raise R₀.'] : [],
  },
  statistics: {
    title: 'How big a sample?', brief: 'A factory fills bags that should hold a stated mass. The regulator wants to know whether the machine has drifted, but weighing every bag is impossible. Explore how samples behave, then plan the inspection.',
    outcomes: [['Describe the sampling distribution of the mean', 'Understand', 'Draw 1,000 samples at different sizes', 'Description of the pattern'], ['Calculate standard error and sample size', 'Apply', 'Connect sample size to precision', 'Both calculated values'], ['Draw a justified conclusion from a sample', 'Evaluate', 'Test the sample mean against the target', 'Choice and written report']],
    params: [P('mu', 'Target mean mass', 100, 1000, 1, 500, 'g'), P('sigma', 'Standard deviation of bags', 2, 40, 1, 12, 'g'), P('E', 'Margin of error wanted', 0.5, 10, 0.5, 2, 'g'), P('obs', 'Mean found by the inspector (36 bags)', 80, 1050, 0.1, 495.5, 'g')],
    controls: [P('N', 'Bags in each sample', 1, 200, 1, 4, '')],
    outs: [['mean', 'Mean of the 1,000 sample means', 'g', 2], ['sd', 'Spread of the sample means (SD)', 'g', 3]], need: 4,
    model: (c, p) => { const [mean, sd] = meanSd(sampleMeans(c.N, p)); return { mean, sd }; },
    chart: { xl: 'Bags in each sample', yl: 'Spread of sample means (g)', title: 'Spread against sample size', pt: r => [r.c.N, r.r.sd], from: 0, x: [0, 200] },
    note: p => `Individual bags are skewed, with standard deviation ${p.sigma} g. Each picture shows the means of 1,000 random samples. Use 1.96 for 95% confidence.`,
    items: p => { const N = sampleN(p), se = p.sigma / 6, z = (p.obs - p.mu) / se, sig = Math.abs(z) > 1.96; return [
      m('shape', 0, 'Single bags are strongly skewed. What happens to the distribution of sample means as samples get larger?', ['It becomes narrower and closer to a normal curve', 'It becomes wider and even more strongly skewed', 'It keeps the same shape and spread', 'Its centre moves towards zero'], 'Compare samples of 1 with samples of 50 or more.', 'This is the central limit theorem: means of large samples are close to normal, even from a skewed population.'),
      n('se', 1, 'What is the standard error of the mean for samples of 36 bags?', se, 'g', { rel: 0.07 }, 'Standard error = σ / √n.', `${p.sigma} / √36 = ${f(se)} g.`, [[p.sigma / 36, 'Divide by the square root of the sample size, not the sample size.'], [p.sigma, 'That is the spread of single bags, not of sample means.']]),
      n('half', 1, 'By what factor must you increase the sample size to halve the standard error?', 4, 'times', { abs: 0.01 }, 'The standard error depends on 1/√n.', '√4 = 2, so four times as many bags halves the standard error.', [[2, 'Doubling the sample divides the error by √2, not 2.']]),
      n('size', 1, `How many bags are needed for a 95% margin of error of ${p.E} g?`, N, 'bags', { abs: 0.01 }, 'n = (1.96 σ / E)², rounded up.', `(1.96 × ${p.sigma} / ${p.E})² = ${f((1.96 * p.sigma / p.E) ** 2, 1)}, so ${N} bags.`, [[(1.96 * p.sigma / p.E) ** 2, 'Very close. Check the arithmetic, then round up to a whole number of bags.'], [(p.sigma / p.E) ** 2, 'Include 1.96 for 95% confidence.'], [1.96 * p.sigma / p.E, 'Square the result.']]),
      m('test', 2, `The inspector weighs 36 bags and finds a mean of ${f(p.obs, 1)} g against a target of ${p.mu} g. At the 5% level, what follows?`, ['There is evidence that the machine has drifted', 'There is not enough evidence that the machine has drifted', 'It is proved that the machine is still set correctly', 'Nothing can be said without weighing every single bag'], 'z = (sample mean − target) / standard error. Compare its size with 1.96.', `z = ${f(z)}. Its size is ${sig ? 'above' : 'below'} 1.96, so there is ${sig ? '' : 'not enough '}evidence of drift.`, sig ? 0 : 1, true)]; },
    written: 'Report to the regulator: what did the sample show, how certain are you, and what sample size do you recommend next time?',
    valid: p => { const z = Math.abs((p.obs - p.mu) / (p.sigma / 6)); return [...(Math.abs(z - 1.96) < 0.08 ? ['The inspector’s mean is almost exactly on the 5% limit. Move it slightly so the conclusion is clear.'] : []), ...(z > 12 ? ['The inspector’s mean is implausibly far from the target.'] : [])]; },
  },
  'actuarial-science': {
    title: 'Price a life', brief: 'An insurer wants to launch term life cover. Charge too little and it cannot pay families. Charge too much and nobody buys. Explore the mortality model, calculate a fair premium and judge a rival’s offer.',
    outcomes: [['Use a survival model to find probabilities', 'Apply', 'Change age and term', 'Survival probability'], ['Calculate net and gross premiums', 'Apply', 'Price a stated policy', 'Both premiums'], ['Explain what moves a premium', 'Analyse', 'Vary interest and age', 'Explanation of the effect'], ['Assess whether a price is sustainable', 'Evaluate', 'Compare a rival price with the break-even premium', 'Choice and written advice']],
    params: [P('x', 'Age of the customer', 25, 65, 1, 40, 'years'), P('t', 'Length of cover', 5, 25, 1, 10, 'years'), P('i', 'Interest rate', 1, 12, 0.25, 5, '%'), P('S', 'Sum assured', 100000, 50000000, 100000, 5000000, 'units'), P('load', 'Loading for expenses and profit', 5, 60, 5, 20, '%'), P('rival', 'Rival’s annual premium', 100, 5000000, 100, 14000, 'units')],
    controls: [P('x', 'Age', 20, 70, 1, 30, 'years'), P('t', 'Length of cover', 1, 30, 1, 10, 'years'), P('i', 'Interest rate', 0, 12, 0.25, 5, '%')],
    outs: [['p', 'Chance of surviving the term', '%', 2], ['A', 'Single premium per 1,000 of cover', '', 3], ['P', 'Level annual premium per 1,000 of cover', '', 3]], need: 4,
    model: c => { const r = term(c.x, c.t, c.i); return { p: 100 * surv(c.x, c.t), A: 1000 * r.A, P: 1000 * r.P }; },
    chart: { xl: 'Age', yl: 'Annual premium per 1,000', title: 'Premium against age', pt: r => [r.c.x, r.r.P], x: [20, 70], from: 0 },
    note: p => `Policy to price: age ${p.x}, ${p.t} years, ${p.i}% interest, sum assured ${int(p.S)}. Deaths are paid at the end of the year. Mortality follows Makeham’s law with illustrative values, not a published table.`,
    items: p => { const r = term(p.x, p.t, p.i), sp = 100 * surv(p.x, p.t), net = p.S * r.P, gross = net * (1 + p.load / 100), d = p.rival / net - 1; return [
      n('surv', 0, `What is the probability that a customer aged ${p.x} survives ${p.t} years?`, sp, '%', { abs: 0.3 }, 'Set the age and term, then read the survival chance.', `The model gives ${f(sp)}%.`, [[100 - sp, 'That is the probability of dying within the term.']]),
      n('net', 1, `What level annual premium covers the expected claims for this policy?`, net, 'units', { rel: 0.01 }, 'Read the annual premium per 1,000 of cover, then scale it to the sum assured.', `${f(1000 * r.P, 3)} × ${int(p.S / 1000)} = ${int(net)} a year.`, [[p.S * r.A, 'That is the single premium, paid once. Use the level annual premium.'], [p.S * r.A / p.t, 'Dividing by the years ignores interest and deaths. Use the level annual premium.'], [1000 * r.P, 'That is the premium per 1,000 of cover. Scale it to the sum assured.']]),
      n('gross', 1, `Add ${p.load}% for expenses and profit. What does the customer pay each year?`, gross, 'units', { rel: 0.012 }, `Multiply the net premium by ${1 + p.load / 100}.`, `${int(net)} × ${1 + p.load / 100} = ${int(gross)}.`, [[net, 'That is the net premium. Add the loading.'], [net * p.load / 100, 'That is only the loading. Add it to the net premium.']]),
      m('interest', 2, 'Interest rates rise. What happens to the premium, and why?', ['It falls slightly, because money held earns more before claims', 'It rises, because the claims paid to families become larger too', 'It falls sharply, because far fewer customers die in each year of cover', 'It does not change, because mortality is the same'], 'Change only the interest rate. Which reading moves, and which stays fixed?', 'Interest does not affect deaths. It lowers the present value of future claims.'),
      m('rival', 3, `A rival charges ${int(p.rival)} a year for the same policy. How does that compare with the premium that just covers claims?`, ['It is below the net premium, so it loses money on average', 'It is close to the net premium, leaving nothing for expenses', 'It is above the net premium, so it can cover claims'], 'Compare it with your net premium, not your gross premium.', `The net premium is ${int(net)}. The rival’s price differs by ${f(100 * d, 1)}%.`, d < -0.03 ? 0 : d > 0.03 ? 2 : 1, true)]; },
    written: 'Advise the board: what should the premium be, and should you match the rival’s price?',
    valid: p => { const net = p.S * term(p.x, p.t, p.i).P; return Math.abs(Math.abs(p.rival / net - 1) - 0.03) < 0.012 ? ['The rival’s price sits on the boundary between two answers. Change it slightly.'] : []; },
  },
  'operations-research': {
    title: 'The clinic queue', brief: 'Patients are complaining about long waits at a busy clinic. Extra staff cost money, but so does waiting. Experiment with staffing, then recommend the number that costs least overall.',
    outcomes: [['Explain when a queue is stable', 'Understand', 'Compare arrivals with service capacity', 'Minimum staffing'], ['Calculate queue performance', 'Apply', 'Run the queue model', 'Wait and use of staff'], ['Choose staffing that minimises total cost', 'Evaluate', 'Trade staff cost against waiting cost', 'Best staffing and written case']],
    params: [P('lam', 'Patients arriving', 10, 90, 1, 40, 'per hour'), P('mu', 'Patients one nurse can see', 6, 30, 1, 12, 'per hour'), P('cs', 'Cost of one nurse', 5, 100, 1, 15, 'per hour'), P('cw', 'Cost of one patient waiting', 5, 200, 1, 30, 'per hour'), P('target', 'Longest acceptable average wait', 1, 20, 0.5, 5, 'minutes')],
    controls: [P('c', 'Nurses on duty', 1, 24, 1, 3, ''), P('lam', 'Patients arriving', 10, 90, 1, 40, 'per hour')],
    outs: [['rho', 'Nurses busy', '%', 1], ['Lq', 'Patients waiting', '', 2], ['Wq', 'Average wait', 'min', 2], ['cost', 'Total cost per hour', '', 2]], need: 4,
    model: (c, p) => { const q = mmc(c.lam, p.mu, c.c); return { rho: 100 * Math.min(q.rho, 1), Lq: q.Lq, Wq: q.Wq, cost: c.c * p.cs + p.cw * q.Lq }; },
    chart: { xl: 'Nurses on duty', yl: 'Total cost per hour', title: 'Cost against staffing', pt: r => [r.c.c, r.r.cost], x: [0, 24], from: 0 },
    note: p => `Expected demand: ${p.lam} patients an hour. Each nurse sees ${p.mu} an hour. Random arrivals and service times (M/M/c queue). The model assumes that nobody gives up and leaves.`,
    items: p => { const s = minServers(p), q = mmc(p.lam, p.mu, s), b = bestServers(p), w = mmc(p.lam, p.mu, b).Wq, ok = w <= p.target; return [
      n('min', 0, `What is the smallest number of nurses that stops the queue growing for ever at ${p.lam} patients an hour?`, s, 'nurses', { abs: 0.1 }, 'Total service capacity must be greater than arrivals.', `${s} × ${p.mu} = ${s * p.mu} an hour, which is more than ${p.lam}.`),
      n('wait', 1, 'What is the average wait with that number of nurses?', q.Wq, 'min', { rel: 0.03 }, 'Set the nurses and arrivals, then read the average wait.', `The model gives ${f(q.Wq)} minutes.`, [[q.Lq, 'That is the number of patients waiting, not the time.']]),
      m('busy', 1, 'Why is it a problem to keep nurses busy almost 100% of the time?', ['Arrivals are random, so without spare capacity the queue grows long', 'In this model nurses work more slowly when busy, so each visit is longer', 'It means that there are too many nurses for the patients who arrive each day', 'It lowers the number of patients arriving'], 'Watch the wait as “nurses busy” approaches 100%.', 'Waiting time grows without limit as utilisation approaches 100%, because random surges can never be absorbed.'),
      n('best', 2, 'Which number of nurses gives the lowest total cost per hour?', b, 'nurses', { abs: 0.1 }, 'Record the cost for each staffing level and look for the lowest point.', `${b} nurses cost ${f(queueCost(p.lam, b, p))} an hour, the lowest of all.`),
      m('target', 2, `The clinic promises an average wait of ${p.target} minutes or less. Does the cheapest staffing keep that promise?`, ['Yes', 'No, at least one more nurse is needed'], 'Read the average wait at the lowest-cost staffing.', `With ${b} nurses the average wait is ${f(w)} minutes, which ${ok ? 'meets' : 'misses'} the target.`, ok ? 0 : 1, true)]; },
    written: 'Make your case to the clinic manager: how many nurses, at what cost, and what will patients notice?',
  },
};
