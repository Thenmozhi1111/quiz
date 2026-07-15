"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";

function ResultContent() {
  const params = useSearchParams();
  const router = useRouter();

  const disqualified = params.get("disqualified") === "true";
  const score = params.get("score");
  const round = params.get("round");
  const isFinalRound = params.get("final") === "true";

  if (disqualified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <div className="text-center max-w-sm">
          <div className="text-5xl mb-4">🚫</div>
          <h1 className="text-2xl font-bold text-red-400 mb-2">Disqualified</h1>
          <p className="text-slate-400">
            Too many tab-switch/fullscreen-exit violations were detected during your attempt.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="text-center max-w-sm w-full bg-slate-900 rounded-2xl p-8 border border-slate-800">
        <div className="text-5xl mb-4">✅</div>
        <h1 className="text-2xl font-bold text-white mb-1 capitalize">
          {round} Round Submitted
        </h1>
        <p className="text-slate-400 mb-4">
          Your score: <span className="text-white font-semibold">{score}</span>
        </p>

        {!isFinalRound ? (
          <p className="text-slate-400 text-sm">
            Results and the top scorers moving to the next round will be announced by the
            organizers shortly. Please wait.
          </p>
        ) : (
          <p className="text-slate-400 text-sm">
            That was the final round. Thanks for participating — results will be announced soon!
          </p>
        )}

        <button
          onClick={() => router.push("/")}
          className="w-full mt-5 bg-blue-600 hover:bg-blue-500 transition text-white font-semibold py-3 rounded-lg"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <ResultContent />
    </Suspense>
  );
}
