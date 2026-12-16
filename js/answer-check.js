// Symbolic answer checking for free-response math questions, with the Cortex Compute Engine.
//
//   checkAnswer(studentLatex, key) -> { correct: boolean, reason: string }
//   key = { latex, check?: "equivalent" | "exact" | "numeric" | "set", tol?, vars? }
//
// The engine loads lazily (call loadEngine() when a page shows a math question). checkAnswer is
// synchronous and never throws. Until the engine has loaded, or if it fails to load, it falls back
// to a plain string compare (reason "string-compare" / "string-mismatch").
//
// Reasons when correct:   same-form, simplifies-to-zero, numeric-sampling, equation-multiple,
//                         within-tolerance, set-match, string-compare
// Reasons when not:       not-equivalent, not-exact, outside-tolerance, set-mismatch,
//                         undecided (the engine could not tell; treated as wrong),
//                         could-not-read (the student's input does not parse: ask them to fix it),
//                         bad-key (the answer key itself does not parse), string-mismatch

export const CE_VERSION = "0.224.0";   // pinned; the API changes between versions
export const CE_URL = `https://esm.run/@cortex-js/compute-engine@${CE_VERSION}`;

let ce = null;
let loading = null;

// Loads the engine once. Resolves true when ready, false if it failed (the fallback is then used).
export function loadEngine(url = CE_URL, timeoutMs = 15000) {
  if (ce) return Promise.resolve(true);
  if (!loading) {
    loading = Promise.race([
      import(/* @vite-ignore */ url).then((mod) => { ce = new mod.ComputeEngine(); return true; }),
      new Promise((res) => setTimeout(() => res(false), timeoutMs)),
    ]).catch(() => false).then((ok) => { if (!ok) loading = null; return ok; });
  }
  return loading;
}
export const engineReady = () => !!ce;
// For tests: use a given ComputeEngine instance (or null to force the string fallback).
export function setEngine(instance) { ce = instance; loading = null; }

const REL_TOL = 1e-6;
const MIN_POINTS = 5;            // valid sample points needed per variable
const COLLECTIONS = new Set(["Set", "List", "Tuple", "Sequence", "Delimiter", "Pair", "Triple"]);

export function checkAnswer(studentLatex, key) {
  try {
    if (!key || typeof key.latex !== "string" || !key.latex.trim()) return { correct: false, reason: "bad-key" };
    const s = String(studentLatex == null ? "" : studentLatex);
    if (!s.trim()) return { correct: false, reason: "could-not-read" };
    if (!ce) return stringCompare(s, key.latex);
    const mode = key.check || "equivalent";

    const a = read(s), b = read(key.latex);
    if (!b) return { correct: false, reason: "bad-key" };
    if (!a) return { correct: false, reason: "could-not-read" };

    if (mode === "set") return checkSet(a, b, key);
    const x = unwrapForKey(a, b);
    if (mode === "exact") {
      if (x.isSame(b)) return { correct: true, reason: "same-form" };
      return { correct: false, reason: "not-exact" };
    }
    if (mode === "numeric") return checkNumeric(x, b, key.tol);
    return checkEquivalent(x, b, key.vars);
  } catch (e) {
    return { correct: false, reason: "undecided" };
  }
}

