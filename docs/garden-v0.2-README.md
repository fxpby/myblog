# 拾间 · Obsidian Garden v0.2

> 历史文档：保留 v0.2 原型阶段的名称和样本。当前食堂已调整为“简单食堂”，最新目录、字段和使用方法见 [食堂指南](../vault-kit/食堂指南.md)。

独立的 Astro 5 数字花园原型。采用 `my-brain` 所使用的“文件系统 Vault 索引 + 独立 Markdown 渲染管线 + 自定义 Astro 页面”组织方式，应用主体为本项目重新编写；局部图谱按需求移植自 my-brain，许可见 THIRD_PARTY_NOTICES.md；没有 Starlight、React、Notion、远程数据库或 GitHub 连接要求。

这是可运行的第二版，重点验证真实 `.base` 样本与 Markdown 共用数据，而不是宣称兼容全部 Obsidian 插件。

## 本地运行

需要 **Node.js 22.12+**，建议 Node.js 22 LTS。首次安装需联网下载 npm 依赖。

下载包已附带 `dist/`，可以先不安装依赖，直接预览已构建版本：

```bash
cd obsidian-garden
node scripts/serve-built.mjs
```

打开 `http://127.0.0.1:4321/`。这个预览不会读取后来修改的 Markdown；修改内容后请使用下面的开发命令，或重新构建。`dist/` 包含示例内容的公开输出，没有完整私密 Vault。

开发与内容修改：

```bash
cd obsidian-garden
npm install
npm run dev
```

打开终端显示的地址，通常是 `http://localhost:4321/`。默认读取项目内 `content/` 示例 Vault，第一次无需配置 `.env`。

完整生产预览：

```bash
npm run build
npm run preview
```

生产构建后启用 Pagefind 正文搜索；开发模式使用同一公开集合的标题、摘要、属性搜索。若在受限容器里遇到 `uv_interface_addresses` 错误，可将主机显式设为回环地址：

```bash
npm run dev -- --host 127.0.0.1
npm run preview -- --host 127.0.0.1
```

验证与检查：

```bash
npm test
npm run inspect
npm run build
node scripts/check-output.mjs
```

`npm run inspect` 只在本地终端列出公开文件清单与歧义诊断。示例测试固定使用 `content/`，不会扫描你的真实 Vault。

## 建议先看的页面

| 地址 | 内容 |
| --- | --- |
| `/` | 首页、最近记录、动态与在读卡片 |
| `/knowledge/` | 知识主题入口；不暴露整个 Vault 目录 |
| `/knowledge/programming/browser/` | 分层专栏目录、篇数和导览 |
| `/notes/` | 全部公开记录的内容列表 |
| `/journal/` | 公开日记／月报／年报，以及文章、片段的时间线 |
| `/collections/kitchen/` | 上传的食堂 Base，七个原始视图 |
| `/collections/reading/` | 上传的 Books in progress Base |
| `/library/books/` | 在读、已读、想读、弃读书架 |
| `/library/movies/` | 看过、在看、想看影视集合 |
| `/essays/` | 长随笔列表 |
| `/status/` | 月份时间线、独立动态链接 |
| `/collections/` | 全部集合入口 |

从知识库打开《欢迎来到数字花园》，可以查看侧栏、大纲、Shiki、Mermaid、公式、Callout、双链、反链、局部图谱和悬浮预览。点击《🍽️两人食堂》可查看嵌入式 Base。

页面名称“拾间”是工作名，在 `site.config.mjs` 修改即可。

## 新增的信息架构

顶层暂用“知识库／书影音／生活／记录”，名称仍是工作稿。`navigation.config.mjs` 配置网站主题、来源目录和公开标签，不要求改造 Obsidian 的物理结构。知识页侧栏只显示当前主题，书目／餐食／日记使用各自的栏目上下文；正文链接和预览数据不再自动携带完整 Vault 路径。

`Calendar/Daily`、`Monthly`、`Yearly` 可进入 `/journal/`，但 Calendar 默认没有整体公开；只有明确获准的文件才被收录。月报、年报保留周期，不自动变成动态。新增三篇公开演示和一篇默认私密测试日记。

