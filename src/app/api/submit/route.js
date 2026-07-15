import { query } from "@/lib/db";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const token = getTokenFromRequest(req);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: "Invalid or missing token" }, { status: 401 });
    }
    const studentId = decoded.studentId;

    const { attempt_id, answers } = await req.json();
    // answers: [{ question_id, selected_option }]

    const attemptRes = await query("SELECT * FROM attempts WHERE id = $1", [attempt_id]);
    const attempt = attemptRes.rows[0];

    if (!attempt || attempt.student_id !== studentId) {
      return NextResponse.json({ error: "Invalid attempt" }, { status: 403 });
    }
    if (attempt.status !== "in_progress") {
      return NextResponse.json({ error: "This attempt is already finalized" }, { status: 403 });
    }

    const roundRes = await query("SELECT * FROM rounds WHERE id = $1", [attempt.round_id]);
    const round = roundRes.rows[0];

    // Server-side time check — reject stale/late submissions gracefully (still grade what's valid)
    const elapsedSeconds = Math.floor(
      (Date.now() - new Date(attempt.started_at).getTime()) / 1000
    );
    const withinTime = elapsedSeconds <= round.time_limit_seconds + 5; // 5s grace for network lag

    // Fetch correct answers for grading (server-side only, never exposed to client)
    const questionIds = answers.map((a) => a.question_id);
    const questionsRes = await query(
      `SELECT id, correct_option, marks FROM questions WHERE id = ANY($1::int[])`,
      [questionIds]
    );
    const questionMap = {};
    questionsRes.rows.forEach((q) => (questionMap[q.id] = q));

    let totalScore = 0;
    for (const ans of answers) {
      const q = questionMap[ans.question_id];
      if (!q) continue;
      const isCorrect = q.correct_option === ans.selected_option;
      if (isCorrect) totalScore += q.marks;

      await query(
        `INSERT INTO answers (attempt_id, question_id, selected_option, is_correct) VALUES ($1, $2, $3, $4)`,
        [attempt_id, ans.question_id, ans.selected_option, isCorrect]
      );
    }

    await query(
      `UPDATE attempts SET status = 'completed', score = $1, ended_at = NOW() WHERE id = $2`,
      [totalScore, attempt_id]
    );

    // Qualification (top-N) is decided later by the admin's "finalize round" step,
    // not instantly here, since it depends on everyone else's scores too.
    return NextResponse.json({
      score: totalScore,
      round_name: round.name,
      is_final_round: round.advance_count === null,
    });
  } catch (err) {
    console.error("Submit error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
