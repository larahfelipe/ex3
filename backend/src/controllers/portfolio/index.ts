import type { Request, Response } from 'express';

import {
  AssetRepository,
  EconomicSeriesRepository,
  ExchangeRateRepository,
  FinanceReportRepository,
  InstrumentRepository,
  MarketQuoteRepository,
  PortfolioGoalRepository,
  PortfolioRepository,
  RecurringExpenseRepository,
  TransactionRepository
} from '@/infra/database';
import { BcbSgsProvider, YahooFinanceProvider } from '@/infra/market-data';
import {
  GetEconomicSeriesService,
  GetExchangeRateHistoryService,
  GetPriceHistoryService
} from '@/services/market-data';
import {
  CreatePortfolioService,
  DeletePortfolioService,
  GetAllocationContributionService,
  GetAllPortfoliosService,
  GetConsolidatedPortfolioService,
  GetNetWorthService,
  GetPortfolioAllocationService,
  GetPortfolioIncomeService,
  GetPortfolioOverviewService,
  GetPortfolioPerformanceService,
  GetPortfolioPositionService,
  GetPortfolioPositionsService,
  GetPortfolioService,
  GetPositionFundamentalsService,
  GetPositionIndicatorsService,
  PortfolioGoalService,
  ReorderPortfoliosService,
  UpdateAllocationTargetsService,
  UpdateAssetAllocationTargetsService,
  UpdatePortfolioService
} from '@/services/portfolio';

import { CreatePortfolioController } from './CreatePortfolioController';
import { DeletePortfolioController } from './DeletePortfolioController';
import { GetAllocationContributionController } from './GetAllocationContributionController';
import { GetAllPortfoliosController } from './GetAllPortfoliosController';
import { GetConsolidatedPortfolioController } from './GetConsolidatedPortfolioController';
import { GetNetWorthController } from './GetNetWorthController';
import { GetPortfolioAllocationController } from './GetPortfolioAllocationController';
import { GetPortfolioController } from './GetPortfolioController';
import { GetPortfolioIncomeController } from './GetPortfolioIncomeController';
import { GetPortfolioOverviewController } from './GetPortfolioOverviewController';
import { GetPortfolioPerformanceController } from './GetPortfolioPerformanceController';
import { GetPortfolioPositionController } from './GetPortfolioPositionController';
import { GetPortfolioPositionsController } from './GetPortfolioPositionsController';
import { GetPositionFundamentalsController } from './GetPositionFundamentalsController';
import { GetPositionIndicatorsController } from './GetPositionIndicatorsController';
import {
  CreatePortfolioGoalController,
  DeletePortfolioGoalController,
  GetPortfolioGoalsController,
  SimulatePortfolioGoalController,
  UpdatePortfolioGoalController
} from './PortfolioGoalControllers';
import { ReorderPortfoliosController } from './ReorderPortfoliosController';
import { UpdateAllocationTargetsController } from './UpdateAllocationTargetsController';
import { UpdateAssetAllocationTargetsController } from './UpdateAssetAllocationTargetsController';
import { UpdatePortfolioController } from './UpdatePortfolioController';

export const createPortfolioControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const createPortfolioService =
    CreatePortfolioService.getInstance(portfolioRepository);

  const createPortfolioController = CreatePortfolioController.getInstance(
    createPortfolioService
  );

  return createPortfolioController.handle(req, res);
};

export const updatePortfolioControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const updatePortfolioService =
    UpdatePortfolioService.getInstance(portfolioRepository);

  const updatePortfolioController = UpdatePortfolioController.getInstance(
    updatePortfolioService
  );

  return updatePortfolioController.handle(req, res);
};

export const deletePortfolioControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const deletePortfolioService =
    DeletePortfolioService.getInstance(portfolioRepository);

  const deletePortfolioController = DeletePortfolioController.getInstance(
    deletePortfolioService
  );

  return deletePortfolioController.handle(req, res);
};

export const reorderPortfoliosControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const reorderPortfoliosService =
    ReorderPortfoliosService.getInstance(portfolioRepository);

  const reorderPortfoliosController = ReorderPortfoliosController.getInstance(
    reorderPortfoliosService
  );

  return reorderPortfoliosController.handle(req, res);
};

