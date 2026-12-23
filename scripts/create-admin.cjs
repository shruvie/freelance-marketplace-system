// Creates an admin account, or promotes an existing account to admin and resets its password.
// Usage (from web/): ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/create-admin.cjs
// Reads DATABASE_URL from .env.local. The password is never printed.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

function loadEnv() {
  const file = path.join(__dirname, '..', '.env.local');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

async function main() {
  loadEnv();
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = process.env.ADMIN_NAME || 'Admin';
  if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    const hashed = bcrypt.hashSync(password, 10);
    const existing = await pool.query('SELECT id, role FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
    let id;
    if (existing.rows.length) {
      id = existing.rows[0].id;
      await pool.query(
        `UPDATE users SET role = 'admin', hashed_password = $2, is_active = true,
                onboarding_status = 'COMPLETED' WHERE id = $1`,
        [id, hashed]
      );
      console.log(`Updated existing user ${id} (was ${existing.rows[0].role}) to admin`);
    } else {
      const ins = await pool.query(
        `INSERT INTO users (email, name, hashed_password, role, onboarding_status, onboarding_step, is_active, is_verified, created_at)
         VALUES ($1, $2, $3, 'admin', 'COMPLETED', 1, true, true, NOW()) RETURNING id`,
        [email, name, hashed]
      );
      id = ins.rows[0].id;
      await pool.query('INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [id]);
      console.log(`Created admin user ${id}`);
    }
    const check = await pool.query('SELECT hashed_password, role FROM users WHERE id = $1', [id]);
    console.log('role:', check.rows[0].role, '| password verifies:', bcrypt.compareSync(password, check.rows[0].hashed_password));
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
