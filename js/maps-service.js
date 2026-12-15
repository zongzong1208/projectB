let publicRequestQueue = Promise.resolve();
let lastPublicRequestAt = 0;
let leafletReady;

export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leafletReady) {
    leafletReady = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = () => window.L ? resolve(window.L) : reject(new Error("Leaflet 地圖程式載入失敗。"));
      script.onerror = () => reject(new Error("Leaflet 地圖程式載入失敗，請檢查網路連線。"));
      document.head.append(script);
    }).catch((error) => {
      leafletReady = null;
      throw error;
    });
  }
  return leafletReady;
}

export function getCurrentPosition(options = {}) {
  if (!navigator.geolocation) return Promise.reject(new Error("這個瀏覽器不支援定位功能。"));
  if (!window.isSecureContext) return Promise.reject(new Error("定位功能需要 HTTPS；本機開發請使用 localhost。"));
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => resolve({
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: coords.accuracy,
        timestamp,
      }),
      (error) => reject(geolocationError(error)),
      { enableHighAccuracy: true, timeout: 18000, maximumAge: 0, ...options },
    );
  });
}

export function watchCurrentPosition(onPosition, onError) {
  if (!navigator.geolocation) throw new Error("這個瀏覽器不支援定位功能。");
  if (!window.isSecureContext) throw new Error("定位功能需要 HTTPS；本機開發請使用 localhost。" );
  return navigator.geolocation.watchPosition(
    ({ coords, timestamp }) => onPosition({
      lat: coords.latitude,
      lng: coords.longitude,
      accuracy: coords.accuracy,
      timestamp,
    }),
    (error) => onError(geolocationError(error)),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
  );
}

function geolocationError(error) {
  if (error?.code === 1) return new Error("定位權限未開啟。請在瀏覽器網站設定中允許此網站使用位置，再重試。");
  if (error?.code === 2) return new Error("目前無法取得位置。請確認裝置定位已開啟，並移至訊號較好的地方。");
  if (error?.code === 3) return new Error("定位逾時。請確認裝置定位已開啟後重試。");
  return new Error(error?.message || "無法取得目前位置。");
}

function schedulePublicRequest(request) {
  const nextRequest = publicRequestQueue.then(async () => {
    const delay = Math.max(0, 1100 - (Date.now() - lastPublicRequestAt));
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    lastPublicRequestAt = Date.now();
    return request();
  });
  publicRequestQueue = nextRequest.catch(() => {});
  return nextRequest;
}

async function fetchJson(url, options) {
  const response = await fetch(url, {
    ...options,
    headers: { Accept: "application/json", "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.6", ...options?.headers },
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("地圖搜尋目前較忙，請稍後再試。公共 OpenStreetMap 搜尋服務有使用頻率限制。");
    throw new Error(`地點搜尋失敗（HTTP ${response.status}）。請稍後重試或直接在地圖選點。`);
  }
  return response.json();
}

export async function findNearbyPlaces(center, radius = 1400) {
  const lat = Number(center?.lat);
  const lng = Number(center?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("目前位置座標無效。");
  const safeRadius = Math.max(100, Math.min(Number(radius) || 1400, 3000));
  const query = `[out:json][timeout:15];(nwr["name"]["amenity"](around:${safeRadius},${lat},${lng});nwr["name"]["shop"](around:${safeRadius},${lat},${lng}););out center 24;`;
  const body = `data=${encodeURIComponent(query)}`;
  const result = await schedulePublicRequest(() => fetchJson("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body,
  }));
  return (result.elements || [])
    .map((element) => normalizeOverpassPlace(element, { lat, lng }))
    .filter(Boolean)
    .slice(0, 12);
}

export async function searchPlaces(query, biasCenter) {
  const text = String(query || "").trim();
  if (!text) return [];
  const params = new URLSearchParams({ format: "jsonv2", q: text, limit: "8", addressdetails: "1", countrycodes: "tw", "accept-language": "zh-TW" });
  if (biasCenter && Number.isFinite(biasCenter.lat) && Number.isFinite(biasCenter.lng)) {
    const latPad = 0.3;
    const lngPad = 0.35;
    params.set("viewbox", `${biasCenter.lng - lngPad},${biasCenter.lat + latPad},${biasCenter.lng + lngPad},${biasCenter.lat - latPad}`);
  }
  const result = await schedulePublicRequest(() => fetchJson(`https://nominatim.openstreetmap.org/search?${params}`));
  const places = (Array.isArray(result) ? result : [])
    .filter((place) => !place.address?.country_code || place.address.country_code.toLowerCase() === "tw")
    .map(normalizeNominatimPlace)
    .filter(Boolean);
  return biasCenter && Number.isFinite(biasCenter.lat) && Number.isFinite(biasCenter.lng)
    ? places.sort((a, b) => distanceMeters(biasCenter, a) - distanceMeters(biasCenter, b))
    : places;
}

export function reverseGeocode(location) {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Promise.resolve(null);
  const params = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lng), zoom: "18", addressdetails: "1", "accept-language": "zh-TW" });
  return schedulePublicRequest(() => fetchJson(`https://nominatim.openstreetmap.org/reverse?${params}`))
    .then((result) => result?.display_name ? {
      label: result.name || result.address?.road || result.address?.pedestrian || result.address?.neighbourhood || result.address?.suburb || result.display_name.split(",")[0],
      address: compactTaiwanAddress(result.address) || result.display_name.split(",").slice(0, 3).join("、"),
    } : null);
}

