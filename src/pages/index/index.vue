<template>
  <view class="page-shell">
    <view class="hero">
      <view>
        <text class="eyebrow">BAIDU MAP · LEARNING LAB</text>
        <text class="title">城市寻迹</text>
        <text class="subtitle">在地图上，认识一座城</text>
      </view>
      <view class="status-pill" :class="{ ready: mapReady }">
        <view class="status-dot" />
        <text>{{ mapReady ? '地图已连接' : '正在连接' }}</text>
      </view>
    </view>

    <view class="search-card">
      <view class="search-row">
        <text class="search-icon">⌕</text>
        <input
          v-model="keyword"
          class="search-input"
          confirm-type="search"
          placeholder="搜索地点，例如：故宫"
          @confirm="searchPlace"
        />
        <button class="search-button" :disabled="!mapReady" @click="searchPlace">探索</button>
      </view>
      <view class="quick-list">
        <text class="quick-label">试试看</text>
        <button v-for="item in quickSearches" :key="item" class="quick-chip" @click="searchKeyword(item)">
          {{ item }}
        </button>
      </view>
    </view>

    <view class="map-card">
      <!-- 百度 JS API 依赖真实 DOM 容器，因此此页面面向 H5 平台。 -->
      <view id="baidu-map" class="map-container" />
      <view v-if="errorMessage" class="map-message error-message">
        <text class="message-title">地图暂时没有出现</text>
        <text>{{ errorMessage }}</text>
      </view>
      <view v-else-if="!mapReady" class="map-message">
        <view class="loader" />
        <text>正在展开地图…</text>
      </view>

      <button class="locate-button" :disabled="!mapReady" @click="locateMe" aria-label="定位到当前位置">
        ◎
      </button>
    </view>

    <view v-if="selectedLocation.address" class="coordinate-card">
      <view>
        <text class="coordinate-label">地图点击结果 · 逆地址解析</text>
        <text class="coordinate-address">{{ selectedLocation.address }}</text>
        <text class="coordinate-value">{{ selectedLocation.lng }}, {{ selectedLocation.lat }}</text>
      </view>
      <button class="clear-button" @click="clearMap">清除</button>
    </view>

    <view v-if="searchResults.length" class="result-card">
      <view class="result-heading">
        <text class="lesson-title">地点检索结果</text>
        <text class="result-count">{{ searchResults.length }} 条</text>
      </view>
      <button
        v-for="(item, index) in searchResults"
        :key="`${item.title}-${index}`"
        class="result-item"
        @click="focusSearchResult(item)"
      >
        <text class="result-index">{{ index + 1 }}</text>
        <view class="result-content">
          <text class="result-title">{{ item.title }}</text>
          <text class="result-address">{{ item.address || '暂无详细地址' }}</text>
        </view>
      </button>
    </view>

    <view class="lesson-card">
      <text class="lesson-number">01</text>
      <view>
        <text class="lesson-title">今天学到了什么？</text>
        <text class="lesson-copy">异步加载地图 API、创建 Map 实例、添加 Marker，并用 LocalSearch 搜索兴趣点。</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { loadBaiduMap } from '../../utils/baidu-map'

const DEFAULT_POINT = { lng: 116.404, lat: 39.915 }
const keyword = ref('')
const mapReady = ref(false)
const errorMessage = ref('')
const searchResults = ref([])
const selectedLocation = ref({ address: '', lng: '', lat: '' })
const quickSearches = ['故宫', '咖啡店', '公园']

let BMap
let map
let localSearch
let geocoder

onMounted(async () => {
  try {
    await nextTick()
    BMap = await loadBaiduMap(import.meta.env.VITE_BAIDU_MAP_AK)
    createMap()
  } catch (error) {
    errorMessage.value = error.message
  }
})

onBeforeUnmount(() => {
  map = null
  localSearch = null
  geocoder = null
})

function createMap() {
  map = new BMap.Map('baidu-map')
  const point = new BMap.Point(DEFAULT_POINT.lng, DEFAULT_POINT.lat)
  map.centerAndZoom(point, 13)
  map.enableScrollWheelZoom(true)
  map.addControl(new BMap.NavigationControl())
  map.addControl(new BMap.ScaleControl())
  geocoder = new BMap.Geocoder()
  map.addEventListener('click', handleMapClick)
  addMarker(point, '北京 · 天安门', '拖动地图，或者搜索你感兴趣的地方。')
  mapReady.value = true
}

function addMarker(point, title, description = '') {
  const marker = new BMap.Marker(point)
  const infoWindow = new BMap.InfoWindow(`<div class="info-window"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(description)}</p></div>`)
  marker.addEventListener('click', () => map.openInfoWindow(infoWindow, point))
  map.addOverlay(marker)
  return marker
}

function searchKeyword(value) {
  keyword.value = value
  searchPlace()
}

