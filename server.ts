import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

interface Step {
  id: string;
  text: string;
  image?: string; // Base64 representation of image
}

interface Problem {
  id: string;
  title: string;
  question: string;
  questionImage?: string; // Base64 representation of image
  steps: Step[]; // Logical correct order
}

// Initial default math puzzles with LaTeX expressions
const DEFAULT_PROBLEMS: Problem[] = [
  {
    id: "pythagoras-proof",
    title: "Pythagorean Theorem Expansion Proof",
    question: "Derive the Pythagorean Theorem $a^2 + b^2 = c^2$ algebraically using a large square of side-length $a+b$ containing four right triangles with side-lengths $a, b, c$ and an inner square of side-length $c$.",
    steps: [
      {
        id: "p1-step1",
        text: "Represent the total area of the large outer square in two different ways."
      },
      {
        id: "p1-step2",
        text: "Way 1: Calculate the area as the square of its side length: $A = (a + b)^2 = a^2 + 2ab + b^2$."
      },
      {
        id: "p1-step3",
        text: "Way 2: Calculate the area as the sum of the four right triangles and the central square: $A = 4 \\times \\left(\\frac{1}{2}ab\\right) + c^2 = 2ab + c^2$."
      },
      {
        id: "p1-step4",
        text: "Equate the two expressions representing the same total area: $a^2 + 2ab + b^2 = 2ab + c^2$."
      },
      {
        id: "p1-step5",
        text: "Subtract the shared term $2ab$ from both sides of the equation to simplify: $a^2 + b^2 = c^2$."
      },
      {
        id: "p1-step6",
        text: "Concluding that the square of the hypotenuse is exactly equal to the sum of the squares of the other two sides: $Q.E.D.$"
      }
    ]
  },
  {
    id: "quadratic-derivation",
    title: "Deriving the Quadratic Formula",
    question: "Solve the general quadratic equation $ax^2 + bx + c = 0$ (where $a \\neq 0$) by completing the square to derive the famous Roots Formula.",
    steps: [
      {
        id: "p2-step1",
        text: "Divide all parts of the quadratic equation by $a$ to normalize the leading term: $x^2 + \\frac{b}{a}x + \\frac{c}{a} = 0$."
      },
      {
        id: "p2-step2",
        text: "Isolate the variable terms on the left side of the equation: $x^2 + \\frac{b}{a}x = -\\frac{c}{a}$."
      },
      {
        id: "p2-step3",
        text: "Add the perfect square offset $\\left(\\frac{b}{2a}\\right)^2 = \\frac{b^2}{4a^2}$ to both sides to complete the square: $x^2 + \\frac{b}{a}x + \\frac{b^2}{4a^2} = \\frac{b^2}{4a^2} - \\frac{c}{a}$."
      },
      {
        id: "p2-step4",
        text: "Simplify the left side into a squared binomial and merge terms on the right side: $\\left(x + \\frac{b}{2a}\\right)^2 = \\frac{b^2 - 4ac}{4a^2}$."
      },
      {
        id: "p2-step5",
        text: "Take the primary square root of both sides, introducing the plus-minus sign: $x + \\frac{b}{2a} = \\pm \\frac{\\sqrt{b^2 - 4ac}}{2a}$."
      },
      {
        id: "p2-step6",
        text: "Subtract $\\frac{b}{2a}$ from both sides to arrive at: $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$."
      }
    ]
  },
  {
    id: "induction-proof",
    title: "Mathematical Induction of Arithmetic Sum",
    question: "Prove that the sum of the first $n$ positive integers is: $S_n = \\sum_{i=1}^n i = \\frac{n(n+1)}{2}$ using Mathematical Induction.",
    steps: [
      {
        id: "p3-step1",
        text: "Establish the Base Case ($n = 1$): Check if $S_1 = 1 = \\frac{1(1+1)}{2}$. Since both sides equal $1$, the base case holds."
      },
      {
        id: "p3-step2",
        text: "State the Inductive Hypothesis: Assume the formula is true for a positive integer $k$, i.e., $S_k = \\sum_{i=1}^k i = \\frac{k(k+1)}{2}$."
      },
      {
        id: "p3-step3",
        text: "Write down the goal for the Inductive Step: Show that the formula must also hold for $n = k+1$, i.e., $S_{k+1} = \\frac{(k+1)(k+2)}{2}$."
      },
      {
        id: "p3-step4",
        text: "Express $S_{k+1}$ recursively: $S_{k+1} = S_k + (k+1)$."
      },
      {
        id: "p3-step5",
        text: "Substitute the Induction Hypothesis into the recursive equation: $S_{k+1} = \\frac{k(k+1)}{2} + (k+1)$."
      },
      {
        id: "p3-step6",
        text: "Factor out $(k+1)$ and find the common denominator on the remainder: $S_{k+1} = (k+1)\\left(\\frac{k}{2} + 1\\right) = \\frac{(k+1)(k+2)}{2}$."
      },
      {
        id: "p3-step7",
        text: "Conclude that because the base case and inductive step both hold, the formula is true for all $n \\ge 1$: $Q.E.D.$"
      }
    ]
  }
];

