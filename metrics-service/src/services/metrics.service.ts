import { MetricsRepository } from '../repositories/metrics.repository';
import {
  TrackingEvent,
  StatsResponse,
  OverviewStats,
  VariantComparisonRow,
  EventCountRow,
  TestimonialCountRow,
  DashboardData,
} from '../models/types';
import { logger } from '../utils/logger';

export class MetricsService {
  constructor(private readonly repo: MetricsRepository) {}

  recordEvent(event: TrackingEvent): number {
    const id = this.repo.insertEvent(event);
    logger.info('Event recorded', { id, eventType: event.eventType, variant: event.variant, visitorId: event.visitorId });
    return id;
  }

  getStats(): StatsResponse {
    return this.repo.getStats();
  }

  getOverview(): OverviewStats {
    return this.repo.getOverview();
  }

  getVariantComparison(): VariantComparisonRow[] {
    return this.repo.getVariantComparison();
  }

  getEventCounts(): EventCountRow[] {
    return this.repo.getEventCounts();
  }

  getTestimonialCounts(): TestimonialCountRow[] {
    return this.repo.getTestimonialCounts();
  }

  getDashboardData(): DashboardData {
    return this.repo.getDashboardData();
  }

  resetAllData(): void {
    this.repo.deleteAllEvents();
    logger.info('All analytics data cleared');
  }
}
