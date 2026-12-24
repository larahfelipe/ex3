import type { User } from '@/domain/models';
import { AuthorizationError } from '@/errors';
import type { UserRepository } from '@/infra/database';
import type { Page } from '@/interfaces';

export class GetAllUsersService {
  private static INSTANCE: GetAllUsersService;
  private readonly userRepository: UserRepository;

  private constructor(userRepository: UserRepository) {
    this.userRepository = userRepository;
  }

  static getInstance(userRepository: UserRepository) {
    if (!GetAllUsersService.INSTANCE)
      GetAllUsersService.INSTANCE = new GetAllUsersService(userRepository);

    return GetAllUsersService.INSTANCE;
  }

  async execute({
    isAdmin,
    page,
    pageSize
  }: GetAllUsersService.DTO): Promise<GetAllUsersService.Result> {
    if (!isAdmin) throw new AuthorizationError();

    return this.userRepository.getAll({ page, pageSize });
  }
}

namespace GetAllUsersService {
  export type DTO = Pick<User, 'isAdmin'> & Record<'page' | 'pageSize', number>;
  export type Result = Page<
    Omit<User, 'password' | 'sessionVersion' | 'portfolios'>
  >;
}
