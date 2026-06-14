export const OBD_COMMANDS = {
    ENGINE_RPM: '010C',
    VEHICLE_SPEED: '010D',
    ENGINE_COOLANT_TEMP: '0105',
    THROTTLE_POSITION: '0111',
    FUEL_LEVEL: '012F',
    BATTERY_VOLTAGE: '0142',
    MAF_RATE: '0110',
    O2_SENSOR: '0114',
  };
  
  export const DTC_DESCRIPTIONS: Record<string, string> = {
    P0100: 'Mass Air Flow Circuit Malfunction',
    P0101: 'Mass Air Flow Circuit Range/Performance Problem',
    P0171: 'System Too Lean (Bank 1)',
    P0172: 'System Too Rich (Bank 1)',
    P0300: 'Random/Multiple Cylinder Misfire Detected',
    P0301: 'Cylinder 1 Misfire Detected',
    P0302: 'Cylinder 2 Misfire Detected',
    P0420: 'Catalyst System Efficiency Below Threshold (Bank 1)',
    P0500: 'Vehicle Speed Sensor Malfunction',
    P0600: 'Serial Communication Link Malfunction',
    C0031: 'Left Front Wheel Speed Sensor Circuit',
    C0034: 'Left Rear Wheel Speed Sensor Circuit',
  };
  