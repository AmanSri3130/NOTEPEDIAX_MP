import express from 'express';
import {
  generateAdaptivePlan,
  getAdaptiveFeatures,
  getAdaptiveHealth,
  getAdaptiveOverview,
  getAdaptiveRecommendations,
  getAdaptiveRevisionDue,
  getAdaptiveState,
  getAdaptiveTodayPlan,
  onboardAdaptiveStudent,
  submitAdaptiveDiagnostic,
  submitAdaptiveEvent,
  submitAdaptivePlanFeedback,
} from '../controllers/adaptiveEngineController.js';
import { authorize, protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/health', getAdaptiveHealth);

router.use(protect, authorize('elite_student', 'free_student', 'student'));

router.post('/onboard', onboardAdaptiveStudent);
router.get('/state', getAdaptiveState);
router.get('/revision-due', getAdaptiveRevisionDue);
router.get('/recommendations', getAdaptiveRecommendations);
router.get('/features/:topicId', getAdaptiveFeatures);
router.get('/plan/today', getAdaptiveTodayPlan);
router.get('/overview', getAdaptiveOverview);
router.post('/plan', generateAdaptivePlan);
router.post('/event', submitAdaptiveEvent);
router.post('/diagnostic', submitAdaptiveDiagnostic);
router.post('/plan/:activityId/feedback', submitAdaptivePlanFeedback);

export default router;
