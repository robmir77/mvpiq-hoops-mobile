import { getAvailableSkillFocuses } from '../utils/skillFocusCatalog'
import { SkillFocus } from '../types/ai-training.types'

describe('skillFocusCatalog', () => {
    it('exposes only skills covered by public exercise categories', () => {
        const available = getAvailableSkillFocuses([
            { category: 'tiro' },
            { category: 'footwork' },
        ])

        expect(available).toEqual([SkillFocus.SHOOTING, SkillFocus.FOOTWORK])
    })

    it('does not expose unsupported skills when the catalog is empty or unclassified', () => {
        expect(getAvailableSkillFocuses([])).toEqual([])
        expect(getAvailableSkillFocuses([{ category: undefined }, { category: 'miscellaneous' }])).toEqual([])
    })

    it('normalizes accented and spaced category names', () => {
        expect(getAvailableSkillFocuses([{ category: 'lavoro di piedi' }])).toEqual([SkillFocus.FOOTWORK])
    })
})
