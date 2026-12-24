import { hajiPizzaPreset } from './hajiPizza';
import { pizzaVibesPreset } from './pizzaVibes';
import { newKashmirPreset } from './newKashmir';
import { burgerClubPreset } from './burgerClub';
import { hotNSpicyPreset } from './hotNSpicy';
import { shawarmaEmpirePreset } from './shawarmaEmpire';
import type { DemoPreset } from './types';

const CLIENT_PRESETS: Record<string, DemoPreset> = {
  'haji-pizza': hajiPizzaPreset,
  'pizza-vibes': pizzaVibesPreset,
  'new-kashmir': newKashmirPreset,
  'burger-club': burgerClubPreset,
  'hot-n-spicy': hotNSpicyPreset,
  'shawarma-empire': shawarmaEmpirePreset,
};

export function getClientPreset(slug?: string): DemoPreset | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return CLIENT_PRESETS[normalized] ?? null;
}

export function listClientPresetSlugs(): string[] {
  return Object.keys(CLIENT_PRESETS);
}

export type { DemoPreset };
