import { Router } from 'express';
import { AssignmentController } from '../controllers/assignment.controller';

export function createRouter(controller: AssignmentController): Router {
  const router = Router();

  router.get('/assign', controller.assign);
  router.get('/config', controller.getConfig);
  router.put('/config', controller.updateConfig);
  router.get('/config/testimonials', controller.getTestimonialOrder);
  router.post('/config/testimonials', controller.updateTestimonialOrder);

  return router;
}
