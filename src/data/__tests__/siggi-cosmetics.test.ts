import { rallyes } from '@/data/rallyes';
import { cosmeticItems } from '@/data/siggi-cosmetics';
import { siggiFigures } from '@/data/siggi-figures';

// Every cosmetic must be unlockable through real progress.
describe('siggi-cosmetics unlock conditions are reachable', () => {
  it('never asks for more figures than exist', () => {
    for (const item of cosmeticItems) {
      if (item.unlock.kind === 'figures') {
        // Tuple so a failure names the offending item.
        expect([item.id, item.unlock.value <= siggiFigures.length]).toEqual([item.id, true]);
      }
    }
  });

  it('only references rallyes that exist', () => {
    const rallyeIds = new Set(rallyes.map((r) => r.id));
    for (const item of cosmeticItems) {
      if (item.unlock.kind === 'rallye') {
        expect([item.id, rallyeIds.has(item.unlock.rallyeId)]).toEqual([item.id, true]);
      }
    }
  });
});
