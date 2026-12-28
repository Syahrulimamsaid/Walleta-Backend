import { Router } from "express";
import { asyncHandler } from "../../common/helpers/async-handler.helper";
import { authMiddleware } from "../../common/middleware/auth.middleware";
import { validateRequest } from "../../common/middleware/validate.middleware";
import { CategoriesController } from "./categories.controller";
import {
  categoryFilterQuerySchema,
  categoryIdParamSchema,
  createCategorySchema,
  createSubcategorySchema,
  subcategoryParamsSchema,
  updateCategorySchema,
} from "./categories.validation";

export function createCategoriesRouter(controller: CategoriesController): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get(
    "/tree",
    validateRequest({ query: categoryFilterQuerySchema }),
    asyncHandler(controller.getTree),
  );

  router.get(
    "/",
    validateRequest({ query: categoryFilterQuerySchema }),
    asyncHandler(controller.findAll),
  );
  router.post(
    "/",
    validateRequest({ body: createCategorySchema }),
    asyncHandler(controller.create),
  );
  router.get(
    "/:id",
    validateRequest({ params: categoryIdParamSchema }),
    asyncHandler(controller.findById),
  );
  router.patch(
    "/:id",
    validateRequest({ params: categoryIdParamSchema, body: updateCategorySchema }),
    asyncHandler(controller.update),
  );
  router.delete(
    "/:id",
    validateRequest({ params: categoryIdParamSchema }),
    asyncHandler(controller.remove),
  );

  // Nested subcategory routes
  router.get(
    "/:id/subcategories",
    validateRequest({ params: categoryIdParamSchema }),
    asyncHandler(controller.getSubcategories),
  );
  router.post(
    "/:id/subcategories",
    validateRequest({ params: categoryIdParamSchema, body: createSubcategorySchema }),
    asyncHandler(controller.createSubcategory),
  );
  router.patch(
    "/:id/subcategories/:subId",
    validateRequest({ params: subcategoryParamsSchema, body: updateCategorySchema }),
    asyncHandler(controller.updateSubcategory),
  );
  router.delete(
    "/:id/subcategories/:subId",
    validateRequest({ params: subcategoryParamsSchema }),
    asyncHandler(controller.removeSubcategory),
  );

  return router;
}
