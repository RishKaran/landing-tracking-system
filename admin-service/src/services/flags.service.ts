import { FlagsRepository } from '../repositories/flags.repository';
import { FeatureFlags } from '../models/types';
import { logger } from '../utils/logger';

export class FlagsService {
  constructor(private readonly repo: FlagsRepository) {}

  getFlags(): FeatureFlags {
    return this.repo.getFlags();
  }

  updateFlags(updates: Partial<FeatureFlags>): FeatureFlags {
    this.repo.updateFlags(updates);
    const updated = this.repo.getFlags();
    logger.info('Feature flags updated', { updated });
    return updated;
  }
}
