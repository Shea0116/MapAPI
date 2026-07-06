# 百度地图 JavaScript API 3.0 使用教程（uni-app + Vue 3）

> 学习目标：掌握百度地图 H5 项目从 AK 配置、异步加载、地图初始化，到标注、信息窗、地点检索、定位、逆地址解析和覆盖物管理的完整开发流程，并能直接对应本项目代码进行练习。

## 目录

1. 使用范围与运行准备
2. 基础点：加载 API 与创建地图
3. 基础点：坐标、缩放与控件
4. 重点：覆盖物、标注和信息窗
5. 高频点：地点检索与结果列表
6. 高频点：浏览器定位与精度圈
7. 难点：地图事件与逆地址解析
8. 难点：异步、状态和生命周期
9. 项目功能操作教程
10. 常见错误排查
11. API 速查表
12. 自测题与答案

***

## 1. 使用范围与运行准备

### 1.1 本项目使用的 API

本项目使用 <span style="color:#1E90FF;font-weight:700;">百度地图 JavaScript API 3.0</span>，通过浏览器动态加载：

```text
https://api.map.baidu.com/api?v=3.0&ak=你的AK&callback=回调函数
```

<mark style="background-color:#FFFF99;color:#1F2937;padding:0.08em 0.28em;border-radius:0.25em;">JavaScript API</mark> 是操作网页地图的浏览器 API，依赖 `window`、`document` 和真实 DOM 容器。因此，本项目当前运行目标是 **uni-app H5**。

<div style="border-left:4px solid #DC143C;padding:0.55em 0.8em;margin:0.8em 0;color:#DC143C;"><strong>平台限制：</strong>微信小程序不能直接运行本项目的 BMap DOM 代码。小程序地图展示应使用 uni-app 的 <code>&lt;map&gt;</code> 组件；百度的微信小程序 JavaScript API 主要提供 POI 查询、地址转换等数据服务，接入方式和 AK 配置也不同。</div>

### 1.2 申请与配置 AK

