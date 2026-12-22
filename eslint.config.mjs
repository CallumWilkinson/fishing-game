import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import ts from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import playwright from 'eslint-plugin-playwright';
import behaviour from './scripts/behaviour.mjs';

export default defineConfig(
  { linterOptions: { noInlineConfig: true } },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts', 'e2e/**/*.ts', '*.config.ts'],
    extends: [js.configs.recommended, ts.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
      '@typescript-eslint/no-misused-promises': 'error',
    },
  },
  {
    files: ['src/sim/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'Date', 'performance', 'globalThis', 'window', 'document'],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'Identifier[name="Math"]:not(MemberExpression[computed=false] > Identifier.object)',
          message: 'Use Math methods directly so simulation randomness stays reproducible.',
        },
      ],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
    },
  },
  {
    files: ['tests/**/*.ts', 'e2e/**/*.ts'],
    plugins: { project: { rules: { behaviour } } },
    rules: { 'project/behaviour': 'error' },
  },
  { files: ['tests/**/*.ts'], extends: [vitest.configs.recommended] },
  { files: ['e2e/**/*.ts'], extends: [playwright.configs['flat/recommended']] },
);
