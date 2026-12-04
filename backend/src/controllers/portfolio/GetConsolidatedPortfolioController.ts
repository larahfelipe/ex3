import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetConsolidatedPortfolioService } from '@/services/portfolio';
import { validate } from '@/validation';
import { GetConsolidatedPortfolioSchema } from '@/validation/schema';

export class GetConsolidatedPortfolioController implements Controller {
  private static INSTANCE: GetConsolidatedPortfolioController;
  private readonly service: GetConsolidatedPortfolioService;

  private constructor(service: GetConsolidatedPortfolioService) {
    this.service = service;
  }

  static getInstance(service: GetConsolidatedPortfolioService) {
    if (!GetConsolidatedPortfolioController.INSTANCE)
      GetConsolidatedPortfolioController.INSTANCE =
        new GetConsolidatedPortfolioController(service);

    return GetConsolidatedPortfolioController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, query } = req;
    const { currency } = await validate(GetConsolidatedPortfolioSchema, query);

    const result = await this.service.execute({
      userId: user.id,
      ...(currency !== undefined && { currency })
    });

    return res.status(200).json(result);
  }
}
