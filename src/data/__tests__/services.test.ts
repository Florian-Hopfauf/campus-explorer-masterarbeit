import { campusPois } from '@/data/campus-pois';
import { resolveServiceHours, services, validateServices, type Service } from '../services';

describe('service directory data', () => {
  it('contains valid poiId references for all services', () => {
    const poiIds = new Set(campusPois.map((p) => p.id));
    expect(() => validateServices(services, poiIds)).not.toThrow();
  });

  it('has unique ids', () => {
    const ids = services.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has bilingual responsibility text for every service', () => {
    for (const service of services) {
      expect(service.responsibility.de.length).toBeGreaterThan(0);
      expect(service.responsibility.en.length).toBeGreaterThan(0);
    }
  });

  it('has bilingual hours for every service that defines its own', () => {
    const withHours = services.filter((s) => s.hours);
    for (const service of withHours) {
      expect(service.hours!.de.length).toBeGreaterThan(0);
      expect(service.hours!.en.length).toBeGreaterThan(0);
    }
  });

  it('never carries hours both via the linked POI and via details', () => {
    const clockTime = /\b\d{1,2}:\d{2}\b/;
    for (const service of services) {
      if (!service.details) continue;
      expect(service.details.de).not.toMatch(clockTime);
      expect(service.details.en).not.toMatch(clockTime);
    }
  });

  it('rejects a service that hides hours in details', () => {
    const bad: Service = {
      id: 'bad',
      name: 'Bad',
      responsibility: { de: 'x', en: 'x' },
      poiId: 'us-service',
      details: { de: 'Öffnungszeiten: Mo–Fr 9:00–12:00', en: 'Hours: Mon–Fri 9:00–12:00' },
    };
    expect(() => validateServices([bad], new Set(['us-service']))).toThrow(/hours in details/);
  });

  it('does not use a named person as email contact (functional mailboxes only)', () => {
    // A personal address looks like "firstname.lastname@<unit>.uni-siegen.de".
    for (const service of services) {
      if (!service.email) continue;
      expect(service.email).not.toMatch(/^[a-z]+\.[a-z]+@(zv|zsb|ub|zlb)\.uni-siegen\.de$/);
    }
  });
});

describe('resolveServiceHours', () => {
  const poi = {
    id: 'poi-1',
    name: 'POI',
    category: 'service' as const,
    coordinate: [8, 50] as [number, number],
    description: { de: 'x', en: 'x' },
    openingHours: { de: 'POI-Zeiten', en: 'POI hours' },
  };
  const base = { id: 's', name: 'S', responsibility: { de: 'x', en: 'x' } };

  it("prefers the service's own hours over the linked POI's", () => {
    const service: Service = { ...base, poiId: 'poi-1', hours: { de: 'Eigene', en: 'Own' } };
    expect(resolveServiceHours(service, [poi])).toEqual({ de: 'Eigene', en: 'Own' });
  });

  it("falls back to the linked POI's opening hours", () => {
    expect(resolveServiceHours({ ...base, poiId: 'poi-1' }, [poi])).toEqual(poi.openingHours);
  });

  it('returns undefined when neither has hours', () => {
    expect(resolveServiceHours(base, [poi])).toBeUndefined();
  });
});

describe('website field', () => {
  const base: Service = { id: 'x', name: 'X', responsibility: { de: 'a', en: 'a' } };
  it('accepts an https URL', () => {
    expect(() => validateServices([{ ...base, website: 'https://example.org' }], new Set())).not.toThrow();
  });
  it.each(['http://example.org', 'example.org', 'https://'])('rejects %s', (website) => {
    expect(() => validateServices([{ ...base, website }], new Set())).toThrow(/https URL/);
  });
});
