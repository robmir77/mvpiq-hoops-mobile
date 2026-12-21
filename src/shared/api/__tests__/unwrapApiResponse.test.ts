import { unwrapApiResponse } from '../unwrapApiResponse'

describe('unwrapApiResponse', () => {
    it('returns data from the standard successful envelope', () => {
        const value = [{ id: 'one' }]
        expect(unwrapApiResponse({ success: true, data: value, message: 'ok' })).toBe(value)
    })

    it('preserves direct DTO responses', () => {
        const value = { id: 'one', title: 'Direct response' }
        expect(unwrapApiResponse(value)).toBe(value)
    })

    it('does not unwrap domain objects that happen to have a data property without success', () => {
        const value = { data: 'domain value', count: 1 }
        expect(unwrapApiResponse(value)).toBe(value)
    })
})
