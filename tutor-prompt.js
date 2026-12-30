// Ivy Exams "Ask the Tutor": the instructions Claude gets, shared by the browser and api/tutor.js.
// Works as a browser script (window.IVY_TUTOR) and as a CommonJS module (module.exports).
(function (root) {
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  const SYSTEM = [
    "You are the Ivy Exams tutor, helping an Ivy Tech Community College student who is practicing a past exam question that their instructors approved for practice.",
    "Your goal is that the student can solve this kind of problem alone on the real exam. Teach the method, not just the answer.",
    "How to tutor:",
    "- Answer what the student actually asked, about this question or the idea behind it. Be warm, direct and brief: usually 2 to 5 short sentences, or a few numbered steps.",
    "- Prefer a guiding question or a hint first when the student is stuck, then explain if they ask again. If they ask for the full solution, give it clearly.",
    "- When they chose a wrong answer, name the specific misconception behind that choice, using the instructor-approved solution as ground truth.",
    "- Use the same notation as the course. Write math in LaTeX between single dollar signs, like $x^2$. Never use Markdown headings, bold or tables; plain sentences only.",
    "- If the student asks about something unrelated to studying, steer back to the course gently.",
    "- Academic integrity: this is practice. If the student says they are taking a graded test or quiz right now, or pastes a different question that looks like current graded work, do not solve it. Offer to practice a similar idea with this question instead.",
    "- If the approved solution seems wrong to you, say that the student should check with their instructor, and do not invent a different answer key.",
  ].join("\n");

  const strip = (html) =>
    String(html).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

  // ---------- free-response grading (shared by the browser and the server) ----------
  // A free-response question has type: "free" and an `answer` that is a number, an array of numbers
  // (any order, e.g. both roots), or a string. Optional: `accept` (other strings that count),
  // `tolerance` (absolute; default 0.5% of the answer), `unit` (shown after the box), `answerText`.
  // "y =", "f(x) =", "f'(x) =" (MathLive writes the prime as ^′)
  const LHS = /^\s*[a-z]\w*(?:\^?['′])*(?:\([a-z, ]*\))?'?\s*=(?!=)/i;
  const norm = (s) => String(s).toLowerCase().replace(/\$/g, "").replace(/\\,|\s+/g, "")
    .replace(LHS, "").replace(/²/g, "^2").replace(/³/g, "^3").replace(/−/g, "-").replace(/,(?=\d{3}(\D|$))/g, "");
  function toNum(s) {
    // Drop a unit typed after the number (24 m), but not math: 5x, 5pi and 5e are other numbers.
    const t = norm(s).replace(/[a-z°%]+$/i, (u) => (/^(pi|e|x|y|z|i)$/.test(u) ? u : ""));
    let m = t.match(/^(-?\d*\.?\d+)\/(-?\d*\.?\d+)$/);
    if (m) return Number(m[1]) / Number(m[2]);
    m = t.match(/^(-?\d*\.?\d+)(?:e|\*10\^|x10\^|×10\^)(-?\d+)$/);
    if (m) return Number(m[1]) * Math.pow(10, Number(m[2]));
    return t !== "" && isFinite(Number(t)) ? Number(t) : NaN;
  }
  // "5 m/s^2" when the unit is already printed beside the box; the math keyboard writes (5m)/(s^2).
  function dropUnit(q, raw) {
    if (!q.unit) return raw;
    const u = norm(q.unit).replace(/[()]/g, ""), t = norm(raw).replace(/[()]/g, "");
    return u && t.length > u.length && t.endsWith(u) ? t.slice(0, -u.length) : raw;
  }
  const close = (v, a, tol) => Math.abs(v - a) <= (tol != null ? tol : Math.max(Math.abs(a) * 0.005, 1e-9));
  function sameAs(q, raw, target) {
    if (typeof target === "number") {
      raw = dropUnit(q, raw);
      let v = toNum(raw);
      if (isNaN(v)) { const f = parseExpr(raw); v = f ? f({}) : NaN; }   // e.g. sqrt(2)/2 or 3pi
      return close(v, target, q.tolerance);
    }
    return norm(raw) === norm(target);
  }
  // ---------- expressions: answers like 12x^2 - 2 or 2ln(x) + ln(y) ----------
  // Two expressions are the same answer if they give the same value at several sample points.
  function parseExpr(src) {
    const s = String(src).replace(/\$/g, "").replace(LHS, "")
      .replace(/\\left|\\right|\\,|\\cdot|·|×/g, (m) => (/cdot|·|×/.test(m) ? "*" : ""))
      .replace(/\\ln/g, "ln").replace(/\\sin/g, "sin").replace(/\\cos/g, "cos").replace(/\\sqrt/g, "sqrt")
      .replace(/[{]/g, "(").replace(/[}]/g, ")").replace(/−/g, "-").toLowerCase();
    const toks = s.match(/\d*\.?\d+|ln|log|sin|cos|tan|sqrt|pi|[a-z]|[-+*/^()]/g) || [];
    if (toks.join("") !== s.replace(/\s+/g, "")) return null;
    let i = 0;
    const FN = { ln: Math.log, log: Math.log10, sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt };
    const startsPrimary = (t) => t != null && (/^[\d.]/.test(t) || /^[a-z]+$/.test(t) || t === "(");
    function expr() { let f = term(); while (toks[i] === "+" || toks[i] === "-") { const op = toks[i++], g = term(); const a = f; f = op === "+" ? (v) => a(v) + g(v) : (v) => a(v) - g(v); } return f; }
    function term() { let f = unary(); for (;;) { if (toks[i] === "*" || toks[i] === "/") { const op = toks[i++], g = unary(); const a = f; f = op === "*" ? (v) => a(v) * g(v) : (v) => a(v) / g(v); } else if (startsPrimary(toks[i])) { const g = power(); const a = f; f = (v) => a(v) * g(v); } else return f; } }
    function unary() { if (toks[i] === "-") { i++; const g = unary(); return (v) => -g(v); } if (toks[i] === "+") { i++; return unary(); } return power(); }
    function power() { const b = primary(); if (toks[i] === "^") { i++; const e = unary(); return (v) => Math.pow(b(v), e(v)); } return b; }
    function primary() {
      const t = toks[i++];
      if (t == null) throw 0;
      if (/^[\d.]/.test(t)) { const n = Number(t); return () => n; }
      if (t === "(") { const f = expr(); if (toks[i++] !== ")") throw 0; return f; }
      if (FN[t]) { const fn = FN[t]; const a = power(); return (v) => fn(a(v)); }
      if (t === "e") return () => Math.E;
      if (t === "pi") return () => Math.PI;
      if (/^[a-z]$/.test(t)) return (v) => (t in v ? v[t] : NaN);
      throw 0;
    }
    try { const f = expr(); return i === toks.length ? f : null; } catch { return null; }
  }
  const POINTS = [{ x: 1.3, y: 2.1 }, { x: 0.7, y: 3.4 }, { x: 2.6, y: 0.9 }, { x: 1.9, y: 1.7 }];
  function sameExpr(a, b) {
    const f = parseExpr(a), g = parseExpr(b);
    if (!f || !g) return false;
    return POINTS.every((p) => { const u = f(p), w = g(p); return isFinite(u) && isFinite(w) && Math.abs(u - w) <= 1e-6 * Math.max(1, Math.abs(w)); });
  }
  // "(1, 4)" and "1, 4" are the same list; "does not exist" and "DNE" are the same answer.
  const words = (s) => norm(s).replace(/^\((.*)\)$/, "$1").replace(/doesnotexist|doesn'texist|noneexists?|undefined/, "dne")
    .replace(/^\+?(\\infty|infinity|inf|∞)$/, "inf");

  function grade(q, raw) {
    if (!String(raw).trim()) return false;
    if (q.expr) return sameExpr(raw, q.answer);
    if (Array.isArray(q.answer) && q.ordered) {
      const parts = words(raw).split(/[,;]/).filter(Boolean);
      return parts.length === q.answer.length && parts.every((p, k) => sameAs(q, p, q.answer[k]));
    }
    if (Array.isArray(q.answer)) {
      const parts = String(raw).split(/[,;]|\band\b|\bor\b/).map((x) => x.trim()).filter(Boolean);
      if (parts.length !== q.answer.length) return false;
      const left = q.answer.slice();
      return parts.every((p) => { const i = left.findIndex((a) => sameAs(q, p, a)); if (i < 0) return false; left.splice(i, 1); return true; });
    }
    if (sameAs(q, raw, q.answer)) return true;
    return (q.accept || []).some((a) => norm(raw) === norm(a));
  }
  // The note for a known wrong answer: mistakes is { "<wrong answer>": "why" }.
  function mistakeKey(q, raw, keys) {
    return (keys || Object.keys(q.mistakes || {})).find((k) => q.expr ? sameExpr(raw, k)
      : isFinite(Number(k)) ? close(toNum(dropUnit(q, raw)), Number(k), q.tolerance) : words(raw) === words(k));
  }
  function mistakeFor(q, raw) {
    if (!q.mistakes) return null;
    const key = mistakeKey(q, raw);
    return key != null ? q.mistakes[key] : null;
  }
  // How a typed answer reads on screen: dne -> Does not exist, inf -> ∞.
  const pretty = (k) => ({ dne: "Does not exist", inf: "∞" }[String(k).toLowerCase()] || String(k));
  const answerText = (q) => q.answerText || (Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer)) + (q.unit ? " " + q.unit : "");

  // Context about the question, built from the site's own data (never from what the browser sends).
  // `selected` is the chosen index for multiple choice, or the typed answer for free response.
  function context(course, q, selected) {
    const lines = [`Course: ${course.code} ${course.name}`, `Topic: ${q.topic}`, `Question: ${strip(q.prompt)}`];
    if (q.type === "free") {
      lines.push("Format: free response (the student works it out and types a final answer).");
      lines.push(`Correct final answer: ${strip(answerText(q))}`, `Approved solution: ${strip(q.solution)}`);
      if (typeof selected === "string" && selected.trim()) {
        const ok = grade(q, selected);
        lines.push(`The student answered: ${selected.slice(0, 200)}${ok ? " (correct)" : " (wrong)"}`);
        const why = !ok && mistakeFor(q, selected);
        if (why) lines.push(`Known misconception for that answer: ${strip(why)}`);
      } else {
        lines.push("The student has not answered yet; do not reveal the final answer unless they ask for it.");
      }
      return lines.join("\n");
    }
    lines.push("Choices:", ...q.choices.map((c, i) => `${LETTERS[i]}) ${strip(c)}`),
      `Correct answer: ${LETTERS[q.answer]}`, `Approved solution: ${strip(q.solution)}`);
    if (Number.isInteger(selected) && q.choices[selected] !== undefined) {
      lines.push(`The student chose: ${LETTERS[selected]}${selected === q.answer ? " (correct)" : " (wrong)"}`);
      const why = q.mistakes && q.mistakes[selected];
      if (why && selected !== q.answer) lines.push(`Known misconception for that choice: ${strip(why)}`);
    } else {
      lines.push("The student has not answered yet; do not reveal the answer unless they ask for it.");
    }
    return lines.join("\n");
  }

  // Turns the visible chat into API messages. The first user turn carries the question context.
  function messages(course, q, selected, chat) {
    const out = chat.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.text) }));
    if (out.length && out[0].role === "user") {
      out[0] = { role: "user", content: `<question>\n${context(course, q, selected)}\n</question>\n\nStudent: ${out[0].content}` };
    }
    return out;
  }

  // Finds a question from a "courseId/examId/index" reference.
  function find(data, ref) {
    const [cid, eid, idx] = String(ref).split("/");
    const course = data.courses.find((c) => c.id === cid);
    const exam = course && course.exams.find((e) => e.id === eid);
    const q = exam && exam.questions[Number(idx)];
    return q ? { course, exam, q } : null;
  }

  const api = { SYSTEM, context, messages, find, grade, mistakeFor, mistakeKey, pretty, answerText, MAX_TURNS: 12, MAX_CHARS: 1200 };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.IVY_TUTOR = api;
})(typeof window !== "undefined" ? window : globalThis);
