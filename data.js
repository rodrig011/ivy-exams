// Sample data for Ivy Exams. All questions below are PLACEHOLDERS written for the demo.
// Replace with real past-exam content (with permission) as it is collected.
// Math can be written with LaTeX between $...$ (inline) or $$...$$ (display).
//
// Optional fields on a question:
//   video:    URL of the recorded explanation (YouTube link or .mp4). Shown in the player when present.
//   steps:    array of short steps for the step-by-step player. Defaults to the sentences of `solution`.
//   mistakes: { choiceIndex: "why someone picks this wrong answer" }, shown when a student picks it.
//   explainer: name of the team member who explains it (defaults to the course team).
//
// Free-response questions (the student types a final answer) use type: "free" and:
//   answer:    a number, an array of numbers in any order (e.g. both roots), or a string
//   accept:    other written forms that count as correct, e.g. ["5/2, -1"]
//   tolerance: how close a number must be (default 0.5% of the answer); unit / placeholder: shown by the box
//   steps:     shown one at a time as hints, and in the step-by-step player
//   mistakes:  { "<common wrong answer>": "why students get it" }
//   expr:      true when the answer is an expression in x, y, ... (checked at sample points)
//
// Symbolic checking (js/answer-check.js, Compute Engine). Optional on a free-response question:
//   latex:  the answer key in LaTeX, e.g. "x^2+2x+1", "\\{-3, 2\\}", "y=2x+1"
//   check:  "equivalent" (default): any equivalent form counts, e.g. (x+1)^2 for x^2+2x+1
//           "exact":   only the same simplified form counts ("simplify this" questions)
//           "numeric": a number within `tol` (absolute; default 1% of the answer)
//           "set":     an unordered list, e.g. "x=2, x=-3", "{2,-3}" or "\\pm 3"
//           "antiderivative": same function up to a constant, and the student must add one (+C)
//           "interval": inequalities or interval notation, e.g. "x<1 \\text{ or } x>3", "[2,\\infty)"
//   tol:    tolerance for "numeric" (and for the elements of a "set")
//   vars:   extra variable names to sample, e.g. ["t"] (found automatically otherwise)
//   angleUnits: "either" to read 90^\\circ as \\frac{\\pi}{2} (by default the degree sign is ignored)
// Examples and every rule are in the comment at the top of js/answer-check.js.
// Without `latex`, the key comes from `answer`. With no `check` (or "equivalent"), an answer the old
// grader accepted (DNE, units, `accept`, `tolerance`) still counts; every other check is decided by
// the checker alone. Each attempt saves its `reason` in progress so wrong grades can be audited.


