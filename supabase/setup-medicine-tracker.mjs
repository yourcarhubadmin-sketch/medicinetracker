#!/usr/bin/env node
/**
 * Creates the Medicine Tracker tables + family user in the shared Supabase
 * project (separate `mt_` prefix, so it coexists with the vehicle app).
 *
 * Usage:
 *   node supabase/setup-medicine-tracker.mjs "<DATABASE_URL>" [password]
 *
 * DATABASE_URL = Supabase transaction-pooler connection string (port 6543).
 * If [password] is omitted a random one is generated and printed ONCE.
 */
import { readFileSync } from "node:fs";
import pg from "pg";
import { randomBytes, scryptSync } from "node:crypto";

const DATABASE_URL =
  process.argv[2] ||
  (() => {
    try {
      const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
      const line = env.split("\n").find((l) => l.startsWith("DATABASE_URL="));
      return line?.slice("DATABASE_URL=".length).trim();
    } catch {
      return undefined;
    }
  })();

if (!DATABASE_URL) {
  console.error("Usage: node supabase/setup-medicine-tracker.mjs <DATABASE_URL> [password]");
  process.exit(1);
}

const SQL = `
create table if not exists mt_users (
  username text primary key,
  password_hash text not null,
  salt text not null,
  created_at timestamptz not null default now()
);

create table if not exists mt_medicines (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists mt_medicine_schedules (
  id text primary key,
  medicine_id text not null,
  data jsonb not null
);
create index if not exists mt_idx_schedules_medicine
  on mt_medicine_schedules (medicine_id);

create table if not exists mt_intake_records (
  id text primary key,
  data jsonb not null,
  occurrence_id text generated always as (data ->> 'occurrenceId') stored
);
create unique index if not exists mt_uq_intake_occurrence
  on mt_intake_records (occurrence_id) where occurrence_id is not null;
create index if not exists mt_idx_intake_date
  on mt_intake_records ((data ->> 'scheduledDate'));
create index if not exists mt_idx_intake_medicine
  on mt_intake_records ((data ->> 'medicineId'));

create table if not exists mt_audit_log (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists mt_idx_audit_record
  on mt_audit_log ((data ->> 'recordId'));

create table if not exists mt_application_settings (
  key text primary key,
  value text not null
);
`;

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString("hex");
}

const password = process.argv[3] || randomBytes(6).toString("hex");
const username = "family";
const salt = randomBytes(16).toString("hex");

const client = new pg.Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query(SQL);
await client.query(
  `insert into mt_users (username, password_hash, salt)
   values ($1, $2, $3)
   on conflict (username) do update set password_hash = excluded.password_hash, salt = excluded.salt`,
  [username, hashPassword(password, salt), salt],
);
await client.end();

console.log("Setup complete:");
console.log("  tables   : mt_users, mt_medicines, mt_medicine_schedules, mt_intake_records, mt_audit_log, mt_application_settings");
console.log(`  family login -> username: ${username}  password: ${password}`);
console.log("  (save this password - it is shown only once)");