完整讨论、主题映射示例和待定选择见 [信息架构-v0.2](docs/信息架构-v0.2.md)。配置主题本身不赋予发布权限，仍须先通过发布策略。

## 已提供的真实样本

两份 `.base` 和三篇餐食 Markdown 保持上传字节不变。为使样本中的 `file.inFolder()` 生效，放置在它们所引用的目录下：

- `Collections/两人食堂.base`
- `Collections/Books in progress.base`
- `Efforts/Areas/两人食堂/餐食档案/` 下的三篇原始餐食记录

原始照片未上传，所以食堂卡片和正文图片显示“原图未提供”。补齐原路径，如 `content/x/Attachments/两人食堂/2026-07-26-1125-honey.jpg`，重新启动或修改后会自动引用。占位不会伪装成真实照片。

书籍、影视、动态、随笔和知识库演示内容由本项目创建，带有演示标记或在正文说明，不代表用户的真实阅读、观影或生活记录。`Private/` 以及 `publish: false` 的两篇合成笔记用于发布隔离测试。

食堂七个视图的样本结果：

| 原始视图 | 条数 | 说明 |
| --- | ---: | --- |
| 餐食画廊 | 3 | 全部三餐 |
| 时间线 | 3 | 日期降序，再按时间降序 |
| 菜谱细分 | 3 | 表格属性列 |
| 粉面灵感 | 1 | Honey 的番茄煎蛋青菜汤面 |
| 汤锅灵感 | 0 | 样本未匹配，显示空视图 |
| 轻食灵感 | 1 | Me 的薯条鸡腿拼盘 |
| 待确认 | 3 | 日期和时间升序 |

## 连接现有 Vault

完整 Vault 保留在项目目录外，目录和文件无需为了网站移动或改写。

1. 复制 `.env.example` 为 `.env`。
2. 设置本机绝对路径，例如：

   ```dotenv
   VAULT_DIR=/Users/you/Documents/MyVault
   PUBLISH_POLICY=publish.local.json
   SITE_URL=https://your-domain.example
   ```

3. 新建 `publish.local.json`，按真实目录控制公开范围：

   ```json
   {
     "includeDirs": ["公开笔记", "Atlas/Sources/Books", "Collections"],
     "excludeDirs": ["日记", "工作", "公开笔记/草稿"],
     "assetDirs": ["x/Attachments"]
   }
   ```

4. 运行 `npm run inspect` 核对清单，再启动 `npm run dev`。修改 `.env`、发布配置或站点配置后重启开发服务器。Vault 中 `.md`、`.base`、附件的变更会触发本地刷新。

发布规则：隐藏目录、符号链接和明确排除的目录不参与；`private: true`、`draft: true`、`publish: false` 阻止公开；单篇 `publish: true` 或允许目录才会公开；其他默认私密。布尔值不能写成字符串 `"false"`。

`.base` 文件需要位于允许目录。目录规则也可以直接填写一个文件路径，以单独允许该文件。原有属性如 `kind/maker/recipe_categories` 直接保留，不要求改成网站专属格式。

书架读取 `kind: book`，影视读取 `kind: movie`；详情页同时识别 `type` 作为内容类型。若既有库使用其他字段或状态值，先调整 `src/lib/base-view.mjs` 中的内置集合，或继续使用自己的 `.base`，不必批量重写源笔记。

`site.config.mjs` 的 `collections` 为已知 Base 设置标题与公开 slug；若同名 Base 位于别处，会在无歧义时按文件名应用配置。其他 Base 自动生成独立集合页。接入不同目录后，可以修改这些映射。

## Bases 支持范围

已实现并验证：

- YAML `.base` 文件；Markdown 中 `![[集合.base]]`、`![[集合.base#视图名]]`；`base` 围栏代码块。
- 全局与视图筛选取交集，嵌套 `and/or/not`。
- `== != > < >= <= && || !`；字符串、数字、布尔、null；属性访问。
- `file.inFolder()`、`file.hasTag()`、字符串或数组 `.contains()`、`.isEmpty()`。
- 文件属性 `file.name/basename/path/folder/ext/size/tags`。
- `cards/table/list`；`properties.displayName`、`order`、多列 `sort`、`limit`。
- `image`、`imageAspectRatio`、`imageFit`、`cardSize`、`columnSize`。
- 简单属性 `groupBy`；集合内关键词／记录年份筛选；独立集合的视图和筛选状态写入 URL。

