import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      '.playwright-browsers/**',
      'artifacts/**',
      'tests/e2e/server.mjs',
    ],
  },
  {
    files: ['**/*.{ts,js}'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message: 'Do not use innerHTML with untrusted item text.',
        },
        {
          selector: "CallExpression[callee.name='unsafeHTML']",
          message: 'Do not inject HTML from item names.',
        },
      ],
    },
  },
);
