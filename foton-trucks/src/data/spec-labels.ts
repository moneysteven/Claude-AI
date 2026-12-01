/**
 * Human-readable labels for the spec keys used in trucks.json, grouped for
 * the model pages. The order here is also the row order on the Compare page.
 *
 * Labels only name the published field; they never add a figure. Any spec key
 * that is not listed here still shows, under "Other published details",
 * with a label made from the key itself.
 */

export interface SpecGroup {
  title: string;
  keys: Record<string, string>;
}

export const specGroups: SpecGroup[] = [
  {
    title: 'Configuration',
    keys: {
      model_code: 'Model code',
      drive_config: 'Drive configuration',
      steering_wheel_position: 'Steering wheel position',
      body_variant: 'Body variant',
      body_capacity: 'Body capacity',
    },
  },
  {
    title: 'Engine',
    keys: {
      engine: 'Engine',
      engine_type: 'Engine type',
      fuel: 'Fuel',
      displacement_l: 'Displacement (L)',
      displacement_cc: 'Displacement (cc)',
      cylinders: 'Cylinders',
      power: 'Power',
      max_torque: 'Maximum torque',
      emission_standard: 'Emission standard',
    },
  },
  {
    title: 'Driveline',
    keys: {
      transmission: 'Transmission',
      transmission_option: 'Transmission option',
      clutch: 'Clutch',
      intarder: 'Intarder',
      rear_axle: 'Rear axle',
      rear_axle_ratio: 'Rear axle ratio',
      final_drive_ratios: 'Final drive ratios',
    },
  },
  {
    title: 'Weights and capacities',
    keys: {
      gvw_gcw_kg: 'Maximum GVW / GCW (kg)',
      gvm_kg: 'GVM (kg)',
      manufacturer_gvm_kg: 'GVM, manufacturer (kg)',
      permissible_gvm_kg: 'GVM, permissible (kg)',
      gcm_kg: 'GCM (kg)',
      manufacturer_gcm_kg: 'GCM, manufacturer (kg)',
      permissible_gcm_kg: 'GCM, permissible (kg)',
      gcw_kg: 'GCW (kg)',
      combined_gross_weight_kg: 'Combined gross weight (kg)',
      curb_weight_kg: 'Curb weight (kg)',
      kerb_weight_kg: 'Kerb weight (kg)',
      vehicle_weight_kg: 'Vehicle weight (kg)',
      tare_kg: 'Tare (kg)',
      payload_kg: 'Payload (kg)',
      towing_capacity_kg: 'Towing capacity (kg)',
      tow_rating_kg: 'Tow rating (kg)',
      front_axle_max_capacity_kg: 'Front axle, max. capacity (kg)',
      front_axle_capacity_kg: 'Front axle capacity (kg)',
      front_axle_mass_kg: 'Front axle mass (kg)',
      rear_axle_max_capacity_kg: 'Rear axle, max. capacity (kg)',
      rear_axle_capacity_kg: 'Rear axle capacity (kg)',
      rear_axle_mass_manufacturer_kg: 'Rear axle mass, manufacturer (kg)',
      permissible_rear_axle_mass_kg: 'Rear axle mass, permissible (kg)',
    },
  },
  {
    title: 'Dimensions',
    keys: {
      overall_dimensions_mm: 'Overall dimensions (mm)',
      overall_length_mm: 'Overall length (mm)',
      overall_width_mm: 'Overall width (mm)',
      overall_height_mm: 'Overall height (mm)',
      wheelbase_mm: 'Wheelbase (mm)',
      inner_cargo_dimensions_mm: 'Inner cargo dimensions (mm)',
      min_ground_clearance_mm: 'Min. ground clearance (mm)',
      turning_radius_mm: 'Turning radius (mm)',
    },
  },
  {
    title: 'Chassis, suspension and brakes',
    keys: {
      front_axle: 'Front axle',
      frame_mm: 'Frame (mm)',
      suspension: 'Suspension',
      rear_suspension: 'Rear suspension',
      brakes: 'Brakes',
      tyres: 'Tyres',
    },
  },
  {
    title: 'Performance',
    keys: {
      max_speed_kmh: 'Max. speed (km/h)',
      max_speed: 'Max. speed',
      permissible_road_speed_kmh: 'Permissible road speed (km/h)',
      max_gradability_percent: 'Max. gradability (%)',
      gradability: 'Gradability',
      gradeability_percent: 'Gradeability (%)',
    },
  },
  {
    title: 'Cab, tanks and electrics',
    keys: {
      cab: 'Cab',
      seats: 'Seats',
      fuel_tank: 'Fuel tank',
      def_tank: 'DEF tank',
      electrics: 'Electrics',
    },
  },
  {
    title: 'Body',
    keys: {
      dump_body: 'Dump body',
      reefer_unit: 'Refrigeration unit',
      reefer_body_features: 'Refrigerated body features',
      reefer_kerb_weight_kg: 'Job Ready refrigerated: kerb weight (kg)',
      reefer_max_payload_kg: 'Job Ready refrigerated: max. payload (kg)',
      reefer_inner_length_mm: 'Job Ready refrigerated: inner length (mm)',
      reefer_inner_width_mm: 'Job Ready refrigerated: inner width (mm)',
      reefer_inner_height_mm: 'Job Ready refrigerated: inner height (mm)',
    },
  },
  {
    title: 'Warranty',
    keys: {
      warranty_as_published: 'Warranty (as published)',
    },
  },
];
