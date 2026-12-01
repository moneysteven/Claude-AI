/**
 * Human-readable labels for the spec keys in trucks.json, grouped for the
 * spec tables and the compare page. Values themselves are always shown
 * exactly as published — this file only decides the label and the order.
 * A key that isn't listed here still shows (under "Other"), with a label
 * generated from its name.
 */
export const SPEC_GROUPS: { title: string; keys: [key: string, label: string][] }[] = [
  {
    title: 'Overview',
    keys: [
      ['model_code', 'Model code'],
      ['drive_config', 'Drive configuration'],
      ['steering_wheel_position', 'Steering position'],
      ['body_variant', 'Body variant'],
      ['cab', 'Cab'],
      ['seats', 'Seats'],
    ],
  },
  {
    title: 'Engine',
    keys: [
      ['engine', 'Engine'],
      ['engine_type', 'Engine type'],
      ['fuel', 'Fuel'],
      ['displacement_l', 'Displacement (L)'],
      ['displacement_cc', 'Displacement (cc)'],
      ['cylinders', 'Cylinders'],
      ['power', 'Power'],
      ['max_torque', 'Max torque'],
      ['emission_standard', 'Emission standard'],
    ],
  },
  {
    title: 'Transmission & axles',
    keys: [
      ['transmission', 'Transmission'],
      ['transmission_option', 'Transmission option'],
      ['clutch', 'Clutch'],
      ['intarder', 'Intarder'],
      ['front_axle', 'Front axle'],
      ['rear_axle', 'Rear axle'],
      ['rear_axle_ratio', 'Rear axle ratio'],
      ['final_drive_ratios', 'Final drive ratios'],
    ],
  },
  {
    title: 'Weights & ratings',
    keys: [
      ['gvw_gcw_kg', 'Max GVW / GCW (kg)'],
      ['gvm_kg', 'GVM (kg)'],
      ['gcm_kg', 'GCM (kg)'],
      ['gcw_kg', 'GCW (kg)'],
      ['manufacturer_gvm_kg', 'Manufacturer GVM (kg)'],
      ['manufacturer_gcm_kg', 'Manufacturer GCM (kg)'],
      ['permissible_gvm_kg', 'Permissible GVM (kg)'],
      ['permissible_gcm_kg', 'Permissible GCM (kg)'],
      ['combined_gross_weight_kg', 'Combined gross weight (kg)'],
      ['towing_capacity_kg', 'Towing capacity (kg)'],
      ['tow_rating_kg', 'Tow rating (kg)'],
      ['payload_kg', 'Payload (kg)'],
      ['curb_weight_kg', 'Curb weight (kg)'],
      ['kerb_weight_kg', 'Kerb weight (kg)'],
      ['vehicle_weight_kg', 'Vehicle weight (kg)'],
      ['tare_kg', 'Tare (kg)'],
      ['front_axle_max_capacity_kg', 'Front axle max capacity (kg)'],
      ['rear_axle_max_capacity_kg', 'Rear axle max capacity (kg)'],
      ['front_axle_capacity_kg', 'Front axle capacity (kg)'],
      ['rear_axle_capacity_kg', 'Rear axle capacity (kg)'],
      ['front_axle_mass_kg', 'Front axle mass (kg)'],
      ['rear_axle_mass_manufacturer_kg', 'Rear axle mass, manufacturer (kg)'],
      ['permissible_rear_axle_mass_kg', 'Permissible rear axle mass (kg)'],
    ],
  },
  {
    title: 'Dimensions',
    keys: [
      ['overall_dimensions_mm', 'Overall dimensions (mm)'],
      ['overall_length_mm', 'Overall length (mm)'],
      ['overall_width_mm', 'Overall width (mm)'],
      ['overall_height_mm', 'Overall height (mm)'],
      ['wheelbase_mm', 'Wheelbase (mm)'],
      ['inner_cargo_dimensions_mm', 'Inner cargo body dimensions (mm)'],
      ['min_ground_clearance_mm', 'Min. ground clearance (mm)'],
      ['turning_radius_mm', 'Turning radius (mm)'],
      ['frame_mm', 'Frame (mm)'],
    ],
  },
  {
    title: 'Chassis, brakes & tyres',
    keys: [
      ['suspension', 'Suspension'],
      ['rear_suspension', 'Rear suspension'],
      ['brakes', 'Brakes'],
      ['tyres', 'Tyres'],
      ['fuel_tank', 'Fuel tank'],
      ['def_tank', 'DEF tank'],
      ['electrics', 'Electrical system'],
    ],
  },
  {
    title: 'Body',
    keys: [
      ['dump_body', 'Dump body'],
      ['body_capacity', 'Body capacity'],
      ['reefer_unit', 'Refrigeration unit'],
      ['reefer_body_features', 'Refrigerated body features'],
      ['reefer_kerb_weight_kg', 'Refrigerated version: kerb weight (kg)'],
      ['reefer_max_payload_kg', 'Refrigerated version: max payload (kg)'],
      ['reefer_inner_length_mm', 'Refrigerated body: inner length (mm)'],
      ['reefer_inner_width_mm', 'Refrigerated body: inner width (mm)'],
      ['reefer_inner_height_mm', 'Refrigerated body: inner height (mm)'],
    ],
  },
  {
    title: 'Performance',
    keys: [
      ['max_speed_kmh', 'Max speed (km/h)'],
      ['max_speed', 'Max speed'],
      ['permissible_road_speed_kmh', 'Permissible road speed (km/h)'],
      ['max_gradability_percent', 'Max gradability (%)'],
      ['gradability', 'Gradability'],
      ['gradeability_percent', 'Gradeability (%)'],
    ],
  },
  {
    title: 'Warranty',
    keys: [['warranty_as_published', 'Warranty (as published by the source)']],
  },
];

const LABELS = new Map(SPEC_GROUPS.flatMap((g) => g.keys));

export function specLabel(key: string): string {
  return (
    LABELS.get(key) ??
    key
      .replace(/_(kg|mm|cc|l|kmh|percent)$/, (_, u: string) => ` (${u === 'kmh' ? 'km/h' : u === 'percent' ? '%' : u === 'l' ? 'L' : u})`)
      .replace(/_/g, ' ')
      .replace(/^./, (c) => c.toUpperCase())
  );
}

/**
 * Light formatting only: adds thousands separators to a value that is a bare
 * number (e.g. "49370" → "49,370") or that starts with one followed by a note
 * in brackets (e.g. "75000 (Peso Bruto Combinado)"). Everything else is shown
 * exactly as published.
 */
export function formatSpecValue(value: string): string {
  const fmt = (n: string) => Number(n).toLocaleString('en-US');
  if (/^\d{4,}$/.test(value)) return fmt(value);
  const m = value.match(/^(\d{4,})(\s+\(.*\))$/);
  if (m) return fmt(m[1]) + m[2];
  return value;
}

/** Groups of [key, label, value] for one truck, omitting anything not published. */
export function groupedSpecs(specs: Record<string, string>) {
  const known = new Set(LABELS.keys());
  const groups = SPEC_GROUPS.map((g) => ({
    title: g.title,
    rows: g.keys
      .filter(([k]) => specs[k] !== undefined && specs[k] !== '')
      .map(([k, label]) => ({ key: k, label, value: formatSpecValue(specs[k]) })),
  }));
  const other = Object.keys(specs)
    .filter((k) => !known.has(k) && specs[k] !== '')
    .map((k) => ({ key: k, label: specLabel(k), value: formatSpecValue(specs[k]) }));
  if (other.length) groups.push({ title: 'Other', rows: other });
  return groups.filter((g) => g.rows.length > 0);
}
