"use client";

// We use in-memory + sessionStorage (NOT localStorage, per requirement) since
// this is a plain HTML/Next.js app, sessionStorage is fine here (this isn't
// the artifact sandbox where storage is banned — that restriction is only
// for React/HTML artifacts rendered inside claude.ai, not real deployed apps).

export function saveSession(token, student) {
  sessionStorage.setItem("quiz_token", token);
  sessionStorage.setItem("quiz_student", JSON.stringify(student));
}

export function getToken() {
  return sessionStorage.getItem("quiz_token");
}

export function getStudent() {
  const s = sessionStorage.getItem("quiz_student");
  return s ? JSON.parse(s) : null;
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}
