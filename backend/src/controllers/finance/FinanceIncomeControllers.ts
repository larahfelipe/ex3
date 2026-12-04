import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type {
  GetCashFlowService,
  IncomeEntryService,
  RecurringIncomeService
} from '@/services/finance';
import { fieldsOf, validate } from '@/validation';
import {
  CancelRecurringIncomeSchema,
  CreateIncomeSchema,
  CreateRecurringIncomeSchema,
  GetCashFlowQuerySchema,
  GetIncomesQuerySchema,
  GetRecurringIncomesQuerySchema,
  IncomeParamsSchema,
  IncomeReadSchema,
  ReceiveIncomeSchema,
  RecurringIncomeParamsSchema,
  UpdateIncomeSchema,
  UpdateRecurringIncomeSchema,
  VoidIncomeReceiptSchema
} from '@/validation/schema';

export class GetAllIncomesController implements Controller {
  private static INSTANCE: GetAllIncomesController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!GetAllIncomesController.INSTANCE)
      GetAllIncomesController.INSTANCE = new GetAllIncomesController(service);

    return GetAllIncomesController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const query = await validate(GetIncomesQuerySchema, req.query);
    const result = await this.service.list({
      ...query,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class GetIncomeController implements Controller {
  private static INSTANCE: GetIncomeController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!GetIncomeController.INSTANCE)
      GetIncomeController.INSTANCE = new GetIncomeController(service);

    return GetIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(IncomeReadSchema, {
      ...fieldsOf(req.query),
      id: req.params.id
    });
    const result = await this.service.getById({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class CreateIncomeController implements Controller {
  private static INSTANCE: CreateIncomeController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!CreateIncomeController.INSTANCE)
      CreateIncomeController.INSTANCE = new CreateIncomeController(service);

    return CreateIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(CreateIncomeSchema, req.body);
    const result = await this.service.create({
      ...input,
      userId: req.user.id
    });

    return res.status(201).json(result);
  }
}

export class UpdateIncomeController implements Controller {
  private static INSTANCE: UpdateIncomeController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!UpdateIncomeController.INSTANCE)
      UpdateIncomeController.INSTANCE = new UpdateIncomeController(service);

    return UpdateIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(UpdateIncomeSchema, {
      ...fieldsOf(req.body),
      id: req.params.id
    });
    const result = await this.service.update({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class ReceiveIncomeController implements Controller {
  private static INSTANCE: ReceiveIncomeController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!ReceiveIncomeController.INSTANCE)
      ReceiveIncomeController.INSTANCE = new ReceiveIncomeController(service);

    return ReceiveIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(ReceiveIncomeSchema, {
      ...fieldsOf(req.body),
      id: req.params.id
    });
    const result = await this.service.receive({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class VoidIncomeReceiptController implements Controller {
  private static INSTANCE: VoidIncomeReceiptController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!VoidIncomeReceiptController.INSTANCE)
      VoidIncomeReceiptController.INSTANCE = new VoidIncomeReceiptController(
        service
      );

    return VoidIncomeReceiptController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(VoidIncomeReceiptSchema, {
      ...fieldsOf(req.body),
      ...fieldsOf(req.query),
      id: req.params.id,
      receiptId: req.params.receiptId
    });
    const result = await this.service.voidReceipt({
      incomeId: input.id,
      receiptId: input.receiptId,
      today: input.today,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class DeleteIncomeController implements Controller {
  private static INSTANCE: DeleteIncomeController;
  private readonly service: IncomeEntryService;

  private constructor(service: IncomeEntryService) {
    this.service = service;
  }

  static getInstance(service: IncomeEntryService) {
    if (!DeleteIncomeController.INSTANCE)
      DeleteIncomeController.INSTANCE = new DeleteIncomeController(service);

    return DeleteIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { id } = await validate(IncomeParamsSchema, req.params);
    const result = await this.service.delete({ id, userId: req.user.id });

    return res.status(200).json(result);
  }
}

export class GetAllRecurringIncomesController implements Controller {
  private static INSTANCE: GetAllRecurringIncomesController;
  private readonly service: RecurringIncomeService;

  private constructor(service: RecurringIncomeService) {
    this.service = service;
  }

  static getInstance(service: RecurringIncomeService) {
    if (!GetAllRecurringIncomesController.INSTANCE)
      GetAllRecurringIncomesController.INSTANCE =
        new GetAllRecurringIncomesController(service);

    return GetAllRecurringIncomesController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const query = await validate(GetRecurringIncomesQuerySchema, req.query);
    const result = await this.service.list({
      ...query,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class CreateRecurringIncomeController implements Controller {
  private static INSTANCE: CreateRecurringIncomeController;
  private readonly service: RecurringIncomeService;

  private constructor(service: RecurringIncomeService) {
    this.service = service;
  }

  static getInstance(service: RecurringIncomeService) {
    if (!CreateRecurringIncomeController.INSTANCE)
      CreateRecurringIncomeController.INSTANCE =
        new CreateRecurringIncomeController(service);

    return CreateRecurringIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(CreateRecurringIncomeSchema, req.body);
    const result = await this.service.create({
      ...input,
      userId: req.user.id
    });

    return res.status(201).json(result);
  }
}

export class UpdateRecurringIncomeController implements Controller {
  private static INSTANCE: UpdateRecurringIncomeController;
  private readonly service: RecurringIncomeService;

  private constructor(service: RecurringIncomeService) {
    this.service = service;
  }

  static getInstance(service: RecurringIncomeService) {
    if (!UpdateRecurringIncomeController.INSTANCE)
      UpdateRecurringIncomeController.INSTANCE =
        new UpdateRecurringIncomeController(service);

    return UpdateRecurringIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(UpdateRecurringIncomeSchema, {
      ...fieldsOf(req.body),
      id: req.params.id
    });
    const result = await this.service.update({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class CancelRecurringIncomeController implements Controller {
  private static INSTANCE: CancelRecurringIncomeController;
  private readonly service: RecurringIncomeService;

  private constructor(service: RecurringIncomeService) {
    this.service = service;
  }

  static getInstance(service: RecurringIncomeService) {
    if (!CancelRecurringIncomeController.INSTANCE)
      CancelRecurringIncomeController.INSTANCE =
        new CancelRecurringIncomeController(service);

    return CancelRecurringIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const input = await validate(CancelRecurringIncomeSchema, {
      ...fieldsOf(req.body),
      id: req.params.id
    });
    const result = await this.service.cancel({
      ...input,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class DeleteRecurringIncomeController implements Controller {
  private static INSTANCE: DeleteRecurringIncomeController;
  private readonly service: RecurringIncomeService;

  private constructor(service: RecurringIncomeService) {
    this.service = service;
  }

  static getInstance(service: RecurringIncomeService) {
    if (!DeleteRecurringIncomeController.INSTANCE)
      DeleteRecurringIncomeController.INSTANCE =
        new DeleteRecurringIncomeController(service);

    return DeleteRecurringIncomeController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { id } = await validate(RecurringIncomeParamsSchema, req.params);
    const result = await this.service.delete({
      id,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}

export class GetCashFlowController implements Controller {
  private static INSTANCE: GetCashFlowController;
  private readonly service: GetCashFlowService;

  private constructor(service: GetCashFlowService) {
    this.service = service;
  }

  static getInstance(service: GetCashFlowService) {
    if (!GetCashFlowController.INSTANCE)
      GetCashFlowController.INSTANCE = new GetCashFlowController(service);

    return GetCashFlowController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const query = await validate(GetCashFlowQuerySchema, req.query);
    const result = await this.service.execute({
      ...query,
      userId: req.user.id
    });

    return res.status(200).json(result);
  }
}
