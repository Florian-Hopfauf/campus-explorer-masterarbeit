import { buildFieldTestPois, fieldTestStations } from './field-test-data';

export type LocalizedText = { de: string; en: string };

/** Each value needs a label `map.category.<value>` and a POI_CATEGORY_COLOR. */
export type PoiCategory =
  | 'building'
  | 'library'
  | 'dining'
  | 'service'
  | 'landmark'
  | 'shopping'
  | 'culture'
  | 'nature';

export interface Poi {
  id: string;
  /** Proper noun, not translated. */
  name: string;
  category: PoiCategory;
  /** [longitude, latitude] in GeoJSON/Mapbox order. */
  coordinate: [number, number];
  /** Where navigation, check-in and arrival are measured; defaults to `coordinate`. */
  entrance?: [number, number];
  description: LocalizedText;
  openingHours?: LocalizedText;
}

export function poiEntrance(poi: Poi): [number, number] {
  return poi.entrance ?? poi.coordinate;
}

export const campusPois: Poi[] = [
  // ── Campus buildings ──────────────────────────────────────────────
  {
    id: 'us-main',
    name: 'Unteres Schloss',
    category: 'building',
    coordinate: [8.02165, 50.874],
    // Source: https://www.uni-siegen.de/en/location/unteres-schloss-campus-us
    description: {
      de: 'Campus Unteres Schloss der Universität Siegen mitten in der Siegener Innenstadt. Hier sitzt die Fakultät III (Wirtschaftswissenschaften, Wirtschaftsinformatik und Wirtschaftsrecht), verteilt auf das historische Schloss und mehrere Gebäude in der Umgebung.',
      en: "The University of Siegen's Unteres Schloss campus in the heart of Siegen's city centre. It is home to Faculty III (Economics, Business Informatics and Business Law), spread across the historic palace and several nearby buildings.",
    },
  },
  // ── Demo rallye "Campus Unteres Schloss" stations: `coordinate` is the
  // building centre (marker), `entrance` is where gameplay is measured.
  {
    id: 'us-b-library',
    name: 'Teilbibliothek Unteres Schloss (US-B)',
    category: 'library',
    coordinate: [8.02199920693664, 50.873677351613374],
    entrance: [8.021819937622642, 50.87368397096884],
    // Source: https://www.uni-siegen.de/en/ub/locations-opening-hours
    description: {
      de: 'Die Teilbibliothek Unteres Schloss wurde im August 2016 eröffnet und liegt in der ehemaligen Justizvollzugsanstalt Siegen. Hier stehen rund 100.000 Medien zu Wirtschaft und Recht und mehr als 160 Arbeitsplätze auf drei Etagen.',
      en: 'The Unteres Schloss branch library opened in August 2016 in the former Siegen prison building. It holds about 100,000 items on economics and law and offers more than 160 study spaces on three floors.',
    },
    openingHours: {
      de: 'Mo–Fr 8–21 Uhr, Sa 10–18 Uhr, sonn- und feiertags geschlossen',
      en: 'Mon–Fri 8am–9pm, Sat 10am–6pm, closed Sundays and public holidays',
    },
  },
  {
    id: 'us-a',
    name: 'Unteres Schloss (US-A)',
    category: 'building',
    coordinate: [8.020975539802283, 50.87376855479783],
    // Source: https://www.siegen.de/kultur-tourismus/historischer-stadtrundgang/unteres-schloss-und-fuerstengruft
    description: {
      de: 'Im historischen Unteren Schloss (Gebäudeteil US-A) sitzt die Fakultät III für Wirtschaftswissenschaften, Wirtschaftsinformatik und Wirtschaftsrecht. Die dreiflügelige Anlage entstand 1695 bis 1720 als Residenz der evangelischen Landesherren und wird seit 2016 von der Universität genutzt.',
      en: 'The historic Unteres Schloss (building US-A) houses Faculty III, Economics, Business Informatics and Business Law. The three-winged palace was built between 1695 and 1720 as the residence of the Protestant rulers and has been used by the university since 2016.',
    },
    openingHours: {
      de: 'Mo–Fr 7–20 Uhr, Sa 7:30–17:30 Uhr (vorlesungsfreie Zeit: samstags geschlossen)',
      en: 'Mon–Fri 7am–8pm, Sat 7:30am–5:30pm (lecture-free period: closed on Saturdays)',
    },
  },
  {
    id: 'us-c',
    name: 'Hörsaalzentrum (US-C)',
    category: 'building',
    coordinate: [8.02253590234818, 50.87427846695528],
    entrance: [8.021870972854218, 50.87433611509967],
    // Seat count from the room list SoSe 2026: https://www.uni-siegen.de/media/5576/download
    description: {
      de: 'Das Hörsaalzentrum (US-C) ist der Hörsaalbau am Campus Unteres Schloss. Der größte Saal, der Friedrich-Schadeberg-Hörsaal (US-C 116), hat 599 Plätze.',
      en: 'The Lecture Hall Center (US-C) is the main lecture building of the Unteres Schloss campus. Its largest hall, the Friedrich Schadeberg Lecture Hall (US-C 116), seats 599.',
    },
    openingHours: {
      de: 'Mo–Fr 7:30–21:30 Uhr, Sa 7:30–17:30 Uhr (vorlesungsfreie Zeit: samstags geschlossen)',
      en: 'Mon–Fri 7:30am–9:30pm, Sat 7:30am–5:30pm (lecture-free period: closed on Saturdays)',
    },
  },
  {
    id: 'us-m-mensa',
    name: 'Mensa US / Food Court (US-M)',
    category: 'dining',
    coordinate: [8.02248468677137, 50.87304940746647],
    entrance: [8.022515, 50.873242],
    // Source: https://www.studierendenwerk-siegen.de/gastro/mensa-us/
    description: {
      de: 'Im Mensagebäude am Campus Unteres Schloss liegt im Erdgeschoss der Food Court mit mehreren Ausgabestationen, im Obergeschoss die Mensa US. Den Food Court betritt man durch die historische Siegener Stadtmauer.',
      en: "The canteen building at Unteres Schloss has a food court on the ground floor and the Mensa US upstairs. You enter the food court through Siegen's historic town wall.",
    },
    openingHours: {
      de: 'Mo–Fr 7:30–15 Uhr, warmes Essen 11–14:30 Uhr',
      en: 'Mon–Fri 7:30am–3pm, hot meals 11am–2:30pm',
    },
  },
  {
    id: 'us-d',
    name: 'US-D',
    category: 'building',
    // Building marker only; the rallye's last station is the figure 'siggi-us-d'.
    coordinate: [8.023162277636734, 50.87316928348991],
    // Source: https://www.uni-siegen.de/en/location/unteres-schloss-campus-us
    description: {
      de: 'US-D gehört zum Campus Unteres Schloss und liegt zusammen mit US-E und US-F an der Kohlbettstraße. Das Foyer (US-D 0) ist ein Aufenthaltsbereich für Studierende.',
      en: 'US-D is part of the Unteres Schloss campus and sits on Kohlbettstraße together with US-E and US-F. Its foyer (US-D 0) is a common area for students.',
    },
    openingHours: {
      de: 'Mo–Fr 7–20 Uhr, Sa 7:30–17:30 Uhr (vorlesungsfreie Zeit: samstags geschlossen)',
      en: 'Mon–Fri 7am–8pm, Sat 7:30am–5:30pm (lecture-free period: closed on Saturdays)',
    },
  },
  {
    // Last station of the Unteres Schloss rallye; 11 m from the US-C entrance
    // on purpose, so the loop closes where it began.
    id: 'us-dicker-turm',
    name: 'Dicker Turm',
    category: 'landmark',
    coordinate: [8.021781622277194, 50.8744195113718],
    // Sources: https://www.ich-geh-wandern.de/unteres-schloss-siegen,
    // https://www.siegen.de/kultur-tourismus/historischer-stadtrundgang/unteres-schloss-und-fuerstengruft
    description: {
      de: 'Der Dicke Turm bildet den markanten Abschluss des kurländischen Flügels des Unteren Schlosses. Die dreiflügelige Schlossanlage entstand 1695 bis 1720 als Residenz der evangelischen Landesherren.',
      en: 'The Dicker Turm ("thick tower") marks the end of the Courland wing of the Unteres Schloss. The three-winged palace was built between 1695 and 1720 as the residence of the Protestant rulers.',
    },
  },
  {
    id: 'campus-ar',
    name: 'Campus Adolf-Reichwein-Straße (AR)',
    category: 'building',
    coordinate: [8.0286, 50.9103],
    // Source: https://www.uni-siegen.de/en/location/adolf-reichwein-street-ar-main-campus
    description: {
      de: 'Der Hauptcampus auf dem Haardter Berg mit Audimax, Universitätsbibliothek und Mensa. Erreichbar zu Fuß bergauf oder mit dem Bus bis zur Haltestelle Uni (AR).',
      en: 'The main campus on the Haardter Berg, home to the Audimax, the University Library and the dining hall. Reachable on foot uphill or by bus to the Uni (AR) stop.',
    },
  },
  {
    id: 'campus-pb',
    name: 'Campus Paul-Bonatz-Straße (PB)',
    category: 'building',
    coordinate: [8.03012, 50.90299],
    // Hosts departments of Faculties II and IV, so the text names subjects, not
    // a faculty. Source: https://www.uni-siegen.de/start/kontakt/anfahrt_und_lageplaene/download_pdf/lageplan_pb.pdf
    description: {
      de: 'Standort der Bereiche Architektur, Bauingenieurwesen und Maschinenbau auf dem Haardter Berg, mit Architektur-Ateliers, Maschinenbauhalle und eigener Teilbibliothek.',
      en: 'Home to the Architecture, Civil Engineering and Mechanical Engineering departments on the Haardter Berg, with architecture studios, a mechanical engineering hall and its own branch library.',
    },
  },
  {
    id: 'artur-woll-haus',
    name: 'Artur-Woll-Haus (AE)',
    category: 'building',
    coordinate: [8.03257, 50.90488],
    // Source: https://www.uni-siegen.de/en/location/artur-woll-haus-ae
    description: {
      de: 'Gebäude östlich des Campus Paul-Bonatz-Straße mit Seminarräumen, Laboren und Einrichtungen der Fakultäten I und IV. Im Gebäudeteil E gibt es einen Wohntrakt.',
      en: 'A building east of the Paul-Bonatz-Straße campus with seminar rooms, labs and facilities of Faculties I and IV. Wing E houses a residential section.',
    },
    openingHours: {
      de: 'Mo–Fr 7–20 Uhr, Sa 7–17 Uhr',
      en: 'Mon–Fri 7am–8pm, Sat 7am–5pm',
    },
  },
  {
    id: 'campus-emmy-noether',
    name: 'Emmy-Noether-Campus (ENC)',
    category: 'building',
    coordinate: [8.0062, 50.8738],
    // Source: https://www.uni-siegen.de/en/location/emmy-noether-campus-enc
    description: {
      de: 'Der Emmy-Noether-Campus (ENC) an der Walter-Flex-Straße ist der Standort von Physik und Mathematik. Im Gebäude ENC-A gibt es eine Cafeteria.',
      en: 'The Emmy Noether Campus (ENC) on Walter-Flex-Straße is home to Physics and Mathematics. There is a cafeteria in building ENC-A.',
    },
  },
  {
    id: 'fab-lab',
    name: 'Fab Lab Siegen',
    category: 'building',
    coordinate: [8.02178, 50.87611],
    // Source: https://fablab-siegen.de/das-labor/
    description: {
      de: 'Die offene Kreativwerkstatt der Universität Siegen in der Sandstraße. Mit 3D-Druckern, Lasercuttern und einer Elektronikwerkstatt kannst du hier ausprobieren und Prototypen bauen.',
      en: "The University of Siegen's open maker workshop on Sandstraße. With 3D printers, laser cutters and an electronics workshop, you can experiment and build prototypes here.",
    },
  },

  // ── Library / dining / service ────────────────────────────────────
  {
    id: 'us-library',
    name: 'Universitätsbibliothek',
    category: 'library',
    coordinate: [8.0262, 50.9109],
    // Source: https://www.uni-siegen.de/en/ub/locations-opening-hours
    description: {
      de: 'Die zentrale Universitätsbibliothek am Campus Adolf-Reichwein-Straße mit rund 800 Arbeitsplätzen und Gruppenarbeitsräumen, die man vorab reservieren kann.',
      en: 'The central university library at the Adolf-Reichwein-Straße campus, with around 800 study spaces and group study rooms you can reserve in advance.',
    },
    openingHours: {
      de: 'Mo–Fr 9:00–20:00, Sa 10:00–18:00, sonn- und feiertags geschlossen',
      en: 'Mon–Fri 9:00–20:00, Sat 10:00–18:00, closed Sundays and public holidays',
    },
  },
  {
    id: 'us-mensa',
    name: 'Mensa Adolf-Reichwein-Straße',
    category: 'dining',
    coordinate: [8.0279, 50.9108],
    // Source: https://www.studierendenwerk-siegen.de/gastro/mensa-ar/
    description: {
      de: 'Die Mensa des Studierendenwerks am Campus AR, von PETA als vegan-freundlich ausgezeichnet. Bezahlt wird bargeldlos, mit Studierendenausweis zum Studierendenpreis.',
      en: 'The Studierendenwerk dining hall at Campus AR, rated vegan-friendly by PETA. Payment is cashless; show your student ID for the student price.',
    },
    openingHours: {
      de: 'Mo–Fr 11:00–14:30 (warmes Essen)',
      en: 'Mon–Fri 11:00–14:30 (hot meals)',
    },
  },
  {
    // In town, not on the Haardter Berg. No sourced opening hours.
    id: 'us-service',
    name: 'Student Services Center (F-S)',
    category: 'service',
    coordinate: [8.021048, 50.875446],
    // Source: https://www.uni-siegen.de/en/location/student-services-center-f-s
    description: {
      de: 'Das Student Services Center in der Sandstraße bündelt seit 2024 Angebote für Studierende, darunter die Studienberatung und das Studierendensekretariat. Es liegt in einem ehemaligen Möbelhaus in der Innenstadt.',
      en: "Since 2024 the Student Services Center on Sandstraße has brought together services for students, including student advisory and the registrar's office (Studierendensekretariat). It is housed in a former furniture store in the city centre.",
    },
  },

  // ── Landmarks, leisure, nature ─────────────────────────────────────
  {
    id: 'nikolaikirche',
    name: 'Nikolaikirche',
    category: 'landmark',
    coordinate: [8.026, 50.87481],
    // Source: https://www.siegen.de/kultur-tourismus/historischer-stadtrundgang/das-kroenchen-wahrzeichen-der-stadt-siegen
    description: {
      de: "Siegens bekanntestes Wahrzeichen — achteckig gebaut, mit dem goldenen 'Krönchen' auf dem Turm, das der Stadt ihren Beinamen 'Krönchenstadt' gibt. Das vergoldete Krönchen auf der Turmspitze schenkte Johann Moritz anlässlich seiner Erhebung in den Fürstenstand 1652; seit 1658 sitzt es auf der Nikolaikirche.",
      en: "Siegen's most famous landmark — octagonal in shape, with the golden 'Krönchen' (little crown) on its steeple that gives the city its nickname 'Krönchenstadt'. The gilded crown on the spire was donated by Johann Moritz on his elevation to prince in 1652; it has topped the Nikolaikirche since 1658.",
    },
  },
  {
    id: 'martinikirche',
    name: 'Martinikirche',
    category: 'landmark',
    coordinate: [8.02032, 50.87382],
    // Source: https://www.siegen.de/kultur-tourismus/historischer-stadtrundgang/martinikirche-und-stadtmauer
    description: {
      de: 'Funde deuten auf einen Vorgängerbau im 11. Jahrhundert; ihre heutige Gestalt erhielt die Kirche im 16. Jahrhundert.',
      en: 'Finds point to a predecessor building in the 11th century; the church got its present form in the 16th century.',
    },
  },
  {
    id: 'oberes-schloss',
    name: 'Oberes Schloss',
    category: 'landmark',
    coordinate: [8.0296, 50.87551],
    // Source: https://www.siegen.de/kultur-tourismus/historischer-stadtrundgang/oberes-schloss-und-siegerlandmuseum
    description: {
      de: 'Die Höhenburg auf dem Siegberg entstand vor 1224; seit 1905 beherbergt sie das Siegerlandmuseum mit neun Originalgemälden von Peter Paul Rubens.',
      en: 'The hilltop castle predates 1224; since 1905 it has housed the Siegerlandmuseum, including nine original paintings by Peter Paul Rubens.',
    },
  },
  {
    id: 'city-galerie',
    name: 'City-Galerie',
    category: 'shopping',
    coordinate: [8.0153, 50.8743], // approximated from Mapbox POIs of shops inside
    description: {
      de: 'Einkaufszentrum direkt am Hauptbahnhof — Mode, Technik, Foodcourt. Gut per ÖPNV erreichbar.',
      en: 'The main indoor shopping mall right next to the train station — fashion, tech, a food court. Easy to reach by public transit.',
    },
  },
  {
    id: 'kulturhaus-lyz',
    name: 'Kulturhaus Lÿz',
    category: 'culture',
    coordinate: [8.01592, 50.87012],
    description: {
      de: 'Bei Studierenden beliebtes Kulturzentrum — Comedy, Poetry-Slams, Theater und Konzerte, oft mit vergünstigten Studierendentickets.',
      en: 'A cultural center popular with students — comedy, poetry slams, theater and concerts, often with heavily discounted student tickets.',
    },
  },
  {
    id: 'im-tiergarten',
    name: 'Im Tiergarten',
    category: 'nature',
    coordinate: [8.035, 50.911],
    description: {
      de: 'Bewaldetes Naherholungsgebiet nahe dem Campus Haardter Berg — ideal für eine Laufrunde oder einen klaren Kopf zwischen Vorlesungen.',
      en: 'A wooded recreational area close to the Haardter Berg campuses — perfect for a quick jog or clearing your head between lectures.',
    },
  },
];

// Gated on an env var instead of __DEV__ so a release APK can carry it too.
if (fieldTestStations) {
  campusPois.push(...buildFieldTestPois(fieldTestStations));
}
