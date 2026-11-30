import { ScrollView, StyleSheet } from 'react-native';

import type { SiggiFigure } from '@/data/siggi-figures';

import { SiggiCollectionGrid } from './siggi-collection-grid';

// `columns={figures.length}` lays the modal's grid out as a single row.
export function SiggiCollectionRow({
  figures,
  collectedIds,
  lang,
  t,
  onSelectFigure,
}: {
  figures: readonly SiggiFigure[];
  collectedIds: readonly string[];
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onSelectFigure?: (figure: SiggiFigure) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}>
      <SiggiCollectionGrid
        figures={figures}
        collectedIds={collectedIds}
        lang={lang}
        t={t}
        columns={figures.length}
        onSelectFigure={onSelectFigure}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
  },
});
