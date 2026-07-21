import express from 'express';
import { generateAIResponse, getAIModels } from '../controllers/ai.controller';
import { protect } from '../middleware/auth.middleware';

const router = express.Router();

// Protected route - only authenticated users can use the AI
router.post('/generate', protect, generateAIResponse);
router.get('/models', protect, getAIModels);

export default router;
