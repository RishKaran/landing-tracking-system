import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { AssignmentRepository } from './repositories/assignment.repository';
import { AssignmentService } from './services/assignment.service';
import { AssignmentController } from './controllers/assignment.controller';
import { createRouter } from './routes';
import { logger } from './utils/logger';

const app = express();

app.use(helmet());
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'OPTIONS'] }));
app.use(express.json({ limit: '10kb' }));

app.use(
  rateLimit({
    windowMs: 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests' },
  }),
);

const repo = new AssignmentRepository(env.DATA_DIR);
const service = new AssignmentService(repo);
const controller = new AssignmentController(service);

app.use('/', createRouter(controller));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'ab-assignment-service', timestamp: new Date().toISOString() });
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
  logger.info('AB Assignment Service started', { port, env: env.NODE_ENV });
});

export default app;
