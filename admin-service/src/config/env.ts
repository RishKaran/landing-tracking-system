import { z } from 'zod';

const envSchema = z.object({
  PORT: z.string().default('3001'),
  DATA_DIR: z.string().default('./data'),
  AB_SERVICE_URL: z.string().default('http://localhost:3002'),
  METRICS_SERVICE_URL: z.string().default('http://localhost:3003'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const env = parsed.data;
