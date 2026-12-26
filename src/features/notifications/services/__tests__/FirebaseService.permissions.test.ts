import { PermissionsAndroid, Platform } from 'react-native'
import messaging from '@react-native-firebase/messaging'
import FirebaseService from '../FirebaseService'

jest.mock('@react-native-firebase/messaging', () => {
  const factory: any = jest.fn()
  factory.AuthorizationStatus = { AUTHORIZED: 1, PROVISIONAL: 2, DENIED: 0 }
  factory.mockReturnValue({ requestPermission: jest.fn(), getToken: jest.fn() })
  return { __esModule: true, default: factory }
})

const messagingFactory = messaging as unknown as jest.Mock
const messagingInstance = messagingFactory() as {
  requestPermission: jest.Mock
  getToken: jest.Mock
}
const originalOS = Platform.OS
const originalVersion = Platform.Version
const setPlatform = (os: string, version: number) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os })
  Object.defineProperty(Platform, 'Version', { configurable: true, value: version })
}

describe('FirebaseService notification permissions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    setPlatform('android', 36)
  })

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS })
    Object.defineProperty(Platform, 'Version', { configurable: true, value: originalVersion })
    jest.restoreAllMocks()
  })

  it('requests POST_NOTIFICATIONS on Android 13+ when not already granted', async () => {
    const check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false)
    const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED)

    await expect(FirebaseService.requestPermissions()).resolves.toBe(true)

    expect(check).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
    expect(request).toHaveBeenCalledWith(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
    expect(messagingInstance.requestPermission).not.toHaveBeenCalled()
  })

  it('does not request Android permission again when already granted', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true)
    const request = jest.spyOn(PermissionsAndroid, 'request')

    await expect(FirebaseService.requestPermissions()).resolves.toBe(true)
    expect(request).not.toHaveBeenCalled()
  })

  it('does not register push when Android 13+ permission is denied', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false)
    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(PermissionsAndroid.RESULTS.DENIED)

    await expect(FirebaseService.requestPermissions()).resolves.toBe(false)
  })

  it('allows Android 12 and earlier without a runtime notification prompt', async () => {
    setPlatform('android', 32)
    const request = jest.spyOn(PermissionsAndroid, 'request')

    await expect(FirebaseService.requestPermissions()).resolves.toBe(true)
    expect(request).not.toHaveBeenCalled()
  })

  it('uses Firebase authorization status on iOS', async () => {
    setPlatform('ios', 18)
    messagingInstance.requestPermission.mockResolvedValue(1)

    await expect(FirebaseService.requestPermissions()).resolves.toBe(true)
    expect(messagingInstance.requestPermission).toHaveBeenCalledTimes(1)
  })
})
