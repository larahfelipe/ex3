import type {
  Prisma,
  TransactionImport as TransactionImportRow
} from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { ImportLimits } from '@/config/Constants';
import {
  rebuildPosition,
  type LedgerRefusal,
  type RebuiltPosition
} from '@/domain/PositionLedger';
import {
  importKeysOf,
  planImport,
  resolveImportAssets,
  type ExistingTransaction,
  type ImportPlan,
  type KnownInstrument,
  type ListingResolution,
  type PositionFigures,
  type ReadRow,
  type RecordedEntry
} from '@/domain/transaction-import';
import type { Page } from '@/interfaces';

import { PrismaClient } from './PrismaClient';
import { recordTransactionEvents } from './TransactionEvents';

type Client = Prisma.TransactionClient | PrismaClient;

export type TransactionImport = Omit<TransactionImportRow, 'fileDigest'> &
  Record<'transactionCount', number>;

const IMPORT_COLUMNS = {
  id: true,
  fileName: true,
  formats: true,
  rowCount: true,
  importedCount: true,
  openedInstrumentIds: true,
  createdAt: true,
  undoneAt: true,
  portfolioId: true
} as const;

const IMPORT_SELECTION = {
  ...IMPORT_COLUMNS,
  _count: { select: { transactions: true } }
} as const;

const toTransactionImport = ({
  _count,
  ...row
}: Prisma.TransactionImportGetPayload<{
  select: typeof IMPORT_SELECTION;
}>): TransactionImport => ({ ...row, transactionCount: _count.transactions });

const LEDGER_SELECTION = {
  id: true,
  instrumentId: true,
  sequence: true,
  type: true,
  quantity: true,
  unitPrice: true,
  fees: true,
  taxes: true,
  currency: true,
  executedAt: true,
  importKey: true
} as const;

const symbolsOf = (rows: ReadonlyArray<ReadRow>) => [
  ...new Set(
    rows.flatMap(({ mapped }) =>
      mapped.outcome === 'entry' ? [mapped.entry.symbol] : []
    )
  )
];

const bySymbol = <Row extends Record<'symbol', string>>(
  rows: ReadonlyArray<Row>
) => {
  const instruments = new Map<string, Row>();

  for (const row of rows)
    if (!instruments.has(row.symbol)) instruments.set(row.symbol, row);

  return instruments;
};

const PRIVATE_FIRST = { ownerId: { sort: 'asc', nulls: 'last' } } as const;

/** What each of the file's symbols resolves to among the known instruments. */
const readKnownAssets = async (
  client: Client,
  { portfolioId, userId, rows }: TransactionImportRepository.PlanningScope
) => {
  const symbols = symbolsOf(rows);

  const [positions, instruments, aliases] = await Promise.all([
    client.position.findMany({
      where: { portfolioId, instrument: { symbol: { in: symbols } } },
      orderBy: { instrument: PRIVATE_FIRST },
      select: {
        instrumentId: true,
        instrument: { select: { symbol: true, name: true, currency: true } }
      }
    }),
    client.instrument.findMany({
      where: {
        symbol: { in: symbols },
        OR: [{ ownerId: userId }, { ownerId: null }]
      },
      orderBy: PRIVATE_FIRST,
      select: { id: true, symbol: true, name: true, currency: true }
    }),
    client.instrumentAlias.findMany({
      where: {
        oldSymbol: { in: symbols },
        OR: [{ userId }, { userId: null }]
      },
      orderBy: [
        { userId: { sort: 'asc', nulls: 'last' } },
        { effectiveAt: 'desc' }
      ],
      select: {
        oldSymbol: true,
        instrumentId: true,
        instrument: { select: { name: true, currency: true } }
      }
    })
  ]);

  const held = new Map<string, KnownInstrument>(
    [
      ...bySymbol(
        positions.map(({ instrumentId, instrument }) => ({
          instrumentId,
          ...instrument
        }))
      )
    ].map(([symbol, { instrumentId, name, currency }]) => [
      symbol,
      { instrumentId, name, currency }
    ])
  );
  const tracked = new Map<string, KnownInstrument>(
    [...bySymbol(instruments)]
      .filter(([symbol]) => !held.has(symbol))
      .map(([symbol, { id, name, currency }]) => [
        symbol,
        { instrumentId: id, name, currency }
      ])
  );

  const aliasTargets =
    aliases.length === 0
      ? new Set<string>()
      : new Set(
          (
            await client.position.findMany({
              where: {
                portfolioId,
                instrumentId: {
                  in: [
                    ...new Set(aliases.map(({ instrumentId }) => instrumentId))
                  ]
                }
              },
              select: { instrumentId: true }
            })
          ).map(({ instrumentId }) => instrumentId)
        );
  const seenAliases = new Set<string>();

  for (const alias of aliases) {
    if (seenAliases.has(alias.oldSymbol) || held.has(alias.oldSymbol)) continue;

    seenAliases.add(alias.oldSymbol);
    const resolved: KnownInstrument = {
      instrumentId: alias.instrumentId,
      name: alias.instrument.name,
      currency: alias.instrument.currency
    };

    if (aliasTargets.has(alias.instrumentId)) {
      tracked.delete(alias.oldSymbol);
      held.set(alias.oldSymbol, resolved);
    } else {
      tracked.set(alias.oldSymbol, resolved);
    }
  }

  return { symbols, held, tracked };
};

