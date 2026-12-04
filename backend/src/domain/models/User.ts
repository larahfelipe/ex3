import type { Portfolio } from './Portfolio';

export type User = {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  locale: string | null;
  theme: string | null;
  password: string;
  sessionVersion: number;
  isAdmin: boolean;
  portfolios: Array<Portfolio>;
  createdAt: Date;
  updatedAt: Date;
};
