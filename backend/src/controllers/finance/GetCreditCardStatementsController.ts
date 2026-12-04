import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetCreditCardStatementsService } from '@/services/finance';
import { fieldsOf, validate } from '@/validation';
import { GetCreditCardStatementsSchema } from '@/validation/schema';

export class GetCreditCardStatementsController implements Controller {
  private static INSTANCE: GetCreditCardStatementsController;
  private readonly getCreditCardStatementsService: GetCreditCardStatementsService;

  private constructor(
    getCreditCardStatementsService: GetCreditCardStatementsService
  ) {
    this.getCreditCardStatementsService = getCreditCardStatementsService;
  }

  static getInstance(
    getCreditCardStatementsService: GetCreditCardStatementsService
  ) {
    if (!GetCreditCardStatementsController.INSTANCE)
      GetCreditCardStatementsController.INSTANCE =
        new GetCreditCardStatementsController(getCreditCardStatementsService);

    return GetCreditCardStatementsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, params, query } = req;

    const input = await validate(GetCreditCardStatementsSchema, {
      ...fieldsOf(query),
      id: params.id
    });

    const result = await this.getCreditCardStatementsService.execute({
      ...input,
      userId: user.id
    });

    return res.status(200).json(result);
  }
}
