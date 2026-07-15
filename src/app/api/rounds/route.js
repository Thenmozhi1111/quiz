import { query } from "@/lib/db";
import { NextResponse } from "next/server";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "changeme123";

async function ensureRoundColumns() {
  await query("ALTER TABLE rounds ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'not_started'");
    await query("ALTER TABLE rounds ADD COLUMN IF NOT EXISTS started_at TIMESTAMP");
    }

    export async function GET() {
      try {
          await ensureRoundColumns();
              await query(
                    `UPDATE rounds
                           SET time_limit_seconds = 900
                                  WHERE name IN ('beginner', 'advanced') AND (time_limit_seconds IS NULL OR time_limit_seconds <> 900)`
                                      );

                                          const result = await query("SELECT * FROM rounds ORDER BY order_index ASC");
                                              return NextResponse.json({ rounds: result.rows });
                                                } catch (err) {
                                                    console.error("Rounds fetch error:", err);
                                                        return NextResponse.json({ error: "Server error" }, { status: 500 });
                                                          }
                                                          }

                                                          export async function POST(req) {
                                                            try {
                                                                const { password, round_name } = await req.json();
                                                                    if (password !== ADMIN_PASSWORD) {
                                                                          return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
                                                                              }

                                                                                  await ensureRoundColumns();

                                                                                      const roundRes = await query("SELECT * FROM rounds WHERE name = $1", [round_name]);
                                                                                          const round = roundRes.rows[0];
                                                                                              if (!round) {
                                                                                                    return NextResponse.json({ error: "Round not found" }, { status: 404 });
                                                                                                        }

                                                                                                            await query(
                                                                                                                  `UPDATE rounds
                                                                                                                         SET status = 'not_started', started_at = NULL
                                                                                                                                WHERE name IN ('beginner', 'advanced')`
                                                                                                                                    );

                                                                                                                                        await query(
                                                                                                                                              `UPDATE rounds SET status = 'live', started_at = NOW() WHERE id = $1`,
                                                                                                                                                    [round.id]
                                                                                                                                                        );

                                                                                                                                                            return NextResponse.json({
                                                                                                                                                                  message: `${round.name} round started`,
                                                                                                                                                                        round: { id: round.id, name: round.name, status: "live" },
                                                                                                                                                                            });
                                                                                                                                                                              } catch (err) {
                                                                                                                                                                                  console.error("Start round error:", err);
                                                                                                                                                                                      return NextResponse.json({ error: "Server error" }, { status: 500 });
                                                                                                                                                                                        }
                                                                                                                                                                                        }
                                                                                                                                                                                      