/** Two projects: fast Node tests for domain logic and data, and jest-expo for React Native components. */
const moduleNameMapper = { '^@/(.*)$': '<rootDir>/src/$1' };

module.exports = {
  projects: [
    {
      displayName: 'unit',
      preset: 'jest-expo/node',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
      moduleNameMapper,
    },
    {
      displayName: 'components',
      preset: 'jest-expo/ios',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.tsx'],
      setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
      // Loads the web builds of Reanimated and Worklets, which run without native modules.
      resolver: 'react-native-reanimated/jest/resolver',
      moduleNameMapper,
    },
  ],
};
