import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { UpdateAllocationTargetsService } from '@/services/portfolio';
import { validate } from '@/validation';
import { UpdateAllocationTargetsSchema } from '@/validation/schema';

export class UpdateAllocationTargetsController implements Controller {
  private static INSTANCE: UpdateAllocationTargetsController;
  private readonly updateAllocationTargetsService: UpdateAllocationTargetsService;

  private constructor(
    updateAllocationTargetsService: UpdateAllocationTargetsService
  ) {
    this.updateAllocationTargetsService = updateAllocationTargetsService;
  }

  static getInstance(
    updateAllocationTargetsService: UpdateAllocationTargetsService
  ) {
    if (!UpdateAllocationTargetsController.INSTANCE)
      UpdateAllocationTargetsController.INSTANCE =
        new UpdateAllocationTargetsController(updateAllocationTargetsService);

    return UpdateAllocationTargetsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;

    const { portfolioId, targets } = await validate(
      UpdateAllocationTargetsSchema,
      body
    );

    const result = await this.updateAllocationTargetsService.execute({
      userId: user.id,
      portfolioId,
      targets
    });

    return res.status(200).json(result);
  }
}
