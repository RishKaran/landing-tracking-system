import axios, { AxiosInstance } from 'axios';
import axiosRetry from 'axios-retry';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface FeatureFlags {
  experimentEnabled: boolean;
  showFeaturesSection: boolean;
  testimonialOrder: number[];
}

const SAFE_DEFAULTS: FeatureFlags = {
  experimentEnabled: true,
  showFeaturesSection: true,
  testimonialOrder: [1, 2, 3, 4, 5],
};

export class FlagsService {
  private readonly client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.ADMIN_SERVICE_URL,
      timeout: 3000,
    });

    axiosRetry(this.client, {
      retries: 2,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => axiosRetry.isNetworkOrIdempotentRequestError(error),
    });
  }

  async getFlags(): Promise<FeatureFlags> {
    try {
      const response = await this.client.get<FeatureFlags>('/flags');
      return response.data;
    } catch (error) {
      logger.warn('Flags service call failed — using safe defaults', { error });
      return { ...SAFE_DEFAULTS };
    }
  }
}

export const flagsService = new FlagsService();
