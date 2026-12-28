import { Router } from 'express';

import { assetRouter } from './AssetRoutes';
import { financeRouter } from './FinanceRoutes';
import { healthRouter } from './HealthRoutes';
import { instrumentRouter } from './InstrumentRoutes';
import { invitationRouter } from './InvitationRoutes';
import { portfolioRouter } from './PortfolioRoutes';
import { transactionImportRouter } from './TransactionImportRoutes';
import { transactionRouter } from './TransactionRoutes';
import { userRouter } from './UserRoutes';

const router = Router();

router.use(assetRouter);
router.use(financeRouter);
router.use(instrumentRouter);
router.use(invitationRouter);
router.use(portfolioRouter);
router.use(transactionImportRouter);
router.use(transactionRouter);
router.use(userRouter);

export { healthRouter, router };
