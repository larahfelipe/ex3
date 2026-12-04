import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { PortfolioGoalService } from '@/services/portfolio';
import { validate } from '@/validation';
import {
  CreatePortfolioGoalSchema,
  GetPortfolioGoalsSchema,
  PortfolioGoalIdSchema,
  SimulatePortfolioGoalSchema,
  UpdatePortfolioGoalSchema
} from '@/validation/schema';

export class GetPortfolioGoalsController implements Controller {
  private static INSTANCE: GetPortfolioGoalsController;
  private readonly service: PortfolioGoalService;

  private constructor(service: PortfolioGoalService) {
    this.service = service;
  }

  static getInstance(service: PortfolioGoalService) {
    if (!GetPortfolioGoalsController.INSTANCE)
      GetPortfolioGoalsController.INSTANCE = new GetPortfolioGoalsController(
        service
      );

    return GetPortfolioGoalsController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, query } = req;
    const { portfolioId } = await validate(GetPortfolioGoalsSchema, query);

    return res
      .status(200)
      .json(await this.service.getAll({ userId: user.id, portfolioId }));
  }
}

export class CreatePortfolioGoalController implements Controller {
  private static INSTANCE: CreatePortfolioGoalController;
  private readonly service: PortfolioGoalService;

  private constructor(service: PortfolioGoalService) {
    this.service = service;
  }

  static getInstance(service: PortfolioGoalService) {
    if (!CreatePortfolioGoalController.INSTANCE)
      CreatePortfolioGoalController.INSTANCE =
        new CreatePortfolioGoalController(service);

    return CreatePortfolioGoalController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;
    const payload = await validate(CreatePortfolioGoalSchema, body);

    return res
      .status(201)
      .json(await this.service.create({ userId: user.id, ...payload }));
  }
}

export class UpdatePortfolioGoalController implements Controller {
  private static INSTANCE: UpdatePortfolioGoalController;
  private readonly service: PortfolioGoalService;

  private constructor(service: PortfolioGoalService) {
    this.service = service;
  }

  static getInstance(service: PortfolioGoalService) {
    if (!UpdatePortfolioGoalController.INSTANCE)
      UpdatePortfolioGoalController.INSTANCE =
        new UpdatePortfolioGoalController(service);

    return UpdatePortfolioGoalController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, params, body } = req;
    const { id } = await validate(PortfolioGoalIdSchema, params);
    const payload = await validate(UpdatePortfolioGoalSchema, body);

    return res
      .status(200)
      .json(await this.service.update({ userId: user.id, id, ...payload }));
  }
}

export class DeletePortfolioGoalController implements Controller {
  private static INSTANCE: DeletePortfolioGoalController;
  private readonly service: PortfolioGoalService;

  private constructor(service: PortfolioGoalService) {
    this.service = service;
  }

  static getInstance(service: PortfolioGoalService) {
    if (!DeletePortfolioGoalController.INSTANCE)
      DeletePortfolioGoalController.INSTANCE =
        new DeletePortfolioGoalController(service);

    return DeletePortfolioGoalController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, params } = req;
    const { id } = await validate(PortfolioGoalIdSchema, params);

    return res
      .status(200)
      .json(await this.service.delete({ userId: user.id, id }));
  }
}

export class SimulatePortfolioGoalController implements Controller {
  private static INSTANCE: SimulatePortfolioGoalController;
  private readonly service: PortfolioGoalService;

  private constructor(service: PortfolioGoalService) {
    this.service = service;
  }

  static getInstance(service: PortfolioGoalService) {
    if (!SimulatePortfolioGoalController.INSTANCE)
      SimulatePortfolioGoalController.INSTANCE =
        new SimulatePortfolioGoalController(service);

    return SimulatePortfolioGoalController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, body } = req;
    const payload = await validate(SimulatePortfolioGoalSchema, body);

    return res
      .status(200)
      .json(await this.service.simulate({ userId: user.id, ...payload }));
  }
}
