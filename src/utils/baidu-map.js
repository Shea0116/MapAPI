let loadingPromise

/**
 * 用 JSONP 方式异步加载百度地图 JavaScript API v3.0。
 * 多次调用只会插入一次 script，适合在组件重复挂载时复用。
 */
export function loadBaiduMap(ak) {
  if (window.BMap) return Promise.resolve(window.BMap)
  if (loadingPromise) return loadingPromise

  loadingPromise = new Promise((resolve, reject) => {
    if (!ak || ak.includes('请替换')) {
      reject(new Error('请先在 .env.local 中配置 VITE_BAIDU_MAP_AK'))
      return
    }

    const callbackName = `initBaiduMap_${Date.now()}`
    const script = document.createElement('script')

    window[callbackName] = () => {
      delete window[callbackName]
      resolve(window.BMap)
    }

    script.src = `https://api.map.baidu.com/api?v=3.0&ak=${encodeURIComponent(ak)}&callback=${callbackName}`
    script.async = true
    script.onerror = () => {
      delete window[callbackName]
      loadingPromise = undefined
      reject(new Error('百度地图脚本加载失败，请检查网络、AK 和 Referer 白名单'))
    }
    document.head.appendChild(script)
  })

  return loadingPromise
}