export const getAllPortfoliosControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const getAllPortfoliosService =
    GetAllPortfoliosService.getInstance(portfolioRepository);

  const getAllPortfoliosController = GetAllPortfoliosController.getInstance(
    getAllPortfoliosService
  );

  return getAllPortfoliosController.handle(req, res);
};

export const getPortfolioControllerHandler = (req: Request, res: Response) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const getPortfolioService =
    GetPortfolioService.getInstance(portfolioRepository);

  const getPortfolioController =
    GetPortfolioController.getInstance(getPortfolioService);

  return getPortfolioController.handle(req, res);
};

const economicSeriesService = () =>
  GetEconomicSeriesService.getInstance(
    EconomicSeriesRepository.getInstance(),
    BcbSgsProvider.getInstance()
  );

export const getPortfolioAllocationControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getPortfolioAllocationService =
    GetPortfolioAllocationService.getInstance(
      assetRepository,
      portfolioRepository,
      marketDataProvider,
      economicSeriesService()
    );

  const getPortfolioAllocationController =
    GetPortfolioAllocationController.getInstance(getPortfolioAllocationService);

  return getPortfolioAllocationController.handle(req, res);
};

export const getPortfolioIncomeControllerHandler = (
  req: Request,
  res: Response
) => {
  const getPortfolioIncomeService = GetPortfolioIncomeService.getInstance(
    PortfolioRepository.getInstance(),
    TransactionRepository.getInstance()
  );

  const getPortfolioIncomeController = GetPortfolioIncomeController.getInstance(
    getPortfolioIncomeService
  );

  return getPortfolioIncomeController.handle(req, res);
};

export const getPortfolioOverviewControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getPortfolioOverviewService = GetPortfolioOverviewService.getInstance(
    assetRepository,
    portfolioRepository,
    marketDataProvider,
    economicSeriesService()
  );

  const getPortfolioOverviewController =
    GetPortfolioOverviewController.getInstance(getPortfolioOverviewService);

  return getPortfolioOverviewController.handle(req, res);
};

export const getPortfolioPerformanceControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const instrumentRepository = InstrumentRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const transactionRepository = TransactionRepository.getInstance();
  const marketQuoteRepository = MarketQuoteRepository.getInstance();
  const exchangeRateRepository = ExchangeRateRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();
  const getEconomicSeriesService = economicSeriesService();

  const getPortfolioPerformanceService =
    GetPortfolioPerformanceService.getInstance(
      assetRepository,
      instrumentRepository,
      portfolioRepository,
      transactionRepository,
      GetPriceHistoryService.getInstance(
        instrumentRepository,
        marketQuoteRepository,
        marketDataProvider,
        getEconomicSeriesService
      ),
      GetExchangeRateHistoryService.getInstance(
        exchangeRateRepository,
        marketDataProvider
      ),
      getEconomicSeriesService
    );

  const getPortfolioPerformanceController =
    GetPortfolioPerformanceController.getInstance(
      getPortfolioPerformanceService
    );

  return getPortfolioPerformanceController.handle(req, res);
};

export const getPortfolioPositionControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();
  const instrumentRepository = InstrumentRepository.getInstance();
  const transactionRepository = TransactionRepository.getInstance();

  const getPortfolioPositionService = GetPortfolioPositionService.getInstance(
    assetRepository,
    portfolioRepository,
    marketDataProvider,
    instrumentRepository,
    transactionRepository,
    economicSeriesService()
  );

  const getPortfolioPositionController =
    GetPortfolioPositionController.getInstance(getPortfolioPositionService);

  return getPortfolioPositionController.handle(req, res);
};

export const getPortfolioPositionsControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getPortfolioPositionsService = GetPortfolioPositionsService.getInstance(
    assetRepository,
    portfolioRepository,
    marketDataProvider,
    economicSeriesService()
  );

  const getPortfolioPositionsController =
    GetPortfolioPositionsController.getInstance(getPortfolioPositionsService);

  return getPortfolioPositionsController.handle(req, res);
};

export const getPositionFundamentalsControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getPositionFundamentalsService =
    GetPositionFundamentalsService.getInstance(
      assetRepository,
      portfolioRepository,
      marketDataProvider
    );

  const getPositionFundamentalsController =
    GetPositionFundamentalsController.getInstance(
      getPositionFundamentalsService
    );

  return getPositionFundamentalsController.handle(req, res);
};