const MATH136_FR = {
  id: "exam3-fall2025",
  name: "Exam 3",
  term: "Fall 2025",
  questions: [
    {
      type: "free", topic: "Linear Functions",
      prompt: "A phone plan costs a flat fee plus a charge per GB. Using 3 GB costs 41 dollars and using 7 GB costs 61 dollars. How much does the plan cost per GB?",
      answer: 5, unit: "dollars per GB", placeholder: "e.g. 4.5",
      steps: [
        "Treat each month as a point (GB, cost): $(3, 41)$ and $(7, 61)$.",
        "The cost per GB is the slope: $m = \\dfrac{61 - 41}{7 - 3}$.",
        "$m = \\dfrac{20}{4} = 5$ dollars per GB."
      ],
      mistakes: { "20": "$20$ is the change in cost. Divide it by the change in GB, which is $4$.", "0.2": "That is GB per dollar. Put the change in cost on top." },
      solution: "The cost per GB is the slope between $(3, 41)$ and $(7, 61)$: $\\frac{61-41}{7-3} = \\frac{20}{4} = 5$ dollars per GB."
    },
    {
      type: "free", topic: "Quadratics",
      prompt: "Solve $2x^2 - 3x - 5 = 0$. Enter both solutions separated by a comma.",
      answer: [2.5, -1], accept: ["5/2, -1", "-1, 5/2"], placeholder: "e.g. 3, -1/2",
      steps: [
        "Look for two numbers that multiply to $2 \\cdot (-5) = -10$ and add to $-3$: they are $-5$ and $2$.",
        "Split the middle term: $2x^2 - 5x + 2x - 5 = x(2x - 5) + 1(2x - 5) = (2x - 5)(x + 1)$.",
        "Set each factor to zero: $2x - 5 = 0$ gives $x = \\frac{5}{2}$, and $x + 1 = 0$ gives $x = -1$."
      ],
      mistakes: { "5, -1": "Divide by the leading coefficient: $2x - 5 = 0$ gives $x = \\frac{5}{2}$, not $5$.", "-2.5, 1": "The signs are flipped. Set each factor equal to zero and solve." },
      solution: "Factor: $2x^2 - 3x - 5 = (2x - 5)(x + 1) = 0$, so $x = \\frac{5}{2}$ or $x = -1$."
    },
    {
      type: "free", topic: "Exponentials & Logs",
      prompt: "Solve for $x$: $3^{x+1} = 81$.",
      answer: 3, placeholder: "e.g. 2",
      steps: [
        "Write $81$ as a power of $3$: $81 = 3^4$.",
        "Same base on both sides, so the exponents are equal: $x + 1 = 4$.",
        "$x = 3$."
      ],
      mistakes: { "4": "$4$ is the value of $x + 1$. Subtract $1$.", "26": "You divided $81$ by $3$ and subtracted $1$. Rewrite $81$ as a power of $3$ instead." },
      solution: "$81 = 3^4$, so $3^{x+1} = 3^4$ and $x + 1 = 4$, giving $x = 3$."
    },
    {
      type: "free", topic: "Exponentials & Logs",
      prompt: "You invest 2,000 dollars at 6% interest compounded yearly. How much is it worth after 3 years? Round to the nearest cent.",
      answer: 2382.03, tolerance: 0.01, unit: "dollars", placeholder: "e.g. 1234.56",
      steps: [
        "Compound interest: $A = P(1 + r)^t$ with $P = 2000$, $r = 0.06$, $t = 3$.",
        "$(1.06)^3 = 1.191016$.",
        "$A = 2000 \\times 1.191016 = 2382.03$ dollars."
      ],
      mistakes: { "2360": "That is simple interest ($2000 + 3 \\times 120$). Compound interest earns interest on the interest.", "2120": "That is only one year. Raise $1.06$ to the 3rd power." },
      solution: "$A = 2000(1.06)^3 = 2000 \\times 1.191016 \\approx 2382.03$ dollars."
    },
    {
      type: "free", topic: "Rational Functions",
      prompt: "Find the vertical asymptote of $f(x) = \\dfrac{x + 2}{x - 4}$. Enter the value of $x$.",
      answer: 4, placeholder: "e.g. -3",
      steps: [
        "A vertical asymptote happens where the denominator is zero and the numerator is not.",
        "$x - 4 = 0$ gives $x = 4$, and the numerator there is $6 \\neq 0$."
      ],
      mistakes: { "-2": "$x = -2$ makes the numerator zero. That is the $x$-intercept, not the asymptote.", "-4": "Solve $x - 4 = 0$: the sign flips, so $x = 4$." },
      solution: "Set the denominator to zero: $x - 4 = 0$, so $x = 4$. The numerator is $6$ there, so it is a vertical asymptote."
    },
    {
      type: "free", topic: "Systems of Equations",
      prompt: "Solve the system and enter the value of $y$: $\\quad x + y = 10, \\quad 2x - y = 5$.",
      answer: 5, placeholder: "e.g. 7",
      steps: [
        "Add the two equations to cancel $y$: $3x = 15$.",
        "$x = 5$.",
        "Substitute into $x + y = 10$: $5 + y = 10$, so $y = 5$."
      ],
      mistakes: { "15": "$15$ is $3x$. Solve for $x$ first, then find $y$." },
      solution: "Adding the equations gives $3x = 15$, so $x = 5$. Then $y = 10 - 5 = 5$."
    }
  ]
};