function searchPlace() {
  const term = keyword.value.trim()
  if (!term || !map) {
    uni.showToast({ title: '先输入一个地点吧', icon: 'none' })
    return
  }

  clearMapState()
  localSearch = new BMap.LocalSearch(map, {
    renderOptions: { map, autoViewport: true, selectFirstResult: false },
    pageCapacity: 8,
    onSearchComplete(results) {
      if (localSearch.getStatus() === 0 && results.getNumPois() > 0) {
        const count = Math.min(results.getCurrentNumPois(), 8)
        searchResults.value = Array.from({ length: count }, (_, index) => {
          const poi = results.getPoi(index)
          return { title: poi.title, address: poi.address, point: poi.point }
        })
        uni.showToast({ title: `找到 ${results.getNumPois()} 个结果`, icon: 'none' })
      } else {
        searchResults.value = []
        uni.showToast({ title: '没有找到相关地点', icon: 'none' })
      }
    },
  })
  localSearch.search(term)
}

function locateMe() {
  if (!map) return
  const geolocation = new BMap.Geolocation()
  uni.showLoading({ title: '正在定位' })
  geolocation.getCurrentPosition(
    function handleLocation(result) {
      uni.hideLoading()
      if (this.getStatus() === 0) {
        clearMapState()
        addMarker(result.point, '你在这里', '浏览器返回的当前位置')
        if (result.accuracy) {
          map.addOverlay(new BMap.Circle(result.point, result.accuracy, {
            strokeColor: '#2f6a50',
            strokeWeight: 2,
            strokeOpacity: 0.7,
            fillColor: '#7ab598',
            fillOpacity: 0.18,
          }))
        }
        map.panTo(result.point)
        map.setZoom(16)
      } else {
        uni.showToast({ title: '定位失败，请检查浏览器位置权限', icon: 'none' })
      }
    },
    { enableHighAccuracy: true },
  )
}

function focusSearchResult(item) {
  if (!map || !item.point) return
  map.panTo(item.point)
  map.setZoom(17)
  const infoWindow = new BMap.InfoWindow(
    `<strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.address || '暂无详细地址')}</p>`,
  )
  map.openInfoWindow(infoWindow, item.point)
}

function handleMapClick(event) {
  if (!geocoder || !event.point) return
  const { point } = event
  geocoder.getLocation(point, (result) => {
    if (!result) {
      uni.showToast({ title: '没有解析到该位置的地址', icon: 'none' })
      return
    }
    selectedLocation.value = {
      address: result.address || '未知地址',
      lng: point.lng.toFixed(6),
      lat: point.lat.toFixed(6),
    }
  }, { poiRadius: 300, numPois: 1 })
}

function clearMapState() {
  map?.clearOverlays()
  searchResults.value = []
  selectedLocation.value = { address: '', lng: '', lat: '' }
}

function clearMap() {
  if (!map) return
  clearMapState()
  const point = new BMap.Point(DEFAULT_POINT.lng, DEFAULT_POINT.lat)
  addMarker(point, '北京 · 天安门', '地图已恢复到默认状态。')
  map.centerAndZoom(point, 13)
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  })[char])
}
</script>

<style scoped>
.page-shell {
  min-height: 100vh;
  padding: calc(44rpx + env(safe-area-inset-top)) 30rpx 48rpx;
  background:
    radial-gradient(circle at 95% 4%, rgba(238, 183, 82, 0.22), transparent 26%),
    #f4f1ea;
}

.hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  max-width: 1180px;
  margin: 0 auto 28rpx;
}

.eyebrow,
.title,
.subtitle,
.lesson-title,
.lesson-copy,
.message-title {
  display: block;
}

