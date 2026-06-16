/**
 * Dashboard Server — Express-based web dashboard
 *
 * Optional live dashboard for monitoring all sites.
 * Accessible at http://localhost:3001 (configurable port).
 *
 * Features:
 *  - Real-time status page
 *  - Incident history
 *  - Uptime percentage per site
 *  - Basic authentication (optional)
 *  - REST API for status data
 *  - Rate limiting on API routes
 *  - Security headers via helmet
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import http from 'http';
import { createRoutes } from './routes';
import { logger } from '../utils/logger';
import type { DashboardConfig, MonitorStatus } from '../types';

type StatusProvider = () => Record<string, MonitorStatus>;

export async function createDashboard(
  config: DashboardConfig,
  getStatus: StatusProvider,
): Promise<http.Server> {
  const app: Express = express();
  const port = config.port ?? 3001;
  const host = config.host ?? '0.0.0.0';

  // ── Security Middleware ──────────────────────────────────────
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc:  ["'self'"],
        scriptSrc:   ["'self'", "'unsafe-inline'", 'cdn.tailwindcss.com', 'cdn.jsdelivr.net'],
        styleSrc:    ["'self'", "'unsafe-inline'", 'cdn.tailwindcss.com', 'fonts.googleapis.com'],
        fontSrc:     ["'self'", 'fonts.gstatic.com'],
        connectSrc:  ["'self'"],
        imgSrc:      ["'self'", 'data:'],
      },
    },
  }));

  // ── CORS ─────────────────────────────────────────────────────
  const corsOrigins = config.cors ?? ['*'];
  app.use(cors({
    origin:      corsOrigins.includes('*') ? true : corsOrigins,
    credentials: true,
  }));

  // ── Request parsing ──────────────────────────────────────────
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));

  // ── Rate limiting ────────────────────────────────────────────
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,  // 15 minutes
    max:      100,               // max 100 requests per window
    standardHeaders: true,
    legacyHeaders:   false,
  });
  app.use('/api/', limiter);

  // ── Basic Auth ───────────────────────────────────────────────
  if (config.username && config.password) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      // Skip auth for health check
      if (req.path === '/health') return next();

      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith('Basic ')) {
        res.setHeader('WWW-Authenticate', 'Basic realm="uptime-telegram dashboard"');
        return res.status(401).json({ error: 'Authentication required' });
      }

      const base64 = authHeader.slice(6);
      const [username, ...passwordParts] = Buffer.from(base64, 'base64').toString().split(':');
      const password = passwordParts.join(':');

      if (username === config.username && password === config.password) {
        return next();
      }

      res.setHeader('WWW-Authenticate', 'Basic realm="uptime-telegram dashboard"');
      return res.status(401).json({ error: 'Invalid credentials' });
    });
  }

  // ── Static files (dashboard HTML) ────────────────────────────
  const viewsDir = path.join(__dirname, 'views');
  app.use(express.static(viewsDir));

  // ── API Routes ────────────────────────────────────────────────
  app.use('/api', createRoutes(getStatus));

  // ── Main dashboard page ───────────────────────────────────────
  app.get('/', (_req: Request, res: Response) => {
    const indexPath = path.join(viewsDir, 'index.html');
    res.sendFile(indexPath);
  });

  // ── Health check ──────────────────────────────────────────────
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  // ── 404 Handler ───────────────────────────────────────────────
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // ── Error Handler ─────────────────────────────────────────────
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(`Dashboard error: ${err.message}`);
    res.status(500).json({ error: 'Internal server error' });
  });

  // ── Start server ──────────────────────────────────────────────
  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      logger.info(`📊 Dashboard running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
      resolve(server);
    });

    server.on('error', (err) => {
      if ((err as NodeJS.ErrnoException).code === 'EADDRINUSE') {
        logger.error(`Dashboard port ${port} is already in use. Choose a different port.`);
      }
      reject(err);
    });
  });
}
