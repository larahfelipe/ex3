import { Router, type Application } from 'express';

import {
  createPortfolioControllerHandler,
  createPortfolioGoalControllerHandler,
  deletePortfolioControllerHandler,
  deletePortfolioGoalControllerHandler,
  getAllocationContributionControllerHandler,
  getAllPortfoliosControllerHandler,
  getConsolidatedPortfolioControllerHandler,
  getNetWorthControllerHandler,
  getPortfolioAllocationControllerHandler,
  getPortfolioControllerHandler,
  getPortfolioGoalsControllerHandler,
  getPortfolioIncomeControllerHandler,
  getPortfolioOverviewControllerHandler,
  getPortfolioPerformanceControllerHandler,
  getPortfolioPositionControllerHandler,
  getPortfolioPositionsControllerHandler,
  getPositionFundamentalsControllerHandler,
  getPositionIndicatorsControllerHandler,
  reorderPortfoliosControllerHandler,
  simulatePortfolioGoalControllerHandler,
  updateAllocationTargetsControllerHandler,
  updateAssetAllocationTargetsControllerHandler,
  updatePortfolioControllerHandler,
  updatePortfolioGoalControllerHandler
} from '@/controllers/portfolio';
import { authMiddleware } from '@/middleware';

const portfolioRouter = Router();

portfolioRouter.get(
  '/v1/portfolio',
  authMiddleware,
  getPortfolioControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/allocation',
  authMiddleware,
  getPortfolioAllocationControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/allocation/contribution',
  authMiddleware,
  getAllocationContributionControllerHandler as Application
);

portfolioRouter.put(
  '/v1/portfolio/allocation/targets',
  authMiddleware,
  updateAllocationTargetsControllerHandler as Application
);

portfolioRouter.put(
  '/v1/portfolio/allocation/asset-targets',
  authMiddleware,
  updateAssetAllocationTargetsControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/goals',
  authMiddleware,
  getPortfolioGoalsControllerHandler as Application
);

portfolioRouter.post(
  '/v1/portfolio/goals',
  authMiddleware,
  createPortfolioGoalControllerHandler as Application
);

portfolioRouter.post(
  '/v1/portfolio/goals/simulate',
  authMiddleware,
  simulatePortfolioGoalControllerHandler as Application
);

portfolioRouter.patch(
  '/v1/portfolio/goals/:id',
  authMiddleware,
  updatePortfolioGoalControllerHandler as Application
);

portfolioRouter.delete(
  '/v1/portfolio/goals/:id',
  authMiddleware,
  deletePortfolioGoalControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolios/consolidated',
  authMiddleware,
  getConsolidatedPortfolioControllerHandler as Application
);

portfolioRouter.get(
  '/v1/net-worth',
  authMiddleware,
  getNetWorthControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/income',
  authMiddleware,
  getPortfolioIncomeControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/overview',
  authMiddleware,
  getPortfolioOverviewControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/performance',
  authMiddleware,
  getPortfolioPerformanceControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/positions',
  authMiddleware,
  getPortfolioPositionsControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/positions/:symbol',
  authMiddleware,
  getPortfolioPositionControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/positions/:symbol/indicators',
  authMiddleware,
  getPositionIndicatorsControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolio/positions/:symbol/fundamentals',
  authMiddleware,
  getPositionFundamentalsControllerHandler as Application
);

portfolioRouter.get(
  '/v1/portfolios',
  authMiddleware,
  getAllPortfoliosControllerHandler as Application
);

portfolioRouter.put(
  '/v1/portfolios/order',
  authMiddleware,
  reorderPortfoliosControllerHandler as Application
);

portfolioRouter.post(
  '/v1/portfolio',
  authMiddleware,
  createPortfolioControllerHandler as Application
);

portfolioRouter.patch(
  '/v1/portfolio',
  authMiddleware,
  updatePortfolioControllerHandler as Application
);

portfolioRouter.delete(
  '/v1/portfolio',
  authMiddleware,
  deletePortfolioControllerHandler as Application
);

export { portfolioRouter };