/** The known assets, the keys already imported and the held assets' ledger. */
const readPlanningState = async (
  client: Client,
  scope: TransactionImportRepository.PlanningScope
) => {
  const keys = importKeysOf(scope.rows).filter((key) => key !== null);

  const [known, imported] = await Promise.all([
    readKnownAssets(client, scope),
    client.transaction.findMany({
      where: { portfolioId: scope.portfolioId, importKey: { in: keys } },
      select: { importKey: true }
    })
  ]);
  const heldInstrumentIds = [
    ...new Set([...known.held.values()].map(({ instrumentId }) => instrumentId))
  ];
  const transactions: Array<ExistingTransaction> =
    heldInstrumentIds.length === 0
      ? []
      : await client.transaction.findMany({
          where: {
            portfolioId: scope.portfolioId,
            instrumentId: { in: heldInstrumentIds }
          },
          select: LEDGER_SELECTION
        });

  return {
    ...known,
    transactions,
    existingKeys: new Set(imported.flatMap(({ importKey }) => importKey ?? []))
  };
};

const planWith = (
  state: Awaited<ReturnType<typeof readPlanningState>>,
  {
    rows,
    listings,
    selection
  }: Pick<TransactionImportRepository.PlanParams, 'rows' | 'listings'> &
    Record<'selection', ReadonlySet<string> | null>
) =>
  planImport({
    rows,
    assets: resolveImportAssets(state.symbols, { ...state, listings }),
    transactions: state.transactions,
    existingKeys: state.existingKeys,
    selection
  });

const isSameSelection = (plan: ImportPlan, selection: ReadonlySet<string>) =>
  plan.recorded.length === selection.size &&
  plan.recorded.every(({ key }) => selection.has(key));

type SequencedRow = Record<'importKey', string> & Record<'sequence', bigint>;

/**
 * Inserts every transaction in one statement whatever their number: each
 * column travels as one array, which `unnest` turns back into rows, in the
 * planned order so the sequences follow it. The typed `createManyAndReturn`
 * binds a parameter per value, splits a large import into several statements
 * and spends most of its time building them.
 */
const insertTransactions = (
  transactionClient: Prisma.TransactionClient,
  {
    portfolioId,
    importId,
    recordedAt,
    entries
  }: Record<'portfolioId' | 'importId', string> &
    Record<'recordedAt', Date> &
    Record<
      'entries',
      ReadonlyArray<RecordedEntry & Record<'instrumentId', string>>
    >
) => {
  const recordedAtText = recordedAt.toISOString();
  const column = <Value>(valueOf: (entry: (typeof entries)[number]) => Value) =>
    entries.map(valueOf);

  return transactionClient.$queryRaw<Array<SequencedRow>>`
    INSERT INTO "transactions" (
      "id", "portfolioId", "instrumentId", "importId", "importKey",
      "importedRow", "type", "quantity", "unitPrice", "fees", "taxes",
      "currency", "executedAt", "broker", "notes", "createdAt", "updatedAt"
    )
    SELECT
      entry."id", ${portfolioId}, entry."instrumentId", ${importId},
      entry."importKey", entry."importedRow", entry."type", entry."quantity",
      entry."unitPrice", entry."fees", entry."taxes", entry."currency",
      entry."executedAt", entry."broker", entry."notes",
      ${recordedAtText}::timestamp(3), ${recordedAtText}::timestamp(3)
    FROM unnest(
      ${column(() => randomUUID())}::text[],
      ${column(({ instrumentId }) => instrumentId)}::text[],
      ${column(({ key }) => key)}::text[],
      ${column(({ format, source }) => JSON.stringify({ format, ...source }))}::jsonb[],
      ${column(({ entry }) => entry.type)}::"TransactionType"[],
      ${column(({ entry }) => entry.quantity)}::numeric[],
      ${column(({ entry }) => entry.unitPrice)}::numeric[],
      ${column(({ entry }) => entry.fees)}::numeric[],
      ${column(({ entry }) => entry.taxes)}::numeric[],
      ${column(({ entry }) => entry.currency)}::text[],
      ${column(({ executedAt }) => executedAt.toISOString())}::timestamp(3)[],
      ${column(({ entry }) => entry.broker)}::text[],
      ${column(({ entry }) => entry.notes)}::text[]
    ) WITH ORDINALITY AS entry(
      "id", "instrumentId", "importKey", "importedRow", "type", "quantity",
      "unitPrice", "fees", "taxes", "currency", "executedAt", "broker",
      "notes", "ordinality"
    )
    ORDER BY entry."ordinality"
    RETURNING "importKey", "sequence"
  `;
};

