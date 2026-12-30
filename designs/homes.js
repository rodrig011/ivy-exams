// Home pages for the three proposed redesigns (preview only). app.js calls IVY_HOMES[design](kit)
// and then wires the live sample question inside the returned markup.
(function () {
  const courseStats = (c) => ({
    exams: c.exams.length,
    questions: c.exams.reduce((n, e) => n + e.questions.length, 0),
  });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const doneIn = (progress, c) => {
    const all = progress.all();
    let done = 0, total = 0;
    c.exams.forEach((e) => e.questions.forEach((_, i) => { total++; if (all[`${c.id}/${e.id}/${i}`]) done++; }));
    return { done, total };
  };
  const campusList = (CAMPUSES) => Object.entries(CAMPUSES).map(([id, k]) => ({ id, ...k, live: k.live !== false }));

  // ---------- A: exam sheet. White paper, serif headings, the tutor writes in the margin. ----------
  function homeA({ esc, CAMPUS, CAMPUSES, demoHTML }) {
    return `
      <section class="a-hero a-in">
        <h1>Practice past Ivy&nbsp;Tech exams, with the explanation right where you went wrong.</h1>
        <div class="a-open">
          <p class="a-lede">Type your answer the way you would on the exam. Miss it and you see the mistake you probably made, then every step, explained by students who already passed the class.</p>
          <div><div class="cta"><a class="btn brand-btn" href="#courses">Browse courses</a><a class="btn ghost" href="#instructors">For instructors</a></div>
          <p class="a-small">Free, and no account needed.</p></div>
        </div>
        <div class="a-sheet" id="try">
          <aside class="a-margin">
            <img src="${CAMPUS.head}" width="160" height="160" alt="" />
            <p>Try this one. Get it wrong on purpose and I’ll show you where it went off.</p>
            <p class="a-small">Sample question. Real exams are added once instructors approve them.</p>
          </aside>
          <div class="a-sheet-body">${demoHTML()}</div>
        </div>
      </section>

      <section class="a-how">
        <div class="a-in">
          <h2>How a study session goes</h2>
          <ol class="a-steps">
            <li><h3>You answer</h3><p>Questions from past exams, sorted by exam and by topic. You type the final answer, as on the test.</p></li>
            <li><h3>You see why</h3><p>Miss one and the explanation opens at once, starting with the mistake you most likely made.</p></li>
            <li><h3>You go back to it</h3><p>You get more questions on that topic, and a list of what you still need to review.</p></li>
          </ol>
        </div>
      </section>

      <section class="a-compare a-in">
        <h2>Why not just study the PDF?</h2>
        <div class="a-cols">
          <div class="a-pdf">
            <h3>A past exam PDF</h3>
            <ul><li>Shows what was on the test</li><li>Sometimes an answer key</li><li>Nothing about why your answer was wrong</li></ul>
          </div>
          <div class="a-ivy">
            <h3>Ivy Exams</h3>
            <ul><li>Checks the answer you type</li><li>Names the mistake you probably made</li><li>Gives you more questions on that topic</li><li>Keeps a list of what’s left to review</li></ul>
          </div>
        </div>
      </section>

      <section class="a-team a-in">
        <img src="${CAMPUS.mascot}" width="723" height="900" loading="lazy" alt="${esc(CAMPUS.alt)}" />
        <div>
          <h2>Who writes the explanations</h2>
          <p class="a-lede">Ivy Exams is run by Ivy Tech students. Each course has its own team.</p>
          <dl class="a-roles">
            <div><dt>Explainers</dt><dd>Students who already passed the course will record a short video for each question. Until then, you get the written steps.</dd></div>
            <div><dt>Reviewers</dt><dd>A second team member will check each explanation before it is published.</dd></div>
            <div><dt>Instructors</dt><dd>Only exams that instructors approve are published, and they can ask for changes at any time.</dd></div>
          </dl>
          <a class="btn ghost" href="#about">Join the content team</a>
        </div>
      </section>

      <section class="a-inst">
        <div class="a-in">
          <h2>For instructors</h2>
          <ul>
            <li>Only exams you approve, never exams still in use this term.</li>
            <li>Explanations teach the method, not just the answer.</li>
            <li>You can request edits or removal at any time.</li>
          </ul>
          <a class="btn brand-btn" href="#instructors">How we work with instructors</a>
        </div>
      </section>

      <section class="a-camp a-in">
        <h2>Lafayette is first. Other campuses will follow.</h2>
        <ul class="a-heads">${campusList(CAMPUSES).map((c) => `
          <li><img src="${c.head}" width="160" height="160" loading="lazy" alt="" /><span><strong>${esc(c.name)}</strong>${c.live ? "Open now" : "Coming soon"}</span></li>`).join("")}
        </ul>
        <a class="a-link" href="#campuses">See every campus</a>
      </section>`;
  }

  // ---------- B: campus poster. Full-bleed green, big type, the mascot up front, courses as a big list. ----------
  function homeB({ esc, CAMPUS, CAMPUSES, DATA, demoHTML }) {
    return `
      <section class="b-hero">
        <div class="b-hero-in">
          <div class="b-hero-text">
            <p class="b-where">Ivy Tech ${esc(CAMPUS.name)}</p>
            <h1>Study for your next exam on the last one.</h1>
            <p class="b-lede">Past exam questions with step-by-step explanations from students who passed the class. Miss one and you see why, right away.</p>
            <div class="cta"><a class="btn b-gold" href="#courses">Start practicing</a><a class="btn b-line" href="#try">Try a question</a></div>
          </div>
          <img class="b-mascot" src="${CAMPUS.mascot}" width="723" height="900" alt="${esc(CAMPUS.alt)}" fetchpriority="high" />
        </div>
      </section>

      <section class="b-try" id="try">
        <div class="b-card">${demoHTML()}</div>
        <aside class="b-try-side">
          <h2>Try one now</h2>
          <p>Solve it on paper, then type your final answer. Get it wrong on purpose to see what happens next.</p>
          <p class="b-note">Sample question. Real exams are added once instructors approve them. Free, no account needed.</p>
        </aside>
      </section>

      <section class="b-courses">
        <div class="b-row-h"><h2>Courses</h2><a href="#courses">All courses</a></div>
        <div class="b-tiles">${DATA.courses.map((c) => { const s = courseStats(c); return `
          <a class="b-tile" href="#exams-${c.id}">
            <span class="b-code">${esc(c.code)}</span>
            <span class="b-name">${esc(c.name)}</span>
            <span class="b-meta">${plural(s.exams, "exam")} · ${plural(s.questions, "question")}</span>
          </a>`; }).join("")}
        </div>
        <p class="b-note">Sample questions for now.</p>
      </section>

      <section class="b-how">
        <div class="b-in">
          <h2>How it works</h2>
          <ol>
            <li><b>Answer</b><p>Type the final answer, like on the real exam. Study by exam or by topic.</p></li>
            <li><b>See why</b><p>Miss it and the explanation starts right away, with the mistake you probably made.</p></li>
            <li><b>Go again</b><p>More questions on that topic until you get it, plus a list of what’s left.</p></li>
          </ol>
        </div>
      </section>

      <section class="b-camps">
        <div class="b-in">
          <h2>One campus at a time</h2>
          <p>Each Ivy Tech campus gets its own student team and its own mascot. Lafayette is open now.</p>
          <ul>${campusList(CAMPUSES).map((c) => `
            <li class="${c.live ? "live" : ""}"><img src="${c.head}" width="160" height="160" loading="lazy" alt="" /><strong>${esc(c.name)}</strong><span>${c.live ? "Open now" : "Coming soon"}</span></li>`).join("")}
          </ul>
          <a class="btn b-line dark" href="#campuses">See every campus</a>
        </div>
      </section>

      <section class="b-inst">
        <div class="b-in">
          <div><h2>Teach at Ivy Tech?</h2><p>We only publish exams you approve, never exams still in use this term. Explanations teach the method, and you can ask for edits or removal at any time.</p></div>
          <a class="btn b-gold" href="#instructors">For instructors</a>
        </div>
      </section>`;
  }

  // ---------- C: study desk. App shell with a sidebar; home is a workspace, not a landing page. ----------
  function homeC({ esc, DATA, progress, demoHTML }) {
    return `
      <div class="c-home">
        <header class="c-greet">
          <h1>Practice past exams</h1>
          <p>Pick a course or try the sample question. Your progress stays in this browser, and you don’t need an account.</p>
        </header>
        <div class="c-grid">
          <section class="c-panel c-demo" id="try" aria-labelledby="c-try-h">
            <div class="c-panel-h"><h2 id="c-try-h">Try a question</h2><span class="c-tag">Sample</span></div>
            ${demoHTML()}
          </section>
          <div class="c-col">
            <section class="c-panel" aria-labelledby="c-courses-h">
              <div class="c-panel-h"><h2 id="c-courses-h">Courses</h2><a href="#courses">All</a></div>
              <ul class="c-courses">${DATA.courses.map((c) => { const p = doneIn(progress, c); return `
                <li><a href="#exams-${c.id}">
                  <span class="c-code">${esc(c.code)}</span>
                  <span class="c-name">${esc(c.name)}</span>
                  <span class="c-count">${p.done}/${p.total}</span>
                  <span class="c-bar" aria-hidden="true"><i style="width:${p.total ? Math.round((p.done / p.total) * 100) : 0}%"></i></span>
                </a></li>`; }).join("")}
              </ul>
              <p class="c-fine">Sample questions until instructors approve real exams.</p>
            </section>
            <section class="c-panel" aria-labelledby="c-how-h">
              <div class="c-panel-h"><h2 id="c-how-h">How it works</h2></div>
              <ol class="c-flow">
                <li><b>Answer</b> Type the final answer, as on the exam.</li>
                <li><b>See why</b> A miss opens the explanation, starting with the mistake you probably made.</li>
                <li><b>Review</b> More questions on that topic, and a list of what’s left.</li>
              </ol>
            </section>
            <section class="c-panel c-inst" aria-labelledby="c-inst-h">
              <div class="c-panel-h"><h2 id="c-inst-h">For instructors</h2></div>
              <p>Only exams you approve, never exams in use this term. You can ask for edits or removal at any time.</p>
              <a class="btn ghost" href="#instructors">How we work with instructors</a>
            </section>
          </div>
        </div>
      </div>`;
  }

  window.IVY_HOMES = { a: homeA, b: homeB, c: homeC };
})();
