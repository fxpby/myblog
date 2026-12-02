---
id: jsdoc
title: jsdoc
tags:
  - 工程化
publish: true
slug: coding/front-end-engineering/jsdoc
legacy_path: coding/front-end-engineering/jsdoc
created: 2025-03-19T19:26:33+08:00
---

## 

插件 eslint-plugin-jsdoc

.eslintrc.js

```js
overrides: [
    {
      files: ['src/services/**/*.js', 'src/pages/**/store.js'],
      plugins: ['jsdoc'],
      extends: ['plugin:jsdoc/recommended', 'plugin:jsdoc/recommended-error'],
      rules: {
        'jsdoc/require-jsdoc': [
          'error',
          {
            require: {
              FunctionDeclaration: true,
              FunctionExpression: true,
              MethodDefinition: true,
            },
          },
        ],
      },
    },
  ],
```