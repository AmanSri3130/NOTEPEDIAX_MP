import mongoose from 'mongoose';
import DeepResearchReport from '../models/DeepResearchReport.js';
import { recordStudentActivity } from '../services/activityService.js';
import { runDomainDeepResearch } from '../services/deepResearchService.js';

const sendError = (res, error) => {
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) {
    console.error('Deep Research Agent request failed:', error.message);
  }
  return res.status(statusCode).json({
    success: false,
    message: error.message || 'Deep Research request failed.',
  });
};

export const runDeepResearch = async (req, res) => {
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const domain = typeof req.body?.domain === 'string' ? req.body.domain.trim() : '';
  const depth = req.body?.depth === 'comprehensive' ? 'comprehensive' : 'standard';

  if (topic.length < 3 || topic.length > 300) {
    return res.status(400).json({
      success: false,
      message: 'Research topic must be between 3 and 300 characters.',
    });
  }
  if (domain.length < 2 || domain.length > 120) {
    return res.status(400).json({
      success: false,
      message: 'Research domain must be between 2 and 120 characters.',
    });
  }

  try {
    const result = await runDomainDeepResearch({
      topic,
      domain,
      depth,
      userRole: req.user.role,
    });

    const report = await DeepResearchReport.create({
      userId: req.user._id,
      userRole: req.user.role,
      ...result,
    });

    if (req.user.role === 'elite_student') {
      await recordStudentActivity({
        userId: req.user._id,
        type: 'deep_research',
        metadata: { topic, domain, reportId: String(report._id) },
      });
    }

    return res.status(201).json({ success: true, data: { report } });
  } catch (error) {
    return sendError(res, error);
  }
};

export const getMyResearchReports = async (req, res) => {
  try {
    const reports = await DeepResearchReport.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return res.json({ success: true, data: { reports } });
  } catch (error) {
    return sendError(res, error);
  }
};

export const getResearchReportById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.reportId)) {
    return res.status(400).json({ success: false, message: 'Invalid report ID.' });
  }
  try {
    const report = await DeepResearchReport.findOne({
      _id: req.params.reportId,
      userId: req.user._id,
    }).lean();
    if (!report) {
      return res.status(404).json({ success: false, message: 'Research report not found.' });
    }
    return res.json({ success: true, data: { report } });
  } catch (error) {
    return sendError(res, error);
  }
};

export const deleteResearchReport = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.reportId)) {
    return res.status(400).json({ success: false, message: 'Invalid report ID.' });
  }
  try {
    const deleted = await DeepResearchReport.findOneAndDelete({
      _id: req.params.reportId,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Research report not found.' });
    }
    return res.json({ success: true, message: 'Research report deleted.' });
  } catch (error) {
    return sendError(res, error);
  }
};
