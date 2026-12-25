module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js', '@testing-library/jest-native/extend-expect'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
  ],
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)', '!**/useTrackingEngine.test.ts', '!**/useWorkoutSessions.test.tsx'],
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{js,jsx,ts,tsx}',
    '!src/**/__tests__/**',
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testEnvironment: 'node',
  moduleNameMapper: {
    '^expo-modules-core '<rootDir>/__mocks__/expo-async-require-mock.js',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
}
: '<rootDir>/node_modules/expo/node_modules/expo-modules-core',
    '^expo-modules-core/(.*) '<rootDir>/__mocks__/expo-async-require-mock.js',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
}
: '<rootDir>/node_modules/expo/node_modules/expo-modules-core/$1',
    'expo/src/async-require/messageSocket': '<rootDir>/__mocks__/expo-async-require-mock.js',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
}