const CHEM111 = {
  id: "chem111",
  code: "CHEM 111",
  name: "Chemistry I",
  department: "Chemistry",
  description: "Atomic structure, the mole, stoichiometry, gases, solutions and thermochemistry.",
  topics: ["The Mole", "Stoichiometry", "Gas Laws", "Solutions", "Atomic Structure"],
  exams: [
    {
      id: "exam1-fall2025", name: "Exam 1", term: "Fall 2025",
      questions: [
        {
          type: "free", topic: "The Mole",
          prompt: "How many moles are in 36.0 g of water, $\\text{H}_2\\text{O}$? Use molar masses H = 1.01 g/mol and O = 16.00 g/mol.",
          answer: 2.00, tolerance: 0.01, unit: "mol", placeholder: "e.g. 1.50",
          steps: [
            "Molar mass of water: $2(1.01) + 16.00 = 18.02$ g/mol.",
            "Moles = mass ÷ molar mass: $\\dfrac{36.0}{18.02}$.",
            "$= 2.00$ mol."
          ],
          mistakes: { "648.72": "You multiplied by the molar mass. Grams divided by g/mol gives moles.", "2.25": "Water has two hydrogens: its molar mass is $18.02$, not $16.00$." },
          solution: "$M(\\text{H}_2\\text{O}) = 18.02$ g/mol, so $n = \\frac{36.0 \\text{ g}}{18.02 \\text{ g/mol}} = 2.00$ mol."
        },
        {
          topic: "Atomic Structure",
          prompt: "How many neutrons are in an atom of $^{37}\\text{Cl}$ (atomic number 17)?",
          choices: ["$17$", "$20$", "$37$", "$54$"],
          answer: 1,
          mistakes: { 0: "$17$ is the number of protons.", 2: "$37$ is the mass number: protons plus neutrons.", 3: "Subtract the atomic number from the mass number instead of adding." },
          solution: "Neutrons = mass number − atomic number = $37 - 17 = 20$."
        },
        {
          type: "free", topic: "Stoichiometry",
          prompt: "For $2\\text{H}_2 + \\text{O}_2 \\rightarrow 2\\text{H}_2\\text{O}$, how many moles of water form from 3.0 mol of $\\text{O}_2$ with plenty of $\\text{H}_2$?",
          answer: 6.0, unit: "mol", placeholder: "e.g. 4.0",
          steps: [
            "Use the mole ratio from the balanced equation: $1$ mol $\\text{O}_2$ makes $2$ mol $\\text{H}_2\\text{O}$.",
            "$3.0 \\text{ mol O}_2 \\times \\dfrac{2 \\text{ mol H}_2\\text{O}}{1 \\text{ mol O}_2} = 6.0$ mol."
          ],
          mistakes: { "3": "The coefficients matter: each $\\text{O}_2$ makes two waters.", "1.5": "The ratio is upside down. Put the unit you want on top." },
          solution: "The ratio is 2 mol water per 1 mol $\\text{O}_2$: $3.0 \\times 2 = 6.0$ mol $\\text{H}_2\\text{O}$."
        },
        {
          type: "free", topic: "Gas Laws",
          prompt: "A gas fills 4.0 L at 1.0 atm. At constant temperature, what is its volume at 2.5 atm?",
          answer: 1.6, unit: "L", placeholder: "e.g. 2.4",
          steps: [
            "Constant temperature means Boyle's law: $P_1 V_1 = P_2 V_2$.",
            "$V_2 = \\dfrac{P_1 V_1}{P_2} = \\dfrac{1.0 \\times 4.0}{2.5}$.",
            "$V_2 = 1.6$ L. Higher pressure, smaller volume."
          ],
          mistakes: { "10": "Pressure and volume are inversely related: more pressure means less volume, so divide." },
          solution: "Boyle's law: $V_2 = \\frac{P_1 V_1}{P_2} = \\frac{(1.0)(4.0)}{2.5} = 1.6$ L."
        },
        {
          type: "free", topic: "Solutions",
          prompt: "What is the molarity of a solution made by dissolving 0.50 mol of NaCl in enough water to make 250 mL of solution?",
          answer: 2.0, unit: "M", placeholder: "e.g. 0.75",
          steps: [
            "Molarity is moles of solute per liter of solution: $M = \\dfrac{n}{V}$.",
            "Convert the volume to liters: $250 \\text{ mL} = 0.250$ L.",
            "$M = \\dfrac{0.50}{0.250} = 2.0$ M."
          ],
          mistakes: { "0.002": "Convert mL to liters before dividing: $250$ mL is $0.250$ L.", "0.125": "You multiplied. Molarity is moles divided by liters." },
          solution: "$M = \\frac{0.50 \\text{ mol}}{0.250 \\text{ L}} = 2.0$ M."
        }
      ]
    }
  ]
};

