// Paths in Mapbox streets data that its routing graph doesn't connect. Being
// on one counts as on-route, so taking it doesn't trigger a reroute.
export const campusShortcuts: { id: string; coordinates: [number, number][] }[] = [
  {
    // Library to Mensa at Unteres Schloss, from the Mapbox streets path feature.
    id: 'us-library-mensa',
    coordinates: [
      [8.02244, 50.873471],
      [8.022398, 50.873505],
      [8.022152, 50.873724],
      [8.02209, 50.87378],
    ],
  },
];
