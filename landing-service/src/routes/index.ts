import { Router } from 'express';
import { LandingController } from '../controllers/landing.controller';

export function createRouter(controller: LandingController): Router {
  const router = Router();

  router.get('/',        controller.renderPage);
  router.post('/track',  controller.trackEvent);
  router.post('/signup', controller.signup);

  return router;
}