const PHYS101 = {
  id: "phys101",
  code: "PHYS 101",
  name: "Introductory Physics I",
  department: "Physics",
  description: "Motion, forces, energy and momentum, with algebra and trigonometry.",
  topics: ["Kinematics", "Newton's Laws", "Energy", "Momentum"],
  exams: [
    {
      id: "exam1-fall2025", name: "Exam 1", term: "Fall 2025",
      questions: [
        {
          type: "free", topic: "Kinematics",
          prompt: "A car starts from rest and speeds up at $3.0 \\text{ m/s}^2$ for $4.0$ s. How far does it travel?",
          answer: 24, unit: "m", placeholder: "e.g. 18",
          steps: [
            "Starting from rest means $v_0 = 0$. Use $\\Delta x = v_0 t + \\tfrac{1}{2} a t^2$.",
            "$\\Delta x = 0 + \\tfrac{1}{2}(3.0)(4.0)^2$.",
            "$\\Delta x = \\tfrac{1}{2}(3.0)(16) = 24$ m."
          ],
          mistakes: { "12": "Square the time: $(4.0)^2 = 16$, not $8$.", "48": "Don't forget the $\\tfrac{1}{2}$ in $\\tfrac{1}{2}at^2$." },
          solution: "$\\Delta x = \\tfrac{1}{2} a t^2 = \\tfrac{1}{2}(3.0)(4.0)^2 = 24$ m."
        },
        {
          type: "free", topic: "Newton's Laws",
          prompt: "A net force of 30 N acts on a 6.0 kg box. What is its acceleration?",
          answer: 5, unit: "m/s²", placeholder: "e.g. 2.5",
          steps: [
            "Newton's second law: $F_{net} = m a$, so $a = \\dfrac{F_{net}}{m}$.",
            "$a = \\dfrac{30}{6.0} = 5.0 \\text{ m/s}^2$."
          ],
          mistakes: { "180": "You multiplied. Acceleration is force divided by mass.", "0.2": "Mass divided by force is upside down: $a = F/m$." },
          solution: "$a = F_{net}/m = 30 \\text{ N} / 6.0 \\text{ kg} = 5.0 \\text{ m/s}^2$."
        },
        {
          topic: "Energy",
          prompt: "A 2.0 kg ball is dropped from 5.0 m. Ignoring air resistance, what is its speed just before it hits the ground? ($g = 9.8 \\text{ m/s}^2$)",
          choices: ["$4.9$ m/s", "$9.9$ m/s", "$49$ m/s", "$98$ m/s"],
          answer: 1,
          mistakes: { 0: "That is $g/2$. Set $mgh = \\tfrac{1}{2}mv^2$ and solve for $v$.", 2: "$49$ is $v^2/2$. Take the square root of $2gh = 98$.", 3: "$98$ is $v^2$. Take the square root." },
          solution: "Energy is conserved: $mgh = \\tfrac{1}{2}mv^2$, so $v = \\sqrt{2gh} = \\sqrt{2(9.8)(5.0)} = \\sqrt{98} \\approx 9.9$ m/s."
        },
        {
          type: "free", topic: "Momentum",
          prompt: "A 1,000 kg car moving at 20 m/s hits a parked 1,500 kg car and they stick together. What is their speed right after the collision?",
          answer: 8, unit: "m/s", placeholder: "e.g. 12",
          steps: [
            "Momentum is conserved: total momentum before = total momentum after.",
            "Before: $(1000)(20) + (1500)(0) = 20{,}000 \\text{ kg·m/s}$.",
            "After, they move together: $(1000 + 1500) v = 20{,}000$, so $v = 8.0$ m/s."
          ],
          mistakes: { "13.33": "You divided by $1{,}500$ only. After they stick, both cars move: use $2{,}500$ kg.", "20": "Momentum is shared with the parked car, so the speed must drop." },
          solution: "$m_1 v_1 = (m_1 + m_2) v$: $v = \\frac{(1000)(20)}{2500} = 8.0$ m/s."
        }
      ]
    }
  ]
};

