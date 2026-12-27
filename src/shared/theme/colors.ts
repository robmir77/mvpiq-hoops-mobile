// Shared semantic design tokens. Keep legacy keys stable while screens migrate.
export const colors = {
    background: '#0b0f1a',
    surface: '#121826',
    card: '#121826',
    cardElevated: '#182235',
    cardBorder: '#1f2a3d',
    primary: '#ff8c00',
    primaryPressed: '#e67e00',
    textPrimary: '#ffffff',
    textSecondary: '#aaaaaa',
    textMuted: '#7b8798',
    success: '#10b981',
    successBorder: '#059669',
    error: '#ef4444',
    errorBorder: '#dc2626',
    warning: '#f59e0b',
    warningBorder: '#d97706',
    info: '#ff8c00',
    infoBorder: '#ea580c',
    overlay: 'rgba(0, 0, 0, 0.72)',
    disabled: '#475569',
} as const


// Shared layout and typography tokens for consistent mobile surfaces.
export const spacing = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    section: 28,
} as const

export const radii = {
    sm: 8,
    md: 12,
    lg: 16,
    pill: 999,
} as const

export const typography = {
    caption: 12,
    bodySmall: 14,
    body: 16,
    subtitle: 18,
    title: 24,
    display: 28,
    lineBody: 22,
} as const
