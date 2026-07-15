"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, saveSession } from "@/lib/client";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [dept, setDept] = useState("");
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/api/login", {
        method: "POST",
        body: JSON.stringify({ name, roll_no: rollNo, dept, year }),
      });
      saveSession(data.token, data.student);
      router.push("/beginner");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-sm bg-slate-900 rounded-2xl p-6 shadow-xl border border-slate-800">
        <h1 className="text-2xl font-bold text-white mb-1">Tech Quiz</h1>
        <p className="text-slate-400 text-sm mb-6">Enter your details to begin</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full rounded-lg bg-slate-800 text-white px-4 py-3 outline-none border border-slate-700 focus:border-blue-500"
          />
          <input
            type="text"
            placeholder="Roll Number"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            required
            className="w-full rounded-lg bg-slate-800 text-white px-4 py-3 outline-none border border-slate-700 focus:border-blue-500"
          />
          <input
            type="text"
            placeholder="Department (optional)"
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            className="w-full rounded-lg bg-slate-800 text-white px-4 py-3 outline-none border border-slate-700 focus:border-blue-500"
          />
          <input
            type="text"
            placeholder="Year (optional)"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="w-full rounded-lg bg-slate-800 text-white px-4 py-3 outline-none border border-slate-700 focus:border-blue-500"
          />

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 transition text-white font-semibold py-3 rounded-lg disabled:opacity-50"
          >
            {loading ? "Starting..." : "Start Quiz"}
          </button>
        </form>
      </div>
    </div>
  );
}
