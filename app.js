// Ivy Exams — small hash-routed single-page app, no build step.
(function () {
  const DATA = window.IVY_DATA;
  const app = document.getElementById("app");
  const LETTERS = ["A", "B", "C", "D", "E", "F"];

  // Optional line about a partnership, shown before the footer's fine print. Keep it "" until the
  // partner has agreed in writing to be named.
  const AFFILIATION_TEXT = "";
  const affEl = document.getElementById("affiliation");
  if (affEl) affEl.textContent = AFFILIATION_TEXT ? AFFILIATION_TEXT + ". " : "";

  // ---------- helpers ----------
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const findCourse = (id) => DATA.courses.find((c) => c.id === id);
  const countQuestions = (course) => course.exams.reduce((n, e) => n + e.questions.length, 0);

  const progress = {
    key: "ivy-exams-progress",
    all() {
      try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; }
    },
    get(qid) { return this.all()[qid]; },
    set(qid, val) {
      const all = this.all();
      all[qid] = { ...val, tries: ((all[qid] && all[qid].tries) || 0) + 1 };
      try { localStorage.setItem(this.key, JSON.stringify(all)); } catch {}
    },
  };

  // ---------- settings (saved on this device) ----------
  const SETTINGS_KEY = "ivy-exams-settings";
  const SETTING_DEFAULTS = { theme: "system", order: "default", format: "free", autoplay: true, topics: true, hints: true, crowd: true, why: true, keys: true };
  const settings = {
    all() { let v = {}; try { v = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch {} return { ...SETTING_DEFAULTS, ...v }; },
    get(k) { return this.all()[k]; },
    set(k, v) { const a = this.all(); a[k] = v; try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(a)); } catch {} },
  };

  // MathJax can't measure math inside a closed <details>, so that math is typeset when it opens.
  function renderMath(el) {
    el.querySelectorAll("details:not([open])").forEach((d) => {
      if (d.classList.contains("mathjax_ignore")) return;
      d.classList.add("mathjax_ignore");
      d.addEventListener("toggle", () => { if (d.open && d.classList.contains("mathjax_ignore")) { d.classList.remove("mathjax_ignore"); renderMath(d); } });
    });
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetClear && window.MathJax.typesetClear([el]);
      window.MathJax.typesetPromise([el]).catch(() => {});
    }
  }

  // Windows drawn over the page (settings, jump to a page, projector). Changing page closes them.
  const overlays = new Set();
  const closeOverlays = () => [...overlays].forEach((close) => close());
  // The open study view, so a changed setting can refresh it without losing the student's place.
  let study = null;

  const ICONS = {
    question: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M8 8a4 4 0 1 1 6.5 3.1C13 12.3 12 13 12 15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="20" r="1.8" fill="currentColor"/></svg>',
    check: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tag: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M3 3h8l10 10-8 8L3 11V3Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="7.5" cy="7.5" r="1.5" fill="currentColor"/></svg>',
    book: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2V4Zm20 0h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8V4Z" fill="currentColor"/></svg>',
    search: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>',
    back: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22"><path d="M20 12H5m6-6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    left: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="16" height="16"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="16" height="16"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    play: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"><path d="M7 4.5v15l13-7.5Z" fill="currentColor"/></svg>',
    pause: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"><path d="M7 4h4v16H7zM14 4h4v16h-4z" fill="currentColor"/></svg>',
    pencil: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M4 20l1-5L16 4l4 4L9 19Zm10-14l4 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    target: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
    x: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
    video: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 10l6-3.5v11L16 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    shield: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    people: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M2.5 20c.8-3.8 3.3-5.5 6.5-5.500s5.7 1.7 6.5 5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="17" cy="9" r="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M17.5 14.500c2 .3 3.4 1.7 4 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    hourglass: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    mail: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2" fill="currentColor"/><path d="M3.5 6.5l8.5 7 8.5-7" fill="none" stroke="#343a40" stroke-width="2" stroke-linejoin="round"/></svg>',
    chart: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M3 3v18h18M7 15l4-5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  // Hero picture. To use an official image instead of the built-in character, put the file in this
  // folder and set its name here, e.g. const HERO_IMAGE = "mascot.png";
  // Each Ivy Tech campus has its own mascot. Add a campus here with its own image files and pick it
  // with ?campus=<id> in the address (or change DEFAULT_CAMPUS). Lafayette is the default.
  const CAMPUSES = {
    lafayette: { name: "Lafayette", mascot: "mascot.webp", head: "mascot-head.webp", alt: "Wolf mascot in a green varsity jacket carrying a stack of books" },
    // Mascots for campuses that are not live yet: shown on the Campuses page and with ?campus=<id>.
    lawrenceburg: { name: "Lawrenceburg", live: false, mascot: "mascot-lawrenceburg.webp", head: "mascot-head-lawrenceburg.webp", alt: "Ludwig the Llama in a green Ivy Tech hoodie, giving a thumbs up" },
    "hamilton-county": { name: "Hamilton County", live: false, mascot: "mascot-hamilton.webp", head: "mascot-head-hamilton.webp", alt: "The Hamilton County Boar in a green Ivy Tech jersey, waving" },
    bloomington: { name: "Bloomington", live: false, mascot: "mascot-bloomington.webp", head: "mascot-head-bloomington.webp", alt: "The B-Town Bee in sunglasses and a green Ivy Tech jersey, giving two thumbs up" },
    sellersburg: { name: "Sellersburg", live: false, mascot: "mascot-sellersburg.webp", head: "mascot-head-sellersburg.webp", alt: "Ivyn the Tree, a tree trunk with ivy leaves, in a green Ivy Tech sweater, waving" },
  };
  const DEFAULT_CAMPUS = "lafayette";
  const CAMPUS = CAMPUSES[new URLSearchParams(location.search).get("campus")] || CAMPUSES[DEFAULT_CAMPUS];
  const HERO_IMAGE = CAMPUS.mascot;

  // Built-in original character: "Ivy", a leaf in a graduation cap holding a graded exam and leaning on a pencil.
  const HERO_SVG = `
    <svg class="hero-art" viewBox="0 0 520 440" role="img" aria-label="A smiling ivy leaf character in a graduation cap holding an exam marked A plus">
      <path class="blob" d="M60 215C48 110 140 30 262 40c132 10 222 78 212 200-9 112-122 168-232 157C146 388 70 316 60 215Z"/>
      <g class="math" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
        <path d="M58 92l36 36M94 92l-36 36"/>
        <path d="M452 376h52M460 376v50M494 376v46"/>
        <path d="M60 330l46-24 12 50-58-26Z"/>
        <path class="soft" d="M420 70h44M442 48v44"/>
      </g>

      <!-- pencil the character leans on -->
      <g transform="rotate(-14 150 300)">
        <rect x="136" y="170" width="28" height="190" rx="4" class="pencil"/>
        <rect x="136" y="170" width="28" height="26" rx="4" class="eraser"/>
        <rect x="136" y="196" width="28" height="12" class="ferrule"/>
        <path d="M136 360h28l-14 34Z" class="wood"/>
        <path d="M144.5 381h11L150 394Z" class="ink"/>
      </g>

      <!-- legs and shoes -->
      <g class="limb" fill="none" stroke-width="14" stroke-linecap="round">
        <path d="M236 330v54M290 330v54"/>
      </g>
      <path class="shoe" d="M206 384h40a10 10 0 0 1 10 10v8h-62v-6a12 12 0 0 1 12-12Z"/>
      <path class="shoe" d="M280 384h40a12 12 0 0 1 12 12v6h-62v-8a10 10 0 0 1 10-10Z"/>

      <!-- left arm resting on the pencil -->
      <path class="limb" d="M196 232c-26 4-44 14-56 30" fill="none" stroke-width="14" stroke-linecap="round"/>
      <circle class="hand" cx="138" cy="264" r="13"/>

      <!-- body: an ivy leaf -->
      <path class="leaf" d="M263 92c-22 28-52 40-88 40 8 30 4 56-16 82 28 6 48 20 60 44 8 36 26 58 44 72 18-14 36-36 44-72 12-24 32-38 60-44-20-26-24-52-16-82-36 0-66-12-88-40Z"/>
      <path class="vein" d="M263 262v62M263 286l-22-12M263 286l22-12" fill="none" stroke-width="5" stroke-linecap="round"/>

      <!-- face -->
      <ellipse class="eye" cx="238" cy="190" rx="13" ry="16"/><ellipse class="eye" cx="288" cy="190" rx="13" ry="16"/>
      <circle class="pupil" cx="241" cy="193" r="6.5"/><circle class="pupil" cx="291" cy="193" r="6.5"/>
      <circle class="glint" cx="243.5" cy="190" r="2.2"/><circle class="glint" cx="293.5" cy="190" r="2.2"/>
      <path class="brow" d="M224 168c8-7 18-8 26-3M276 165c8-5 18-4 26 3" fill="none" stroke-width="5" stroke-linecap="round"/>
      <path class="smile" d="M240 222c12 16 34 16 46 0Z"/>
      <circle class="cheek" cx="216" cy="216" r="9"/><circle class="cheek" cx="310" cy="216" r="9"/>

      <!-- graduation cap -->
      <path class="cap" d="M263 62l78 30-78 30-78-30Z"/>
      <path class="cap-band" d="M222 108v20c26 14 56 14 82 0v-20l-41 16Z"/>
      <path class="tassel" d="M330 92v40" fill="none" stroke-width="4" stroke-linecap="round"/>
      <path class="tassel-end" d="M324 130h12l2 20h-16Z"/>

      <!-- graded exam in the right hand -->
      <path class="limb" d="M330 232c22 4 36 14 44 28" fill="none" stroke-width="14" stroke-linecap="round"/>
      <g transform="translate(352 226) rotate(9)">
        <rect width="104" height="140" rx="7" class="sheet"/>
        <g class="bubbles">
          ${[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3].map((c) =>
            `<circle cx="${20 + c * 21}" cy="${46 + r * 19}" r="6" class="${(r * 3 + c) % 4 === 1 ? "on" : ""}"/>`).join("")).join("")}
        </g>
        <circle cx="82" cy="20" r="15" class="grade-ring"/>
        <text x="82" y="26" text-anchor="middle" class="grade">A+</text>
      </g>
      <circle class="hand" cx="372" cy="262" r="13"/>
    </svg>`;
  const HERO_ART = HERO_IMAGE
    ? `<div class="hero-figure">
        <svg viewBox="0 0 520 440" aria-hidden="true" class="hero-art">
          <path class="blob" d="M60 215C48 110 140 30 262 40c132 10 222 78 212 200-9 112-122 168-232 157C146 388 70 316 60 215Z"/>
          <g class="math" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
            <path d="M58 92l36 36M94 92l-36 36"/>
            <path d="M452 356h52M460 356v50M494 356v46"/>
            <path d="M40 330l46-24 12 50-58-26Z"/>
            <path class="soft" d="M440 70h44M462 48v44"/>
          </g>
        </svg>
        <img class="hero-img" src="${HERO_IMAGE}" width="723" height="900" alt="${esc(CAMPUS.alt)}" />
      </div>`
    : HERO_SVG;

  function pageHead(crumbs, title, subtitle) {
    const trail = crumbs.map((c, i) =>
      (c.href ? `<a href="${c.href}">${esc(c.label)}</a>` : `<span>${esc(c.label)}</span>`) +
      (i < crumbs.length - 1 ? '<span class="sep">/</span>' : "")).join("");
    return `
      <section class="pagehead">
        <nav class="crumbs" aria-label="Breadcrumb">${trail}</nav>
        <h1>${esc(title)}</h1>
        ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
      </section>`;
  }

  // ---------- tutor pieces (shared by the home demo and the study view) ----------
  const DEMO = { courseId: "math211", examId: "exam2-fall2025", index: 0 };
  const DEMO_FREE = { courseId: "math136", examId: "exam3-fall2025", index: 0 };
  let playerTimer = null;
  const stopPlayer = () => { if (playerTimer) { clearInterval(playerTimer); playerTimer = null; } };

  function stepsFor(q) {
    if (q.steps && q.steps.length) return q.steps;
    // Split the written solution into sentences, without breaking inside $...$ math.
    const out = []; let cur = ""; let inMath = false;
    for (let i = 0; i < q.solution.length; i++) {
      const ch = q.solution[i];
      cur += ch;
      if (ch === "$") inMath = !inMath;
      if (!inMath && ch === "." && q.solution[i + 1] === " ") { out.push(cur.trim()); cur = ""; }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  // ---------- math input: symbol bar and a typeset preview of what the student typed ----------
  // [key, button label, text inserted, caret position inside it, spoken name]
  const MATH_KEYS = [
    ["frac", '<span class="mk-frac"><i>a</i><i>b</i></span>', "()/()", 1, "Fraction"],
    ["pow", "x<sup>n</sup>", "^()", 2, "Exponent"],
    ["sq", "x<sup>2</sup>", "^2", 2, "Squared"],
    ["sqrt", "√", "sqrt()", 5, "Square root"],
    ["paren", "( )", "()", 1, "Parentheses"],
    ["pi", "π", "pi", 2, "Pi"],
    ["ln", "ln", "ln()", 3, "Natural log"],
    ["exp", "e<sup>x</sup>", "e^()", 3, "e to the power"],
    ["inf", "∞", "inf", 3, "Infinity"],
    ["dne", "DNE", "DNE", 3, "Does not exist"],
  ];
  function insertMath(inp, k) {
    const [, , text, caret] = MATH_KEYS.find((m) => m[0] === k);
    const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a;
    const sel = inp.value.slice(a, b);
    let ins = text, pos = caret;
    if (sel && text.includes("()")) {        // wrap the selection: x+1 -> (x+1)/(), sqrt(x+1)
      ins = text.replace("()", `(${sel})`);
      pos = k === "frac" ? sel.length + 4 : ins.length;
    }
    inp.setRangeText(ins, a, b, "end");
    inp.setSelectionRange(a + pos, a + pos);
    inp.focus();
  }
  // Plain typed math -> LaTeX for the preview: (a)/(b) and a/b -> fractions, sqrt() -> root, ^() -> superscript.
  function mathToTex(src) {
    const s = String(src).replace(/\s+/g, " ").trim();
    let i = 0;
    const WORDS = /^(sqrt|ln|log|sin|cos|tan|pi|inf|dne|does not exist)/i;
    function seq(inner) {
      const out = [];
      while (i < s.length) {
        const ch = s[i];
        if (ch === ")") { i++; if (inner) return out; continue; }
        if (ch === "(") { i++; out.push({ g: seq(true) }); continue; }
        const w = s.slice(i).match(WORDS);
        if (w) { out.push({ w: w[1].toLowerCase() }); i += w[1].length; continue; }
        const n = s.slice(i).match(/^\d+(\.\d+)?/);
        if (n) { out.push({ n: n[0] }); i += n[0].length; continue; }
        out.push({ c: ch }); i++;
      }
      return out;
    }
    const escTex = (c) => (/[#%&_{}~\\]/.test(c) ? "\\" + c : c);
    function atom(t, bare) {
      if (!t) return "";
      if (t.g) return bare ? render(t.g) : `\\left(${render(t.g)}\\right)`;
      if (t.n) return t.n;
      if (t.w) return { pi: "\\pi ", inf: "\\infty ", dne: "\\text{DNE}", "does not exist": "\\text{does not exist}", sqrt: "\\sqrt{}" }[t.w] || `\\${t.w} `;
      return { "*": "\\cdot ", "<=": "\\le ", ">=": "\\ge " }[t.c] || escTex(t.c);
    }
    function render(list) {
      let out = "";
      for (let k = 0; k < list.length; k++) {
        const t = list[k];
        if (t.w === "sqrt" && list[k + 1] && list[k + 1].g) { out += `\\sqrt{${render(list[k + 1].g)}}`; k++; continue; }
        if (t.c === "^" && list[k + 1]) { const nx = list[k + 1]; out += `^{${atom(nx, true)}}`; k++; continue; }
        if (list[k + 1] && list[k + 1].c === "/" && list[k + 2]) {
          out += `\\frac{${atom(t, true)}}{${atom(list[k + 2], true)}}`; k += 2; continue;
        }
        out += atom(t, false);
      }
      return out;
    }
    try { return render(seq(false)); } catch { return ""; }
  }

  // MathLive: a real math keyboard (stacked fractions, roots, exponents) for typed answers. It writes
  // plain text into the hidden answer box, so grading is the same. If it can't load, the plain box
  // with the symbol bar above keeps working.
  const MATHLIVE_SRC = "https://cdn.jsdelivr.net/npm/mathlive@0.111.4/mathlive.min.js";
  let mathLiveLoad = null;
  function loadMathLive() {
    if (window.customElements && customElements.get("math-field")) return Promise.resolve(true);
    if (!mathLiveLoad) mathLiveLoad = new Promise((res) => {
      const sc = document.createElement("script");
      sc.src = MATHLIVE_SRC; sc.async = true;
      sc.onload = () => {
        const M = window.MathfieldElement;
        if (M) { M.fontsDirectory = MATHLIVE_SRC.replace(/[^/]+$/, "fonts"); M.soundsDirectory = null; }
        res(!!customElements.get("math-field"));
      };
      sc.onerror = () => res(false);
      document.head.appendChild(sc);
      setTimeout(() => res(!!(window.customElements && customElements.get("math-field"))), 8000);
    });
    return mathLiveLoad;
  }
  // MathLive's ASCII output -> what the grader reads: oo -> inf, "DNE" -> DNE, -(3)/(4) -> -3/4.
  const fromAscii = (a) => String(a).replace(/"([^"]*)"/g, "$1").replace(/\boo\b/g, "inf")
    .replace(/\((-?\d*\.?\d+)\)/g, (m, n, at, all) =>   // keep the ones that multiply or hold a sign: 2(3), (-3)^2
      (/[\w)]\s*$/.test(all.slice(0, at)) || /^\s*[\w(^]/.test(all.slice(at + m.length)) ? m : n)).replace(/\s*\*\s*/g, "*").replace(/\b([A-Z]) (?=[A-Z]\b)/g, "$1").trim();
  const MATH_LATEX = { frac: "\\frac{#@}{#?}", pow: "^{#?}", sq: "^2", sqrt: "\\sqrt{#@}", paren: "\\left(#?\\right)", pi: "\\pi", ln: "\\ln\\left(#?\\right)", exp: "e^{#?}", inf: "\\infty", dne: "\\text{DNE}" };
  function enhanceMathInput(box, inp, onType) {
    loadMathLive().then((ok) => {
      if (!ok || inp.disabled || !box.contains(inp)) return;
      const mf = document.createElement("math-field");
      mf.className = "free-mf";
      mf.setAttribute("aria-label", "Your final answer");
      mf.mathVirtualKeyboardPolicy = "auto";
      mf.smartFence = true;
      const typed = inp.value.trim(), hadFocus = document.activeElement === inp;
      inp.insertAdjacentElement("beforebegin", mf);
      inp.hidden = true;
      if (typed) mf.setValue(inp.dataset.latex || mathToTex(typed));   // keep what was typed while this loaded
      if (hadFocus) mf.focus();
      const pv = box.querySelector(".free-preview"); if (pv) { pv.remove(); }
      mf.addEventListener("input", () => { inp.value = fromAscii(mf.getValue("ascii-math")); inp.dataset.latex = mf.getValue("latex"); onType(); });
      mf.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); inp.form.requestSubmit(); } });
      box._mf = mf;
      box.querySelectorAll(".mk").forEach((b) => {
        b.addEventListener("click", (ev) => { ev.stopImmediatePropagation(); if (mf.readOnly) return; mf.executeCommand(["insert", MATH_LATEX[b.dataset.k]]); mf.focus(); inp.value = fromAscii(mf.getValue("ascii-math")); inp.dataset.latex = mf.getValue("latex"); onType(); }, true);
      });
      box.querySelector(".free-tip").textContent = "Work it out on paper like on the exam, then enter only the final answer. Type / for a fraction, ^ for an exponent and sqrt for a root, or use the buttons.";
    });
  }

  // Symbolic grading: js/answer-check.js with the Compute Engine, loaded the first time a
  // free-response question shows. If the engine can't load, grading stays on IVY_TUTOR.grade
  // (interval questions still use the checker, which parses those itself).
  let answerCheck = null;
  function loadAnswerCheck() {
    if (!answerCheck) answerCheck = import("./js/answer-check.js")
      .then((m) => m.loadEngine().then((ok) => { if (!ok) answerCheck = null; return m; }))   // retry the engine next time
      .catch(() => { answerCheck = null; return null; });
    return answerCheck;
  }
  // The key for the checker: q.latex (+ q.check, q.tol, q.vars) when the question has one, otherwise
  // built from the old fields. Ordered points and word answers (DNE) stay with the old grader.
  function answerKey(q) {
    if (q.latex) return { latex: q.latex, check: q.check, tol: q.tol, vars: q.vars, angleUnits: q.angleUnits };
    if (q.ordered) return null;
    if (typeof q.answer === "number") return { latex: String(q.answer), check: q.check };
    if (Array.isArray(q.answer) && q.answer.every((a) => typeof a === "number")) return { latex: `\\{${q.answer.join(",")}\\}`, check: "set" };
    if (q.expr && typeof q.answer === "string") return { latex: mathToTex(q.answer), check: q.check };
    return null;
  }
  // -> { correct, reason, unreadable }. A question with any check but "equivalent" (exact, numeric,
  // set, antiderivative, interval) is decided by the checker alone; otherwise either grader saying
  // correct is enough, so nothing the old grader accepted (DNE, units, accept lists) starts failing.
  // `reason` is saved with the attempt so wrong grades can be audited.
  function gradeFree(q, raw, latex, mod) {
    const T = window.IVY_TUTOR;
    const old = T.grade(q, raw);
    const key = mod && answerKey(q);
    if (!key || !(mod.engineReady() || key.check === "interval")) return { correct: old, reason: "old-grader" };
    // "f'(x) = 12x^2 - 2" when the key is only the right-hand side: the engine can't read f'(x).
    const tex = String(latex || mathToTex(raw)).replace(/^\s*[a-zA-Z](?:'|\^\{?\\(?:double)?prime\}?)*\s*(?:(?:\\left)?\([a-z]\s*(?:\\right)?\))?\s*=/, (m) => (key.latex.includes("=") || !/prime|'/.test(m) ? m : ""));
    const r = mod.checkAnswer(tex, key);
    const strict = !!q.check && q.check !== "equivalent";
    if (r.reason === "could-not-read" && (strict || !old)) return { correct: false, reason: r.reason, unreadable: true };
    if (strict || r.correct || !old) return r;
    return { correct: true, reason: "old-grader" };
  }

  const isFree = (q) => q.type === "free";
  // A free-response question as multiple choice: the correct answer plus up to 3 common wrong answers,
  // in a fixed shuffled order. The note for each wrong answer stays attached to its choice.
  function asMC(q) {
    if (!isFree(q)) return q;
    const keys = Object.keys(q.mistakes || {}).slice(0, 3);
    if (!keys.length) return q;
    const T = window.IVY_TUTOR;
    const show = (k) => (T.pretty(k) !== String(k) ? esc(T.pretty(k)) : `$${mathToTex(String(k))}$`);
    const right = q.answerText || `$${mathToTex(T.answerText(q))}$`;
    const items = [{ c: right, ok: true }, ...keys.map((k) => ({ c: show(k), why: q.mistakes[k] }))];
    const r = seeded("mc" + q.prompt);
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    const mistakes = {};
    items.forEach((it, i) => { if (it.why) mistakes[i] = it.why; });
    const { type, ...rest } = q;
    return { ...rest, choices: items.map((it) => it.c), answer: items.findIndex((it) => it.ok), mistakes };
  }
  const answerLine = (q) => isFree(q)
    ? `Final answer: <strong>${esc(window.IVY_TUTOR.answerText(q))}</strong>`
    : `Answer: <strong>${LETTERS[q.answer]}</strong>, ${q.choices[q.answer]}`;

  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : null;
  }

  // The explanation player. With a recorded video it shows the video; until then it plays the
  // written steps one at a time, like a short whiteboard video.
  function playerHTML(q, course) {
    const credit = `Explained by ${esc(q.explainer || "the Ivy Exams team")}, Ivy Tech students who passed ${esc(course.code)}`;
    if (q.video) {
      const yt = youtubeId(q.video);
      const media = yt
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Video explanation" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>`
        : `<video controls preload="metadata" src="${esc(q.video)}"></video>`;
      return `<div class="player has-video"><div class="screen">${media}</div></div><p class="player-credit">${credit}</p>`;
    }
    const steps = stepsFor(q);
    const all = [...steps, answerLine(q)];
    return `
      <div class="player" data-n="${all.length}">
        <div class="screen">
          <span class="screen-tag">${esc(q.topic)}</span>
          <span class="screen-count">Step <b class="cur">1</b> of ${all.length}</span>
          ${all.map((t, i) => `<div class="frame${i === 0 ? " on" : ""}" data-i="${i}"><span class="frame-num">${i < steps.length ? i + 1 : "✓"}</span><div>${t}</div></div>`).join("")}
          <span class="screen-brand">Ivy<i>Exams</i></span>
        </div>
        <div class="controls">
          <button class="pbtn play" aria-label="Play">${ICONS.play}</button>
          <button class="pbtn back" aria-label="Previous step">${ICONS.left}</button>
          <div class="scrub">${all.map((_, i) => `<button class="seg${i === 0 ? " on" : ""}" data-i="${i}" aria-label="Step ${i + 1}"><i></i></button>`).join("")}</div>
          <button class="pbtn fwd" aria-label="Next step">${ICONS.right}</button>
        </div>
      </div>
      <p class="player-credit">${credit}. <span class="muted">Preview: the team's recorded video plays here.</span></p>`;
  }

  function wirePlayer(root, autoplay) {
    const pl = root.querySelector(".player:not(.has-video)");
    if (!pl) return;
    const n = Number(pl.dataset.n);
    const frames = pl.querySelectorAll(".frame");
    const segs = pl.querySelectorAll(".seg");
    const playBtn = pl.querySelector(".play");
    let at = 0;
    const show = (i) => {
      at = Math.max(0, Math.min(n - 1, i));
      frames.forEach((f, k) => f.classList.toggle("on", k === at));
      segs.forEach((s, k) => { s.classList.toggle("on", k <= at); s.classList.remove("run"); });
      pl.querySelector(".cur").textContent = at + 1;
    };
    const pause = () => { stopPlayer(); playBtn.innerHTML = ICONS.play; playBtn.setAttribute("aria-label", "Play"); pl.classList.remove("playing"); };
    const play = () => {
      stopPlayer();
      if (at >= n - 1) show(0);
      playBtn.innerHTML = ICONS.pause; playBtn.setAttribute("aria-label", "Pause"); pl.classList.add("playing");
      const kick = () => { const s = segs[at + 1]; if (s) { void s.offsetWidth; s.classList.add("run"); } };
      kick();
      playerTimer = setInterval(() => {
        if (!document.body.contains(pl)) return stopPlayer();
        if (at >= n - 1) return pause();
        show(at + 1); kick();
      }, 3200);
    };
    playBtn.addEventListener("click", () => (pl.classList.contains("playing") ? pause() : play()));
    pl.querySelector(".back").addEventListener("click", () => { pause(); show(at - 1); });
    pl.querySelector(".fwd").addEventListener("click", () => { pause(); show(at + 1); });
    segs.forEach((s) => s.addEventListener("click", () => { pause(); show(Number(s.dataset.i)); }));
    if (autoplay) play();
  }

  function topicCount(course, topic) {
    return course.exams.reduce((n, e) => n + e.questions.filter((q) => q.topic === topic).length, 0);
  }

  // ---------- Ask the tutor (Claude) ----------
  // Inside a Claude artifact it uses the page's "sample" capability; on the hosted site it calls
  // api/tutor (a Vercel function that keeps the API key on the server). With neither, it stays hidden.
  let tutorBackendP = null;
  function tutorBackend() {
    if (tutorBackendP) return tutorBackendP;
    tutorBackendP = (async () => {
      if (window.claude && typeof window.claude.use === "function") {
        try { const s = await window.claude.use("sample"); if (s) return { kind: "sample", sample: s }; } catch {}
      }
      // A plain static server (python -m http.server, the preview) has no api/ folder: skip the probe there.
      const staticLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port !== "3000";
      if (staticLocal || location.protocol === "file:") return null;
      try {
        const r = await fetch("api/tutor", { method: "GET" });
        if (r.ok && (await r.json()).ok) return { kind: "api" };
      } catch {}
      return null;
    })();
    return tutorBackendP;
  }

  async function askTutor(ref, course, q, selected, chat, onText) {
    const b = await tutorBackend();
    if (!b) throw { code: "unavailable" };
    if (b.kind === "sample") {
      const T = window.IVY_TUTOR;
      const msgs = T.messages(course, q, selected, chat);
      msgs[0] = { role: "user", content: `<instructions>\n${T.SYSTEM}\n</instructions>\n\n${msgs[0].content}` };
      const out = await b.sample(msgs, { cache: false, onText: ({ text }) => onText(text) });
      return out.text;
    }
    const r = await fetch("api/tutor", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, selected, chat }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: j.error || "error" };
    return j.text;
  }

  function setBubble(el, text) {
    el.textContent = "";
    String(text).split(/\n{2,}/).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para.trim();
      if (p.textContent) el.appendChild(p);
    });
  }

  function askHTML(kind) {
    const chips = kind === "wrong"
      ? ["Why is my answer wrong?", "Explain the first step", "Give me a similar problem"]
      : kind === "right"
        ? ["Is there a faster way?", "Give me a harder one", "What would trick me on the exam?"]
        : ["Give me a hint", "What concept is this testing?", "Explain the first step"];
    return `
      <section class="ask" hidden aria-label="Ask the tutor">
        <div class="ask-head">
          <img class="tutor-avatar" src="${CAMPUS.head}" width="160" height="160" alt="" />
          <div><h3>Ask the tutor</h3><p class="muted">Still stuck? Ask about this question. The tutor guides you with hints, not just answers.</p></div>
        </div>
        <div class="ask-log" aria-live="polite"></div>
        <div class="ask-chips">${chips.map((c) => `<button type="button" class="chip">${esc(c)}</button>`).join("")}</div>
        <form class="ask-form">
          <label class="sr-only" for="">Your question for the tutor</label>
          <input class="ask-input" name="q" autocomplete="off" maxlength="1200" placeholder="Type your question…" />
          <button class="btn dark ask-send" type="submit">Ask</button>
        </form>
        <p class="ask-note muted">AI tutor powered by Claude. It can make mistakes; the approved solution above is the answer key.</p>
      </section>`;
  }

  function wireAsk(root, { ref, course, q, selected }) {
    const box = root.querySelector(".ask");
    if (!box) return;
    tutorBackend().then((b) => { if (b && document.body.contains(box)) box.hidden = false; });
    const log = box.querySelector(".ask-log");
    const form = box.querySelector(".ask-form");
    const input = box.querySelector(".ask-input");
    const send = box.querySelector(".ask-send");
    const uid = "ask-" + Math.random().toString(36).slice(2, 8);
    input.id = uid; box.querySelector("label").setAttribute("for", uid);
    const chat = [];
    let busy = false;

    const bubble = (role, text) => {
      const d = document.createElement("div");
      d.className = "bubble " + (role === "user" ? "me" : "bot");
      setBubble(d, text);
      log.appendChild(d);
      return d;
    };

    async function ask(text) {
      text = text.trim().slice(0, 1200);
      if (!text || busy) return;
      busy = true; send.disabled = true; input.value = "";
      chat.push({ role: "user", text });
      bubble("user", text);
      const bot = bubble("assistant", "Thinking…");
      bot.classList.add("pending");
      try {
        const answer = await askTutor(ref, course, q, selected, chat.slice(-11), (t) => setBubble(bot, t));
        setBubble(bot, answer);
        chat.push({ role: "assistant", text: answer });
        renderMath(bot);
      } catch (e) {
        chat.pop();
        const code = e && e.code;
        if (code === "not_granted") { box.hidden = true; return; }
        setBubble(bot, code === "rate_limited" ? "Lots of students are asking right now. Try again in a minute." : "The tutor couldn't answer just now. Try again in a moment.");
        bot.classList.add("err");
      } finally {
        bot.classList.remove("pending");
        busy = false; send.disabled = false;
        bot.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }

    form.addEventListener("submit", (ev) => { ev.preventDefault(); ask(input.value); });
    box.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => ask(c.textContent)));
  }

  // How other students answered (sample numbers until real answers are collected).
  function crowdFor(q) {
    const r = seeded("crowd" + q.prompt);
    const total = 60 + Math.floor(r() * 240);
    const right = 0.42 + r() * 0.33;
    if (isFree(q)) {
      const keys = Object.keys(q.mistakes || {});
      const wrong = {}; let left = 1 - right;
      keys.forEach((k, i) => { const v = i === keys.length - 1 ? left * 0.8 : left * (0.35 + r() * 0.3); wrong[k] = v; left -= v; });
      return { total, right, wrong };
    }
    const shares = q.choices.map(() => 0); shares[q.answer] = right;
    const others = q.choices.map((_, i) => i).filter((i) => i !== q.answer);
    const w = others.map((i) => (q.mistakes && q.mistakes[i] ? 1.6 : 0.5) * (0.4 + r()));
    const sum = w.reduce((a, b) => a + b, 0);
    others.forEach((i, k) => { shares[i] = (1 - right) * w[k] / sum; });
    return { total, shares };
  }
  const pctTxt = (x) => Math.round(x * 100) + "%";

  // Renders one question into `box`. opts: { q, qid, source, course, title, persist, onAnswered, onNext, inTopic }
  function mountQuestion(box, opts) {
    const { qid, source, course } = opts;
    // Optional multiple-choice practice: built from the correct answer and the common wrong answers.
    const mcMode = settings.get("format") === "mc";
    const q = mcMode ? asMC(opts.q) : opts.q;
    box._mf = null;
    const ref = opts.ref || qid;
    let picked = null;
    stopPlayer();
    const free = isFree(q);
    const T = window.IVY_TUTOR;
    const fid = "fa-" + Math.random().toString(36).slice(2, 8);
    const hintSteps = free ? stepsFor(q).slice(0, -1) : [];
    let hintsUsed = 0;
    let saved = opts.persist === false || opts.retry ? null : progress.get(qid);
    if (saved && (free ? saved.answer == null : saved.selected == null)) saved = null;   // answered in the other format
    box.innerHTML = `
      <h${opts.hLevel || 1} class="q-title">${esc(opts.title)}</h${opts.hLevel || 1}>
      <p class="q-source">${esc(source)}${isFree(q) ? ' <span class="q-badge">Free response</span>' : ""}</p>
      ${mcMode && !free ? `<p class="mc-note">${ICONS.shield}<span><strong>Multiple choice practice.</strong> Ivy Tech exams are usually free response, so practice typing your answers too before the exam. <button type="button" class="linkish mc-off">Switch to free response</button></span></p>` : ""}
      <div class="q-prompt">${q.prompt}</div>
      ${free ? `
      <form class="free" autocomplete="off">
        <label class="free-label" for="${fid}">Your final answer</label>
        <div class="free-row">
          <input id="${fid}" class="free-input" name="answer" spellcheck="false" autocapitalize="off" placeholder="${esc(q.placeholder || "e.g. 3/4, -2.5 or 2, 5")}" />
          ${q.unit ? `<span class="free-unit">${esc(q.unit)}</span>` : ""}
        </div>
        <div class="mathbar" role="toolbar" aria-label="Math symbols" aria-controls="${fid}">
          ${MATH_KEYS.map(([k, label, , , name]) => `<button type="button" class="mk" data-k="${k}" aria-label="${name}" title="${name}">${label}</button>`).join("")}
        </div>
        <p class="free-preview" aria-live="polite" hidden><span class="muted">Reads as</span> <span class="fp-math"></span></p>
        <p class="free-tip muted">Work it out on paper like on the exam, then type only the final answer. Use the math bar for fractions, exponents and roots, or type them: 3/4, x^2, sqrt(5).</p>
        <p class="free-key" hidden></p>
      </form>
      <ol class="hints" hidden></ol>` : `
      <div class="choices">
        ${q.choices.map((c, i) => `
          <button class="choice" data-i="${i}">
            <span class="letter">${LETTERS[i]}</span><span class="choice-text">${c}</span>
          </button>`).join("")}
      </div>`}
      <div class="actions">
        <button class="btn ghost reveal">${ICONS.play} Show ${free ? "Solution" : "Explanation"}</button>
        ${free && hintSteps.length && settings.get("hints") ? `<button class="btn ghost hint-btn">${ICONS.question} Get a hint</button>` : ""}
        <button class="btn dark submit" disabled>${free ? "Check answer" : "Submit"}</button>
      </div>
      <div class="tutor" hidden aria-live="polite"></div>`;

    const choiceEls = box.querySelectorAll(".choice");
    const reveal = box.querySelector(".reveal");
    const tutor = box.querySelector(".tutor");
    const n = topicCount(course, q.topic);
    const topicLink = opts.inTopic || n < 2 ? "" :
      `<a class="btn brand-btn" href="#topic-${course.id}--${slug(q.topic)}">Practice ${esc(q.topic)} (${n} questions)</a>`;
    const nextBtn = opts.onNext ? `<button class="btn ghost next-q">Next question ${ICONS.right}</button>` : "";

    function showTutor(kind, selected) {
      let head = "";
      if (kind === "wrong") {
        const why = !settings.get("why") ? null : free ? T.mistakeFor(q, selected) : q.mistakes && q.mistakes[selected];
        const label = free ? `Where ${esc(selected)} comes from:` : `Why ${LETTERS[selected]} is tempting:`;
        head = `
          <div class="tutor-head bad">
            <img class="tutor-avatar" src="${CAMPUS.head}" width="160" height="160" alt="" />
            <h${(opts.hLevel || 1) + 1}>Not quite. Let’s fix it.</h${(opts.hLevel || 1) + 1}>
            <p>${why ? `<strong>${label}</strong> ${why}` : free ? "Go through the steps below and find the first one where your work is different." : "Watch the explanation, then compare it with how you solved it."}</p>
          </div>`;
      } else if (kind === "right") {
        head = `
          <div class="tutor-head good">
            <img class="tutor-avatar" src="${CAMPUS.head}" width="160" height="160" alt="" />
            <h${(opts.hLevel || 1) + 1}>Correct!</h${(opts.hLevel || 1) + 1}>
            <p>${free && hintsUsed ? `You used ${hintsUsed} hint${hintsUsed > 1 ? "s" : ""}. Try the next one in this topic without hints.` : "Check that your method matches, so you can do it again on the exam."}</p>
          </div>`;
      }
      const tip = kind === "wrong" && (reviewStore.all()[qid] || {}).tip;
      tutor.innerHTML = `
        ${head}
        ${tip ? `<p class="inst-tip">${ICONS.people}<span><strong>Tip from your instructor:</strong> ${esc(tip)}</span></p>` : ""}
        ${playerHTML(q, course)}
        <details class="written" ${kind === "peek" ? "open" : ""}>
          <summary>Written solution</summary>
          <p>${answerLine(q)}</p>
          <div>${q.solution}</div>
        </details>
        ${askHTML(kind)}
        <div class="tutor-actions">${kind === "wrong" ? topicLink : ""}${nextBtn}</div>`;
      tutor.hidden = false;
      wireAsk(tutor, { ref, course, q, selected: kind === "peek" ? null : selected });
      const nb = tutor.querySelector(".next-q");
      if (nb) nb.addEventListener("click", opts.onNext);
      renderMath(tutor);
      wirePlayer(tutor, kind === "wrong" && settings.get("autoplay") && !matchMedia("(prefers-reduced-motion: reduce)").matches);
      reveal.hidden = true;
    }

    const submit = box.querySelector(".submit");
    function mark(selected, fresh, ok) {
      if (free) {
        const inp = box.querySelector(".free-input");
        inp.value = selected; inp.disabled = true;
        inp.classList.add(ok ? "is-correct" : "is-wrong");
        if (box._mf) { box._mf.readOnly = true; box._mf.classList.add(ok ? "is-correct" : "is-wrong"); }
        if (!ok) { const k = box.querySelector(".free-key"); k.innerHTML = answerLine(q); k.hidden = false; }
        const hb = box.querySelector(".hint-btn"); if (hb) hb.hidden = true;
      } else {
        choiceEls.forEach((el, i) => {
          el.disabled = true;
          el.classList.remove("picked");
          if (i === q.answer) el.classList.add("is-correct");
          else if (i === selected) el.classList.add("is-wrong");
        });
      }
      const crowd = crowdFor(q);
      const showCrowd = settings.get("crowd");
      let crowdText;
      if (free) {
        const key = window.IVY_TUTOR.mistakeKey(q, selected, Object.keys(crowd.wrong));
        crowdText = ok
          ? `<strong>${pctTxt(crowd.right)}</strong> of students got this right.`
          : key != null
            ? `<strong>${pctTxt(crowd.wrong[key])}</strong> of students also answered ${esc(selected)}. It's a common mistake. <strong>${pctTxt(crowd.right)}</strong> got it right.`
            : `Few students answered ${esc(selected)}. <strong>${pctTxt(crowd.right)}</strong> got it right.`;
      } else {
        if (showCrowd) choiceEls.forEach((el, i) => {
          el.style.setProperty("--share", pctTxt(crowd.shares[i]));
          el.classList.add("has-share");
          const sp = document.createElement("span"); sp.className = "share"; sp.textContent = pctTxt(crowd.shares[i]);
          el.appendChild(sp);
        });
        crowdText = selected === q.answer
          ? `<strong>${pctTxt(crowd.shares[selected])}</strong> of students chose the same answer as you.`
          : `<strong>${pctTxt(crowd.shares[selected])}</strong> of students also chose ${LETTERS[selected]}. <strong>${pctTxt(crowd.shares[q.answer])}</strong> got it right.`;
      }
      let cl = box.querySelector(".crowd-line");
      if (!showCrowd) { if (cl) cl.remove(); cl = null; }
      else if (!cl) { cl = document.createElement("p"); cl.className = "crowd-line"; box.querySelector(".actions").before(cl); }
      if (cl) cl.innerHTML = `${ICONS.people} ${crowdText} <span class="muted">${crowd.total} answers · sample numbers</span>`;
      submit.disabled = true;
      submit.textContent = ok ? "Correct" : "Incorrect";
      submit.hidden = true;   // the result box below says it; a green "Incorrect" button only confused
      showTutor(ok ? "right" : "wrong", selected);
      if (fresh && !ok) tutor.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    // Saved answers keep the result they got (old saves without `correct` are graded again).
    if (saved) mark(free ? saved.answer || "" : saved.selected, false,
      typeof saved.correct === "boolean" ? saved.correct : free ? T.grade(q, saved.answer || "") : saved.selected === q.answer);
    const off = box.querySelector(".mc-off");
    if (off) off.addEventListener("click", () => {
      settings.set("format", "free");
      document.querySelectorAll("[data-fmt]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.fmt === "free")));
      mountQuestion(box, opts);
    });

    let grading = false;
    const record = async () => {
      if (grading) return;
      let ok, reason = null;
      const answer = picked;
      if (free) {
        grading = true; submit.disabled = true;
        const latex = box.querySelector(".free-input").dataset.latex;
        // Usually loaded by now; don't keep the student waiting on a slow network.
        const mod = await Promise.race([loadAnswerCheck(), new Promise((r) => setTimeout(() => r(null), 3000))]);
        const g = gradeFree(q, answer, latex, mod);
        grading = false;
        const left = !submit.isConnected;   // moved to another question while this one was being checked
        if (left && g.unreadable) return;
        if (left) { save(answer, g.correct, g.reason); return; }
        if (g.unreadable) { showNote(mod.messageFor(g.reason)); submit.disabled = false; return; }
        ok = g.correct; reason = g.reason;
        if (!ok && mod) showNote(mod.messageFor(reason));   // "Don't forget + C.", "Give the exact value."
      } else ok = answer === q.answer;
      mark(answer, true, ok);
      save(answer, ok, reason);
    };
    function save(answer, ok, reason) {
      // `reason` is optional: saves from before it existed still load.
      if (opts.persist !== false) progress.set(qid, free ? { answer, correct: ok, hints: hintsUsed, ...(reason ? { reason } : {}) } : { selected: answer, correct: ok });
      if (opts.onAnswered) opts.onAnswered();
    }

    if (free) {
      const inp = box.querySelector(".free-input");
      const prev = box.querySelector(".free-preview"), prevMath = prev.querySelector(".fp-math");
      let prevTimer = null;
      const onType = () => {
        picked = inp.value.trim().slice(0, 120); submit.disabled = !picked;
        const um = box.querySelector(".free-note"); if (um && !inp.disabled) um.remove();
        clearTimeout(prevTimer);
        prevTimer = setTimeout(() => {
          if (!prev.isConnected) return;   // MathLive replaced the preview; nothing to typeset
          const tex = picked ? mathToTex(picked) : "";
          prev.hidden = !tex;
          if (tex) { prevMath.textContent = `$${tex}$`; renderMath(prevMath); }
        }, 120);
      };
      inp.addEventListener("input", () => { delete inp.dataset.latex; onType(); });
      if (opts.typed && !saved) { inp.value = opts.typed.value; if (opts.typed.latex) inp.dataset.latex = opts.typed.latex; onType(); }
      enhanceMathInput(box, inp, onType);
      if (!saved) loadAnswerCheck();
      box.querySelectorAll(".mk").forEach((b) => {
        b.addEventListener("mousedown", (ev) => ev.preventDefault());
        b.addEventListener("click", () => { if (inp.disabled) return; insertMath(inp, b.dataset.k); onType(); });
      });
      box.querySelector(".free").addEventListener("submit", (ev) => { ev.preventDefault(); if (picked) record(); });
      const hb = box.querySelector(".hint-btn");
      const list = box.querySelector(".hints");
      if (hb) hb.addEventListener("click", () => {
        if (hintsUsed >= hintSteps.length) return;
        const li = document.createElement("li");
        li.innerHTML = `<span class="hint-tag">Hint ${hintsUsed + 1}</span> ${hintSteps[hintsUsed]}`;
        list.appendChild(li); list.hidden = false; hintsUsed++;
        renderMath(li);
        hb.innerHTML = hintsUsed < hintSteps.length ? `${ICONS.question} Next hint (${hintSteps.length - hintsUsed} left)` : "No more hints";
        hb.disabled = hintsUsed >= hintSteps.length;
      });
    } else {
      choiceEls.forEach((el) =>
        el.addEventListener("click", () => {
          picked = Number(el.dataset.i);
          choiceEls.forEach((c) => c.classList.toggle("picked", c === el));
          submit.disabled = false;
        })
      );
    }
    // A short line under the answer box; the wording comes from REASON_MESSAGES in js/answer-check.js.
    function showNote(text) {
      if (!text) return;
      let um = box.querySelector(".free-note");
      if (!um) { um = document.createElement("p"); um.className = "free-tip free-note"; um.setAttribute("role", "alert"); box.querySelector(".free-tip").before(um); }
      um.textContent = text;
    }
    if (free && saved && !saved.correct && saved.reason) loadAnswerCheck().then((m) => m && showNote(m.messageFor(saved.reason)));
    submit.addEventListener("click", () => { if (picked !== null && picked !== "") record(); });
    reveal.addEventListener("click", () => showTutor("peek"));
    box._submit = () => { if (!submit.disabled) submit.click(); };
    box._choose = free ? null : (i) => { const b = choiceEls[i]; if (b && !b.disabled) b.click(); };
    renderMath(box);
  }

  // ---------- views ----------
  function homeView() {
    const demoCourse = findCourse(DEMO.courseId);
    const demoExam = demoCourse && demoCourse.exams.find((e) => e.id === DEMO.examId);
    const demoQ = demoExam && demoExam.questions[DEMO.index];


    app.innerHTML = `
      <section class="hero hero-live">
        <div class="hero-text">
          <h1>Not an exam bank. A tutor that uses exams as practice.</h1>
          <p>Every question comes with a step-by-step explanation from Ivy Tech students who already passed the class. Miss one and the explanation starts right away, then you practice that topic until you get it right.</p>
          <div class="cta">
            <a class="btn dark" href="#courses">Browse courses</a>
            <a class="btn ghost" href="#instructors">For instructors</a>
          </div>
          <p class="hero-note">Free for Ivy Tech students. No account needed.</p>
          <p class="hero-note demo-note">This is a demo. The questions are samples until instructors approve real exams.</p>
        </div>
        ${demoQ ? `
        <div class="demo-wrap">
          <img class="demo-peek" src="${CAMPUS.head}" width="160" height="160" alt="" fetchpriority="high" />
          <div class="panel demo" id="try">
            <div class="demo-tabs" role="tablist" aria-label="Question type">
              <button role="tab" class="demo-tab" data-k="free" aria-selected="true">College Algebra</button>
              <button role="tab" class="demo-tab" data-k="calc" aria-selected="false">Calculus</button>
            </div>
            <p class="demo-hint" id="demo-hint"></p>
            <div id="demo-q"></div>
            <div class="demo-foot"><button class="btn ghost" id="demo-reset">Start over</button></div>
          </div>
        </div>` : HERO_ART}
      </section>

      <section class="wrap how-wrap">
        <h2 class="section-h">How it works</h2>
        <p class="section-sub">Practice, see why you missed it, then practice that topic again.</p>
        <ol class="how-line">
          <li>
            <span class="how-num">1</span>
            <div class="how-vis" aria-hidden="true">
              <div class="hv-q"><span class="hv-tag">MATH 136 · Exam 3</span><span class="hv-text">Find f′(2) if f(x) = x³ − 4x</span><span class="hv-input">8<i></i></span></div>
            </div>
            <h3>Practice real exam questions</h3>
            <p>From past exams that instructors approve, by course and by topic.</p>
          </li>
          <li>
            <span class="how-num">2</span>
            <div class="how-vis" aria-hidden="true">
              <div class="hv-miss"><span class="hv-bad">${ICONS.x} 12 is not right</span><span class="hv-why"><b>Likely mistake:</b> you used 3x² and forgot the −4.</span><span class="hv-steps"><i class="on"></i><i class="on"></i><i></i></span></div>
            </div>
            <h3>Miss one, see why</h3>
            <p>The explanation starts the moment you get it wrong, with the mistake you probably made.</p>
          </li>
          <li>
            <span class="how-num">3</span>
            <div class="how-vis" aria-hidden="true">
              <div class="hv-topics">
                <span><em>Derivatives</em><b style="--w:86%"></b></span>
                <span><em>Chain Rule</em><b class="weak" style="--w:42%"></b></span>
                <span><em>Limits</em><b style="--w:71%"></b></span>
              </div>
            </div>
            <h3>Master the topic</h3>
            <p>Ivy Exams sends you to more questions on that topic and tracks what’s left to review.</p>
          </li>
        </ol>
        <div class="how-cta"><a class="btn brand-btn" href="#courses">Start practicing</a><a class="btn ghost" href="#try">Try a question first</a></div>
      </section>

      <section class="wrap why-pdf">
        <h2 class="section-h left">Why not just study a past exam PDF?</h2>
        <p>A PDF shows you what was on the test, and maybe an answer key. When you get a question wrong here, you see the step where most students slip, and the explanation picks up from your answer.</p>
        <p>Then Ivy Exams gives you more questions on that topic and keeps a list of what you still need to review. Only exams that an instructor approves for practice are published.</p>
      </section>

      <section class="wrap team-wrap">
        <img class="team-mascot" src="${HERO_IMAGE}" width="723" height="900" loading="lazy" alt="${esc(CAMPUS.alt)}" />
        <div>
          <h2 class="section-h left">Who writes the explanations</h2>
          <p class="section-sub left">Ivy Exams is run by Ivy Tech students. Each course has its own team.</p>
          <ul class="team-list">
            <li>${ICONS.video}<div><h3>Explainers</h3><p>Students who already passed the course will record a short video for each question. Until then, you get the written steps.</p></div></li>
            <li>${ICONS.shield}<div><h3>Reviewers</h3><p>A second team member will check each explanation before it is published.</p></div></li>
            <li>${ICONS.people}<div><h3>Instructors</h3><p>We only publish exams that instructors approve, and they can ask for changes at any time.</p></div></li>
          </ul>
          <a class="btn ghost" href="#about">Join the content team</a>
        </div>
      </section>

      <section class="wrap camp-strip">
        <div><h2 class="section-h left">Lafayette is first. Other campuses will follow.</h2>
          <p class="section-sub left">Each Ivy Tech campus gets its own student team and its own mascot.</p></div>
        <div class="camp-chips">
          <a class="pill solid" href="#campuses">Lafayette · Live</a>
          ${["Indianapolis", "Fort Wayne", "Bloomington", "Evansville", "South Bend", "Kokomo"].map((c) => `<span class="pill">${c} · Soon</span>`).join("")}
          <a class="btn ghost sm" href="#campuses">See all campuses</a>
        </div>
      </section>

      <section class="wrap">
        <div class="promo">
          <div class="promo-badge">${ICONS.shield}</div>
          <div>
            <h2>For instructors</h2>
            <ul class="ticks">
              <li>${ICONS.check}Only exams you approve, never exams still in use this term</li>
              <li>${ICONS.check}Explanations teach the method, not just the answer</li>
              <li>${ICONS.check}You can request edits or removal at any time</li>
            </ul>
            <a class="btn brand-btn" href="#instructors">See how we work with instructors</a>
          </div>
        </div>
      </section>`;

    if (demoQ) {
      const box = document.getElementById("demo-q");
      const hint = document.getElementById("demo-hint");
      const HINTS = {
        calc: "Answers can be expressions. Use the math bar for exponents, fractions and roots, or just type them.",
        free: "Like a real Ivy Tech exam: solve it on paper, then type your final answer. Try a wrong one, or ask for a hint.",
      };
      let kind = "free";
      const mountDemo = () => {
        const d = kind === "free" ? DEMO_FREE : DEMO;
        const c = findCourse(d.courseId);
        const e = c && c.exams.find((x) => x.id === d.examId);
        const q = e && e.questions[d.index];
        if (!q) return;
        hint.textContent = HINTS[kind];
        mountQuestion(box, {
          q, qid: "demo", ref: `${d.courseId}/${d.examId}/${d.index}`, source: `${c.code}, ${e.term} ${e.name}`, course: c,
          title: "Sample question", hLevel: 2, persist: false,
        });
      };
      document.querySelectorAll(".demo-tab").forEach((t) => t.addEventListener("click", () => {
        kind = t.dataset.k;
        document.querySelectorAll(".demo-tab").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
        mountDemo();
      }));
      mountDemo();
      document.getElementById("demo-reset").addEventListener("click", mountDemo);
    }
  }

  // Line art behind each course tile, by subject (drawn in a darker shade of the tile color).
  function tileArt(c, k) {
    const math = [
      '<path d="M0 150 C 60 40, 120 40, 160 120 S 260 220, 320 90"/><path d="M60 0V250M0 170H320"/>',
      '<path d="M0 200 Q 160 -80 320 200"/><path d="M160 0V250M0 190H320"/>',
      '<circle cx="160" cy="125" r="85"/><path d="M160 0V250M0 125H320"/>',
      '<path d="M20 220 L300 30"/><path d="M40 0V250M0 200H320"/><circle cx="210" cy="90" r="10"/><circle cx="120" cy="150" r="10"/>',
    ];
    const chem = '<path d="M160 40 l70 40 v80 l-70 40 l-70 -40 v-80z"/><circle cx="160" cy="120" r="34"/><ellipse cx="60" cy="200" rx="50" ry="18" transform="rotate(-25 60 200)"/><circle cx="60" cy="200" r="7"/>';
    const phys = '<path d="M10 230 Q 160 -60 310 230"/><path d="M40 210 l60 -60m0 0h-24m24 0v24"/><circle cx="160" cy="85" r="12"/><path d="M0 238H320"/>';
    const d = c.department === "Chemistry" ? chem : c.department === "Physics" ? phys : math[k % math.length];
    return `<svg class="tile-art" viewBox="0 0 320 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${d}</svg>`;
  }

  function coursesView() {
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "Courses" }], "Courses")}
      <section class="wrap">
        <label class="searchbar">${ICONS.search}<input id="search" name="q" type="search" placeholder="Search courses, e.g. MATH 211…" aria-label="Search courses" autocomplete="off" spellcheck="false" /></label>
        <div id="course-list"></div>
      </section>`;
    const list = document.getElementById("course-list");
    const draw = (q) => {
      const term = q.trim().toLowerCase().replace(/\s/g, "");
      const matches = DATA.courses.filter((c) => !term || `${c.code}${c.name}`.toLowerCase().replace(/\s/g, "").includes(term));
      if (!matches.length) { list.innerHTML = `<p class="muted center">No courses match “${esc(q)}”.</p>`; return; }
      const depts = [...new Set(matches.map((c) => c.department || "Courses"))];
      list.innerHTML = depts.map((d) => `
        <h2 class="dept">${esc(d)}</h2>
        <div class="ccards">
          ${matches.filter((c) => (c.department || "Courses") === d).map((c) => {
            const nq = c.exams.reduce((a, e) => a + e.questions.length, 0);
            return `
            <article class="ccard">
              <p class="ccard-code">${esc(c.code)}</p>
              <h3><a href="#exams-${c.id}">${esc(c.name)}</a></h3>
              <p class="ccard-meta">${c.exams.length} exam${c.exams.length === 1 ? "" : "s"} · ${nq} questions · ${c.topics.length} topics</p>
              <p class="ccard-links"><a href="#exams-${c.id}">By exam</a><a href="#topics-${c.id}">By topic</a></p>
            </article>`;
          }).join("")}
        </div>`).join("");
    };
    draw("");
    document.getElementById("search").addEventListener("input", (e) => draw(e.target.value));
  }

  function row(href, title, done, total) {
    return `
      <a class="row${done === total && total ? " complete" : ""}" href="${href}">
        <span class="row-title">${esc(title)}</span>
        <span class="row-count">${done} of ${total} done</span>
        <span class="row-go" aria-hidden="true">${ICONS.right}</span>
      </a>`;
  }

  // Topics this student missed, most-missed first.
  function weakTopics(course) {
    const all = progress.all();
    const miss = {};
    let answered = 0;
    course.exams.forEach((e) => e.questions.forEach((q, i) => {
      const st = all[`${course.id}/${e.id}/${i}`];
      if (!st) return;
      answered++;
      if (!st.correct) miss[q.topic] = (miss[q.topic] || 0) + 1;
    }));
    return { answered, list: Object.entries(miss).sort((a, b) => b[1] - a[1]) };
  }

  function courseView(course, mode) {
    const answered = progress.all();
    const head = pageHead(
      [{ label: "Home", href: "#home" }, { label: "Courses", href: "#courses" }, { label: course.code, href: `#exams-${course.id}` }, { label: mode === "exams" ? "Exams" : "Topics" }],
      course.code, course.name);
    const tabs = `
      <div class="tabs">
        <a class="${mode === "exams" ? "on" : ""}" href="#exams-${course.id}">Study by exam</a>
        <a class="${mode === "topics" ? "on" : ""}" href="#topics-${course.id}">Study by topic</a>
      </div>`;

    const weak = weakTopics(course);
    const coach = `
      <div class="coach">
        <div class="coach-icon">${ICONS.target}</div>
        <div class="coach-body">
          <h2>Your next step</h2>
          ${weak.list.length
            ? `<p>Based on the questions you missed, review these topics first, or retry every question you got wrong.</p>
               <div class="coach-chips">${weak.list.map(([t, n]) =>
                 `<a href="#topic-${course.id}--${slug(t)}">${esc(t)} <span>${n} missed</span></a>`).join("")}</div>
               <a class="btn dark" href="#review-${course.id}">${ICONS.target} ${(() => { const k = weak.list.reduce((t, [, n]) => t + n, 0); return k === 1 ? "Retry your missed question" : `Review your ${k} mistakes`; })()}</a>`
            : weak.answered
              ? `<p>No missed questions so far in ${esc(course.code)}. Keep going with a new exam.</p>`
              : `<p>Answer a few questions and Ivy Exams will tell you which topics to review. Every question comes with a step-by-step explanation.</p>`}
        </div>
      </div>`;

    let body;
    if (mode === "exams") {
      const kinds = [...new Set(course.exams.map((e) => e.name))];
      body = kinds.map((k) => `
        <h2 class="group">${esc(k)}</h2>
        <div class="rows">
          ${course.exams.filter((e) => e.name === k).map((e) => {
            const done = e.questions.filter((_, i) => answered[`${course.id}/${e.id}/${i}`]).length;
            return row(`#exam-${course.id}--${e.id}`, e.term, done, e.questions.length);
          }).join("")}
        </div>`).join("");
    } else {
      body = `
        <h2 class="group">All topics</h2>
        <div class="rows">
          ${course.topics.map((t) => {
            let total = 0, done = 0;
            course.exams.forEach((e) => e.questions.forEach((q, i) => {
              if (q.topic === t) { total++; if (answered[`${course.id}/${e.id}/${i}`]) done++; }
            }));
            return total ? row(`#topic-${course.id}--${slug(t)}`, t, done, total) : "";
          }).join("")}
        </div>`;
    }
    app.innerHTML = `${head}<section class="wrap narrow">${coach}${tabs}${body}</section>`;
  }

  // questions: [{q, qid, source}]
  function orderQuestions(list, how) {
    const all = progress.all();
    const items = list.map((it, i) => ({ ...it, n: it.n || i + 1 }));
    const rank = {
      incorrect: (it) => { const st = all[it.qid]; return st ? (st.correct ? 1 : 0) : 2; },
      unattempted: (it) => (all[it.qid] && all[it.qid].tries) || 0,
      easiest: (it) => -crowdFor(it.q).right,
    }[how];
    return rank ? items.map((it, i) => [it, rank(it), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]) : items;
  }

  function practiceView(course, backHref, questions, inTopic, retry, note, keep) {
    let showTopics = settings.get("topics");
    questions = orderQuestions(questions, settings.get("order"));
    let idx = keep ? Math.max(0, questions.findIndex((it) => it.qid === keep.qid)) : 0;
    let typed = keep && keep.typed;
    study = { refresh() {
      const inp = document.querySelector("#question .free-input");
      const now = inp && !inp.disabled && inp.value ? { value: inp.value, latex: inp.dataset.latex } : null;
      stopPlayer();
      practiceView(course, backHref, questions.slice().sort((a, b) => a.n - b.n), inTopic, retry, note, { qid: questions[idx].qid, typed: now });
    } };

    app.innerHTML = `
      <section class="study">
        <aside class="panel side">
          <a class="goback" href="${backHref}">${ICONS.back}<span>Go back</span></a>
          ${retry ? `<p class="review-note">${ICONS.target} Reviewing your mistakes. Get them right and they leave this list.</p>` : ""}${note || ""}
          <label class="switch"><input id="show-topics" type="checkbox" ${showTopics ? "checked" : ""} /><span class="track"></span>Show topics</label>
          <div class="fmt" role="radiogroup" aria-label="Answer format">
            <button type="button" role="radio" data-fmt="free" aria-checked="${settings.get("format") !== "mc"}">Free response</button>
            <button type="button" role="radio" data-fmt="mc" aria-checked="${settings.get("format") === "mc"}">Multiple choice</button>
          </div>
          <p class="fmt-note">Ivy Tech exams are usually free response. Multiple choice is fine for a quick review.</p>
          <div id="qlist" class="qlist"></div>
        </aside>
        <div class="panel main">
          <div class="qbar">
            <button id="prev" class="round" aria-label="Previous question">${ICONS.left}</button>
            <div class="meter"><div id="meter-fill"></div></div>
            <button id="next" class="round" aria-label="Next question">${ICONS.right}</button>
          </div>
          <div id="question"></div>
        </div>
      </section>`;

    const qlist = document.getElementById("qlist");
    const qbox = document.getElementById("question");

    function drawList() {
      if (!qlist.isConnected) return;
      const all = progress.all();
      qlist.innerHTML = questions.map((item, i) => {
        const st = all[item.qid];
        const dot = st ? (st.correct ? "good" : "bad") : "";
        return `
          <button class="qitem ${i === idx ? "active" : ""}" data-i="${i}">
            <span class="qitem-top">Question ${item.n} <i class="dot ${dot}"></i></span>
            ${showTopics ? `<span class="qtag">${esc(item.q.topic)}</span>` : ""}
          </button>`;
      }).join("");
      const done = questions.filter((it) => all[it.qid]).length;
      document.getElementById("meter-fill").style.transform = `scaleX(${done / questions.length})`;
    }

    function drawQuestion() {
      const item = questions[idx];
      mountQuestion(qbox, {
        ...item, course, inTopic, retry, typed, title: `Question ${item.n}`,
        onAnswered: drawList,
        onNext: idx < questions.length - 1 ? () => go(idx + 1) : null,
      });
      typed = null;
      document.getElementById("prev").disabled = idx === 0;
      document.getElementById("next").disabled = idx === questions.length - 1;
    }

    function go(i) {
      idx = i;
      drawList();
      drawQuestion();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    qlist.addEventListener("click", (e) => {
      const b = e.target.closest(".qitem");
      if (b) go(Number(b.dataset.i));
    });
    document.getElementById("show-topics").addEventListener("change", (e) => { showTopics = e.target.checked; drawList(); });
    app.querySelectorAll("[data-fmt]").forEach((b) => b.addEventListener("click", () => {
      settings.set("format", b.dataset.fmt);
      app.querySelectorAll("[data-fmt]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      drawQuestion();
    }));
    document.getElementById("prev").addEventListener("click", () => idx > 0 && go(idx - 1));
    document.getElementById("next").addEventListener("click", () => idx < questions.length - 1 && go(idx + 1));

    // keyboard: arrows to navigate, A-E to pick, Enter to submit
    document.onkeydown = (e) => {
      if (!settings.get("keys") || document.querySelector(".modal-back") || /^(INPUT|TEXTAREA|SELECT|MATH-FIELD)$/.test(e.target.tagName) || e.target.isContentEditable || e.target.tagName === "SUMMARY" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" && idx < questions.length - 1) go(idx + 1);
      else if (e.key === "ArrowLeft" && idx > 0) go(idx - 1);
      else if (e.key === "Enter") {
        // Enter on a focused button or link presses it; on the choice already picked, it submits.
        const b = e.target.closest("button, a");
        if (b && !b.classList.contains("picked")) return;
        e.preventDefault(); qbox._submit && qbox._submit();
      }
      else if (e.key.length === 1) {
        const i = LETTERS.indexOf(e.key.toUpperCase());
        if (i >= 0 && qbox._choose) qbox._choose(i);
      }
    };

    drawList();
    drawQuestion();
  }

  function instructorsView() {
    const commit = [
      ["Only exams you approve", "We publish an exam only after the instructor who wrote it says yes. Nothing is posted from a photo or a shared file."],
      ["Never current exams", "Nothing from an exam that is still in use this term. You decide which past exams are safe to share."],
      ["You stay in control", "Ask us to edit or remove any question and we take it down. You can also review explanations before they go live."],
      ["Method over answers", "Every explanation walks through the reasoning step by step. The goal is that students can solve the next problem on their own."],
      ["Credit where it's due", "Each exam shows its course and term, and we credit instructors who want to be credited."],
    ];
    const gets = [
      ["A tutor that never closes", "Students get help at 11 PM the night before the exam, when office hours and the tutoring center are closed."],
      ["Fewer repeated questions", "Common mistakes are explained once, well, so office hours can go to the harder questions."],
      ["See where students struggle", "A report of the topics students miss most in your course and the wrong answers they give, so you can review them in class."],
      ["Approve every question", "A review screen where you approve, hide or comment on each question and explanation before students see it."],
      ["Works with IvyLearn", "Add practice sets to your IvyLearn modules today with a link. Once IT approves the Ivy Exams app, students open it from your course with no new account."],
      ["Ready for class on Monday", "A weekly brief with what to reteach, the wrong answer behind it, and a question ready to show on the projector."],
    ];
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "For instructors" }], "For instructors", "How Ivy Exams works with instructors.")}
      <section class="wrap narrow prose">
        <p class="lead">Ivy Exams is a free study tool run by Ivy Tech students. It uses past exams the way a tutor would: as practice. When a student misses a question, a step-by-step explanation from a student who already passed the course shows them how to solve it, and then they practice that topic until they can solve it alone.</p>

        <h2 class="section-h left">Our commitments to instructors</h2>
        <div class="commit">
          ${commit.map(([t, d], i) => `<div class="commit-card"><span class="how-num">${i + 1}</span><div><h3>${t}</h3><p>${d}</p></div></div>`).join("")}
        </div>

        <h2 class="section-h left">What it does for your students and for you</h2>
        <div class="team">
          ${gets.map(([t, d, soon]) => `<div class="team-card">${soon ? `<span class="soon">${soon}</span>` : ""}<h3>${t}</h3><p>${d}</p></div>`).join("")}
        </div>

        <div class="promo slim dash-promo">
          <div>
            <h2>See the Instructor View</h2>
            <p>Each instructor gets their own sign-in, with only their courses: the topics their students miss most, the most common wrong answers, and the screen where they approve each question. Students never need an account.</p>
            <a class="btn brand-btn" href="#dashboard-math136">Instructor sign-in</a>
          </div>
        </div>

        <h2 class="section-h left">How to share an exam</h2>
        <ol class="flow">
          <li><strong>Send us a past exam</strong> you are comfortable sharing, for example one from a previous term.</li>
          <li><strong>Our team explains every question</strong> with a written solution and a short video. You can review them first.</li>
          <li><strong>It goes live under your course.</strong> You can ask for changes or removal at any time.</li>
        </ol>

        <div class="promo slim">
          <div>
            <h2>Want to talk first?</h2>
            <p>We're happy to meet in office hours, show you the site, and answer any concern before you share anything.</p>
            <a class="btn brand-btn" href="#feedback">Contact the team</a>
          </div>
        </div>
      </section>`;
  }

  // ---------- site statistics (sample numbers until real answers are collected) ----------
  const fmtBig = (n) => n >= 1e6 ? (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n.toLocaleString();
  function siteStats() {
    const courses = DATA.courses.map((c) => {
      const st = sampleStats(c);
      const scale = 18 + Math.floor(seeded("scale" + c.id)() * 30);
      const subs = st.rows.reduce((a, x) => a + x.attempts, 0) * scale;
      const miss = st.rows.reduce((a, x) => a + x.missed, 0) * scale;
      return { c, subs, acc: 1 - miss / subs, hours: Math.round(subs * 1.6 / 60), questions: st.rows.length, exams: c.exams.length };
    });
    const subs = courses.reduce((a, x) => a + x.subs, 0);
    return {
      courses, subs,
      acc: courses.reduce((a, x) => a + x.acc * x.subs, 0) / subs,
      hours: courses.reduce((a, x) => a + x.hours, 0),
      questions: courses.reduce((a, x) => a + x.questions, 0),
      exams: courses.reduce((a, x) => a + x.exams, 0),
    };
  }
  // Daily submissions for the last 365 days: quiet weeks with spikes before exam weeks and finals.
  function dailySubmissions(total) {
    const r = seeded("daily"), days = 365, w = [];
    const end = new Date(); end.setHours(0, 0, 0, 0);
    for (let i = 0; i < days; i++) {
      const d = new Date(end); d.setDate(end.getDate() - (days - 1 - i));
      const m = d.getMonth(), dd = d.getDate();
      const summer = m >= 5 && m <= 7, breakWk = (m === 11 && dd > 18) || (m === 0 && dd < 10);
      let v = summer || breakWk ? 0.04 : 0.25 + r() * 0.25;
      const examish = [[1, 14], [2, 18], [3, 2], [3, 28], [4, 4], [8, 25], [9, 14], [10, 6], [11, 12]];
      for (const [em, ed] of examish) { const gap = (new Date(d.getFullYear(), em, ed) - d) / 864e5; if (gap >= 0 && gap < 5) v += (5 - gap) * (0.5 + r() * 0.5); }
      w.push({ d, v });
    }
    const sum = w.reduce((a, x) => a + x.v, 0);
    return w.map((x) => ({ d: x.d, v: Math.round(x.v / sum * total * 0.45) }));
  }

  // ---------- instructor dashboard (demo, sample numbers) ----------
  // Shows instructors what they get: where students struggle, the wrong answers they give, and a
  // review queue where they approve, hide or annotate each question. Numbers are generated, not real.
  function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  const reviewStore = {
    key: "ivy-exams-instructor-review",
    all() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; } },
    set(id, val) { const a = this.all(); a[id] = { ...(a[id] || {}), ...val }; try { localStorage.setItem(this.key, JSON.stringify(a)); } catch {} },
  };
  function sampleStats(course) {
    const rows = [];
    course.exams.forEach((e) => e.questions.forEach((q, i) => {
      const r = seeded(course.id + e.id + i + q.prompt);
      const attempts = 40 + Math.floor(r() * 140);
      const miss = 0.15 + r() * 0.55;
      const wrongKeys = Object.keys(q.mistakes || {});
      const topWrong = wrongKeys.length ? wrongKeys[Math.floor(r() * wrongKeys.length)] : null;
      const shown = topWrong == null ? null : isFree(q) ? window.IVY_TUTOR.pretty(topWrong) : `${LETTERS[topWrong]}) ${q.choices[topWrong]}`;
      rows.push({ id: `${course.id}/${e.id}/${i}`, q, exam: e, n: i + 1, attempts, missed: Math.round(attempts * miss), topWrong: shown, why: topWrong == null ? null : q.mistakes[topWrong], share: 0.35 + r() * 0.4 });
    }));
    const topics = course.topics.map((t) => {
      const qs = rows.filter((x) => x.q.topic === t);
      const att = qs.reduce((a, x) => a + x.attempts, 0), mis = qs.reduce((a, x) => a + x.missed, 0);
      return { topic: t, rate: att ? mis / att : 0, att, qs: qs.length };
    }).filter((t) => t.qs).sort((a, b) => b.rate - a.rate);
    const students = 30 + Math.floor(seeded(course.id)() * 60);
    return { rows, topics, students, attempts: rows.reduce((a, x) => a + x.attempts, 0) };
  }

  function statsView() {
    const S = siteStats();
    const daily = dailySubmissions(S.subs);
    const W = 1000, H = 320, pad = { l: 56, r: 12, t: 14, b: 40 };
    const max = Math.max(...daily.map((x) => x.v)) || 1;
    const nice = Math.ceil(max / 250) * 250;
    const X = (i) => pad.l + (i / (daily.length - 1)) * (W - pad.l - pad.r);
    const Y = (v) => H - pad.b - (v / nice) * (H - pad.t - pad.b);
    const line = daily.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x.v).toFixed(1)}`).join("");
    const area = `${line}L${X(daily.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z`;
    const grid = [0, 0.5, 1].map((f) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(nice * f)}" y2="${Y(nice * f)}" class="g"/><text x="${pad.l - 8}" y="${Y(nice * f) + 4}" text-anchor="end">${fmtBig(nice * f)}</text>`).join("");
    const months = daily.map((x, i) => [x, i]).filter(([x]) => x.d.getDate() === 1)
      .map(([x, i]) => `<line x1="${X(i)}" x2="${X(i)}" y1="${pad.t}" y2="${H - pad.b}" class="g v"/><text x="${X(i)}" y="${H - pad.b + 20}" text-anchor="middle">${x.d.toLocaleString("en-US", { month: "short" })}</text>`).join("");
    const cards = [
      ["Accuracy", pctTxt(S.acc), "c1"], ["Answers submitted", fmtBig(S.subs), "c2"], ["Time studied", fmtBig(S.hours) + " Hrs", "c3"],
      ["Questions", S.questions, "c4"], ["Exams", S.exams, "c5"], ["Courses", DATA.courses.length, "c6"],
    ];
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "Stats" }], "Stats", "How Ivy Tech students practice on Ivy Exams.")}
      <section class="wrap stats">
        <p class="dash-note">${ICONS.chart} Sample data for the demo. Real numbers appear once students start practicing.</p>
        <div class="kpis">${cards.map(([l, v, c]) => `<div class="kpi ${c}"><span>${l}</span><strong>${v}</strong></div>`).join("")}</div>
        <section class="dash-card">
          <h2>Answers submitted per day</h2>
          <p class="muted">The last 12 months. The spikes are the days before exams and finals.</p>
          <div class="chart-wrap" tabindex="0" role="region" aria-label="Answers per day chart, scrolls sideways"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart of answers submitted per day over the last year, peaking before exam weeks">
            ${grid}${months}<path d="${area}" class="area"/><path d="${line}" class="ln"/></svg></div>
        </section>
        <section class="dash-card">
          <h2>Course statistics</h2>
          <div class="tbl-wrap"><table class="ctable">
            <thead><tr>
              <th><button data-k="name">Course</button></th><th><button data-k="acc">Accuracy</button></th>
              <th><button data-k="subs">Answers</button></th><th><button data-k="hours">Time studied</button></th>
            </tr></thead><tbody></tbody></table></div>
        </section>
      </section>`;
    const tbody = app.querySelector(".ctable tbody");
    let key = "subs", dir = -1;
    const draw = () => {
      const rows = S.courses.slice().sort((a, b) => {
        const va = key === "name" ? a.c.code : a[key], vb = key === "name" ? b.c.code : b[key];
        return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
      });
      tbody.innerHTML = rows.map((x) => `<tr><td><a href="#exams-${x.c.id}">${esc(x.c.code)}</a> <span class="muted">${esc(x.c.name)}</span></td><td class="c1">${pctTxt(x.acc)}</td><td class="c2">${fmtBig(x.subs)}</td><td class="c3">${fmtBig(x.hours)} Hrs</td></tr>`).join("");
      app.querySelectorAll(".ctable th button").forEach((b) => b.closest("th").setAttribute("aria-sort", b.dataset.k === key ? (dir > 0 ? "ascending" : "descending") : "none"));
    };
    app.querySelectorAll(".ctable th button").forEach((b) => b.addEventListener("click", () => {
      if (key === b.dataset.k) dir = -dir; else { key = b.dataset.k; dir = key === "name" ? 1 : -1; }
      draw();
    }));
    draw();
  }

  function legalView() {
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "Terms and privacy" }], "Terms and privacy")}
      <section class="wrap narrow prose">
        <h2 class="section-h left">Privacy</h2>
        <p>Students don't create accounts. Your progress and settings are saved only in your own browser, and you can erase them from the About page.</p>
        <p>To show how other students answered and to help instructors see which topics are hard, the site counts answers per question without names, emails or anything that identifies you.</p>
        <p>When you use Ask the tutor, your question and the exam question are sent to an AI model (Claude, by Anthropic) to write the reply. Don't type personal information into it.</p>
        <p>Instructors sign in with their Ivy Tech email so they can review their own courses.</p>
        <h2 class="section-h left">Terms</h2>
        <p>Ivy Exams is a free study resource made by students. It only publishes exams that instructors approved for practice, and instructors can ask us to change or remove anything at any time.</p>
        <p>Use it to practice, not during a graded test or quiz. Explanations are written by students and the AI tutor can make mistakes; your instructor has the final word.</p>
        <p>Ivy Exams is not affiliated with or endorsed by Ivy Tech Community College.</p>
        <p class="muted">Draft for the demo. The final text should be reviewed before launch.</p>
      </section>`;
  }

  // ---------- settings window ----------
  function openSettings(applyTheme) {
    if (document.querySelector(".modal-back")) return;
    closeOverlays();
    const before = JSON.stringify({ ...settings.all(), theme: "" });
    const opener = document.activeElement;
    const ICON_SET = {
      general: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="9" cy="6" r="2.4" fill="var(--surface)" stroke="currentColor" stroke-width="2"/><circle cx="15" cy="12" r="2.4" fill="var(--surface)" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="18" r="2.4" fill="var(--surface)" stroke="currentColor" stroke-width="2"/></svg>',
      studying: ICONS.book, answers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M10 6h11M10 12h11M10 18h11M4 18h1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      keys: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 10h1M10 10h1M14 10h1M18 10h0M7 14h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    };
    const S = settings.all();
    const mini = (k) => `<span class="mini mini-${k}"><span class="mini-bar"></span><span class="mini-side"></span><span class="mini-main"><i></i><i class="on"></i><i></i></span></span>`;
    const themeCard = (k, label, icon) => `
      <button class="theme-card${S.theme === k ? " sel" : ""}" data-theme-v="${k}" aria-pressed="${S.theme === k}">
        ${mini(k)}<span class="theme-label">${icon}${label}</span></button>`;
    const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
    const laptop = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 19h20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const ORDERS = [
      ["default", "Default", "Keep questions in their original order."],
      ["incorrect", "Incorrect first", "Questions you last missed, then ones you got right, then new ones."],
      ["unattempted", "Unattempted first", "Questions you've tried the fewest times come first."],
      ["easiest", "Easiest first", "From the questions most students get right to the hardest."],
    ];
    const SAMPLE = [
      { n: 1, st: "good", tries: 1, ease: 3 }, { n: 2, st: "bad", tries: 2, ease: 1 }, { n: 3, st: "", tries: 0, ease: 2 },
      { n: 4, st: "bad", tries: 2, ease: 2 }, { n: 5, st: "", tries: 0, ease: 3 },
    ];
    const orderPreview = (how) => {
      const r = { incorrect: (x) => (x.st === "bad" ? 0 : x.st === "good" ? 1 : 2), unattempted: (x) => x.tries, easiest: (x) => -x.ease }[how];
      const list = r ? SAMPLE.map((x, i) => [x, r(x), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]) : SAMPLE;
      const label = { default: "Original order", incorrect: "Missed first", unattempted: "Fewest tries first", easiest: "Easiest first" }[how];
      return `<span class="op-pill">${label}</span><ul class="op-list">${list.map((x) => `
        <li><i class="op-box ${x.st}"></i><strong>Question ${x.n}</strong><span>${x.tries ? `${x.tries} ${x.tries > 1 ? "tries" : "try"}` : "new"}</span><span class="op-ease" aria-label="difficulty">${[1, 2, 3].map((k) => `<b class="${k <= 4 - x.ease ? "on" : ""}" style="height:${4 + k * 3}px"></b>`).join("")}</span></li>`).join("")}</ul>`;
    };
    const toggle = (k, title, desc) => `
      <label class="set-row"><span><strong>${title}</strong><span>${desc}</span></span>
        <span class="switch"><input type="checkbox" data-set="${k}" ${S[k] ? "checked" : ""} /><span class="track"></span></span></label>`;
    const PANES = {
      general: ["General", `
        <h3>Theme</h3><p class="set-sub">System follows your device's light or dark mode.</p>
        <div class="theme-cards">${themeCard("light", "Light", sun)}${themeCard("dark", "Dark", moon)}${themeCard("system", "System", laptop)}</div>
        <h3>Default question order</h3><p class="set-sub">How questions are sorted when you start studying an exam or topic.</p>
        <div class="order-box">
          <div class="order-opts">${ORDERS.map(([k, t, d]) => `<button class="order-opt${S.order === k ? " sel" : ""}" data-order="${k}" aria-pressed="${S.order === k}"><strong>${t}</strong><span>${d}</span></button>`).join("")}</div>
          <div class="order-prev" aria-hidden="true">${orderPreview(S.order)}</div>
        </div>`],
      studying: ["Studying", `
        <h3>While you study</h3><p class="set-sub">How explanations and help show up.</p>
        ${toggle("autoplay", "Play the explanation when you miss", "The step-by-step explanation starts on its own after a wrong answer.")}
        ${toggle("hints", "Show the “Get a hint” button", "On free-response questions, reveal the solution one step at a time.")}
        ${toggle("topics", "Show topics in the question list", "Each question in the sidebar shows its topic tag.")}`],
      answers: ["Answer choices", `
        <h3>Answer format</h3><p class="set-sub">Ivy Tech exams are usually free response, so that is the default. Multiple choice is fine for a quick review.</p>
        <div class="order-opts fmt-opts">
          <button class="order-opt${S.format !== "mc" ? " sel" : ""}" data-fmt-set="free" aria-pressed="${S.format !== "mc"}"><strong>Free response</strong><span>Type your final answer, like on the exam. Recommended.</span></button>
          <button class="order-opt${S.format === "mc" ? " sel" : ""}" data-fmt-set="mc" aria-pressed="${S.format === "mc"}"><strong>Multiple choice</strong><span>Pick from the correct answer and the most common wrong ones.</span></button>
        </div>
        <h3>After you answer</h3><p class="set-sub">What you see once you check an answer.</p>
        ${toggle("crowd", "Show how other students answered", "The percentage of students who chose each answer, or gave the same answer as you.")}
        ${toggle("why", "Explain why a wrong answer is tempting", "A short note about the common mistake behind your answer.")}`],
      keys: ["Shortcuts & extras", `
        <h3>Keyboard shortcuts</h3><p class="set-sub">Study without touching the mouse.</p>
        ${toggle("keys", "Use keyboard shortcuts while studying", "Turn off if they get in the way of a screen reader or other tool.")}
        <table class="keys-table"><tbody>
          <tr><td><kbd>Ctrl</kbd> <kbd>K</kbd></td><td>Jump to a course, exam or topic</td></tr>
          <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Previous or next question</td></tr>
          <tr><td><kbd>A</kbd>–<kbd>E</kbd></td><td>Pick an answer choice</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Submit or check your answer</td></tr>
          <tr><td><kbd>Esc</kbd></td><td>Close a window</td></tr>
        </tbody></table>
        <h3>Extras</h3>
        <div class="set-extras">
          <a class="btn ghost" href="#about" id="set-reset">Reset my progress…</a>
        </div>`],
    };
    const back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="set-title">
        <div class="modal-head">
          <div><h2 id="set-title">Settings</h2><p>Each preview shows what a setting does. Changes save automatically on this device.</p></div>
          <button class="modal-x" aria-label="Close settings">${ICONS.x}</button>
        </div>
        <div class="modal-body">
          <nav class="set-nav" role="tablist" aria-label="Settings sections">
            ${Object.entries(PANES).map(([k, [t]], i) => `<button role="tab" data-pane="${k}" aria-selected="${i === 0}">${ICON_SET[k]}<span>${t}</span></button>`).join("")}
          </nav>
          <div class="set-pane" role="tabpanel"></div>
        </div>
      </div>`;
    document.body.appendChild(back);
    document.body.style.overflow = "hidden";
    const pane = back.querySelector(".set-pane");
    const show = (k) => {
      back.querySelectorAll(".set-nav button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.pane === k)));
      pane.innerHTML = PANES[k][1];
      pane.scrollTop = 0;
      wire();
    };
    const wire = () => {
      pane.querySelectorAll("[data-theme-v]").forEach((b) => b.addEventListener("click", () => {
        settings.set("theme", b.dataset.themeV); S.theme = b.dataset.themeV; applyTheme();
        pane.querySelectorAll("[data-theme-v]").forEach((x) => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      }));
      pane.querySelectorAll("[data-order]").forEach((b) => b.addEventListener("click", () => {
        settings.set("order", b.dataset.order); S.order = b.dataset.order;
        pane.querySelectorAll("[data-order]").forEach((x) => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        pane.querySelector(".order-prev").innerHTML = orderPreview(S.order);
      }));
      pane.querySelectorAll("[data-fmt-set]").forEach((b) => b.addEventListener("click", () => {
        settings.set("format", b.dataset.fmtSet); S.format = b.dataset.fmtSet;
        pane.querySelectorAll("[data-fmt-set]").forEach((x) => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      }));
      pane.querySelectorAll("[data-set]").forEach((i) => i.addEventListener("change", () => { settings.set(i.dataset.set, i.checked); S[i.dataset.set] = i.checked; }));
      const sr = pane.querySelector("#set-reset");
      if (sr) sr.addEventListener("click", () => close(false));
    };
    const dismiss = () => close(false);
    const close = (rerender = true) => {
      overlays.delete(dismiss);
      back.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", onKey, true);
      if (rerender && study && JSON.stringify({ ...settings.all(), theme: "" }) !== before) study.refresh();
      if (opener && opener.focus) opener.focus();
    };
    overlays.add(dismiss);
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === "Tab") {
        const f = [...back.querySelectorAll("button, a, input")].filter((x) => x.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener("keydown", onKey, true);
    back.querySelectorAll(".set-nav button").forEach((b) => b.addEventListener("click", () => show(b.dataset.pane)));
    back.querySelector(".modal-x").addEventListener("click", () => close());
    back.addEventListener("mousedown", (e) => { if (e.target === back) close(); });
    show("general");
    back.querySelector(".set-nav button").focus();
  }

  // ---------- jump to a page (Ctrl+K) ----------
  function paletteItems() {
    const items = [
      ["Home", "#home", "Page"], ["Courses", "#courses", "Page"], ["Stats", "#stats", "Page"],
      ["For instructors", "#instructors", "Page"], ["Instructor sign-in", "#instructor-login", "Page"], ["Campuses", "#campuses", "Page"],
      ["About", "#about", "Page"], ["Feedback", "#feedback", "Page"], ["Terms and privacy", "#legal", "Page"],
    ];
    DATA.courses.forEach((c) => {
      items.push([`${c.code} ${c.name}`, `#exams-${c.id}`, "Course"]);
      items.push([`${c.code} by Topic`, `#topics-${c.id}`, "Course"]);
      c.exams.forEach((e) => items.push([`${c.code} ${e.term} ${e.name}`, `#exam-${c.id}--${e.id}`, "Exam"]));
      c.topics.forEach((t) => items.push([`${c.code} ${t}`, `#topic-${c.id}--${slug(t)}`, "Topic"]));
    });
    return items;
  }
  function openPalette() {
    if (document.querySelector(".palette")) return;
    closeOverlays();
    const opener = document.activeElement;
    const all = paletteItems();
    const back = document.createElement("div");
    back.className = "palette";
    back.innerHTML = `
      <div class="pal-box" role="dialog" aria-modal="true" aria-label="Jump to a page">
        <label class="pal-search">${ICONS.search}<input type="text" placeholder="Jump to a course, exam or topic…" aria-label="Jump to a page" autocomplete="off" spellcheck="false" /><kbd>Esc</kbd></label>
        <ul class="pal-list" role="listbox"></ul>
      </div>`;
    document.body.appendChild(back);
    const input = back.querySelector("input"), list = back.querySelector(".pal-list");
    let shown = [], at = 0;
    const close = () => { overlays.delete(close); back.remove(); document.removeEventListener("keydown", onKey, true); };
    const cancel = () => { close(); if (opener && opener.focus) opener.focus(); };
    overlays.add(close);
    const go = (i) => { const it = shown[i]; if (!it) return; close(); location.hash = it[1]; };
    const draw = () => {
      const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      shown = all.filter(([l]) => terms.every((t) => l.toLowerCase().replace(/\s/g, "").includes(t) || l.toLowerCase().includes(t))).slice(0, 9);
      at = Math.min(at, Math.max(0, shown.length - 1));
      list.innerHTML = shown.length ? shown.map(([l, , k], i) => `<li role="option" aria-selected="${i === at}" data-i="${i}"><span>${esc(l)}</span><em>${k}</em></li>`).join("") : `<li class="pal-none">Nothing matches “${esc(input.value)}”.</li>`;
    };
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
      else if (e.key === "Tab") e.preventDefault();   // the list is moved with the arrows; keep focus in the window
      else if (e.key === "ArrowDown") { e.preventDefault(); at = Math.min(shown.length - 1, at + 1); draw(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); at = Math.max(0, at - 1); draw(); }
      else if (e.key === "Enter") { e.preventDefault(); go(at); }
      e.stopPropagation();
    };
    document.addEventListener("keydown", onKey, true);
    input.addEventListener("input", () => { at = 0; draw(); });
    list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) go(Number(li.dataset.i)); });
    back.addEventListener("mousedown", (e) => { if (e.target === back) { e.preventDefault(); cancel(); } });
    draw();
    input.focus();
  }

  // ---------- instructor sign-in (demo) ----------
  // Only instructors have accounts; students never sign in. In this demo the "sign-in link" is
  // simulated and the session lives in this browser. The live site would send a real one-time link
  // to the @ivytech.edu address (see README, "Instructor accounts").
  const session = {
    key: "ivy-exams-instructor",
    get() { try { return JSON.parse(localStorage.getItem(this.key)); } catch { return null; } },
    set(v) { try { v ? localStorage.setItem(this.key, JSON.stringify(v)) : localStorage.removeItem(this.key); } catch {} },
  };
  const INSTRUCTOR_DOMAIN = "@ivytech.edu";

  // Who can open the Instructor View. Students have @ivytech.edu emails too, so the email domain
  // alone proves nothing. Two ways in:
  //  1. Sign in with IvyLearn: IvyLearn (Canvas) says, in the launch, whether you are the course's
  //     Instructor or a Student. Only the Instructor role opens this page, and only for that course.
  //  2. Sign-in link by email, but only for addresses on a list the team keeps, after checking each
  //     instructor in Ivy Tech's faculty directory. Courses come from that list, not from the user.
  // In this demo the list lives here; on the live site it lives on the server.
  const APPROVED_INSTRUCTORS = {
    "demo.instructor@ivytech.edu": ["math136", "chem111"],
  };
  function instructorLoginView(next) {
    const demoCourses = APPROVED_INSTRUCTORS["demo.instructor@ivytech.edu"];
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "For instructors", href: "#instructors" }, { label: "Instructor sign-in" }], "Instructor sign-in", "Only instructors can open the Instructor View. Students use Ivy Exams without signing in.")}
      <section class="wrap narrow">
        <div class="panel login">
          <p class="dash-note">${ICONS.shield} Students have @ivytech.edu emails too, so an Ivy Tech email alone never opens the Instructor View.</p>

          <h2 class="li-h">Sign in with IvyLearn</h2>
          <p class="muted">Open Ivy Exams from your course in IvyLearn. IvyLearn tells us you are the course’s instructor, so there is nothing to set up. A student opening the same link gets the student view.</p>
          <button class="btn brand-btn li-big" id="li-ivylearn">${ICONS.book} Sign in with IvyLearn (demo)</button>

          <div class="li-or"><span>or, before your course is connected</span></div>

          <h2 class="li-h">Email sign-in link</h2>
          <p class="muted">For instructors our team has already verified. We check each instructor in Ivy Tech’s faculty directory and add their courses ourselves.</p>
          <form id="login-form" novalidate>
            <label class="free-label" for="li-email">Your Ivy Tech email</label>
            <input id="li-email" class="free-input wide" type="email" autocomplete="email" spellcheck="false" placeholder="name${INSTRUCTOR_DOMAIN}" />
            <p class="li-err" role="alert" hidden></p>
            <button class="btn dark" type="submit">Email me a sign-in link</button>
            <p class="muted small">Demo: <button type="button" class="linkish" id="li-demo">use the verified demo instructor</button>.</p>
          </form>
          <div id="li-sent" hidden>
            <h2>Check your email</h2>
            <p>We sent a sign-in link to <strong id="li-to"></strong>. It works once, expires in 15 minutes, and opens only your courses.</p>
            <button class="btn brand-btn" id="li-open">Open the link (demo)</button>
          </div>
          <form id="li-request" hidden novalidate>
            <h2>You’re not on the instructor list yet</h2>
            <p class="muted">Ask for access and a team member will verify you in Ivy Tech’s faculty directory, and with your department if needed, before adding your courses. This usually takes a day.</p>
            <label class="free-label" for="rq-name">Your name</label>
            <input id="rq-name" class="free-input wide" autocomplete="name" />
            <label class="free-label" for="rq-course">Courses you teach</label>
            <input id="rq-course" class="free-input wide" placeholder="e.g. MATH 136, sections 01 and 03" />
            <p class="li-err" role="alert" hidden></p>
            <button class="btn dark" type="submit">Request instructor access</button>
          </form>
          <div id="li-requested" hidden>
            <h2>Request sent</h2>
            <p>We’ll email <strong id="rq-to"></strong> once you’re verified. Until then nothing about your courses is visible to anyone.</p>
          </div>
        </div>
      </section>`;
    const $ = (id) => document.getElementById(id);
    const form = $("login-form");
    const err = form.querySelector(".li-err");
    const go = (email, courses, via) => {
      session.set({ email, courses, via, since: new Date().toISOString() });
      const target = next && courses.includes(next) ? `#dashboard-${next}` : `#dashboard-${courses[0]}`;
      // The sign-in form also shows at #dashboard-… when there is no session. Setting the same hash
      // fires no hashchange, so render the dashboard directly in that case.
      if (location.hash === target) route(); else location.hash = target;
    };
    $("li-ivylearn").addEventListener("click", () => go("demo.instructor@ivytech.edu", demoCourses, "ivylearn"));
    $("li-demo").addEventListener("click", () => { $("li-email").value = "demo.instructor@ivytech.edu"; form.requestSubmit(); });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const email = $("li-email").value.trim().toLowerCase();
      const ok = /^[^@\s]+@ivytech\.edu$/.test(email);
      err.textContent = ok ? "" : `Use your Ivy Tech email, the one that ends in ${INSTRUCTOR_DOMAIN}.`;
      err.hidden = ok;
      if (!ok) return;
      const courses = APPROVED_INSTRUCTORS[email];
      form.hidden = true;
      if (!courses) { $("li-request").hidden = false; $("rq-to").textContent = email; $("rq-name").focus(); return; }
      $("li-to").textContent = email;
      $("li-sent").hidden = false;
      $("li-open").addEventListener("click", () => go(email, courses, "email"));
    });
    $("li-request").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const e2 = $("li-request").querySelector(".li-err");
      const okr = $("rq-name").value.trim() && $("rq-course").value.trim();
      e2.textContent = okr ? "" : "Add your name and the courses you teach."; e2.hidden = !!okr;
      if (!okr) return;
      $("li-request").hidden = true; $("li-requested").hidden = false;
    });
  }

  // ---------- Instructor View ----------
  // Built around the questions an instructor actually has on a Monday morning: what should I reteach
  // this week, did last week's review work, who needs a nudge, and how do I get practice into IvyLearn.
  // Every number here is generated sample data until real answers are collected.
  const instStore = {
    key: "ivy-exams-instructor-data",
    all() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; } },
    get(k, d) { const v = this.all()[k]; return v === undefined ? d : v; },
    set(k, v) { const a = this.all(); a[k] = v; try { localStorage.setItem(this.key, JSON.stringify(a)); } catch {} },
  };
  const DAY = 864e5;
  const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };   // local date, for <input type="date">
  const daysUntil = (t) => Math.round((new Date(t).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / DAY);   // calendar days
  const fmtDate = (d) => new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  function courseQuestions(course) {
    const out = [];
    course.exams.forEach((e) => e.questions.forEach((q, i) => out.push({ q, qid: `${course.id}/${e.id}/${i}`, exam: e, n: i + 1, source: `${e.term} ${e.name}` })));
    return out;
  }
  // Mixed practice: take questions from each topic in turn, so students have to recognize the method.
  function interleave(course, topicSlugs, n) {
    const byTopic = topicSlugs.map((s) => courseQuestions(course).filter((x) => slug(x.q.topic) === s));
    const out = [];
    for (let round = 0; out.length < n && byTopic.some((l) => l.length > round); round++)
      byTopic.forEach((l) => { if (l[round] && out.length < n) out.push(l[round]); });
    return out.map((x, i) => ({ q: x.q, qid: x.qid, source: x.source, n: i + 1 }));
  }

  function instSample(course) {
    const st = sampleStats(course);
    const r = seeded("inst" + course.id);
    const reviewed = instStore.get("reviewed-" + course.id, {});
    const topics = st.topics.map((t, ti) => {
      const base = 1 - t.rate;
      const weeks = Array.from({ length: 8 }, (_, w) => Math.max(0.2, Math.min(0.97, base - 0.1 + w * 0.012 + (r() - 0.5) * 0.08)));
      if (reviewed[t.topic]) { weeks[6] = Math.min(0.95, weeks[6] + 0.08); weeks[7] = Math.min(0.97, weeks[5] + 0.14); }
      const delta = weeks[7] - weeks[5];
      const acc = weeks[7];
      const status = acc < 0.55 ? "struggling" : delta > 0.05 ? "improving" : acc > 0.75 ? "solid" : "watch";
      return { ...t, acc, weeks, delta, status, reviewed: reviewed[t.topic] || null, slug: slug(t.topic), share: 0.4 + r() * 0.5 };
    });
    const enrolled = st.students + 4 + Math.floor(r() * 8);
    const active = Math.round(st.students * (0.55 + r() * 0.2));
    const lastWeek = Math.round(active * (0.75 + r() * 0.2));
    const heat = Array.from({ length: 7 }, (_, d) => Array.from({ length: 8 }, (_, b) => {
      const night = b >= 6 ? 1.6 : b === 5 ? 1.2 : b <= 1 ? 0.15 : 0.6;
      const sunday = d === 0 ? 1.5 : d === 6 ? 0.5 : 1;
      return night * sunday * (0.5 + r());
    }));
    let peak = [0, 0], pv = 0; heat.forEach((row, d) => row.forEach((v, b) => { if (v > pv) { pv = v; peak = [d, b]; } }));
    const names = ["Avery", "Jordan", "Riley", "Casey", "Morgan", "Taylor", "Quinn", "Reese", "Skyler", "Drew", "Rowan", "Emerson", "Hayden", "Parker", "Logan", "Sawyer", "Jamie", "Kendall"];
    const roster = Array.from({ length: Math.min(enrolled, 18) }, (_, i) => {
      const days = r() < 0.25 ? 8 + Math.floor(r() * 20) : Math.floor(r() * 6);
      const q = days > 7 ? Math.floor(r() * 12) : 6 + Math.floor(r() * 60);
      return { name: `${names[i]} ${String.fromCharCode(65 + Math.floor(r() * 26))}.`, days, q, acc: 0.35 + r() * 0.55, weak: topics[Math.floor(r() * Math.min(3, topics.length))].topic };
    });
    // Sample exam dates: one 9 days out and a final later, moved off winter break and weekends.
    const schoolDay = (t) => { const d = new Date(t); d.setHours(12, 0, 0, 0);
      const m = d.getMonth(), dd = d.getDate();
      if ((m === 11 && dd >= 18) || (m === 0 && dd < 12)) { d.setFullYear(m === 11 ? d.getFullYear() + 1 : d.getFullYear(), 0, 12 + (dd % 5)); }
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
      return d.getTime(); };
    const e1 = schoolDay(Date.now() + 9 * DAY);
    const exams = instStore.get("exams-" + course.id, null) || [
      { name: "Exam 2", date: e1 }, { name: "Final Exam", date: schoolDay(e1 + 30 * DAY) },
    ];
    const next = exams.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date - b.date)[0] || null;
    return { st, topics, enrolled, active, lastWeek, heat, peak, roster, exams, next };
  }

  function sparkline(vals, w = 120, h = 32, mark) {
    const lo = Math.min(...vals), hi = Math.max(...vals), padv = Math.max(0.06, (hi - lo) * 0.25);
    const min = Math.max(0, lo - padv), max = Math.min(1, hi + padv);
    const X = (i) => 2 + (i / (vals.length - 1)) * (w - 4), Y = (v) => h - 3 - ((v - min) / (max - min)) * (h - 6);
    const d = vals.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
    const m = mark != null ? `<line x1="${X(mark)}" x2="${X(mark)}" y1="2" y2="${h - 2}" class="sp-mark"/>` : "";
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${m}<path d="${d}"/><circle cx="${X(vals.length - 1)}" cy="${Y(vals[vals.length - 1])}" r="3"/></svg>`;
  }

  function answerSpread(q) {
    const c = crowdFor(q);
    if (isFree(q)) {
      const rows = [{ label: `${q.answerText || esc(T_answer(q))} (correct)`, v: c.right, ok: true }];
      let used = c.right;
      Object.entries(c.wrong).forEach(([k, v]) => { rows.push({ label: q.expr ? `$${mathToTex(k)}$` : esc(window.IVY_TUTOR.pretty(k)), v, why: q.mistakes[k] }); used += v; });
      if (1 - used > 0.01) rows.push({ label: "Other answers", v: 1 - used });
      return { total: c.total, rows };
    }
    return { total: c.total, rows: q.choices.map((ch, i) => ({ label: `${LETTERS[i]}) ${ch}`, v: c.shares[i], ok: i === q.answer, why: q.mistakes && q.mistakes[i] })) };
  }
  function T_answer(q) { return Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer) + (q.unit ? " " + q.unit : ""); }
  function spreadHTML(q) {
    const s = answerSpread(q);
    return `<ul class="spread">${s.rows.map((x) => `
      <li class="${x.ok ? "ok" : x.why ? "bad" : ""}"><span class="sp-label">${x.label}</span>
        <span class="sp-track"><span style="width:${Math.round(x.v * 100)}%"></span></span><span class="sp-val">${pctTxt(x.v)}</span>
        ${x.why && !x.ok ? `<span class="sp-why">${x.why}</span>` : ""}</li>`).join("")}</ul>
      <p class="muted small">${s.total} students answered. Sample numbers.</p>`;
  }

  // Full-screen view to put one question on the classroom projector, then reveal what students answered.
  function openProjector(course, item) {
    const back = document.createElement("div");
    back.className = "projector";
    back.setAttribute("role", "dialog"); back.setAttribute("aria-modal", "true"); back.setAttribute("aria-label", "Show in class");
    let stage = 0;
    const stages = ["The question", "What your students answered", "The method"];
    const draw = () => {
      back.innerHTML = `
        <header><span>${esc(course.code)} · ${esc(item.source)}, Question ${item.n} · ${esc(item.q.topic)}</span>
          <span class="pj-steps">${stages.map((s, i) => `<b class="${i === stage ? "on" : ""}">${i + 1}. ${s}</b>`).join("")}</span>
          <button class="modal-x pj-x" aria-label="Close">${ICONS.x}</button></header>
        <div class="pj-body">
          <div class="pj-q">${item.q.prompt}</div>
          ${stage >= 1 ? `<div class="pj-spread"><h3>Before you explain it: why would someone answer this?</h3>${spreadHTML(item.q)}</div>` : ""}
          ${stage >= 2 ? `<div class="pj-sol"><p>${answerLine(item.q)}</p><div>${item.q.solution}</div></div>` : ""}
        </div>
        <footer>
          <button class="btn ghost pj-prev" ${stage === 0 ? "disabled" : ""}>${ICONS.left} Back</button>
          <span class="muted">Space for next · Esc to close</span>
          <button class="btn brand-btn pj-next" ${stage === 2 ? "disabled" : ""}>${stage === 0 ? "Show what students answered" : "Show the method"} ${ICONS.right}</button>
        </footer>`;
      back.querySelector(".pj-x").onclick = close;
      back.querySelector(".pj-prev").onclick = () => { if (stage > 0) { stage--; draw(); } };
      back.querySelector(".pj-next").onclick = () => { if (stage < 2) { stage++; draw(); } };
      renderMath(back);
      const f = back.querySelector(stage === 2 ? ".pj-prev" : ".pj-next"); if (f) f.focus();
    };
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); }
      else if ((e.key === " " || e.key === "ArrowRight") && stage < 2) { e.preventDefault(); stage++; draw(); }
      else if (e.key === "ArrowLeft" && stage > 0) { e.preventDefault(); stage--; draw(); }
    };
    const opener = document.activeElement;
    function close() { overlays.delete(close); back.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key, true); if (opener && opener.focus) opener.focus(); }
    overlays.add(close);
    document.addEventListener("keydown", key, true);
    document.body.appendChild(back); document.body.style.overflow = "hidden";
    draw();
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.innerHTML = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("out"), 3600);
    setTimeout(() => t.remove(), 4000);
  }

  const DASH_TABS = [
    ["week", "This week", "target"], ["topics", "Topics", "chart"], ["answers", "Wrong answers", "x"],
    ["sets", "Practice sets", "pencil"], ["students", "Students", "people"], ["questions", "Questions", "check"], ["ivylearn", "IvyLearn", "book"],
  ];

  function dashboardView(course, tab) {
    const me = session.get();
    tab = DASH_TABS.some(([k]) => k === tab) ? tab : "week";
    const S = instSample(course);
    const canvas = instStore.get("canvas", false);
    const pct = (x) => Math.round(x * 100) + "%";
    const qs = courseQuestions(course);
    const hardest = qs.map((x) => ({ ...x, c: crowdFor(x.q) })).map((x) => ({ ...x, miss: 1 - x.c.right })).sort((a, b) => b.miss - a.miss);
    const local = me.email.split("@")[0];
    const firstName = /[._]/.test(local) ? local.split(/[._]/)[0].replace(/\d+/g, "") : "";
    const hello = firstName ? firstName[0].toUpperCase() + firstName.slice(1) : "";
    const daysTo = S.next ? daysUntil(S.next.date) : null;
    const reteach = S.topics.filter((t) => t.status === "struggling" || t.status === "watch").slice(0, 3);
    const questionFor = (topic) => hardest.find((x) => x.q.topic === topic);
    const review = reviewStore.all();
    const pending = qs.filter((x) => !(review[x.qid] && review[x.qid].status && review[x.qid].status !== "pending")).length;
    const courseTabs = DATA.courses.filter((c) => me.courses.includes(c.id)).map((c) => `<a class="dash-tab" href="#dashboard-${c.id}--${tab}" ${c.id === course.id ? 'aria-current="page"' : ""}>${esc(c.code)}</a>`).join("");
    const statusChip = (s) => `<span class="pill ${s}">${{ struggling: "Struggling", watch: "Watch", improving: "Improving", solid: "Solid" }[s]}</span>`;
    const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], BLOCKS = ["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"];
    const peakTxt = `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][S.peak[0]]} ${["12–3 AM", "3–6 AM", "6–9 AM", "9 AM–noon", "noon–3 PM", "3–6 PM", "6–9 PM", "9 PM–midnight"][S.peak[1]]}`;
    const heatMax = Math.max(...S.heat.flat());
    const reviewedTopics = S.topics.filter((t) => t.reviewed);

    const topicActions = (t) => {
      const q = questionFor(t.topic);
      return `<div class="t-actions">
        ${q ? `<button class="btn ghost sm" data-project="${q.qid}">${ICONS.play} Show in class</button>` : ""}
        <button class="btn ghost sm" data-assign="${t.slug}">${ICONS.pencil} Assign practice</button>
        <button class="btn ghost sm" data-reviewed="${esc(t.topic)}" aria-pressed="${!!t.reviewed}">${ICONS.check} ${t.reviewed ? `Reviewed ${new Date(t.reviewed).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Mark reviewed in class"}</button>
      </div>`;
    };

    const PANES = {
      week: () => `
        <div class="brief-head">
          <div><h2>${hello ? `Hi ${esc(hello)}, here` : "Here"}’s your week in ${esc(course.code)}</h2>
            <p class="muted">A 2-minute read. ${instStore.get("digest", true) ? "On the live site, this page would also arrive by email every Monday at 7 AM." : ""}</p></div>
          ${S.next ? `<div class="countdown"><strong>${daysTo}</strong><span>${daysTo === 1 ? "day" : "days"} to ${esc(S.next.name)}<br><small>${fmtDate(S.next.date)}</small></span></div>` : ""}
        </div>
        <div class="ikpis">
          <div><span>Students practicing</span><strong>${S.active}</strong><em class="${S.active >= S.lastWeek ? "up" : "down"}">${S.active >= S.lastWeek ? "▲" : "▼"} ${Math.abs(S.active - S.lastWeek)} vs last week</em></div>
          <div><span>Answers this week</span><strong>${Math.round(S.st.attempts / 6).toLocaleString()}</strong><em class="up">▲ ${18 + (S.active % 20)}%</em></div>
          <div><span>Class accuracy</span><strong>${pct(S.topics.reduce((a, t) => a + t.acc, 0) / S.topics.length)}</strong><em class="muted">all topics</em></div>
          <div><span>Busiest study time</span><strong class="sm">${peakTxt}</strong><em class="muted">tutoring is closed then</em></div>
        </div>

        <section class="dash-card">
          <h2>${ICONS.target} Reteach before ${S.next ? esc(S.next.name) : "the next exam"}</h2>
          <p class="muted">The topics with the lowest accuracy this week, the wrong answer behind each one, and a question ready to put on the projector.</p>
          <div class="reteach">
            ${reteach.map((t, i) => { const q = questionFor(t.topic); const sp = q ? answerSpread(q.q).rows.filter((x) => !x.ok && x.why).sort((a, b) => b.v - a.v)[0] : null; return `
              <article class="rt">
                <div class="rt-top"><span class="rt-n">${i + 1}</span><h3>${esc(t.topic)}</h3>${i === 0 ? statusChip(t.status) : ""}<span class="rt-acc">${pct(t.acc)} correct</span>${sparkline(t.weeks, 90, 26)}</div>
                ${sp ? `<p class="rt-wrong"><span>Most common wrong answer:</span> <strong>${sp.label}</strong> <span class="muted">(${pctTxt(sp.v)} of students)</span></p><p class="w-why">${sp.why}</p>` : ""}
                ${topicActions(t)}
              </article>`; }).join("") || `<p>No topic is below 75% this week. Nice work.</p>`}
          </div>
        </section>

        <div class="dash-grid">
          <section class="dash-card">
            <h2>${ICONS.check} Did your review work?</h2>
            ${reviewedTopics.length ? `<p class="muted">Accuracy on each topic before and after you reviewed it in class.</p>
              <ul class="impact">${reviewedTopics.map((t) => `<li><strong>${esc(t.topic)}</strong>${sparkline(t.weeks, 140, 36, 6)}<span class="${t.delta >= 0 ? "up" : "down"}">${t.delta >= 0 ? "+" : ""}${Math.round(t.delta * 100)} pts</span></li>`).join("")}</ul>`
              : `<p class="muted">Press <strong>Mark reviewed in class</strong> on any topic. From then on you see whether accuracy went up after your review, so you know which explanations land.</p>
                 <div class="impact-empty">${sparkline([0.45, 0.47, 0.44, 0.5, 0.49, 0.51, 0.66, 0.72], 220, 60, 6)}<span>Example: +21 pts after a class review</span></div>`}
          </section>
          <section class="dash-card">
            <h2>${ICONS.hourglass} When your students study</h2>
            <p class="muted">Answers by day and time this term. Most studying happens when office hours and tutoring are closed.</p>
            <div class="heat" role="img" aria-label="Heat map of study times, busiest on ${peakTxt}">
              <span></span>${BLOCKS.map((b) => `<span class="hx">${b}</span>`).join("")}
              ${S.heat.map((row, d) => `<span class="hy">${DAYS[d]}</span>${row.map((v) => `<i style="--a:${(v / heatMax).toFixed(2)}"></i>`).join("")}`).join("")}
            </div>
          </section>
        </div>

        <div class="dash-grid">
          <section class="dash-card slim-card">
            <h2>${ICONS.people} ${S.roster.filter((x) => x.days > 7).length} students haven’t practiced in a week</h2>
            <p class="muted">${canvas ? "From your IvyLearn roster. Only you see names." : "Connect IvyLearn to see who they are. Students never make an Ivy Exams account."}</p>
            <button class="btn ghost" data-go="students">See students</button>
          </section>
          <section class="dash-card slim-card">
            <h2>${ICONS.shield} ${pending} questions wait for your review</h2>
            <p class="muted">Nothing goes live in your course until you approve it.</p>
            <button class="btn ghost" data-go="questions">Review questions</button>
          </section>
        </div>`,

      topics: () => `
        <section class="dash-card">
          <h2>Topic mastery</h2>
          <p class="muted">Share of answers correct per topic, over the last 8 weeks. A line marks the week you reviewed a topic in class.</p>
          <div class="ttable" role="table">
            <div class="tr th" role="row"><span role="columnheader">Topic</span><span role="columnheader">Correct</span><span role="columnheader">Last 8 weeks</span><span role="columnheader">Status</span><span role="columnheader"></span></div>
            ${S.topics.map((t) => `
              <div class="tr" role="row">
                <span role="cell"><strong>${esc(t.topic)}</strong><small>${t.att.toLocaleString()} answers · ${t.qs} questions</small></span>
                <span role="cell" class="t-acc">${pct(t.acc)}<small class="${t.delta >= 0 ? "up" : "down"}">${t.delta >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(t.delta * 100))}</small></span>
                <span role="cell">${sparkline(t.weeks, 120, 32, t.reviewed ? 6 : null)}</span>
                <span role="cell">${statusChip(t.status)}</span>
                <span role="cell">${topicActions(t)}</span>
              </div>`).join("")}
          </div>
        </section>`,

      answers: () => `
        <section class="dash-card">
          <h2>Wrong answers, explained</h2>
          <p class="muted">Every question, hardest first, with what students actually answered and the misconception behind each wrong answer. Add a tip and students see it right after they miss that question.</p>
          <div class="wa-list">
            ${hardest.map((x) => { const tip = (review[x.qid] || {}).tip || ""; return `
              <details class="wa" data-qid="${x.qid}">
                <summary><span class="wa-miss">${pct(x.miss)}</span><span class="wa-t"><strong>${esc(x.source)}, Question ${x.n}</strong><small>${esc(x.q.topic)}${isFree(x.q) ? " · Free response" : ""}</small></span>${tip ? `<span class="pill solid">Tip added</span>` : ""}</summary>
                <div class="wa-body">
                  <div class="wa-q">${x.q.prompt}</div>
                  ${spreadHTML(x.q)}
                  <form class="wa-tip">
                    <label class="free-label" for="tip-${x.qid.replace(/\W/g, "-")}">Your tip for students who miss this</label>
                    <div class="wa-row"><input id="tip-${x.qid.replace(/\W/g, "-")}" class="ask-input" maxlength="280" placeholder="e.g. On my exams, always check the sign after you distribute." value="${esc(tip)}" />
                    <button class="btn dark" type="submit">Save tip</button></div>
                  </form>
                  <div class="t-actions"><button class="btn ghost sm" data-project="${x.qid}">${ICONS.play} Show in class</button></div>
                </div>
              </details>`; }).join("")}
          </div>
        </section>`,

      sets: () => {
        const sets = instStore.get("sets-" + course.id, []);
        const pre = instStore.get("preset", null);
        return `
        <div class="dash-grid sets-grid">
          <section class="dash-card">
            <h2>Build a practice set</h2>
            <p class="muted">Pick topics and Ivy Exams mixes questions from them. Mixed practice makes students choose the method, like on the real exam.</p>
            <form id="set-form">
              <fieldset class="set-topics"><legend class="free-label">Topics</legend>
                ${S.topics.map((t) => `<label class="li-course"><input type="checkbox" value="${t.slug}" ${pre ? (pre === t.slug ? "checked" : "") : reteach.some((x) => x.slug === t.slug) ? "checked" : ""}/> ${esc(t.topic)} ${statusChip(t.status)}</label>`).join("")}
              </fieldset>
              <div class="set-opts">
                <label><span class="free-label">Questions</span><select id="set-n" class="free-input"><option>5</option><option selected>8</option><option>12</option></select></label>
                <label><span class="free-label">Due</span><input id="set-due" class="free-input" type="date" value="${isoDay(S.next ? S.next.date - 2 * DAY : Date.now() + 7 * DAY)}"/></label>
              </div>
              <label class="li-course"><input type="checkbox" id="set-credit" ${canvas ? "" : "disabled"}/> Give completion credit in the IvyLearn gradebook ${canvas ? "" : `<small class="muted">(connect IvyLearn first)</small>`}</label>
              <p class="li-err" role="alert" hidden></p>
              <button class="btn brand-btn" type="submit">Create practice set</button>
            </form>
          </section>
          <section class="dash-card">
            <h2>Your practice sets</h2>
            <p class="muted">Share the link anywhere, or add it to a module in IvyLearn.</p>
            <div class="sets">${sets.length ? sets.slice().reverse().map((s) => { const link = `${location.origin}${location.pathname}${location.search}#set-${course.id}--${s.topics.join(".")}--${s.n}`; const started = 6 + (s.n * 3 + s.topics.length * 5) % 19; return `
              <article class="set-card">
                <h3>${esc(s.title)}</h3>
                <p class="muted small">${s.n} mixed questions · due ${fmtDate(s.due)}${s.credit ? " · completion credit" : ""} · ${started} students started (sample)</p>
                <div class="t-actions">
                  <a class="btn ghost sm" href="#set-${course.id}--${s.topics.join(".")}--${s.n}">Open as a student</a>
                  <button class="btn ghost sm" data-copy="${esc(link)}">Copy link</button>
                  <button class="btn ghost sm" data-module="${esc(s.title)}">${ICONS.book} Add to IvyLearn module</button>
                </div>
              </article>`; }).join("") : `<p class="empty">No sets yet. Build one on the left; it takes 10 seconds.</p>`}</div>
          </section>
        </div>`;
      },

      students: () => {
        if (!canvas) return `
          <section class="dash-card students-locked">
            <h2>${ICONS.people} See who is practicing</h2>
            <p>Students use Ivy Exams without an account, so on its own Ivy Exams only knows what the class does as a whole. When your course is connected to IvyLearn, students open Ivy Exams from your course, IvyLearn tells us who they are, and this page shows each student’s practice. Only you see it.</p>
            <ul class="checks"><li>${ICONS.check} Who hasn’t practiced in a week, so you can nudge them before the exam</li><li>${ICONS.check} Each student’s weakest topic</li><li>${ICONS.check} Message a group in IvyLearn in one click</li></ul>
            <button class="btn brand-btn" data-connect>Connect IvyLearn (demo)</button>
          </section>`;
        const idle = S.roster.filter((x) => x.days > 7);
        const sorted = S.roster.slice().sort((a, b) => b.days - a.days);
        return `
          <section class="dash-card">
            <div class="row-between"><div><h2>Students</h2><p class="muted">From your IvyLearn roster: ${S.enrolled} enrolled, ${S.active} practiced this week. Showing ${S.roster.length} sample students, least recent first.</p></div>
              <button class="btn brand-btn" data-message="${idle.length}">${ICONS.mail} Message the ${idle.length} who haven’t practiced</button></div>
            <div class="ttable stud" role="table">
              <div class="tr th" role="row"><span role="columnheader">Student</span><span role="columnheader">Last practiced</span><span role="columnheader">Answers</span><span role="columnheader">Correct</span><span role="columnheader">Weakest topic</span></div>
              ${sorted.map((x) => `<div class="tr ${x.days > 7 ? "idle" : ""}" role="row"><span role="cell"><strong>${esc(x.name)}</strong></span><span role="cell">${x.days === 0 ? "Today" : x.days === 1 ? "Yesterday" : `${x.days} days ago`}</span><span role="cell">${x.q}</span><span role="cell">${pct(x.acc)}</span><span role="cell">${esc(x.weak)}</span></div>`).join("")}
            </div>
            <p class="muted small">Ivy Exams follows IvyLearn’s permissions: you only see students in sections you teach. This data is never shown to other students or other instructors.</p>
          </section>`;
      },

      questions: () => `
        <section class="dash-card">
          <h2>Review questions before students see them</h2>
          <p class="muted">Nothing goes live without your approval. Approve, hide, or leave a note for the student team.</p>
          <div class="rq-list">
            ${qs.map((x) => {
              const r = review[x.qid] || {};
              const status = r.status || "pending";
              const label = { pending: "Needs your review", approved: "Approved", hidden: "Hidden from students" }[status];
              const fid = x.qid.replace(/\W/g, "-");
              return `
              <article class="rq" data-id="${x.qid}" data-status="${status}">
                <div class="rq-top">
                  <span class="rq-src">${esc(x.source)}, Q${x.n} · ${esc(x.q.topic)}${isFree(x.q) ? " · Free response" : ""}</span>
                  <span class="rq-status">${label}</span>
                </div>
                <div class="rq-prompt">${x.q.prompt}</div>
                <details class="rq-sol"><summary>Answer and explanation</summary><p>${answerLine(x.q)}</p><div>${x.q.solution}</div></details>
                <div class="rq-actions">
                  <button class="btn brand-btn rq-approve">${ICONS.check} Approve</button>
                  <button class="btn ghost rq-hide">Hide</button>
                  <button class="btn ghost rq-note-btn">${ICONS.pencil} Note</button>
                </div>
                <form class="rq-note" ${r.note ? "" : "hidden"}>
                  <label class="sr-only" for="note-${fid}">Note for the student team</label>
                  <input id="note-${fid}" class="ask-input" maxlength="300" placeholder="e.g. Show the factoring step more slowly" value="${esc(r.note || "")}" />
                  <button class="btn dark" type="submit">Save note</button>
                </form>
              </article>`;
            }).join("")}
          </div>
        </section>`,

      ivylearn: () => `
        <section class="dash-card">
          <div class="row-between"><div><h2>${ICONS.book} Ivy Exams + IvyLearn</h2>
            <p class="muted">IvyLearn (Canvas) stays your home base. Ivy Exams adds the practice and the tutoring, and plugs into it.</p></div>
            <span class="pill ${canvas ? "solid" : "watch"}">${canvas ? "Connected (demo)" : "Not connected"}</span></div>
          <div class="il-grid">
            <div class="il-mock" aria-hidden="true">
              <div class="il-side"><b></b><span>Home</span><span>Announcements</span><span>Modules</span><span>Grades</span><span class="on">Ivy Exams</span></div>
              <div class="il-main">
                <p class="il-h">Week 9 · ${esc(S.topics[0].topic)}</p>
                <div class="il-item"><i class="pg"></i><span>Lecture notes: ${esc(S.topics[0].topic)}</span></div>
                <div class="il-item new"><i class="ie"></i><span>Ivy Exams practice set: ${esc(S.topics.slice(0, 2).map((t) => t.topic).join(" + "))}</span><small>8 mixed questions · due ${fmtDate(S.next ? S.next.date - 2 * DAY : Date.now() + 7 * DAY)}</small></div>
                <div class="il-item"><i class="qz"></i><span>Quiz 6</span></div>
                <p class="il-cap">Illustration of a course in IvyLearn</p>
              </div>
            </div>
            <ol class="il-steps">
              <li><h3>Today, without IT</h3><p>Copy a practice set link and add it to a module as an external link, or put it in an announcement. Students click and practice. Nothing to install.</p>
                <div class="t-actions"><button class="btn ghost sm" data-go="sets">Make a practice set</button></div></li>
              <li><h3>Ivy Exams inside IvyLearn</h3><p>Once Ivy Tech’s IvyLearn team approves the Ivy Exams app (LTI 1.3, the standard Canvas uses for tools like this), each course gets:</p>
                <ul class="checks">
                  <li>${ICONS.check} An <strong>Ivy Exams</strong> link in the course menu</li>
                  <li>${ICONS.check} Practice sets you add from a module’s <strong>+</strong> button</li>
                  <li>${ICONS.check} Students signed in through IvyLearn, with no new account</li>
                  <li>${ICONS.check} Optional completion credit sent to the gradebook</li>
                  <li>${ICONS.check} Your roster, so the Students page works</li>
                  <li>${ICONS.check} Exam dates from your course calendar, to time review before each exam</li>
                </ul>
                <button class="btn ${canvas ? "ghost" : "brand-btn"}" data-connect>${canvas ? "Disconnect (demo)" : "Connect IvyLearn (demo)"}</button></li>
            </ol>
          </div>
        </section>
        <section class="dash-card">
          <h2>Exam dates</h2>
          <p class="muted">${canvas ? "Read from your IvyLearn calendar (demo). You can change them here." : "Used for the countdown and to send students spaced review before each exam."}</p>
          <form id="exam-dates" class="exam-dates">
            ${S.exams.map((e, i) => `<label><input class="free-input" data-i="${i}" data-f="name" value="${esc(e.name)}" aria-label="Exam name"/><input class="free-input" type="date" data-i="${i}" data-f="date" value="${isoDay(e.date)}" aria-label="${esc(e.name)} date"/></label>`).join("")}
            <button class="btn dark" type="submit">Save dates</button>
          </form>
          <label class="set-row"><span><strong>Monday email</strong><span>On the live site, the This Week page would arrive in your Ivy Tech inbox every Monday at 7 AM.</span></span>
            <span class="switch"><input type="checkbox" id="digest" ${instStore.get("digest", true) ? "checked" : ""}/><span class="track"></span></span></label>
          <label class="set-row"><span><strong>Hide my course the day of an exam</strong><span>Ivy Exams pauses your course during exam hours, so no one practices from a phone in the testing room.</span></span>
            <span class="switch"><input type="checkbox" id="exam-lock" ${instStore.get("lock-" + course.id, true) ? "checked" : ""}/><span class="track"></span></span></label>
        </section>`,
    };

    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "For instructors", href: "#instructors" }, { label: "Instructor View" }], `${course.code} Instructor View`, course.name)}
      <section class="wrap dash dash2">
        <div class="dash-who">
          <nav class="dash-tabs" aria-label="Course">${courseTabs}</nav>
          <p>${esc(me.email)}${me.via === "ivylearn" ? " · via IvyLearn, Instructor role" : " · verified instructor"} · <button class="linkish" id="sign-out">Sign out</button></p>
        </div>
        <p class="dash-note">${ICONS.shield} Demo with sample numbers. This is what an instructor sees once their course is on Ivy Exams.</p>
        <div class="dash-shell">
          <nav class="dash-nav" aria-label="Instructor View sections">
            ${DASH_TABS.map(([k, t, ic]) => `<a href="#dashboard-${course.id}--${k}" ${k === tab ? 'aria-current="page"' : ""}>${ICONS[ic]}<span>${t}</span>${k === "questions" && pending ? `<b class="badge">${pending}</b>` : ""}</a>`).join("")}
          </nav>
          <div class="dash-pane">${PANES[tab]()}</div>
        </div>
      </section>`;

    const pane = app.querySelector(".dash-pane");
    const rerender = (t = tab) => { const y = scrollY; dashboardView(course, t); scrollTo(0, y); };
    document.getElementById("sign-out").addEventListener("click", () => { session.set(null); location.hash = "#instructors"; });
    pane.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { location.hash = `#dashboard-${course.id}--${b.dataset.go}`; }));
    pane.querySelectorAll("[data-project]").forEach((b) => b.addEventListener("click", () => { const it = qs.find((x) => x.qid === b.dataset.project); if (it) openProjector(course, it); }));
    pane.querySelectorAll("[data-assign]").forEach((b) => b.addEventListener("click", () => { instStore.set("preset", b.dataset.assign); location.hash = `#dashboard-${course.id}--sets`; }));
    pane.querySelectorAll("[data-reviewed]").forEach((b) => b.addEventListener("click", () => {
      const k = "reviewed-" + course.id, m = instStore.get(k, {});
      if (m[b.dataset.reviewed]) delete m[b.dataset.reviewed]; else m[b.dataset.reviewed] = Date.now();
      instStore.set(k, m); rerender();
      if (m[b.dataset.reviewed]) toast(`${ICONS.check} Marked as reviewed. Next week you’ll see if accuracy on ${esc(b.dataset.reviewed)} went up.`);
    }));
    pane.querySelectorAll("[data-connect]").forEach((b) => b.addEventListener("click", () => { instStore.set("canvas", !canvas); rerender(); toast(canvas ? "IvyLearn disconnected (demo)." : `${ICONS.check} Connected to IvyLearn (demo). Roster, gradebook and exam dates are now available.`); }));
    pane.querySelectorAll("[data-message]").forEach((b) => b.addEventListener("click", () => toast(`${ICONS.mail} Demo: on the live site this opens an IvyLearn message to those ${b.dataset.message} students, with a link to a practice set.`)));
    pane.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => {
      Promise.resolve().then(() => navigator.clipboard.writeText(b.dataset.copy))
        .then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy link"), 1500); })
        .catch(() => prompt("Copy this link:", b.dataset.copy));
    }));
    pane.querySelectorAll("[data-module]").forEach((b) => b.addEventListener("click", () => canvas
      ? toast(`${ICONS.check} Added “${esc(b.dataset.module)}” to your next module in IvyLearn (demo).`)
      : toast("Connect IvyLearn first, or copy the link and add it to a module as an external URL.")));

    const sf = document.getElementById("set-form");
    if (sf) {
      instStore.set("preset", null);
      sf.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const topics = [...sf.querySelectorAll(".set-topics input:checked")].map((i) => i.value);
        const err = sf.querySelector(".li-err");
        err.hidden = !!topics.length; err.textContent = topics.length ? "" : "Pick at least one topic.";
        if (!topics.length) return;
        const names = topics.map((s) => S.topics.find((t) => t.slug === s).topic);
        const due = new Date(document.getElementById("set-due").value + "T12:00").getTime() || Date.now() + 7 * DAY;
        const list = instStore.get("sets-" + course.id, []);
        list.push({ title: `Practice: ${names.slice(0, 2).join(" + ")}${names.length > 2 ? ` + ${names.length - 2} more` : ""}`, topics, n: Number(document.getElementById("set-n").value), due, credit: document.getElementById("set-credit").checked });
        instStore.set("sets-" + course.id, list);
        rerender();
        toast(`${ICONS.check} Practice set created.`);
      });
    }
    pane.querySelectorAll(".wa-tip").forEach((f) => f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      reviewStore.set(f.closest(".wa").dataset.qid, { tip: f.querySelector("input").value.trim(), tipBy: me.email });
      const b = f.querySelector("button"); b.textContent = "Saved. Students see it now"; setTimeout(() => (b.textContent = "Save tip"), 2000);
    }));
    const ed = document.getElementById("exam-dates");
    if (ed) ed.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const ex = S.exams.map((e) => ({ ...e }));
      ed.querySelectorAll("[data-f]").forEach((i) => { const e = ex[i.dataset.i]; if (i.dataset.f === "name") e.name = i.value.trim() || e.name; else if (i.value) e.date = new Date(i.value + "T12:00").getTime(); });
      instStore.set("exams-" + course.id, ex); rerender(); toast(`${ICONS.check} Exam dates saved.`);
    });
    const dg = document.getElementById("digest"); if (dg) dg.addEventListener("change", () => instStore.set("digest", dg.checked));
    const lk = document.getElementById("exam-lock"); if (lk) lk.addEventListener("change", () => instStore.set("lock-" + course.id, lk.checked));

    app.querySelectorAll(".rq").forEach((el) => {
      const id = el.dataset.id;
      const setStatus = (s) => {
        reviewStore.set(id, { status: s, by: me.email, at: new Date().toISOString() });
        el.dataset.status = s;
        el.querySelector(".rq-status").textContent = { approved: "Approved", hidden: "Hidden from students", pending: "Needs your review" }[s];
        const badge = app.querySelector(".dash-nav .badge"), all = reviewStore.all();
        if (badge) { const n = qs.filter((x) => !(all[x.qid] && all[x.qid].status && all[x.qid].status !== "pending")).length; badge.textContent = n; badge.hidden = !n; }
      };
      el.querySelector(".rq-approve").addEventListener("click", () => setStatus(el.dataset.status === "approved" ? "pending" : "approved"));
      el.querySelector(".rq-hide").addEventListener("click", () => setStatus(el.dataset.status === "hidden" ? "pending" : "hidden"));
      const form = el.querySelector(".rq-note");
      el.querySelector(".rq-note-btn").addEventListener("click", () => { form.hidden = false; form.querySelector("input").focus(); });
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        reviewStore.set(id, { note: form.querySelector("input").value.trim(), noteBy: me.email });
        const b = form.querySelector("button"); b.textContent = "Saved"; setTimeout(() => (b.textContent = "Save note"), 1500);
      });
    });
    renderMath(app);
  }

  // ---------- campuses ----------
  // Lafayette is live. The rest of Ivy Tech's locations are listed as coming soon.
  const CAMPUS_LIST = ["Anderson", "Batesville", "Bloomington", "Columbus", "Crown Point", "East Chicago", "Elkhart", "Evansville", "Fort Wayne", "Franklin", "Gary", "Greencastle", "Hamilton County", "Indianapolis", "Kokomo", "Lafayette", "La Porte", "Lawrence", "Lawrenceburg", "Logansport", "Madison", "Marion", "Michigan City", "Muncie", "New Castle", "Peru", "Plainfield", "Richmond", "Rushville", "Scottsburg", "Sellersburg", "Shelbyville", "South Bend", "Terre Haute", "Valparaiso", "Warsaw"];
  function campusesView() {
    const isLive = (c) => CAMPUSES[slug(c)] && CAMPUSES[slug(c)].live !== false;
    const live = CAMPUS_LIST.filter(isLive);
    const soon = CAMPUS_LIST.filter((c) => !isLive(c));
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "Campuses" }], "Campuses", "Ivy Exams starts at Lafayette. Every Ivy Tech campus is next.")}
      <section class="wrap campuses">
        <h2 class="group">Live</h2>
        <div class="camp-grid">${live.map((c) => { const k = CAMPUSES[slug(c)]; return `
          <a class="camp live" href="?campus=${slug(c)}#courses"><img src="${k.head}" width="160" height="160" alt="" /><span><strong>${esc(c)}</strong><small>${DATA.courses.length} courses · Open now</small></span><span class="pill solid">Live</span></a>`; }).join("")}</div>
        <div class="row-between"><h2 class="group">Coming soon</h2><label class="camp-search">${ICONS.search}<input id="camp-q" type="search" placeholder="Find your campus" aria-label="Find your campus" /></label></div>
        <div class="camp-grid" id="camp-soon">${soon.map((c) => `
          <div class="camp" data-name="${esc(c.toLowerCase())}">${CAMPUSES[slug(c)] ? `<img src="${CAMPUSES[slug(c)].head}" width="160" height="160" alt="" loading="lazy" />` : `<span class="camp-ini" aria-hidden="true">${esc(c.split(" ").map((w) => w[0]).join("").slice(0, 2))}</span>`}<span><strong>${esc(c)}</strong><small>Coming soon</small></span></div>`).join("")}</div>
        <p class="camp-none" hidden>No campus matches. <a href="#feedback">Tell us where you study</a>.</p>
        <div class="promo slim"><div><h2>Bring Ivy Exams to your campus</h2><p>Each campus gets its own team of students and its own mascot. If you want to start one, we’ll share everything we built at Lafayette.</p><a class="btn brand-btn" href="#feedback">Start a campus team</a></div></div>
      </section>`;
    const qi = document.getElementById("camp-q");
    qi.addEventListener("input", () => {
      const v = qi.value.trim().toLowerCase(); let n = 0;
      app.querySelectorAll("#camp-soon .camp").forEach((el) => { const on = el.dataset.name.includes(v); el.hidden = !on; n += on; });
      app.querySelector(".camp-none").hidden = n > 0 || live.some((c) => c.toLowerCase().includes(v));
    });
  }

  function aboutView() {
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "About" }], "About")}
      <section class="wrap narrow prose">
        <p>Ivy Exams is a free study site made by Ivy Tech students for Ivy Tech students. It is not an exam bank: it is a tutor that uses past exams as practice.
        Every question has a written step-by-step explanation from a student who already passed the course, and when you miss a question it shows you why and sends you to more practice on that topic.</p>
        <h2 class="section-h left">Join the content team</h2>
        <p>Passed a course that's on Ivy Exams, or one that should be? We're looking for students to record explanations and review them. <a href="#feedback">Get in touch</a>.</p>
        <p>Your progress is saved in your browser, so you can pick up where you left off.</p>
        <p class="muted">The questions currently on the site are sample placeholders while real exams are collected.</p>
        <p><button id="reset" class="btn ghost" aria-live="polite">Reset my progress</button></p>
      </section>`;
    const resetBtn = document.getElementById("reset");
    let backup = null, undoTimer = null;
    resetBtn.addEventListener("click", () => {
      if (backup !== null) {
        try { localStorage.setItem(progress.key, backup); } catch {}
        backup = null; clearTimeout(undoTimer);
        resetBtn.textContent = "Reset my progress";
        return;
      }
      try { backup = localStorage.getItem(progress.key) || "{}"; localStorage.removeItem(progress.key); } catch {}
      resetBtn.textContent = "Progress reset. Undo";
      undoTimer = setTimeout(() => { backup = null; resetBtn.textContent = "Reset my progress"; }, 8000);
    });
  }

  function feedbackView() {
    app.innerHTML = `
      ${pageHead([{ label: "Home", href: "#home" }, { label: "Feedback" }], "Feedback")}
      <section class="wrap narrow prose">
        <p>Found a mistake, want a new feature, or want your course added? The feedback form is coming soon.</p>
      </section>`;
  }

  function notFound() {
    document.title = "Page not found · Ivy Exams";
    app.innerHTML = `${pageHead([{ label: "Home", href: "#home" }], "Page not found")}
      <section class="wrap narrow prose"><p><a href="#courses">Back to courses</a></p></section>`;
  }

  // ---------- router ----------
  // Hash routes are plain names: #home, #courses, #exams-math211, #topics-math211,
  // #exam-math211--exam1-fall2025, #topic-math136--quadratics
  function route() {
    document.onkeydown = null;
    stopPlayer();
    closeOverlays();
    study = null;
    document.title = "Ivy Exams";
    window.scrollTo(0, 0);
    const h = location.hash.replace(/^#/, "");
    document.querySelectorAll(".topnav a, .mobile-menu a").forEach((a) => {
      const name = a.getAttribute("href").slice(1);
      a.classList.toggle("on", name === (h === "try" ? "home" : /^(dashboard|instructor-login)/.test(h) ? "instructors" : h || "home") || (name === "courses" && /^(exams|topics|exam|topic|review|set)-/.test(h)));
    });
    document.body.classList.toggle("studying", /^(exam|topic|review|set)-/.test(h));

    if (!h || h === "home") return homeView();
    const NAMES = { courses: "Courses", about: "About", feedback: "Feedback" };
    if (NAMES[h]) document.title = `${NAMES[h]} · Ivy Exams`;
    if (h === "courses") return coursesView();
    if (h === "about") return aboutView();
    if (h === "feedback") return feedbackView();
    if (h === "instructors") { document.title = "For instructors · Ivy Exams"; return instructorsView(); }
    if (h === "try") {
      homeView();
      const demo = document.getElementById("try"), bar = document.querySelector(".topbar");
      if (demo) window.scrollTo(0, demo.getBoundingClientRect().top + scrollY - bar.offsetHeight - 12);
      return;
    }
    if (h === "stats") { document.title = "Stats · Ivy Exams"; return statsView(); }
    if (h === "legal") { document.title = "Terms and privacy · Ivy Exams"; return legalView(); }
    if (h === "instructor-login") { document.title = "Instructor sign-in · Ivy Exams"; return instructorLoginView(); }
    if (h === "campuses") { document.title = "Campuses · Ivy Exams"; return campusesView(); }
    const sm = h.match(/^set-([a-z0-9]+)--([a-z0-9.-]+)--(\d+)$/);
    if (sm) {
      const c = findCourse(sm[1]);
      const list = c ? interleave(c, sm[2].split("."), Math.min(20, Number(sm[3]))) : [];
      if (!list.length) return notFound();
      const names = [...new Set(list.map((x) => x.q.topic))];
      document.title = `Practice Set · ${c.code} · Ivy Exams`;
      return practiceView(c, `#exams-${c.id}`, list, false, false, `<p class="review-note">${ICONS.pencil} Practice set from your instructor: ${list.length} mixed questions on ${esc(names.join(", "))}.</p>`);
    }
    const dm = h.match(/^dashboard(?:-([a-z0-9]+))?(?:--([a-z]+))?$/);
    if (dm) {
      const me = session.get();
      if (!me || !me.via) { session.set(null); document.title = "Instructor sign-in · Ivy Exams"; return instructorLoginView(dm[1]); }
      const c = findCourse(dm[1] && me.courses.includes(dm[1]) ? dm[1] : me.courses[0]);
      if (!c) { session.set(null); return instructorLoginView(); }
      document.title = `${c.code} Instructor View · Ivy Exams`;
      return dashboardView(c, dm[2]);
    }
    const m = h.match(/^(exams|topics|exam|topic|review)-([a-z0-9]+)(?:--([a-z0-9-]+))?$/);
    if (!m) return notFound();
    const [, kind, courseId, key] = m;
    const course = findCourse(courseId);
    if (!course) return notFound();
    document.title = `${course.code} · Ivy Exams`;

    if (kind === "exams" || kind === "topics") return courseView(course, kind);

    if (kind === "review") {
      const all = progress.all();
      const qs = [];
      course.exams.forEach((e) => e.questions.forEach((q, i) => {
        const qid = `${course.id}/${e.id}/${i}`;
        if (all[qid] && !all[qid].correct) qs.push({ q, qid, source: `${e.term} ${e.name}` });
      }));
      if (!qs.length) return courseView(course, "exams");
      return practiceView(course, `#exams-${course.id}`, qs, false, true);
    }

    if (kind === "exam") {
      const exam = course.exams.find((e) => e.id === key);
      if (!exam) return notFound();
      const qs = exam.questions.map((q, i) => ({ q, qid: `${course.id}/${exam.id}/${i}`, source: `${exam.term} ${exam.name}` }));
      return practiceView(course, `#exams-${course.id}`, qs);
    }

    const topic = course.topics.find((t) => slug(t) === key);
    if (!topic) return notFound();
    const qs = [];
    course.exams.forEach((e) =>
      e.questions.forEach((q, i) => {
        if (q.topic === topic) qs.push({ q, qid: `${course.id}/${e.id}/${i}`, source: `${e.term} ${e.name}` });
      })
    );
    if (!qs.length) return notFound();
    return practiceView(course, `#topics-${course.id}`, qs, true);
  }

  // ---------- theme ----------
  // An older version saved only light/dark under its own key; carry it over once.
  try { const old = localStorage.getItem("ivy-exams-theme"); if (old) { settings.set("theme", old); localStorage.removeItem("ivy-exams-theme"); } } catch {}
  const darkMQ = matchMedia("(prefers-color-scheme: dark)");
  const applyTheme = () => {
    const t = settings.get("theme");
    document.documentElement.setAttribute("data-theme", t === "system" ? (darkMQ.matches ? "dark" : "light") : t);
  };
  applyTheme();
  darkMQ.addEventListener("change", applyTheme);
  document.getElementById("theme-toggle").addEventListener("click", () => openSettings(applyTheme));

  // mobile menu (under 768px the top links move into this panel)
  const menuBtn = document.getElementById("menu-btn"), menu = document.getElementById("mobile-menu");
  const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute("aria-expanded", String(open)); menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu"); };
  menuBtn.addEventListener("click", () => setMenu(menu.hidden));
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
    if (e.target.closest("#menu-settings")) { setMenu(false); openSettings(applyTheme); }
  });
  window.addEventListener("hashchange", () => setMenu(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

  // Ctrl+K / Cmd+K opens "Jump to a page"
  document.getElementById("jump").addEventListener("click", openPalette);
  if (/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector(".jump-kbd").textContent = "⌘ K";
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); }
  }, true);

  // Routes live in the hash, so the skip link moves focus itself instead of changing the address.
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    const main = document.getElementById("main");
    main.tabIndex = -1; main.focus();
  });
  // "Instructor sign-in" while already there starts the form over (same hash, so no hashchange).
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href="#instructor-login"]');
    if (a && location.hash === "#instructor-login") route();
  });

  window.addEventListener("hashchange", route);
  // MathJax loads with defer; typeset the first page once it's ready.
  window.addEventListener("mathjax-ready", () => renderMath(app));
  route();
})();
