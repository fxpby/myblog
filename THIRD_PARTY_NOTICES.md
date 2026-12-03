# Third-party notices

## my-brain scoped reading navigation

The scoped column selection and previous/next reading sequence are adapted from
[my-brain ArticleLayout](https://github.com/hpliStartAgain/my-brain/blob/2ca3c544d5ac6b16c0d45f2e9cd6441c433b2b44/src/layouts/ArticleLayout.astro)
at commit `2ca3c544d5ac6b16c0d45f2e9cd6441c433b2b44`.

Implementation: `src/lib/reading-navigation.mjs` and `src/components/ArticlePager.astro`.
Changes: website topic boundaries, explicit note order, public-only peers, collection
and journal contexts, responsive styling and GitHub Pages base paths. The upstream
MIT notice reproduced below also applies to this adaptation.

## my-brain local relationship graph

The graph component, styling, and caption interaction are adapted from https://github.com/hpliStartAgain/my-brain at commit 2ca3c544d5ac6b16c0d45f2e9cd6441c433b2b44:

- src/components/LocalGraph.astro
- src/styles/global.css (local graph styles)
- src/layouts/BaseLayout.astro (bindLocalGraphHover)

Changes: local types/theme variables; keyboard focus feedback; accurate total/truncation count; page-local event scope.

The upstream repository supplies the following license:

```
MIT License

Copyright (c) 2021 jackyzha0

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
