import { generateVoiceLecture } from '../services/voiceExplainerService.js';
import { recordStudentActivity } from '../services/activityService.js';

export const createVoiceExplanation = async (req, res) => {
  const { prompt, voice = 'tara' } = req.body || {};
  const cleanedPrompt = String(prompt || '').trim();

  if (!cleanedPrompt) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a topic or study note excerpt for the AI Voice Explainer.',
    });
  }

  try {
    const lecture = await generateVoiceLecture({ prompt: cleanedPrompt, voice });

    if (req.user?._id) {
      await recordStudentActivity({
        userId: req.user._id,
        type: 'voice_explainer_generated',
        metadata: { title: lecture.title.slice(0, 60) },
      });
    }

    return res.json({ success: true, data: lecture });
  } catch (error) {
    const statusCode = error.statusCode || 502;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to generate AI Voice lecture.',
    });
  }
};
