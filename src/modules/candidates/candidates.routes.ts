import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { CandidatesController } from "./candidates.controller";
import {
  allocateCandidateSchema,
  candidateFilterQuerySchema,
  candidateIdParamSchema,
} from "./candidates.validation";

export function createCandidatesRouter(controller: CandidatesController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/",
    validateRequest({ query: candidateFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.get(
    "/:id",
    validateRequest({ params: candidateIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.post(
    "/:id/allocate",
    validateRequest({ params: candidateIdParamSchema, body: allocateCandidateSchema }),
    asyncHandler(controller.allocate),
  );
  router.post(
    "/:id/ignore",
    validateRequest({ params: candidateIdParamSchema }),
    asyncHandler(controller.ignore),
  );
  router.delete(
    "/:id",
    validateRequest({ params: candidateIdParamSchema }),
    asyncHandler(controller.remove),
  );

  return router;
}
