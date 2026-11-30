import type { LocalizedText, Poi } from './campus-pois';

// Unconfirmed contact data is omitted rather than guessed.
export interface Service {
  id: string;
  name: string;
  responsibility: LocalizedText;
  /** Map location, and the hours fallback when `hours` is unset. */
  poiId?: string;
  phone?: string;
  /** A functional mailbox only, never a named employee's personal address. */
  email?: string;
  website?: string;
  /** Overrides the POI's `openingHours`. Never put hours into `details`. */
  hours?: LocalizedText;
  /** Until true, Siggi presents the resolved hours as unconfirmed. */
  hoursVerified?: boolean;
  address?: string;
  details?: LocalizedText;
}

export const services: Service[] = [
  {
    id: 'student-service',
    name: 'Studierendenservice',
    responsibility: {
      de: 'Verwaltung, Immatrikulation und allgemeine Beratung.',
      en: 'Administration, enrollment and general counseling.',
    },
    poiId: 'us-service',
    phone: '+49 271 740-4815',
    address: 'Sandstraße 16–18, Student Service Center (Building F-S), 57072 Siegen',
    hours: {
      de: 'Zentrale Studienberatung: Mo–Fr 9:00–11:30 Uhr, Mo–Do 13:30–14:30 Uhr',
      en: 'Central Advisory: Mon–Fri 9:00–11:30 a.m., Mon–Thu 1:30–2:30 p.m.',
    },
    details: {
      de: 'Zentrale Studienberatung: +49 271 740-2712, info.studienberatung@zsb.uni-siegen.de',
      en: 'Central Advisory: +49 271 740-2712, info.studienberatung@zsb.uni-siegen.de',
    },
  },
  {
    id: 'university-library',
    name: 'Universitätsbibliothek',
    responsibility: {
      de: 'Literatur, Lernplätze und buchbare Gruppenarbeitsräume.',
      en: 'Literature, study spaces and bookable group workrooms.',
    },
    poiId: 'us-library',
    phone: '+49 271 740-4710',
    email: 'benutzung@ub.uni-siegen.de',
    hours: {
      de: 'Hauptbibliothek AR: Mo–Fr 9:00–20:00 Uhr, Sa 10:00–18:00 Uhr. Andere Teilbibliotheken (US, ENC, H, PB) haben abweichende Zeiten.',
      en: 'Main Library AR: Mon–Fri 9:00 a.m.–8:00 p.m., Sat 10:00 a.m.–6:00 p.m. Other branches (US, ENC, H, PB) have different hours.',
    },
  },
  {
    id: 'mensa',
    name: 'Mensa Adolf-Reichwein-Straße',
    responsibility: {
      de: 'Studierendenverpflegung, betrieben vom Studierendenwerk Siegen.',
      en: 'Student dining, operated by Studierendenwerk Siegen.',
    },
    poiId: 'us-mensa',
    address: 'Adolf-Reichwein-Straße 2, 57076 Siegen',
    details: {
      de: 'Weitere Informationen und Speisepläne finden Sie auf der offiziellen Website des Studierendenwerks.',
      en: 'Offers menus on the official Studierendenwerk website.',
    },
  },
  {
    id: 'international-office',
    name: 'International Office',
    responsibility: {
      de: 'Anlaufstelle für internationale Studierende: Visum, Einschreibung, Ankommen an der Uni.',
      en: 'The contact point for international students: visa questions, enrollment, and settling in.',
    },
    // The IO page lists only personal extensions and no address.
    email: 'welcome.center@uni-siegen.de',
    website: 'https://www.uni-siegen.de/zuv/international-office#Veranstaltungen',
  },
  {
    id: 'examination-office',
    name: 'Prüfungsamt',
    responsibility: {
      de: 'Prüfungsanmeldung, Notenverwaltung und Zeugnisse.',
      en: 'Exam registration, grade records and transcripts.',
    },
    email: 'pruefungsamt@zlb.uni-siegen.de',
    address: 'Building SSC, Adolf-Reichwein-Str. 2 (Lehramt)',
    details: {
      de: 'Es gibt kein zentrales Prüfungsamt. Die Ämter sind nach Fakultäten organisiert. Kontakt für Lehramt: pruefungsamt@zlb.uni-siegen.de. Für andere Fakultäten prüfen Sie bitte die Website Ihrer Fakultät oder das unisono System. Geben Sie bei E-Mails immer Ihre Matrikelnummer an.',
      en: 'There is no single central examination office. Offices are organized by faculty. Contact (Teaching/Lehramt): pruefungsamt@zlb.uni-siegen.de. For other faculties, check your specific faculty\'s website or the unisono system. Always include your matriculation number when emailing.',
    },
  },
];

/** Single hours source for all screens: own `hours`, else the POI's. */
export function resolveServiceHours(
  service: Service,
  poiList: Poi[]
): LocalizedText | undefined {
  if (service.hours) {
    return service.hours;
  }
  const poi = service.poiId ? poiList.find((p) => p.id === service.poiId) : undefined;
  return poi?.openingHours;
}

const CLOCK_TIME = /\b\d{1,2}:\d{2}\b/;

// Hours in `details` would show next to the resolved hours, hence the clock check.
export function validateServices(list: Service[], validPoiIds: Set<string>) {
  const ids = new Set<string>();
  for (const service of list) {
    if (ids.has(service.id)) {
      throw new Error(`duplicate service id: ${service.id}`);
    }
    ids.add(service.id);
    if (service.poiId && !validPoiIds.has(service.poiId)) {
      throw new Error(`service '${service.id}' references unknown poiId '${service.poiId}'`);
    }
    if (service.website && !/^https:\/\/\S+$/.test(service.website)) {
      throw new Error(`service '${service.id}' website must be an https URL`);
    }
    if (
      service.details &&
      (CLOCK_TIME.test(service.details.de) || CLOCK_TIME.test(service.details.en))
    ) {
      throw new Error(`service '${service.id}' carries hours in details, use the hours field`);
    }
  }
}
