import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { Variant } from './ab.service';

export type EventType =
  | 'page_view' | 'cta_click' | 'signup_submit'
  | 'signup_attempt' | 'signup_success'
  | 'cta_get_started'
  | 'testimonial_read_full_1' | 'testimonial_read_full_2' | 'testimonial_read_full_3'
  | 'testimonial_read_full_4' | 'testimonial_read_full_5'
  | 'signup_top_success' | 'signup_bottom_success'
  | 'testimonial_open'
  | 'testimonial_carousel_left' | 'testimonial_carousel_right';

interface TrackingPayload {
  visitorId: string;
  variant: Variant;
  eventType: EventType;
  metadata?: Record<string, unknown>;
}

export class MetricsService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.METRICS_SERVICE_URL,
      timeout: 3000,
    });

    axiosRetry(this.client, {
      retries: 2,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => axiosRetry.isNetworkOrIdempotentRequestError(error),
    });
  }

  async recordEvent(payload: TrackingPayload): Promise<void> {
    try {
      await this.client.post('/events', payload);
      logger.debug('Event forwarded to metrics service', { eventType: payload.eventType, variant: payload.variant });
    } catch (error) {
      // Event tracking is non-critical — log and continue
      logger.warn('Failed to send event to metrics service', { error, eventType: payload.eventType });
    }
  }
}

export const metricsService = new MetricsService();