1. 打开[百度地图开放平台控制台](https://lbsyun.baidu.com/apiconsole/key)。
2. 创建应用，应用类型选择 **浏览器端**。
3. 启用 **JavaScript API** 服务。
4. Referer 白名单添加开发和生产域名，例如 `localhost`、`127.0.0.1` 和正式域名。
5. 在项目根目录 `.env.local` 中配置：

```env
VITE_BAIDU_MAP_AK=你的浏览器端AK
```

1. 启动项目：

```bash
npm run dev:h5
```

<div style="border-left:4px solid #4682B4;padding:0.55em 0.8em;margin:0.8em 0;color:#4682B4;"><strong>Tip：</strong>修改 <code>.env.local</code> 后必须重启 Vite。环境变量只解决不同环境的配置问题，浏览器端 AK 最终仍会出现在网络请求中，真正的访问边界是 Referer 白名单和服务权限。</div>

***

## 2. 基础点：加载 API 与创建地图

### 2.1 用 Promise 封装 JSONP 加载

<span style="color:#FF6347;font-weight:700;">核心概念：</span>百度地图脚本加载完成前，`window.BMap` 不可用。项目把脚本加载过程包装成 Promise，使页面可以使用 `await` 保证执行顺序。

项目位置：[`src/utils/baidu-map.js`](./utils/baidu-map.js) 第 1—36 行。

关键流程：

```js
const callbackName = `initBaiduMap_${Date.now()}`
window[callbackName] = () => resolve(window.BMap)
script.src = `https://api.map.baidu.com/api?v=3.0&ak=${encodeURIComponent(ak)}&callback=${callbackName}`
document.head.appendChild(script)
```

这里有四个基础点：

- `callback` 是百度脚本加载完成后调用的全局函数名。
- `encodeURIComponent(ak)` 防止 AK 中特殊字符破坏 URL。
- `script.async = true` 让第三方脚本异步下载。
- `loadingPromise` 缓存同一次加载过程，避免组件重复挂载时插入多个脚本。

### 2.2 在 Vue 生命周期中初始化

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 107—115 行。

```js
onMounted(async () => {
  await nextTick()
  BMap = await loadBaiduMap(import.meta.env.VITE_BAIDU_MAP_AK)
  createMap()
})
```

<mark style="background-color:#FFFF99;color:#1F2937;padding:0.08em 0.28em;border-radius:0.25em;">onMounted</mark> 保证组件已经挂载，`nextTick()` 保证 Vue 已经把模板更新到 DOM。只有地图容器真实存在后，才能执行 `new BMap.Map('baidu-map')`。

<div style="border-left:4px solid #DC143C;padding:0.55em 0.8em;margin:0.8em 0;color:#DC143C;"><strong>易错点：</strong>不要在模块顶层或 <code>setup</code> 一开始创建地图。此时容器可能还不存在，会导致地图初始化失败或尺寸异常。</div>

### 2.3 地图容器必须有尺寸

模板位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 35—50 行。样式位置：同文件第 374—385 行。

```html
<view id="baidu-map" class="map-container" />
```

```css
.map-card { height: min(820rpx, 62vh); }
.map-container { width: 100%; height: 100%; }
```

地图内部使用绝对定位和 Canvas/图片图层。父容器没有明确高度时，地图即使初始化成功也可能显示为空白。

***

## 3. 基础点：坐标、缩放与控件

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 123—134 行。

```js
map = new BMap.Map('baidu-map')
const point = new BMap.Point(116.404, 39.915)
map.centerAndZoom(point, 13)
map.enableScrollWheelZoom(true)
map.addControl(new BMap.NavigationControl())
map.addControl(new BMap.ScaleControl())
```

| API                     | 含义                                                           | 项目用途           |
| ----------------------- | ------------------------------------------------------------ | -------------- |
| `BMap.Map`              | <span style="color:#2E8B57;font-weight:600;">地图实例</span>     | 管理视野、控件、事件和覆盖物 |
| `BMap.Point`            | <span style="color:#2E8B57;font-weight:600;">经纬度坐标点</span>   | 指定地图中心和标注位置    |
| `centerAndZoom`         | <span style="color:#2E8B57;font-weight:600;">初始化中心与级别</span> | 首次创建地图必须调用     |
| `enableScrollWheelZoom` | <span style="color:#2E8B57;font-weight:600;">启用滚轮缩放</span>   | 改善桌面端操作        |
| `addControl`            | <span style="color:#2E8B57;font-weight:600;">添加地图控件</span>   | 添加导航和比例尺       |
| `panTo`                 | <span style="color:#2E8B57;font-weight:600;">平移到目标点</span>   | 定位或点击搜索结果时使用   |
| `setZoom`               | <span style="color:#2E8B57;font-weight:600;">修改缩放级别</span>   | 聚焦搜索结果和当前位置    |

<div style="border-left:4px solid #DC143C;padding:0.55em 0.8em;margin:0.8em 0;color:#DC143C;"><strong>坐标系易错点：</strong>百度地图使用 BD-09 坐标。GPS 常见的是 WGS-84，其他国内地图还可能使用 GCJ-02。不同坐标系直接混用会产生位置偏移，外部坐标接入前应先转换。</div>

***

## 4. 重点：覆盖物、标注和信息窗

<mark style="background-color:#FFFF99;color:#1F2937;padding:0.08em 0.28em;border-radius:0.25em;">覆盖物（Overlay）</mark> 是叠加在底图之上的可交互对象，常见类型包括 `Marker`、`Circle`、`Polyline` 和 `Polygon`。

### 4.1 添加 Marker

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 136—142 行。

```js
const marker = new BMap.Marker(point)
map.addOverlay(marker)
```

### 4.2 点击 Marker 打开 InfoWindow

```js
const infoWindow = new BMap.InfoWindow('<strong>地点标题</strong>')
marker.addEventListener('click', () => map.openInfoWindow(infoWindow, point))
```

项目将这部分封装为 `addMarker(point, title, description)`，定位和默认地图初始化都可以复用。

<div style="border-left:4px solid #DC143C;padding:0.55em 0.8em;margin:0.8em 0;color:#DC143C;"><strong>安全重点：</strong>InfoWindow 支持 HTML。如果标题和描述来自用户或接口，直接拼接会产生 XSS 风险。本项目在第 246—254 行通过 <code>escapeHtml</code> 转义动态文本。</div>

### 4.3 清理覆盖物

项目位置：同文件第 232—244 行。

```js
map.clearOverlays()
```

搜索、重新定位和恢复默认状态前都需要清理旧覆盖物，否则标注和精度圈会不断叠加。项目的 `clearMapState()` 同时清除地图覆盖物和 Vue 响应式结果，保证视觉状态与数据状态一致。

***

## 5. 高频点：地点检索与结果列表

### 5.1 LocalSearch 基本流程

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 149—175 行。

```js
localSearch = new BMap.LocalSearch(map, {
  renderOptions: { map, autoViewport: true, selectFirstResult: false },
  pageCapacity: 8,
  onSearchComplete(results) {
    // 读取结果
  },
})
localSearch.search(term)
```

参数解释：

- `map`：以当前地图区域作为检索上下文。
- `renderOptions.map`：让检索服务在地图上渲染默认标注。
- `autoViewport`：自动调整视野，使结果尽可能全部可见。
- `selectFirstResult: false`：不自动弹出第一条结果，交由自定义列表控制。
- `pageCapacity: 8`：每页最多返回 8 条用于展示。
- `onSearchComplete`：异步检索结束后的回调。

### 5.2 读取 POI 结果

<mark style="background-color:#FFFF99;color:#1F2937;padding:0.08em 0.28em;border-radius:0.25em;">POI（Point of Interest）</mark> 表示兴趣点，例如景区、商场、餐厅或车站。

```js
const poi = results.getPoi(index)
return {
  title: poi.title,
  address: poi.address,
  point: poi.point,
}
```

结果列表模板位于同文件第 61—78 行。点击一条结果会调用第 206—214 行的 `focusSearchResult(item)`，执行 `panTo`、`setZoom` 和 `openInfoWindow`。

<div style="border-left:4px solid #4682B4;padding:0.55em 0.8em;margin:0.8em 0;color:#4682B4;"><strong>高频实践：</strong>不要只依赖地图自动生成的标注。业务页面通常还需要保存 POI 的标题、地址和坐标，以便制作列表、详情页、路线规划入口和历史记录。</div>

***

## 6. 高频点：浏览器定位与精度圈

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 177—204 行。

```js
const geolocation = new BMap.Geolocation()
geolocation.getCurrentPosition(function (result) {
  if (this.getStatus() === 0) {
    map.panTo(result.point)
  }
}, { enableHighAccuracy: true })
```

### 6.1 为什么回调使用普通函数

百度 API 在回调中把 `this` 绑定到 `Geolocation` 实例，因此代码可调用 `this.getStatus()`。如果改成箭头函数，`this` 不会被重新绑定。

### 6.2 定位精度不是一个点

`result.accuracy` 表示定位精度半径（米）。项目第 187—195 行使用 `BMap.Circle` 绘制半透明精度圈：

```js
new BMap.Circle(result.point, result.accuracy, {
  strokeColor: '#2f6a50',
  fillColor: '#7ab598',
  fillOpacity: 0.18,
})
```

<div style="border-left:4px solid #DC143C;padding:0.55em 0.8em;margin:0.8em 0;color:#DC143C;"><strong>定位限制：</strong>用户拒绝权限时不能获得位置；正式站点通常必须使用 HTTPS，只有 localhost 常被浏览器视作安全上下文例外。IP 定位也只是近似结果。</div>

***

## 7. 难点：地图事件与逆地址解析

### 7.1 注册地图点击事件

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 130—131 行。

```js
geocoder = new BMap.Geocoder()
map.addEventListener('click', handleMapClick)
```

事件对象的 `event.point` 是用户点击位置的百度坐标。

### 7.2 坐标转地址

<mark style="background-color:#FFFF99;color:#1F2937;padding:0.08em 0.28em;border-radius:0.25em;">逆地址解析（Reverse Geocoding）</mark> 是把经纬度转换成可读地址；把地址转换成经纬度则叫地址解析（Geocoding）。

项目位置：同文件第 216—230 行。

```js
geocoder.getLocation(point, (result) => {
  selectedLocation.value = {
    address: result.address,
    lng: point.lng.toFixed(6),
    lat: point.lat.toFixed(6),
  }
}, { poiRadius: 300, numPois: 1 })
```

难点在于这是异步回调：点击坐标可以立即获得，但地址需要等待服务返回。页面通过 `selectedLocation` 响应式对象保存结果，模板第 52—59 行会自动更新地址卡片。

***

## 8. 难点：异步、状态和生命周期

### 8.1 初始化依赖链

```text
Vue 组件挂载
  → DOM 更新完成
  → 百度脚本加载完成
  → window.BMap 可用
  → 创建 Map
  → 注册控件、服务和事件
  → mapReady = true
```

任何一步失败都不应继续创建地图。项目使用 `try/catch` 将异常写入 `errorMessage`，模板第 38—45 行显示加载或错误状态。

### 8.2 区分 SDK 对象与 Vue 状态

| 类型                                                            | 示例                                            | 是否需要模板响应   |
| ------------------------------------------------------------- | --------------------------------------------- | ---------- |
| <span style="color:#2E8B57;font-weight:600;">Vue 响应式状态</span> | `mapReady`、`searchResults`、`selectedLocation` | 是，使用 `ref` |
| <span style="color:#2E8B57;font-weight:600;">百度 SDK 实例</span> | `map`、`localSearch`、`geocoder`                | 否，使用普通变量   |

地图实例内部结构复杂，不需要放进 `ref`。模板真正关心的是“是否加载完成”“有哪些结果”和“当前地址是什么”。

### 8.3 组件卸载

项目位置：[`src/pages/index/index.vue`](./pages/index/index.vue) 第 117—121 行。

页面卸载时释放本地引用，避免后续业务代码误用旧实例。大型项目还应保存事件处理函数引用，并在 SDK 支持时显式移除监听器。

***

## 9. 项目功能操作教程

### 9.1 初始化地图

1. 确保 `.env.local` 已填写有效浏览器端 AK。
2. 运行 `npm run dev:h5`。
3. 页面显示“地图已连接”后，地图默认定位到北京天安门。
4. 点击默认 Marker，观察 InfoWindow。

对应代码：`createMap()` 和 `addMarker()`，第 123—142 行。

### 9.2 搜索地点

1. 输入“故宫”“咖啡店”等关键词，或点击快捷词。
2. 点击“探索”或按键盘搜索键。
3. 地图自动调整视野并显示检索标注。
4. 页面下方显示最多 8 条自定义结果。
5. 点击结果，地图移动到该 POI 并打开信息窗。

对应代码：`searchPlace()` 第 149—175 行，`focusSearchResult()` 第 206—214 行。

### 9.3 获取当前位置

1. 点击地图右下角的“◎”。
2. 允许浏览器使用位置。
3. 地图移动到当前位置并添加 Marker。
4. 如果浏览器提供精度值，地图同时显示精度圈。

对应代码：`locateMe()` 第 177—204 行。

### 9.4 点击地图查看地址和坐标

1. 点击地图任意位置。
2. 等待逆地址解析完成。
3. 地图下方显示地址、经度和纬度。
4. 点击“清除”，恢复默认地图状态。

对应代码：`handleMapClick()`、`clearMapState()` 和 `clearMap()`，第 216—244 行。

***

## 10. 常见错误排查

| 现象                  | 常见原因                        | 处理方法                         |
| ------------------- | --------------------------- | ---------------------------- |
| “APP 服务被禁用”         | AK 未启用 JavaScript API       | 控制台编辑应用并勾选对应服务               |
| AK 校验失败             | 应用类型不是浏览器端                  | 新建浏览器端 AK                    |
| Referer 错误          | 当前域名不在白名单                   | 添加 localhost、127.0.0.1 或正式域名 |
| 地图区域空白              | 容器没有高度或初始化太早                | 设置容器尺寸并在 mounted 后初始化        |
| `BMap is undefined` | 脚本尚未加载完成                    | 必须等待 `loadBaiduMap()`        |
| 搜索无结果               | 关键词过于模糊或服务状态失败              | 检查 `getStatus()`，换明确关键词      |
| 定位失败                | 权限被拒绝、非 HTTPS 或超时           | 检查站点权限、安全上下文和网络              |
| 位置明显偏移              | 混用了 WGS-84、GCJ-02、BD-09     | 接入外部坐标前进行坐标转换                |
| 微信小程序无法运行           | 使用了 DOM 和浏览器 JavaScript API | 改用 `<map>` 与小程序专用数据 API      |

***

## 11. API 速查表

| 分类  | API                                | 高频用途        |
| --- | ---------------------------------- | ----------- |
| 地图  | `new BMap.Map()`                   | 创建地图实例      |
| 坐标  | `new BMap.Point(lng, lat)`         | 创建百度坐标点     |
| 视野  | `centerAndZoom()`                  | 初始化中心与缩放    |
| 视野  | `panTo()` / `setZoom()`            | 聚焦目标位置      |
| 控件  | `addControl()`                     | 添加导航、比例尺等控件 |
| 覆盖物 | `addOverlay()` / `clearOverlays()` | 添加或清除覆盖物    |
| 标注  | `new BMap.Marker()`                | 展示单个地点      |
| 信息窗 | `new BMap.InfoWindow()`            | 展示地点详情      |
| 范围  | `new BMap.Circle()`                | 展示定位精度或服务范围 |
| 检索  | `new BMap.LocalSearch()`           | 搜索 POI      |
| 定位  | `new BMap.Geolocation()`           | 获取浏览器位置     |
| 地址  | `new BMap.Geocoder()`              | 地址与坐标转换     |
| 事件  | `addEventListener()`               | 监听地图或覆盖物交互  |

官方资料：

- [百度地图 JavaScript API 3.0 类参考](https://lbsyun.baidu.com/cms/jsapi/reference/jsapi_reference_3_0.html)
- [JavaScript API 账号和 AK 获取](https://lbsyun.baidu.com/docs/jsapi?title=193)
- [百度地图 JavaScript API 定位指南](https://lbsyun.baidu.com/docs/jsapi?title=jspopular3.0/guide/geolocation)
- [百度地图微信小程序 JavaScript API](https://lbsyun.baidu.com/docs/jsapi?title=wxjsapi/index)

***

## 12. 自测题与答案

### 题目

1. 为什么必须在 `onMounted` 和 `nextTick` 之后创建地图？
2. `Point`、`Marker` 和 `Map` 分别表示什么？
3. 为什么百度 SDK 实例不需要放入 Vue 的 `ref`？
4. `LocalSearch` 的结果为什么还要保存到 `searchResults`？
5. 普通函数和箭头函数在定位回调中的区别是什么？
6. “APP 服务被禁用”首先应该检查什么？
7. 为什么微信小程序不能直接复用本项目代码？

### 答案

1. 因为创建地图时真实 DOM 容器必须已经存在并完成尺寸布局。
2. `Point` 是坐标，`Marker` 是地图上的标注覆盖物，`Map` 是管理整个地图的核心实例。
3. 它们不直接驱动模板渲染，而且内部对象复杂；模板只需要响应业务状态。
4. 自动标注只能展示在地图上，保存结果后才能制作列表、详情和后续业务操作。
5. 普通函数可接收百度 API 绑定的 `this`，箭头函数继承外层 `this`，无法通过 `this.getStatus()` 读取定位状态。
6. 检查该 AK 是否启用了 JavaScript API 服务，并确认它是浏览器端 AK。
7. 本项目依赖 `window`、`document` 和 DOM，而微信小程序没有浏览器 DOM，地图展示机制也不同。

