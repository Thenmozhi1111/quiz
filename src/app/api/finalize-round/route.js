import { query } from "@/lib/db";
import { NextResponse } from "next/server";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "changeme123";

export async function POST(req) {
  try {
    const { password, round_name } = await req.json();
    if (password !== ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const roundRes = await query("SELECT * FROM rounds WHERE name = $1", [round_name]);
    const round = roundRes.rows[0];
    if (!round) {
      return NextResponse.json({ error: "Round not found" }, { status: 404 });
    }
    if (round.advance_count === null) {
      return NextResponse.json(
        { error: "This round has no next round to advance to" },
        { status: 400 }
      );
    }

    // Rank completed attempts: highest score first, faster finish breaks ties
    const rankedRes = await query(
      `SELECT id FROM attempts 
       WHERE round_id = $1 AND status = 'completed'
       ORDER BY score DESC, ended_at ASC`,
      [round.id]
    );

    const qualifyingIds = rankedRes.rows.slice(0, round.advance_count).map((r) => r.id);
    const nonQualifyingIds = rankedRes.rows.slice(round.advance_count).map((r) => r.id);

    if (qualifyingIds.length > 0) {
      await query(
        `UPDATE attempts SET is_qualified = TRUE WHERE id = ANY($1::int[])`,
        [qualifyingIds]
      );
    }
    if (nonQualifyingIds.length > 0) {
      await query(
        `UPDATE attempts SET is_qualified = FALSE WHERE id = ANY($1::int[])`,
        [nonQualifyingIds]
      );
    }

    await query(`UPDATE rounds SET status = 'completed' WHERE id = $1`, [round.id]);

    return NextResponse.json({
      message: `Finalized ${round_name} round`,
      qualified_count: qualifyingIds.length,
      not_qualified_count: nonQualifyingIds.length,
    });
  } catch (err) {
    console.error("Finalize round error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
