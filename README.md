# Ivy Exams

Student-made study site for Ivy Tech Community College: past exams organized by course and topic, practiced question by question, with explained solutions.

## Run locally

No build step. From this folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Pages

- `#home` landing page (hero, stats, call to action)
- `#courses` course tiles grouped by department, with search
- `#exams-<courseId>` / `#topics-<courseId>` study by exam or by topic, with progress counts
- `#exam-<courseId>--<examId>` / `#topic-<courseId>--<topic>` study view: question list on the left, pick an answer, Submit, see the solution

Progress and dark/light theme are saved in the browser (localStorage). Keyboard: ← / → to move, A–E to pick, Enter to submit.

The layout follows the structure of Boilerexams; the code, wording, illustrations and logo here are Ivy Exams' own. The footer line about the collaboration is `AFFILIATION_TEXT` in `app.js`.

## Adding content

Edit `data.js`. Courses are grouped on the Courses page by `department` (Mathematics, Chemistry, Physics in the demo). Each course has a `department`, `topics` and `exams`; each question has `topic`, `prompt`, `choices`, `answer` (0-based index) and `solution`. Free-response questions (type the final answer, hints reveal the steps one at a time) use `type: "free"`; the fields are listed at the top of `data.js`. Math uses LaTeX between `$...$` (rendered with MathJax from a CDN).

The current questions are placeholders, not real Ivy Tech exams.

## Hosting

It's a static site, so it works on GitHub Pages, Netlify, Vercel or Cloudflare Pages as-is.

## Ask the Tutor (Claude)

After a student answers (or opens the explanation), an "Ask the Tutor" box lets them ask follow-up questions. The tutor's instructions live in `tutor-prompt.js`: it guides with hints, uses the approved solution as the answer key, and declines to solve graded work.

- **Inside the claude.ai preview** it uses the artifact's built-in Claude access (no key needed).
- **On Vercel** it calls `api/tutor.js`, which loads the question from `data.js` on the server (so the endpoint only tutors on Ivy Exams questions) and calls Claude (`claude-opus-5-5`, low effort, server-side fallbacks on) with the official `@anthropic-ai/sdk`.
  1. Import this folder as a Vercel project (no build command needed).
  2. In Project Settings > Environment Variables add `ANTHROPIC_API_KEY` (from console.anthropic.com). Never put the key in the browser code.
  3. Turn on a Vercel Firewall rate-limit rule for `/api/tutor`; the in-code limit is only a backstop.
- **Anywhere else** (a plain static host) the box stays hidden and the rest of the site works as before.

## Instructor accounts

Only instructors sign in; students use the site without an account (their progress stays in their browser).

**Students have `@ivytech.edu` emails too**, so the domain alone must never open the Instructor View. Two ways in:

1. **Sign in with IvyLearn (best).** Once Ivy Tech's IvyLearn admins approve the Ivy Exams LTI 1.3 app, instructors open it from their course. The signed launch from Canvas includes the user's role in that course (`https://purl.imsglobal.org/spec/lti/claim/roles`). Only `Instructor` (and optionally `TeachingAssistant`) opens the Instructor View, and only for that course. Students who launch get the student view. The launch signature is checked against IvyLearn's public keys, so it can't be faked from a browser.
2. **Email sign-in link, allowlist only (until IvyLearn is connected).** A one-time link is sent only to addresses on a list the team keeps on the server. Each address is added by hand after checking the person in Ivy Tech's public faculty directory (and with the department chair when unsure), together with the courses they teach. Nobody picks their own courses. Anyone else gets "Request access", which the team reviews.

Also on the live site: links expire in 15 minutes and work once; sessions expire; every approve/hide/tip is logged with who and when; student data is anonymous counts unless the course is connected to IvyLearn, and then only that course's instructor sees names.

**In this demo** (`#instructor-login`): "Sign In with IvyLearn" simulates the launch; the only allowlisted email is `demo.instructor@ivytech.edu` (`APPROVED_INSTRUCTORS` in app.js); any other email gets the request-access form. Everything is stored in the browser and all numbers are sample data.

