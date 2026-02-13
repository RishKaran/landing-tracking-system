import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { MetricsRepository } from './repositories/metrics.repository';
import { MetricsService } from './services/metrics.service';
import { MetricsController } from './controllers/metrics.controller';
import { logger } from './utils/logger';

const app = express();

app.use(helmet());
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'DELETE', 'OPTIONS'] }));
app.use(express.json({ limit: '50kb' }));

// Stricter rate limit on event ingestion to prevent abuse
const eventIngestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Max 100 events per minute per IP.' },
});

// Looser limit for stats reads
const statsReadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests' },
});

const repo = new MetricsRepository(env.DATA_DIR);
const service = new MetricsService(repo);
const controller = new MetricsController(service);

// Apply per-route rate limiters
app.post('/events', eventIngestLimiter, controller.recordEvent);
app.get('/stats', statsReadLimiter, controller.getStats);

// Aggregation endpoints for admin dashboard
app.get('/stats/overview',     statsReadLimiter, controller.getOverview);
app.get('/stats/variants',     statsReadLimiter, controller.getVariantStats);
app.get('/stats/events',       statsReadLimiter, controller.getEventCounts);
app.get('/stats/testimonials', statsReadLimiter, controller.getTestimonialCounts);
app.get('/stats/dashboard',    statsReadLimiter, controller.getDashboardData);
app.delete('/stats/reset',     statsReadLimiter, controller.resetStats);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'metrics-service', timestamp: new Date().toISOString() });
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
  logger.info('Metrics Service started', { port, env: env.NODE_ENV });
});

export default app;
