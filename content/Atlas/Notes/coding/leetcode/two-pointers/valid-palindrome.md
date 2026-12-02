---
id: valid-palindrome
title: 125. 验证回文串
tags:
  - 双指针
publish: true
slug: coding/leetcode/two-pointers/valid-palindrome
legacy_path: coding/leetcode/two-pointers/valid-palindrome
created: 2025-03-20T09:14:31+08:00
---

## 题目描述

如果在将所有大写字符转换为小写字符、并移除所有非字母数字字符之后，短语正着读和反着读都一样。则可以认为该短语是一个 回文串 。

字母和数字都属于字母数字字符。

给你一个字符串 s，如果它是 回文串 ，返回 true ；否则，返回 false 。

示例 1：

```js
输入: s = "A man, a plan, a canal: Panama"
输出：true
解释："amanaplanacanalpanama" 是回文串。
```

示例 2：

```js
输入：s = "race a car"
输出：false
解释："raceacar" 不是回文串。
```

示例 3：

```js
输入：s = " "
输出：true
解释：在移除非字母数字字符之后，s 是一个空字符串 "" 。
由于空字符串正着反着读都一样，所以是回文串。
```

提示：

- 1 `<=` s.length `<=` 2 \* 105
- s 仅由可打印的 ASCII 字符组成

## 解题方法

```js
/**
 * @param {string} s
 * @return {boolean}
 */
var isPalindrome = function (s) {
  s = s
    .replace(/[^a-zA-Z0-9]/g, "")
    .replace(/\s/g, "")
    .toLowerCase();
  let l = 0;
  let r = s.length - 1;
  while (l < r) {
    if (s[l] !== s[r]) {
      return false;
    }
    l += 1;
    r -= 1;
  }
  return true;
};
```
