# 邂逅大大小小陆 · 数字花园

Astro 5 自定义页面、Obsidian Markdown / Bases、Pagefind、Shiki、Mermaid 和 KaTeX。以 obsidian-garden v0.2 为基础迁移，已移除 Starlight。React 仅用于保留的两个计算器。

## 本地启动

需要 Node.js 22.19+（建议 Node.js 24 LTS）。

```bash
npm install
cp .env.example .env
# 编辑 .env 中的 VAULT_DIR，指向独立 Vault 的绝对路径。
npm run dev
```

当前机器的 `.env` 已配置 `/Users/fxpby/obsidian/blog-vault`。用 Obsidian 打开这个目录，在那里编辑所有笔记；网站代码仍在 myblog。项目内的 content/ 是生成的公开快照，不是第二个写作源。

- `/knowledge/`：知识主题和专栏目录
- `/library/books/`、`/library/movies/`：书影音集合
- `/collections/kitchen/`：两人食堂
- `/journal/`：公开时间记录
- `/tools/workout-cycle/`、`/tools/food-calories/`：旧站计算器

没有迁入旧 Vault 的私人笔记，也没有把演示书目和餐食当作真实数据。集合暂为空时，可在新 Vault 中自行添加记录。

## 写作和发布

1. 在独立 Vault 中创建或编辑 Markdown。
2. 新笔记默认私密；确认发布时设置 `publish: true`。
3. 通过 `npm run inspect` 检查公开清单。
4. 开发服务器监听外部 Vault 文件变动并刷新页面。

`private: true`、`draft: true`、`publish: false` 都会阻止发布；excludeDirs 优先级最高。隐藏目录、符号链接以及 `_Migration/`、模板、绘图目录不进入站点。不要把布尔值写成字符串。

旧博客的 288 篇笔记保留公开状态，沿用旧相对路径作为稳定 slug；旧网址生成静态跳转页。移植详情与尚未覆盖的兼容项见 [迁移说明](docs/迁移说明.md)。

## 公开内容快照

```bash
npm run export:content
npm test
npm run build
npm run check:output
```

`export:content` 从本机 Vault 导出获准的 Markdown、Bases 和实际使用的附件，完整替换 content/，撤回的文件会从快照移除。未公开链接的目标和显示文字会被替换。公开正文中自行写入的自然语言、代码及原始 HTML 不会自动脱敏，导出后仍应查看 Git diff。

之后提交网站代码与 content/，远程构建无需访问完整 Vault。`.env`、`publish.local.json` 和生成的 public/_vault/ 已忽略；完整 Vault 不属于 myblog 仓库。

没有 `.env` 的机器直接读取 content/。可在本机验证这种构建：

```bash
env VAULT_DIR=content npm run build
```

现有 GitHub 自动部署流程已移除，保留手动验证工作流。本次不上传、不提交、不部署；之后再配置目标服务器。

## 目录与配置

| 位置 | 用途 |
| --- | --- |
| 独立 blog-vault | 唯一写作源，包含知识、随笔、Calendar、集合和附件 |
| content/ | 生成的公开快照，供远程构建使用 |
| navigation.config.mjs | 网站栏目和 Vault 来源目录映射 |
| legacy-folders.config.json | 旧分类名称与排序信息 |
| publish.config.json | 发布规则，初始仅放行两个指定 Base；笔记按 publish 属性控制 |
| site.config.mjs | 站点名称、域名与集合地址 |
| tests/fixtures/ | 原型样本，仅供自动测试 |
| docs/迁移清单.json | 288 篇笔记的来源、目标及原文件哈希 |

新 Vault 的结构沿用 Atlas / Calendar / Efforts / x，新增 Writing/Essays 和 Writing/Status。新笔记模板默认 `publish: false`。

动态、随笔、日记、月报和年报的模板已整理为 Obsidian 核心 Templates / Daily Notes 格式。Vault 首页提供写作入口，详细操作见 [写作指南](vault-kit/写作指南.md)。模板源版本位于 vault-kit/templates，实际使用的版本位于独立 Vault 的 x/Templates。

动态使用 date（日期）和 time（文本时间）两个属性；网站按上海时区组合排序与展示，原有 date 完整时间格式仍然兼容。书目、餐食等其他旧模板仍保留原有约定，若含 Templater 表达式需另行启用对应插件。

## 兼容范围

支持双链、属性链接、反链、一跳局部图谱、目录、大纲、悬浮预览，以及常用 Bases 表格、卡片、筛选与排序。复杂公式、this、第三方插件视图、Canvas 和全局图谱尚未实现。

原始 HTML 按文本转义；不要在 Vault 中导入 JSX。两个原有计算器由网站组件独立承载，笔记保留入口。

原型的详细说明归档于 [garden-v0.2](docs/garden-v0.2-README.md)。图谱代码许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
