import { parentPort, workerData } from 'node:worker_threads';

import { ImportLimits } from '@/config/Constants';
import {
  readImportRows,
  type ImportReading,
  type ImportWorkbook
} from '@/domain/transaction-import';
import {
  readSpreadsheet,
  SheetFormatError,
  type Spreadsheet
} from '@/infra/spreadsheet';

export type ImportFileWorkerInput = Record<'content', Uint8Array> &
  Record<'today', string>;

export type ImportFileWorkerOutput =
  | (Record<'outcome', 'read'> &
      Record<'format', Spreadsheet['format']> &
      Record<'reading', ImportReading>)
  | (Record<'outcome', 'refused'> & Record<'reason', SheetFormatError.Reason>);

const SPREADSHEET_LIMITS = {
  maxSheets: ImportLimits.SHEETS,
  maxRows: ImportLimits.SHEET_ROWS,
  maxColumns: ImportLimits.COLUMNS,
  maxCellLength: ImportLimits.CELL_LENGTH,
  maxEntries: ImportLimits.ZIP_ENTRIES,
  maxEntryBytes: ImportLimits.ZIP_ENTRY_BYTES,
  maxTotalBytes: ImportLimits.ZIP_TOTAL_BYTES
};

const decimalSeparatorOf = (spreadsheet: Spreadsheet): ',' | '.' =>
  spreadsheet.format === 'csv' && spreadsheet.delimiter === ',' ? '.' : ',';

const readFile = ({
  content,
  today
}: ImportFileWorkerInput): ImportFileWorkerOutput => {
  let spreadsheet: Spreadsheet;

  try {
    spreadsheet = readSpreadsheet(
      Buffer.from(content.buffer, content.byteOffset, content.byteLength),
      SPREADSHEET_LIMITS
    );
  } catch (error) {
    if (error instanceof SheetFormatError)
      return { outcome: 'refused', reason: error.reason };

    throw error;
  }

  const workbook: ImportWorkbook = {
    sheets: spreadsheet.sheets,
    date1904: spreadsheet.format === 'xlsx' && spreadsheet.date1904,
    decimalSeparator: decimalSeparatorOf(spreadsheet)
  };

  return {
    outcome: 'read',
    format: spreadsheet.format,
    reading: readImportRows(workbook, {
      today,
      maxRows: ImportLimits.DATA_ROWS
    })
  };
};

parentPort?.postMessage(readFile(workerData as ImportFileWorkerInput));
