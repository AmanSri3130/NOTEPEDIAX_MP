import express from 'express';
import {
  deleteResearchReport,
  getMyResearchReports,
  getResearchReportById,
  runDeepResearch,
} from '../controllers/deepResearchController.js';
import { authorize, protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Strictly restricted to Elite Students and Teachers only
router.use(protect, authorize('elite_student', 'teacher'));

router.post('/run', runDeepResearch);
router.get('/reports', getMyResearchReports);
router.get('/reports/:reportId', getResearchReportById);
router.delete('/reports/:reportId', deleteResearchReport);

export default router;
