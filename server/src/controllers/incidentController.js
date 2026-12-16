import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { getNextSequence } from '../models/Counter.js';
import { assertValidObjectId } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const getIncidentStats = asyncHandler(async (_req, res) => {
  const [statusCounts, severityCounts, mttrStats, serviceHealthCounts] = await Promise.all([
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
      {
        $project: {
          resolutionMinutes: {
            $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60],
          },
        },
      },
      { $group: { _id: null, avgMinutes: { $avg: '$resolutionMinutes' } } },
    ]),
    Service.aggregate([{ $group: { _id: '$healthStatus', count: { $sum: 1 } } }]),
  ]);

  const byStatus = { open: 0, investigating: 0, mitigated: 0, resolved: 0 };
  for (const row of statusCounts) {
    byStatus[row._id] = row.count;
  }

  const activeBySeverity = { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 };
  for (const row of severityCounts) {
    activeBySeverity[row._id] = row.count;
  }

  const servicesByHealth = { healthy: 0, degraded: 0, outage: 0 };
  for (const row of serviceHealthCounts) {
    servicesByHealth[row._id] = row.count;
  }

  const totalIncidents = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  const activeIncidents = totalIncidents - byStatus.resolved;
  const criticalActive = activeBySeverity.SEV1 + activeBySeverity.SEV2;
  const totalServices = Object.values(servicesByHealth).reduce((sum, n) => sum + n, 0);
  const impactedServices = servicesByHealth.degraded + servicesByHealth.outage;

  res.json({
    success: true,
    data: {
      totalIncidents,
      activeIncidents,
      criticalActive,
      resolvedCount: byStatus.resolved,
      avgResolutionMinutes: mttrStats[0] ? Math.round(mttrStats[0].avgMinutes) : 0,
      byStatus,
      activeBySeverity,
      totalServices,
      impactedServices,
      servicesByHealth,
    },
  });
});

export const listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, serviceId, search } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (serviceId) {
    assertValidObjectId(serviceId, 'Service ID');
    filter.service = serviceId;
  }

  if (search && String(search).trim()) {
    const pattern = escapeRegex(String(search).trim());
    filter.$or = [
      { title: { $regex: pattern, $options: 'i' } },
      { incidentKey: { $regex: pattern, $options: 'i' } },
      { assignee: { $regex: pattern, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .populate('service', 'name ownerTeam tier healthStatus environment')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Incident ID');

  const incident = await Incident.findById(req.params.id)
    .populate('service', 'name ownerTeam tier healthStatus environment repoUrl')
    .lean();

  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  res.json({ success: true, data: incident });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, serviceId, severity, assignee, reportedBy } = req.validated;
  assertValidObjectId(serviceId, 'Service ID');

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new AppError('Referenced service not found', 404);
  }

  const seq = await getNextSequence('incident');
  const incidentKey = `INC-${seq}`;

  const runbookChecklist = service.runbookSteps.map((step) => ({
    title: step.title,
    command: step.command,
    expectedOutcome: step.expectedOutcome,
    completed: false,
    completedAt: null,
  }));

  const incident = await Incident.create({
    incidentKey,
    title,
    description,
    service: service._id,
    severity,
    assignee: assignee || 'Unassigned',
    runbookChecklist,
    timeline: [
      {
        author: reportedBy || 'On-Call Engineer',
        message: `Incident ${incidentKey} declared (${severity}) for ${service.name}.`,
        type: 'status_change',
      },
    ],
  });

  const populated = await incident.populate('service', 'name ownerTeam tier healthStatus environment');
  res.status(201).json({ success: true, data: populated });
});

export const updateIncident = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Incident ID');

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const { actor = 'On-Call Engineer', ...updates } = req.validated;
  const previousStatus = incident.status;

  if (updates.title !== undefined) incident.title = updates.title;
  if (updates.description !== undefined) incident.description = updates.description;
  if (updates.severity !== undefined) incident.severity = updates.severity;
  if (updates.assignee !== undefined) incident.assignee = updates.assignee;
  if (updates.rootCause !== undefined) incident.rootCause = updates.rootCause;

  if (updates.status !== undefined && updates.status !== previousStatus) {
    incident.status = updates.status;
    incident.resolvedAt = updates.status === 'resolved' ? new Date() : null;
    incident.timeline.push({
      author: actor,
      message: `Status changed from ${previousStatus} to ${updates.status}.`,
      type: 'status_change',
    });
  }

  await incident.save();
  const populated = await incident.populate('service', 'name ownerTeam tier healthStatus environment');
  res.json({ success: true, data: populated });
});

export const addTimelineEntry = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Incident ID');

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  incident.timeline.push({
    author: req.validated.author,
    message: req.validated.message,
    type: 'note',
  });

  await incident.save();
  const populated = await incident.populate('service', 'name ownerTeam tier healthStatus environment');
  res.status(201).json({ success: true, data: populated });
});

export const toggleChecklistItem = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Incident ID');
  assertValidObjectId(req.params.itemId, 'Checklist item ID');

  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404);
  }

  const item = incident.runbookChecklist.id(req.params.itemId);
  if (!item) {
    throw new AppError('Runbook checklist item not found', 404);
  }

  item.completed = req.validated.completed;
  item.completedAt = req.validated.completed ? new Date() : null;

  incident.timeline.push({
    author: req.validated.actor,
    message: `${req.validated.completed ? 'Completed' : 'Reopened'} runbook step: "${item.title}".`,
    type: 'runbook',
  });

  await incident.save();
  const populated = await incident.populate('service', 'name ownerTeam tier healthStatus environment');
  res.json({ success: true, data: populated });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Incident ID');

  const deleted = await Incident.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError('Incident not found', 404);
  }

  res.json({ success: true, data: { deletedId: req.params.id } });
});
