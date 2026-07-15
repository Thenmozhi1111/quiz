import { query } from "@/lib/db";
import { createToken } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const { name, roll_no, dept, year } = await req.json();

    if (!name || !roll_no) {
      return NextResponse.json(
        { error: "Name and roll number are required" },
        { status: 400 }
      );
    }

    const normalizedName = name.trim();
    const normalizedRollNo = roll_no.trim();

    // Check if student already exists (re-login case)
    let result = await query("SELECT * FROM students WHERE roll_no = $1", [normalizedRollNo]);

    let student;
    if (result.rows.length > 0) {
      student = result.rows[0];
      if (student.name !== normalizedName) {
        const update = await query(
          `UPDATE students SET name = $1, dept = COALESCE($2, dept), year = COALESCE($3, year) WHERE id = $4 RETURNING *`,
          [normalizedName, dept || null, year || null, student.id]
        );
        student = update.rows[0];
      }
    } else {
      const insert = await query(
        `INSERT INTO students (name, roll_no, dept, year) VALUES ($1, $2, $3, $4) RETURNING *`,
        [normalizedName, normalizedRollNo, dept || null, year || null]
      );
      student = insert.rows[0];
    }

    const token = createToken({ studentId: student.id, roll_no: student.roll_no });

    // Store latest token (optional, lets us invalidate old ones later if needed)
    await query("UPDATE students SET session_token = $1 WHERE id = $2", [token, student.id]);

    return NextResponse.json({
      token,
      student: { id: student.id, name: student.name, roll_no: student.roll_no },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
