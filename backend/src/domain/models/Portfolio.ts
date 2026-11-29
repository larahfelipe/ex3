import type { Instrument } from './Instrument';
import type { Position } from './Position';

export type Portfolio = {
  id: string;
  name: string;
  baseCurrency: string;
  positions: Array<Position>;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AllocationTarget = Pick<Instrument, 'type'> &
  Record<'share', string>;
