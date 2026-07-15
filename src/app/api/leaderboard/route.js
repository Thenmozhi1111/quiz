import { query } from "@/lib/db";
import { NextResponse } from "next/server";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "changeme123";

export async function GET(req) {
  try {
    const url = new URL(req.url);
    const password = url.searchParams.get("password");

    if (password !== ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await query(`
      SELECT 
        s.name, 
        s.roll_no, 
        r.name AS round_name,
        a.score, 
        a.status,
        a.is_qualified,
        (SELECT COUNT(*) FROM violations v WHERE v.attempt_id = a.id) AS violation_count
      FROM attempts a
      JOIN students s ON s.id = a.student_id
      JOIN rounds r ON r.id = a.round_id
      ORDER BY r.order_index ASC, a.score DESC
    `);

    return NextResponse.json({ rows: result.rows });
  } catch (err) {
    console.error("Leaderboard error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
