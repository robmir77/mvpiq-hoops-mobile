import AsyncStorage from '@react-native-async-storage/async-storage'
import { clearAuth, loadAuth, saveAuth, saveToken } from '../authStorage'

describe('authStorage', () => {
    beforeEach(async () => {
        await AsyncStorage.clear()
    })

    it('persists the canonical token and user together', async () => {
        const user = { id: 'player-1', role: 'PLAYER' }

        await saveAuth('access-token', user)

        await expect(loadAuth()).resolves.toEqual({
            token: 'access-token',
            user: { ...user, roles: ['PLAYER'], activeRole: 'PLAYER' },
        })
        await expect(AsyncStorage.getItem('token')).resolves.toBeNull()
    })

    it('updates the canonical token after refresh without retaining the legacy key', async () => {
        await AsyncStorage.setItem('token', 'old-token')

        await saveToken('new-token')

        await expect(AsyncStorage.getItem('auth_token')).resolves.toBe('new-token')
        await expect(AsyncStorage.getItem('token')).resolves.toBeNull()
    })

    it('clears canonical and legacy credentials and the saved user', async () => {
        await AsyncStorage.multiSet([
            ['auth_token', 'canonical-token'],
            ['token', 'legacy-token'],
            ['auth_user', JSON.stringify({ id: 'player-1' })],
        ])

        await clearAuth()

        await expect(AsyncStorage.multiGet(['auth_token', 'token', 'auth_user'])).resolves.toEqual([
            ['auth_token', null],
            ['token', null],
            ['auth_user', null],
        ])
    })
})
