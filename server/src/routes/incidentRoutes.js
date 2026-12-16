import { Router } from 'express';
import {
  addTimelineEntry,
  createIncident,
  deleteIncident,
  getIncidentById,
  getIncidentStats,
  listIncidents,
  toggleChecklistItem,
  updateIncident,
} from '../controllers/incidentController.js';
import { validateBody } from '../middleware/validate.js';
import {
  addTimelineEntrySchema,
  createIncidentSchema,
  toggleChecklistSchema,
  updateIncidentSchema,
} from '../validators/incidentValidator.js';

export const incidentRouter = Router();

incidentRouter.get('/stats', getIncidentStats);

incidentRouter.route('/').get(listIncidents).post(validateBody(createIncidentSchema), createIncident);

incidentRouter
  .route('/:id')
  .get(getIncidentById)
  .patch(validateBody(updateIncidentSchema), updateIncident)
  .delete(deleteIncident);

incidentRouter.post('/:id/timeline', validateBody(addTimelineEntrySchema), addTimelineEntry);
incidentRouter.patch(
  '/:id/checklist/:itemId',
  validateBody(toggleChecklistSchema),
  toggleChecklistItem
);
