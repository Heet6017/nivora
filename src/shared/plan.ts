import {
  categorize,
  findCleanestWindow,
  findWorstHour,
  formatHour,
  formatWindow,
  nationalAqi,
  type Category,
  type HourReading,
  type TimeWindow,
} from './aqi.js';
import {
  commuteDose,
  INDOOR_CLOSED_FACTOR,
  INDOOR_PURIFIER_FACTOR,
  MODES,
  monthlyCo2Kg,
  N95_FACTOR,
  OPEN_AIR_MODES,
  percentChange,
  tripMinutes,
} from './impact.js';
import type { CommuteMode, Location, Profile } from './schemas.js';

export interface AiNarrative {
  summary: string;
  /** Personal one-line reason per plan action id. */
  reasons: Record<string, string>;
}

export interface AirSnapshot {
  location: Location;
  /** Local timezone name reported by the data source. */
  timezone: string;
  current: HourReading;
  /** Next 24 hourly readings, starting at the current hour. */
  hours: HourReading[];
  fetchedAt: string;
  source: AirSource;
}

/** Where the current reading comes from. */
export type AirSource =
  | {
      kind: 'stations';
      /** CPCB monitoring stations averaged for the current reading. */
      stations: string[];
      /** CPCB update time, as published (e.g. "29-11-2026 01:00:00"). */
      updated: string;
      /** Factor applied to the model forecast so it matches the stations. */
      calibration: number;
    }
  | { kind: 'model' };

export type ActionKind = 'routine' | 'indoor' | 'health';

export interface PlanAction {
  id: string;
  kind: ActionKind;
  /** Human time range such as "3 PM–5 PM", when the action is time-bound. */
  when?: string;
  title: string;
  detail: string;
  /** The measurable effect, in plain words. */
  impact?: string;
}

export interface Swap {
  id: string;
  from: CommuteMode;
  to: CommuteMode;
  fromLabel: string;
  toLabel: string;
  /** Positive = less PM2.5 inhaled per trip. */
  exposureCutPct: number;
  co2SavedKgPerMonth: number;
  minutesChange: number;
}

export interface Plan {
  category: Category;
  dayCategory: Category;
  currentPm25: number;
  currentPm10: number;
  currentAqi: number;
  /** Pollutant that sets the AQI. */
  dominant: 'PM2.5' | 'PM10';
  dayAvgPm25: number;
  worstHour: HourReading | null;
  cleanestWindow: TimeWindow | null;
  actions: PlanAction[];
  swaps: Swap[];
}

const WINDOW_HOURS = 2;

const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export function buildPlan(profile: Profile, air: AirSnapshot): Plan {
  const now = nationalAqi(air.current.pm25, air.current.pm10);
  const dayAvgPm25 = Math.round(mean(air.hours.map((h) => h.pm25)));
  const dayCategory = categorize(dayAvgPm25);
  const window = findCleanestWindow(air.hours, WINDOW_HOURS);
  const worstHour = findWorstHour(air.hours);

  return {
    category: now.category,
    dayCategory,
    currentPm25: Math.round(air.current.pm25),
    currentPm10: Math.round(air.current.pm10),
    currentAqi: now.aqi,
    dominant: now.dominant,
    dayAvgPm25,
    worstHour,
    cleanestWindow: window,
    actions: [
      ...routineActions(profile, dayCategory, window, worstHour),
      ...healthActions(profile, dayCategory),
      ...indoorActions(profile),
    ],
    swaps: buildSwaps(profile, dayAvgPm25),
  };
}

