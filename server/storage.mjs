import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

import { LabError, account } from './validation.mjs'
export { LabError, account }

export function openLab(directory = process.env.LAB_DATA_DIR || '.data') {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const filename = join(directory, 'control.sqlite')
  const db = new DatabaseSync(filename)
  chmodSync(filename, 0o600)
  db.exec(`
    PRAGMA busy_timeout = 3000;
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      username TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
      salt BLOB NOT NULL,
      digest BLOB NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES users(username),
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_user ON sessions(username);
    CREATE TABLE IF NOT EXISTS results (
      username TEXT NOT NULL REFERENCES users(username),
      id TEXT NOT NULL,
      score REAL NOT NULL,
      attempts INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL,
      PRIMARY KEY (username, id)
    );
    CREATE TABLE IF NOT EXISTS closed (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS experiments (
      key TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES users(username),
      title TEXT NOT NULL,
      lab TEXT NOT NULL,
      params TEXT NOT NULL,
      date INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS experiment_owner ON experiments(username, date DESC);
  `)
  return db
}

const derive = promisify(scrypt)
async function hashPassword(password, salt) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new LabError(400, '密碼長度須為 8 至 128 個字元。')
  }
  return derive(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
}

export async function createUser(db, username, name, password, role) {
  username = account(username)
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 40 ||
    /[\u0000-\u001f\u007f]/.test(name)
  ) {
    throw new LabError(400, '姓名長度須為 1 至 40 個字元。')
  }
  name = name.trim()
  const salt = randomBytes(16)
  const digest = await hashPassword(password, salt)
  const added = db
    .prepare(
      `
    INSERT INTO users(username, name, role, salt, digest)
    VALUES (?, ?, ?, ?, ?) ON CONFLICT(username) DO NOTHING
  `,
    )
    .run(username, name, role, salt, digest)
  if (!added.changes) throw new LabError(409, '帳號已有人使用，請改用其他帳號或登入。')
  return { username, name, role }
}

export async function authenticate(db, username, password) {
  username = account(username)
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username)
  const digest = await hashPassword(password, row?.salt ?? randomBytes(16))
  if (!row || !timingSafeEqual(digest, row.digest)) {
    throw new LabError(401, '帳號或密碼不正確。')
  }
  const user = db
    .prepare('SELECT username, name, role FROM users WHERE username = ? AND active = 1')
    .get(username)
  if (!user) throw new LabError(403, '此帳號已停用，請聯絡授課教師。')
  return user
}
