# Notion Widgets

一组可以部署到静态托管服务、再通过 `/embed` 嵌入 Notion 的轻量网页组件。每个组件都放在独立目录中，可单独预览和部署。

## 组件

| 目录 | 说明 | 数据来源 / 依赖 | 详细文档 |
| --- | --- | --- | --- |
| [`gallery/`](./gallery/) | 支持多种布局、自动播放和在线配置的图片画廊 | Supabase、Supabase JS CDN | [Gallery Widget](./gallery/README.md) |
| [`weather/`](./weather/) | 深圳与宁波的实时天气及当天最高、最低气温，显示天气不可用时每 5 秒自动重试 | 彩云天气（配置后优先），Open-Meteo 备用 | [Weather Widget](./weather/README.md) |
| [`questions/`](./questions/) | 小巧的单入口抽牌与多张历史卡组、自动保存管理页、跨设备同步 | Supabase、Supabase JS CDN；可选本地存储模式 | [对话卡组](./questions/README.md) |
| [`devotional/year-end/`](./devotional/year-end/) | 12 月 30 日《数算恩典，回顾这一年》，含个人反思、可选双人分享和 3–2–1 恩典清单 | 静态正文、本地字体、YouTube 内嵌诗歌《数不尽》 | [灵修组件](./devotional/README.md) |

## 本地预览

预览年末灵修时，请在仓库根目录运行 `python -m http.server 4185`，打开 <http://localhost:4185/devotional/year-end/>。页面从上级目录加载共享样式、松枝装饰和字体。「今日诗歌」内嵌赞美之泉《数不尽》现场敬拜 MV，点击播放，需能访问 YouTube。可在 [hymn.js](./devotional/year-end/hymn.js) 更换或清空链接。

项目不需要构建。进入任一组件目录并启动静态文件服务器：

```powershell
cd weather
python -m http.server 4173
```

然后访问 `http://localhost:4173`。预览图库时可改为：

```powershell
cd gallery
python -m http.server 4174
```

图库还需要先配置 Supabase，并在 URL 中提供 `gallery_id`；完整步骤见 [`gallery/README.md`](./gallery/README.md)。

在仓库根目录运行 python -m http.server 4185 后打开 http://localhost:4185/questions/ 预览问题卡组。「抽一张」和「抽多张」都在首次抽题时翻开卡片，之后点题目或「下一题」会直接翻到下一题。选中文字时点题面不会换题，「上一题」可撤回最近一次换题。抽多张的本轮历史默认折叠。宽屏独立页会放大卡片和题目文字，并在右侧显示主题栏。Notion 嵌入与管理页预览使用紧凑版式，长题在卡内滚动。抽牌方式、当前卡片和历史跨设备共享。管理页支持便签新增和在问题墙逐题查看或修改。「管理问题」弹窗沿用问题墙当前的主题筛选，可用左上角的「全部题目」下拉菜单切换。切换时会保留尚未保存的增删和编辑。点「添加问题」跳到末尾空白行，可输入、按 Enter 续行或粘贴多行，新题默认沿用当前主题。点「更新题库」统一保存，点遮罩可关闭，重新打开会恢复未保存的编辑。详见[卡组文档](./questions/README.md)。

组件已发布到独立 Cloudflare Worker `notion-widgets`，接管 www.ducenhan.com 与 ducenhan.com 的 `/widgets/*` 路径；个人网站首页仍由 `ducenhan-website` 提供。原 Notion 链接、题库 ID、Supabase 配置不变。Cloudflare Git 已连接本仓库 main，push 后构建并独立部署；也可用 `npm run build` 与 `npm run deploy` 手动发布组件。构建日志中的 Release commit 与线上 X-Widgets-Commit 响应头用于核对实际发布版本；Git 授权断开时需在 Cloudflare Builds 的 Manage 中恢复仓库访问。步骤见 [独立部署说明](./docs/independent-deployment.md)。

个人网站仓库已清理组件旧副本及同步脚本；组件代码、构建和部署由本仓库独立维护。回退时优先恢复独立 Worker 的历史版本，不能直接移除组件路由指望个人网站继续提供旧副本。

