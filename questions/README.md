# 留一个问题 · 对话卡组

可在独立网页使用，也可嵌入 Notion 的对话卡组。

## 玩法

- 提供「抽一张」和「抽多张」两种方式。第一次点牌背翻开问题，之后点问题文字或卡片上的「下一题」直接换题。
- 抽一张只展示当前卡片；抽多张将本轮抽到的问题保存在下方「已抽问题」中，默认收起，展开后最多 120px 高，内部滚动。
- 独立页面在视口宽度达到 700px 时放大卡片和问题文字，主题排列在右侧。窄屏、Notion 嵌入和管理页预览使用最大宽度 580px 的紧凑版式，卡片高 260px。长问题在卡内滚动，换题时回到新题开头。
- 本轮不重复，题库耗尽后重新开始并清空上一轮历史；多题时避免跨轮立即重复。切换抽牌方式会回到牌背并清空历史。

## 主题

每题可设一个不超过 30 字的主题。添加便签右上角的下拉菜单可选择已有主题。点便签底部的「新建主题」，输入名称后即可为待添加的问题选中新主题。新主题随第一道题保存。每张问题卡片的下拉菜单也可以新建主题并直接应用到该题。管理页主界面的下拉框聚焦时不显示高亮外框或阴影。题库支持超过 6 个自定义主题，主题留空时归入「未分类」。问题墙可按主题筛选。「管理问题」弹窗也可逐题选择已有主题或「未分类」。卡组会显示「全部」「爱情（1）」等主题和对应题数。宽屏独立页将主题放在右侧，紧凑版式在卡片下方用三列排列。切换主题回到牌背并清空历史，所选主题及抽取结果在共享链接的设备间同步；主题耗尽后开始新一轮。编辑题目或主题会重置为全部范围并清空历史。旧题不会自动猜测分类。

## 云端与本地

同一个带 id 的链接共享题库、抽牌方式、当前问题和本轮已抽问题历史。Supabase RPC 对题库加锁并校验 revision；同时操作过期版本时显示最新桌面，不自动覆盖。实时广播只作刷新提示，失败时每 5 秒补偿读取。网络错误禁用操作并等待重新读取。

不带 id 时使用当前域名的 localStorage。更换域名不会自动迁移本地题库；云端只需保留原 id，题目和添加时间不变。

## 管理问题

右下角卡片加号在新标签页打开 dashboard.html，自动携带题库 id。左侧「预览可修改」可直接编辑名称和卡片上的六处展示文案（含名称共六处），每处最多 100 字，自动保存。预览只使用三道占位示例，不读取真实题目或写共享桌面；预览的玩法切换仅试效果。

右侧便签添加单条或换行分隔的多条问题，输入框自动增高，聚焦不显示外框。下方问题墙每题独立用星号遮挡，眼睛只读查看，点击「修改」才编辑，自动保存且保留添加时间。

问题墙上方的「管理问题」沿用当前主题筛选。可在列表里修改题目、为每题换主题，或点「移除」。点弹窗底部的「添加问题」会跳到末尾的空白行，可直接输入、按 Enter 续行或粘贴多行，粘贴时会去掉项目符号。每个新题都默认选中当前主题，查看「全部主题」时默认选中「未分类」。

点「更新题库」统一保存。被编辑题目的 ID 和添加时间会保留。同题改动冲突时，弹窗会保留编辑并提示重试。点关闭按钮或弹窗外的遮罩会放弃未保存的改动。弹窗打开时只有列表和弹窗可以滚动。

题库保留 1–500 道不同问题，每题 1–500 字。编辑题库会回到牌背并清空历史。不同题目的并发修改可合并，同一题冲突需明确重试。完整云端链接是访问凭据，眼睛不提供加密或权限保护，不要把实际 id 提交到仓库。

## 部署与个人域名

独立 Cloudflare Worker notion-widgets 通过个人域名的路径路由提供组件：

- https://www.ducenhan.com/widgets/questions/
- https://www.ducenhan.com/widgets/questions/dashboard.html

在 Notion 中用 /embed 粘贴完整带 id 地址。替换旧链接时，仅将 https://handeesome.github.io/notion-widgets/questions/ 改为 https://www.ducenhan.com/widgets/questions/，保留 id。旧 GitHub Pages 地址仍兼容。

独立 Worker notion-widgets 从本仓库根目录构建 dist/widgets 静态资源并接管 /widgets/*。Cloudflare Git 已连接，本仓库 main 的推送可独立构建并更新；也可手动运行 npm run build 与 npm run deploy。个人网站已移除旧组件副本和同步工具，组件更新无需构建个人网站。SQL、测试和文档不进入发布包。

域名直接托管避免了页面向 github.io 跳转，但题库仍依赖 Supabase 和 jsDelivr，天气还依赖 Open-Meteo；各地网络的实际可用性需在手机上验证。

## 数据库升级

全新安装依次运行 supabase-setup.sql、supabase-tabletop.sql。已有安装重新运行最新版 supabase-tabletop.sql，迁移旧多人状态到单张卡片及历史，更新原子抽牌 RPC 和题库编辑时重置的触发器。然后执行 supabase-topics.sql，扩展 metadata 中的 topic 和按主题抽取 RPC，保留访问凭据与 revision 冲突校验。已安装旧版主题功能的项目重新运行最新版 supabase-topic-limit.sql，移除 6 个主题的上限。新版 supabase-topics.sql 已支持超过 6 个主题。已安装主题功能的项目重新运行最新版 supabase-topics.sql，即可启用云端连续抽题。原有题目、设置、id 和添加时间保留。若重新执行旧初始化/展示 SQL，之后再次运行卡桌 SQL，确保返回值包含 table 字段。

浏览器只配置 supabase-config.js 中的 URL 和 publishable key。表禁止匿名直接读写；限定 RPC 检查随机 id 和请求头。不得提交 service_role 或数据库密码。

## 本地与验证

在仓库根目录运行 python -m http.server 4185，打开 http://localhost:4185/questions/。

node --test questions/tests/tabletop.test.cjs 检查卡桌规则；dashboard.test.cjs 和 cloud.test.cjs 检查自动保存、并发与 RPC。Windows 可用 Get-Content -Raw questions/tests/dashboard.test.cjs | node。云端卡桌升级另以合成题库在事务中验证单入口抽牌历史、回牌、过期版本和错误访问凭据后回滚，不修改真实题库。

## 独立部署准备

仓库根目录已提供独立 Cloudflare Worker 配置与资源打包命令，路径仍为 /widgets/questions/。独立 Worker 和现有域名的 /widgets/* 路由已上线，原链接与数据不变；Cloudflare Git 已连接 main，后续 push 到组件仓库即可触发独立构建部署。详见 [独立部署与回退](../docs/independent-deployment.md)。
