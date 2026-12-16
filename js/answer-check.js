// Symbolic answer checking for free-response math questions, with the Cortex Compute Engine.
//
//   checkAnswer(studentLatex, key) -> { correct: boolean, reason: string }
//   messageFor(reason) -> a short line for the student, or null
//
// The key:
//   latex       the answer key in LaTeX (required)
//   check       how to compare (default "equivalent"):
//     "equivalent"     any equivalent form counts.            x^2+2x+1  accepts (x+1)^2
//                      A lone capital letter in the key (+C) is an arbitrary constant: any other
//                      capital letter works too (+K), and the student must include one.
//                      A short decimal for an exact non-terminating key fails as "rounded-decimal":
//                      \frac{1}{3} rejects 0.333.
//     "exact"          only the same canonical form.        x^2+2x+1  rejects (x+1)^2
//     "numeric"        |student - key| <= tol (default 1% of the key).   9.8, tol 0.01  accepts 9.81
//     "set"            unordered list, the same rules for each element.
//                      \{-3, 2\}  accepts  x=2, x=-3  and  2, -3;  \{-3, 3\}  accepts  \pm 3
//     "antiderivative" the same function up to a constant, and the student must add one (any single
//                      letter that is not a variable of the key). The key may leave it out.
//                      \frac{x^3}{3}+C  accepts  \frac{x^3}{3}+K;  rejects \frac{x^3}{3} and
//                      \frac{x^3}{3}+5 as "missing-constant"
//     "interval"       a set of real numbers, written as inequalities (x\ge 2, -1<x\le 3,
//                      x<1 \text{ or } x>3, x\ne 0) or intervals ([2,\infty), (-\infty,1)\cup(3,\infty),
//                      \mathbb{R}, \emptyset). Endpoints and open/closed ends must match.
//                      Parsed in this file; it does not need the engine.
//   tol         tolerance for "numeric" (and for the elements of a "set")
//   vars        extra variable names to sample, e.g. ["t"] (found automatically otherwise)
//   angleUnits  "either": 90^\circ means \frac{\pi}{2}. By default the degree sign is ignored, so
//               90^\circ reads as 90.
//
// The engine loads lazily (call loadEngine() when a page shows a math question). checkAnswer is
// synchronous and never throws. Until the engine has loaded, or if it fails to load, it falls back
// to a plain string compare (reason "string-compare" / "string-mismatch"); "interval" still works.
//
// Reasons when correct:   same-form, simplifies-to-zero, numeric-sampling, equation-multiple,
//                         within-tolerance, set-match, up-to-constant, interval-match, string-compare
// Reasons when not:       not-equivalent, not-exact, outside-tolerance, set-mismatch,
//                         missing-constant, rounded-decimal, interval-mismatch,
//                         undecided (the engine could not tell; treated as wrong),
//                         could-not-read (the student's input does not parse: ask them to fix it),
//                         bad-key (the answer key itself does not parse), string-mismatch

// What the student sees for a reason. The one place these lines live.
export const REASON_MESSAGES = {
  "could-not-read": "We couldn't read that. Check your input.",
  "missing-constant": "Don't forget + C.",
  "rounded-decimal": "Give the exact value.",
};
export const messageFor = (reason) => REASON_MESSAGES[reason] || null;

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
    const mode = key.check || "equivalent";
    if (mode === "interval") return checkInterval(s, key.latex);
    if (!ce) return stringCompare(s, key.latex);

    const a = read(s, key), b = read(key.latex, key);
    if (!b) return { correct: false, reason: "bad-key" };
    if (!a) return { correct: false, reason: "could-not-read" };

    if (mode === "set") return checkSet(a, b, key);
    const x = unwrapForKey(a, b);
    if (mode === "exact") {
      if (x.isSame(b)) return { correct: true, reason: "same-form" };
      return { correct: false, reason: "not-exact" };
    }
    if (mode === "numeric") return checkNumeric(x, b, key.tol);
    if (mode === "antiderivative") return checkAntiderivative(x, b, key);
    const rounded = roundedDecimal(s, b);
    if (rounded) return rounded;
    const kc = constantTerm(b, new Set(key.vars || []), true);
    if (kc) return checkWithConstant(x, kc.rest, key, true);
    return checkEquivalent(x, b, key.vars);
  } catch (e) {
    return { correct: false, reason: "could-not-read" };   // unknown input
  }
}

