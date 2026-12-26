import { Exercise } from '@/features/exercises/api/exercises.api'
import { SkillFocus } from '../types/ai-training.types'

export interface SkillFocusOption {
    value: SkillFocus
    label: string
    categoryAliases: string[]
}

export const SKILL_FOCUS_OPTIONS: SkillFocusOption[] = [
    { value: SkillFocus.DRIBBLING, label: 'Palleggio', categoryAliases: ['dribbling', 'palleggio', 'ball handling', 'ball-handling'] },
    { value: SkillFocus.SHOOTING, label: 'Tiro', categoryAliases: ['shooting', 'tiro'] },
    { value: SkillFocus.PASSING, label: 'Passaggio', categoryAliases: ['passing', 'passaggio'] },
    { value: SkillFocus.FINISHING, label: 'Conclusioni', categoryAliases: ['finishing', 'conclusioni', 'layup'] },
    { value: SkillFocus.DEFENSE, label: 'Difesa', categoryAliases: ['defense', 'defence', 'difesa'] },
    { value: SkillFocus.POSITIONING, label: 'Posizionamento', categoryAliases: ['positioning', 'posizionamento'] },
    { value: SkillFocus.GAME_IQ, label: 'Letture di gioco', categoryAliases: ['game iq', 'game-iq', 'letture', 'visione', 'decision making'] },
    { value: SkillFocus.ATHLETICISM, label: 'Atletismo', categoryAliases: ['athleticism', 'atletismo', 'conditioning', 'condizionamento'] },
    { value: SkillFocus.FOOTWORK, label: 'Lavoro di piedi', categoryAliases: ['footwork', 'lavoro di piedi'] },
]

const normalizeCategory = (value: string): string => value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

export const getAvailableSkillFocuses = (exercises: Pick<Exercise, 'category'>[]): SkillFocus[] => {
    const categories = exercises
        .map(exercise => exercise.category)
        .filter((category): category is string => Boolean(category))
        .map(normalizeCategory)

    return SKILL_FOCUS_OPTIONS
        .filter(option => option.categoryAliases.some(alias => {
            const normalizedAlias = normalizeCategory(alias)
            return categories.some(category => category === normalizedAlias || category.includes(normalizedAlias))
        }))
        .map(option => option.value)
}
