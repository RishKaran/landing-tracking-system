import path from 'path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { LandingController } from './controllers/landing.controller';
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

app.use(cors({ origin: false }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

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

const controller = new LandingController();

app.use('/', createRouter(controller));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'landing-service', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).render('error', { message: 'Page not found' });
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error', { err });
  res.status(500).render('error', { message: 'An unexpected error occurred' });
});

const port = parseInt(env.PORT, 10);
app.listen(port, '0.0.0.0', () => {
  logger.info('Landing Service started', { port, env: env.NODE_ENV });
});

export default app;
