import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'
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
const wrapper = (children: React.ReactNode) => (
  <AuthContext.Provider value={{ user: { id: 'player-1' } } as any}>
    {children}
  </AuthContext.Provider>
)
const flushAsync = () => new Promise<void>(resolve => setTimeout(resolve, 0))
let mountedRenderer: TestRenderer.ReactTestRenderer | undefined
const unmount = async (renderer: TestRenderer.ReactTestRenderer) => {
  await act(async () => renderer.unmount())
  if (mountedRenderer === renderer) mountedRenderer = undefined
}
const mount = async () => {
  let renderer!: TestRenderer.ReactTestRenderer
  await act(async () => {
    renderer = TestRenderer.create(wrapper(<NotificationHookHarness />))
    await flushAsync()
  })
  mountedRenderer = renderer
  return renderer
}
const NotificationHookHarness = () => {
  useFirebaseNotifications()
  return null
}

describe('useFirebaseNotifications', () => {
  afterEach(async () => {
    if (mountedRenderer) await unmount(mountedRenderer)
  })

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

    await mount()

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
    await mount()
    const onRefresh = firebase.onTokenRefresh.mock.calls[0][0]

    await act(async () => {
      onRefresh('refreshed-token')
      await flushAsync()
    })

    expect(registerToken).toHaveBeenCalledWith(expect.objectContaining({ token: 'refreshed-token' }))
  })

  it('does not register a token when notification permission is denied', async () => {
    firebase.getFCMToken.mockResolvedValue(null)
    await mount()
    expect(registerToken).not.toHaveBeenCalled()
  })

  it('removes all FCM listeners when the authenticated navigator unmounts', async () => {
    const unsubscribeForeground = jest.fn()
    const unsubscribeOpened = jest.fn()
    const unsubscribeRefresh = jest.fn()
    firebase.onForegroundMessage.mockReturnValue(unsubscribeForeground)
    firebase.onNotificationOpenedApp.mockReturnValue(unsubscribeOpened)
    firebase.onTokenRefresh.mockReturnValue(unsubscribeRefresh)

    const renderer = await mount()
    await unmount(renderer)

    expect(unsubscribeForeground).toHaveBeenCalledTimes(1)
    expect(unsubscribeOpened).toHaveBeenCalledTimes(1)
    expect(unsubscribeRefresh).toHaveBeenCalledTimes(1)
  })
})
