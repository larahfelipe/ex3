import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { PayCreditCardStatementService } from '@/services/finance';
import { fieldsOf, validate } from '@/validation';
import { PayCreditCardStatementSchema } from '@/validation/schema';

export class PayCreditCardStatementController implements Controller {
  private static INSTANCE: PayCreditCardStatementController;
  private readonly payCreditCardStatementService: PayCreditCardStatementService;

  private constructor(
    payCreditCardStatementService: PayCreditCardStatementService
  ) {
    this.payCreditCardStatementService = payCreditCardStatementService;
  }

  static getInstance(
    payCreditCardStatementService: PayCreditCardStatementService
  ) {
    if (!PayCreditCardStatementController.INSTANCE)
      PayCreditCardStatementController.INSTANCE =
        new PayCreditCardStatementController(payCreditCardStatementService);

    return PayCreditCardStatementController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, params, body } = req;

    const input = await validate(PayCreditCardStatementSchema, {
      ...fieldsOf(body),
      id: params.id,
      month: params.month
    });

    const result = await this.payCreditCardStatementService.execute({
      ...input,
      userId: user.id
    });

    return res.status(200).json(result);
  }
}