const PROBLEMS_FILE_PATH = path.join(process.cwd(), "problems.json");

function readProblems(): Problem[] {
  try {
    if (fs.existsSync(PROBLEMS_FILE_PATH)) {
      const rawData = fs.readFileSync(PROBLEMS_FILE_PATH, "utf-8");
      return JSON.parse(rawData);
    }
  } catch (err) {
    console.error("Error reading problems.json, falling back to default.", err);
  }
  return DEFAULT_PROBLEMS;
}

function saveProblems(problems: Problem[]) {
  try {
    fs.writeFileSync(PROBLEMS_FILE_PATH, JSON.stringify(problems, null, 2), "utf-8");
  } catch (err) {
    console.error("Error saving problems.json", err);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Let's set high body limit to support base64 question/answer images
  app.use(express.json({ limit: "30mb" }));
  app.use(express.urlencoded({ extended: true, limit: "30mb" }));

  // Initialize DB file if not exists
  if (!fs.existsSync(PROBLEMS_FILE_PATH)) {
    saveProblems(DEFAULT_PROBLEMS);
  }

  // --- API Endpoints ---

  // Get active list of math logic problems
  app.get("/api/problems", (req, res) => {
    const list = readProblems();
    res.json(list);
  });

  // Create or publish a new challenge puzzle
  app.post("/api/problems", (req, res) => {
    const { code, title, question, questionImage, steps } = req.body;

    // Validate access code
    if (code !== "1900009") {
      return res.status(403).json({ error: "Unauthorized access code." });
    }

    if (!title || !question || !steps || !Array.isArray(steps) || steps.length < 2) {
      return res.status(400).json({ error: "Invalid puzzle formulation elements." });
    }

    const currentProblems = readProblems();
    
    // Create new challenge
    const newProblem: Problem = {
      id: "custom-" + Date.now().toString(),
      title,
      question,
      questionImage,
      steps: steps.map((s: any, idx: number) => ({
        id: `custom-step-${idx}-${Date.now()}`,
        text: s.text || "",
        image: s.image || undefined
      }))
    };

    currentProblems.push(newProblem);
    saveProblems(currentProblems);

    res.status(201).json({ success: true, problem: newProblem });
  });

  // Delete a custom puzzle
  app.post("/api/problems/delete", (req, res) => {
    const { code, problemId } = req.body;

    if (code !== "1900009") {
      return res.status(403).json({ error: "Unauthorized access code." });
    }

    let currentProblems = readProblems();
    currentProblems = currentProblems.filter(p => p.id !== problemId);
    saveProblems(currentProblems);

    res.json({ success: true, list: currentProblems });
  });

  // Reset to default puzzles
  app.post("/api/problems/reset", (req, res) => {
    const { code } = req.body;

    if (code !== "1900009") {
      return res.status(403).json({ error: "Unauthorized access code." });
    }

    saveProblems(DEFAULT_PROBLEMS);
    res.json({ success: true, list: DEFAULT_PROBLEMS });
  });

  // --- Vite Hot Integration ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Math Mixer App] Server is live on http://localhost:${PORT}`);
  });
}

startServer();
