const { Pool } = require('pg');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

(async () => {
  const rounds = await pool.query("SELECT id, name, time_limit_seconds, status, started_at FROM rounds WHERE name IN ('beginner','advanced') ORDER BY order_index");
  console.log('ROUNDS');
  console.log(JSON.stringify(rounds.rows, null, 2));

  const attempts = await pool.query("SELECT id, student_id, round_id, status, score, started_at, ended_at FROM attempts ORDER BY id DESC LIMIT 20");
  console.log('ATTEMPTS');
  console.log(JSON.stringify(attempts.rows, null, 2));

  await pool.end();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
