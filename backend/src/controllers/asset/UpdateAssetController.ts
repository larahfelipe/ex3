import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { UpdateAssetService } from '@/services/asset';
import { fieldsOf, validate } from '@/validation';
import { UpdateAssetSchema } from '@/validation/schema';

export class UpdateAssetController implements Controller {
  private static INSTANCE: UpdateAssetController;
  private readonly updateAssetService: UpdateAssetService;

  private constructor(updateAssetService: UpdateAssetService) {
    this.updateAssetService = updateAssetService;
  }

  static getInstance(updateAssetService: UpdateAssetService) {
    if (!UpdateAssetController.INSTANCE)
      UpdateAssetController.INSTANCE = new UpdateAssetController(
        updateAssetService
      );

    return UpdateAssetController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body, params } = req;

    const { oldSymbol, newSymbol, fixedIncome, portfolioId } = await validate(
      UpdateAssetSchema,
      { ...fieldsOf(body), oldSymbol: params.symbol }
    );

    const result = await this.updateAssetService.execute({
      oldSymbol,
      ...(newSymbol !== undefined && { newSymbol }),
      ...(fixedIncome !== undefined && { fixedIncome }),
      portfolioId,
      userId: user.id
    });

    return res.status(200).json(result);
  }
}