// ---------- parsing ----------
function read(latex) {
  const tex = String(latex)
    .replace(/\\(?:left|right)(?=[(\[|.]|\\[{}])/g, "")
    .replace(/\\[,;:! ]|~/g, " ")
    .replace(/\\(?:dfrac|tfrac)/g, "\\frac")
    .replace(/\\operatorname\{(sin|cos|tan|ln|log|exp)\}/g, "\\$1")
    .trim();
  if (!tex) return null;
  const e = ce.parse(tex);
  if (!e || !e.isValid) return null;
  return e;
}
const ARITH = new Set(["Add", "Subtract", "Negate", "Multiply", "Divide", "Power", "Sqrt", "Root", "Rational", "Abs"]);
const op = (e) => (e && e.operator) || null;
const isEq = (e) => op(e) === "Equal";
// "y = -3x + 4" or "x = 7" when the key is just the right-hand side: compare the right-hand side.
function unwrapForKey(a, b) {
  if (!isEq(a) || isEq(b) || a.ops.length !== 2) return a;
  const lhs = a.ops[0];
  // y, f(x), f'(x): a name, a call of a name, or a derivative applied to a variable
  if (lhs.symbol || op(lhs) === "Apply" || (!ARITH.has(op(lhs)) && lhs.ops && lhs.ops.every((o) => o.symbol))) return a.ops[1];
  return a;
}

// ---------- numbers ----------
// Returns [re, im] of the numeric value, or null when it is not a finite number.
function numValue(e) {
  const v = e.N();
  const re = v.re, im = v.im;
  if (typeof re !== "number" || !Number.isFinite(re)) return null;
  const i = typeof im === "number" && Number.isFinite(im) ? im : 0;
  return [re, i];
}
const realValue = (e) => { const v = numValue(e); return v && Math.abs(v[1]) <= 1e-12 * Math.max(1, Math.abs(v[0])) ? v[0] : null; };
const closeRel = (u, w) => Math.abs(u - w) <= REL_TOL * Math.max(1, Math.abs(u), Math.abs(w));

function checkNumeric(a, b, tol) {
  const u = realValue(a), w = realValue(b);
  if (w == null) return { correct: false, reason: "bad-key" };
  if (u == null) return { correct: false, reason: "not-equivalent" };
  const t = tol != null ? Number(tol) : 0.01 * Math.abs(w);
  const ok = Math.abs(u - w) <= t + 1e-12 * Math.max(1, Math.abs(w));   // float slack: 9.81 - 9.8 > 0.01
  return { correct: ok, reason: ok ? "within-tolerance" : "outside-tolerance" };
}

// ---------- equivalence ----------
function isZero(e) { return e.isSame(ce.Zero) || e.json === 0; }
function variables(a, b, vars) {
  const set = new Set([...(a.unknowns || []), ...(b.unknowns || [])]);
  (vars || []).forEach((v) => set.add(v));
  return [...set];
}
// Random points in 0.2..3.2 in size. Every 4th point is all positive (where ln and sqrt are real),
// the next all negative (so |x| and x differ), and the rest have random signs.
function samplePoint(names, k) {
  const p = {};
  for (const n of names) {
    const mag = 0.2 + Math.random() * 3;
    const neg = k % 4 === 0 ? false : k % 4 === 1 ? true : Math.random() < 0.5;
    p[n] = neg ? -mag : mag;
  }
  return p;
}
function valueAt(e, point) {
  try { return realValue(e.subs(point)); } catch { return null; }
}
// Calls test(point) until there are enough valid points; test returns true, false or null (skip).
function sample(names, test) {
  const need = MIN_POINTS * Math.max(1, names.length);
  let good = 0;
  for (let k = 0; k < need * 12 && good < need; k++) {
    const r = test(samplePoint(names, k));
    if (r === false) return false;
    if (r === true) good++;
  }
  return good >= need ? true : null;
}

function checkEquivalent(a, b, vars) {
  if (isEq(a) || isEq(b)) return checkEquation(a, b, vars);
  if (COLLECTIONS.has(op(a)) || COLLECTIONS.has(op(b))) return checkTuple(a, b, vars);
  if (a.isSame(b)) return { correct: true, reason: "same-form" };
  try {
    const d = ce.box(["Subtract", a, b]).simplify();
    if (isZero(d)) return { correct: true, reason: "simplifies-to-zero" };
  } catch { /* go on to sampling */ }
  const names = variables(a, b, vars);
  if (!names.length) {
    const u = numValue(a), w = numValue(b);
    if (!u || !w) return { correct: false, reason: "undecided" };
    const ok = closeRel(u[0], w[0]) && closeRel(u[1], w[1]);
    return { correct: ok, reason: ok ? "numeric-sampling" : "not-equivalent" };
  }
  const r = sample(names, (p) => {
    const u = valueAt(a, p), w = valueAt(b, p);
    if (u == null || w == null) return null;   // undefined there: skip the point
    return closeRel(u, w);
  });
  if (r === null) return { correct: false, reason: "undecided" };
  return { correct: r, reason: r ? "numeric-sampling" : "not-equivalent" };
}

// a = b and c = d are the same equation when (a - b) = k (c - d) for a nonzero constant k.
function checkEquation(a, b, vars) {
  if (!isEq(a) || !isEq(b)) return { correct: false, reason: "not-equivalent" };
  const da = ce.box(["Subtract", a.ops[0], a.ops[1]]), db = ce.box(["Subtract", b.ops[0], b.ops[1]]);
  if (a.isSame(b)) return { correct: true, reason: "same-form" };
  try { if (isZero(ce.box(["Subtract", da, db]).simplify())) return { correct: true, reason: "simplifies-to-zero" }; } catch { /* sample */ }
  const names = variables(da, db, vars);
  if (!names.length) {   // e.g. 2 = 2: both true or both false
    const u = realValue(da), w = realValue(db);
    if (u == null || w == null) return { correct: false, reason: "undecided" };
    const ok = (Math.abs(u) < 1e-12) === (Math.abs(w) < 1e-12);
    return { correct: ok, reason: ok ? "equation-multiple" : "not-equivalent" };
  }
  let ratio = null;
  const r = sample(names, (p) => {
    const u = valueAt(da, p), w = valueAt(db, p);
    if (u == null || w == null) return null;
    if (Math.abs(w) < 1e-9) return Math.abs(u) < 1e-9 ? null : false;
    const q = u / w;
    if (Math.abs(q) < 1e-12) return false;
    if (ratio == null) { ratio = q; return true; }
    return closeRel(q, ratio);
  });
  if (r === null) return { correct: false, reason: "undecided" };
  return { correct: r, reason: r ? "equation-multiple" : "not-equivalent" };
}

// Ordered collections, e.g. a point (1, 4): same length, each entry equivalent in order.
function checkTuple(a, b, vars) {
  const xs = COLLECTIONS.has(op(a)) ? a.ops : [a], ys = COLLECTIONS.has(op(b)) ? b.ops : [b];
  if (xs.length !== ys.length) return { correct: false, reason: "not-equivalent" };
  const ok = xs.every((x, i) => checkEquivalent(x, ys[i], vars).correct);
  return { correct: ok, reason: ok ? "same-form" : "not-equivalent" };
}

// ---------- sets: "x=2, x=-3", "{2,-3}", "2, -3" ----------
function elements(e) {
  const out = [];
  const walk = (x) => {
    if (COLLECTIONS.has(op(x))) x.ops.forEach(walk);
    else if (op(x) === "Or" || op(x) === "And") x.ops.forEach(walk);
    else if (isEq(x) && x.ops.length === 2 && x.ops[0].symbol) out.push(x.ops[1]);   // x = 2 -> 2
    else out.push(x);
  };
  walk(e);
  return out;
}
function checkSet(a, b, key) {
  const xs = dedupe(elements(a)), ys = dedupe(elements(b));
  if (xs.length !== ys.length) return { correct: false, reason: "set-mismatch" };
  const left = ys.slice();
  let unsure = false;
  for (const x of xs) {
    const i = left.findIndex((y) => {
      const r = key.tol != null ? checkNumeric(x, y, key.tol) : checkEquivalent(x, y, key.vars);
      if (r.reason === "undecided") unsure = true;
      return r.correct;
    });
    if (i < 0) return { correct: false, reason: unsure ? "undecided" : "set-mismatch" };
    left.splice(i, 1);
  }
  return { correct: true, reason: "set-match" };
}
function dedupe(list) {
  const out = [];
  for (const e of list) if (!out.some((o) => o.isSame(e))) out.push(e);
  return out;
}

// ---------- fallback when the engine is not available ----------
const normTex = (s) => String(s).replace(/\\left|\\right|\\[,;:! ]|\s+/g, "").replace(/\\dfrac|\\tfrac/g, "\\frac")
  .replace(/^[a-z]\w*=/i, "").toLowerCase();
function stringCompare(s, k) {
  const ok = normTex(s) === normTex(k);
  return { correct: ok, reason: ok ? "string-compare" : "string-mismatch" };
}