function routineActions(
  profile: Profile,
  day: Category,
  window: TimeWindow | null,
  worst: HourReading | null,
): PlanAction[] {
  const actions: PlanAction[] = [];
  const windowCut = window && worst ? percentChange(worst.pm25, window.avgPm25) : 0;
  const worstLabel = worst ? formatHour(worst.time) : '';
  const windowCategory = window ? categorize(window.avgPm25) : day;

  if (window) {
    actions.push({
      id: 'clean-window',
      kind: 'routine',
      when: formatWindow(window),
      title: 'Do outdoor errands in the cleanest stretch',
      detail: 'Groceries, school pickup and walks to the shop all fit here.',
      impact: windowCut > 0 ? `${windowCut}% less PM2.5 than at ${worstLabel}` : undefined,
    });
  }

  if (profile.outdoorExerciseMinutes > 0) {
    const sensitive = profile.hasRespiratoryCondition && windowCategory.rank >= 2;
    if (!window || windowCategory.rank >= 3 || sensitive) {
      const indoor = profile.hasPurifier ? INDOOR_PURIFIER_FACTOR : INDOOR_CLOSED_FACTOR;
      actions.push({
        id: 'exercise-indoors',
        kind: 'routine',
        title: `Move your ${profile.outdoorExerciseMinutes}-minute workout indoors`,
        detail:
          'Hard exercise makes you breathe 2–3 times more air. Try yoga, skipping or stair climbs with windows shut.',
        impact: `${percentChange(1, indoor)}% less PM2.5 inhaled than exercising outside`,
      });
    } else {
      actions.push({
        id: 'exercise-window',
        kind: 'routine',
        when: formatWindow(window),
        title: `Fit your ${profile.outdoorExerciseMinutes}-minute workout here`,
        detail: 'Keep away from main roads; parks and inner lanes carry less traffic smoke.',
        impact: windowCut > 0 ? `${windowCut}% less PM2.5 than at ${worstLabel}` : undefined,
      });
    }
  }

  if (profile.commuteMode !== 'none' && profile.commuteKm > 0 && day.rank >= 2) {
    const minutes = tripMinutes(profile.commuteMode, profile.commuteKm);
    const label = MODES[profile.commuteMode].label.toLowerCase();
    if (OPEN_AIR_MODES.includes(profile.commuteMode)) {
      actions.push({
        id: 'commute-mask',
        kind: 'routine',
        title: 'Wear a well-fitted N95 on your commute',
        detail: `About ${minutes} minutes each way by ${label}. Pinch the nose clip and check for gaps.`,
        impact: `About ${percentChange(1, N95_FACTOR)}% less PM2.5 inhaled per trip`,
      });
    } else if (profile.commuteMode === 'car') {
      actions.push({
        id: 'commute-recirculate',
        kind: 'routine',
        title: 'Keep car windows up with air on recirculate',
        detail: `About ${minutes} minutes each way. Fresh-air mode pulls street smoke straight in.`,
        impact: `Cabin PM2.5 stays about ${percentChange(1, MODES.car.exposureFactor)}% below the street`,
      });
    }
  }

  if (window && windowCategory.rank <= 2) {
    actions.push({
      id: 'ventilate',
      kind: 'routine',
      when: formatWindow(window),
      title: 'Air out the house for 10–15 minutes',
      detail: 'Clears cooking fumes and stale air. Shut the windows again afterwards.',
    });
  } else {
    actions.push({
      id: 'keep-shut',
      kind: 'routine',
      title: 'Keep windows shut all day',
      detail: `Outdoor air stays ${day.label.toLowerCase()} even at its best. Use the kitchen exhaust for fumes.`,
      impact: `Indoor PM2.5 about ${percentChange(1, INDOOR_CLOSED_FACTOR)}% below outdoors`,
    });
  }

  if (profile.hasChildren) {
    if (!window || windowCategory.rank >= 3) {
      actions.push({
        id: 'kids-indoors',
        kind: 'routine',
        title: "Keep children's play indoors today",
        detail: 'Children breathe faster for their size, and their lungs are still growing.',
      });
    } else {
      actions.push({
        id: 'kids-window',
        kind: 'routine',
        when: formatWindow(window),
        title: 'Schedule outdoor play for the children',
        detail: 'Children breathe faster for their size, so timing matters more for them.',
        impact: windowCut > 0 ? `${windowCut}% less PM2.5 than at ${worstLabel}` : undefined,
      });
    }
  }

  return actions;
}

