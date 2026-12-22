import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export const saveAuth = async (token: string, user: any) => {
    await AsyncStorage.multiSet([
        [TOKEN_KEY, token],
        [USER_KEY, JSON.stringify(user)],
    ]);
};

export const loadAuth = async () => {
    const values = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY]);
    const token = values[0][1];
    const userRaw = values[1][1];
    const user = userRaw ? JSON.parse(userRaw) : null;

    if (user) {
        if (!user.roles && user.role) user.roles = [user.role];
        if (!user.activeRole) {
            user.activeRole = user.roles?.includes('PLAYER')
                ? 'PLAYER'
                : user.roles?.[0] ?? user.role ?? null;
        }
    }

    return { token, user };
};

export const clearAuth = async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, 'token', USER_KEY]);
};
