import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/healthRoutes.js';
import { incidentRouter } from './routes/incidentRoutes.js';
import { serviceRouter } from './routes/serviceRoutes.js';

export function createApp({ clientOrigin = 'http://localhost:5173', enableLogging = true } = {}) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: clientOrigin.split(',').map((origin) => origin.trim()),
    })
  );
  app.use(express.json({ limit: '100kb' }));

  if (enableLogging && process.env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.use('/api/health', healthRouter);
  app.use('/api/services', serviceRouter);
  app.use('/api/incidents', incidentRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
