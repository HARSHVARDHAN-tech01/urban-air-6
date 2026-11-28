import { Router, type RequestHandler } from 'express';
import { ChatRequestSchema } from '@airwise/shared/schemas';
import { getConfig, type ServerConfig } from '../config.js';
import { generateGroundedChatReply } from '../services/chatService.js';

/** Creates the `/api/chat` router bound to the provided AI rate limiter and config. */
export function createChatRouter(
  aiRateLimiter: RequestHandler,
  appConfig: Pick<ServerConfig, 'geminiApiKey' | 'geminiModel'> = getConfig(),
): Router {
  const router = Router();

  router.post('/', aiRateLimiter, async (req, res, next) => {
    try {
      const payload = ChatRequestSchema.parse(req.body);
      const result = await generateGroundedChatReply({ ...payload, appConfig });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
