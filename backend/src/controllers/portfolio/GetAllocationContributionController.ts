import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetAllocationContributionService } from '@/services/portfolio';
import { validate } from '@/validation';
import { GetAllocationContributionSchema } from '@/validation/schema';

export class GetAllocationContributionController implements Controller {
  private static INSTANCE: GetAllocationContributionController;
  private readonly getAllocationContributionService: GetAllocationContributionService;

  private constructor(
    getAllocationContributionService: GetAllocationContributionService
  ) {
    this.getAllocationContributionService = getAllocationContributionService;
  }

  static getInstance(
    getAllocationContributionService: GetAllocationContributionService
  ) {
    if (!GetAllocationContributionController.INSTANCE)
      GetAllocationContributionController.INSTANCE =
        new GetAllocationContributionController(
          getAllocationContributionService
        );

    return GetAllocationContributionController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, query } = req;

    const { portfolioId, amount, scope } = await validate(
      GetAllocationContributionSchema,
      query
    );

    const result = await this.getAllocationContributionService.execute({
      userId: user.id,
      portfolioId,
      amount,
      scope
    });

    return res.status(200).json(result);
  }
}
