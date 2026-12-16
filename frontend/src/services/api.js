import api from '../utils/api';

const getApiErrorDetail = (error) =>
  error.response?.data?.message ||
  error.response?.data?.detail ||
  error.message ||
  'Unknown Engine API error';

/**
 * NotepediaX Adaptive Learning Engine API Service Layer
 * Proxied through the authenticated Express gateway (/api/adaptive-engine)
 * so internal engine credentials remain server-side.
 */
export const engineApi = {
  // ---------------------------------------------------------------------------
  // Health & Diagnostic
  // ---------------------------------------------------------------------------
  async checkHealth() {
    const res = await api.get('/adaptive-engine/health');
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 1. Student Onboarding & Profiles
  // POST /api/adaptive-engine/onboard
  // ---------------------------------------------------------------------------
  async onboardStudent({ academic_level, exam_target, target_score = 0, daily_available_minutes = 60, preferred_language = 'en' }) {
    const payload = {
      academic_level,
      exam_target,
      target_score: Number(target_score),
      daily_available_minutes: Number(daily_available_minutes),
      preferred_language,
    };
    try {
      const res = await api.post('/adaptive-engine/onboard', payload);
      return res.data;
    } catch (error) {
      console.error('[Engine API Error] POST /adaptive-engine/onboard:', getApiErrorDetail(error));
      throw error;
    }
  },

  // ---------------------------------------------------------------------------
  // 2. Diagnostic Assessment
  // POST /api/adaptive-engine/diagnostic
  // ---------------------------------------------------------------------------
  async submitDiagnostic(_studentId, scores) {
    const payload = { scores };
    try {
      const res = await api.post('/adaptive-engine/diagnostic', payload);
      return res.data;
    } catch (error) {
      console.error('[Engine API Error] POST /adaptive-engine/diagnostic:', getApiErrorDetail(error));
      throw error;
    }
  },

  // ---------------------------------------------------------------------------
  // 3. Learner State & Topic Mastery
  // GET /api/adaptive-engine/state
  // ---------------------------------------------------------------------------
  async getLearnerState() {
    const res = await api.get('/adaptive-engine/state');
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 4. Universal Event Ingestion
  // POST /api/adaptive-engine/event
  // ---------------------------------------------------------------------------
  async trackEvent(studentId, { event_type, topic_id, metadata = {}, timestamp = null }) {
    const payload = {
      student_id: studentId,
      event_type,
      topic_id,
      metadata,
      ...(timestamp ? { timestamp } : {}),
    };
    const res = await api.post('/adaptive-engine/event', payload);
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 5. Spaced Revision & Retention Alerts
  // GET /api/adaptive-engine/revision-due
  // ---------------------------------------------------------------------------
  async getRevisionDue(_studentId, threshold = null) {
    const params = threshold !== null ? { threshold } : {};
    const res = await api.get('/adaptive-engine/revision-due', { params });
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 6. ML Feature Vector
  // GET /api/adaptive-engine/features/:topicId
  // ---------------------------------------------------------------------------
  async getFeatureVector(_studentId, topicId) {
    const res = await api.get(`/adaptive-engine/features/${encodeURIComponent(topicId)}`);
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 7. Multi-Factor Activity Recommendations
  // GET /api/adaptive-engine/recommendations
  // ---------------------------------------------------------------------------
  async getRecommendations(_studentId, limit = 10, useMlReranker = false) {
    const params = { limit, use_ml_reranker: useMlReranker };
    const res = await api.get('/adaptive-engine/recommendations', { params });
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 8. Optimize Daily Study Plan
  // POST /api/adaptive-engine/plan
  // ---------------------------------------------------------------------------
  async optimizePlan(_studentId, { available_minutes = null, plan_date = null, focus_topics = null } = {}) {
    const payload = {};
    if (available_minutes !== null && available_minutes !== undefined) {
      payload.available_minutes = Number(available_minutes);
    }
    if (plan_date) {
      payload.plan_date = plan_date;
    }
    if (focus_topics && Array.isArray(focus_topics) && focus_topics.length > 0) {
      payload.focus_topics = focus_topics;
    }
    const res = await api.post('/adaptive-engine/plan', payload);
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 9. Today's Scheduled Plan
  // GET /api/adaptive-engine/plan/today
  // ---------------------------------------------------------------------------
  async getTodayPlan() {
    const res = await api.get('/adaptive-engine/plan/today');
    return res.data;
  },

  // ---------------------------------------------------------------------------
  // 10. Plan Feedback & Dynamic Adaptive Replan
  // POST /api/adaptive-engine/plan/:activityId/feedback
  // ---------------------------------------------------------------------------
  async submitPlanFeedback(_studentId, activityId, {
    status = 'COMPLETED',
    difficulty_feedback = null,
    relevance_feedback = null,
    performance_score = null,
    actual_duration_minutes = null,
  }) {
    const payload = {
      activity_id: activityId,
      status,
      ...(difficulty_feedback ? { difficulty_feedback } : {}),
      ...(relevance_feedback ? { relevance_feedback } : {}),
      ...(performance_score !== null && performance_score !== undefined ? { performance_score: Number(performance_score) } : {}),
      ...(actual_duration_minutes !== null && actual_duration_minutes !== undefined ? { actual_duration_minutes: Number(actual_duration_minutes) } : {}),
    };
    const res = await api.post(`/adaptive-engine/plan/${encodeURIComponent(activityId)}/feedback`, payload);
    return res.data;
  },
};

export default engineApi;
