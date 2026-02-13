import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { FlagsController } from '../controllers/flags.controller';

export function createRouter(dashboard: DashboardController, flags: FlagsController): Router {
  const router = Router();

  // HTML dashboard
  router.get('/', dashboard.render);

  // JSON API for client-side dashboard fetch
  router.get('/api/stats/dashboard', dashboard.getDashboardDataJson);
  router.delete('/api/stats/reset', dashboard.resetStatsJson);

  // Feature flags — JSON API
  router.get('/flags', flags.getFlags);
  router.put('/flags', flags.updateFlagsJson);

  // Feature flags — HTML form submission from dashboard
  router.post('/flags', flags.updateFlagsForm);

  // AB experiment config — HTML form submission from dashboard
  router.post('/config/ab', dashboard.updateAbConfig);

  // Testimonial order — JSON API (source of truth: A/B service)
  router.get('/api/testimonial-order', dashboard.getTestimonialOrder);
  router.post('/api/testimonial-order', dashboard.updateTestimonialOrder);

  return router;
}
