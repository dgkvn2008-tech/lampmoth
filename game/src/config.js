// Every tuning number of the survey in one place: the ship's engine and tanks, the Reach's size,
// the clock, the scanner and the dangers. Distances are world units (one pixel at zoom 1).

export const STEP = 1 / 60;

export const SHIP = {
  turnRate: 3.4,          // radians a second
  thrust: 150,            // units/s² on the main drive
  boostThrust: 330,       // with Shift held
  reverseThrust: 70,      // retro jets (S)
  maxSpeed: 620,
  burnRate: 3.2,          // fuel a second on the main drive
  boostBurnRate: 9,
  reverseBurnRate: 1.6,
  fuelMax: 100,
  hullMax: 100,
  radius: 14,
};

export const REACH = {
  radius: 8200,           // systems lie inside this disc around the Tender
  systems: 30,
  minSpacing: 1250,
  sightRange: 2600,       // how far the sensors chart a star
  nebulae: 7,
  relics: 3,
};

export const CLOCK = {
  daysPerSecond: 0.25,
  surveyDays: 150,
  landingDays: 2,
};

export const SCAN = {
  range: 560,
  seconds: 1.4,           // to scan a planet in clear space
  nebulaSlow: 2.2,        // scans take this many times longer inside a nebula
};

export const STAR = {
  gravity: 2.6e6,         // pull = gravity * mass / d², capped below
  maxPull: 260,
  scoopBand: 2.6,         // the scoop works out to this many star radii
  scoopRate: 7,           // fuel a second at the edge of the corona, more nearer in
  heatBand: 1.45,         // inside this many radii the hull cooks
  heatDamage: 16,         // hull a second at the heat band's edge
};

export const LANDING = {
  reach: 90,              // beyond the planet's surface
  maxSpeed: 70,           // relative to the planet
};

export const COLORS = {
  space: '#05060d',
  hud: '#e9dcc0',
  dim: '#8f8a7c',
  lamp: '#ffcf6b',
  fuel: '#ffb347',
  hull: '#7fd6c2',
  data: '#b9a4ff',
  danger: '#ff6a5a',
  relic: '#7ef0ff',
  choir: '#ff8de1',
};
