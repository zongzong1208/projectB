import { GOOGLE_MAPS_API_KEY } from "./maps-config.js?v=20261211b";

let mapsReady;

export function hasGoogleMapsKey() {
  return Boolean(GOOGLE_MAPS_API_KEY.trim());
}

export async function loadGoogleMaps() {
  if (!hasGoogleMapsKey()) throw new Error("尚未設定 Google Maps API 金鑰。");
  if (!mapsReady) {
    mapsReady = new Promise((resolve, reject) => {
      if (window.google?.maps?.importLibrary) {
        resolve(window.google.maps);
        return;
      }
      const callbackName = "__lifeLedgerGoogleMapsReady";
      window[callbackName] = () => resolve(window.google.maps);
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY.trim())}&v=weekly&libraries=places&loading=async&callback=${callbackName}`;
      script.async = true;
      script.onerror = () => reject(new Error("Google Maps 載入失敗，請確認 API 金鑰、API 啟用狀態與網域限制。"));
      document.head.append(script);
    }).catch((error) => {
      mapsReady = null;
      throw error;
    });
  }
  const maps = await mapsReady;
  const [mapLibrary, markerLibrary, placesLibrary] = await Promise.all([
    maps.importLibrary("maps"),
    maps.importLibrary("marker"),
    maps.importLibrary("places"),
  ]);
  return { ...mapLibrary, ...markerLibrary, ...placesLibrary, maps };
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
  if (!window.isSecureContext) throw new Error("定位功能需要 HTTPS；本機開發請使用 localhost。");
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

export async function findNearbyPlaces(center, radius = 1400) {
  const { Place, SearchNearbyRankPreference } = await loadGoogleMaps();
  const { places = [] } = await Place.searchNearby({
    fields: ["id", "displayName", "formattedAddress", "location", "primaryType", "types"],
    locationRestriction: { center: { lat: center.lat, lng: center.lng }, radius },
    maxResultCount: 12,
    rankPreference: SearchNearbyRankPreference.DISTANCE,
  });
  return places.map(normalizePlace).filter(Boolean);
}

export async function searchPlaces(query, biasCenter) {
  const { Place } = await loadGoogleMaps();
  const request = {
    textQuery: query,
    fields: ["id", "displayName", "formattedAddress", "location", "primaryType", "types"],
    maxResultCount: 8,
    language: "zh-TW",
  };
  if (biasCenter) request.locationBias = { center: { lat: biasCenter.lat, lng: biasCenter.lng }, radius: 30000 };
  const { places = [] } = await Place.searchByText(request);
  return places.map(normalizePlace).filter(Boolean);
}

function normalizePlace(place) {
  const location = place.location;
  const lat = typeof location?.lat === "function" ? location.lat() : location?.lat;
  const lng = typeof location?.lng === "function" ? location.lng() : location?.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const type = place.primaryType || place.types?.[0] || "";
  return {
    placeId: place.id || null,
    merchantName: place.displayName || place.formattedAddress || "Google 地圖地點",
    address: place.formattedAddress || "",
    categoryName: categoryFromPlaceType(type),
    lat,
    lng,
  };
}

function categoryFromPlaceType(type) {
  if (/restaurant|cafe|bakery|meal|food|bar|coffee|tea/i.test(type)) return "餐飲";
  if (/transit|station|bus|taxi|parking|gas_station/i.test(type)) return "交通";
  if (/store|shop|market|supermarket|clothing|shopping/i.test(type)) return "購物";
  if (/hospital|pharmacy|doctor|dentist|clinic/i.test(type)) return "醫療";
  if (/school|university|library/i.test(type)) return "教育";
  if (/movie|museum|park|tourist|entertainment|theater/i.test(type)) return "娛樂";
  return "其他";
}
