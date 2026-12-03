# 邂逅大大小小陆

> 写下所知，也留下生活。

我的个人博客与数字花园。整理编程、AI、训练和营养知识，也记录阅读、随笔，以及一个人认真吃饭的日常。

在 Obsidian 中写作，用 Markdown 保存内容，再通过 Astro 生成网站。让笔记之间的联系、长期积累的知识和生活里的小事，都有可以回看的位置。

[博客地址](https://serendipityhaven.com) · [快速开始](#快速开始) · [写作与提交](#写作与提交) · [项目文档](#项目文档)

## 内容与栏目

| 栏目     | 收集的内容                                                     |
| -------- | -------------------------------------------------------------- |
| 知识库   | 编程、AI、锻炼、营养科学、基础乐理与工具笔记，按主题和专栏组织 |
| 书影音   | 书籍与影视档案，记录阅读、观看状态及相关笔记                   |
| 简单食堂 | 自己做过、吃过的餐食，也记录喜欢的饮品，用照片和时间线串起日常 |
| 记录     | 随笔、动态、公开日记，以及月度和年度回顾                       |
| 小工具   | 食材营养计算器、训练周期动作计算器                             |

## 项目特色

- **笔记彼此连接**：支持 Obsidian 双链、反向链接、悬浮预览和一跳局部关系图，也可通过上一篇、下一篇按专栏连续阅读。
- **集合由内容驱动**：读取 Obsidian Bases 定义，以表格、照片卡片、筛选和排序呈现食堂、书目等内容。
- **为阅读保留空间**：文章目录、代码高亮、数学公式、Mermaid 图表，以及 Pagefind 全文搜索。
- **多种阅读外观**：提供多套配色，支持浅色、深色和跟随系统模式。
- **原图留在笔记库**：网站自动生成多尺寸 WebP，按场景加载；可接入阿里云 OSS，复用已上传图片的地址。
- **写作与网站分开管理**：独立 Vault 是写作源，仓库保存筛选后的公开快照，远程构建无需访问完整笔记库。

## 从笔记到网站

```text
Obsidian Vault         content/                 Astro 网站
Markdown · Bases   →   公开笔记与图片映射    →   静态页面 · 搜索 · 集合
     写作源                提交到 Git                构建与部署
```

本地开发直接读取 Vault，并监听内容变化。提交前，将获准公开的笔记、集合定义和引用附件同步到 `content/`，再以这份快照验证构建。

笔记通过属性决定是否公开；`private: true`、`draft: true`、`publish: false` 及目录排除规则都会阻止发布。完整 Vault 中的私人内容、模板和迁移备份保留在本地。具体规则见 [写作指南](vault-kit/写作指南.md) 与 [提交前检查](docs/提交前检查.md)。

## 快速开始

需要 **Node.js 22.19+** 和 npm。

### 预览仓库中的公开内容

```bash
git clone https://github.com/fxpby/myblog.git
cd myblog
npm ci
npm run dev
```

未配置 `.env` 时，默认读取仓库内的 `content/`。浏览器打开终端提示的本地地址即可。

### 连接自己的 Obsidian Vault

复制配置示例：

```bash
cp .env.example .env
```

在 `.env` 中设置独立 Vault 的绝对路径，并按需修改站点地址：

```dotenv
VAULT_DIR=/absolute/path/to/your-vault
PUBLISH_POLICY=publish.config.json
SITE_URL=https://your-domain.example
```

在 Obsidian 中打开该目录，添加一篇笔记：

```markdown
---
title: 第一篇公开笔记
publish: true
slug: my-first-note
---

从一个值得记下的问题开始。
```

重新运行 `npm run dev`，即可在网站中查看。`slug` 用于固定文章网址；笔记改名后保留它，链接就能继续使用。栏目与源目录的对应关系在 `navigation.config.mjs` 中配置。

## 写作与提交

日常编辑发生在 Obsidian Vault 中，`content/` 由同步流程生成。提交 GitHub 前，在项目根目录运行：

```bash
npm run precommit
```

这一条命令会同步公开内容、核对属性和正文、运行测试，再仅使用 `content/` 构建并检查网站。完成后检查 Git 差异，自行暂存、提交和推送。

不上传新图片时，可使用：

```bash
npm run precommit -- --no-upload
```

图片处理、提交范围和失败处理方式见 [提交前检查](docs/提交前检查.md)。脚本也可直接执行：`./scripts/precommit.mjs`。

### 常用命令

| 命令                     | 用途                                     |
| ------------------------ | ---------------------------------------- |
| `npm run dev`            | 本地开发，读取当前配置的内容源           |
| `npm run precommit`      | 提交前同步与完整检查，需要连接独立 Vault |
| `npm run export:content` | 从 Vault 更新公开快照                    |
| `npm run check:content`  | 检查公开快照是否与 Vault 一致            |
| `npm run images:sync`    | 优化图片并同步缺少的 OSS 对象            |
| `npm test`               | 运行自动化测试                           |
| `npm run build`          | 构建静态网站和全文搜索索引               |
| `npm run check:output`   | 检查构建后的页面、搜索数据和内部链接     |
| `npm run check:deployment` | 在线检查已部署的首页和笔记路由         |
| `npm run preview`        | 本地预览构建结果                         |

构建结果位于 `dist/`。合并到 `master` 后，GitHub Actions 分别更新 GitHub Pages（`/myblog/`）与个人服务器（域名根目录）；Pages 沿用 `gh-pages` 分支发布，PR 只验证、不部署。配置见 [部署说明](docs/部署说明.md)。

## 技术栈

| 部分       | 使用的技术                                            |
| ---------- | ----------------------------------------------------- |
| 页面与交互 | Astro 5、React 19、TypeScript                         |
| 样式与组件 | Tailwind CSS 4、shadcn/ui、Radix UI                   |
| 内容       | Markdown、YAML Frontmatter、Obsidian Bases            |
| 排版与搜索 | Shiki、KaTeX、Mermaid、Pagefind                       |
| 图片       | Sharp、响应式 WebP、阿里云 OSS（可选）                |
| 验证       | Node.js Test Runner、公开快照一致性检查、静态输出检查 |

## 项目结构

```text
myblog/
├── src/                    # 页面、组件、样式与内容解析
├── content/                # 提交到仓库的公开内容快照
├── public/                 # 站点静态资源
├── vault-kit/              # Obsidian 模板、Bases 与写作指南
├── scripts/                # 同步、图片处理、构建检查与迁移工具
├── tests/                  # 自动化测试与独立样本
├── docs/                   # 使用说明与迁移记录
├── site.config.mjs         # 站点信息与内容源
├── navigation.config.mjs   # 栏目与 Vault 目录映射
├── publish.config.json     # 发布规则
├── kitchen.config.mjs      # 简单食堂配置
└── image.config.mjs        # 图片质量与尺寸
```

## 项目文档

- [写作指南](vault-kit/写作指南.md)：目录、笔记类型与模板使用。
- [简单食堂](vault-kit/食堂指南.md)：餐食和饮品的属性、照片与集合视图。
- [提交前检查](docs/提交前检查.md)：同步脚本、构建验证和 Git 提交范围。
- [部署说明](docs/部署说明.md)：GitHub Pages、个人服务器、域名与路径配置。
- [图片优化与 OSS](docs/图片优化与OSS.md)：压缩参数、对象映射与图片撤回。
- [创建日期回填](docs/创建日期回填说明.md)：从旧博客 Git 历史恢复笔记时间的规则与记录。
- [连续阅读](docs/连续阅读.md)：文章底部导航的专栏范围、排序和首尾行为。
- [旧博客迁移](docs/迁移说明.md)：历史内容、旧网址与兼容处理。

当前支持常用的 Markdown、双链和 Bases 视图；复杂 Bases 公式、插件专属视图、Canvas 与全局图谱尚未实现。原始 HTML 按文本转义，交互组件由网站独立承载。
