import { z } from 'zod';

export const InvitationIdSchema = z.object({
  id: z.uuid('Invitation id must be a valid UUID')
});
