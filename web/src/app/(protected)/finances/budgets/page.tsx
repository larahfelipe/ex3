import { Suspense } from 'react';

import type { Metadata } from 'next';

import { getServerTranslator } from '@/i18n/server';

import { BudgetsView } from '../_components/budgets-view';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getServerTranslator('navigation.pages'))('budgets')
});

export default function Page() {
  return (
    <Suspense>
      <BudgetsView />
    </Suspense>
  );
}