// ---------- parsing ----------
// The degree sign: kept (the engine turns 90^\circ into \frac{\pi}{2}) only with angleUnits "either".
const DEGREES = /\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|\\degree|°/g;
function read(latex, key) {
  let tex = String(latex);
  if (!key || key.angleUnits !== "either") tex = tex.replace(DEGREES, "");
  tex = tex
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
    else if (isEq(x) && x.ops.length === 2 && x.ops[0].symbol) walk(x.ops[1]);   // x = 2 -> 2
    else if (op(x) === "Measurement" && x.ops.length === 2) {   // a \pm b -> a + b, a - b
      out.push(ce.box(["Add", x.ops[0], x.ops[1]]), ce.box(["Subtract", x.ops[0], x.ops[1]]));
    } else out.push(x);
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

// ---------- arbitrary constants: +C ----------
// The constant term of a sum: a lone single letter that appears nowhere else and is not one of
// `exclude`. With `capitalOnly`, only A-Z count (for "equivalent", so x + y keeps y a variable).
function constantTerm(e, exclude, capitalOnly) {
  if (op(e) !== "Add") return null;
  const re = capitalOnly ? /^[A-Z]$/ : /^[A-Za-z]$/;
  for (let i = 0; i < e.ops.length; i++) {
    const t = e.ops[i], name = t.symbol;
    if (!name || !re.test(name) || exclude.has(name)) continue;
    const others = e.ops.filter((_, j) => j !== i);
    if (others.some((o) => (o.unknowns || []).includes(name))) continue;
    return { name, rest: others.length === 1 ? others[0] : ce.box(["Add", ...others]) };
  }
  return null;
}
// true when a - b is the same number everywhere, false when not, null when it can't tell.
function differsByConstant(a, b, vars) {
  const d = ce.box(["Subtract", a, b]);
  try {
    const sd = d.simplify();
    if (!(sd.unknowns || []).length) return realValue(sd) != null ? true : null;
  } catch { /* sample */ }
  const names = variables(a, b, vars);
  if (!names.length) return realValue(d) != null ? true : null;
  let first = null;
  return sample(names, (p) => {
    const v = valueAt(d, p);
    if (v == null) return null;
    if (first == null) { first = v; return true; }
    return closeRel(v, first);
  });
}
// Student answer `a` against the key without its constant (`rest`). The student needs a constant too.
function checkWithConstant(a, rest, key, capitalOnly) {
  const keyVars = new Set([...(rest.unknowns || []), ...(key.vars || [])]);
  const sc = constantTerm(a, keyVars, capitalOnly);
  const body = sc ? sc.rest : a;
  const same = differsByConstant(body, rest, key.vars);
  if (same === null) return { correct: false, reason: "undecided" };
  if (!same) return { correct: false, reason: "not-equivalent" };
  if (!sc) return { correct: false, reason: "missing-constant" };   // missing, or a fixed number
  return { correct: true, reason: "up-to-constant" };
}
function checkAntiderivative(a, b, key) {
  const kc = constantTerm(b, new Set(key.vars || []), false);
  return checkWithConstant(a, kc ? kc.rest : b, key, false);
}

// ---------- rounded decimals: 0.333 for \frac{1}{3} ----------
function roundedDecimal(studentLatex, b) {
  const m = String(studentLatex).trim().match(/^-?(\d*)\.(\d+)$/);
  if (!m || (b.unknowns || []).length) return null;
  const sig = (m[1] + m[2]).replace(/^0+/, "").length;
  if (sig > 6) return null;
  const w = realValue(b);
  if (w == null || terminates(w)) return null;
  const u = Number(studentLatex);
  // within one unit in the last digit typed: a rounded (or cut off) value of the key
  if (Math.abs(u - w) <= Math.pow(10, -m[2].length) * 1.000001) return { correct: false, reason: "rounded-decimal" };
  return null;
}
function terminates(w) {
  const digits = (Math.abs(w).toPrecision(15).split(".")[1] || "").replace(/0+$/, "");
  return digits.length < 12;
}

// ---------- intervals: x \ge 2, [2, \infty), (-\infty, 1) \cup (3, \infty) ----------
// A set of reals is a sorted list of disjoint { lo, hi, loC, hiC } (C = closed end).
function checkInterval(studentLatex, keyLatex) {
  const k = parseIntervals(keyLatex);
  if (!k) return { correct: false, reason: "bad-key" };
  const st = parseIntervals(studentLatex);
  if (!st) return { correct: false, reason: "could-not-read" };
  const same = st.length === k.length && st.every((x, i) => {
    const y = k[i];
    return sameEnd(x.lo, y.lo) && sameEnd(x.hi, y.hi) && x.loC === y.loC && x.hiC === y.hiC;
  });
  return { correct: same, reason: same ? "interval-match" : "interval-mismatch" };
}
const sameEnd = (a, b) => (a === b) || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));

