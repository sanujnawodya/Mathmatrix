import React, { useState, useEffect, useRef } from "react";
import { 
  Lock, 
  Sparkles, 
  Plus, 
  Trash2, 
  RotateCcw, 
  CheckCircle, 
  AlertTriangle, 
  ArrowUp, 
  ArrowDown, 
  Image as ImageIcon, 
  Share2, 
  LogOut, 
  Loader2,
  BookOpen,
  ArrowRight,
  RefreshCw,
  HelpCircle,
  Eye,
  Check,
  Smartphone
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { MathText } from "./components/MathText";
import { Problem, Step, ShuffledStep, AccessRole } from "./types";
import confetti from "canvas-confetti";

// @ts-ignore
import squadLogo from "./assets/images/al2028_squad_logo_1781146275240.png";

// Helper to shuffle steps and guarantee they are mixed up
function shuffleSteps(steps: Step[]): ShuffledStep[] {
  const mapped: ShuffledStep[] = steps.map((step, index) => ({
    ...step,
    originalIndex: index,
  }));
  
  if (mapped.length <= 1) return mapped;

  let shuffled = [...mapped];
  let isSame = true;
  let attempts = 0;

  // Keep shuffling until order is not identical to original
  while (isSame && attempts < 20) {
    attempts++;
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    // Check if index sequence is same as [0, 1, 2...]
    isSame = shuffled.every((step, idx) => step.originalIndex === idx);
  }

  return shuffled;
}

// Convert uploaded files to a compressed, resized base64 jpeg
function processImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("File is not an image."));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 650; // optimize for mobile/storage payload
        let width = img.width;
        let height = img.height;

        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = () => reject(new Error("Failed to load image element."));
    };
    reader.onerror = () => reject(new Error("Failed to read file source."));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  // Access and Security state
  const [role, setRole] = useState<AccessRole>(() => {
    const cached = localStorage.getItem("math-mixer-role");
    return (cached as AccessRole) || "ACCESS_LOCKED";
  });
  const [accessCode, setAccessCode] = useState("");
  const [authError, setAuthError] = useState("");

  // DB Puzzles state
  const [problems, setProblems] = useState<Problem[]>([]);
  const [isLoadingProblems, setIsLoadingProblems] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  // Active Game State
  const [activeProblem, setActiveProblem] = useState<Problem | null>(null);
  const [gameSteps, setGameSteps] = useState<ShuffledStep[]>([]);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number | null>(null);
  const [checkResult, setCheckResult] = useState<{
    status: "idle" | "correct" | "incorrect";
    message: string;
  }>({ status: "idle", message: "" });

  // Progress Tracking state
  const [solvedIds, setSolvedIds] = useState<string[]>(() => {
    const cached = localStorage.getItem("math-mixer-solved-problems");
    return cached ? JSON.parse(cached) : [];
  });

  // Admin puzzle creator states
  const [newTitle, setNewTitle] = useState("");
  const [newQuestion, setNewQuestion] = useState("");
  const [newQuestionImage, setNewQuestionImage] = useState<string>("");
  const [newSteps, setNewSteps] = useState<{ text: string; image?: string }[]>([
    { text: "" },
    { text: "" },
  ]);
  const [adminError, setAdminError] = useState("");
  const [adminSuccess, setAdminSuccess] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [adminActivePreview, setAdminActivePreview] = useState(false);

  // Drag simulation / visual refs
  const dragItemNode = useRef<number | null>(null);

  // Fetch problems on startup or role unlocks
  const fetchProblems = async () => {
    setIsLoadingProblems(true);
    try {
      const response = await fetch("/api/problems");
      if (!response.ok) {
        throw new Error("Local server reported an error.");
      }
      const data = await response.json();
      setProblems(data);
      setOfflineMode(false);
      localStorage.setItem("math-mixer-problems-cache", JSON.stringify(data));
    } catch (err) {
      console.warn("Could not fetch server puzzles. Loading cached database...", err);
      setOfflineMode(true);
      const cache = localStorage.getItem("math-mixer-problems-cache");
      if (cache) {
        setProblems(JSON.parse(cache));
      }
    } finally {
      setIsLoadingProblems(false);
    }
  };

  useEffect(() => {
    fetchProblems();
  }, [role]);

  // Handle setting active puzzle and shuffling steps
  useEffect(() => {
    if (problems.length > 0) {
      // Restore last solved or activate the first one
      if (!activeProblem) {
        setActiveProblem(problems[0]);
      } else {
        // synchronize standard updates (e.g. if edited)
        const updated = problems.find((p) => p.id === activeProblem.id);
        if (updated) {
          setActiveProblem(updated);
        }
      }
    }
  }, [problems]);

  useEffect(() => {
    if (activeProblem) {
      setGameSteps(shuffleSteps(activeProblem.steps));
      setCheckResult({ status: "idle", message: "" });
      setSelectedCardIndex(null);
    }
  }, [activeProblem]);

  // Synchronize achievements/rewards
  useEffect(() => {
    localStorage.setItem("math-mixer-solved-problems", JSON.stringify(solvedIds));
  }, [solvedIds]);

  // Login handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = accessCode.trim();
    if (cleanCode === "1890") {
      setRole("ACCESS_STUDENT");
      localStorage.setItem("math-mixer-role", "ACCESS_STUDENT");
      setAuthError("");
    } else if (cleanCode === "1900009") {
      setRole("ACCESS_ADMIN");
      localStorage.setItem("math-mixer-role", "ACCESS_ADMIN");
      setAuthError("");
    } else {
      setAuthError("Invalid Access Code.");
    }
  };

  // Sign out and re-lock
  const handleLogout = () => {
    setRole("ACCESS_LOCKED");
    localStorage.removeItem("math-mixer-role");
    setAccessCode("");
    setAuthError("");
  };

  // Reordering controls
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const nextSteps = [...gameSteps];
    const temp = nextSteps[index];
    nextSteps[index] = nextSteps[index - 1];
    nextSteps[index - 1] = temp;
    setGameSteps(nextSteps);
    setCheckResult({ status: "idle", message: "" });
    setSelectedCardIndex(null);
  };

  const handleMoveDown = (index: number) => {
    if (index === gameSteps.length - 1) return;
    const nextSteps = [...gameSteps];
    const temp = nextSteps[index];
    nextSteps[index] = nextSteps[index + 1];
    nextSteps[index + 1] = temp;
    setGameSteps(nextSteps);
    setCheckResult({ status: "idle", message: "" });
    setSelectedCardIndex(null);
  };

  // Tapping swap interaction
  const handleCardClick = (index: number) => {
    if (selectedCardIndex === null) {
      setSelectedCardIndex(index);
    } else {
      if (selectedCardIndex !== index) {
        // Swap steps
        const reordered = [...gameSteps];
        const temp = reordered[selectedCardIndex];
        reordered[selectedCardIndex] = reordered[index];
        reordered[index] = temp;
        setGameSteps(reordered);
        setCheckResult({ status: "idle", message: "" });
      }
      setSelectedCardIndex(null);
    }
  };

  // Drag and drop sorting support
  const handleDragStart = (e: React.DragEvent, index: number) => {
    dragItemNode.current = index;
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragItemNode.current === null || dragItemNode.current === index) return;
    
    const reordered = [...gameSteps];
    const dragItem = reordered[dragItemNode.current];
    reordered.splice(dragItemNode.current, 1);
    reordered.splice(index, 0, dragItem);
    dragItemNode.current = index;
    setGameSteps(reordered);
    setCheckResult({ status: "idle", message: "" });
  };

  const handleDragEnd = () => {
    dragItemNode.current = null;
  };

  // Check the student's solution order
  const handleCheckAnswer = () => {
    if (!activeProblem) return;

    // Check if student sequence exactly matches correct indexes [0, 1, 2...]
    const isCorrect = gameSteps.every((step, index) => step.originalIndex === index);

    if (isCorrect) {
      setCheckResult({
        status: "correct",
        message: "Excellent logic! You solved the challenge!",
      });

      // Award achievement
      if (!solvedIds.includes(activeProblem.id)) {
        setSolvedIds(prev => [...prev, activeProblem.id]);
      }

      // Fire a glorious yellow and amber themed confetti shower
      const duration = 2.5 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 1000 };

      const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

      const interval: any = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(interval);
        }

        const particleCount = 50 * (timeLeft / duration);
        // Golden burst
        confetti(Object.assign({}, defaults, { 
          particleCount, 
          origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
          colors: ["#f59e0b", "#d97706", "#fcd34d"]
        }));
        // Orange burst
        confetti(Object.assign({}, defaults, { 
          particleCount, 
          origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
          colors: ["#ea580c", "#fb923c", "#fca5a5"]
        }));
      }, 250);

    } else {
      setCheckResult({
        status: "incorrect",
        message: "Not quite right, try analyzing the logical flow again!",
      });
    }
  };

  // Reset/Shuffle the active game steps to try again
  const handleRetry = () => {
    if (activeProblem) {
      setGameSteps(shuffleSteps(activeProblem.steps));
      setCheckResult({ status: "idle", message: "" });
      setSelectedCardIndex(null);
    }
  };

  // Admin panel action: Create a new custom problem
  const handleAddStepField = () => {
    setNewSteps([...newSteps, { text: "" }]);
  };

  const handleRemoveStepField = (index: number) => {
    if (newSteps.length <= 2) return;
    const updated = [...newSteps];
    updated.splice(index, 1);
    setNewSteps(updated);
  };

  const handleStepTextChange = (index: number, text: string) => {
    const updated = [...newSteps];
    updated[index].text = text;
    setNewSteps(updated);
  };

  // Converting image uploads to base64
  const handleQuestionImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await processImageFile(file);
      setNewQuestionImage(b64);
      setAdminError("");
    } catch (err: any) {
      setAdminError("Image upload error: " + err.message);
    }
  };

  const handleStepImageUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await processImageFile(file);
      const updated = [...newSteps];
      updated[index].image = b64;
      setNewSteps(updated);
      setAdminError("");
    } catch (err: any) {
      setAdminError("Step Image error: " + err.message);
    }
  };

  const handleRemoveStepImage = (index: number) => {
    const updated = [...newSteps];
    delete updated[index].image;
    setNewSteps(updated);
  };

  // Admin submit handler to publish
  const handlePublishProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError("");
    setAdminSuccess("");

    if (!newTitle.trim()) {
      setAdminError("Theorem/Title is required.");
      return;
    }
    if (!newQuestion.trim()) {
      setAdminError("Problem Statement is required.");
      return;
    }
    
    const validSteps = newSteps.filter((s) => s.text.trim().length > 0);
    if (validSteps.length < 2) {
      setAdminError("Please insert at least 2 logical steps with mathematical expressions.");
      return;
    }

    setIsPublishing(true);
    try {
      const response = await fetch("/api/problems", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: "1900009",
          title: newTitle.trim(),
          question: newQuestion.trim(),
          questionImage: newQuestionImage || undefined,
          steps: validSteps,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Failed to publish challenge.");
      }

      setAdminSuccess("Glow challenge published successfully to the AL Science Squad cloud!");
      // Reset form
      setNewTitle("");
      setNewQuestion("");
      setNewQuestionImage("");
      setNewSteps([{ text: "" }, { text: "" }]);
      
      // Refresh list
      await fetchProblems();
    } catch (err: any) {
      setAdminError(err.message || "Network error while saving.");
    } finally {
      setIsPublishing(false);
    }
  };

  // Delete problem helper
  const handleDeleteProblem = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this math puzzle from the global database?")) return;
    try {
      const response = await fetch("/api/problems/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: "1900009",
          problemId: id,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to delete math puzzle.");
      }

      setAdminSuccess("Puzzle excised from Science database.");
      await fetchProblems();
      
      // If we deleted the active proof, reset selection
      if (activeProblem?.id === id) {
        setActiveProblem(null);
      }
    } catch (err: any) {
      setAdminError("Deletion issue: " + err.message);
    }
  };

  // Reset database helper
  const handleResetDatabase = async () => {
    if (!window.confirm("Restore entire mathematical library to the pristine academic defaults?")) return;
    try {
      const response = await fetch("/api/problems/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: "1900009",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to reset library database.");
      }

      setAdminSuccess("Academic registry successfully restored to pristine defaults.");
      await fetchProblems();
    } catch (err: any) {
      setAdminError("Reset issue: " + err.message);
    }
  };

  // Calculate overall advancement progress
  const progressCount = solvedIds.filter(id => problems.some(p => p.id === id)).length;
  const progressPercent = problems.length > 0 ? Math.round((progressCount / problems.length) * 100) : 0;

  // Share to Telegram builder
  const getTelegramShareUrl = () => {
    if (!activeProblem) return "";
    const textMsg = `🧠 Math Mixer Solved! I deciphered the mathematical proof for "${activeProblem.title}" using logic. Test your brain skills with AL Science Squad!`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(textMsg)}`;
    return shareUrl;
  };

  return (
    <div className="min-h-screen bg-[#0a090e] pb-28 text-slate-100 flex flex-col justify-between">
      
      {/* Dynamic Sync Status bar for offgrids */}
      <div className="w-full bg-[#111016] text-[11px] font-mono border-b border-amber-500/10 py-1.5 px-4 flex items-center justify-between text-slate-400">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${offlineMode ? 'bg-orange-500' : 'bg-green-400'} opacity-75`}></span>
            <span className={`relative inline-flex rounded-full h-2 w-2 ${offlineMode ? 'bg-orange-500' : 'bg-green-500'}`}></span>
          </span>
          <span>
            {offlineMode ? "⚡ LOCAL PLAY (Offline Cache Active)" : "✦ AL SCIENCE CLOUD CONNECTED (Auto Syncing)"}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span>AL Science Squad Game Engine</span>
          {role !== "ACCESS_LOCKED" && (
            <button 
              onClick={fetchProblems} 
              className="text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer transition"
              title="Force Sync Server database"
            >
              <RefreshCw className="h-2.5 w-2.5" /> Sync
            </button>
          )}
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-4xl py-6 flex-grow">
        
        {/* --- HEADER --- */}
        <header className="text-center mb-8 mt-2">
          <div className="inline-flex items-center justify-center gap-2 px-3 py-1 rounded-full bg-amber-550/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-3 tracking-wide glow-box-amber uppercase">
            <Sparkles className="w-3.5 h-3.5" /> Linear Algebra & Mathematical Logic 
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black tracking-tight bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500 bg-clip-text text-transparent glow-text uppercase">
            Math Mixer
          </h1>
          <p className="text-slate-400 text-sm md:text-base max-w-lg mx-auto mt-2 font-light">
            Deconstruct complex scientific theorems, proofs, and algebraic logic. Arrange the steps into sequence.
          </p>

          {/* Overall Study Progress advancement Tracker */}
          {role !== "ACCESS_LOCKED" && problems.length > 0 && (
            <div className="max-w-md mx-auto mt-6 bg-[#121117] border border-amber-500/10 p-4 rounded-xl shadow-lg">
              <div className="flex justify-between items-center text-xs font-mono mb-2 text-slate-300">
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" /> PROGRESS TRACKER
                </span>
                <span className="text-amber-400 font-bold">{progressCount} / {problems.length} COMPLETED ({progressPercent}%)</span>
              </div>
              <div className="w-full bg-slate-900 h-3 rounded-full overflow-hidden border border-slate-800">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="bg-gradient-to-r from-yellow-500 to-orange-600 h-full rounded-full shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                />
              </div>
              <p className="text-[10px] text-slate-500 text-left mt-1.5 leading-snug">
                Achievements stored offgrid. Completing challenges updates your squad status in real-time.
              </p>
            </div>
          )}
        </header>

        {/* --- MAIN INTERFACE ROUTER --- */}
        <main>
          
          {/* 1. LOCKED / ACCESS CONTROL PANEL */}
          {role === "ACCESS_LOCKED" && (
            <div className="max-w-md mx-auto">
              <motion.div 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#121117] border-2 border-amber-500/20 p-8 rounded-2xl shadow-xl hover:border-amber-500/30 transition-all duration-300"
              >
                <div className="flex justify-center mb-5">
                  <div className="p-4 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
                    <Lock className="w-8 h-8 animate-pulse" />
                  </div>
                </div>

                <h2 className="text-xl font-bold text-center text-slate-100 mb-2">
                  AL Science Control Gate
                </h2>
                <p className="text-slate-400 text-xs text-center mb-6 leading-relaxed">
                  Enter your assigned credentials to access math proof challenges or the squad administrator console.
                </p>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1 tracking-wider uppercase">
                      Access Passcode
                    </label>
                    <input 
                      type="password"
                      placeholder="e.g. 1890"
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      className="w-full bg-slate-900/90 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-lg px-4 py-3 text-center text-amber-400 tracking-widest font-mono text-lg outline-none transition"
                      required
                    />
                  </div>

                  {authError && (
                    <div className="text-red-400 bg-red-500/10 border border-red-500/20 text-xs py-2 px-3 rounded-lg flex items-center justify-center gap-2">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button 
                    type="submit"
                    className="w-full py-3 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-400 hover:to-orange-500 text-slate-950 font-bold rounded-lg cursor-pointer transform hover:scale-[1.01] transition shadow-[0_4px_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2"
                  >
                    Authorize Session <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                <div className="mt-6 pt-5 border-t border-slate-800 text-[11px] text-slate-500 space-y-1 font-mono text-center">
                  <p>💡 Hint: Use <span className="text-amber-400">1890</span> to enter the Student/Game View</p>
                </div>
              </motion.div>
            </div>
          )}

          {/* 2. STUDENT / GAME VIEW */}
          {role === "ACCESS_STUDENT" && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              {/* Back to auth role option bar */}
              <div className="flex justify-between items-center bg-[#121117] p-3 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400 flex items-center gap-2">
                  <Smartphone className="w-3.5 h-3.5 text-amber-400" /> Student Console
                </span>
                <button 
                  onClick={handleLogout}
                  className="text-xs text-slate-400 hover:text-orange-400 px-3 py-1 rounded bg-slate-900 border border-slate-800 hover:border-orange-500/30 transition flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" /> Lock Gate
                </button>
              </div>

              {isLoadingProblems ? (
                <div className="flex flex-col justify-center items-center py-20 gap-3">
                  <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
                  <span className="text-xs font-mono text-slate-500">Unpacking math registries...</span>
                </div>
              ) : problems.length === 0 ? (
                <div className="text-center py-16 bg-[#121117] border border-slate-800 rounded-xl space-y-3">
                  <HelpCircle className="w-12 h-12 text-slate-600 mx-auto" />
                  <p className="text-slate-400 font-bold">No active logical challenges exist.</p>
                  <p className="text-slate-500 text-xs">Authorize Admin code to inject new scientific proofs.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Proof Selection Tabs */}
                  <div className="space-y-2">
                    <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest">
                      Select Scientific Proof Challenge:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {problems.map((prob) => {
                        const isSolved = solvedIds.includes(prob.id);
                        const isSelected = activeProblem?.id === prob.id;
                        return (
                          <button
                            key={prob.id}
                            onClick={() => setActiveProblem(prob)}
                            className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                              isSelected
                                ? "bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/60 shadow-[0_0_15px_rgba(245,158,11,0.05)]"
                                : "bg-[#111015] border-slate-800 hover:border-slate-700"
                            }`}
                          >
                            <div className="flex justify-between items-start gap-1">
                              <span className={`text-xs font-bold ${isSelected ? 'text-amber-300' : 'text-slate-300'}`}>
                                {prob.title}
                              </span>
                              {isSolved && (
                                <span className="bg-green-500/20 text-green-400 border border-green-500/30 text-[9px] px-1.5 py-0.5 rounded font-mono font-bold uppercase shrink-0">
                                  Solved
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-500 block mt-1 line-clamp-1">{prob.steps.length} Steps Proof</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeProblem && (
                    <div className="space-y-6">
                      
                      {/* QUESTION STATEMENT */}
                      <div className="bg-[#121117] border border-amber-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl -z-10" />
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-md">
                          PROBLEM / THEOREM STATEMENT
                        </span>
                        
                        <h3 className="text-xl font-bold mt-3 text-slate-100 flex items-center gap-2">
                          {activeProblem.title}
                        </h3>

                        {/* Rendering the LaTeX or Rich Math text of the problem */}
                        <div className="mt-4 text-slate-300 text-sm md:text-base border-l-2 border-amber-500/40 pl-4 py-1">
                          <MathText text={activeProblem.question} />
                        </div>

                        {/* Standard Problem Image (optional upload) */}
                        {activeProblem.questionImage && (
                          <div className="mt-5 border border-slate-800 bg-slate-950/80 rounded-xl overflow-hidden max-h-72 flex justify-center items-center">
                            <img 
                              src={activeProblem.questionImage} 
                              alt="Theorem graphic attachment" 
                              className="max-h-72 object-contain"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                      </div>

                      {/* GAME BOARD: Shuffled Steps */}
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                          <div>
                            <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">
                              Logical Proof Steps (Mixed/Shuffled Order):
                            </span>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Tap a card then tap another to swap them, use arrows, or drag to order.
                            </p>
                          </div>
                          <button
                            onClick={handleRetry}
                            className="text-xs text-amber-400 hover:text-amber-300 bg-slate-900 border border-slate-800 hover:border-amber-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Re-Shuffle Scramble
                          </button>
                        </div>

                        {/* STEPS LIST */}
                        <div className="space-y-3">
                          {gameSteps.map((step, idx) => {
                            const isSelected = selectedCardIndex === idx;
                            return (
                              <motion.div
                                key={step.id}
                                layoutId={step.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, idx)}
                                onDragOver={(e) => handleDragOver(e, idx)}
                                onDragEnd={handleDragEnd}
                                className={`flex items-stretch bg-[#111015] border-2 rounded-xl overflow-hidden transition-all duration-150 cursor-grab ${
                                  isSelected 
                                    ? "border-amber-400 ring-2 ring-amber-400/20 bg-amber-500/5 scale-[1.01]" 
                                    : "border-slate-800 hover:border-slate-700"
                                }`}
                              >
                                {/* Left Drag/Index info indicator */}
                                <div 
                                  onClick={() => handleCardClick(idx)}
                                  className="bg-slate-900/60 border-r border-slate-800 p-3 flex flex-col justify-center items-center gap-1 select-none w-12 shrink-0 text-slate-500 hover:text-amber-400 transition"
                                >
                                  {/* Drag Handle pattern */}
                                  <div className="grid grid-cols-2 gap-0.5 w-3 opacity-60">
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                    <div className="h-1 w-1 bg-current rounded-full" />
                                  </div>
                                  <span className="text-[10px] font-mono font-bold mt-1">
                                    {(idx + 1).toString().padStart(2, '0')}
                                  </span>
                                </div>

                                {/* Step content view */}
                                <div 
                                  onClick={() => handleCardClick(idx)}
                                  className="flex-grow p-4 text-xs md:text-sm text-slate-200 select-none flex flex-col justify-center"
                                >
                                  <MathText text={step.text} />
                                  
                                  {/* Inline Step Image overlay */}
                                  {step.image && (
                                    <div className="mt-3 border border-slate-800 bg-slate-950/60 rounded-lg p-1.5 inline-block max-w-[240px]">
                                      <img 
                                        src={step.image} 
                                        alt="Math step render representation" 
                                        className="max-h-36 object-contain rounded"
                                        referrerPolicy="no-referrer"
                                      />
                                    </div>
                                  )}
                                </div>

                                {/* Quick controls */}
                                <div className="flex flex-col justify-center border-l border-slate-800/50 bg-slate-950/30 px-1 shrink-0">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveUp(idx);
                                    }}
                                    disabled={idx === 0}
                                    className="p-2 text-slate-500 hover:text-amber-400 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition"
                                    title="Shift Step Up"
                                  >
                                    <ArrowUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMoveDown(idx);
                                    }}
                                    disabled={idx === gameSteps.length - 1}
                                    className="p-2 text-slate-500 hover:text-amber-400 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition"
                                    title="Shift Step Down"
                                  >
                                    <ArrowDown className="w-4 h-4" />
                                  </button>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>

                      {/* FEEDBACK STATUS AND CONTROL ACTIONS */}
                      <div className="pt-4 space-y-4">
                        
                        {checkResult.status !== "idle" && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`p-4 rounded-xl border flex items-start gap-3 ${
                              checkResult.status === "correct"
                                ? "bg-green-500/10 border-green-500/30 text-green-200"
                                : "bg-red-500/10 border-red-500/30 text-red-200"
                            }`}
                          >
                            {checkResult.status === "correct" ? (
                              <CheckCircle className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                            )}
                            <div className="space-y-1">
                              <p className="font-bold text-sm">
                                {checkResult.status === "correct" ? "Logical Proof Verified!" : "Incorrect Sequence"}
                              </p>
                              <p className="text-xs text-slate-300">
                                {checkResult.message}
                              </p>
                              
                              {checkResult.status === "correct" && (
                                <div className="pt-2 flex flex-wrap gap-2">
                                  <a
                                    href={getTelegramShareUrl()}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 bg-[#229ED9] hover:bg-[#1e8ec5] text-white text-xs font-bold py-1.5 px-3.5 rounded-lg transition"
                                  >
                                    <Share2 className="w-3.5 h-3.5" /> Share to Telegram
                                  </a>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            onClick={handleCheckAnswer}
                            className="flex-grow py-3.5 bg-gradient-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 text-sm font-black tracking-wider rounded-xl cursor-pointer shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 transition"
                          >
                            <Check className="w-4 h-4" /> CHECK ANSWER
                          </button>
                          
                          <button
                            onClick={handleRetry}
                            className="sm:w-1/3 py-3.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5 transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Start Over
                          </button>
                        </div>
                      </div>

                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* 3. ADMINISTRATION PANEL */}
          {role === "ACCESS_ADMIN" && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              {/* Admin header strip */}
              <div className="flex justify-between items-center bg-[#181313] px-4 py-3 rounded-xl border border-orange-500/20">
                <span className="text-xs text-orange-400 font-bold font-mono tracking-widest flex items-center gap-2">
                  <Plus className="w-4 h-4 animate-spin" /> AL SQUAD ADMIN CONTROL TERMINAL
                </span>
                <button 
                  onClick={handleLogout}
                  className="text-xs text-slate-400 hover:text-orange-400 px-3 py-1 rounded bg-slate-900 border border-slate-800 hover:border-orange-500/30 transition flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" /> Exit Terminal
                </button>
              </div>

              {/* In-database challenge editor */}
              <div className="bg-[#121117] border border-slate-800/80 p-6 rounded-2xl shadow-lg space-y-6">
                <div className="border-b border-slate-800 pb-3 flex justify-between items-center">
                  <div>
                    <h3 className="text-lg font-bold text-slate-100 italic">Publish New Math Logic Puzzle</h3>
                    <p className="text-xs text-slate-400">The added puzzle updates universally for all connecting students automatically.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAdminActivePreview(!adminActivePreview)}
                    className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800"
                  >
                    <Eye className="w-3.5 h-3.5" /> {adminActivePreview ? "Edit Fields" : "Toggle Proof LaTeX Preview"}
                  </button>
                </div>

                {adminError && (
                  <div className="text-xs text-red-400 bg-red-400/10 border border-red-500/10 p-3 rounded-lg flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {adminError}
                  </div>
                )}
                {adminSuccess && (
                  <div className="text-xs text-green-400 bg-green-400/10 border border-green-500/10 p-3 rounded-lg flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 shrink-0" /> {adminSuccess}
                  </div>
                )}

                {adminActivePreview ? (
                  /* Admin live proof preview */
                  <div className="p-4 border border-amber-500/30 bg-slate-950/80 rounded-xl space-y-5">
                    <h4 className="text-xs font-mono tracking-widest text-amber-400 uppercase">Live Proof Preview Form</h4>
                    <div>
                      <span className="text-[10px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">Title :</span>
                      <p className="text-lg font-bold text-slate-100">{newTitle || "Untitled Proof"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">Problem definition ($...$ allowed) :</span>
                      <div className="mt-2 text-slate-300 border-l border-amber-500/40 pl-3">
                        <MathText text={newQuestion || "_Insert problem statement containing mathematics formulas_"} />
                      </div>
                    </div>
                    {newQuestionImage && (
                      <div className="border border-slate-800 p-2 rounded bg-slate-900 inline-block">
                        <span className="text-[9px] block text-slate-400 mb-1 font-mono">Problem Graphic Attachment:</span>
                        <img src={newQuestionImage} alt="Problem Preview" className="max-h-40 object-contain rounded" referrerPolicy="no-referrer" />
                      </div>
                    )}
                    <div className="space-y-2">
                      <span className="text-[10px] bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">Dynamic sequence order:</span>
                      {newSteps.map((s, idx) => (
                        <div key={idx} className="bg-[#111015] border border-slate-800 p-3 rounded-lg flex items-center gap-3">
                          <span className="font-mono text-[10px] text-amber-500 py-1 px-2 bg-amber-500/10 rounded">Step {idx + 1}</span>
                          <div className="flex-grow">
                            <MathText text={s.text || "Empty step text"} />
                            {s.image && (
                              <div className="mt-2 block border border-slate-800 p-1 rounded max-w-[120px] bg-slate-900">
                                <img src={s.image} alt="Step Attachment Preview" className="max-h-16 object-contain rounded" referrerPolicy="no-referrer" />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  /* Admin fields inputs */
                  <form onSubmit={handlePublishProblem} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono text-slate-400 mb-1">PROOF TITLE / THEOREM NAME</label>
                        <input
                          type="text"
                          placeholder="e.g. Deriving Euler's Identity"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-lg p-2.5 text-slate-100 outline-none text-sm"
                          required
                        />
                      </div>
                      
                      <div>
                        <label className="block text-xs font-mono text-slate-400 mb-1">
                          QUESTION ATTACHED IMAGE (OPTIONAL)
                        </label>
                        {newQuestionImage ? (
                          <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 p-1.5 rounded-lg">
                            <img src={newQuestionImage} className="w-10 h-10 object-contain rounded border border-slate-750" referrerPolicy="no-referrer" />
                            <span className="text-[10px] text-slate-400 truncate flex-grow">Question Image uploaded</span>
                            <button
                              type="button"
                              onClick={() => setNewQuestionImage("")}
                              className="text-[10px] text-red-400 hover:text-red-300 px-2 py-1 bg-red-400/10 rounded"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div className="relative">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleQuestionImageUpload}
                              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                            />
                            <div className="w-full bg-slate-900 border border-dashed border-slate-700 hover:border-amber-500 rounded-lg p-2.5 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
                              <ImageIcon className="w-4 h-4 text-amber-500" />
                              Upload Question Graphic Image
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1">
                        PROBLEM / THEOREM SPECIFICATION STATEMENT (LaTeX friendly, e.g. use $x^2$)
                      </label>
                      <textarea
                        rows={3}
                        placeholder="State the algebraic requirement or scientific premise. e.g.: Prove Euler's theorem: $e^{i\pi} + 1 = 0$ dynamically."
                        value={newQuestion}
                        onChange={(e) => setNewQuestion(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-lg p-3 text-slate-100 outline-none text-sm resize-y"
                        required
                      />
                    </div>

                    {/* CORRECT LOGICAL ORDER STEPS FORM LIST */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center border-t border-slate-800 pt-4">
                        <label className="block text-xs font-mono text-slate-400">
                          STEPS IN CORRECT LOGICAL SEQUENCE ORDER (Automatically shuffled downstream)
                        </label>
                        <button
                          type="button"
                          onClick={handleAddStepField}
                          className="text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer bg-amber-500/10 px-3 py-1.5 rounded-lg border border-amber-500/25 transition"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Log Step
                        </button>
                      </div>

                      <div className="space-y-4">
                        {newSteps.map((s, idx) => (
                          <div key={idx} className="bg-slate-950/70 border border-slate-800 p-4 rounded-xl space-y-3">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-mono text-slate-400 font-bold">STEP {idx + 1}</span>
                              {newSteps.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStepField(idx)}
                                  className="text-slate-500 hover:text-red-400 flex items-center gap-0.5 cursor-pointer transition text-[9px] uppercase tracking-wider"
                                >
                                  <Trash2 className="w-3 h-3" /> Excised Step
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <div className="md:col-span-2">
                                <textarea
                                  rows={2}
                                  placeholder={`Enter mathematics step order info: e.g. Hence, dividing by $a$ is: $x^2 + \\frac{b}{a}x + \\frac{c}{a} = 0$.`}
                                  value={s.text}
                                  onChange={(e) => handleStepTextChange(idx, e.target.value)}
                                  className="w-full bg-slate-900 border border-slate-750 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-lg p-2 text-slate-100 outline-none text-xs"
                                  required
                                />
                              </div>

                              <div className="flex flex-col justify-center">
                                {s.image ? (
                                  <div className="flex items-center justify-between gap-1 bg-slate-900 p-1.5 rounded border border-slate-800">
                                    <img src={s.image} className="w-7 h-7 object-contain rounded" referrerPolicy="no-referrer" />
                                    <span className="text-[9px] text-slate-500 truncate max-w-[80px]">Step img set</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveStepImage(idx)}
                                      className="text-[9px] text-red-400 hover:text-red-300"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                ) : (
                                  <div className="relative">
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => handleStepImageUpload(idx, e)}
                                      className="absolute inset-0 opacity-0 cursor-pointer"
                                    />
                                    <div className="w-full bg-slate-900 border border-dashed border-slate-750 hover:border-amber-500/50 rounded p-2 text-center text-[10px] text-slate-500 flex items-center justify-center gap-1 cursor-pointer">
                                      <ImageIcon className="w-3 h-3 text-amber-500" />
                                      Upload Step Graphic
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-slate-800 pt-5">
                      <button
                        type="submit"
                        disabled={isPublishing}
                        className="w-full py-3.5 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-400 hover:to-orange-500 text-slate-950 font-black tracking-widest text-xs uppercase rounded-xl cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-[0_4px_15px_rgba(249,115,22,0.15)] transition"
                      >
                        {isPublishing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" /> PUBLISHING TO SQL REGISTRY...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 animate-pulse" /> PUBLISH AND UNIVERSAL DEPLOY CHALLENGE
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* CURRENT DATABASE LISTINGS */}
              <div className="bg-[#121117] border border-slate-800 p-6 rounded-2xl shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h4 className="font-bold text-slate-100">Universe Mathematical Library Database</h4>
                    <p className="text-xs text-slate-400">Review status logs or remove puzzle indices permanently from user endpoints.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetDatabase}
                    className="text-xs text-red-400 hover:text-red-300 bg-red-400/5 hover:bg-red-400/10 border border-red-500/20 px-3 py-1.5 rounded-lg transition"
                  >
                    Restore Pristine Library Defaults
                  </button>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {problems.map((prob) => {
                    const isCustom = prob.id.startsWith("custom-");
                    return (
                      <div key={prob.id} className="bg-slate-900/40 p-4 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-200 text-sm font-bold">{prob.title}</span>
                            <span className={`text-[9px] font-mono font-bold uppercase rounded-md px-1.5 py-0.5 border ${
                              isCustom ? "bg-purple-500/10 border-purple-500/30 text-purple-400" : "bg-blue-500/10 border-blue-500/30 text-blue-400"
                            }`}>
                              {isCustom ? "Custom" : "Standard Proof"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-1">{prob.question}</p>
                          <span className="text-[10px] text-slate-500 block font-mono">ID: {prob.id} · Steps count: {prob.steps.length}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteProblem(prob.id)}
                          className="text-slate-500 hover:text-red-400 p-2 border border-slate-850 hover:border-red-500/20 rounded-lg hover:bg-slate-900/60 shrink-0 transition"
                          title="Delete scientific puzzle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

        </main>
      </div>

      {/* --- FOOTER (PERMANENT AL SCIENCE SQUAD 2028 AT BOTTOM MIDDLE) --- */}
      <footer className="fixed bottom-0 left-0 w-full bg-slate-950/90 backdrop-blur-md border-t border-amber-500/10 py-4 px-4 flex justify-center items-center z-50">
        <a 
          href="https://t.me/AL2028Everything"
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center justify-center gap-2.5 transition transform hover:scale-[1.02]"
          title="Join AL Science Squad on Telegram"
        >
          {/* Circular Glowing Logo Image */}
          <div className="relative w-8 h-8 rounded-full overflow-hidden border border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.45)] group-hover:border-amber-400 transition">
            <img 
              src={squadLogo} 
              alt="AL Science Squad 2028 crest emblem" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <div className="flex flex-col text-left">
            <span className="text-xs font-bold tracking-widest text-[#f59e0b] group-hover:text-amber-300 transition-colors duration-150 uppercase font-sans">
              AL Science Squad 2028
            </span>
            <span className="text-[8px] font-mono text-slate-500 group-hover:text-slate-400 transition-colors uppercase leading-none mt-0.5">
              ✦ Click to Join Telegram Hub ✦
            </span>
          </div>
        </a>
      </footer>

    </div>
  );
}
