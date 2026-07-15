import { query } from "@/lib/db";
import { verifyToken, getTokenFromRequest } from "@/lib/auth";
import { NextResponse } from "next/server";

const MAX_VIOLATIONS_BEFORE_DQ = 3;

export async function POST(req) {
  try {
    const token = getTokenFromRequest(req);
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json({ error: "Invalid or missing token" }, { status: 401 });
    }

    const { attempt_id, type } = await req.json();
    // type: 'tab_switch' | 'fullscreen_exit'

    const attemptRes = await query("SELECT * FROM attempts WHERE id = $1", [attempt_id]);
    const attempt = attemptRes.rows[0];
    if (!attempt || attempt.student_id !== decoded.studentId) {
      return NextResponse.json({ error: "Invalid attempt" }, { status: 403 });
    }

    await query(
      `INSERT INTO violations (attempt_id, type) VALUES ($1, $2)`,
      [attempt_id, type]
    );

    const countRes = await query(
      `SELECT COUNT(*) FROM violations WHERE attempt_id = $1`,
      [attempt_id]
    );
    const violationCount = parseInt(countRes.rows[0].count, 10);

    let disqualified = false;
    if (violationCount >= MAX_VIOLATIONS_BEFORE_DQ && attempt.status === "in_progress") {
      await query(
        `UPDATE attempts SET status = 'disqualified', ended_at = NOW() WHERE id = $1`,
        [attempt_id]
      );
      disqualified = true;
    }

    return NextResponse.json({ violationCount, disqualified });
  } catch (err) {
    console.error("Violation log error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
