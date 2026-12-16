import mongoose from 'mongoose';

const findingSchema = new mongoose.Schema({
  question: { type: String, required: true },
  summary: { type: String, required: true },
  sources: { type: [String], default: [] },
}, { _id: false });

const sourceSchema = new mongoose.Schema({
  title: { type: String, required: true },
  url: { type: String, default: '' },
  type: { type: String, default: 'platform' },
  snippet: { type: String, default: '' },
}, { _id: false });

const agentTraceSchema = new mongoose.Schema({
  agent: { type: String, required: true },
  status: { type: String, default: 'completed' },
  durationMs: { type: Number, default: 0 },
  detail: { type: String, default: '' },
}, { _id: false });

const deepResearchReportSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  userRole: {
    type: String,
    enum: ['elite_student', 'teacher'],
    required: true,
  },
  topic: { type: String, required: true, trim: true, maxlength: 300 },
  domain: { type: String, required: true, trim: true, maxlength: 120 },
  depth: {
    type: String,
    enum: ['standard', 'comprehensive'],
    default: 'standard',
  },
  questions: { type: [String], default: [] },
  findings: { type: [findingSchema], default: [] },
  reportMarkdown: { type: String, required: true, maxlength: 80000 },
  sources: { type: [sourceSchema], default: [] },
  agentTrace: { type: [agentTraceSchema], default: [] },
}, { timestamps: true });

deepResearchReportSchema.index({ userId: 1, createdAt: -1 });

const DeepResearchReport = mongoose.models.DeepResearchReport ||
  mongoose.model('DeepResearchReport', deepResearchReportSchema);

export default DeepResearchReport;
