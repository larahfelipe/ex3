import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { InvitationService } from '@/services/invitation';
import { validate } from '@/validation';
import { InvitationIdSchema, PageQuerySchema } from '@/validation/schema';

export class GetInvitationsController implements Controller {
  private static INSTANCE: GetInvitationsController;
  private readonly service: InvitationService;

  private constructor(service: InvitationService) {
    this.service = service;
  }

  static getInstance(service: InvitationService) {
    if (!GetInvitationsController.INSTANCE)
      GetInvitationsController.INSTANCE = new GetInvitationsController(service);

    return GetInvitationsController.INSTANCE;
  }

  async handle({ user, query }: ControllerRequest, res: Response) {
    const requestedPage = await validate(PageQuerySchema, query);

    return res.status(200).json(await this.service.getAll(user, requestedPage));
  }
}

export class CreateInvitationController implements Controller {
  private static INSTANCE: CreateInvitationController;
  private readonly service: InvitationService;

  private constructor(service: InvitationService) {
    this.service = service;
  }

  static getInstance(service: InvitationService) {
    if (!CreateInvitationController.INSTANCE)
      CreateInvitationController.INSTANCE = new CreateInvitationController(
        service
      );

    return CreateInvitationController.INSTANCE;
  }

  async handle({ user }: ControllerRequest, res: Response) {
    return res.status(201).json(await this.service.create(user));
  }
}

export class RevokeInvitationController implements Controller {
  private static INSTANCE: RevokeInvitationController;
  private readonly service: InvitationService;

  private constructor(service: InvitationService) {
    this.service = service;
  }

  static getInstance(service: InvitationService) {
    if (!RevokeInvitationController.INSTANCE)
      RevokeInvitationController.INSTANCE = new RevokeInvitationController(
        service
      );

    return RevokeInvitationController.INSTANCE;
  }

  async handle({ user, params }: ControllerRequest, res: Response) {
    const { id } = await validate(InvitationIdSchema, params);

    return res.status(200).json(await this.service.revoke(user, id));
  }
}
