import { Request, Response } from 'express';
import { z } from 'zod';
import { MetricsService } from '../services/metrics.service';
import { logger } from '../utils/logger';

const VALID_EVENT_TYPES = [
  // Legacy (keep for backward compat with cached pages)
  'page_view', 'cta_click', 'signup_submit',
  'signup_attempt', 'signup_success',
  'cta_get_started',
  'testimonial_read_full_1', 'testimonial_read_full_2', 'testimonial_read_full_3',
  'testimonial_read_full_4', 'testimonial_read_full_5',
  // Granular signup events
  'signup_top_success', 'signup_bottom_success',
  // Testimonial events
  'testimonial_open',
  'testimonial_carousel_left', 'testimonial_carousel_right',
] as const;

const trackEventSchema = z.object({
  visitorId: z.string().uuid('visitorId must be a valid UUID'),
  variant: z.enum(['A', 'B']),
  eventType: z.string().refine(
    (v: string) => (VALID_EVENT_TYPES as readonly string[]).includes(v),
    { message: `eventType must be one of: ${VALID_EVENT_TYPES.join(', ')}` },
  ),
  metadata: z.record(z.unknown()).optional().default({}),
});

export class MetricsController {
  constructor(private readonly service: MetricsService) {}

  recordEvent = (req: Request, res: Response): void => {
    const parsed = trackEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid event payload', details: parsed.error.format() });
      return;
    }

    try {
      const id = this.service.recordEvent(parsed.data);
      res.status(201).json({ success: true, id });
    } catch (error) {
      logger.error('Failed to record event', { error });
      res.status(500).json({ error: 'Failed to record event' });
    }
  };

  getStats = (_req: Request, res: Response): void => {
    try {
      const stats = this.service.getStats();
      res.json(stats);
    } catch (error) {
      logger.error('Failed to retrieve stats', { error });
      res.status(500).json({ error: 'Failed to retrieve stats' });
    }
  };

  getOverview = (_req: Request, res: Response): void => {
    try {
      const overview = this.service.getOverview();
      res.json(overview);
    } catch (error) {
      logger.error('Failed to retrieve overview stats', { error });
      res.status(500).json({ error: 'Failed to retrieve overview stats' });
    }
  };

  getVariantStats = (_req: Request, res: Response): void => {
    try {
      const variants = this.service.getVariantComparison();
      res.json(variants);
    } catch (error) {
      logger.error('Failed to retrieve variant stats', { error });
      res.status(500).json({ error: 'Failed to retrieve variant stats' });
    }
  };

  getEventCounts = (_req: Request, res: Response): void => {
    try {
      const events = this.service.getEventCounts();
      res.json(events);
    } catch (error) {
      logger.error('Failed to retrieve event counts', { error });
      res.status(500).json({ error: 'Failed to retrieve event counts' });
    }
  };

  getTestimonialCounts = (_req: Request, res: Response): void => {
    try {
      const testimonials = this.service.getTestimonialCounts();
      res.json(testimonials);
    } catch (error) {
      logger.error('Failed to retrieve testimonial counts', { error });
      res.status(500).json({ error: 'Failed to retrieve testimonial counts' });
    }
  };

  getDashboardData = (_req: Request, res: Response): void => {
    try {
      const data = this.service.getDashboardData();
      res.json(data);
    } catch (error) {
      logger.error('Failed to retrieve dashboard data', { error });
      res.status(500).json({ error: 'Failed to retrieve dashboard data' });
    }
  };

  resetStats = (_req: Request, res: Response): void => {
    try {
      this.service.resetAllData();
      res.status(200).json({ success: true, message: 'All analytics data cleared' });
    } catch (error) {
      logger.error('Failed to reset analytics data', { error });
      res.status(500).json({ error: 'Failed to reset analytics data' });
    }
  };
}
