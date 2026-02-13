import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import axios from 'axios';
import { abService, Variant } from '../services/ab.service';
import { flagsService } from '../services/flags.service';
import { metricsService, EventType } from '../services/metrics.service';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const VISITOR_COOKIE = 'visitor_id';
const COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

const CTA_TEXT = 'Request Free Demo';

const trackEventSchema = z.object({
  eventType: z.enum([
    'page_view', 'cta_click', 'signup_submit',
    'signup_attempt', 'signup_success',
    'cta_get_started',
    'testimonial_read_full_1', 'testimonial_read_full_2', 'testimonial_read_full_3',
    'testimonial_read_full_4', 'testimonial_read_full_5',
    'signup_top_success', 'signup_bottom_success',
    'testimonial_open',
    'testimonial_carousel_left', 'testimonial_carousel_right',
  ]),
  metadata: z.record(z.unknown()).optional().default({}),
});

const signupSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  source: z.enum(['hero', 'bottom']).optional().default('hero'),
});

// ── Helpers ────────────────────────────────────────────────────────────────

async function getVariantForVisitor(visitorId: string): Promise<Variant> {
  const [assignment, flags] = await Promise.all([
    abService.getAssignment(visitorId),
    flagsService.getFlags(),
  ]);
  return flags.experimentEnabled ? assignment.variant : 'A';
}

function getAdminClient() {
  return axios.create({ baseURL: env.ADMIN_SERVICE_URL, timeout: 3000 });
}

// ── Controller ─────────────────────────────────────────────────────────────

export class LandingController {

  // GET /
  renderPage = async (req: Request, res: Response): Promise<void> => {
    try {
      const existingId = req.cookies[VISITOR_COOKIE] as string | undefined;
      const isNew = !existingId;
      const visitorId: string = existingId ?? uuidv4();

      if (isNew) {
        res.cookie(VISITOR_COOKIE, visitorId, {
          maxAge: COOKIE_MAX_AGE_MS,
          httpOnly: true,
          sameSite: 'lax',
        });
        logger.info('New visitor — cookie issued', { visitorId });
      }

      const [assignmentResult, flags, testimonialOrder] = await Promise.all([
        abService.getAssignment(visitorId),
        flagsService.getFlags(),
        abService.getTestimonialOrder(),
      ]);

      // A/B service is the source of truth for testimonial order
      flags.testimonialOrder = testimonialOrder;

      const variant: Variant = flags.experimentEnabled ? assignmentResult.variant : 'A';

      logger.info('Landing page rendered', { visitorId, variant, experimentEnabled: flags.experimentEnabled });

      res.render('landing', { visitorId, variant, flags, ctaText: CTA_TEXT });
    } catch (error) {
      logger.error('Failed to render landing page', { error });
      res.status(500).render('error', { message: 'An error occurred while loading the page. Please try again.' });
    }
  };

  // POST /track  — browser-side event tracking
  trackEvent = async (req: Request, res: Response): Promise<void> => {
    const visitorId = req.cookies[VISITOR_COOKIE] as string | undefined;

    if (!visitorId) {
      res.status(400).json({ error: 'No visitor session found' });
      return;
    }

    const parsed = trackEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid event payload', details: parsed.error.format() });
      return;
    }

    try {
      const variant = await getVariantForVisitor(visitorId);

      await metricsService.recordEvent({
        visitorId,
        variant,
        eventType: parsed.data.eventType as EventType,
        metadata: parsed.data.metadata,
      });

      res.status(201).json({ success: true });
    } catch (error) {
      logger.error('Failed to process tracking event', { error });
      res.status(500).json({ error: 'Failed to record event' });
    }
  };

  // POST /signup  — demo request (email capture only)
  signup = async (req: Request, res: Response): Promise<void> => {
    const visitorId = req.cookies[VISITOR_COOKIE] as string | undefined;

    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.errors[0]?.message ?? 'Please enter a valid email address',
      });
      return;
    }

    const { email, source } = parsed.data;
    const variant = visitorId ? await getVariantForVisitor(visitorId) : 'A';

    if (visitorId) {
      void metricsService.recordEvent({ visitorId, variant, eventType: 'signup_attempt', metadata: { email, source } });
    }

    try {
      const adminClient = getAdminClient();
      await adminClient.post('/api/lead', { email, variant });

      // New lead — track conversion metrics
      if (visitorId) {
        void metricsService.recordEvent({ visitorId, variant, eventType: 'signup_success', metadata: { email } });
        const locationEvent: EventType = source === 'bottom' ? 'signup_bottom_success' : 'signup_top_success';
        void metricsService.recordEvent({ visitorId, variant, eventType: locationEvent, metadata: { email, source } });
      }
      res.status(201).json({ success: true, message: "You're In! Our team will reach out." });
    } catch (error: unknown) {
      // Duplicate email — admin returned 409, do NOT track conversion metrics
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        logger.info('Duplicate signup blocked', { email });
        res.status(409).json({ error: 'already_registered' });
        return;
      }
      logger.error('Lead capture failed', { error, email });
      res.status(500).json({ error: 'Submission failed. Please try again.' });
    }
  };
}
