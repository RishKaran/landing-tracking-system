import { Router } from 'express';
import { MetricsController } from '../controllers/metrics.controller';

export function createRouter(controller: MetricsController): Router {
  const router = Router();

  router.post('/events', controller.recordEvent);
  router.get('/stats', controller.getStats);

  return router;
}
