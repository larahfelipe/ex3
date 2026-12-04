import type { Metadata } from 'next';

import { getServerTranslator } from '@/i18n/server';

import { NetWorthView } from './_components/net-worth-view';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getServerTranslator('navigation.pages'))('netWorth')
});

export default function Page() {
  return <NetWorthView />;
}
