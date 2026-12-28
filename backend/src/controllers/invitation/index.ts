import type { Request, Response } from 'express';

import { InvitationRepository } from '@/infra/database';
import { InvitationService } from '@/services/invitation';

import {
  CreateInvitationController,
  GetInvitationsController,
  RevokeInvitationController
} from './InvitationControllers';

const invitationService = () =>
  InvitationService.getInstance(InvitationRepository.getInstance());

export const getInvitationsControllerHandler = (req: Request, res: Response) =>
  GetInvitationsController.getInstance(invitationService()).handle(req, res);

export const createInvitationControllerHandler = (
  req: Request,
  res: Response
) =>
  CreateInvitationController.getInstance(invitationService()).handle(req, res);

export const revokeInvitationControllerHandler = (
  req: Request,
  res: Response
) =>
  RevokeInvitationController.getInstance(invitationService()).handle(req, res);
