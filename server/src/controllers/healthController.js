import { getDatabaseStatus } from '../config/db.js';

export function getHealth(_req, res) {
  const db = getDatabaseStatus();
  const isHealthy = db.readyState === 1;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: {
      service: 'opspulse-api',
      status: isHealthy ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      database: db,
    },
  });
}
