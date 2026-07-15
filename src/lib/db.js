import { Pool } from "pg";

// Reuse the pool across hot reloads / serverless invocations
let pool;

if (!global._pgPool) {
  global._pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }, // Neon requires SSL
  });
}
pool = global._pgPool;

export async function query(text, params) {
  const result = await pool.query(text, params);
  return result;
}

export default pool;
