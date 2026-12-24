import type { Response } from 'express';

import type { Controller, ControllerRequest } from '@/interfaces';
import type { GetAllUsersService } from '@/services/user';
import { validate } from '@/validation';
import { PageQuerySchema } from '@/validation/schema';

export class GetAllUsersController implements Controller {
  private static INSTANCE: GetAllUsersController;
  private readonly getAllUsersService: GetAllUsersService;

  private constructor(getAllUsersService: GetAllUsersService) {
    this.getAllUsersService = getAllUsersService;
  }

  static getInstance(getAllUsersService: GetAllUsersService) {
    if (!GetAllUsersController.INSTANCE)
      GetAllUsersController.INSTANCE = new GetAllUsersController(
        getAllUsersService
      );

    return GetAllUsersController.INSTANCE;
  }

  async handle(req: ControllerRequest, res: Response) {
    const { user, query } = req;

    const { page, pageSize } = await validate(PageQuerySchema, query);

    const result = await this.getAllUsersService.execute({
      isAdmin: user.isAdmin,
      page,
      pageSize
    });

    return res.status(200).json(result);
  }
}
