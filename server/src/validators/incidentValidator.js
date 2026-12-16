import { z } from 'zod';

export const createIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(120, 'Title cannot exceed 120 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  serviceId: z.string().trim().min(1, 'Affected service is required'),
  severity: z.enum(['SEV1', 'SEV2', 'SEV3', 'SEV4']),
  assignee: z.string().trim().max(80).optional().default('Unassigned'),
  reportedBy: z.string().trim().max(80).optional().default('On-Call Engineer'),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(120).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    severity: z.enum(['SEV1', 'SEV2', 'SEV3', 'SEV4']).optional(),
    status: z.enum(['open', 'investigating', 'mitigated', 'resolved']).optional(),
    assignee: z.string().trim().min(1).max(80).optional(),
    rootCause: z.string().trim().max(1000).optional(),
    actor: z.string().trim().max(80).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'At least one field must be provided for update');

export const addTimelineEntrySchema = z.object({
  author: z.string().trim().min(1).max(80).optional().default('On-Call Engineer'),
  message: z
    .string()
    .trim()
    .min(2, 'Timeline message must be at least 2 characters')
    .max(600, 'Timeline message cannot exceed 600 characters'),
});

export const toggleChecklistSchema = z.object({
  completed: z.boolean(),
  actor: z.string().trim().max(80).optional().default('On-Call Engineer'),
});
