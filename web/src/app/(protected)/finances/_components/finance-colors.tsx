import type { FC } from 'react';

import {
  Car,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Popcorn,
  Repeat,
  Shapes,
  ShoppingBag,
  Utensils,
  Zap,
  type LucideIcon
} from 'lucide-react';

import type { ExpenseCategory, ExpenseKind } from '@/app/api/v1/finances';
import { cn } from '@/lib/utils';

export const FINANCE_SERIES_COLORS = {
  planned: 'bg-chart-2',
  paid: 'bg-chart-1'
} as const;

export const EXPENSE_KIND_COLORS: Readonly<Record<ExpenseKind, string>> = {
  ONE_TIME: 'bg-chart-5',
  INSTALLMENT: 'bg-chart-4',
  RECURRING: 'bg-chart-7'
};

type CategoryLook = Record<'color' | 'tile', string> &
  Record<'icon', LucideIcon>;

const CATEGORY_LOOKS: Readonly<Record<ExpenseCategory, CategoryLook>> = {
  FOOD: {
    color: 'bg-chart-1',
    tile: 'bg-chart-1/12 text-chart-1',
    icon: Utensils
  },
  HOUSING: {
    color: 'bg-chart-2',
    tile: 'bg-chart-2/12 text-chart-2',
    icon: House
  },
  FINANCIAL: {
    color: 'bg-chart-3',
    tile: 'bg-chart-3/12 text-chart-3',
    icon: Landmark
  },
  SUBSCRIPTIONS: {
    color: 'bg-chart-4',
    tile: 'bg-chart-4/12 text-chart-4',
    icon: Repeat
  },
  UTILITIES: {
    color: 'bg-chart-5',
    tile: 'bg-chart-5/12 text-chart-5',
    icon: Zap
  },
  HEALTH: {
    color: 'bg-chart-6',
    tile: 'bg-chart-6/12 text-chart-6',
    icon: HeartPulse
  },
  EDUCATION: {
    color: 'bg-chart-7',
    tile: 'bg-chart-7/12 text-chart-7',
    icon: GraduationCap
  },
  TRANSPORTATION: {
    color: 'bg-chart-8',
    tile: 'bg-chart-8/12 text-chart-8',
    icon: Car
  },
  SHOPPING: {
    color: 'bg-chart-9',
    tile: 'bg-chart-9/12 text-chart-9',
    icon: ShoppingBag
  },
  LEISURE: {
    color: 'bg-chart-10',
    tile: 'bg-chart-10/12 text-chart-10',
    icon: Popcorn
  },
  OTHER: {
    color: 'bg-muted-foreground',
    tile: 'bg-muted-foreground/12 text-muted-foreground',
    icon: Shapes
  }
};

export const categoryColorOf = (category: ExpenseCategory) =>
  CATEGORY_LOOKS[category].color;

export const CategoryIcon: FC<
  Record<'category', ExpenseCategory> & Partial<Record<'className', string>>
> = ({ category, className }) => {
  const { icon: Icon, tile } = CATEGORY_LOOKS[category];

  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-md',
        tile,
        className
      )}
    >
      <Icon className="size-4" />
    </span>
  );
};
