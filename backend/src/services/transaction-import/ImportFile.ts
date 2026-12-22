import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';

import { ImportLimits, TransactionImportMessages } from '@/config/Constants';
import { formatCalendarDay } from '@/domain/CalendarDay';
import type { ListingSource } from '@/domain/MarketDataProvider';
import {
  importCurrenciesOf,
  pickListing,
  type ImportPlan,
  type ImportReading,
  type ListingResolution,
  type ReadRow
} from '@/domain/transaction-import';
import { DomainError, ThrottledError } from '@/errors';
import type { SheetFormatError, Spreadsheet } from '@/infra/spreadsheet';
import {
  createSerialWorker,
  WorkerBusyError,
  WorkerLimitError
} from '@/infra/workers';

import type {
  ImportFileWorkerInput,
  ImportFileWorkerOutput
} from './ImportFileWorker';

const readInWorker = createSerialWorker<
  ImportFileWorkerInput,
  ImportFileWorkerOutput
>({
  name: 'transaction-import',
  workerFile: join(__dirname, `ImportFileWorker${extname(__filename)}`),
  timeoutMs: ImportLimits.READ_TIMEOUT_MS,
  maxHeapMb: ImportLimits.READ_HEAP_MB,
  maxPendingPerKey: ImportLimits.PENDING_READS_PER_USER
});

const EXTENSIONS = {
  xlsx: '.xlsx',
  csv: '.csv'
} satisfies Record<Spreadsheet['format'], string>;

const FORMAT_MESSAGES = {
  unsupported: TransactionImportMessages.FILE_UNSUPPORTED,
  legacy: TransactionImportMessages.FILE_LEGACY,
  malformed: TransactionImportMessages.FILE_MALFORMED,
  'too-large': TransactionImportMessages.FILE_TOO_LARGE
} satisfies Record<SheetFormatError['reason'], string>;

const READING_MESSAGES = {
  unrecognized: TransactionImportMessages.FORMAT_UNRECOGNIZED,
  empty: TransactionImportMessages.NO_ROWS,
  'too-many-rows': TransactionImportMessages.TOO_MANY_ROWS
} satisfies Record<Exclude<ImportReading['outcome'], 'read'>, string>;

export type ImportFile = Record<'name' | 'digest', string> &
  Record<'formats', Array<string>> &
  Record<'rows', Array<ReadRow>>;

/** Reads a file in the import worker, where each user's reads take turns. */
export const readImportFile = async (
  {
    name,
    content,
    userId
  }: Record<'name' | 'userId', string> & Record<'content', Buffer>,
  now: Date = new Date()
): Promise<ImportFile> => {
  if (content.length === 0)
    throw new DomainError(TransactionImportMessages.NO_ROWS);

  if (content.length > ImportLimits.FILE_BYTES)
    throw new DomainError(TransactionImportMessages.FILE_TOO_LARGE);

  let output: ImportFileWorkerOutput;

  try {
    output = await readInWorker(
      { content, today: formatCalendarDay(now) },
      userId
    );
  } catch (error) {
    if (error instanceof WorkerLimitError)
      throw new DomainError(TransactionImportMessages.FILE_TOO_LARGE);
    if (error instanceof WorkerBusyError)
      throw new ThrottledError(TransactionImportMessages.READ_BUSY);

    throw error;
  }

  if (output.outcome === 'refused')
    throw new DomainError(FORMAT_MESSAGES[output.reason]);

  if (!name.toLowerCase().endsWith(EXTENSIONS[output.format]))
    throw new DomainError(TransactionImportMessages.FILE_UNSUPPORTED);

  const { reading } = output;

  if (reading.outcome !== 'read')
    throw new DomainError(READING_MESSAGES[reading.outcome]);

  return {
    name,
    digest: createHash('sha256').update(content).digest('hex'),
    formats: reading.formats,
    rows: reading.rows
  };
};

const inBatches = async <Item, Result>(
  items: ReadonlyArray<Item>,
  size: number,
  task: (item: Item) => Promise<Result>
) => {
  const results: Array<Result> = [];

  for (let start = 0; start < items.length; start += size)
    results.push(
      ...(await Promise.all(items.slice(start, start + size).map(task)))
    );

  return results;
};

export const lookUpListings = async (
  listingSource: ListingSource,
  {
    symbols,
    rows,
    described = new Set()
  }: Record<'symbols', ReadonlyArray<string>> &
    Record<'rows', ReadonlyArray<ReadRow>> &
    Partial<Record<'described', ReadonlySet<string>>>
): Promise<ReadonlyMap<string, ListingResolution>> => {
  const currencies = importCurrenciesOf(rows);
  const ordered = symbols.toSorted();
  const asked = ordered.slice(0, ImportLimits.NEW_ASSETS);
  const searches = await listingSource.findListings(
    new Map(asked.map((symbol) => [symbol, currencies.get(symbol) ?? null]))
  );

  const lookUp = async (symbol: string): Promise<ListingResolution> => {
    const search = searches.get(symbol);

    if (search === undefined || search.outcome === 'unavailable')
      return { outcome: 'unavailable' };

    const picked = pickListing(search.listings, currencies.get(symbol) ?? null);

    if (picked.outcome !== 'listed' || !described.has(symbol)) return picked;

    const description = await listingSource.describeListing(picked.listing);

    if (description.outcome === 'listed')
      return { outcome: 'listed', listing: description.listing };

    return description.outcome === 'not-found'
      ? { outcome: 'not-listed' }
      : { outcome: 'unavailable' };
  };

  const resolutions = await inBatches(
    asked,
    ImportLimits.LISTING_LOOKUP_CONCURRENCY,
    lookUp
  );

  return new Map<string, ListingResolution>([
    ...asked.map((symbol, index): [string, ListingResolution] => [
      symbol,
      resolutions[index]
    ]),
    ...ordered
      .slice(ImportLimits.NEW_ASSETS)
      .map((symbol): [string, ListingResolution] => [
        symbol,
        { outcome: 'skipped' }
      ])
  ]);
};

export const previewOf = (file: ImportFile, plan: ImportPlan) => ({
  file: { name: file.name, formats: file.formats },
  counts: plan.counts,
  selectedKeys: plan.recorded.map(({ key }) => key),
  assets: plan.assets,
  rows: plan.rows.map(({ source, ...row }) => ({
    ...row,
    sheet: source.sheet,
    rowNumber: source.rowNumber,
    cells: source.cells
  }))
});

export type ImportPreview = ReturnType<typeof previewOf>;
