import { Category } from '../types/news';

// Category ids must match backend/src/lib/sources.ts ('deep' and 'history' are special feeds)
// Colours are dark enough for white text on a chip AND for coloured text on
// the light paper surfaces (>= 4.5:1, see scripts/contrast-check.mjs).
export const CATEGORIES: Category[] = [
  { id: 'all',           nameHindi: 'सभी',       nameEnglish: 'All',           emoji: '📰', color: '#A84300' },
  { id: 'deep',          nameHindi: 'विस्तार से',  nameEnglish: 'In depth',      emoji: '📖', color: '#7C2D12' },
  { id: 'history',       nameHindi: 'आज का इतिहास', nameEnglish: 'On this day', emoji: '📜', color: '#5B21B6' },
  { id: 'india',         nameHindi: 'देश',        nameEnglish: 'India',         emoji: '🇮🇳', color: '#A84300' },
  { id: 'world',         nameHindi: 'दुनिया',     nameEnglish: 'World',         emoji: '🌍', color: '#1D4ED8' },
  { id: 'sports',        nameHindi: 'खेल',        nameEnglish: 'Sports',        emoji: '🏆', color: '#126B34' },
  { id: 'entertainment', nameHindi: 'मनोरंजन',    nameEnglish: 'Entertainment', emoji: '🎬', color: '#7E22CE' },
  { id: 'tech',          nameHindi: 'तकनीक',      nameEnglish: 'Technology',    emoji: '💻', color: '#0B6680' },
  { id: 'business',      nameHindi: 'व्यापार',     nameEnglish: 'Business',      emoji: '📈', color: '#8A5000' },
  { id: 'health',        nameHindi: 'स्वास्थ्य',   nameEnglish: 'Health',        emoji: '❤️', color: '#B91C1C' },
  { id: 'uttarakhand',   nameHindi: 'उत्तराखंड',  nameEnglish: 'Uttarakhand',   emoji: '🏔️', color: '#046B4E' },
];

export const getCategoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
