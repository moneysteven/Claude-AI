// The school gate pin (owner, Wednesday 30 December 2026: "Build gate pin screen").
// The same box the server checks before it saves a pin (private.set_school_pin_checked,
// migration 20261226000100): latitude 17 to 19 north, longitude 75.5 to 79 west. The app
// checks it first so the admin gets a plain answer at once; the server still decides.
export const PIN_BOX = { south: 17, north: 19, west: -79, east: -75.5 } as const;

/** The map's middle may wander a little past the box (into the sea), so a pin outside it can be refused in words. */
export const PAN_BOX: [[number, number], [number, number]] = [[-80.5, 16], [-74, 20]];

export function pinInJamaica(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= PIN_BOX.south && lat <= PIN_BOX.north && lng >= PIN_BOX.west && lng <= PIN_BOX.east;
}

/** The server keeps six decimal places (about 10 cm); the screen shows the same. */
export function pinWords(lat: number, lng: number): { lat: string; lng: string } {
  return { lat: Math.abs(lat).toFixed(6), lng: Math.abs(lng).toFixed(6) };
}