/** Stores the rebuilt figures of every held position in one statement. */
const storePositions = (
  transactionClient: Prisma.TransactionClient,
  portfolioId: string,
  positions: ReadonlyArray<[instrumentId: string, figures: PositionFigures]>
) =>
  transactionClient.$executeRaw`
    UPDATE "positions" AS position
    SET
      "quantity" = rebuilt."quantity",
      "averageCost" = rebuilt."averageCost",
      "investedValue" = rebuilt."investedValue"
    FROM unnest(
      ${positions.map(([instrumentId]) => instrumentId)}::text[],
      ${positions.map(([, { quantity }]) => quantity)}::numeric[],
      ${positions.map(([, { averageCost }]) => averageCost)}::numeric[],
      ${positions.map(([, { investedValue }]) => investedValue)}::numeric[]
    ) AS rebuilt("instrumentId", "quantity", "averageCost", "investedValue")
    WHERE position."portfolioId" = ${portfolioId}
      AND position."instrumentId" = rebuilt."instrumentId"
  `;

const isInPlannedOrder = (
  recorded: ReadonlyArray<SequencedRow>,
  planned: ReadonlyArray<RecordedEntry>
) => {
  const sequenceByKey = new Map(
    recorded.map(({ importKey, sequence }) => [importKey, sequence])
  );
  const sequences = planned.map(({ key }) => sequenceByKey.get(key));

  return (
    recorded.length === planned.length &&
    sequences.every(
      (sequence, index) =>
        sequence !== undefined &&
        (index === 0 || sequence > (sequences[index - 1] ?? sequence))
    )
  );
};