window.IVY_DATA = {
  courses: [
    {
      id: "math136",
      code: "MATH 136",
      name: "College Algebra",
      department: "Mathematics",
      description: "Functions, graphs, polynomial, rational, exponential and logarithmic functions, systems of equations.",
      topics: ["Linear Functions", "Quadratics", "Exponentials & Logs", "Rational Functions", "Systems of Equations"],
      exams: [
        {
          id: "exam1-fall2025",
          name: "Exam 1",
          term: "Fall 2025",
          questions: [
            {
              topic: "Linear Functions",
              prompt: "Find the slope of the line passing through $(2, 5)$ and $(6, 13)$.",
              choices: ["$1$", "$2$", "$4$", "$\\frac{1}{2}$"],
              answer: 1,
              steps: [
                "Slope means rise over run: $m = \\dfrac{y_2 - y_1}{x_2 - x_1}$.",
                "Rise: $13 - 5 = 8$. Run: $6 - 2 = 4$.",
                "$m = \\dfrac{8}{4} = 2$."
              ],
              mistakes: {
                0: "Check the rise: $13 - 5$ is $8$, not $4$.",
                2: "$4$ is the run ($6 - 2$), not the slope. Divide the rise by it.",
                3: "That is run over rise. Slope is the change in $y$ divided by the change in $x$."
              },
              solution: "Slope is rise over run: $m = \\frac{13 - 5}{6 - 2} = \\frac{8}{4} = 2$."
            },
            {
              topic: "Linear Functions",
              prompt: "Which equation describes the line with slope $-3$ through $(0, 4)$?",
              choices: ["$y = 4x - 3$", "$y = -3x + 4$", "$y = 3x + 4$", "$y = -3x - 4$"],
              answer: 1,
              mistakes: {
                0: "You swapped the slope and the intercept. In $y = mx + b$, the slope multiplies $x$.",
                2: "Watch the sign: the slope is $-3$.",
                3: "The line passes through $(0, 4)$, so the intercept is $+4$."
              },
              solution: "Slope-intercept form is $y = mx + b$. With $m = -3$ and $y$-intercept $b = 4$, we get $y = -3x + 4$."
            },
            {
              topic: "Quadratics",
              prompt: "Solve $x^2 - 5x + 6 = 0$.",
              choices: ["$x = 2, 3$", "$x = -2, -3$", "$x = 1, 6$", "$x = -1, 6$"],
              answer: 0,
              steps: [
                "Look for two numbers that multiply to $6$ and add to $-5$: $-2$ and $-3$.",
                "Factor: $x^2 - 5x + 6 = (x - 2)(x - 3)$.",
                "Set each factor to zero: $x = 2$ or $x = 3$."
              ],
              mistakes: {
                1: "Those make $(x + 2)(x + 3)$ zero, which expands to $+5x$. Set each factor of $(x - 2)(x - 3)$ to zero.",
                2: "$1$ and $6$ multiply to $6$ but add to $7$, not $5$.",
                3: "$-1$ and $6$ multiply to $-6$, not $6$."
              },
              solution: "Factor: $x^2 - 5x + 6 = (x - 2)(x - 3) = 0$, so $x = 2$ or $x = 3$."
            },
            {
              topic: "Quadratics",
              prompt: "What is the vertex of $f(x) = (x - 1)^2 + 4$?",
              choices: ["$(-1, 4)$", "$(1, -4)$", "$(1, 4)$", "$(4, 1)$"],
              answer: 2,
              mistakes: {
                0: "The form is $(x - h)^2$, so $h$ is $+1$, not $-1$.",
                1: "$k$ is added outside the square, so it keeps its sign: $+4$.",
                3: "The coordinates are swapped. The vertex is $(h, k)$."
              },
              solution: "In vertex form $f(x) = a(x - h)^2 + k$, the vertex is $(h, k) = (1, 4)$."
            }
          ]
        },
        {
          id: "exam2-fall2025",
          name: "Exam 2",
          term: "Fall 2025",
          questions: [
            {
              topic: "Exponentials & Logs",
              prompt: "Solve for $x$: $2^{x} = 32$.",
              choices: ["$4$", "$5$", "$6$", "$16$"],
              answer: 1,
              mistakes: {
                0: "$2^4 = 16$, not $32$. Keep doubling: $2, 4, 8, 16, 32$ is five steps.",
                2: "$2^6 = 64$. One doubling too many.",
                3: "$16$ is half of $32$. The question asks for the exponent, not a power of 2."
              },
              solution: "$32 = 2^5$, so $2^x = 2^5$ and $x = 5$."
            },
            {
              topic: "Exponentials & Logs",
              prompt: "Simplify $\\log_3 81$.",
              choices: ["$3$", "$4$", "$27$", "$9$"],
              answer: 1,
              mistakes: {
                0: "$3^3 = 27$, not $81$.",
                2: "$27$ is $3^3$. The log asks for the exponent: $3^{?} = 81$.",
                3: "$9 \\cdot 9 = 81$, but the base is $3$, not $9$."
              },
              solution: "$3^4 = 81$, so $\\log_3 81 = 4$."
            },
            {
              topic: "Rational Functions",
              prompt: "What is the vertical asymptote of $f(x) = \\dfrac{1}{x - 7}$?",
              choices: ["$x = 0$", "$y = 7$", "$x = -7$", "$x = 7$"],
              answer: 3,
              mistakes: {
                0: "$x = 0$ is where the numerator would matter, not here. Set the denominator $x - 7$ to zero.",
                1: "Vertical asymptotes are lines $x = c$, not $y = c$.",
                2: "Sign slip: $x - 7 = 0$ gives $x = +7$."
              },
              solution: "The denominator is zero at $x = 7$ (and the numerator is not), so the vertical asymptote is $x = 7$."
            },
            {
              topic: "Systems of Equations",
              prompt: "Solve the system: $x + y = 10$ and $x - y = 2$.",
              choices: ["$(6, 4)$", "$(4, 6)$", "$(5, 5)$", "$(8, 2)$"],
              answer: 0,
              mistakes: {
                1: "You swapped $x$ and $y$. Check: $4 - 6 = -2$, not $2$.",
                2: "$(5, 5)$ satisfies the first equation but $5 - 5 = 0$, not $2$.",
                3: "$8 + 2 = 10$ works, but $8 - 2 = 6$, not $2$."
              },
              solution: "Add the equations: $2x = 12$, so $x = 6$. Then $y = 10 - 6 = 4$."
            }
          ]
        },
        {
          id: "final-spring2025",
          name: "Final Exam",
          term: "Spring 2025",
          questions: [
            {
              topic: "Rational Functions",
              prompt: "Find the domain of $g(x) = \\dfrac{x + 1}{x^2 - 9}$.",
              choices: ["All real numbers", "$x \\neq 3$", "$x \\neq \\pm 3$", "$x \\neq -1$"],
              answer: 2,
              mistakes: {
                0: "The denominator $x^2 - 9$ is zero at two values, so they must be excluded.",
                1: "$x^2 - 9 = 0$ has two solutions: $3$ and $-3$.",
                3: "$x = -1$ makes the numerator zero, which is allowed. Only the denominator matters."
              },
              solution: "$x^2 - 9 = (x - 3)(x + 3)$ is zero at $x = \\pm 3$, so those values are excluded."
            },
            {
              topic: "Exponentials & Logs",
              prompt: "Expand $\\ln(x^2 y)$.",
              choices: ["$2\\ln x + \\ln y$", "$\\ln x + 2\\ln y$", "$2\\ln x \\cdot \\ln y$", "$(\\ln x)^2 + \\ln y$"],
              answer: 0,
              mistakes: {
                1: "The exponent $2$ belongs to $x$, not $y$.",
                2: "The log of a product is a sum, not a product.",
                3: "$\\ln(x^2) = 2\\ln x$, which is not $(\\ln x)^2$."
              },
              solution: "Use $\\ln(ab) = \\ln a + \\ln b$ and $\\ln(a^n) = n\\ln a$: $\\ln(x^2 y) = 2\\ln x + \\ln y$."
            }
          ]
        },
        MATH136_FR
      ]
    },
    {
      id: "math211",
      code: "MATH 211",
      name: "Calculus I",
      department: "Mathematics",
      description: "Limits, continuity, derivatives and their applications, and an introduction to integration.",
      topics: ["Limits", "Derivatives", "Applications of Derivatives", "Integrals"],
      exams: [
        {
          id: "exam1-fall2025",
          name: "Exam 1",
          term: "Fall 2025",
          questions: [
            {
              topic: "Limits",
              prompt: "Evaluate $\\displaystyle \\lim_{x \\to 3} \\frac{x^2 - 9}{x - 3}$.",
              choices: ["$0$", "$3$", "$6$", "Does not exist"],
              answer: 2,
              steps: [
                "Plug in $x = 3$ first: you get $\\frac{0}{0}$, so simplify before evaluating.",
                "Factor the top: $x^2 - 9 = (x - 3)(x + 3)$.",
                "Cancel $(x - 3)$: for $x \\neq 3$ the expression equals $x + 3$.",
                "Now plug in: $3 + 3 = 6$."
              ],
              mistakes: {
                0: "Plugging in gives $\\frac{0}{0}$. That means simplify first, not that the limit is $0$.",
                1: "After canceling you get $x + 3$. Evaluate it at $x = 3$, not just $x$.",
                3: "$\\frac{0}{0}$ is indeterminate, not undefined. Factor and cancel, and the limit exists."
              },
              solution: "Factor: $\\frac{(x-3)(x+3)}{x-3} = x + 3$ for $x \\neq 3$. The limit is $3 + 3 = 6$."
            },
            {
              topic: "Limits",
              prompt: "Evaluate $\\displaystyle \\lim_{x \\to 0} \\frac{\\sin x}{x}$.",
              choices: ["$0$", "$1$", "$\\infty$", "Does not exist"],
              answer: 1,
              mistakes: {
                0: "$\\sin 0 = 0$, but so is the denominator. $\\frac{0}{0}$ needs the special limit.",
                2: "Both the top and the bottom go to $0$, not just the bottom.",
                3: "The limits from the left and right agree, so the limit exists."
              },
              solution: "This is a standard limit: $\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$."
            },
            {
              topic: "Derivatives",
              prompt: "Find $f'(x)$ if $f(x) = 4x^3 - 2x + 7$.",
              choices: ["$12x^2 - 2$", "$12x^2 + 7$", "$4x^2 - 2$", "$12x^3 - 2$"],
              answer: 0,
              steps: [
                "Use the power rule on each term: $\\frac{d}{dx}x^n = n x^{n-1}$.",
                "$\\frac{d}{dx}(4x^3) = 12x^2$ and $\\frac{d}{dx}(-2x) = -2$.",
                "The derivative of the constant $7$ is $0$, so $f'(x) = 12x^2 - 2$."
              ],
              mistakes: {
                1: "The derivative of a constant like $7$ is $0$.",
                2: "Power rule: bring the $3$ down and multiply, $4 \\cdot 3 = 12$.",
                3: "Lower the exponent by one: $x^3$ becomes $x^2$."
              },
              solution: "Power rule term by term: $\\frac{d}{dx}(4x^3) = 12x^2$, $\\frac{d}{dx}(-2x) = -2$, $\\frac{d}{dx}(7) = 0$."
            }
          ]
        },
        {
          id: "exam2-fall2025",
          name: "Exam 2",
          term: "Fall 2025",
          questions: [
            {
              topic: "Derivatives",
              prompt: "Find $\\frac{d}{dx}\\left[x^2 e^x\\right]$.",
              choices: ["$2x e^x$", "$x^2 e^x$", "$e^x(x^2 + 2x)$", "$2x + e^x$"],
              answer: 2,
              mistakes: {
                0: "You only differentiated the first factor. The product rule needs both terms.",
                1: "$e^x$ is its own derivative, but $x^2$ still changes. Use the product rule.",
                3: "The derivative of a product is not the product of the derivatives, nor their sum."
              },
              solution: "Product rule: $(x^2)' e^x + x^2 (e^x)' = 2x e^x + x^2 e^x = e^x(x^2 + 2x)$."
            },
            {
              topic: "Applications of Derivatives",
              prompt: "At what $x$ does $f(x) = x^2 - 6x + 1$ have a local minimum?",
              choices: ["$x = -3$", "$x = 3$", "$x = 6$", "$x = 1$"],
              answer: 1,
              mistakes: {
                0: "Sign slip: $2x - 6 = 0$ gives $x = +3$.",
                2: "$6$ is the coefficient of $x$. Set $f'(x) = 2x - 6$ to zero instead.",
                3: "$1$ is the constant term, which does not affect where the minimum is."
              },
              solution: "$f'(x) = 2x - 6 = 0$ gives $x = 3$. Since $f''(x) = 2 > 0$, it is a local minimum."
            },
            {
              topic: "Integrals",
              prompt: "Evaluate $\\displaystyle \\int_0^2 3x^2\\,dx$.",
              choices: ["$6$", "$8$", "$12$", "$4$"],
              answer: 1,
              mistakes: {
                0: "$6$ is $3 \\cdot 2$. Find the antiderivative $x^3$ first.",
                2: "$12$ is $3x^2$ at $x = 2$. That is the integrand, not the area.",
                3: "$4$ is $2^2$. The antiderivative of $3x^2$ is $x^3$, so evaluate $2^3$."
              },
              solution: "An antiderivative is $x^3$, so $\\int_0^2 3x^2\\,dx = 2^3 - 0^3 = 8$."
            }
          ]
        }
      ]
    },
    {
      id: "math123",
      code: "MATH 123",
      name: "Quantitative Reasoning",
      department: "Mathematics",
      description: "Practical math for everyday decisions: percentages, finance, probability and statistics.",
      topics: ["Percentages", "Probability"],
      exams: [
        {
          id: "exam1-fall2025",
          name: "Exam 1",
          term: "Fall 2025",
          questions: [
            {
              topic: "Percentages",
              prompt: "A jacket that costs 80 dollars is on sale for 25% off. What is the sale price?",
              choices: ["55 dollars", "60 dollars", "65 dollars", "20 dollars"],
              answer: 1,
              mistakes: {
                0: "25% of 80 is 20, not 25. Subtract 20.",
                2: "That is 80 minus 15. 25% of 80 is 20.",
                3: "20 dollars is the discount, not the sale price."
              },
              solution: "25% of 80 is 20, so the sale price is 80 − 20 = 60 dollars."
            },
            {
              topic: "Probability",
              prompt: "A fair die is rolled once. What is the probability of rolling an even number?",
              choices: ["$\\frac{1}{6}$", "$\\frac{1}{3}$", "$\\frac{1}{2}$", "$\\frac{2}{3}$"],
              answer: 2,
              mistakes: {
                0: "$\\frac{1}{6}$ is the chance of one specific number. There are three even numbers.",
                1: "$\\frac{1}{3}$ would be two outcomes out of six. Count 2, 4 and 6.",
                3: "Only 2, 4 and 6 are even: three out of six, not four."
              },
              solution: "Even outcomes are 2, 4, 6: three of six equally likely outcomes, so $\\frac{3}{6} = \\frac{1}{2}$."
            }
          ]
        }
      ]
    },
    CHEM111,
    PHYS101
  ]
};

