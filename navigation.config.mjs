import legacyFolders from "./legacy-folders.config.json" with { type: "json" };
import { kitchen } from './kitchen.config.mjs';
import { kitchenBase } from './src/lib/kitchen.mjs';
/** Website organization, independent of the Vault's physical directory tree.
 * Roots may be absent; empty topics are honest placeholders until connected.
 * Multiple roots can feed one topic without moving source files.
 */
export const knowledgeTopics = [
  {
    slug: "programming",
    title: "编程",
    description: "语言、浏览器、工程化与系统设计。",
    roots: ["Atlas/Notes/coding", "coding", "Knowledge/编程"],
    kinds: ["note"],
  },
  {
    slug: "ai",
    title: "AI",
    description: "工具实践、工作流与自己的理解。",
    roots: ["Atlas/Notes/ai", "ai", "Knowledge/AI"],
    kinds: ["note"],
  },
  {
    slug: "training",
    title: "锻炼",
    description: "训练原理、动作、计划与恢复知识。",
    roots: ["Atlas/Notes/workout", "workout", "Knowledge/锻炼"],
    kinds: ["note"],
  },
  {
    slug: "nutrition",
    title: "营养科学",
    description: "营养素、饮食结构与长期学习。",
    roots: [
      "Atlas/Notes/nutrition-science",
      "nutrition-science",
      "Atlas/Notes/functional-medicine",
      "functional-medicine",
      "Knowledge/营养科学",
    ],
    kinds: ["note"],
  },
  {
    slug: "music",
    title: "基础乐理",
    description: "音程、和弦和音乐里的小问题。",
    roots: ["Atlas/Notes/music-theory", "music-theory", "Knowledge/基础乐理"],
    kinds: ["note"],
  },
  // { slug:'photography', title:'摄影', description:'器材、构图、光线与影像表达。', roots:['Atlas/Notes/photography','photography','Knowledge/摄影'], kinds:['note'] },
  {
    slug: "tools",
    title: "工具",
    description: "Obsidian、效率工具与使用记录。",
    roots: ["Atlas/Notes/tools", "tools", "Knowledge/工具"],
    kinds: ["note"],
  },
  // { slug:'cooking', title:'烹饪知识', description:'原理和方法在这里，餐食记录可以去生活集合。', roots:['Atlas/Notes/dishes','dishes','Knowledge/烹饪'], kinds:['note'] },
  // { slug:'reading-notes', title:'阅读笔记', description:'围绕概念整理的笔记，与书目档案互相连接。', roots:['Atlas/Notes/reading','reading','Knowledge/阅读'], kinds:['note'] },
];

export const folderLabels = {
  ...Object.fromEntries(
    Object.entries(legacyFolders).flatMap(([key, value]) =>
      value.label
        ? [
            [key, value.label],
            [key.split("/").at(-1), value.label],
          ]
        : [],
    ),
  ),
  browser: "浏览器",
  javascript: "JavaScript",
  typescript: "TypeScript",
  "front-end-engineering": "前端工程化",
  "design-pattern": "设计模式",
  "data-structures": "数据结构",
  algorithm: "算法",
  network: "计算机网络",
  framework: "框架",
  "nsca-cscs": "NSCA-CSCS",
  "training-program": "训练计划",
  "physical-therapy": "运动康复",
  "functional-nutrients": "功能性营养素",
  vitamin: "维生素",
  obsidian: "Obsidian",
};

export function primaryNavigation(vault) {
  const collection = kitchenBase(vault);
  const topicLink = (slug, label) => knowledgeTopics.some(topic => topic.slug === slug)
    ? [{ label, href: `/knowledge/${slug}/` }]
    : [];
  return [
    {
      label: "知识库",
      href: "/knowledge/",
      items: knowledgeTopics.map((topic) => ({
        label: topic.title,
        href: `/knowledge/${topic.slug}/`,
      })),
    },
    {
      label: "书影音",
      href: "/library/books/",
      items: [
        { label: "书架", href: "/library/books/" },
        { label: "影视", href: "/library/movies/" },
        ...topicLink('reading-notes', '阅读笔记'),
      ],
    },
    {
      label: "生活",
      href: "/collections/",
      items: [
        ...(collection ? [{ label: kitchen.title, href: collection.href }] : []),
        { label: "全部集合", href: "/collections/" },
        ...topicLink('cooking', '烹饪知识'),
        ...topicLink('photography', '摄影知识'),
      ],
    },
    {
      label: "记录",
      href: "/journal/",
      items: [
        { label: "时间线", href: "/journal/" },
        { label: "随笔", href: "/essays/" },
        { label: "动态", href: "/status/" },
        { label: "月度回顾", href: "/journal/?kind=monthly" },
        { label: "年度回顾", href: "/journal/?kind=yearly" },
      ],
    },
  ];
}
