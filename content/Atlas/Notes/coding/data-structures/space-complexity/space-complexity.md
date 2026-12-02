---
title: 空间复杂度
sidebar_position: 2
publish: true
slug: coding/data-structures/space-complexity/space-complexity
legacy_path: coding/data-structures/space-complexity/space-complexity
order: 2
created: 2021-12-17T01:22:30+08:00
---
- 一个函数，用大 O 表示
- 算法在运行过程中临时占用存储空间大小的量度

## O(1)

只声明里单个变量，单个变量所占用的内存为 1

```js
let i = 0;
i += 1;
```

## O(n)

🌰 中给数组添加了 n 个值，占用了 n 个内存单元

```js
const list = [];
for (let i = 0; i < n; i += 1) {
  list.push(i);
}
```

## O(n^2)

🌰 是个矩阵(二维数组)

```js
const matrix = [];
for (let i = 0; i < n; i += 1) {
  matrix.push([]);
  for (let j = 0; j < n; j += 1) {
    matrix[i].push(j);
  }
}
```
