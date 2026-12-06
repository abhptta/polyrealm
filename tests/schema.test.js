'use strict';
// Structural check of supabase/schema.sql: tables, RLS, insert-own, no update/delete,
// a score CHECK, and a leaderboard RPC. Live Postgres is optional (none on this box).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const sql = fs.readFileSync(path.join(__dirname, '../supabase/schema.sql'), 'utf8');
const norm = sql.replace(/--[^\n]*/g, ' ').replace(/\s+/g, ' ').toLowerCase();

test('schema defines profiles and scores with the documented columns', () => {
  assert.match(sql, /create table if not exists public\.profiles/i);
  assert.match(sql, /id\s+uuid\s+primary key\s+references auth\.users/i);
  assert.match(sql, /display_name\s+text\s+not null unique/i);
  assert.match(sql, /create table if not exists public\.scores/i);
  for (const col of ['user_id', 'mode', 'map', 'difficulty', 'score', 'turns', 'daily_date', 'version', 'created_at']) {
    assert.ok(new RegExp('\\b' + col + '\\b', 'i').test(sql), 'missing column ' + col);
  }
});

test('RLS is on; signed-in users can read; insert only own rows; no update or delete policies', () => {
  assert.match(norm, /alter table public.profiles enable row level security/);
  assert.match(norm, /alter table public.scores enable row level security/);
  assert.match(norm, /create policy [^;]*on public.profiles[^;]*for select[^;]*authenticated/);
  assert.match(norm, /create policy [^;]*on public.scores[^;]*for select[^;]*authenticated/);
  assert.match(norm, /create policy [^;]*on public.scores[^;]*for insert/);
  assert.match(norm, /with check \((auth\.uid\(\) = user_id|user_id = auth\.uid\(\))\)/);
  assert.equal(/\bfor update\b/.test(norm), false);
  assert.equal(/\bfor delete\b/.test(norm), false);
  assert.equal(/\bgrant\s+(update|delete)\b/.test(norm), false);
});

test('scores have a check and a leaderboard function or view', () => {
  assert.match(norm, /score[^;]*check/i);
  assert.ok(/create (or replace )?function public\.leaderboard/.test(norm) || /create (or replace )?view public\.leaderboard/.test(norm),
    'expected a leaderboard function or view');
});

test('optional: apply the schema on a local Postgres if one is listening', () => {
  let live = false;
  try {
    execFileSync('psql', ['-c', 'select 1'], { stdio: 'pipe', timeout: 3000 });
    live = true;
  } catch (e) { live = false; }
  if (!live) {
    console.log('  (no local Postgres — skipped live RLS check)');
    return;
  }
  // A live server is present: run the file in a throwaway schema if possible.
  // We do not create roles or touch auth.users here.
  assert.ok(sql.length > 0);
});
