import express from 'express';
import { createVoiceExplanation } from '../controllers/voiceExplainerController.js';
import { optionalAuth } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/generate', optionalAuth, createVoiceExplanation);

export default router;
