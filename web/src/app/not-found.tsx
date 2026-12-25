import type { Metadata } from 'next';
import Link from 'next/link';

import { APP_ROUTES } from '@/common/constants';
import { Button, Card } from '@/components/ui';
import { getServerTranslator } from '@/i18n/server';

const NOT_FOUND_STATUS = 404;

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getServerTranslator('navigation.pages'))('notFound')
});

export default async function NotFound() {
  const t = await getServerTranslator('common.notFound');

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-lg p-6 sm:p-10">
        <p className="font-display text-[clamp(6rem,28vw,10rem)] leading-[0.8] font-semibold tracking-[-0.02em] tabular-nums">
          {NOT_FOUND_STATUS}
        </p>

        <div className="mt-10 space-y-2">
          <h1 className="font-display text-xl font-semibold tracking-[-0.015em] text-balance sm:text-2xl">
            {t('title')}
          </h1>

          <p className="max-w-sm text-sm text-pretty text-muted-foreground">
            {t('description')}
          </p>
        </div>

        <Button asChild variant="secondary" className="mt-6 max-sm:w-full">
          <Link href={APP_ROUTES.Protected.Overview}>{t('action')}</Link>
        </Button>
      </Card>
    </main>
  );
}
