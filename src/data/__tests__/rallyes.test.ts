import { rallyes, validateRallyes } from '../rallyes';

describe('Rallye Data', () => {
  it('contains valid challenge references for all rallyes', () => {
    expect(() => validateRallyes(rallyes)).not.toThrow();
  });

  it('has unique IDs', () => {
    const ids = rallyes.map((r) => r.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('has bilingual content', () => {
    for (const rallye of rallyes) {
      expect(rallye.title.de).toBeTruthy();
      expect(rallye.title.en).toBeTruthy();
      expect(rallye.description.de).toBeTruthy();
      expect(rallye.description.en).toBeTruthy();
    }
  });
});
