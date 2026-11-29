import { formatWindow, type Category } from './aqi.js';
import type { Plan } from './plan.js';
import type { Household } from './schemas.js';

export interface HealthTip {
  id: string;
  /** Who in the household this is for. */
  who: string;
  title: string;
  body: string;
}

/** Health guidance for the people in this household, scaled to today's air. */
export function buildHealthTips(h: Household, day: Category): HealthTip[] {
  const tips: HealthTip[] = [];
  const poor = day.rank >= 3;
  const c = h.conditions;

  if (c.asthma || c.copd) {
    tips.push({
      id: 'lungs-plan',
      who: c.asthma ? 'Asthma' : 'COPD',
      title: 'Keep the reliever inhaler on you, not in a drawer',
      body: poor
        ? 'On a day like this, follow the action plan your doctor gave you and step down outdoor effort. If the reliever is needed more than usual, call your doctor today.'
        : 'Air is manageable today, but smog can turn within hours. Keep the reliever with you and note any extra puffs.',
    });
  }
  if (c.heart) {
    tips.push({
      id: 'heart-effort',
      who: 'Heart condition',
      title: 'Skip hard effort outdoors when the air is thick',
      body: 'Fine particles raise the strain on the heart. Choose indoor, gentle activity, and treat chest pain, unusual breathlessness or palpitations as an emergency (dial 112).',
    });
  }
  if (c.pregnancy) {
    tips.push({
      id: 'pregnancy-exposure',
      who: 'Pregnancy',
      title: 'Cut time in traffic and keep one room clean',
      body: 'Studies link heavy PM2.5 exposure in pregnancy with lower birth weight. Ride with windows shut, wear a well-fitted N95 outdoors, and sleep in the room with the purifier or filter fan.',
    });
  }
  if (c.allergies) {
    tips.push({
      id: 'allergy-rinse',
      who: 'Allergies',
      title: 'Rinse eyes and nose after time outside',
      body: 'Smog particles carry irritants that set off allergies. A saline rinse and a face wash after coming in clear most of them.',
    });
  }
  if (h.children > 0) {
    tips.push({
      id: 'kids-lungs',
      who: h.children === 1 ? 'Your child' : 'Your children',
      title: poor ? 'Shorter, later outdoor play' : 'Outdoor play in the clean window',
      body: 'Children breathe faster than adults for their size and spend more time near the ground, where traffic smoke sits. Watch for coughing at night: it is often the first sign.',
    });
  }
  if (h.elders > 0) {
    tips.push({
      id: 'elders-watch',
      who: h.elders === 1 ? 'Elder at home' : 'Elders at home',
      title: 'Check in morning and evening',
      body: 'Older lungs and hearts react later and harder. Ask about breathlessness, chest tightness and tiredness, and keep their room the cleanest one in the house.',
    });
  }
  if (h.worksOutdoors) {
    tips.push({
      id: 'outdoor-work',
      who: 'Outdoor work',
      title: 'Take breaks indoors and change the mask daily',
      body: 'An N95 loses its seal once it gets damp or bent. A fresh one each shift and short breaks inside cut the day’s dose more than anything else you control.',
    });
  }
  if (h.anyoneSmokes) {
    tips.push({
      id: 'smoke-outside',
      who: 'Smoker at home',
      title: 'Smoke outside, never inside',
      body: 'One cigarette indoors can push room PM2.5 above the outdoor level on a bad day. Smoking outside protects everyone else at home. India’s national tobacco quitline offers free help to stop.',
    });
  }

  tips.push({
    id: 'symptoms',
    who: 'Everyone',
    title: 'Know when to stop and get help',
    body: 'Burning eyes and a scratchy throat are common on smog days. Breathlessness at rest, chest pain or lips turning blue are not: dial 112.',
  });
  return tips;
}

export interface Tip {
  id: string;
  topic: 'Home air' | 'Kitchen' | 'Masks' | 'Getting around' | 'Children' | 'Myths';
  title: string;
  body: string;
  /** Higher when the tip fits this household. */
  relevance: (h: Household) => number;
}

const OPEN_AIR = ['walk', 'cycle', 'two_wheeler', 'auto'];

