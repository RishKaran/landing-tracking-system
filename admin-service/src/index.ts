import path from 'path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from './config/env';
import { FlagsRepository } from './repositories/flags.repository';
import { SignupsRepository } from './repositories/signups.repository';
import { FlagsService } from './services/flags.service';
import { AbService } from './services/ab.service';
import { MetricsClientService } from './services/metrics.service';
import { FlagsController } from './controllers/flags.controller';
import { DashboardController } from './controllers/dashboard.controller';
import { createRouter } from './routes';
import { logger } from './utils/logger';

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://fonts.googleapis.com'],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", 'https://cdn.tailwindcss.com'],
      },
    },
  }),
);
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'] }));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests' },
  }),
);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

const flagsRepo = new FlagsRepository(env.DATA_DIR);
const signupsRepo = new SignupsRepository(env.DATA_DIR);
const flagsService = new FlagsService(flagsRepo);
const abService = new AbService();
const metricsService = new MetricsClientService();

const flagsController = new FlagsController(flagsService);
const dashboardController = new DashboardController(flagsService, abService, metricsService);

app.use('/', createRouter(dashboardController, flagsController));

// ── Lead capture (persistent, deduplicated) ─────────────────────────────────

const leadBodySchema = z.object({
  email: z.string().email(),
  variant: z.enum(['A', 'B']).optional().default('A'),
});

// POST /api/lead  — called by landing-service when visitor requests a demo
app.post('/api/lead', (req, res) => {
  const parsed = leadBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid email' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const variant = parsed.data.variant;
  const isNew = signupsRepo.insertIfNew(email, variant);

  if (isNew) {
    logger.info('New lead captured', { email, variant });
    res.status(201).json({ success: true });
  } else {
    logger.info('Duplicate signup attempt blocked', { email });
    res.status(409).json({ error: 'already_registered' });
  }
});

// ── Health + catch-all ──────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'admin-service', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', { err });
  res.status(500).json({ error: 'Internal server error' });
});

const port = parseInt(env.PORT, 10);
app.listen(port, '0.0.0.0', () => {
  logger.info('Admin Service started', { port, env: env.NODE_ENV });
});

export default app;