function healthActions(profile: Profile, day: Category): PlanAction[] {
  const actions: PlanAction[] = [];
  if (profile.hasRespiratoryCondition && day.rank >= 2) {
    actions.push({
      id: 'health-medicines',
      kind: 'health',
      title: 'Keep inhalers and medicines within reach',
      detail:
        "Follow your doctor's action plan. Get care for breathlessness or chest tightness that does not settle.",
    });
  }
  if (profile.hasElderly && day.rank >= 3) {
    actions.push({
      id: 'health-elders',
      kind: 'health',
      title: 'Check on elders morning and evening',
      detail: 'Watch for cough, breathlessness, chest pain or unusual tiredness.',
    });
  }
  return actions;
}

function indoorActions(profile: Profile): PlanAction[] {
  const purifierGain = `Indoor PM2.5 about ${percentChange(INDOOR_CLOSED_FACTOR, INDOOR_PURIFIER_FACTOR)}% lower than a closed room alone`;
  const actions: PlanAction[] = [
    profile.hasPurifier
      ? {
          id: 'purifier-bedroom',
          kind: 'indoor',
          title: 'Run the purifier in the bedroom with the door shut',
          detail:
            'Your family spends 8 or more hours there. Start it on high 30 minutes before bed.',
          impact: purifierGain,
        }
      : {
          id: 'diy-filter',
          kind: 'indoor',
          title: 'Build a box-fan air filter',
          detail:
            'Tape a MERV-13 or HEPA-grade filter to the back of a box or table fan. Costs roughly ₹2,000–4,000.',
          impact: purifierGain,
        },
  ];

  if (profile.cookingFuel === 'biomass') {
    actions.push({
      id: 'cooking-biomass',
      kind: 'indoor',
      title: 'Cook on LPG or induction where you can',
      detail:
        'Wood, dung and coal smoke is one of the largest sources of indoor PM2.5 in Indian homes.',
      impact: 'Removes the biggest indoor smoke source',
    });
  } else if (profile.cookingFuel === 'lpg') {
    actions.push({
      id: 'cooking-exhaust',
      kind: 'indoor',
      title: 'Run the chimney or exhaust fan while cooking',
      detail: 'Gas flames and frying release fine particles. Keep the kitchen door closed.',
    });
  }

  actions.push({
    id: 'no-incense',
    kind: 'indoor',
    title: 'Skip incense, mosquito coils and dry sweeping',
    detail: 'All three put fine particles straight into indoor air. Mop with a damp cloth instead.',
  });
  return actions;
}

const SWAP_TARGETS: readonly CommuteMode[] = ['metro', 'bus', 'cycle', 'walk'];

export function buildSwaps(profile: Profile, pm25: number): Swap[] {
  const { commuteMode: from, commuteKm: km, commuteDaysPerWeek: days } = profile;
  if (from === 'none' || km <= 0) return [];
  const fromDose = commuteDose(from, km, pm25);
  const fromCo2 = monthlyCo2Kg(from, km, days);

  return SWAP_TARGETS.filter((to) => to !== from)
    .filter((to) => (to === 'walk' ? km <= 3 : to === 'cycle' ? km <= 8 : true))
    .map((to) => ({
      id: `${from}-to-${to}`,
      from,
      to,
      fromLabel: MODES[from].label,
      toLabel: MODES[to].label,
      exposureCutPct: percentChange(fromDose, commuteDose(to, km, pm25)),
      co2SavedKgPerMonth: Math.round((fromCo2 - monthlyCo2Kg(to, km, days)) * 10) / 10,
      minutesChange: tripMinutes(to, km) - tripMinutes(from, km),
    }))
    .filter((s) => s.exposureCutPct > 0 || s.co2SavedKgPerMonth > 0)
    .sort(
      (a, b) => b.exposureCutPct + b.co2SavedKgPerMonth - (a.exposureCutPct + a.co2SavedKgPerMonth),
    )
    .slice(0, 2);
}