export const getPositionIndicatorsControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const instrumentRepository = InstrumentRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const transactionRepository = TransactionRepository.getInstance();
  const marketQuoteRepository = MarketQuoteRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getPositionIndicatorsService = GetPositionIndicatorsService.getInstance(
    assetRepository,
    portfolioRepository,
    transactionRepository,
    GetPriceHistoryService.getInstance(
      instrumentRepository,
      marketQuoteRepository,
      marketDataProvider,
      economicSeriesService()
    )
  );

  const getPositionIndicatorsController =
    GetPositionIndicatorsController.getInstance(getPositionIndicatorsService);

  return getPositionIndicatorsController.handle(req, res);
};

export const updateAllocationTargetsControllerHandler = (
  req: Request,
  res: Response
) => {
  const portfolioRepository = PortfolioRepository.getInstance();

  const updateAllocationTargetsService =
    UpdateAllocationTargetsService.getInstance(portfolioRepository);

  const updateAllocationTargetsController =
    UpdateAllocationTargetsController.getInstance(
      updateAllocationTargetsService
    );

  return updateAllocationTargetsController.handle(req, res);
};

export const getAllocationContributionControllerHandler = (
  req: Request,
  res: Response
) => {
  const assetRepository = AssetRepository.getInstance();
  const portfolioRepository = PortfolioRepository.getInstance();
  const marketDataProvider = YahooFinanceProvider.getInstance();

  const getAllocationContributionService =
    GetAllocationContributionService.getInstance(
      assetRepository,
      portfolioRepository,
      marketDataProvider,
      economicSeriesService()
    );

  const getAllocationContributionController =
    GetAllocationContributionController.getInstance(
      getAllocationContributionService
    );

  return getAllocationContributionController.handle(req, res);
};

const consolidatedPortfolioService = () =>
  GetConsolidatedPortfolioService.getInstance(
    AssetRepository.getInstance(),
    PortfolioRepository.getInstance(),
    TransactionRepository.getInstance(),
    YahooFinanceProvider.getInstance(),
    economicSeriesService()
  );

export const getConsolidatedPortfolioControllerHandler = (
  req: Request,
  res: Response
) =>
  GetConsolidatedPortfolioController.getInstance(
    consolidatedPortfolioService()
  ).handle(req, res);

export const updateAssetAllocationTargetsControllerHandler = (
  req: Request,
  res: Response
) => {
  const service = UpdateAssetAllocationTargetsService.getInstance(
    PortfolioRepository.getInstance()
  );

  return UpdateAssetAllocationTargetsController.getInstance(service).handle(
    req,
    res
  );
};

const goalService = () =>
  PortfolioGoalService.getInstance(
    PortfolioGoalRepository.getInstance(),
    PortfolioRepository.getInstance(),
    AssetRepository.getInstance(),
    TransactionRepository.getInstance(),
    YahooFinanceProvider.getInstance(),
    economicSeriesService()
  );

export const getPortfolioGoalsControllerHandler = (
  req: Request,
  res: Response
) => GetPortfolioGoalsController.getInstance(goalService()).handle(req, res);

export const createPortfolioGoalControllerHandler = (
  req: Request,
  res: Response
) => CreatePortfolioGoalController.getInstance(goalService()).handle(req, res);

export const updatePortfolioGoalControllerHandler = (
  req: Request,
  res: Response
) => UpdatePortfolioGoalController.getInstance(goalService()).handle(req, res);

export const deletePortfolioGoalControllerHandler = (
  req: Request,
  res: Response
) => DeletePortfolioGoalController.getInstance(goalService()).handle(req, res);

export const simulatePortfolioGoalControllerHandler = (
  req: Request,
  res: Response
) =>
  SimulatePortfolioGoalController.getInstance(goalService()).handle(req, res);

export const getNetWorthControllerHandler = (req: Request, res: Response) => {
  const service = GetNetWorthService.getInstance(
    consolidatedPortfolioService(),
    FinanceReportRepository.getInstance(),
    RecurringExpenseRepository.getInstance(),
    YahooFinanceProvider.getInstance()
  );

  return GetNetWorthController.getInstance(service).handle(req, res);
};
