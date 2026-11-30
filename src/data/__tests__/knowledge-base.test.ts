import { campusPois } from '@/data/campus-pois';
import { services } from '@/data/services';
import {
  deriveServiceKnowledgeEntries,
  knowledgeBase,
  validateKnowledgeBase,
} from '../knowledge-base';

describe('deriveServiceKnowledgeEntries', () => {
  const poi = {
    id: 'poi-1',
    name: 'Test Library',
    category: 'library' as const,
    coordinate: [8, 50] as [number, number],
    description: { de: 'x', en: 'x' },
    openingHours: { de: 'Mo-Fr 9-18', en: 'Mon-Fri 9am-6pm' },
  };

  it('states verified hours from the linked POI as fact', () => {
    const service = {
      id: 'svc-1',
      name: 'Test Library',
      responsibility: { de: 'Bücher.', en: 'Books.' },
      poiId: 'poi-1',
      hoursVerified: true,
    };
    const [entry] = deriveServiceKnowledgeEntries([service], [poi]);
    expect(entry.answer.de).toBe('Bücher. Öffnungszeiten: Mo-Fr 9-18.');
    expect(entry.answer.en).toBe('Books. Hours: Mon-Fri 9am-6pm.');
    expect(entry.sourceRef).toEqual({ serviceId: 'svc-1', poiId: 'poi-1' });
  });

  it('flags hours as unconfirmed unless they were verified', () => {
    const service = {
      id: 'svc-1',
      name: 'Test Library',
      responsibility: { de: 'Bücher.', en: 'Books.' },
      poiId: 'poi-1',
    };
    const [entry] = deriveServiceKnowledgeEntries([service], [poi]);
    expect(entry.answer.de).toBe(
      'Bücher. Öffnungszeiten (noch nicht bestätigt, bitte vor dem Besuch prüfen): Mo-Fr 9-18.'
    );
    expect(entry.answer.en).toBe(
      'Books. Hours (not yet confirmed, please check before visiting): Mon-Fri 9am-6pm.'
    );
  });

  it("uses the service's own hours over the POI's (single source)", () => {
    const service = {
      id: 'svc-1',
      name: 'Test Library',
      responsibility: { de: 'Bücher.', en: 'Books.' },
      poiId: 'poi-1',
      hours: { de: 'Mo 8-9', en: 'Mon 8-9am' },
      hoursVerified: true,
    };
    const [entry] = deriveServiceKnowledgeEntries([service], [poi]);
    expect(entry.answer.en).toBe('Books. Hours: Mon 8-9am.');
  });

  it('includes phone, email and address when the service has them', () => {
    const service = {
      id: 'svc-3',
      name: 'Test Office',
      responsibility: { de: 'Beratung.', en: 'Counseling.' },
      phone: '+49 1',
      email: 'office@example.org',
      address: 'Street 1',
    };
    const [entry] = deriveServiceKnowledgeEntries([service], []);
    expect(entry.answer.de).toBe(
      'Beratung. Öffnungszeiten sind noch nicht bestätigt. Telefon: +49 1. E-Mail: office@example.org. Adresse: Street 1.'
    );
    expect(entry.answer.en).toBe(
      'Counseling. Hours are not yet confirmed. Phone: +49 1. Email: office@example.org. Address: Street 1.'
    );
  });

  it('marks hours as unconfirmed when neither the service nor its POI has any', () => {
    const service = {
      id: 'svc-2',
      name: 'Test Office',
      responsibility: { de: 'Beratung.', en: 'Counseling.' },
    };
    const [entry] = deriveServiceKnowledgeEntries([service], []);
    expect(entry.answer.de).toBe('Beratung. Öffnungszeiten sind noch nicht bestätigt.');
    expect(entry.answer.en).toBe('Counseling. Hours are not yet confirmed.');
    expect(entry.sourceRef).toEqual({ serviceId: 'svc-2' });
  });
});

describe('app FAQ', () => {
  it('points to the in-app language switch instead of the device setting', () => {
    const entry = knowledgeBase.find((e) => e.id === 'faq-language')!;
    expect(entry.answer.de).toMatch(/Einstellungen/);
    expect(entry.answer.en).toMatch(/Settings/);
    expect(entry.answer.en).not.toMatch(/currently follows your device/);
  });
});

describe('knowledge base data', () => {
  it('has unique ids and valid source references', () => {
    const poiIds = new Set(campusPois.map((p) => p.id));
    const serviceIds = new Set(services.map((s) => s.id));
    expect(() => validateKnowledgeBase(knowledgeBase, poiIds, serviceIds)).not.toThrow();
  });

  it('has bilingual topic and answer text for every entry', () => {
    for (const entry of knowledgeBase) {
      expect(entry.topic.de.length).toBeGreaterThan(0);
      expect(entry.topic.en.length).toBeGreaterThan(0);
      expect(entry.answer.de.length).toBeGreaterThan(0);
      expect(entry.answer.en.length).toBeGreaterThan(0);
    }
  });
});
