import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { CreateAssetService } from '@/services/asset';
import { validate } from '@/validation';
import { CreateAssetSchema } from '@/validation/schema';

export class CreateAssetController implements Controller {
  private static INSTANCE: CreateAssetController;
  private readonly createAssetService: CreateAssetService;

  private constructor(createAssetService: CreateAssetService) {
    this.createAssetService = createAssetService;
  }

  static getInstance(createAssetService: CreateAssetService) {
    if (!CreateAssetController.INSTANCE)
      CreateAssetController.INSTANCE = new CreateAssetController(
        createAssetService
      );

    return CreateAssetController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;

    const { symbol, portfolioId, listing, fixedIncome } = await validate(
      CreateAssetSchema,
      body
    );

    const result = await this.createAssetService.execute({
      symbol,
      portfolioId,
      listing,
      fixedIncome,
      userId: user.id
    });

    return res.status(201).json(result);
  }
}
