/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': '<rootDir>/tests/esbuild-jest-transformer.cjs',
  },
  testMatch: ['**/tests/**/*.test.ts'],
  testTimeout: 30_000,
  clearMocks: true,
  verbose: true,
};

export default config;
