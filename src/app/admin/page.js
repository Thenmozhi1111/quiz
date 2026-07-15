"use client";

import { useState } from "react";

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/leaderboard?password=${encodeURIComponent(password)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setRows(data.rows);
      setAuthed(true);
    } catch (err) {
      setError("Wrong password or server error");
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch(`/api/leaderboard?password=${encodeURIComponent(password)}`);
      const data = await res.json();
      setRows(data.rows);
    } finally {
      setLoading(false);
    }
  }

  async function startRound(roundName) {
    if (!confirm(`Start the ${roundName} round? This begins the 15-minute timer for students.`)) return;
    setLoading(true);
    try {
      const res = await fetch("/api/rounds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, round_name: roundName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message);
      refresh();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  async function finalizeRound(roundName) {
    if (!confirm(`Finalize the ${roundName} round? This locks in who advances.`)) return;
    setLoading(true);
    try {
      const res = await fetch("/api/finalize-round", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, round_name: roundName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(`${data.qualified_count} students qualified for the next round.`);
      refresh();
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-slate-900 rounded-2xl p-6 border border-slate-800"
        >
          <h1 className="text-xl font-bold text-white mb-4">Admin Login</h1>
          <input
            type="password"
            placeholder="Admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg bg-slate-800 text-white px-4 py-3 outline-none border border-slate-700 mb-3"
          />
          {error && <p className="text-red-400 text-sm mb-3">{error}</p>}
          <button
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-lg disabled:opacity-50"
          >
            {loading ? "Checking..." : "Login"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-white">Leaderboard</h1>
          <button onClick={refresh} className="text-blue-400 text-sm underline">
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-3 mb-6">
          <button
            onClick={() => startRound("beginner")}
            disabled={loading}
            className="bg-green-600 hover:bg-green-500 text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
          >
            Start Beginner
          </button>
          <button
            onClick={() => startRound("advanced")}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
          >
            Start Advanced
          </button>
          <button
            onClick={() => finalizeRound("beginner")}
            disabled={loading}
            className="bg-yellow-600 hover:bg-yellow-500 text-white text-sm font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
          >
            Finalize Beginner (Top 20)
          </button>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Roll No</th>
                <th className="p-3">Round</th>
                <th className="p-3">Score</th>
                <th className="p-3">Status</th>
                <th className="p-3">Qualified</th>
                <th className="p-3">Violations</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-slate-800 text-white">
                  <td className="p-3">{r.name}</td>
                  <td className="p-3">{r.roll_no}</td>
                  <td className="p-3 capitalize">{r.round_name}</td>
                  <td className="p-3">{r.score}</td>
                  <td className="p-3 capitalize">{r.status}</td>
                  <td className="p-3">
                    {r.is_qualified === true && <span className="text-green-400">Yes</span>}
                    {r.is_qualified === false && <span className="text-red-400">No</span>}
                    {r.is_qualified === null && <span className="text-slate-500">—</span>}
                  </td>
                  <td className="p-3">
                    {r.violation_count > 0 ? (
                      <span className="text-yellow-400">{r.violation_count}</span>
                    ) : (
                      "0"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
