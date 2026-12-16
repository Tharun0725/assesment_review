import { Service } from '../models/Service.js';
import { Incident } from '../models/Incident.js';
import { assertValidObjectId } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listServices = asyncHandler(async (req, res) => {
  const { healthStatus, tier, search } = req.query;
  const filter = {};

  if (healthStatus) filter.healthStatus = healthStatus;
  if (tier) filter.tier = tier;
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { ownerTeam: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [services, openCounts] = await Promise.all([
    Service.find(filter).sort({ tier: 1, name: 1 }).lean(),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$service', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(openCounts.map((entry) => [String(entry._id), entry.count]));
  const enriched = services.map((service) => ({
    ...service,
    openIncidentCount: countMap.get(String(service._id)) || 0,
  }));

  res.json({ success: true, data: enriched });
});

export const getServiceById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Service ID');

  const service = await Service.findById(req.params.id).lean();
  if (!service) {
    throw new AppError('Service not found', 404);
  }

  const recentIncidents = await Incident.find({ service: service._id })
    .sort({ createdAt: -1 })
    .limit(10)
    .select('incidentKey title severity status assignee createdAt')
    .lean();

  res.json({
    success: true,
    data: {
      ...service,
      recentIncidents,
    },
  });
});

export const createService = asyncHandler(async (req, res) => {
  const service = await Service.create(req.validated);
  res.status(201).json({ success: true, data: service });
});

export const updateService = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Service ID');

  const service = await Service.findByIdAndUpdate(req.params.id, req.validated, {
    new: true,
    runValidators: true,
  });

  if (!service) {
    throw new AppError('Service not found', 404);
  }

  res.json({ success: true, data: service });
});

export const deleteService = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Service ID');

  const linkedIncidentsCount = await Incident.countDocuments({ service: req.params.id });
  if (linkedIncidentsCount > 0) {
    throw new AppError(
      `Cannot delete service because ${linkedIncidentsCount} incident(s) reference it`,
      409
    );
  }

  const deleted = await Service.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Service not found', 404);
  }

  res.json({ success: true, data: { deletedId: req.params.id } });
});