function parseIntervals(latex) {
  const t = String(latex)
    .replace(/\\(?:left|right)\b/g, "")
    .replace(/\\(?:text|mathrm|textrm|operatorname)\{\s*([^{}]*?)\s*\}/g, " $1 ")
    .replace(/\\[,;:! ]|~/g, " ")
    .replace(/\\lbrack/g, "[").replace(/\\rbrack/g, "]").replace(/\\lparen/g, "(").replace(/\\rparen/g, ")")
    .replace(/\\(?:dfrac|tfrac)/g, "\\frac")
    .replace(/\\le(?:q(?:slant)?)?(?![a-z])|≤/g, "<=").replace(/\\ge(?:q(?:slant)?)?(?![a-z])|≥/g, ">=")
    .replace(/\\lt(?![a-z])/g, "<").replace(/\\gt(?![a-z])/g, ">").replace(/\\neq?(?![a-z])|≠/g, "!=")
    .replace(/\\infty|∞/g, "inf")
    .replace(/\\mathbb\{R\}|ℝ/g, "(-inf,inf)")
    .replace(/\\emptyset|\\varnothing|∅|\\\{\s*\\\}/g, " EMPTY ")
    .replace(/\\cup|∪|\\lor|\\vee|\bor\b/g, " | ")
    .replace(/\\cap|∩|\\land|\\wedge|\band\b/g, " & ")
    .replace(/\s+/g, " ").trim();
  if (!t) return null;
  return /[<>]|!=|(^|[^,])=/.test(t) ? parseInequalities(t) : parseNotation(t);
}
// (a, b] | [c, inf) | EMPTY
function parseNotation(t) {
  let out = [];
  for (const piece of t.split("|").map((x) => x.trim())) {
    if (piece === "EMPTY") continue;
    const m = piece.match(/^([[(])(.+),(.+)([\])])$/);
    if (!m) return null;
    const lo = endpoint(m[2]), hi = endpoint(m[3]);
    if (lo == null || hi == null) return null;
    out.push({ lo, hi, loC: m[1] === "[", hiC: m[4] === "]" });
  }
  return normalize(out);
}
// x < 1 | x > 3;  -1 < x <= 3;  x >= 0 & x != 2
function parseInequalities(t) {
  let all = [];
  for (const clause of t.split("|")) {
    let set = [{ lo: -Infinity, hi: Infinity, loC: false, hiC: false }];
    for (const cond of clause.split(/&|,/)) {
      if (!cond.trim()) return null;
      const parts = cond.split(/(<=|>=|!=|<|>|=)/).map((x) => x.trim());
      if (parts.length < 3 || parts.length % 2 === 0) return null;
      const isVar = (x) => /^[a-zA-Z]$/.test(x);
      for (let i = 0; i + 2 < parts.length; i += 2) {
        let a = parts[i], o = parts[i + 1], b = parts[i + 2];
        if (isVar(a) === isVar(b)) return null;               // exactly one side is the variable
        if (isVar(b)) { [a, b] = [b, a]; o = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" }[o] || o; }
        const v = endpoint(b);
        if (v == null || !Number.isFinite(v)) return null;
        set = intersect(set, constraint(o, v));
      }
    }
    all = all.concat(set);
  }
  return normalize(all);
}
function constraint(o, v) {
  const R = (lo, hi, loC, hiC) => ({ lo, hi, loC, hiC });
  switch (o) {
    case "<": return [R(-Infinity, v, false, false)];
    case "<=": return [R(-Infinity, v, false, true)];
    case ">": return [R(v, Infinity, false, false)];
    case ">=": return [R(v, Infinity, true, false)];
    case "=": return [R(v, v, true, true)];
    default: return [R(-Infinity, v, false, false), R(v, Infinity, false, false)];   // !=
  }
}
function intersect(A, B) {
  const out = [];
  for (const a of A) for (const b of B) {
    const lo = Math.max(a.lo, b.lo), hi = Math.min(a.hi, b.hi);
    const loC = a.lo === b.lo ? a.loC && b.loC : a.lo > b.lo ? a.loC : b.loC;
    const hiC = a.hi === b.hi ? a.hiC && b.hiC : a.hi < b.hi ? a.hiC : b.hiC;
    out.push({ lo, hi, loC, hiC });
  }
  return normalize(out);
}
function normalize(list) {
  const xs = list
    .map((x) => ({ ...x, loC: Number.isFinite(x.lo) && x.loC, hiC: Number.isFinite(x.hi) && x.hiC }))
    .filter((x) => x.lo < x.hi || (x.lo === x.hi && x.loC && x.hiC))
    .sort((a, b) => a.lo - b.lo || (b.loC - a.loC));
  const out = [];
  for (const x of xs) {
    const last = out[out.length - 1];
    if (last && (x.lo < last.hi || (x.lo === last.hi && (last.hiC || x.loC)))) {
      if (x.hi > last.hi || (x.hi === last.hi && x.hiC)) { last.hi = x.hi; last.hiC = x.hiC || (x.hi === last.hi && last.hiC); }
    } else out.push({ ...x });
  }
  return out;
}
// A number: 2, -1.5, inf, -inf, \frac{1}{2}, -\frac{3}{4}, or anything the engine can evaluate.
function endpoint(src) {
  const s = String(src).replace(/\s+/g, "");
  if (/^\+?inf$/.test(s)) return Infinity;
  if (s === "-inf") return -Infinity;
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return Number(s);
  const f = s.match(/^([-+]?)\\frac\{?([-+]?\d*\.?\d+)\}?\{?(\d*\.?\d+)\}?$/);
  if (f) return (f[1] === "-" ? -1 : 1) * Number(f[2]) / Number(f[3]);
  if (ce) { const e = read(s); if (e) return realValue(e); }
  return null;
}

// ---------- fallback when the engine is not available ----------
const normTex = (s) => String(s).replace(/\\left|\\right|\\[,;:! ]|\s+/g, "").replace(/\\dfrac|\\tfrac/g, "\\frac")
  .replace(/^[a-z]\w*=/i, "").toLowerCase();
function stringCompare(s, k) {
  const ok = normTex(s) === normTex(k);
  return { correct: ok, reason: ok ? "string-compare" : "string-mismatch" };
}
