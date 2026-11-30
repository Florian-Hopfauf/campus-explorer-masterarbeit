import { useTranslation } from 'react-i18next';

import type { AppLanguage } from '@/i18n';

/** Active language as a `LocalizedText` key; `de-AT` counts as German, others English. */
export function useAppLanguage(): AppLanguage {
  const { i18n } = useTranslation();
  return (i18n.language ?? '').startsWith('de') ? 'de' : 'en';
}
