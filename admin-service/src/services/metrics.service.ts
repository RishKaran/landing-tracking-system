import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import {
  StatsResponse,
  OverviewStats,
  VariantComparisonRow,
  EventCountRow,
  TestimonialCountRow,
  DashboardData,
} from '../models/types';

export class MetricsClientService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.METRICS_SERVICE_URL,
      timeout: 5000,
    });

    axiosRetry(this.client, {
      retries: 2,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => axiosRetry.isNetworkOrIdempotentRequestError(error),
    });
  }

  async getStats(): Promise<StatsResponse> {
    const response = await this.client.get<StatsResponse>('/stats');
    logger.debug('Stats fetched from metrics service');
    return response.data;
  }

  async getOverview(): Promise<OverviewStats> {
    const response = await this.client.get<OverviewStats>('/stats/overview');
    return response.data;
  }

  async getVariantComparison(): Promise<VariantComparisonRow[]> {
    const response = await this.client.get<VariantComparisonRow[]>('/stats/variants');
    return response.data;
  }

  async getEventCounts(): Promise<EventCountRow[]> {
    const response = await this.client.get<EventCountRow[]>('/stats/events');
    return response.data;
  }

  async getTestimonialCounts(): Promise<TestimonialCountRow[]> {
    const response = await this.client.get<TestimonialCountRow[]>('/stats/testimonials');
    return response.data;
  }

  async getDashboardData(): Promise<DashboardData> {
    const response = await this.client.get<DashboardData>('/stats/dashboard');
    return response.data;
  }

  async resetStats(): Promise<void> {
    await this.client.delete('/stats/reset');
    logger.info('Analytics data reset via admin');
  }
}
