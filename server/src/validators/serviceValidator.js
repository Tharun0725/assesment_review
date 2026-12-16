import { z } from 'zod';

const runbookStepSchema = z.object({
  title: z.string().trim().min(2, 'Step title must be at least 2 characters').max(140),
  command: z.string().trim().max(300).optional().default(''),
  expectedOutcome: z.string().trim().max(240).optional().default(''),
});

const optionalHttpUrl = z
  .string()
  .trim()
  .max(200)
  .refine(
    (value) => value === '' || /^https?:\/\/.+/.test(value),
    'Repository URL must start with http:// or https://'
  )
  .optional()
  .default('');

export const createServiceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(60, 'Service name cannot exceed 60 characters'),
  ownerTeam: z
    .string()
    .trim()
    .min(2, 'Owner team must be at least 2 characters')
    .max(60, 'Owner team cannot exceed 60 characters'),
  tier: z.enum(['tier-1', 'tier-2', 'tier-3']).optional().default('tier-2'),
  environment: z.enum(['production', 'staging', 'development']).optional().default('production'),
  healthStatus: z.enum(['healthy', 'degraded', 'outage']).optional().default('healthy'),
  description: z.string().trim().max(300).optional().default(''),
  repoUrl: optionalHttpUrl,
  runbookSteps: z.array(runbookStepSchema).max(20).optional().default([]),
});

export const updateServiceSchema = createServiceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided for update'
);