export const TIPS: readonly Tip[] = [
  {
    id: 'box-fan',
    topic: 'Home air',
    title: 'A box-fan filter cleans a bedroom for a fraction of a purifier’s price',
    body: 'Strap a MERV-13 filter to the intake side of a box or table fan. In a closed bedroom it clears fine particles about as well as an entry-level purifier.',
    relevance: (h) => (h.hasPurifier ? 1 : 5),
  },
  {
    id: 'one-clean-room',
    topic: 'Home air',
    title: 'Make one room the clean room',
    body: 'Run the purifier in the room where people sleep, keep its door shut, and seal the window gap with tape. One room done well beats the whole house done badly.',
    relevance: (h) => (h.children + h.elders > 0 ? 5 : 3),
  },
  {
    id: 'purifier-size',
    topic: 'Home air',
    title: 'Size the purifier to the room',
    body: 'Look at the CADR number on the box. It should be about two thirds of the floor area in square feet. A small purifier in a big room changes almost nothing.',
    relevance: (h) => (h.hasPurifier ? 4 : 2),
  },
  {
    id: 'wet-mop',
    topic: 'Home air',
    title: 'Mop, do not sweep',
    body: 'A dry broom throws settled dust straight back into the air. A damp cloth or mop picks it up.',
    relevance: () => 3,
  },
  {
    id: 'incense',
    topic: 'Home air',
    title: 'Incense and mosquito coils are smoke sources',
    body: 'A burning coil gives off as much fine particle mass as dozens of cigarettes. Use a plug-in repellent or a net instead.',
    relevance: (h) => (h.usesIncense ? 6 : 1),
  },
  {
    id: 'chimney',
    topic: 'Kitchen',
    title: 'Switch the chimney on before the pan',
    body: 'Frying and tadka release the most smoke in the first minutes. Start the exhaust first and leave it running ten minutes after.',
    relevance: (h) => (h.cookingFuel === 'lpg' ? 5 : 2),
  },
  {
    id: 'clean-fuel',
    topic: 'Kitchen',
    title: 'Every meal on gas or induction instead of a chulha matters',
    body: 'Solid fuel smoke indoors is one of the largest health risks in Indian homes. Even moving only the daily cooking to LPG or induction cuts most of it.',
    relevance: (h) => (h.cookingFuel === 'biomass' ? 7 : 0),
  },
  {
    id: 'n95-fit',
    topic: 'Masks',
    title: 'The seal matters more than the brand',
    body: 'Press the nose clip to your face, then breathe out hard. If you feel air at the edges, it is leaking. Cloth and surgical masks do little against smog.',
    relevance: (h) => (h.worksOutdoors || OPEN_AIR.includes(h.commuteMode) ? 6 : 3),
  },
  {
    id: 'mask-kids',
    topic: 'Masks',
    title: 'Masks for children need a child size',
    body: 'An adult N95 on a child leaks all round. Look for kid-sized N95 or KN95 masks and keep outdoor time short instead.',
    relevance: (h) => (h.children > 0 ? 5 : 0),
  },
  {
    id: 'recirculate',
    topic: 'Getting around',
    title: 'Car on recirculate, windows up',
    body: 'In traffic, fresh-air mode pulls in exhaust from the car ahead. Recirculation keeps cabin air far cleaner on short trips.',
    relevance: (h) => (h.commuteMode === 'car' ? 6 : 1),
  },
  {
    id: 'back-roads',
    topic: 'Getting around',
    title: 'Walk one street back from the main road',
    body: 'Pollution drops sharply within a few dozen metres of heavy traffic. A parallel lane is often much cleaner for the same trip.',
    relevance: (h) => (['walk', 'cycle'].includes(h.commuteMode) ? 6 : 2),
  },
  {
    id: 'metro',
    topic: 'Getting around',
    title: 'Metro coaches are among the cleaner places in a smoggy city',
    body: 'Sealed, filtered coaches keep PM2.5 well below street level. Taking the metro protects you and keeps a vehicle off the road.',
    relevance: (h) => (h.commuteMode !== 'metro' && h.commuteKm > 3 ? 4 : 1),
  },
  {
    id: 'school-run',
    topic: 'Children',
    title: 'Wait inside the gate, not at the roadside',
    body: 'The school gate at drop-off is one of the dirtiest spots of the day: idling engines in a queue. Waiting a few steps inside makes a real difference.',
    relevance: (h) => (h.children > 0 ? 5 : 0),
  },
  {
    id: 'myth-plants',
    topic: 'Myths',
    title: 'House plants do not clean smog',
    body: 'You would need hundreds of plants per room to match one filter fan. Keep them for joy, not for air.',
    relevance: () => 2,
  },
  {
    id: 'myth-morning',
    topic: 'Myths',
    title: 'Early morning is not always the cleanest',
    body: 'In winter, cold air traps smoke close to the ground overnight, so early mornings are often the worst. The afternoon, once the ground warms, is usually cleaner.',
    relevance: (h) => (h.exerciseTime === 'morning' ? 7 : 3),
  },
  {
    id: 'myth-indoors',
    topic: 'Myths',
    title: 'Indoors is not automatically safe',
    body: 'Outdoor smog seeps in through gaps, and cooking, incense and smoking add their own. Without filtering, indoor air often tracks outdoor air closely.',
    relevance: () => 3,
  },
];

/** Tips ordered by how well they fit this household. */
export function rankTips(h: Household): Tip[] {
  return [...TIPS].sort((a, b) => b.relevance(h) - a.relevance(h));
}

export interface NotificationDraft {
  kind: 'clean-window' | 'poor-air' | 'daily-summary';
  title: string;
  body: string;
}

/** Today's notifications for this household, honouring its alert settings. */
export function buildNotifications(h: Household, plan: Plan): NotificationDraft[] {
  const drafts: NotificationDraft[] = [];
  const w = plan.cleanestWindow;
  if (h.alerts.cleanWindow && w) {
    drafts.push({
      kind: 'clean-window',
      title: `Cleanest air today: ${formatWindow(w)}`,
      body: `Plan walks, errands and play for ${formatWindow(w)}, when PM2.5 is lowest in ${h.location.name}.`,
    });
  }
  if (h.alerts.poorAir && plan.dayCategory.rank >= 3) {
    drafts.push({
      kind: 'poor-air',
      title: `${plan.dayCategory.label} air in ${h.location.name} today`,
      body: plan.dayCategory.advice,
    });
  }
  if (h.alerts.dailySummary) {
    drafts.push({
      kind: 'daily-summary',
      title: 'Your plan for today is ready',
      body: `${plan.actions.length} steps, starting with: ${plan.actions[0]?.title ?? 'check the air'}.`,
    });
  }
  return drafts;
}
