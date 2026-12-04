import type { Metadata } from 'next';

import { getServerTranslator } from '@/i18n/server';

import { IncomeView } from '../_components/income-view';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getServerTranslator('navigation.pages'))('income')
});

export default function Page() {
  return <IncomeView />;
}
