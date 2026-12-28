import { Response } from "express";
import { CategoryType } from "../../../generated/prisma/enums";
import { sendCreated, sendSuccess } from "../../common/helpers/response.helper";
import { AuthenticatedRequest } from "../../common/interfaces/auth-user.interface";
import { ValidatedRequest } from "../../common/middleware/validate.middleware";
import { CategoriesService } from "./categories.service";

export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  create = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const category = await this.categoriesService.create(req.user!.id, req.body);
    sendCreated(res, category, "Category created successfully");
  };

  findAll = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      type?: CategoryType;
      includeInactive?: boolean;
    };
    const categories = await this.categoriesService.findAll(req.user!.id, query);
    sendSuccess(res, categories, "Categories retrieved successfully");
  };

  getTree = async (
    req: AuthenticatedRequest & ValidatedRequest,
    res: Response,
  ): Promise<void> => {
    const query = (req.validated?.query ?? req.query) as {
      type?: CategoryType;
      includeInactive?: boolean;
    };
    const tree = await this.categoriesService.getTree(req.user!.id, query);
    sendSuccess(res, tree, "Category tree retrieved successfully");
  };

  findById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const category = await this.categoriesService.findById(req.user!.id, String(req.params.id));
    sendSuccess(res, category, "Category retrieved successfully");
  };

  update = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const category = await this.categoriesService.update(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    sendSuccess(res, category, "Category updated successfully");
  };

  remove = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.categoriesService.remove(req.user!.id, String(req.params.id));
    sendSuccess(
      res,
      result,
      result.softDeleted
        ? "Category is in use and was soft deleted"
        : "Category deleted successfully",
    );
  };

  getSubcategories = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const items = await this.categoriesService.getSubcategories(
      req.user!.id,
      String(req.params.id),
    );
    sendSuccess(res, items, "Subcategories retrieved successfully");
  };

  createSubcategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const item = await this.categoriesService.createSubcategory(
      req.user!.id,
      String(req.params.id),
      req.body.name,
    );
    sendCreated(res, item, "Subcategory created successfully");
  };

  updateSubcategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const item = await this.categoriesService.updateSubcategory(
      req.user!.id,
      String(req.params.id),
      String(req.params.subId),
      req.body,
    );
    sendSuccess(res, item, "Subcategory updated successfully");
  };

  removeSubcategory = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.categoriesService.removeSubcategory(
      req.user!.id,
      String(req.params.id),
      String(req.params.subId),
    );
    sendSuccess(
      res,
      result,
      result.softDeleted
        ? "Subcategory is in use and was soft deleted"
        : "Subcategory deleted successfully",
    );
  };
}
