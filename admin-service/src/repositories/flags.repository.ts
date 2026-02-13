import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { FeatureFlags } from '../models/types';

interface FlagRow {
  key: string;
  value: string;
}

export class FlagsRepository {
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
      CREATE TABLE IF NOT EXISTS feature_flags (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    const insertDefault = this.db.prepare('INSERT OR IGNORE INTO feature_flags (key, value) VALUES (?, ?)');
    insertDefault.run('experimentEnabled', 'true');
    insertDefault.run('showFeaturesSection', 'true');
    insertDefault.run('testimonialOrder', '[1,2,3,4,5]');
  }

  getFlags(): FeatureFlags {
    const rows = this.db.prepare('SELECT key, value FROM feature_flags').all() as FlagRow[];
    const map: Record<string, string> = {};
    rows.forEach((row) => {
      map[row.key] = row.value;
    });

    let testimonialOrder: number[] = [1, 2, 3, 4, 5];
    try {
      const parsed = JSON.parse(map['testimonialOrder'] || '[1,2,3,4,5]');
      if (Array.isArray(parsed) && parsed.length === 5) testimonialOrder = parsed;
    } catch { /* use default */ }

    return {
      experimentEnabled: map['experimentEnabled'] === 'true',
      showFeaturesSection: map['showFeaturesSection'] === 'true',
      testimonialOrder,
    };
  }

  updateFlags(updates: Partial<FeatureFlags>): void {
    const upsert = this.db.prepare('INSERT OR REPLACE INTO feature_flags (key, value) VALUES (?, ?)');

    const applyUpdates = this.db.transaction((entries: [string, string][]) => {
      entries.forEach(([key, value]) => upsert.run(key, value));
    });

    const entries: [string, string][] = [];
    if (updates.experimentEnabled !== undefined) {
      entries.push(['experimentEnabled', String(updates.experimentEnabled)]);
    }
    if (updates.showFeaturesSection !== undefined) {
      entries.push(['showFeaturesSection', String(updates.showFeaturesSection)]);
    }
    if (updates.testimonialOrder !== undefined) {
      entries.push(['testimonialOrder', JSON.stringify(updates.testimonialOrder)]);
    }

    if (entries.length > 0) {
      applyUpdates(entries);
    }
  }
}
