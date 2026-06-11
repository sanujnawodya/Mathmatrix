export interface Step {
  id: string;
  text: string;
  image?: string; // base64 encoded image string (optional)
}

export interface Problem {
  id: string;
  title: string;
  question: string;
  questionImage?: string; // base64 encoded image string (optional)
  steps: Step[]; // Correct logical ordered steps
}

export interface ShuffledStep extends Step {
  originalIndex: number; // reference logical order index
}

export type AccessRole = "ACCESS_LOCKED" | "ACCESS_STUDENT" | "ACCESS_ADMIN";
