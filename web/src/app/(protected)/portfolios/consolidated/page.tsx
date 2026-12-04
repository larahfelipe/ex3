import { Suspense } from 'react';

import { ConsolidatedView } from './_components/consolidated-view';

export default function ConsolidatedPortfoliosPage() {
  return (
    <Suspense>
      <ConsolidatedView />
    </Suspense>
  );
}
