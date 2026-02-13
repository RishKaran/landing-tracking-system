import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { AbConfig } from '../models/types';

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

  async getConfig(): Promise<AbConfig> {
    const response = await this.client.get<AbConfig>('/config');
    return response.data;
  }

  async updateConfig(updates: Partial<AbConfig>): Promise<AbConfig> {
    const response = await this.client.put<AbConfig>('/config', updates);
    logger.info('AB experiment config updated via admin', { updates });
    return response.data;
  }

  async getTestimonialOrder(): Promise<number[]> {
    const response = await this.client.get<{ order: number[] }>('/config/testimonials');
    return response.data.order;
  }

  async updateTestimonialOrder(order: number[]): Promise<number[]> {
    const response = await this.client.post<{ order: number[] }>('/config/testimonials', { order });
    logger.info('Testimonial order updated via admin', { order });
    return response.data.order;
  }
}