export class TransactionImportRepository {
  private static INSTANCE: TransactionImportRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!TransactionImportRepository.INSTANCE)
      TransactionImportRepository.INSTANCE = new TransactionImportRepository();

    return TransactionImportRepository.INSTANCE;
  }

  async getUnknownSymbols(params: TransactionImportRepository.PlanningScope) {
    const { symbols, held, tracked } = await readKnownAssets(
      this.prismaClient,
      params
    );

    return symbols.filter(
      (symbol) => !held.has(symbol) && !tracked.has(symbol)
    );
  }

  async plan(params: TransactionImportRepository.PlanParams) {
    const { selection = null, ...scope } = params;

    return planWith(await readPlanningState(this.prismaClient, scope), {
      ...scope,
      selection
    });
  }

  async record(
    params: TransactionImportRepository.RecordParams
  ): Promise<TransactionImportRepository.RecordOutcome> {
    const { portfolioId, userId, rows, listings, selection, file } = params;

    try {
      return await this.prismaClient.runSerializable(
        async (transactionClient) => {
          const state = await readPlanningState(transactionClient, {
            portfolioId,
            userId,
            rows
          });
          const plan = planWith(state, { rows, listings, selection });

          if (!isSameSelection(plan, selection))
            return { outcome: 'changed', plan };

          const recordedSymbols = new Set(
            plan.recorded.map(({ entry }) => entry.symbol)
          );
          const recordedAssets = plan.assets.filter(({ symbol }) =>
            recordedSymbols.has(symbol)
          );
          const instrumentIds = new Map(
            [...state.held, ...state.tracked].map(
              ([symbol, { instrumentId }]) => [symbol, instrumentId]
            )
          );
          const newListings = recordedAssets
            .filter(({ resolution }) => resolution === 'listed')
            .map(({ symbol }) => {
              const lookup = listings.get(symbol);

              if (lookup?.outcome !== 'listed')
                throw new Error(`No instrument resolved for ${symbol}`);

              return { symbol, listing: lookup.listing };
            });

          if (newListings.length > 0) {
            const created =
              await transactionClient.instrument.createManyAndReturn({
                data: newListings.map(({ listing }) => ({
                  symbol: listing.symbol,
                  name: listing.name,
                  type: listing.type,
                  market: listing.market,
                  currency: listing.currency,
                  ...(typeof listing.sector === 'string' && {
                    sector: listing.sector
                  }),
                  ownerId: userId
                })),
                select: { id: true, symbol: true }
              });
            const createdIds = new Map(
              created.map(({ id, symbol }) => [symbol, id])
            );

            for (const { symbol, listing } of newListings) {
              const instrumentId = createdIds.get(listing.symbol);

              if (instrumentId === undefined)
                throw new Error(`No instrument resolved for ${symbol}`);

              instrumentIds.set(symbol, instrumentId);
            }
          }

          const positions = new Map<
            string,
            Record<'figures', PositionFigures> & Record<'isOpened', boolean>
          >();

          for (const { symbol, resolution, after } of recordedAssets) {
            const instrumentId = instrumentIds.get(symbol);

            if (instrumentId === undefined)
              throw new Error(`No instrument resolved for ${symbol}`);
            if (after === null)
              throw new Error(`No position rebuilt for ${symbol}`);

            positions.set(instrumentId, {
              figures: after,
              isOpened: resolution !== 'held'
            });
          }

          const opened = [...positions].filter(([, { isOpened }]) => isOpened);
          const held = [...positions]
            .filter(([, { isOpened }]) => !isOpened)
            .map(([instrumentId, { figures }]): [string, PositionFigures] => [
              instrumentId,
              figures
            ]);
          const openedInstrumentIds = opened.map(
            ([instrumentId]) => instrumentId
          );

          if (opened.length > 0)
            await transactionClient.position.createMany({
              data: opened.map(
                ([
                  instrumentId,
                  {
                    figures: { quantity, averageCost, investedValue }
                  }
                ]) => ({
                  portfolioId,
                  instrumentId,
                  quantity,
                  averageCost,
                  investedValue
                })
              )
            });

          if (
            held.length > 0 &&
            (await storePositions(transactionClient, portfolioId, held)) !==
              held.length
          )
            throw new Error('A position the plan rebuilt was not stored');

          const transactionImport =
            await transactionClient.transactionImport.create({
              data: {
                portfolioId,
                fileName: file.name,
                fileDigest: file.digest,
                formats: file.formats,
                rowCount: rows.length,
                importedCount: plan.recorded.length,
                openedInstrumentIds
              },
              select: IMPORT_COLUMNS
            });

          const importedEntries = plan.recorded.map((recordedEntry) => {
            const instrumentId = instrumentIds.get(recordedEntry.entry.symbol);

            if (instrumentId === undefined)
              throw new Error(
                `No instrument resolved for ${recordedEntry.entry.symbol}`
              );

            return { ...recordedEntry, instrumentId };
          });
          const recorded = await insertTransactions(transactionClient, {
            portfolioId,
            importId: transactionImport.id,
            recordedAt: new Date(),
            entries: importedEntries
          });

          if (!isInPlannedOrder(recorded, plan.recorded))
            throw new Error(
              'Imported transactions were not sequenced in order'
            );

          await recordTransactionEvents(
            transactionClient,
            [
              ...Map.groupBy(
                importedEntries,
                ({ instrumentId }) => instrumentId
              )
            ].map(([instrumentId, entries]) => ({
              type: 'IMPORTED',
              portfolioId,
              instrumentId,
              importId: transactionImport.id,
              transactionCount: entries.length
            }))
          );

          return {
            outcome: 'recorded',
            transactionImport: {
              ...transactionImport,
              transactionCount: recorded.length
            },
            plan
          };
        },
        { timeout: ImportLimits.RECORD_TIMEOUT_MS }
      );
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error))
        return { outcome: 'conflict' };

      throw error;
    }
  }

  async getAll(
    params: TransactionImportRepository.GetAllParams
  ): Promise<Page<TransactionImport>> {
    const { portfolioId, page, pageSize } = params;
    const where = { portfolioId };

    const [total, rows] = await Promise.all([
      this.prismaClient.transactionImport.count({ where }),
      this.prismaClient.transactionImport.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: IMPORT_SELECTION
      })
    ]);

    return {
      items: rows.map(toTransactionImport),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async undo(
    params: TransactionImportRepository.UndoParams
  ): Promise<TransactionImportRepository.UndoOutcome> {
    const { id, userId } = params;

    return this.prismaClient.runSerializable(
      async (transactionClient) => {
        const transactionImport =
          await transactionClient.transactionImport.findFirst({
            where: { id, portfolio: { userId } },
            select: {
              portfolioId: true,
              openedInstrumentIds: true,
              undoneAt: true
            }
          });

        if (!transactionImport) return { outcome: 'not-found' };
        if (transactionImport.undoneAt !== null)
          return { outcome: 'already-undone' };

        const { portfolioId, openedInstrumentIds } = transactionImport;
        const imported = await transactionClient.transaction.groupBy({
          by: ['instrumentId'],
          where: { importId: id },
          _count: { _all: true }
        });
        const instrumentIds = [
          ...new Set([
            ...imported.map(({ instrumentId }) => instrumentId),
            ...openedInstrumentIds
          ])
        ];
        const ledger = await transactionClient.transaction.findMany({
          where: { portfolioId, instrumentId: { in: instrumentIds } },
          select: { ...LEDGER_SELECTION, importId: true }
        });
        const remainingByInstrument = Map.groupBy(
          ledger.filter(({ importId }) => importId !== id),
          ({ instrumentId }) => instrumentId
        );
        const rebuilt = new Map<string, RebuiltPosition>();

        for (const instrumentId of instrumentIds) {
          const rebuild = rebuildPosition(
            remainingByInstrument.get(instrumentId) ?? []
          );

          if (rebuild.outcome !== 'rebuilt') return rebuild;

          rebuilt.set(instrumentId, rebuild.position);
        }

        await transactionClient.transaction.deleteMany({
          where: { importId: id }
        });

        const closedInstrumentIds = new Set<string>();

        for (const [instrumentId, position] of rebuilt) {
          const isEmptied = !remainingByInstrument.has(instrumentId);

          if (isEmptied && openedInstrumentIds.includes(instrumentId)) {
            await transactionClient.transactionEvent.deleteMany({
              where: { portfolioId, instrumentId }
            });
            await transactionClient.position.deleteMany({
              where: { portfolioId, instrumentId }
            });
            closedInstrumentIds.add(instrumentId);
          } else
            await transactionClient.position.updateMany({
              where: { portfolioId, instrumentId },
              data: position
            });
        }

        await recordTransactionEvents(
          transactionClient,
          imported
            .filter(
              ({ instrumentId }) => !closedInstrumentIds.has(instrumentId)
            )
            .map(({ instrumentId, _count }) => ({
              type: 'IMPORT_UNDONE',
              portfolioId,
              instrumentId,
              importId: id,
              transactionCount: _count._all
            }))
        );

        await transactionClient.transactionImport.update({
          where: { id },
          data: { undoneAt: new Date() }
        });

        return { outcome: 'undone' };
      },
      { timeout: ImportLimits.RECORD_TIMEOUT_MS }
    );
  }
}

