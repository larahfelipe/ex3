import { AssetMessages, PortfolioMessages } from '@/config/Constants';
import type { AssetAllocationTarget } from '@/domain/models';
import { NotFoundError } from '@/errors';
import type { PortfolioRepository } from '@/infra/database';

export class UpdateAssetAllocationTargetsService {
  private static INSTANCE: UpdateAssetAllocationTargetsService;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(portfolioRepository: PortfolioRepository) {
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(portfolioRepository: PortfolioRepository) {
    if (!UpdateAssetAllocationTargetsService.INSTANCE)
      UpdateAssetAllocationTargetsService.INSTANCE =
        new UpdateAssetAllocationTargetsService(portfolioRepository);

    return UpdateAssetAllocationTargetsService.INSTANCE;
  }

  async execute({
    userId,
    portfolioId,
    targets
  }: UpdateAssetAllocationTargetsService.DTO): Promise<UpdateAssetAllocationTargetsService.Result> {
    const result = await this.portfolioRepository.replaceAssetAllocationTargets(
      {
        id: portfolioId,
        userId,
        targets
      }
    );

    if (result.outcome === 'not-found')
      throw new NotFoundError(PortfolioMessages.NOT_FOUND);

    if (result.outcome === 'asset-not-found')
      throw new NotFoundError(AssetMessages.NOT_FOUND);

    return {
      targets: result.targets,
      message:
        result.targets.length === 0
          ? PortfolioMessages.ASSET_TARGETS_CLEARED
          : PortfolioMessages.ASSET_TARGETS_SAVED
    };
  }
}

namespace UpdateAssetAllocationTargetsService {
  export type DTO = {
    userId: string;
    portfolioId: string;
    targets: ReadonlyArray<
      Record<'symbol' | 'share', string> &
        Partial<Record<'tolerance', string | null>>
    >;
  };
  export type Result = {
    targets: Array<AssetAllocationTarget & Record<'name', string>>;
    message: string;
  };
}
