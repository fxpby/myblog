---
id: ts-cross-types
title: 交叉类型
tags:
  - TypeScript
publish: true
slug: coding/typescript/basic/ts-cross-types
legacy_path: coding/typescript/basic/ts-cross-types
created: 2025-03-19T16:24:09+08:00
---

类似 extend

```ts
interface Turtle {
  age: number
}

interface Olumel {
  name: string
}

const sayHello: (olu: Turtle & Olumel) => (Turtle & Olumel) = (olu: Turtle & Olumel): (Turtle & Olumel) => {
  return olu
}

sayHello({
  name: 'olu',
  age: 18
})
```
