import type { CategoryId, CategoryInfo } from '../types'

export const CATEGORIES: Record<CategoryId, CategoryInfo> = {
  VIP: { id: 'VIP', label: 'VIP Experience', price: 249, color: '#D4AF76', blurb: 'Closest premium reserved floor seating. Best stage proximity.' },
  PREMIUM: { id: 'PREMIUM', label: 'Premium', price: 149, color: '#8B5CF6', blurb: 'Excellent angles from the lower bowl and rear floor.' },
  REGULAR: { id: 'REGULAR', label: 'Regular', price: 89, color: '#4F7DF3', blurb: 'Standard seating along the sides of the lower bowl.' },
  BALCONY: { id: 'BALCONY', label: 'Balcony', price: 49, color: '#DCE2EC', blurb: 'Elevated panoramic viewing from the upper tier.' },
}
export const CATEGORY_ORDER: CategoryId[] = ['VIP', 'PREMIUM', 'REGULAR', 'BALCONY']
export const SERVICE_FEE_RATE = 0.08
export const HOLD_MS = 5 * 60 * 1000

export const EVENT = {
  brand: 'AURENA',
  tagline: 'Your Seat. Your Perspective. Your Experience.',
  name: 'AFTERLIGHT',
  subtitle: 'Live Experience',
  venue: 'AURENA International Arena',
  city: 'Neo Harbour',
  dateLabel: 'SAT 14 NOV 2026',
  timeLabel: 'Doors 18:30 · Show 20:30',
  credit: 'Designed & Developed by Andreas',
}
