// English lines for the school admin's gate pin screen (owner, Wednesday 30 December 2026:
// "Build gate pin screen"). Merged into EN in strings.en.ts. British spelling, no em dashes,
// plain words.
export const GATEPIN_EN = {
  // School settings row and the Map prompt
  'gp.row': 'School gate pin',
  'gp.rowDetail': 'Where families see your school on the map',
  'gp.prompt': "Set your school's exact gate pin",
  'gp.promptBody': 'Only the school office sees this.',
  // The screen
  'gp.title': 'School gate pin',
  'gp.intro': 'Move the map until the pin sits on your school gate. Families see this spot on their Map.',
  'gp.approxNote': 'The pin for {school} is near the school, not on its gate.',
  'gp.noPinNote': '{school} has no pin yet. The map starts in {parish}.',
  'gp.mapLabel': 'Map for placing the gate pin. Drag the map to move it under the pin.',
  'gp.pinLabel': 'The gate pin',
  'gp.mapUnavailable': "The map can't open on this device. Try again on another phone or a computer.",
  'gp.coordsTitle': 'Pin position',
  'gp.coords': '{lat} north, {lng} west',
  'gp.label': 'Label (optional)',
  'gp.labelHelp': 'For example, Main gate, Hope Road',
  'gp.save': 'Save gate pin',
  'gp.cancel': 'Cancel',
  'gp.saved': 'Gate pin saved. Families now see the exact location.',
  'gp.savedTitle': 'Saved',
  'gp.notSaved': 'Not saved',
  'gp.outside': 'The pin must be in Jamaica. Move the map back to your school gate.',
  'gp.noPlace': "Your school's details could not be found. Try again later.",
  // "Use my location" (owner, Wednesday 30 December 2026: "Add location button"; decision 338)
  'gp.locate': 'Use my location',
  'gp.locating': 'Finding your location…',
  'gp.locateHelp': 'Stand at the school gate first. Your location is read only when you tap this, and only the pin you save is kept.',
  'gp.locatedTitle': 'Map moved to your location',
  'gp.located': 'Drag the map if the pin is not quite on the gate, then tap Save gate pin.',
  'gp.locateNotUsed': 'Location not used',
  'gp.locateRefused': 'Location is turned off for ScholarHelm. You can still drag the map to the gate.',
  'gp.locateUnavailable': "Your location can't be found right now. Try again in a moment, or drag the map to the gate.",
  'gp.locateTimeout': 'Finding your location took too long. Try again in a moment, or drag the map to the gate.',
} as const;
