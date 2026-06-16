/**
 * Dashboard API Routes
 *
 * GET /api/status        — All monitors status
 * GET /api/status/:url   — Single monitor status
 * GET /api/incidents     — All incidents across all monitors
 * GET /api/summary       — Aggregated summary stats
 */

import { Router, Request, Response } from 'express';
import type { MonitorStatus } from '../types';

type StatusProvider = () => Record<string, MonitorStatus>;

export function createRoutes(getStatus: StatusProvider): Router {
  const router = Router();

  // ── GET /api/status — All monitors ──────────────────────────
  router.get('/status', (_req: Request, res: Response) => {
    const status = getStatus();
    res.json({
      success:   true,
      count:     Object.keys(status).length,
      timestamp: new Date().toISOString(),
      monitors:  status,
    });
  });

  // ── GET /api/status/:encodedUrl — Single monitor ─────────────
  router.get('/status/:encodedUrl', (req: Request, res: Response) => {
    const url = decodeURIComponent(req.params.encodedUrl);
    const status = getStatus();

    if (!status[url]) {
      return res.status(404).json({
        success: false,
        error:   `No monitor found for: ${url}`,
      });
    }

    return res.json({
      success:   true,
      timestamp: new Date().toISOString(),
      monitor:   status[url],
    });
  });

  // ── GET /api/incidents — All incidents ───────────────────────
  router.get('/incidents', (_req: Request, res: Response) => {
    const status = getStatus();
    const allIncidents = Object.entries(status).flatMap(([url, mon]) =>
      mon.incidents.map((inc) => ({ ...inc, url })),
    );

    // Sort by startedAt descending (most recent first)
    allIncidents.sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );

    res.json({
      success:   true,
      count:     allIncidents.length,
      timestamp: new Date().toISOString(),
      incidents: allIncidents,
    });
  });

  // ── GET /api/summary — Aggregated stats ──────────────────────
  router.get('/summary', (_req: Request, res: Response) => {
    const status = getStatus();
    const monitors = Object.values(status);

    const totalMonitors  = monitors.length;
    const upMonitors     = monitors.filter((m) => m.state === 'up').length;
    const downMonitors   = monitors.filter((m) => m.state === 'down').length;
    const unknownMonitors = monitors.filter((m) => m.state === 'unknown').length;

    const avgUptime =
      monitors.length > 0
        ? (
            monitors.reduce((sum, m) => sum + parseFloat(m.uptime), 0) / monitors.length
          ).toFixed(3)
        : '100.000';

    const totalIncidents = monitors.reduce((sum, m) => sum + m.incidents.length, 0);
    const openIncidents  = monitors.reduce(
      (sum, m) => sum + m.incidents.filter((i) => !i.endedAt).length,
      0,
    );

    res.json({
      success:   true,
      timestamp: new Date().toISOString(),
      summary: {
        totalMonitors,
        upMonitors,
        downMonitors,
        unknownMonitors,
        avgUptime,
        totalIncidents,
        openIncidents,
        overallHealth: downMonitors === 0 ? 'green' : downMonitors < totalMonitors ? 'yellow' : 'red',
      },
    });
  });

  return router;
}
