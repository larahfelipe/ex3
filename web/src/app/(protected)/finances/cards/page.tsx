import { Suspense } from 'react';

import type { Metadata } from 'next';

import { getServerTranslator } from '@/i18n/server';

import { CardsView } from '../_components/cards-view';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getServerTranslator('navigation.pages'))('cards')
});

export default function Page() {
  return (
    <Suspense>
      <CardsView />
    </Suspense>
  );
}
