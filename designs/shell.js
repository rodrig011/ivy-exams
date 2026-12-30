// Page furniture for the redesign preview: the version switcher, B's phone tab bar and C's sidebar.
// Runs before app.js. Remove the switcher once a design is chosen.
(function () {
  const root = document.documentElement;
  const mode = root.getAttribute("data-preview");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // ---------- version switcher (in Spanish: it is for the project owner, not for students) ----------
  const bar = el(`<div class="pv" role="group" aria-label="Versión del diseño"><span>Versión</span>${
    [["a", "A"], ["b", "B"], ["c", "C"], ["now", "Actual"]].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === mode}">${n}</button>`).join("")}</div>`);
  const css = document.createElement("style");
  css.textContent = `
    .pv{position:relative;z-index:40;display:flex;justify-content:center;align-items:center;gap:6px;height:52px;padding:0 12px;background:#111;color:#fff;font:600 14px/1 system-ui,sans-serif}
    .pv span{margin-right:4px;color:#c4c4c4}
    .pv button{min-width:44px;height:44px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:#fff;font:inherit;cursor:pointer}
    .pv button[aria-pressed=true]{background:#fff;color:#111}
    .pv button:focus-visible{outline:3px solid #ffc845;outline-offset:-3px}`;
  // Single-version previews set IVY_DESIGN_DEFAULT and need no switcher.
  if (!window.IVY_DESIGN_DEFAULT) { document.head.appendChild(css); document.body.prepend(bar); }
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || b.dataset.v === mode) return;
    try { sessionStorage.setItem("ivy-design", b.dataset.v); } catch {}
    const u = new URL(location.href);
    if (u.searchParams.has("v")) { u.searchParams.set("v", b.dataset.v); location.replace(u); } else location.reload();
  });

  const section = () => {
    const h = location.hash.slice(1) || "home";
    if (/^(courses|(exams|topics|exam|topic|review|set)-.*)$/.test(h)) return "courses";
    if (/^(instructors|instructor-login|dashboard.*)$/.test(h)) return "instructors";
    return h === "try" ? "home" : h;
  };
  const courseId = () => (location.hash.match(/^#(?:exams|topics|exam|topic|review|set)-([a-z0-9]+)/) || [])[1];
  const mark = (nav, test) => nav.querySelectorAll("a").forEach((a) => {
    if (test(a)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const follow = (fn) => { fn(); addEventListener("hashchange", fn); };
  const icon = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const I = {
    home: icon("M4 11l8-7 8 7v9h-5v-6H9v6H4z"), courses: icon("M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"),
    instructors: icon("M4 5h16v10H4zM12 15v5M8 20h8"), about: icon("M12 11v6M12 7v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"),
    stats: icon("M5 20V11M12 20V4M19 20v-6"), campuses: icon("M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 7.500v4"),
  };

  if (mode === "b") {
    const nav = el(`<nav class="b-tabbar" aria-label="Sections">${[["home", "Home"], ["courses", "Courses"], ["instructors", "Instructors"], ["about", "About"]]
      .map(([k, n]) => `<a href="#${k}">${I[k]}<span>${n}</span></a>`).join("")}</nav>`);
    document.body.appendChild(nav);
    follow(() => mark(nav, (a) => a.hash.slice(1) === section()));
  }

  if (mode === "c") {
    const side = el(`<aside class="c-side"><nav aria-label="Sections">${[["home", "Home"], ["courses", "Courses"], ["stats", "Stats"], ["campuses", "Campuses"], ["instructors", "Instructors"], ["about", "About"]]
      .map(([k, n]) => `<a href="#${k}" data-k="${k}">${I[k]}<span>${n}</span></a>`).join("")}</nav>
      <nav aria-label="Courses" class="c-side-courses"><h2>Go to a course</h2>${window.IVY_DATA.courses.map((c) => `<a href="#exams-${c.id}" data-c="${c.id}"></a>`).join("")}</nav></aside>`);
    window.IVY_DATA.courses.forEach((c) => { side.querySelector(`[data-c="${c.id}"]`).textContent = c.code; });
    document.getElementById("main").before(side);
    follow(() => mark(side, (a) => (a.dataset.c ? a.dataset.c === courseId() : a.dataset.k === section())));
  }
})();
