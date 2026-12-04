export const SUPPORTED_THEMES = ['dark', 'light', 'system'] as const;

export type Theme = (typeof SUPPORTED_THEMES)[number];
