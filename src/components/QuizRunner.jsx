"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getStudent } from "@/lib/client";

const MAX_VIOLATIONS = 3;

export default function QuizRunner({ roundName }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [round, setRound] = useState(null);
  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({}); // { question_id: selected_option }
  const [timeLeft, setTimeLeft] = useState(0);
  const [violations, setViolations] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false); // guard against double-submit
  const timerRef = useRef(null);
  const deadlineRef = useRef(null);

  const student = typeof window !== "undefined" ? getStudent() : null;

  // ---- Load round + questions ----
  useEffect(() => {
    if (!student) {
      router.push("/");
      return;
    }

    async function load() {
      try {
        const roundsData = await apiFetch("/api/rounds");
        const targetRound = roundsData.rounds.find((r) => r.name === roundName);
        if (!targetRound) throw new Error("Round not configured");

        const data = await apiFetch(`/api/questions/${targetRound.id}`);
        if (data.not_started) {
          setRound(data.round);
          setQuestions([]);
          setAttemptId(data.attempt_id || null);
          setTimeLeft(data.time_remaining || 0);
          deadlineRef.current = Date.now() + (data.time_remaining || 0) * 1000;
          setError(data.message || "This round is unavailable right now.");
          return;
        }
        if (data.timed_out) {
          setRound(data.round);
          setQuestions([]);
          setAttemptId(data.attempt_id || null);
          setTimeLeft(0);
          setError(data.message || "Time is up for this round");
          return;
        }
        setRound(data.round);
        setAttemptId(data.attempt_id);
        setQuestions(data.questions);
        setTimeLeft(data.time_remaining);
        deadlineRef.current = Date.now() + (data.time_remaining || 0) * 1000;
      } catch (err) {
        setError(err.message || "Unable to load quiz");
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Submit handler ----
  const handleSubmit = useCallback(
    async (auto = false) => {
      if (submittedRef.current || !attemptId) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        const answersArray = Object.entries(answers).map(([qid, opt]) => ({
          question_id: parseInt(qid, 10),
          selected_option: opt,
        }));
        const result = await apiFetch("/api/submit", {
          method: "POST",
          body: JSON.stringify({ attempt_id: attemptId, answers: answersArray }),
        });
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
        router.push(
          `/result?score=${result.score}&round=${roundName}&final=${result.is_final_round}`
        );
      } catch (err) {
        setError(err.message || "Submission failed");
        setSubmitting(false);
        submittedRef.current = false;
      }
    },
    [answers, attemptId, roundName, router]
  );

  // ---- Timer ----
  useEffect(() => {
    if (loading || error || !deadlineRef.current || timeLeft <= 0) return;

    if (timerRef.current) clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      const remainingSeconds = Math.max(
        Math.ceil((deadlineRef.current - Date.now()) / 1000),
        0
      );

      setTimeLeft(remainingSeconds);

      if (remainingSeconds <= 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        handleSubmit(true);
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [loading, error, handleSubmit, timeLeft]);

  // ---- Fullscreen lock on start ----
  useEffect(() => {
    if (loading || error) return;
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        // Some mobile browsers block this without a direct user gesture —
        // that's fine, tab-switch detection below still works.
      });
    }
  }, [loading, error]);

  // ---- Violation logging (tab-switch + fullscreen exit) ----
  const logViolation = useCallback(
    async (type) => {
      if (submittedRef.current || !attemptId) return;
      try {
        const data = await apiFetch("/api/violation", {
          method: "POST",
          body: JSON.stringify({ attempt_id: attemptId, type }),
        });
        setViolations(data.violationCount);
        if (data.disqualified) {
          submittedRef.current = true;
          router.push("/result?disqualified=true");
        } else {
          submittedRef.current = true;
          router.push("/result?score=0&round=" + roundName + "&final=false");
        }
      } catch {
        // fail silently — don't block the student on a logging error
      }
    },
    [attemptId, router]
  );

  useEffect(() => {
    if (loading || error) return;

    function onVisibilityChange() {
      if (document.hidden) logViolation("tab_switch");
    }
    function onFullscreenChange() {
      if (!document.fullscreenElement) logViolation("fullscreen_exit");
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [loading, error, logViolation]);

  function selectOption(questionId, optionIndex) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        Loading quiz...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <div className="text-center">
          <p className="text-red-400 mb-4">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="text-blue-400 underline"
          >
            Back to login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-slate-950 px-4 py-6"
      onCopy={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6 sticky top-0 bg-slate-950 pb-3 z-10">
          <div>
            <h1 className="text-white font-bold text-lg capitalize">{roundName} Round</h1>
            <p className="text-slate-400 text-xs">{student?.name}</p>
          </div>
          <div className="text-right">
            <div
              className={`font-mono font-bold text-xl ${
                timeLeft <= 30 ? "text-red-400" : "text-white"
              }`}
            >
              {formatTime(timeLeft)}
            </div>
            {violations > 0 && (
              <p className="text-yellow-400 text-xs">
                Warning {violations}/{MAX_VIOLATIONS}
              </p>
            )}
          </div>
        </div>

        {/* Questions */}
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="bg-slate-900 rounded-xl p-4 border border-slate-800"
            >
              <p className="text-white font-medium mb-3">
                {idx + 1}. {q.question_text}
              </p>
              <div className="space-y-2">
                {q.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => selectOption(q.id, i)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition ${
                      answers[q.id] === i
                        ? "bg-blue-600 border-blue-500 text-white"
                        : "bg-slate-800 border-slate-700 text-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => handleSubmit(false)}
          disabled={submitting}
          className="w-full mt-6 bg-green-600 hover:bg-green-500 transition text-white font-semibold py-4 rounded-xl disabled:opacity-50"
        >
          {submitting ? "Submitting..." : "Submit Quiz"}
        </button>
      </div>
    </div>
  );
}
