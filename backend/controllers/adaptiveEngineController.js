import EliteStudent from '../models/EliteStudent.js';
import FreeStudent from '../models/FreeStudent.js';
import {
  ensureAdaptiveStudent,
  requestAdaptiveEngine,
} from '../services/adaptiveEngineService.js';
import { recordStudentActivity } from '../services/activityService.js';

const sendError = (res, error) => {
  const statusCode = error.statusCode || 502;
  if (statusCode >= 500) {
    console.error('Adaptive learning engine request failed:', error.message);
  }
  return res.status(statusCode).json({
    success: false,
    message: error.message || 'Adaptive learning request failed.',
  });
};

const withStudent = (action) => async (req, res) => {
  try {
    const studentId = await ensureAdaptiveStudent(req.user);
    const result = await action(req, studentId);
    return res.json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

const studentPath = (studentId, suffix = '') =>
  `/student/${encodeURIComponent(studentId)}${suffix}`;

export const getAdaptiveHealth = async (_req, res) => {
  try {
    const result = await requestAdaptiveEngine('/health');
    return res.json(result);
  } catch (error) {
    return sendError(res, error);
  }
};

export const onboardAdaptiveStudent = withStudent(async (req, studentId) => {
  const {
    academic_level = 'class_12',
    exam_target = 'JEE_MAIN',
    target_score = 95,
    daily_available_minutes = 60,
    preferred_language = 'en',
  } = req.body || {};

  const updateFields = {
    academicLevel: academic_level,
    targetExam: exam_target,
    targetScore: Number(target_score),
    dailyAvailableMinutes: Number(daily_available_minutes),
    preferredLanguage: preferred_language,
  };

  const StudentModel = req.user?.role === 'elite_student' ? EliteStudent : FreeStudent;
  await StudentModel.findByIdAndUpdate(studentId, { $set: updateFields });

  return requestAdaptiveEngine('/student/onboard', {
    method: 'POST',
    body: {
      app_user_id: studentId,
      academic_level,
      exam_target,
      target_score: Number(target_score),
      daily_available_minutes: Number(daily_available_minutes),
      preferred_language,
    },
  });
});

export const getAdaptiveState = withStudent(async (_req, studentId) =>
  requestAdaptiveEngine(studentPath(studentId, '/state'))
);

export const getAdaptiveRevisionDue = withStudent(async (req, studentId) => {
  const query = req.query.threshold !== undefined
    ? `?threshold=${encodeURIComponent(req.query.threshold)}`
    : '';
  return requestAdaptiveEngine(studentPath(studentId, `/revision-due${query}`));
});

export const getAdaptiveRecommendations = withStudent(async (req, studentId) => {
  const params = new URLSearchParams();
  if (req.query.limit !== undefined) params.set('limit', String(req.query.limit));
  if (req.query.use_ml_reranker !== undefined) {
    params.set('use_ml_reranker', String(req.query.use_ml_reranker));
  }
  const suffix = params.toString() ? `/recommendations?${params.toString()}` : '/recommendations';
  return requestAdaptiveEngine(studentPath(studentId, suffix));
});

export const getAdaptiveFeatures = withStudent(async (req, studentId) => {
  const topicId = encodeURIComponent(req.params.topicId);
  return requestAdaptiveEngine(studentPath(studentId, `/features/${topicId}`));
});

export const getAdaptiveTodayPlan = withStudent(async (_req, studentId) =>
  requestAdaptiveEngine(studentPath(studentId, '/plan/today'))
);

export const getAdaptiveOverview = withStudent(async (_req, studentId) => {
  const [state, recommendations, revisionDue, plan] = await Promise.all([
    requestAdaptiveEngine(studentPath(studentId, '/state')),
    requestAdaptiveEngine(studentPath(studentId, '/recommendations?limit=5')),
    requestAdaptiveEngine(studentPath(studentId, '/revision-due')),
    requestAdaptiveEngine(studentPath(studentId, '/plan/today')),
  ]);

  return {
    success: true,
    data: {
      profile: state.data?.profile || null,
      learnerState: state.data?.learner_state || null,
      recommendations: recommendations.data?.recommendations || [],
      topicsDue: revisionDue.data?.topics_due || [],
      revisionDue: revisionDue.data || { topics_due: [], threshold: 0.5 },
      plan: plan.success ? plan.data : null,
    },
  };
});

export const onboardAdaptiveStudent = withStudent(async (req, studentId) =>
  requestAdaptiveEngine('/student/onboard', {
    method: 'POST',
    body: { ...req.body, app_user_id: studentId },
  })
);

export const generateAdaptivePlan = withStudent(async (req, studentId) =>
  requestAdaptiveEngine(studentPath(studentId, '/optimize-plan'), {
    method: 'POST',
    body: req.body,
  })
);

export const submitAdaptiveEvent = withStudent(async (req, studentId) => {
  const event = { ...req.body, student_id: studentId };
  const result = await requestAdaptiveEngine(studentPath(studentId, '/event'), {
    method: 'POST',
    body: event,
  });
  await recordStudentActivity({
    userId: studentId,
    type: 'adaptive_event',
    metadata: {
      eventType: req.body?.event_type || 'STUDY_EVENT',
      topicId: req.body?.topic_id || 'general',
    },
  });
  return result;
});

export const submitAdaptiveDiagnostic = withStudent(async (req, studentId) =>
  requestAdaptiveEngine(studentPath(studentId, '/diagnostic'), {
    method: 'POST',
    body: req.body,
  })
);

export const submitAdaptivePlanFeedback = withStudent(async (req, studentId) => {
  const activityId = encodeURIComponent(req.params.activityId);
  const feedback = { ...req.body, activity_id: req.params.activityId };
  return requestAdaptiveEngine(
    studentPath(studentId, `/plan/${activityId}/feedback`),
    { method: 'POST', body: feedback }
  );
});
