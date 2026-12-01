---
id: type-challenge-pick
title: 实现 pick
tags:
  - TypeScript
  - type challenge
publish: true
slug: coding/typescript/type-challenge/4-pick
legacy_path: coding/typescript/type-challenge/4-pick
---

## 题目描述

实现 TS 内置的 `Pick<T, K>`，但不可以使用它。

从类型 `T` 中选择出属性 `K`，构造成一个新的类型。

例如：

```ts
interface Todo {
  title: string;
  description: string;
  completed: boolean;
}

type TodoPreview = MyPick<Todo, 'title' | 'completed'>;

const todo: TodoPreview = {
  title: 'Clean room',
  completed: false,
};
```