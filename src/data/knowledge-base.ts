import type { LocalizedText, Poi } from './campus-pois';
import { campusPois } from './campus-pois';
import type { Service } from './services';
import { resolveServiceHours, services } from './services';

// Grounds the Siggi chatbot's answers. Service entries are derived from the
// content data instead of duplicating it.
export interface KnowledgeEntry {
  id: string;
  topic: LocalizedText;
  answer: LocalizedText;
  sourceRef?: { poiId?: string; serviceId?: string };
}

export function deriveServiceKnowledgeEntries(
  serviceList: Service[],
  poiList: Poi[]
): KnowledgeEntry[] {
  return serviceList.map((service) => {
    const poi = service.poiId ? poiList.find((p) => p.id === service.poiId) : undefined;
    const hours = resolveServiceHours(service, poiList);
    // Unverified hours must not reach the user as fact.
    const hoursText = {
      de: !hours
        ? 'Öffnungszeiten sind noch nicht bestätigt.'
        : service.hoursVerified
          ? `Öffnungszeiten: ${hours.de}.`
          : `Öffnungszeiten (noch nicht bestätigt, bitte vor dem Besuch prüfen): ${hours.de}.`,
      en: !hours
        ? 'Hours are not yet confirmed.'
        : service.hoursVerified
          ? `Hours: ${hours.en}.`
          : `Hours (not yet confirmed, please check before visiting): ${hours.en}.`,
    };
    const contact = (labels: { phone: string; email: string; address: string; website: string }) =>
      [
        service.phone && `${labels.phone}: ${service.phone}.`,
        service.email && `${labels.email}: ${service.email}.`,
        service.address && `${labels.address}: ${service.address}.`,
        service.website && `${labels.website}: ${service.website}.`,
      ].filter(Boolean);
    return {
      id: `service-${service.id}`,
      topic: { de: service.name, en: service.name },
      answer: {
        de: [
          service.responsibility.de,
          hoursText.de,
          ...contact({ phone: 'Telefon', email: 'E-Mail', address: 'Adresse', website: 'Webseite' }),
        ].join(' '),
        en: [
          service.responsibility.en,
          hoursText.en,
          ...contact({ phone: 'Phone', email: 'Email', address: 'Address', website: 'Website' }),
        ].join(' '),
      },
      sourceRef: { serviceId: service.id, ...(poi ? { poiId: poi.id } : {}) },
    };
  });
}

export const appFaqEntries: KnowledgeEntry[] = [
  {
    id: 'faq-start-rallye',
    topic: { de: 'Rallye starten', en: 'Starting a rallye' },
    answer: {
      de: 'Öffne den Profil-Tab, wähle unter "Deine Rallyes" eine Rallye aus und tippe auf "Starten" (oder "Als Gruppe starten").',
      en: 'Open the Profile tab, pick a rallye under "Your Rallyes", and tap "Start" (or "Start as group").',
    },
  },
  {
    id: 'faq-emergency',
    topic: { de: 'Notruf', en: 'Emergency' },
    answer: {
      de: 'Oben rechts findest du auf jedem Bildschirm einen roten Telefon-Button für den Notruf.',
      en: 'A red phone button in the top-right corner of every screen opens the emergency numbers.',
    },
  },
  {
    id: 'faq-language',
    topic: { de: 'Sprache wechseln', en: 'Switching language' },
    answer: {
      de: 'Im Profil-Tab unter "Einstellungen" kannst du bei "Sprache" zwischen Deutsch und Englisch wechseln. Solange du dort nichts auswählst, folgt die App der Systemsprache deines Geräts.',
      en: "In the Profile tab, open \"Settings\" and pick German or English under \"Language\". Until you choose there, the app follows your device's system language.",
    },
  },
  {
    id: 'faq-check-in',
    topic: { de: 'Stationen abschließen', en: 'Completing stations' },
    answer: {
      de: 'Geh einfach zur markierten Station auf der Karte — die App erkennt deine Nähe automatisch und schließt die Station ab.',
      en: 'Just walk to the marked station on the map — the app detects your proximity automatically and checks it off.',
    },
  },
];

// Unconfirmed topics: the answers say so instead of guessing.
export const placeholderEntries: KnowledgeEntry[] = [
  {
    id: 'kb-mensa-prices',
    topic: { de: 'Mensa-Preise', en: 'Mensa prices' },
    answer: {
      de: 'Die genauen Preise sind in der App noch nicht hinterlegt — frag am besten direkt an der Essensausgabe oder beim Studierendenwerk Siegen nach.',
      en: 'Exact prices are not in the app yet — please ask directly at the counter or check with Studierendenwerk Siegen.',
    },
  },
  {
    id: 'kb-enrollment-steps',
    topic: { de: 'Einschreibung', en: 'Enrollment process' },
    answer: {
      de: 'Die genauen Einschreibungsschritte sind hier noch nicht bestätigt — wende dich an das International Office oder den Studierendenservice.',
      en: 'The exact enrollment steps are not confirmed here yet — please contact the International Office or Student Services.',
    },
  },
];

export const knowledgeBase: KnowledgeEntry[] = [
  ...deriveServiceKnowledgeEntries(services, campusPois),
  ...appFaqEntries,
  ...placeholderEntries,
];

export function validateKnowledgeBase(
  list: KnowledgeEntry[],
  validPoiIds: Set<string>,
  validServiceIds: Set<string>
) {
  const ids = new Set<string>();
  for (const entry of list) {
    if (ids.has(entry.id)) {
      throw new Error(`duplicate knowledge entry id: ${entry.id}`);
    }
    ids.add(entry.id);
    if (entry.sourceRef?.poiId && !validPoiIds.has(entry.sourceRef.poiId)) {
      throw new Error(
        `knowledge entry '${entry.id}' references unknown poiId '${entry.sourceRef.poiId}'`
      );
    }
    if (entry.sourceRef?.serviceId && !validServiceIds.has(entry.sourceRef.serviceId)) {
      throw new Error(
        `knowledge entry '${entry.id}' references unknown serviceId '${entry.sourceRef.serviceId}'`
      );
    }
  }
}
