import mongoose from 'mongoose';

const runbookStepSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Runbook step title is required'],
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
  },
  { _id: true }
);

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [60, 'Service name cannot exceed 60 characters'],
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner team is required'],
      trim: true,
      maxlength: [60, 'Owner team cannot exceed 60 characters'],
    },
    tier: {
      type: String,
      enum: ['tier-1', 'tier-2', 'tier-3'],
      default: 'tier-2',
    },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    healthStatus: {
      type: String,
      enum: ['healthy', 'degraded', 'outage'],
      default: 'healthy',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    repoUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 200,
    },
    runbookSteps: {
      type: [runbookStepSchema],
      default: [],
    },
  },
  { timestamps: true }
);

serviceSchema.index({ healthStatus: 1, tier: 1 });

export const Service = mongoose.model('Service', serviceSchema);
