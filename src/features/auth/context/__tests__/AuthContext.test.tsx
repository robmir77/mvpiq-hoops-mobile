import React, { useContext } from 'react'
import { Button, Text } from 'react-native'
import { fireEvent, render, waitFor } from '@testing-library/react-native'
import { AuthContext, AuthProvider } from '../AuthContext'
import { loadAuth } from '@/shared/storage/authStorage'
import { logout } from '../../api/auth'

jest.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({
        clear: jest.fn(),
        invalidateQueries: jest.fn(),
    }),
}))

jest.mock('../../api/auth', () => ({
    logout: jest.fn(),
}))

jest.mock('@/shared/storage/authStorage', () => ({
    loadAuth: jest.fn(),
    saveAuth: jest.fn(),
}))

const AuthStateProbe = () => {
    const auth = useContext(AuthContext)
    return (
        <>
            <Text testID="auth-state">{auth?.user ? 'authenticated' : 'anonymous'}</Text>
            <Button title="Logout" onPress={() => auth?.logout()} />
        </>
    )
}

describe('AuthProvider logout', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        ;(loadAuth as jest.Mock).mockResolvedValue({
            token: 'test-token',
            user: { id: 'player-1', roles: ['PLAYER'], activeRole: 'PLAYER' },
        })
    })

    it('clears the in-memory session even when logout reports an error', async () => {
        ;(logout as jest.Mock).mockRejectedValue(new Error('storage cleanup failed'))

        const screen = render(
            <AuthProvider>
                <AuthStateProbe />
            </AuthProvider>
        )

        await waitFor(() => {
            expect(screen.getByTestId('auth-state').props.children).toBe('authenticated')
        })

        fireEvent.press(screen.getByText('Logout'))

        await waitFor(() => {
            expect(screen.getByTestId('auth-state').props.children).toBe('anonymous')
        })
    })
})
