// Design tokens (§37-38, §72)
// Centralized visual constants — edit here first for branding changes

export const designTokens = {
  colors: {
    dark: {
      bg: '#040711',
      text: '#F8FAFC',
      textMuted: '#94A3B8',
      accent: '#EA580C',
      accentSecondary: '#D97706',
      surface: 'rgba(15, 23, 42, 0.18)',
      surfaceLuxury: 'rgba(15, 23, 42, 0.72)',
      border: 'rgba(255, 255, 255, 0.20)',
      borderLuxury: 'rgba(255, 255, 255, 0.16)',
    },
    light: {
      bg: '#F1F5F9',
      text: '#0F172A',
      textMuted: '#64748B',
      accent: '#EA580C',
      accentSecondary: '#D97706',
      surface: 'rgba(255, 255, 255, 0.18)',
      surfaceLuxury: 'rgba(255, 255, 255, 0.26)',
      border: 'rgba(255, 255, 255, 0.85)',
      borderLuxury: 'rgba(255, 255, 255, 0.90)',
    },
  },
  gradients: {
    accent: 'linear-gradient(135deg, #EA580C 0%, #D97706 100%)',
    hero: 'linear-gradient(135deg, #EA580C 0%, #D97706 50%, #F59E0B 100%)',
  },
  glass: {
    outerBlur: '3px',
    luxuryBlur: '8px',
    luxurySaturation: '190%',
    borderRadius: '26px',
    cardRadius: '1.5rem',
  },
  kineticGrid: {
    cellSize: 55,
    influenceRadius: 260,
    maxWarp: 24,
    lerpSpeed: 0.08,
  },
  animation: {
    springBounce: 'cubic-bezier(0.175, 0.885, 0.32, 2.2)',
    duration: '0.7s',
  },
  resourceTypes: [
    { value: 'notes', label: 'Notes', color: 'blue' },
    { value: 'question_paper', label: 'Question Paper', color: 'purple' },
    { value: 'syllabus', label: 'Syllabus', color: 'green' },
    { value: 'ppt', label: 'PPT', color: 'orange' },
    { value: 'assignment', label: 'Assignment', color: 'amber' },
    { value: 'reference', label: 'Reference', color: 'cyan' },
    { value: 'other', label: 'Other', color: 'slate' },
  ],
} as const;