## Instructor View and IvyLearn (Canvas)

`#dashboard-<course>--<section>` (sections: week, topics, answers, sets, students, questions, ivylearn). All numbers are sample data.

- **This Week**: countdown to the next exam, the 3 topics to reteach with the top wrong answer, "Show in Class" (projector mode: question, then what students answered, then the method), "Did your review work?" (before/after once a topic is marked reviewed), study-time heat map.
- **Practice Sets**: mixed (interleaved) sets from chosen topics, shared as `#set-<course>--<topic.slugs>--<n>`.
- **Wrong Answers**: answer spread per question; instructor tips are shown to students right after they miss that question.
- **Students**: only when the course is connected to IvyLearn. Students never get an Ivy Exams account; IvyLearn identifies them.

IvyLearn is Ivy Tech's Canvas. Plan: (1) today, add set links to modules as external URLs; (2) an LTI 1.3 app approved by Ivy Tech's IvyLearn admins: course navigation link, deep linking from modules, LTI launch (no student sign-up), Assignment and Grade Services for optional completion credit, Names and Role Provisioning for the roster, Canvas API for exam dates.

## Campuses

`#campuses`: Lafayette is live; the other locations from ivytech.edu's campus list show "Coming soon". Add a campus to `CAMPUSES` in app.js to make it live.

## Deploying the demo (Vercel)

1. Push this folder to a GitHub repo (`ivy-exams`).
2. On vercel.com, sign in with GitHub, **Add New → Project**, import `ivy-exams`, keep the defaults (no build step) and **Deploy**.
3. Optional: **Analytics** tab → enable Web Analytics (the page only loads it on `*.vercel.app` or an `ivyexams.*` domain).
4. After the first deploy, change `og:image` in `index.html` to the full URL (e.g. `https://ivy-exams.vercel.app/og.png`) so link previews show the picture.
5. Ask the Tutor stays hidden until `ANTHROPIC_API_KEY` is set under **Settings → Environment Variables**.

## External services

In use now:
- **MathJax** (jsdelivr): renders the math.
- **MathLive** (jsdelivr, open source): the math keyboard for typed answers. If it can't load, the plain box and the symbol bar still work.
- **Compute Engine** (`@cortex-js/compute-engine`, pinned in `js/answer-check.js`, loaded from esm.run only when a free-response question shows): symbolic answer checking. If it can't load, grading falls back to the plain grader in `tutor-prompt.js`. Tests: open `tests/answer-check.test.html` from a local server at the site root.
- **Vercel**: hosting and the `api/tutor` function.

Planned, each needs an account and a key in Vercel's environment variables (never in the code):
| Need | Service | Notes |
|---|---|---|
| AI tutor | Claude API (Anthropic) | `ANTHROPIC_API_KEY`; code is ready in `api/tutor.js` |
| Turn exam PDFs/photos into questions | Mathpix (or Claude reading the PDF) | for the team's content workflow, not for students |
| Instructor allowlist + answer counts | Supabase | allowlist and anonymous counts; see "Instructor accounts" |
| Sign-in links, Monday email | Resend | sends from a team domain |
| Graph questions | Desmos API or GeoGebra | Desmos needs a free API key |
| IvyLearn (Canvas) app | ltijs (LTI 1.3) | needs Ivy Tech IvyLearn admin approval |
| Error alerts | Sentry | |
| Forms (feedback, campus teams) | Tally | |

Student names from IvyLearn are FERPA-protected: don't send them to any third-party service without Ivy Tech's approval.

## Redesign preview (December 2026)

Three proposed designs live in `designs/` and are off by default, so the site looks the same until one is chosen.
Open the site with `?v=a` (exam sheet), `?v=b` (campus poster) or `?v=c` (study desk) to see one; a bar at the top switches between them and the current design.
`designs/homes.js` holds the three home pages, `designs/shell.js` the switcher, B's tab bar and C's sidebar, and `designs/<version>.css` the look of every page.
Once one is chosen, make it the default in `index.html` and remove the other two and the switcher.