function compactTaiwanAddress(address = {}) {
  const city = address.city || address.town || address.county || address.state;
  const district = address.suburb || address.city_district || address.town || address.village;
  const street = [address.road || address.pedestrian || address.residential || address.path, address.house_number].filter(Boolean).join("");
  return [...new Set([city, district, street].filter(Boolean))].join(" ");
}

export function googleMapsSearchUrl(location, placeName = "", address = "") {
  const lat = Number(location?.lat);
  const lng = Number(location?.lng);
  const name = String(placeName || location?.merchantName || location?.label || "").trim();
  const fullAddress = String(address || location?.address || "").trim();
  const query = [name, fullAddress].filter(Boolean).join(" ");
  if (query) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return "https://www.google.com/maps";
}

function normalizeNominatimPlace(place) {
  const lat = Number(place.lat);
  const lng = Number(place.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const displayName = place.display_name || "";
  const address = compactTaiwanAddress(place.address) || displayName.split(",").slice(0, 3).join("、");
  const merchantName = place.name || displayName.split(",")[0] || "OpenStreetMap 地點";
  const type = `${place.category || ""} ${place.type || ""}`;
  return {
    placeId: place.osm_id ? `osm-${place.osm_type || "item"}-${place.osm_id}` : null,
    merchantName,
    address,
    categoryName: categoryFromOsmType(type),
    lat,
    lng,
  };
}

function normalizeOverpassPlace(element, center) {
  const tags = element.tags || {};
  const lat = Number(element.lat ?? element.center?.lat);
  const lng = Number(element.lon ?? element.center?.lon);
  if (!tags.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const addressParts = [tags["addr:street"], tags["addr:housenumber"], tags["addr:city"]].filter(Boolean);
  const address = addressParts.join(" ") || `距離目前位置約 ${Math.round(distanceMeters(center, { lat, lng }))} 公尺`;
  const type = `${tags.amenity || ""} ${tags.shop || ""} ${tags.leisure || ""} ${tags.tourism || ""}`;
  return {
    placeId: `osm-${element.type}-${element.id}`,
    merchantName: tags.name,
    address,
    categoryName: categoryFromOsmType(type),
    lat,
    lng,
  };
}

function distanceMeters(a, b) {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const value = Math.sin(dLat / 2) ** 2
    + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function categoryFromOsmType(type) {
  if (/restaurant|cafe|bakery|fast_food|food|bar|pub|coffee|tea|food_court|ice_cream/i.test(type)) return "餐飲";
  if (/bus_station|ferry_terminal|taxi|parking|fuel|charging_station|bicycle_rental/i.test(type)) return "交通";
  if (/supermarket|convenience|department_store|clothes|shop|marketplace|mall|retail/i.test(type)) return "購物";
  if (/hospital|pharmacy|doctors|dentist|clinic/i.test(type)) return "醫療";
  if (/school|university|college|library/i.test(type)) return "教育";
  if (/cinema|museum|park|theatre|arts_centre|attraction|hotel|guest_house/i.test(type)) return "娛樂";
  return "其他";
}