.eyebrow { color: #bd6e38; font-size: 20rpx; font-weight: 700; letter-spacing: 4rpx; }
.title { margin-top: 12rpx; font-family: Georgia, serif; font-size: 62rpx; font-weight: 700; letter-spacing: 4rpx; }
.subtitle { margin-top: 8rpx; color: #6c756e; font-size: 25rpx; }

.status-pill {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx 20rpx;
  border: 1px solid rgba(24, 37, 31, 0.12);
  border-radius: 999px;
  color: #7b827d;
  font-size: 22rpx;
  background: rgba(255, 255, 255, 0.52);
}
.status-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #d1954c; }
.status-pill.ready .status-dot { background: #3d8063; box-shadow: 0 0 0 6rpx rgba(61, 128, 99, 0.12); }

.search-card,
.map-card,
.lesson-card,
.coordinate-card,
.result-card {
  max-width: 1180px;
  margin-right: auto;
  margin-left: auto;
}

.coordinate-card,
.result-card {
  margin-top: 22rpx;
  border: 1px solid rgba(24, 37, 31, 0.08);
  border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.78);
}
.coordinate-card { display: flex; align-items: center; justify-content: space-between; gap: 20rpx; padding: 24rpx; }
.coordinate-label, .coordinate-address, .coordinate-value, .result-title, .result-address { display: block; }
.coordinate-label { color: #bd6e38; font-size: 20rpx; font-weight: 700; }
.coordinate-address { margin-top: 8rpx; color: #253c31; font-size: 25rpx; }
.coordinate-value { margin-top: 5rpx; color: #77817b; font-size: 20rpx; }
.clear-button { flex: none; margin: 0; color: #7e463a; font-size: 22rpx; background: #f3e6df; }
.clear-button::after, .result-item::after { border: 0; }
.result-card { padding: 24rpx; }
.result-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12rpx; }
.result-count { color: #77817b; font-size: 21rpx; }
.result-item { display: flex; align-items: center; gap: 18rpx; width: 100%; margin: 0; padding: 18rpx 4rpx; text-align: left; background: transparent; border-bottom: 1px solid rgba(24, 37, 31, 0.08); }
.result-item:last-child { border-bottom: 0; }
.result-index { display: flex; flex: none; align-items: center; justify-content: center; width: 44rpx; height: 44rpx; border-radius: 50%; color: #fff; font-size: 20rpx; background: #2f6a50; }
.result-content { min-width: 0; }
.result-title { color: #263d32; font-size: 24rpx; font-weight: 700; }
.result-address { margin-top: 4rpx; overflow: hidden; color: #77817b; font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }

.search-card {
  position: relative;
  z-index: 2;
  padding: 18rpx;
  border: 1px solid rgba(24, 37, 31, 0.08);
  border-radius: 26rpx;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 18rpx 60rpx rgba(36, 46, 39, 0.08);
  backdrop-filter: blur(14px);
}
.search-row { display: flex; align-items: center; gap: 12rpx; }
.search-icon { padding-left: 12rpx; color: #405148; font-size: 46rpx; transform: rotate(-20deg); }
.search-input { flex: 1; height: 76rpx; font-size: 28rpx; }
.search-button {
  width: 126rpx;
  height: 72rpx;
  margin: 0;
  border-radius: 18rpx;
  color: #fff;
  font-size: 26rpx;
  line-height: 72rpx;
  background: #1f4c3a;
}
.search-button::after, .quick-chip::after, .locate-button::after { border: 0; }
.search-button[disabled] { background: #9da8a2; }
.quick-list { display: flex; align-items: center; gap: 12rpx; padding: 10rpx 10rpx 0; overflow-x: auto; }
.quick-label { flex: none; color: #8a908c; font-size: 21rpx; }
.quick-chip {
  flex: none;
  height: 50rpx;
  margin: 0;
  padding: 0 22rpx;
  border-radius: 999px;
  color: #526158;
  font-size: 21rpx;
  line-height: 50rpx;
  background: #eef0ea;
}

.map-card {
  position: relative;
  height: min(820rpx, 62vh);
  min-height: 500rpx;
  margin-top: 26rpx;
  overflow: hidden;
  border: 10rpx solid #fff;
  border-radius: 34rpx;
  background: #dce4dc;
  box-shadow: 0 24rpx 80rpx rgba(31, 50, 41, 0.13);
}
.map-container { width: 100%; height: 100%; }
.map-message {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18rpx;
  padding: 50rpx;
  color: #68746d;
  text-align: center;
  background: #e6ebe4;
}
.error-message { color: #7e463a; background: #f3e6df; }
.message-title { font-size: 30rpx; font-weight: 700; }
.loader { width: 42rpx; height: 42rpx; border: 5rpx solid #c3d0c7; border-top-color: #2f6a50; border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.locate-button {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
  width: 82rpx;
  height: 82rpx;
  margin: 0;
  padding: 0;
  border-radius: 22rpx;
  color: #214d3b;
  font-size: 40rpx;
  line-height: 82rpx;
  background: #fff;
  box-shadow: 0 8rpx 28rpx rgba(25, 48, 37, 0.18);
}

.lesson-card {
  display: flex;
  gap: 24rpx;
  margin-top: 26rpx;
  padding: 28rpx;
  border-left: 5rpx solid #d58a51;
  border-radius: 0 22rpx 22rpx 0;
  background: rgba(255, 255, 255, 0.56);
}
.lesson-number { color: #c87840; font-family: Georgia, serif; font-size: 44rpx; }
.lesson-title { font-size: 27rpx; font-weight: 700; }
.lesson-copy { margin-top: 8rpx; color: #707872; font-size: 23rpx; line-height: 1.65; }

@media (min-width: 768px) {
  .page-shell { padding-right: 48px; padding-left: 48px; }
  .map-card { height: 610px; }
  .title { font-size: 52px; }
}

@media (max-width: 480px) {
  .status-pill text { display: none; }
  .status-pill { padding: 18rpx; }
}
</style>
