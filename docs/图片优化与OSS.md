# 图片优化与阿里云 OSS

## 平时怎样放图

原图继续保存在独立 Vault 的 x/Attachments 中，Markdown 和封面继续使用原来的 Obsidian 链接，不必手工改成 OSS 地址。

网站只处理获准发布的笔记实际引用的附件：先生成优化版本，再查找 image-map.json 中的映射，缺少时上传 OSS，并验证链接能否匿名访问。已有映射会复用，不会每次构建重新上传。

## 优化参数

image.config.mjs 控制输出：WebP 质量 80，最长边 480 / 960 / 1280 / 1920 四档。小图不放大，照片按 EXIF 方向旋转后移除元数据。卡片使用小尺寸，正文使用更大的尺寸；浏览器通过 srcset / sizes 选择合适版本。

SVG、PDF、音视频和 GIF 保持原格式；多帧 WebP 也保留动画。既有外部图片 URL 直接沿用，不自动下载或重新上传。

优化缓存位于 .cache/vault-images，已被 Git 忽略。内容、尺寸、质量或压缩库版本变化会产生新的内容哈希，生成新对象；文件改名不会改变图片内容哈希。

## 凭据与映射

- oss.json：本机凭据，已忽略，不提交、不复制到网站。
- oss.example.json：不含真实凭据的字段示例。
- image-map.json：可提交的公开对象映射，只保存哈希文件名、尺寸、体积、对象路径和 HTTPS 地址。

兼容当前 aliyun 配置：accessKeyId、accessKeySecret、bucket、area 和 path。area 使用 oss-cn-beijing 等地域标识；customUrl 可留空，默认使用 Bucket 的 HTTPS 访问地址；options 当前保留为空，压缩参数统一在 image.config.mjs 中配置。

对象写入配置前缀下的 web-images/ 子目录。文件名由内容与优化参数生成，上传使用禁止覆盖标记，只对这些公开图片对象设置 public-read，不修改 Bucket 的全局权限。

同名对象已存在时先核对体积并复用；新对象上传后会进行不带凭据的 HEAD 检查，携带本站 Referer，以确认图片可用于网页访问。每完成一个对象就保存映射，中断后可以重试。

## 常用命令

```bash
# 只压缩和准备现有映射，不上传
npm run images:sync -- --dry-run

# 压缩、补齐 OSS 对象和映射、准备网站图片
npm run images:sync

# 常规开发 / 构建也会在本机有 oss.json 时补齐映射
npm run dev
npm run build

# 只读现有映射，禁止构建过程上传
OSS_UPLOAD=0 npm run build

# 保存不包含原图的公开内容快照
npm run export:content
```

没有 oss.json 的环境不会尝试上传。提交 image-map.json 与公开 content/ 后，远程构建只读已有 HTTPS 映射，无需取得 AccessKey。

## 公开快照

公开 Markdown 保留原来的图片链接。content/.vault-media.json 将旧图片路径映射到优化尺寸：已有 OSS URL 时仅保存地址和尺寸，不再复制图片二进制；未接入 OSS 的图片则将优化副本保存在 content/.vault-media 中。

构建器会恢复这些逻辑图片路径，沿用原来的封面、嵌入和按文件名查找能力。重新构建快照直接复用已有优化版本，不进行第二次有损压缩。

public/_vault 每次准备都会整体替换，撤回后的附件不会残留在下一次网站输出中。原图不会被写回、改名或替换。

## 撤回与远端清理

将笔记改回不公开后，重新导出和构建会移除网站对其独有附件的引用。OSS 中已经上传的对象不会自动删除，以免误删其他笔记、旧页面或外部引用仍在使用的图片。需要撤回已经公开的图片时，应另行核对并删除对应 OSS 对象。

## 参考

- [Sharp 图片输出与元数据](https://sharp.pixelplumbing.com/api-output/)
- [Sharp 缩放](https://sharp.pixelplumbing.com/api-resize/)
- [阿里云 Node SDK 初始化](https://www.alibabacloud.com/help/en/oss/initialization-10)