每题可设一个主题。添加便签的下拉菜单可选已有主题，点「新建主题」可为待添加的问题选中新主题。问题墙可逐题换主题或新建主题。题库支持超过 6 个自定义主题，主页卡组在宽屏独立页右侧显示主题和题数，紧凑版式把「已抽问题」放在卡片下方，先显示常用和当前主题，其余通过「更多主题」展开。「⚡ 快问快答」默认排在首位。管理页预览在卡片右侧显示可独立滚动的主题栏。拖动六点手柄可调整真实主题的顺序，松手后自动保存。

管理页的「⚡ 快问快答」会打开独立的小便签网格。点便签内容修改，或在底部空白便签追加。悬停或用键盘聚焦时，or 下方会显示小号 ×，点它可移除题目，并可在 7 秒内撤销。触屏上会直接显示 ×。

「⚡ 快问快答」主题支持二选一卡片。按「选项一 or 选项二」输入，卡片会并排突出两个选项，并缩小中间的 or。

问题云端升级执行 questions/supabase-tabletop.sql，再执行 questions/supabase-topics.sql。已启用主题功能的安装重新运行最新版 questions/supabase-topics.sql 以启用连续抽题。云端主题排序需更新 questions/supabase-presentation.sql 中的 update_question_settings 函数。已安装旧版主题功能的题库可执行 questions/supabase-topic-limit.sql 移除 6 个主题的上限，保留原题目、id 和添加时间。新安装先执行 supabase-setup.sql 再执行卡桌升级脚本。

图库配置页支持鼠标和触摸拖拽排序：卡片浮起跟随移动，相邻卡片实时平滑让位，松手后自动保存。长列表支持边缘自动滚动，按 Esc 可取消拖拽，也可聚焦卡片后用 Alt + ↑ / ↓ 调整顺序。

图库上传会按浏览器实际输出保存为 WebP 或 PNG；不支持 WebP 编码的浏览器会使用 PNG。HEIC 照片依赖浏览器原生解码，无法读取时会提示先导出为 JPEG 或 PNG。已有 Supabase 项目需先运行[图片格式升级 SQL](./gallery/supabase-image-formats-migration.sql)，再部署新版页面；详见[图库文档](./gallery/README.md)。

## 部署与嵌入

年末灵修的 Notion `/embed` 地址为 <https://www.ducenhan.com/widgets/devotional/year-end/>。仓库现有的 Cloudflare 构建会添加 `/widgets/` 前缀。如果自行托管，请保留完整的 `devotional/` 目录。

1. 将仓库部署到 GitHub Pages、Cloudflare Pages 或其他静态托管服务。
2. 确认目标组件目录可通过 HTTPS 访问，例如 `https://example.com/weather/`。
3. 在 Notion 中输入 `/embed`，粘贴对应组件的公开地址。

本仓库的对话卡组个人域名地址为 <https://www.ducenhan.com/widgets/questions/>。跨设备使用时，请在 Notion `/embed` 中粘贴 Supabase 初始化生成的完整专属链接（带 `id`）；不要把真实题库 ID 提交到仓库。

个人域名的天气卡片通过同域 Worker 取数。生产环境配置 Worker Secret `CAIYUN_WEATHER_TOKEN` 后优先使用彩云天气。缺少凭证、请求失败或上游返回重定向时，由 Worker 改用 Open-Meteo。纯静态托管和上述本地静态预览直接使用免密钥的 Open-Meteo。详见[天气组件文档](./weather/README.md)。

`gallery` 和 `questions` 的云端功能使用 Supabase，浏览器端配置只应包含 publishable key；不要提交 `service_role` key、数据库密码或其他密钥。对话卡组不带 `id` 时无需数据库。

## 项目结构

```text
Notion_Widgets/
├── devotional/        # 灵修篇目、共享样式、装饰和自托管字体
├── gallery/           # 图片画廊与配置页
├── weather/           # 双城天气组件
├── questions/         # 对话卡组、独立 Dashboard 与云端初始化脚本
├── scripts/          # 独立部署资源打包
├── docs/             # 部署切换与回退说明
├── worker.mjs        # 同域天气 API
├── wrangler.jsonc    # 独立 Worker 和路径路由
├── package.json      # Node 22+ 的构建与部署命令
├── AGENTS.md          # 项目维护约定
└── README.md          # 项目总览
```

## 维护说明

每次修改组件功能、配置方式、依赖、目录结构、运行步骤或部署方式时，都要在同一次改动中同步更新本 README；涉及具体组件时，也要检查并更新其目录下的 README。
