import { Router, type Application } from 'express';

import {
  createInvitationControllerHandler,
  getInvitationsControllerHandler,
  revokeInvitationControllerHandler
} from '@/controllers/invitation';
import { authMiddleware } from '@/middleware';

const invitationRouter = Router();

invitationRouter.get(
  '/v1/invitations',
  authMiddleware,
  getInvitationsControllerHandler as Application
);

invitationRouter.post(
  '/v1/invitations',
  authMiddleware,
  createInvitationControllerHandler as Application
);

invitationRouter.delete(
  '/v1/invitations/:id',
  authMiddleware,
  revokeInvitationControllerHandler as Application
);

export { invitationRouter };