// Placeholder questions that were written as multiple choice, rewritten as free response.
// `wrong` maps the old choice index to the wrong answer a student would type, so each old
// "why this choice is tempting" note becomes the note for that typed answer.
(function () {
  const R = {
    "math136/exam1-fall2025/1": { prompt: "Write the equation of the line with slope $-3$ that passes through $(0, 4)$, in slope-intercept form.", expr: true, answer: "-3x+4", answerText: "$y = -3x + 4$", placeholder: "y = ...", wrong: { 0: "4x-3", 2: "3x+4", 3: "-3x-4" } },
    "math136/exam1-fall2025/2": { answer: [2, 3], answerText: "$x = 2, 3$", placeholder: "e.g. 1, 4", wrong: { 1: "-2,-3", 2: "1,6", 3: "-1,6" } },
    "math136/exam1-fall2025/3": { prompt: "Find the vertex of $f(x) = (x - 1)^2 + 4$. Write it as a point $(x, y)$.", answer: [1, 4], ordered: true, answerText: "$(1, 4)$", placeholder: "(x, y)", wrong: { 0: "(-1,4)", 1: "(1,-4)", 3: "(4,1)" } },
    "math136/exam2-fall2025/2": { prompt: "At what value of $x$ does $f(x) = \\dfrac{1}{x - 7}$ have a vertical asymptote?", answer: 7, answerText: "$x = 7$", placeholder: "x = ...", wrong: { 0: "0", 2: "-7" } },
    "math136/exam2-fall2025/3": { prompt: "Solve the system $x + y = 10$ and $x - y = 2$. Write the solution as $(x, y)$.", answer: [6, 4], ordered: true, answerText: "$(6, 4)$", placeholder: "(x, y)", wrong: { 1: "(4,6)", 2: "(5,5)", 3: "(8,2)" } },
    "math136/final-spring2025/0": { prompt: "Which values of $x$ are not in the domain of $g(x) = \\dfrac{x + 1}{x^2 - 9}$? List them.", answer: [3, -3], answerText: "$x = 3$ and $x = -3$", placeholder: "e.g. 1, 4", wrong: { 1: "3", 3: "-1" } },
    "math136/final-spring2025/1": { prompt: "Expand $\\ln(x^2 y)$ into a sum of logarithms.", expr: true, answer: "2ln(x)+ln(y)", answerText: "$2\\ln x + \\ln y$", placeholder: "e.g. 3ln(x) - ln(y)", wrong: { 1: "ln(x)+2ln(y)", 2: "2ln(x)*ln(y)", 3: "(ln(x))^2+ln(y)" } },
    "math211/exam1-fall2025/0": { answer: 6, accept: [], placeholder: "a number, or DNE", wrong: { 0: "0", 1: "3", 3: "dne" } },
    "math211/exam1-fall2025/1": { answer: 1, placeholder: "a number, or DNE", wrong: { 0: "0", 2: "inf", 3: "dne" } },
    "math211/exam1-fall2025/2": { expr: true, answer: "12x^2-2", answerText: "$f'(x) = 12x^2 - 2$", placeholder: "f'(x) = ...", wrong: { 1: "12x^2+7", 2: "4x^2-2", 3: "12x^3-2" } },
    "math211/exam2-fall2025/0": { expr: true, answer: "e^x(x^2+2x)", answerText: "$e^x(x^2 + 2x)$", placeholder: "e.g. x e^x + 3", wrong: { 0: "2xe^x", 1: "x^2e^x", 3: "2x+e^x" } },
    "math211/exam2-fall2025/1": { answer: 3, answerText: "$x = 3$", placeholder: "x = ...", wrong: { 0: "-3", 2: "6", 3: "1" } },
    "phys101/exam1-fall2025/2": { answer: 9.9, tolerance: 0.15, unit: "m/s", wrong: { 0: "4.9", 2: "49", 3: "98" } },
  };
  window.IVY_DATA.courses.forEach((c) => c.exams.forEach((e) => e.questions.forEach((q, i) => {
    const r = R[`${c.id}/${e.id}/${i}`];
    if (!r || q.type === "free") return;
    const { wrong, ...rest } = r;
    const mistakes = {};
    Object.entries(wrong).forEach(([k, v]) => { if (q.mistakes && q.mistakes[k]) mistakes[v] = q.mistakes[k]; });
    Object.assign(q, rest, { type: "free", mistakes });
    delete q.choices;
  })));
})();

