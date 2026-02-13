import crypto from 'crypto';
import { AssignmentRepository } from '../repositories/assignment.repository';
import { ExperimentConfig, Variant } from '../models/types';
import { logger } from '../utils/logger';

export class AssignmentService {
  constructor(private readonly repo: AssignmentRepository) {}

  assign(visitorId: string): { variant: Variant; experimentEnabled: boolean } {
    const config = this.repo.getConfig();

    if (!config.experimentEnabled) {
      logger.debug('Experiment disabled — returning default variant A', { visitorId });
      return { variant: 'A', experimentEnabled: false };
    }

    const existing = this.repo.findAssignment(visitorId);
    if (existing) {
      logger.debug('Returning existing assignment', { visitorId, variant: existing.variant });
      return { variant: existing.variant, experimentEnabled: true };
    }

    const variant = this.computeVariant(visitorId, config.trafficSplitPercentage);
    this.repo.saveAssignment(visitorId, variant);
    logger.info('New visitor assigned to variant', { visitorId, variant });

    return { variant, experimentEnabled: true };
  }

  getConfig(): ExperimentConfig {
    return this.repo.getConfig();
  }

  updateConfig(updates: Partial<ExperimentConfig>): ExperimentConfig {
    this.repo.updateConfig(updates);
    const updated = this.repo.getConfig();
    logger.info('Experiment config updated', { updated });
    return updated;
  }

  /**
   * Deterministic hash-based assignment.
   * SHA-256 of visitorId yields a uniform distribution.
   * The first 8 hex chars map to [0, 0xFFFFFFFF]; normalized to [0, 100].
   * Visitors below trafficSplitPercentage go to Variant A, rest to B.
   */
  getTestimonialOrder(): number[] {
    return this.repo.getTestimonialOrder();
  }

  updateTestimonialOrder(order: number[]): number[] {
    this.repo.updateTestimonialOrder(order);
    logger.info('Testimonial order updated', { order });
    return this.repo.getTestimonialOrder();
  }

  private computeVariant(visitorId: string, splitPercentage: number): Variant {
    const hash = crypto.createHash('sha256').update(visitorId).digest('hex');
    const value = (parseInt(hash.slice(0, 8), 16) / 0xffffffff) * 100;
    return value < splitPercentage ? 'A' : 'B';
  }
}
