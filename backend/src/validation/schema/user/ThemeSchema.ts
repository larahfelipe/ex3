import { z } from 'zod';

import { SUPPORTED_THEMES } from '@/domain/Theme';

export const ThemeSchema = z.enum(
  SUPPORTED_THEMES,
  `Theme must be one of ${SUPPORTED_THEMES.join(', ')}`
);
