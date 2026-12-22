import type { ComponentType } from 'react';
import type { CardProps } from '@/lib/types';
export { OverviewCard } from './OverviewCard';
export { ChatterboxCard } from './ChatterboxCard';
export { NightOwlCard } from './NightOwlCard';
export { VibeCheckCard } from './VibeCheckCard';
export { AlwaysOnCallCard } from './AlwaysOnCallCard';
export { HallOfFameCard } from './HallOfFameCard';
export { AwardsCard } from './AwardsCard';
export { DuoCard } from './DuoCard';
export { MonthsCard } from './MonthsCard';
export { PersonalCard } from './PersonalCard';
import { OverviewCard } from './OverviewCard';
import { ChatterboxCard } from './ChatterboxCard';
import { NightOwlCard } from './NightOwlCard';
import { VibeCheckCard } from './VibeCheckCard';
import { AlwaysOnCallCard } from './AlwaysOnCallCard';
import { HallOfFameCard } from './HallOfFameCard';
import { AwardsCard } from './AwardsCard';
import { DuoCard } from './DuoCard';
import { MonthsCard } from './MonthsCard';
import { PersonalCard } from './PersonalCard';
export const CARDS = [OverviewCard, ChatterboxCard, NightOwlCard, VibeCheckCard, AlwaysOnCallCard, HallOfFameCard, AwardsCard, DuoCard, MonthsCard];
export const CARD_TITLES = ['Overview', 'Chatterbox', 'Night owl', 'Vibe check', 'Always on call', 'Hall of fame', 'Group awards', 'Duo of the year', 'Year in months'];
export const PERSONAL_CARD_NO = 10;
export const PERSONAL_CARD_TITLE = 'Your year';

export function cardComponent(n: number): ComponentType<CardProps> {
  if (n === PERSONAL_CARD_NO) return PersonalCard;
  const card = CARDS[n - 1];
  if (!card) throw new RangeError(`No card number ${n}`);
  return card;
}

export function cardTitle(n: number): string {
  if (n === PERSONAL_CARD_NO) return PERSONAL_CARD_TITLE;
  const title = CARD_TITLES[n - 1];
  if (!title) throw new RangeError(`No card number ${n}`);
  return title;
}
