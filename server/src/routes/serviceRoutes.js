import { Router } from 'express';
import {
  createService,
  deleteService,
  getServiceById,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { validateBody } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validators/serviceValidator.js';

export const serviceRouter = Router();

serviceRouter.route('/').get(listServices).post(validateBody(createServiceSchema), createService);

serviceRouter
  .route('/:id')
  .get(getServiceById)
  .patch(validateBody(updateServiceSchema), updateService)
  .delete(deleteService);
