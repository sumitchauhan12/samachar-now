import { Category } from '../types/news';

export const CATEGORIES: Category[] = [
  {
    id: 'all',
    nameHindi: 'सभी',
    nameEnglish: 'All',
    icon: 'newspaper',
    rssUrls: [
      'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi', // Google News Hindi
    ],
    color: '#FF6B00',
    gradient: ['#FF6B00', '#FF8C3A'],
  },
  {
    id: 'india',
    nameHindi: 'देश',
    nameEnglish: 'India',
    icon: 'flag',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/NATION?hl=hi&gl=IN&ceid=IN:hi', // Google News India
      'https://feeds.theprint.in/feed', // The Print (investigative, credible)
      'https://feeds.scroll.in/feed', // Scroll.in (analysis-focused)
    ],
    color: '#FF6B00',
    gradient: ['#FF6B00', '#FF4500'],
  },
  {
    id: 'world',
    nameHindi: 'दुनिया',
    nameEnglish: 'World',
    icon: 'globe-alt',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/WORLD?hl=hi&gl=IN&ceid=IN:hi',
    ],
    color: '#3B82F6',
    gradient: ['#1D4ED8', '#3B82F6'],
  },
  {
    id: 'sports',
    nameHindi: 'खेल',
    nameEnglish: 'Sports',
    icon: 'trophy',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=hi&gl=IN&ceid=IN:hi',
    ],
    color: '#22C55E',
    gradient: ['#15803D', '#22C55E'],
  },
  {
    id: 'entertainment',
    nameHindi: 'मनोरंजन',
    nameEnglish: 'Entertainment',
    icon: 'film',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=hi&gl=IN&ceid=IN:hi',
    ],
    color: '#A855F7',
    gradient: ['#7C3AED', '#A855F7'],
  },
  {
    id: 'tech',
    nameHindi: 'तकनीक',
    nameEnglish: 'Technology',
    icon: 'cpu-chip',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=hi&gl=IN&ceid=IN:hi',
      'https://feeds.scroll.in/tech', // Scroll.in Tech section
    ],
    color: '#06B6D4',
    gradient: ['#0284C7', '#06B6D4'],
  },
  {
    id: 'business',
    nameHindi: 'व्यापार',
    nameEnglish: 'Business',
    icon: 'chart-bar',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=hi&gl=IN&ceid=IN:hi',
      'https://feeds.theprint.in/feed', // The Print (business analysis)
    ],
    color: '#F59E0B',
    gradient: ['#D97706', '#F59E0B'],
  },
  {
    id: 'health',
    nameHindi: 'स्वास्थ्य',
    nameEnglish: 'Health',
    icon: 'heart',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/topic/HEALTH?hl=hi&gl=IN&ceid=IN:hi',
    ],
    color: '#EF4444',
    gradient: ['#B91C1C', '#EF4444'],
  },
  {
    id: 'uttarakhand',
    nameHindi: 'उत्तराखंड',
    nameEnglish: 'Uttarakhand',
    icon: 'map-pin',
    rssUrls: [
      'https://news.google.com/rss/headlines/section/geo/Uttarakhand?hl=hi&gl=IN&ceid=IN:hi',
    ],
    color: '#34D399',
    gradient: ['#059669', '#34D399'],
  },
];

export const getCategoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
