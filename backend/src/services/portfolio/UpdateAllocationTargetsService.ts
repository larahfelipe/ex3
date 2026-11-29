import { PortfolioMessages } from '@/config/Constants';
import type { AllocationTarget } from '@/domain/models';
import { NotFoundError } from '@/errors';
import type { PortfolioRepository } from '@/infra/database';

export class UpdateAllocationTargetsService {
  private static INSTANCE: UpdateAllocationTargetsService;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(portfolioRepository: PortfolioRepository) {
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(portfolioRepository: PortfolioRepository) {
    if (!UpdateAllocationTargetsService.INSTANCE)
      UpdateAllocationTargetsService.INSTANCE =
        new UpdateAllocationTargetsService(portfolioRepository);

    return UpdateAllocationTargetsService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    targets
  }: UpdateAllocationTargetsService.DTO): Promise<UpdateAllocationTargetsService.Result> {
    const replacement = await this.portfolioRepository.replaceAllocationTargets(
      { id: portfolioId, userId, targets }
    );

    if (replacement.outcome === 'not-found')
      throw new NotFoundError(PortfolioMessages.NOT_FOUND);

    return {
      targets: replacement.targets,
      message:
        replacement.targets.length > 0
          ? PortfolioMessages.TARGETS_SAVED
          : PortfolioMessages.TARGETS_CLEARED
    };
  }
}

namespace UpdateAllocationTargetsService {
  export type DTO = {
    userId: string;
    portfolioId: string;
    targets: ReadonlyArray<AllocationTarget>;
  };
  export type Result = {
    targets: Array<AllocationTarget>;
    message: string;
  };
}
