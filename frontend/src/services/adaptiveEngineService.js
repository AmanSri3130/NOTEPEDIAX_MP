import api from '../utils/api';

/**
 * Shared human-readable metadata for canonical adaptive learning taxonomy topics.
 */
export const TOPIC_METADATA = {
  physics_vectors_basics: { title: 'Vectors & Coordinate Algebra', subject: 'Physics', icon: '📐' },
  physics_kinematics_1d: { title: 'Kinematics: 1D Rectilinear Motion', subject: 'Physics', icon: '🏎️' },
  physics_electrostatics_ef: { title: 'Electrostatics: Electric Fields & Flux', subject: 'Physics', icon: '⚡' },
  physics_electrostatics_pot: { title: 'Electrostatic Potential & Capacitance', subject: 'Physics', icon: '🔋' },
  chemistry_mole_concept: { title: 'Mole Concept & Stoichiometry', subject: 'Chemistry', icon: '🧪' },
  maths_calculus_limits: { title: 'Calculus: Limits & Continuity', subject: 'Maths', icon: '♾️' },
};

/**
 * NotepediaX Adaptive Learning Engine Service (proxied securely via Express API Gateway).
 */
export const engineApi = {
  async getOverview() {
    const res = await api.get('/adaptive-engine/overview');
    return res.data;
  },

  async onboardStudent({
    academic_level,
    exam_target,
    target_score = 0,
    daily_available_minutes = 60,
    preferred_language = 'en',
  }) {
    const res = await api.post('/adaptive-engine/onboard', {
      academic_level,
      exam_target,
      target_score: Number(target_score),
      daily_available_minutes: Number(daily_available_minutes),
      preferred_language,
    });
    return res.data;
  },

  async submitDiagnostic(_studentId, scores) {
    const res = await api.post('/adaptive-engine/diagnostic', { scores });
    return res.data;
  },

  async trackEvent(_studentId, { event_type, topic_id, metadata = {}, timestamp = null }) {
    const res = await api.post('/adaptive-engine/event', {
      event_type,
      topic_id,
      metadata,
      ...(timestamp ? { timestamp } : {}),
    });
    return res.data;
  },

  async optimizePlan(_studentId, { available_minutes = null, plan_date = null, focus_topics = null } = {}) {
    const payload = {};
    if (available_minutes !== null && available_minutes !== undefined) {
      payload.available_minutes = Number(available_minutes);
    }
    if (plan_date) payload.plan_date = plan_date;
    if (Array.isArray(focus_topics) && focus_topics.length > 0) {
      payload.focus_topics = focus_topics;
    }
    const res = await api.post('/adaptive-engine/plan', payload);
    return res.data;
  },

  async submitPlanFeedback(_studentId, activityId, {
    status = 'COMPLETED',
    difficulty_feedback = null,
    relevance_feedback = null,
    performance_score = null,
    actual_duration_minutes = null,
  }) {
    const payload = {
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