当前未实现：公式和聚合、`this`、任意插件函数、Dataview、Canvas、看板／地图、自定义第三方视图、`groupOrder`。不支持的筛选表达式显示错误视图，绝不通过 `eval` 执行或静默移除过滤条件。卡片大小会限制在 100–360px；窄屏优先保证可读性。

## Markdown 与关系支持

- 正常 Markdown、GFM 表格、Shiki 代码、Mermaid 懒加载、KaTeX 公式、Callout、`==高亮==`。
- `[[名称]]`、源路径、别名、`[[名称|显示名]]`、标题链接、普通 Markdown 相对链接。
- 正文和 frontmatter 属性中的 wikilink 进入统一关系索引；代码示例与 Obsidian 注释不计入。
- 本地图片、封面属性、图片宽度参数、PDF／音视频附件。
- 笔记整篇嵌入有循环和深度限制；标题／块局部嵌入目前降级为定位链接。重复标题共享真实 ID 映射，文本尾部 `^block-id` 可跳转。
- 按 my-brain 移植的一跳局部 SVG 图谱和完整反链列表；图中最多显示 10 个邻居，并显示实际总数。引用、被引用、双向关联分别呈现，悬停或聚焦后下方显示完整标题，点击直达。全局交互图未实现。

遇到文件名重名时，优先完整路径和同目录；仍歧义则不自动选择，诊断留在本地。没有公开的目标渲染为“未公开笔记”，不输出目标文件名、私密预览或图谱节点。

## 发布输出

所有页面、集合、搜索、RSS、预览和关系来自同一公开索引。附件只复制实际引用且位于允许资源范围的媒体文件；每次准备重建 `public/_vault/`，撤回记录不会遗留旧资源。

本项目只在本地构建，不会自动上传、部署或连接 GitHub。`SITE_URL` 目前只用于 RSS 等绝对链接，默认示例域名需要发布前更改。

原文 HTML 显示为转义文本；嵌入笔记不执行源文件中的脚本。静态导出表达的是“哪些内容公开”，不包含登录后按读者分配权限的能力。已经主动写在公开正文中的自然语言不会被自动脱敏。

## 文件结构

| 文件／目录 | 职责 |
| --- | --- |
| `content/` | 可替换的示例 Vault |
| `navigation.config.mjs` | 网站主题、来源目录、层级别名与顶层入口 |
| `site.config.mjs` | 站点名称、Vault 位置、集合 slug |
| `publish.config.json` | 示例发布选择策略 |
| `src/lib/vault.mjs` | 扫描、属性、路径、链接、关系和附件索引 |
| `src/lib/expressions.mjs` | 受限 Bases 表达式解释器与查询 |
| `src/lib/base-view.mjs` | 集合卡片、表格、列表渲染 |
| `src/lib/markdown.mjs` | Markdown 渲染与 Obsidian 语法 |
| `src/pages/` | 自定义 Astro 路由 |
| `src/styles/global.css` | 响应式明暗主题 |
| `src/scripts/app.ts` | 搜索、视图切换、筛选、预览与 Mermaid |
| `scripts/prepare.mjs` | 公开附件准备与清单检查 |
| `tests/` | 真实样本查询与发布隔离测试 |

## 当前验证

已通过原始样本查询、排序、属性链接反链、嵌入、默认私密、排除优先、符号链接、附件引用、重名处理、HTML 转义等 24 项测试。静态构建生成 23 篇公开笔记、两个原始集合、知识主题与目录落地页；Pagefind 索引 23 个正文页面。另有 46 个生成 HTML 页面的内部链接、预览 ID、图谱三种关系和私密哨兵检查。

浏览器无法连接此执行环境的本地端口，因此未完成真实浏览器的视觉、移动端和键盘交互检查。可运行上述命令在本机验看；结构与样式已经提供响应式分支，视觉仍需你的本机反馈。

下一步建议围绕实际预览调整信息架构和样式，再接入更大的 Vault 样本，补充公式、复杂嵌入与全局图谱。