namespace TransactionImportRepository {
  export type PlanningScope = Record<'portfolioId' | 'userId', string> &
    Record<'rows', ReadonlyArray<ReadRow>>;
  export type PlanParams = PlanningScope &
    Record<'listings', ReadonlyMap<string, ListingResolution>> &
    Partial<Record<'selection', ReadonlySet<string> | null>>;
  export type RecordParams = PlanningScope &
    Record<'listings', ReadonlyMap<string, ListingResolution>> &
    Record<'selection', ReadonlySet<string>> &
    Record<
      'file',
      Record<'name' | 'digest', string> & Record<'formats', Array<string>>
    >;
  export type RecordOutcome =
    | (Record<'outcome', 'recorded'> &
        Record<'transactionImport', TransactionImport> &
        Record<'plan', ImportPlan>)
    | (Record<'outcome', 'changed'> & Record<'plan', ImportPlan>)
    | Record<'outcome', 'conflict'>;
  export type GetAllParams = Record<'portfolioId', string> &
    Record<'page' | 'pageSize', number>;
  export type UndoParams = Record<'id' | 'userId', string>;
  export type UndoOutcome =
    | { outcome: 'undone' }
    | { outcome: 'not-found' }
    | { outcome: 'already-undone' }
    | LedgerRefusal;
}
