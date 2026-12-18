# 年末特别灵修篇

12 月 30 日《数算恩典，回顾这一年 · Count His Blessings》是圣诞灵修计划的非官方补充篇目。在 Notion Database Card 正文中输入 `/embed`，粘贴 <https://www.ducenhan.com/widgets/devotional/year-end/>。页面为暖色浅色单栏，读者可在嵌入框内向下滚动，在 Notion 中自行记录反思。

## 阅读与分享

灵修默想中的引文来自原文，在原来的位置突出显示。个人反思后，两人可以选读「一起数算恩典」，轮流分享三个问题，再为彼此祷告。独自阅读时可直接进入「顺服的行动」，写下 3 件感恩的事、2 件需要交托的事和 1 件愿意学习或改变的事。页面不收集或保存回答。

## 预览与发布

在仓库根目录运行 `python -m http.server 4185`，打开 <http://localhost:4185/devotional/year-end/>。请保留整个 `devotional/` 目录，篇目从上一级读取样式、装饰和字体。页面正文无需 JavaScript、登录、Cookie 或后端。

发布沿用[独立 Worker 流程](../docs/independent-deployment.md)。构建只复制 Git 已跟踪的文件。推送到 main 后，检查线上 `X-Widgets-Commit` 与提交一致，并确认没有限制 Notion 嵌入的 `X-Frame-Options` 或 CSP `frame-ancestors`。

## 诗歌

编辑 [year-end/hymn.js](./year-end/hymn.js) 开头的两个常量，保存后重新发布。

```js
const hymnVideoUrl = "";
const hymnAudioUrl = "";
```

在引号内填写允许公开播放的 HTTPS 媒体文件直链，例如 MP4 视频或 MP3 音频。普通视频分享页链接无法直接用于原生播放器。优先尝试视频，视频为空或加载失败时尝试音频。读取到媒体元数据后才显示控件，由读者手动播放。两项留空时不请求媒体。外部媒体服务会在加载时接收浏览器请求。

## 维护

- [year-end/index.html](./year-end/index.html) 保存九部分正文，其中双人分享位于反思问题与顺服行动之间。[devotional.css](./devotional.css) 控制排版，[bough.svg](./bough.svg) 和 [sprig.svg](./sprig.svg) 分别装饰封面和分享标题。
- 本地字体为 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) Medium 的篇目字形子集和 [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) Medium Italic。对应的 [中文字体许可](./fonts/OFL-noto.txt) 和 [英文字体许可](./fonts/OFL-cormorant.txt) 随字体发布。新增文字缺少字形时使用系统字体。如需保持一致，请更新中文子集。
