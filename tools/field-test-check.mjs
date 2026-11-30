// Validates EXPO_PUBLIC_FIELD_TEST_STATIONS before a build:
//   node --no-warnings --env-file=.env tools/field-test-check.mjs
// Needs Node >= 22.18 (native TS type stripping) to import the .ts module.

import {
  FIELD_TEST_ROLE_LABEL,
  parseFieldTestStations,
} from '../src/data/field-test-data.ts';

// Two check-in radii (25 m); copied because Node can't resolve the @/ alias.
const CHECK_IN_OVERLAP_M = 50;
const SUSPICIOUS_JUMP_M = 2000;
const CHECK_IN_ROLES = new Set(['R', 'RQ', 'RP', 'RB', 'F', 'FQ', 'T']);

function distanceMeters([lng1, lat1], [lng2, lat2]) {
  const r = (x) => (x * Math.PI) / 180;
  const h =
    Math.sin(r(lat2 - lat1) / 2) ** 2 +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

const raw = process.env.EXPO_PUBLIC_FIELD_TEST_STATIONS;
if (!raw || !raw.trim()) {
  console.error('EXPO_PUBLIC_FIELD_TEST_STATIONS is not set (run with --env-file=.env).');
  process.exit(1);
}

let stations;
try {
  stations = parseFieldTestStations(raw);
} catch (error) {
  console.error(`Invalid EXPO_PUBLIC_FIELD_TEST_STATIONS: ${error.message}`);
  process.exit(1);
}

const warnings = [];
console.log('Nr.  Rolle  Bedeutung                  Abstand zum Vorgänger');
stations.forEach((s, i) => {
  const prev = stations[i - 1];
  const step = prev ? `${Math.round(distanceMeters(prev.coordinate, s.coordinate))} m` : 'Start';
  console.log(
    `${String(s.number).padStart(3)}  ${s.role.padEnd(5)}  ${FIELD_TEST_ROLE_LABEL[s.role].padEnd(25)}  ${step}`
  );
  if (prev && distanceMeters(prev.coordinate, s.coordinate) > SUSPICIOUS_JUMP_M) {
    warnings.push(
      `Station ${s.number} liegt über ${SUSPICIOUS_JUMP_M / 1000} km von Station ${prev.number} entfernt. Tippfehler in der Koordinate?`
    );
  }
});

const checkIns = stations.filter((s) => CHECK_IN_ROLES.has(s.role));
for (let i = 0; i < checkIns.length; i++) {
  for (let j = i + 1; j < checkIns.length; j++) {
    const d = distanceMeters(checkIns[i].coordinate, checkIns[j].coordinate);
    if (d < CHECK_IN_OVERLAP_M) {
      warnings.push(
        `Check-in-Stationen ${checkIns[i].number} und ${checkIns[j].number} liegen nur ${Math.round(d)} m auseinander, ihre Radien überlappen.`
      );
    }
  }
}

const count = (roles) => stations.filter((s) => roles.includes(s.role)).length;
console.log(
  `\n${stations.length} Stationen: ${count(['R', 'RQ', 'RP'])} Rallye-Check-ins (davon ${count(['RP'])} mit Foto), ${count(['RB'])} Rückkamera-Fotos, ${count(['RS'])} Rallye-Figuren, ` +
    `${count(['F', 'FQ', 'T'])} freie Check-ins, ${count(['S'])} freie Figuren.`
);
if (warnings.length > 0) {
  console.log('\nWarnungen:');
  for (const w of warnings) console.log(`- ${w}`);
} else {
  console.log('Keine Warnungen.');
}
