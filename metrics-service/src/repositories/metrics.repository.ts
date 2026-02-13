import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import {
  TrackingEvent,
  StatsResponse,
  VariantStats,
  Variant,
  OverviewStats,
  VariantComparisonRow,
  EventCountRow,
  TestimonialCountRow,
  DashboardData,
  VariantOverview,
} from '../models/types';

interface StatsRow {
  variant: string;
  page_views: number;
  cta_clicks: number;
  signups: number;
}

interface CountRow {
  event_type: string;
  cnt: number;
}

export class MetricsRepository {
  private readonly db: Database.Database;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'metrics.db');
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initialize();
    this.migrateSchema();
  }

  private initialize(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp  TEXT    NOT NULL DEFAULT (datetime('now')),
        visitor_id TEXT    NOT NULL,
        variant    TEXT    NOT NULL CHECK (variant IN ('A', 'B')),
        event_type TEXT    NOT NULL,
        metadata   TEXT    NOT NULL DEFAULT '{}'
      );

      CREATE INDEX IF NOT EXISTS idx_events_variant    ON events (variant);
      CREATE INDEX IF NOT EXISTS idx_events_event_type ON events (event_type);
      CREATE INDEX IF NOT EXISTS idx_events_visitor_id ON events (visitor_id);
    `);
  }

  // Migrate existing DB if it has the old CHECK constraint on event_type
  private migrateSchema(): void {
    const row = this.db
      .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='events'")
      .get() as { sql: string } | undefined;

    if (row && row.sql.includes('CHECK (event_type IN')) {
      this.db.exec(`
        ALTER TABLE events RENAME TO events_v1;

        CREATE TABLE events (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          timestamp  TEXT    NOT NULL DEFAULT (datetime('now')),
          visitor_id TEXT    NOT NULL,
          variant    TEXT    NOT NULL CHECK (variant IN ('A', 'B')),
          event_type TEXT    NOT NULL,
          metadata   TEXT    NOT NULL DEFAULT '{}'
        );

        INSERT INTO events SELECT * FROM events_v1;
        DROP TABLE events_v1;

        CREATE INDEX IF NOT EXISTS idx_events_variant    ON events (variant);
        CREATE INDEX IF NOT EXISTS idx_events_event_type ON events (event_type);
        CREATE INDEX IF NOT EXISTS idx_events_visitor_id ON events (visitor_id);
      `);
    }
  }

  insertEvent(event: TrackingEvent): number {
    const result = this.db
      .prepare(
        `INSERT INTO events (visitor_id, variant, event_type, metadata)
         VALUES (?, ?, ?, ?)`,
      )
      .run(event.visitorId, event.variant, event.eventType, JSON.stringify(event.metadata ?? {}));

    return result.lastInsertRowid as number;
  }

  // ── Legacy aggregation (used by existing /stats endpoint) ───────────────

  getStats(): StatsResponse {
    const rows = this.db
      .prepare(
        `SELECT
           variant,
           COUNT(CASE WHEN event_type = 'page_view'      THEN 1 END) AS page_views,
           COUNT(CASE WHEN event_type = 'cta_click'      THEN 1 END) AS cta_clicks,
           COUNT(CASE WHEN event_type = 'signup_submit'  THEN 1 END) AS signups
         FROM events
         GROUP BY variant
         ORDER BY variant`,
      )
      .all() as StatsRow[];

    const variantMap = new Map<string, VariantStats>();

    for (const row of rows) {
      variantMap.set(row.variant, {
        variant: row.variant as Variant,
        pageViews: row.page_views,
        ctaClicks: row.cta_clicks,
        signups: row.signups,
        conversionRate: row.page_views > 0 ? row.signups / row.page_views : 0,
      });
    }

    for (const v of ['A', 'B'] as Variant[]) {
      if (!variantMap.has(v)) {
        variantMap.set(v, { variant: v, pageViews: 0, ctaClicks: 0, signups: 0, conversionRate: 0 });
      }
    }

    const variants = Array.from(variantMap.values()).sort((a, b) => a.variant.localeCompare(b.variant));

    return {
      variants,
      total: {
        pageViews: variants.reduce((sum, v) => sum + v.pageViews, 0),
        ctaClicks: variants.reduce((sum, v) => sum + v.ctaClicks, 0),
        signups: variants.reduce((sum, v) => sum + v.signups, 0),
      },
      generatedAt: new Date().toISOString(),
    };
  }

  // ── New aggregation queries ──────────────────────────────────────────────

  getOverview(): OverviewStats {
    const row = this.db
      .prepare(
        `SELECT
           COUNT(CASE WHEN event_type = 'page_view'      THEN 1 END) AS total_visits,
           COUNT(CASE WHEN event_type = 'signup_attempt' THEN 1 END) AS demo_requests,
           COUNT(CASE WHEN event_type = 'signup_success' THEN 1 END) AS qualified_leads
         FROM events`,
      )
      .get() as {
        total_visits: number;
        demo_requests: number;
        qualified_leads: number;
      };

    const conversionRate =
      row.total_visits > 0
        ? Math.round((row.qualified_leads / row.total_visits) * 10000) / 100
        : 0;

    return {
      totalVisits: row.total_visits,
      demoRequests: row.demo_requests,
      qualifiedLeads: row.qualified_leads,
      conversionRate,
    };
  }

  getVariantComparison(): VariantComparisonRow[] {
    const rows = this.db
      .prepare(
        `SELECT
           variant,
           COUNT(CASE WHEN event_type = 'page_view'      THEN 1 END) AS visits,
           COUNT(CASE WHEN event_type = 'signup_success' THEN 1 END) AS signups,
           COUNT(CASE WHEN event_type LIKE 'cta_%'       THEN 1 END) AS cta_clicks
         FROM events
         GROUP BY variant
         ORDER BY variant`,
      )
      .all() as { variant: string; visits: number; signups: number; cta_clicks: number }[];

    return ['A', 'B'].map((v) => {
      const r = rows.find((x) => x.variant === v);
      const visits = r?.visits ?? 0;
      const signups = r?.signups ?? 0;
      return {
        variant: v,
        visits,
        signups,
        conversionPct: visits > 0 ? Math.round((signups / visits) * 10000) / 100 : 0,
        ctaClicks: r?.cta_clicks ?? 0,
      };
    });
  }

  getEventCounts(): EventCountRow[] {
    const rows = this.db
      .prepare(
        `SELECT event_type, COUNT(*) AS cnt
         FROM events
         GROUP BY event_type
         ORDER BY cnt DESC`,
      )
      .all() as CountRow[];

    return rows.map((r) => ({ eventType: r.event_type, count: r.cnt }));
  }

  getTestimonialCounts(): TestimonialCountRow[] {
    const rows = this.db
      .prepare(
        `SELECT event_type, COUNT(*) AS cnt
         FROM events
         WHERE event_type LIKE 'testimonial_%'
         GROUP BY event_type
         ORDER BY event_type ASC`,
      )
      .all() as CountRow[];

    return rows.map((r) => ({ testimonial: r.event_type, clicks: r.cnt }));
  }

  // ── Comprehensive dashboard aggregation ──────────────────────────────────

  getDashboardData(): DashboardData {
    // 1. Overview per variant: unique visitors, unique converted visitors, total signup events
    const overviewRows = this.db
      .prepare(
        `SELECT
           variant,
           COUNT(DISTINCT CASE WHEN event_type = 'page_view' THEN visitor_id END) AS visitors,
           COUNT(DISTINCT CASE WHEN event_type IN ('signup_top_success','signup_bottom_success') THEN visitor_id END) AS converted_visitors,
           COUNT(CASE WHEN event_type IN ('signup_top_success','signup_bottom_success') THEN 1 END) AS signup_events
         FROM events
         GROUP BY variant`,
      )
      .all() as { variant: string; visitors: number; converted_visitors: number; signup_events: number }[];

    const overview: Record<string, VariantOverview> = {};
    for (const v of ['A', 'B']) {
      const r = overviewRows.find((x) => x.variant === v);
      const visitors = r?.visitors ?? 0;
      const convertedVisitors = r?.converted_visitors ?? 0;
      const signupEvents = r?.signup_events ?? 0;
      overview[v] = {
        visitors,
        convertedVisitors,
        conversionRate: visitors > 0 ? Math.round((convertedVisitors / visitors) * 10000) / 100 : 0,
        signupEvents,
      };
    }

    // 2. CTA performance per variant
    const ctaRows = this.db
      .prepare(
        `SELECT variant, event_type, COUNT(*) AS cnt
         FROM events
         WHERE event_type IN ('signup_top_success','signup_bottom_success')
         GROUP BY variant, event_type`,
      )
      .all() as { variant: string; event_type: string; cnt: number }[];

    const ctaPerformance: { A: Record<string, number>; B: Record<string, number> } = { A: {}, B: {} };
    for (const r of ctaRows) {
      const v = r.variant as 'A' | 'B';
      ctaPerformance[v][r.event_type] = r.cnt;
    }

    // 3. Testimonial engagement — merge old testimonial_read_full_N + new testimonial_open
    const testimonialRows = this.db
      .prepare(
        `SELECT variant, review_id, SUM(cnt) AS cnt FROM (
           SELECT variant, json_extract(metadata, '$.reviewId') AS review_id, COUNT(*) AS cnt
           FROM events WHERE event_type = 'testimonial_open' AND json_extract(metadata, '$.reviewId') IS NOT NULL
           GROUP BY variant, review_id
           UNION ALL
           SELECT variant, REPLACE(event_type, 'testimonial_read_full_', '') AS review_id, COUNT(*) AS cnt
           FROM events WHERE event_type LIKE 'testimonial_read_full_%'
           GROUP BY variant, review_id
         ) GROUP BY variant, review_id`,
      )
      .all() as { variant: string; review_id: string; cnt: number }[];

    const testimonials: { A: Record<string, number>; B: Record<string, number> } = { A: {}, B: {} };
    for (const r of testimonialRows) {
      const v = r.variant as 'A' | 'B';
      testimonials[v][String(r.review_id)] = r.cnt;
    }

    // 4. Carousel usage per variant
    const carouselRows = this.db
      .prepare(
        `SELECT variant, event_type, COUNT(*) AS cnt
         FROM events
         WHERE event_type IN ('testimonial_carousel_left','testimonial_carousel_right')
         GROUP BY variant, event_type`,
      )
      .all() as { variant: string; event_type: string; cnt: number }[];

    const carousel = {
      A: { left: 0, right: 0 },
      B: { left: 0, right: 0 },
    };
    for (const r of carouselRows) {
      const v = r.variant as 'A' | 'B';
      if (r.event_type === 'testimonial_carousel_left') carousel[v].left = r.cnt;
      else carousel[v].right = r.cnt;
    }

    // 5. Emails collected per variant (each successful signup = 1 unique email, duplicates blocked at DB)
    const emailsCollected = {
      A: overview['A']?.signupEvents ?? 0,
      B: overview['B']?.signupEvents ?? 0,
    };

    return {
      overview: overview as DashboardData['overview'],
      ctaPerformance,
      testimonials,
      carousel,
      emailsCollected,
      generatedAt: new Date().toISOString(),
    };
  }

  deleteAllEvents(): void {
    this.db.exec('DELETE FROM events');
    this.db.pragma('vacuum');
  }
}
