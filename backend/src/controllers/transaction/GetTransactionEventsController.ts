import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetTransactionEventsService } from '@/services/transaction';
import { validate } from '@/validation';
import { GetTransactionEventsQuerySchema } from '@/validation/schema';

export class GetTransactionEventsController implements Controller {
  private static INSTANCE: GetTransactionEventsController;
  private readonly getTransactionEventsService: GetTransactionEventsService;

  private constructor(
    getTransactionEventsService: GetTransactionEventsService
  ) {
    this.getTransactionEventsService = getTransactionEventsService;
  }

  static getInstance(getTransactionEventsService: GetTransactionEventsService) {
    if (!GetTransactionEventsController.INSTANCE)
      GetTransactionEventsController.INSTANCE =
        new GetTransactionEventsController(getTransactionEventsService);

    return GetTransactionEventsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, query } = req;

    const filters = await validate(GetTransactionEventsQuerySchema, query);

    const result = await this.getTransactionEventsService.execute({
      ...filters,
      userId: user.id
    });

    return res.status(200).json(result);
  }
}
