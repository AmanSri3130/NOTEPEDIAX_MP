import express from 'express';
import { getSupportedLanguages, translateStudyNotes } from '../controllers/translatorController.js';
import { optionalAuth } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/languages', getSupportedLanguages);
router.post('/translate', optionalAuth, translateStudyNotes);

export default router;
