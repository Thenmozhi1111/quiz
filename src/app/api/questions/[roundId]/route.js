import { query } from "@/lib/db";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { NextResponse } from "next/server";

async function ensureRoundColumns() {
  await query("ALTER TABLE rounds ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'not_started'");
  await query("ALTER TABLE rounds ADD COLUMN IF NOT EXISTS started_at TIMESTAMP");
}

export async function GET(req, { params }) {
  try {
    const token = getTokenFromRequest(req);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: "Invalid or missing token" }, { status: 401 });
    }

    const { roundId } = await params;
    const studentId = decoded.studentId;

    // Fetch the requested round
    let roundRes = await query("SELECT * FROM rounds WHERE id = $1", [roundId]);
    if (roundRes.rows.length === 0) {
      return NextResponse.json({ error: "Round not found" }, { status: 404 });
    }

    await ensureRoundColumns();

    roundRes = await query("SELECT * FROM rounds WHERE id = $1", [roundId]);
    const round = roundRes.rows[0];

    if (round.status !== "live") {
      return NextResponse.json({
        round: {
          id: round.id,
          name: round.name,
          time_limit_seconds: round.time_limit_seconds,
          status: round.status,
        },
        attempt_id: null,
        time_remaining: round.time_limit_seconds,
        questions: [],
        message: "This round has not started yet. Please wait for the organizer to begin it.",
        not_started: true,
      });
    }

    // --- Gate check: if this isn't round 1, student must be marked qualified (top-N) for the previous round ---
    if (round.order_index > 1) {
      const prevRoundRes = await query(
        "SELECT * FROM rounds WHERE order_index = $1",
        [round.order_index - 1]
      );
      const prevRound = prevRoundRes.rows[0];

      const prevAttemptRes = await query(
        `SELECT * FROM attempts WHERE student_id = $1 AND round_id = $2 AND status = 'completed'`,
        [studentId, prevRound.id]
      );
      const prevAttempt = prevAttemptRes.rows[0];

      if (!prevAttempt) {
        return NextResponse.json(
          { error: "You have not completed the previous round yet" },
          { status: 403 }
        );
      }

      if (prevAttempt.is_qualified === null) {
        return NextResponse.json(
          { error: "Results are not announced yet. Please wait for the organizer to finalize the round." },
          { status: 403 }
        );
      }

      if (prevAttempt.is_qualified === false) {
        return NextResponse.json(
          { error: "You did not make it to the top scorers for this round" },
          { status: 403 }
        );
      }
    }

    const effectiveRoundStart = round.started_at ? new Date(round.started_at) : new Date();

    // --- Check for existing attempt on THIS round ---
    let attemptRes = await query(
      `SELECT * FROM attempts WHERE student_id = $1 AND round_id = $2 ORDER BY id DESC LIMIT 1`,
      [studentId, roundId]
    );
    let attempt = attemptRes.rows[0];

    if (!attempt) {
      const insertAttempt = await query(
        `INSERT INTO attempts (student_id, round_id, status, started_at) 
         VALUES ($1, $2, 'in_progress', $3) RETURNING *`,
        [studentId, roundId, effectiveRoundStart]
      );
      attempt = insertAttempt.rows[0];
    }

    if (attempt.status === "completed") {
      return NextResponse.json(
        { error: "You have already completed this round", score: attempt.score },
        { status: 403 }
      );
    }

    if (attempt.status === "disqualified") {
      return NextResponse.json(
        { error: "You were disqualified from this round" },
        { status: 403 }
      );
    }

    // Compute time remaining server-side (source of truth)
    const elapsedSeconds = Math.floor(
      (Date.now() - new Date(attempt.started_at).getTime()) / 1000
    );
    const timeRemaining = Math.max(round.time_limit_seconds - elapsedSeconds, 0);

    // Fetch questions WITHOUT correct_option
    const questionsRes = await query(
      `SELECT id, question_text, options, marks FROM questions WHERE round_id = $1 ORDER BY id`,
      [roundId]
    );

    return NextResponse.json({
      round: { id: round.id, name: round.name, time_limit_seconds: round.time_limit_seconds },
      attempt_id: attempt.id,
      time_remaining: timeRemaining,
      questions: questionsRes.rows,
    });
  } catch (err) {
    console.error("Questions fetch error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
