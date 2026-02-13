import { Request, Response } from 'express';
import { z } from 'zod';
import { FlagsService } from '../services/flags.service';
import { logger } from '../utils/logger';

const updateFlagsSchema = z.object({
  experimentEnabled: z.boolean().optional(),
  showFeaturesSection: z.boolean().optional(),
  testimonialOrder: z.array(z.number().int().min(1).max(5)).length(5).optional(),
});

export class FlagsController {
  constructor(private readonly service: FlagsService) {}

  getFlags = (_req: Request, res: Response): void => {
    try {
      const flags = this.service.getFlags();
      res.json(flags);
    } catch (error) {
      logger.error('Failed to retrieve flags', { error });
      res.status(500).json({ error: 'Failed to retrieve flags' });
    }
  };

  updateFlagsJson = (req: Request, res: Response): void => {
    const parsed = updateFlagsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid flags payload', details: parsed.error.format() });
      return;
    }

    try {
      const updated = this.service.updateFlags(parsed.data);
      res.json(updated);
    } catch (error) {
      logger.error('Failed to update flags', { error });
      res.status(500).json({ error: 'Failed to update flags' });
    }
  };

  /**
   * Handles HTML form submissions from the admin dashboard.
   * Unchecked checkboxes are absent from the form body, so each toggle
   * defaults to false unless explicitly present with the value 'true'.
   * testimonialOrder comes as 5 hidden inputs: testimonialOrder[0..4]
   */
  updateFlagsForm = (req: Request, res: Response): void => {
    try {
      // Parse testimonial order from form fields t1..t5
      const rawOrder = [
        parseInt(req.body['t1'] as string, 10),
        parseInt(req.body['t2'] as string, 10),
        parseInt(req.body['t3'] as string, 10),
        parseInt(req.body['t4'] as string, 10),
        parseInt(req.body['t5'] as string, 10),
      ];
      const testimonialOrder =
        rawOrder.every((n) => !isNaN(n) && n >= 1 && n <= 5) && new Set(rawOrder).size === 5
          ? rawOrder
          : [1, 2, 3, 4, 5];

      const updates = {
        experimentEnabled: req.body['experimentEnabled'] === 'true',
        showFeaturesSection: req.body['showFeaturesSection'] === 'true',
        testimonialOrder,
      };

      this.service.updateFlags(updates);
      res.redirect('/?message=Feature+flags+updated+successfully&type=success');
    } catch (error) {
      logger.error('Failed to update flags via form', { error });
      res.redirect('/?message=Failed+to+update+feature+flags&type=error');
    }
  };
}