// Ivy Tech exams are free response, not multiple choice. Every placeholder whose choices are plain
// numbers is shown as free response: the student types the number, and the wrong choices become the
// "common wrong answers" that get a targeted explanation. Set keepChoices: true on a question to opt out.
(function () {
  const num = (c) => {
    const t = String(c).replace(/\$|\\displaystyle|\s|dollars?/g, "").replace(/\\d?frac\{(-?[\d.]+)\}\{(-?[\d.]+)\}/, "$1/$2");
    const m = t.match(/^(-?[\d.]+)\/(-?[\d.]+)$/);
    if (m) return Number(m[1]) / Number(m[2]);
    return t !== "" && isFinite(Number(t)) ? Number(t) : NaN;
  };
  window.IVY_DATA.courses.forEach((c) => c.exams.forEach((e) => e.questions.forEach((q) => {
    if (q.type === "free" || q.keepChoices || !q.choices) return;
    const vals = q.choices.map(num);
    if (vals.some((v) => isNaN(v))) return;
    const mistakes = {};
    Object.keys(q.mistakes || {}).forEach((i) => { mistakes[String(vals[i])] = q.mistakes[i]; });
    q.type = "free";
    q.answer = vals[q.answer];
    q.mistakes = mistakes;
    delete q.choices;
  })));
})();
