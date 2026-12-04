import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { CategoryBudgetService } from '@/services/finance';
import { validate } from '@/validation';
import {
  CategoryBudgetParamsSchema,
  CopyCategoryBudgetsSchema,
  GetBudgetsQuerySchema,
  UpsertCategoryBudgetSchema
} from '@/validation/schema';

export class GetBudgetsController implements Controller {
  private static INSTANCE: GetBudgetsController;
  private readonly service: CategoryBudgetService;

  private constructor(service: CategoryBudgetService) {
    this.service = service;
  }

  static getInstance(service: CategoryBudgetService) {
    if (!GetBudgetsController.INSTANCE)
      GetBudgetsController.INSTANCE = new GetBudgetsController(service);

    return GetBudgetsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const query = await validate(GetBudgetsQuerySchema, req.query);
    const result = await this.service.list({ ...query, userId: req.user.id });

    return res.status(200).json(result);
  }
}

export class UpsertBudgetController implements Controller {
  private static INSTANCE: UpsertBudgetController;
  private readonly service: CategoryBudgetService;

  private constructor(service: CategoryBudgetService) {
    this.service = service;
  }

  static getInstance(service: CategoryBudgetService) {
    if (!UpsertBudgetController.INSTANCE)
      UpsertBudgetController.INSTANCE = new UpsertBudgetController(service);

    return UpsertBudgetController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(UpsertCategoryBudgetSchema, req.body);
    const result = await this.service.upsert({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class DeleteBudgetController implements Controller {
  private static INSTANCE: DeleteBudgetController;
  private readonly service: CategoryBudgetService;

  private constructor(service: CategoryBudgetService) {
    this.service = service;
  }

  static getInstance(service: CategoryBudgetService) {
    if (!DeleteBudgetController.INSTANCE)
      DeleteBudgetController.INSTANCE = new DeleteBudgetController(service);

    return DeleteBudgetController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { id } = await validate(CategoryBudgetParamsSchema, req.params);
    const result = await this.service.delete({ id, userId: req.user.id });

    return res.status(200).json(result);
  }
}

export class CopyBudgetsController implements Controller {
  private static INSTANCE: CopyBudgetsController;
  private readonly service: CategoryBudgetService;

  private constructor(service: CategoryBudgetService) {
    this.service = service;
  }

  static getInstance(service: CategoryBudgetService) {
    if (!CopyBudgetsController.INSTANCE)
      CopyBudgetsController.INSTANCE = new CopyBudgetsController(service);

    return CopyBudgetsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(CopyCategoryBudgetsSchema, req.body);
    const result = await this.service.copy({ ...input, userId: req.user.id });

    return res.status(200).json(result);
  }
}
