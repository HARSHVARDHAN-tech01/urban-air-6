import { Router } from 'express';
import { ChatRequestSchema } from '@airwise/shared/schemas';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { generateGroundedChatReply } from '../services/chatService.js';

export const chatRouter = Router();

chatRouter.post('/', aiRateLimiter, async (req, res, next) => {
  try {
    const payload = ChatRequestSchema.parse(req.body);
    const result = await generateGroundedChatReply(payload);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
