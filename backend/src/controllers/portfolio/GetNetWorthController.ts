import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetNetWorthService } from '@/services/portfolio';
import { validate } from '@/validation';
import { GetNetWorthSchema } from '@/validation/schema';

export class GetNetWorthController implements Controller {
  private static INSTANCE: GetNetWorthController;
  private readonly getNetWorthService: GetNetWorthService;

  private constructor(getNetWorthService: GetNetWorthService) {
    this.getNetWorthService = getNetWorthService;
  }

  static getInstance(getNetWorthService: GetNetWorthService) {
    if (!GetNetWorthController.INSTANCE)
      GetNetWorthController.INSTANCE = new GetNetWorthController(
        getNetWorthService
      );

    return GetNetWorthController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const query = await validate(GetNetWorthSchema, req.query);
    const result = await this.getNetWorthService.execute({
      ...query,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}
