import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export interface SignupRecord {
  id: number;
  email: string;
  variant: string;
  created_at: string;
}

export class SignupsRepository {
  private readonly db: Database.Database;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'admin.db');
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS signups (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        email      TEXT    NOT NULL UNIQUE,
        variant    TEXT    NOT NULL CHECK (variant IN ('A', 'B')),
        created_at TEXT    NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_signups_email ON signups (email);
    `);
  }

  /** Returns true if inserted (new email), false if already exists. */
  insertIfNew(email: string, variant: string): boolean {
    const stmt = this.db.prepare(
      'INSERT OR IGNORE INTO signups (email, variant) VALUES (?, ?)',
    );
    const result = stmt.run(email.toLowerCase(), variant);
    return result.changes > 0;
  }

  findByEmail(email: string): SignupRecord | undefined {
    return this.db
      .prepare('SELECT * FROM signups WHERE email = ?')
      .get(email.toLowerCase()) as SignupRecord | undefined;
  }
}
