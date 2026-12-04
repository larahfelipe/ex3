import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { UpdateAssetAllocationTargetsService } from '@/services/portfolio';
import { validate } from '@/validation';
import { UpdateAssetAllocationTargetsSchema } from '@/validation/schema';

export class UpdateAssetAllocationTargetsController implements Controller {
  private static INSTANCE: UpdateAssetAllocationTargetsController;
  private readonly service: UpdateAssetAllocationTargetsService;

  private constructor(service: UpdateAssetAllocationTargetsService) {
    this.service = service;
  }

  static getInstance(service: UpdateAssetAllocationTargetsService) {
    if (!UpdateAssetAllocationTargetsController.INSTANCE)
      UpdateAssetAllocationTargetsController.INSTANCE =
        new UpdateAssetAllocationTargetsController(service);

    return UpdateAssetAllocationTargetsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;
    const { portfolioId, targets } = await validate(
      UpdateAssetAllocationTargetsSchema,
      body
    );

    const result = await this.service.execute({
      userId: user.id,
      portfolioId,
      targets
    });

    return res.status(200).json(result);
  }
}
