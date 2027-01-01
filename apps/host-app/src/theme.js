// CVOS Design Tokens & Style Foundations
// Tabletop Card Deck Aesthetic

export const THEME = {
  colors: {
    // Brand identity
    brandPrimary: '#1A1A1A',
    brandSecondary: '#2E7D5B',
    brandAccent: '#E07A5F',
    brandDark: '#1A1A1A',

    // Backgrounds & Surface Hierarchy (Warm Paper & Cream Card Stock)
    bgApp: '#F6F3EC',
    bgChat: '#EFE9DC',
    surfaceCard: '#FCFBF7',
    surfaceElevated: '#F9F7F1',
    surfaceFrame: '#EFE9DC',
    surfaceMuted: '#F3EFE6',
    dockBg: '#F9F7F1',
    dockActivePill: '#EFEAE0',

    // Text
    textPrimary: '#1A1A1A',
    textSecondary: '#6B655C',
    textMuted: '#8D867B',
    textInverse: '#FFFFFF',

    // Borders & Accents
    borderSubtle: '#E6E0D4',
    borderProminent: '#D6CFC2',
    borderActive: '#1A1A1A',

    // Status & Feedback
    success: '#2E7D5B',
    successBg: '#E6F4EE',
    warning: '#D97706',
    warningBg: '#FEF3C7',
    danger: '#DC2626',
  },

  shadows: {
    soft: {
      shadowColor: '#1E1912',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
    card: {
      shadowColor: '#1E1912',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.12,
      shadowRadius: 20,
      elevation: 6,
    },
    dock: {
      shadowColor: '#1E1912',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.10,
      shadowRadius: 18,
      elevation: 8,
    },
    sheet: {
      shadowColor: '#1E1912',
      shadowOffset: { width: 0, height: -6 },
      shadowOpacity: 0.14,
      shadowRadius: 18,
      elevation: 12,
    },
  },

  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 22,
    card: 22,
    xxl: 28,
    pill: 9999,
    full: 9999,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
};
