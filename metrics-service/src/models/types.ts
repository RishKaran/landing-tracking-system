export type Variant = 'A' | 'B';
export type EventType = string; // open — validated at controller layer

export interface TrackingEvent {
  visitorId: string;
  variant: Variant;
  eventType: EventType;
  metadata?: Record<string, unknown>;
}

export interface VariantStats {
  variant: Variant;
  pageViews: number;
  ctaClicks: number;
  signups: number;
  conversionRate: number;
}

export interface StatsResponse {
  variants: VariantStats[];
  total: {
    pageViews: number;
    ctaClicks: number;
    signups: number;
  };
  generatedAt: string;
}

// ── New aggregation response types ──────────────────────────────────────────

export interface OverviewStats {
  totalVisits: number;
  demoRequests: number;
  qualifiedLeads: number;
  conversionRate: number;
}

export interface VariantComparisonRow {
  variant: string;
  visits: number;
  signups: number;
  conversionPct: number;
  ctaClicks: number;
}

export interface EventCountRow {
  eventType: string;
  count: number;
}

export interface TestimonialCountRow {
  testimonial: string;
  clicks: number;
}

// ── Comprehensive dashboard response ────────────────────────────────────────

export interface VariantOverview {
  visitors: number;
  convertedVisitors: number;
  conversionRate: number;
  signupEvents: number;
}

export interface CarouselVariant {
  left: number;
  right: number;
}

export interface DashboardData {
  overview: { A: VariantOverview; B: VariantOverview };
  ctaPerformance: { A: Record<string, number>; B: Record<string, number> };
  testimonials: { A: Record<string, number>; B: Record<string, number> };
  carousel: { A: CarouselVariant; B: CarouselVariant };
  emailsCollected: { A: number; B: number };
  generatedAt: string;
}
