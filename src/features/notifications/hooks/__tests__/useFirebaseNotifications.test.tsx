import React from 'react'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import FirebaseService from '../../services/FirebaseService'
import { registerDeviceToken } from '../../api/device-token.api'
import { useFirebaseNotifications } from '../useFirebaseNotifications'

jest.mock('@react-navigation/native', () => ({ useNavigation: jest.fn() }))
jest.mock('@/features/auth/context/AuthContext', () => {
  const ReactModule = require('react')
  return { AuthContext: ReactModule.createContext(null) }
})
jest.mock('../../services/FirebaseService', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(),
    getFCMToken: jest.fn(),
    onForegroundMessage: jest.fn(),
    onNotificationOpenedApp: jest.fn(),
    getInitialNotification: jest.fn(),
    onTokenRefresh: jest.fn(),
  },
}))
jest.mock('../../api/device-token.api', () => ({
  registerDeviceToken: jest.fn(),
}))

const firebase = FirebaseService as unknown as {
  initialize: jest.Mock
  getFCMToken: jest.Mock
  onForegroundMessage: jest.Mock
  onNotificationOpenedApp: jest.Mock
  getInitialNotification: jest.Mock
  onTokenRefresh: jest.Mock
}
const registerToken = registerDeviceToken as jest.Mock
const navigation = { navigate: jest.fn() }
const wrapper = ({ children }: React.PropsWithChildren) => (
  <AuthContext.Provider value={{ user: { id: 'player-1' } } as any}>
    {children}
  </AuthContext.Provider>
)

describe('useFirebaseNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(useNavigation as jest.Mock).mockReturnValue(navigation)
    firebase.initialize.mockResolvedValue(undefined)
    firebase.getFCMToken.mockResolvedValue('fcm-token')
    firebase.onForegroundMessage.mockReturnValue(jest.fn())
    firebase.onNotificationOpenedApp.mockReturnValue(jest.fn())
    firebase.getInitialNotification.mockResolvedValue(null)
    firebase.onTokenRefresh.mockReturnValue(jest.fn())
    registerToken.mockResolvedValue({ id: 'device-token-1' })
  })

  it('registers the authenticated device token and routes a cold-start training reminder', async () => {
    firebase.getInitialNotification.mockResolvedValue({
      data: { type: 'TRAINING_REMINDER', sessionId: 'session-42', scheduledAt: '2026-12-27T18:00:00Z' },
    })

    const { result } = renderHook(() => useFirebaseNotifications(), { wrapper })

    await waitFor(() => expect(result.current.isInitialized).toBe(true))
    expect(registerToken).toHaveBeenCalledWith(expect.objectContaining({ token: 'fcm-token' }))
    expect(navigation.navigate).toHaveBeenCalledWith('ai_training_tools', {
      screen: 'AiTrainingCalendar',
      params: { sessionId: 'session-42', scheduledAt: '2026-12-27T18:00:00Z' },
    })
    expect(firebase.onForegroundMessage).toHaveBeenCalledTimes(1)
    expect(firebase.onNotificationOpenedApp).toHaveBeenCalledTimes(1)
    expect(firebase.onTokenRefresh).toHaveBeenCalledTimes(1)
  })

  it('registers a refreshed FCM token', async () => {
    renderHook(() => useFirebaseNotifications(), { wrapper })
    await waitFor(() => expect(firebase.onTokenRefresh).toHaveBeenCalledTimes(1))

    const onRefresh = firebase.onTokenRefresh.mock.calls[0][0]
    act(() => onRefresh('refreshed-token'))

    await waitFor(() => expect(registerToken).toHaveBeenCalledWith(expect.objectContaining({ token: 'refreshed-token' })))
  })

  it('does not register a token when notification permission is denied', async () => {
    firebase.getFCMToken.mockResolvedValue(null)
    const { result } = renderHook(() => useFirebaseNotifications(), { wrapper })

    await waitFor(() => expect(result.current.isInitialized).toBe(true))
    expect(registerToken).not.toHaveBeenCalled()
  })

  it('removes all FCM listeners when the authenticated navigator unmounts', async () => {
    const unsubscribeForeground = jest.fn()
    const unsubscribeOpened = jest.fn()
    const unsubscribeRefresh = jest.fn()
    firebase.onForegroundMessage.mockReturnValue(unsubscribeForeground)
    firebase.onNotificationOpenedApp.mockReturnValue(unsubscribeOpened)
    firebase.onTokenRefresh.mockReturnValue(unsubscribeRefresh)

    const { result, unmount } = renderHook(() => useFirebaseNotifications(), { wrapper })
    await waitFor(() => expect(result.current.isInitialized).toBe(true))

    unmount()
    expect(unsubscribeForeground).toHaveBeenCalledTimes(1)
    expect(unsubscribeOpened).toHaveBeenCalledTimes(1)
    expect(unsubscribeRefresh).toHaveBeenCalledTimes(1)
  })
})
