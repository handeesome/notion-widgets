# Shenzhen & Ningbo Weather Widget

深圳在上，宁波在下。每张卡片显示实时气温、天气状况，以及北京时间当天预报的最高和最低气温，单位为摄氏度。

## 本地预览

```powershell
cd weather
python -m http.server 4173
```

然后打开 `http://localhost:4173`。静态预览直接从 Open-Meteo 取数，无需 API 密钥。

## 嵌入 Notion

1. 使用下文的个人域名地址，或把 `index.html`、`styles.css`、`app.js`、`weather-api.mjs` 一起放到静态托管服务。
2. 在 Notion 中输入 `/embed`，粘贴部署后的 HTTPS 地址。
3. 推荐嵌入尺寸为 **442 × 300 px**。

默认跟随系统深浅色主题。也可以在地址末尾加入 `?theme=dark` 或 `?theme=light` 固定主题。

组件通常每 10 分钟刷新一次。天气服务暂时不可用时，可显示 3 小时内最近一次成功的数据，并标注更新时间。某张卡片显示 `Weather unavailable` 时，该城市会在每次请求失败后等 5 秒重试，恢复后回到 10 分钟刷新。重试只请求天气数据，无需刷新 Notion 页面。北京时间跨日后会隐藏前一天的最高和最低气温，直到获取当天预报。

## 个人域名托管

Notion 嵌入地址是 <https://www.ducenhan.com/widgets/weather/>。页面向同域的 `/widgets/weather/api/shenzhen` 和 `/widgets/weather/api/ningbo` 请求天气，由 Cloudflare Worker `notion-widgets` 访问上游服务。纯静态托管时，浏览器直接访问 [Open-Meteo](https://open-meteo.com/)。

### 启用彩云天气

1. 申请具有 v2.6 综合接口权限的彩云天气 Token。参见[彩云天气综合接口文档](https://docs.caiyunapp.com/weather-api/v2/v2.6/6-weather.html)。
2. 在 Cloudflare 的 `notion-widgets` Worker 设置中添加名为 `CAIYUN_WEATHER_TOKEN` 的 Secret。
3. 发布后访问上述两个 API 地址。响应中的 `source` 为 `caiyun` 表示彩云天气已生效，已有缓存最多需要 10 分钟刷新。无凭证或彩云天气返回重定向、请求失败时，Worker 使用 Open-Meteo。

本仓库 `main` 的推送触发 Cloudflare 独立构建发布。详见[独立部署与回退](../docs/independent-deployment.md)。
