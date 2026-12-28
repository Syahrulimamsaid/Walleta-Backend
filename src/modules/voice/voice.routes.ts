import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { VoiceController } from "./voice.controller";
import {
  voiceCandidateIdParamSchema,
  voiceConfirmSchema,
  voiceExtractionSchema,
  voiceTranscriptSchema,
} from "./voice.validation";

export function createVoiceRouter(controller: VoiceController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get("/", asyncHandler(controller.findAll));
  router.post(
    "/transcript",
    validateRequest({ body: voiceTranscriptSchema }),
    asyncHandler(controller.submitTranscript),
  );
  router.post(
    "/extract",
    validateRequest({ body: voiceExtractionSchema }),
    asyncHandler(controller.submitExtraction),
  );
  router.post(
    "/:candidateId/confirm",
    validateRequest({ params: voiceCandidateIdParamSchema, body: voiceConfirmSchema }),
    asyncHandler(controller.confirmCandidate),
  );

  return router;
}
