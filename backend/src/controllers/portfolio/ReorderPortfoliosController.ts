import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { ReorderPortfoliosService } from '@/services/portfolio';
import { validate } from '@/validation';
import { ReorderPortfoliosSchema } from '@/validation/schema';

export class ReorderPortfoliosController implements Controller {
  private static INSTANCE: ReorderPortfoliosController;
  private readonly reorderPortfoliosService: ReorderPortfoliosService;

  private constructor(reorderPortfoliosService: ReorderPortfoliosService) {
    this.reorderPortfoliosService = reorderPortfoliosService;
  }

  static getInstance(reorderPortfoliosService: ReorderPortfoliosService) {
    if (!ReorderPortfoliosController.INSTANCE)
      ReorderPortfoliosController.INSTANCE = new ReorderPortfoliosController(
        reorderPortfoliosService
      );

    return ReorderPortfoliosController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;

    const { portfolioIds } = await validate(ReorderPortfoliosSchema, body);

    const result = await this.reorderPortfoliosService.execute({
      userId: user.id,
      portfolioIds
    });

    return res.status(200).json(result);
  }
}
