import { Request, Response } from 'express';
import { FlagsService } from '../services/flags.service';
import { AbService } from '../services/ab.service';
import { MetricsClientService } from '../services/metrics.service';
import { logger } from '../utils/logger';
import { AbConfig, FeatureFlags } from '../models/types';

const DEFAULT_FLAGS: FeatureFlags = {
  experimentEnabled: false,
  showFeaturesSection: true,
  testimonialOrder: [1, 2, 3, 4, 5],
};

const DEFAULT_AB_CONFIG: AbConfig = {
  experimentEnabled: false,
  trafficSplitPercentage: 50,
};

export class DashboardController {
  constructor(
    private readonly flagsService: FlagsService,
    private readonly abService: AbService,
    private readonly metricsService: MetricsClientService,
  ) {}

  render = async (req: Request, res: Response): Promise<void> => {
    const message = typeof req.query['message'] === 'string' ? req.query['message'] : null;
    const messageType = typeof req.query['type'] === 'string' ? req.query['type'] : 'success';

    const [flagsResult, abConfigResult, testimonialOrderResult] = await Promise.allSettled([
      Promise.resolve(this.flagsService.getFlags()),
      this.abService.getConfig(),
      this.abService.getTestimonialOrder(),
    ]);

    const flags = flagsResult.status === 'fulfilled' ? flagsResult.value : DEFAULT_FLAGS;
    const abConfig = abConfigResult.status === 'fulfilled' ? abConfigResult.value : DEFAULT_AB_CONFIG;

    // A/B service is the source of truth for testimonial order
    if (testimonialOrderResult.status === 'fulfilled') {
      flags.testimonialOrder = testimonialOrderResult.value;
    }

    if (abConfigResult.status === 'rejected') {
      logger.warn('Failed to fetch AB config for dashboard', { error: abConfigResult.reason });
    }

    res.render('admin', { flags, abConfig, message, messageType });
  };

  getDashboardDataJson = async (_req: Request, res: Response): Promise<void> => {
    try {
      const data = await this.metricsService.getDashboardData();
      res.json(data);
    } catch (error) {
      logger.error('Failed to fetch dashboard data', { error });
      res.status(500).json({ error: 'Failed to fetch dashboard data' });
    }
  };

  resetStatsJson = async (_req: Request, res: Response): Promise<void> => {
    try {
      await this.metricsService.resetStats();
      res.json({ success: true, message: 'Analytics data cleared' });
    } catch (error) {
      logger.error('Failed to reset analytics data', { error });
      res.status(500).json({ error: 'Failed to reset analytics data' });
    }
  };

  getTestimonialOrder = async (_req: Request, res: Response): Promise<void> => {
    try {
      const order = await this.abService.getTestimonialOrder();
      res.json({ order });
    } catch (error) {
      logger.error('Failed to fetch testimonial order', { error });
      res.status(500).json({ error: 'Failed to fetch testimonial order' });
    }
  };

  updateTestimonialOrder = async (req: Request, res: Response): Promise<void> => {
    try {
      const order = await this.abService.updateTestimonialOrder(req.body.order);
      res.json({ order });
    } catch (error) {
      logger.error('Failed to update testimonial order', { error });
      res.status(500).json({ error: 'Failed to update testimonial order' });
    }
  };

  updateAbConfig = async (req: Request, res: Response): Promise<void> => {
    const raw = req.body['trafficSplitPercentage'];
    const split = parseInt(typeof raw === 'string' ? raw : String(raw), 10);

    if (isNaN(split) || split < 0 || split > 100) {
      res.redirect('/?message=Traffic+split+must+be+between+0+and+100&type=error');
      return;
    }

    try {
      await this.abService.updateConfig({ trafficSplitPercentage: split });
      res.redirect('/?message=A%2FB+experiment+configuration+updated&type=success');
    } catch (error) {
      logger.error('Failed to update AB experiment config', { error });
      res.redirect('/?message=Failed+to+update+AB+experiment+config&type=error');
    }
  };
}
