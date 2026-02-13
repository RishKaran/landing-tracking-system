import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export type Variant = 'A' | 'B';

interface AssignmentResponse {
  variant: Variant;
  visitorId: string;
}

export class AbService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.AB_SERVICE_URL,
      timeout: 3000,
    });

    axiosRetry(this.client, {
      retries: 2,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => axiosRetry.isNetworkOrIdempotentRequestError(error),
    });
  }

  async getAssignment(visitorId: string): Promise<AssignmentResponse> {
    try {
      const response = await this.client.get<AssignmentResponse>('/assign', {
        params: { visitorId },
      });
      logger.debug('AB assignment received', { visitorId, variant: response.data.variant });
      return response.data;
    } catch (error) {
      logger.warn('AB assignment call failed — defaulting to variant A', { error, visitorId });
      return { variant: 'A', visitorId };
    }
  }

  async getTestimonialOrder(): Promise<number[]> {
    try {
      const response = await this.client.get<{ order: number[] }>('/config/testimonials');
      return response.data.order;
    } catch (error) {
      logger.warn('Testimonial order fetch failed — using default', { error });
      return [1, 2, 3, 4, 5];
    }
  }
}

export const abService = new AbService();
