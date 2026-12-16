import mongoose from 'mongoose';

const timelineEntrySchema = new mongoose.Schema(
  {
    author: {
      type: String,
      trim: true,
      default: 'On-Call Engineer',
      maxlength: 80,
    },
    message: {
      type: String,
      required: [true, 'Timeline message is required'],
      trim: true,
      maxlength: 600,
    },
    type: {
      type: String,
      enum: ['note', 'status_change', 'runbook'],
      default: 'note',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const checklistItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    command: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    expectedOutcome: {
      type: String,
      trim: true,
      default: '',
      maxlength: 240,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Affected service is required'],
    },
    severity: {
      type: String,
      enum: ['SEV1', 'SEV2', 'SEV3', 'SEV4'],
      required: [true, 'Severity is required'],
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'mitigated', 'resolved'],
      default: 'open',
    },
    assignee: {
      type: String,
      trim: true,
      default: 'Unassigned',
      maxlength: 80,
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    runbookChecklist: {
      type: [checklistItemSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1 });

export const Incident = mongoose.model('Incident', incidentSchema);
