import { Request, Response } from 'express';
import { z } from 'zod';
import { AssignmentService } from '../services/assignment.service';
import { logger } from '../utils/logger';

const visitorIdSchema = z.string().uuid('visitorId must be a valid UUID');

const testimonialOrderSchema = z.object({
  order: z.array(z.number().int().min(1).max(5)).length(5),
});

const updateConfigSchema = z
  .object({
    experimentEnabled: z.boolean().optional(),
    trafficSplitPercentage: z.number().int().min(0).max(100).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field is required',
  });

export class AssignmentController {
  constructor(private readonly service: AssignmentService) {}

  assign = (req: Request, res: Response): void => {
    const parsed = visitorIdSchema.safeParse(req.query['visitorId']);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid visitorId', details: parsed.error.format() });
      return;
    }

    try {
      const result = this.service.assign(parsed.data);
      res.json({ variant: result.variant, visitorId: parsed.data });
    } catch (error) {
      logger.error('Assignment failed', { error });
      res.status(500).json({ error: 'Assignment failed' });
    }
  };

  getConfig = (_req: Request, res: Response): void => {
    try {
      const config = this.service.getConfig();
      res.json(config);
    } catch (error) {
      logger.error('Failed to retrieve config', { error });
      res.status(500).json({ error: 'Failed to retrieve config' });
    }
  };

  updateConfig = (req: Request, res: Response): void => {
    const parsed = updateConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid config payload', details: parsed.error.format() });
      return;
    }

    try {
      const updated = this.service.updateConfig(parsed.data);
      res.json(updated);
    } catch (error) {
      logger.error('Failed to update config', { error });
      res.status(500).json({ error: 'Failed to update config' });
    }
  };

  getTestimonialOrder = (_req: Request, res: Response): void => {
    try {
      const order = this.service.getTestimonialOrder();
      res.json({ order });
    } catch (error) {
      logger.error('Failed to retrieve testimonial order', { error });
      res.status(500).json({ error: 'Failed to retrieve testimonial order' });
    }
  };

  updateTestimonialOrder = (req: Request, res: Response): void => {
    const parsed = testimonialOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid testimonial order', details: parsed.error.format() });
      return;
    }

    try {
      const order = this.service.updateTestimonialOrder(parsed.data.order);
      res.json({ order });
    } catch (error) {
      logger.error('Failed to update testimonial order', { error });
      res.status(500).json({ error: 'Failed to update testimonial order' });
    }
  };
}
