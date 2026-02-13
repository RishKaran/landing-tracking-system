import winston from 'winston';
import { env } from '../config/env';

/**
 * Supports both standard winston style: logger.info('msg', { meta })
 * and pino-compatible style:            logger.info({ meta }, 'msg')
 */
const normalize = winston.format((info) => {
  if (typeof info.message !== 'string') {
    const splat = (info as Record<symbol, unknown>)[Symbol.for('splat')] as unknown[] | undefined;
    const label = Array.isArray(splat) && typeof splat[0] === 'string' ? splat[0] : undefined;
    if (typeof info.message === 'object' && info.message !== null) {
      Object.assign(info, info.message);
    }
    info.message = label ?? '(no message)';
  }
  return info;
});

const formats =
  env.NODE_ENV === 'production'
    ? winston.format.combine(normalize(), winston.format.timestamp(), winston.format.errors({ stack: true }), winston.format.json())
    : winston.format.combine(
        normalize(),
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const clean: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(meta)) clean[k] = v;
          const metaStr = Object.keys(clean).length ? ` ${JSON.stringify(clean)}` : '';
          return `${String(timestamp)} [${level}]: ${String(message)}${metaStr}`;
        }),
      );

export const logger = winston.createLogger({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: formats,
  transports: [new winston.transports.Console()],
});
