import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { Assignment, ExperimentConfig, Variant } from '../models/types';

interface AssignmentRow {
  visitor_id: string;
  variant: string;
  assigned_at: string;
}

interface ConfigRow {
  key: string;
  value: string;
}

export class AssignmentRepository {
  private readonly db: Database.Database;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'ab.db');
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS assignments (
        visitor_id TEXT PRIMARY KEY,
        variant    TEXT NOT NULL CHECK (variant IN ('A', 'B')),
        assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS config (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    const insertDefault = this.db.prepare('INSERT OR IGNORE INTO config (key, value) VALUES (?, ?)');
    insertDefault.run('experimentEnabled', 'true');
    insertDefault.run('trafficSplitPercentage', '50');
    insertDefault.run('testimonialOrder', '[1,2,3,4,5]');
  }

  findAssignment(visitorId: string): Assignment | null {
    const row = this.db
      .prepare('SELECT visitor_id, variant, assigned_at FROM assignments WHERE visitor_id = ?')
      .get(visitorId) as AssignmentRow | undefined;

    if (!row) return null;

    return {
      visitorId: row.visitor_id,
      variant: row.variant as Variant,
      assignedAt: row.assigned_at,
    };
  }

  saveAssignment(visitorId: string, variant: Variant): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO assignments (visitor_id, variant, assigned_at)
         VALUES (?, ?, datetime('now'))`,
      )
      .run(visitorId, variant);
  }

  getConfig(): ExperimentConfig {
    const rows = this.db.prepare('SELECT key, value FROM config').all() as ConfigRow[];
    const map: Record<string, string> = {};
    rows.forEach((row) => {
      map[row.key] = row.value;
    });

    return {
      experimentEnabled: map['experimentEnabled'] === 'true',
      trafficSplitPercentage: parseInt(map['trafficSplitPercentage'] ?? '50', 10),
    };
  }

  updateConfig(updates: Partial<ExperimentConfig>): void {
    const upsert = this.db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)');

    const updateMany = this.db.transaction((entries: [string, string][]) => {
      entries.forEach(([key, value]) => upsert.run(key, value));
    });

    const entries: [string, string][] = [];
    if (updates.experimentEnabled !== undefined) {
      entries.push(['experimentEnabled', String(updates.experimentEnabled)]);
    }
    if (updates.trafficSplitPercentage !== undefined) {
      entries.push(['trafficSplitPercentage', String(updates.trafficSplitPercentage)]);
    }

    if (entries.length > 0) {
      updateMany(entries);
    }
  }

  getTestimonialOrder(): number[] {
    const row = this.db
      .prepare("SELECT value FROM config WHERE key = 'testimonialOrder'")
      .get() as ConfigRow | undefined;
    try {
      return row ? JSON.parse(row.value) : [1, 2, 3, 4, 5];
    } catch {
      return [1, 2, 3, 4, 5];
    }
  }

  updateTestimonialOrder(order: number[]): void {
    this.db
      .prepare("INSERT OR REPLACE INTO config (key, value) VALUES ('testimonialOrder', ?)")
      .run(JSON.stringify(order));
  }
}
