# 城市寻迹：uni-app + Vue 3 + Vite + 百度地图

这是一个面向初学者的 **H5 学习项目**。它演示了：

- 在 uni-app 的 Vue 3 `script setup` 页面中使用组合式 API
- 通过 Promise + JSONP 异步加载百度地图 JavaScript API v3.0
- 创建地图、控件、标记点和信息窗
- 使用 `LocalSearch` 搜索地点
- 使用 `Geolocation` 获取浏览器位置
- 用 Vite 环境变量保存百度地图 AK

> 本项目的百度地图实现针对 H5。百度地图 JS API 操作浏览器 DOM，不能原样运行到 App 或各家小程序；这些平台应改用 uni-app 的 `<map>` 组件及对应平台地图 Key。

## 1. 准备环境

- Node.js 18+（uni-app 官方对 Vue 3/Vite CLI 工程的要求）
- npm
- 一个百度地图开放平台账号

在百度地图开放平台的控制台创建应用，应用类型选择 **浏览器端**，取得 AK。开发时将 Referer 白名单设为本地调试域名；生产环境请收紧到你的正式域名。

## 2. 配置与运行

```bash
npm install
cp .env.example .env.local
```

编辑 `.env.local`：

```env
VITE_BAIDU_MAP_AK=你的真实AK
```

启动 H5：

```bash
npm run dev:h5
```

终端会输出本地地址。用浏览器打开即可。生产构建命令为 `npm run build:h5`。

## 3. 推荐阅读顺序

1. `src/pages/index/index.vue`：页面、地图初始化和交互
2. `src/utils/baidu-map.js`：第三方脚本异步加载器
3. `src/pages.json`：uni-app 页面注册
4. `vite.config.js`：uni-app 的 Vite 插件

地图初始化的核心只有四步：

```js
const BMap = await loadBaiduMap(import.meta.env.VITE_BAIDU_MAP_AK)
const map = new BMap.Map('baidu-map')
const point = new BMap.Point(116.404, 39.915)
map.centerAndZoom(point, 13)
```

## 4. 常见问题

### 地图区域空白或提示加载失败

依次检查 AK 是否正确、应用类型是否为“浏览器端”、Referer 白名单是否包含当前域名，以及浏览器控制台中的报错。

### 定位失败

浏览器定位需要用户授权。除 `localhost` 外，正式站点通常必须使用 HTTPS；如果拒绝过权限，需要在浏览器站点设置中重新允许位置访问。

### 为什么不把 AK 直接写进源码？

浏览器端 AK 最终仍会出现在网络请求中，环境变量并不能把它变成秘密；这样做的价值是避免把不同环境的配置硬编码进代码。真正的安全边界是百度控制台中的 Referer 白名单与配额限制。

## 5. 练习建议

- 点击搜索结果后展示自定义详情卡片
- 增加搜索历史并用 `uni.setStorageSync` 保存
- 使用 `Geocoder` 将坐标转换为地址
- 增加深色地图样式和“路线规划”页面

## 官方资料

- [uni-app CLI 工程快速上手](https://uniapp.dcloud.net.cn/quickstart-cli)
- [uni-app Vue 3 介绍](https://uniapp.dcloud.net.cn/tutorial/vue3-basics.html)
- [百度地图 JavaScript API v3.0 类参考](https://lbsyun.baidu.com/cms/jsapi/reference/jsapi_reference_3_0.html)
- [百度地图定位指南](https://lbsyun.baidu.com/docs/jsapi?title=jspopular3.0/guide/geolocation)
