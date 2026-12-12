import { Category } from '../types/news';

// Category ids must match backend/src/lib/sources.ts
export const CATEGORIES: Category[] = [
  { id: 'all',           nameHindi: 'सभी',       nameEnglish: 'All',           emoji: '📰', color: '#FF6B00' },
  { id: 'india',         nameHindi: 'देश',        nameEnglish: 'India',         emoji: '🇮🇳', color: '#FF6B00' },
  { id: 'world',         nameHindi: 'दुनिया',     nameEnglish: 'World',         emoji: '🌍', color: '#3B82F6' },
  { id: 'sports',        nameHindi: 'खेल',        nameEnglish: 'Sports',        emoji: '🏆', color: '#22C55E' },
  { id: 'entertainment', nameHindi: 'मनोरंजन',    nameEnglish: 'Entertainment', emoji: '🎬', color: '#A855F7' },
  { id: 'tech',          nameHindi: 'तकनीक',      nameEnglish: 'Technology',    emoji: '💻', color: '#06B6D4' },
  { id: 'business',      nameHindi: 'व्यापार',     nameEnglish: 'Business',      emoji: '📈', color: '#F59E0B' },
  { id: 'health',        nameHindi: 'स्वास्थ्य',   nameEnglish: 'Health',        emoji: '❤️', color: '#EF4444' },
  { id: 'uttarakhand',   nameHindi: 'उत्तराखंड',  nameEnglish: 'Uttarakhand',   emoji: '🏔️', color: '#34D399' },
];

export const getCategoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
