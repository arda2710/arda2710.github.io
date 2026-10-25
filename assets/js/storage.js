/* ============================================================
   storage.js — İlerlemenin tek kapısı (window.Store)
   ============================================================
   Rozet/quiz/XP durumu bugüne kadar 25'ten fazla yerden doğrudan
   localStorage'a yazılıyordu. Bulut senkronu (sync.js) tek bir
   yazma noktası olmadan güvenilir kurulamaz; bu modül o noktayı
   kurar ve her yazmayı dinleyicilere duyurur.

   localStorage TEK GERÇEK KAYNAKTIR. Bulut sadece kopya tutar,
   bu yüzden burada ağ, söz (promise) veya hata yolu yoktur —
   çağıranlar bugünkü gibi senkron çalışmaya devam eder.
   ============================================================ */

(function () {
  'use strict';

  /* Öğrenciye ait, kutudan kutuya taşınan anahtarlar (hesap senkronu bu
     listeyi taşır; eski yedek kodu, progress-backup.js, 2026-09-28'de kalktı).
     Ders anahtarları (rozet + quiz) burada YAZILMAZ: ders listesinin tek
     kaynağı assets/js/dersler.js, liste oradan türer (2026-10-19). Yeni ders
     için bu dosyaya dokunulmaz; buraya yalnız derse bağlı OLMAYAN yeni bir
     öğrenci anahtarı eklenir. */
  var DERS_DISI_ANAHTARLAR = [
    'fx_xp_v1', 'fx_claims_v1',
    // Cüzdan (2026-09-30, cuzdan.js): bakiye saklanmaz, bu kümelerden hesaplanır.
    'cuzdan_esya_v1', 'cuzdan_hafta_v1', 'cuzdan_kalkan_v1', 'cuzdan_takili_v1',
    'profile_v1',
    // Kaldığın yerden devam (2026-10-04, lesson-engine.js): ders başına adım + en ileri adım.
    'devam_v1'
  ];

  /* dersler.js her sayfada bu dosyadan ÖNCE yüklenir. Yüklenmemişse sessiz
     kalınmaz: ders anahtarları listede olmazsa rozetler senkrona gitmez ve
     hesap değişiminde (clearProgress) önceki çocuğun rozetleri silinmez.
     Eksik dersler.js'i bildiren TEK yer burası (2026-10-19 denetimi): her
     sayfada dersler.js'ten hemen sonra yüklenen betik. Konsola yazar ve
     çocuğa tek cümle gösterir (yoksa ders sayfası boş kalıyor, sekmeler ve
     albüm sessizce boş geliyordu). Paylaşılan modüller (sekmeler, albüm,
     yönetici, AI) window.Dersler yoksa ayrıca uyarmadan boş geçer. */
  var dersAnahtarlari = [];
  if (window.Dersler && typeof window.Dersler.ilerlemeAnahtarlari === 'function') {
    dersAnahtarlari = window.Dersler.ilerlemeAnahtarlari();
  } else {
    try {
      console.error('[storage] assets/js/dersler.js yüklenmemiş (storage.js\'ten önce gelmeli): ' +
        'rozet ve quiz anahtarları ilerleme listesinde yok, senkrona gitmez, hesap değişiminde silinmez.');
    } catch (e) { /* konsol yok */ }
    eksikUyarisi();
  }
  var PROGRESS_KEYS = dersAnahtarlari.concat(DERS_DISI_ANAHTARLAR);

  function eksikUyarisi() {
    function koy() {
      if (!document.body || document.getElementById('derslerEksik')) return;
      var d = document.createElement('div');
      d.id = 'derslerEksik';
      d.setAttribute('role', 'alert');
      d.textContent = 'Sayfa tam yüklenemedi. Sayfayı yenile; düzelmezse biraz sonra yeniden dene.';
      d.style.cssText = 'position:fixed; left:12px; right:12px; top:12px; z-index:2147483000;' +
        'padding:12px 16px; border-radius:12px; text-align:center;' +
        'background:var(--color-surface, #FFFFFF); color:var(--color-text, #3B2A1E);' +
        'border:2px solid var(--renk-kirmizi, #D6273A); box-shadow:0 6px 16px rgba(0,0,0,.18);' +
        'font:700 15px/1.4 Nunito, system-ui, sans-serif;';
      document.body.appendChild(d);
    }
    try {
      if (document.body) koy(); else document.addEventListener('DOMContentLoaded', koy);
    } catch (e) { /* belge yok (test ortamı) */ }
  }

  var listeners = [];

  function emit(key, value) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](key, value); } catch (e) { /* dinleyici hatası yazmayı bozmasın */ }
    }
  }

  function get(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? (fallback === undefined ? null : fallback) : v;
    } catch (e) { return fallback === undefined ? null : fallback; }
  }

  function set(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (e) { /* gizli sekme, kota */ }
    emit(key, String(value));
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* yok sayılır */ }
    emit(key, null);
  }

  function getJSON(key, fallback) {
    var raw = get(key, null);
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }

  function setJSON(key, value) {
    var raw;
    try { raw = JSON.stringify(value); } catch (e) { return; }
    set(key, raw);
  }

  /* Bilinen ilerleme anahtarlarının o anki hâli — buluta gönderilen
     ve yedek koduna paketlenen şey budur. */
  function snapshot() {
    var out = {};
    for (var i = 0; i < PROGRESS_KEYS.length; i++) {
      var v = get(PROGRESS_KEYS[i], null);
      if (v !== null) out[PROGRESS_KEYS[i]] = v;
    }
    return out;
  }

  function applySnapshot(data) {
    if (!data) return 0;
    var count = 0;
    for (var key in data) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      if (PROGRESS_KEYS.indexOf(key) === -1) continue;
      set(key, data[key]);
      count++;
    }
    return count;
  }

  /* Kutu değiştirirken çağrılır: sadece öğrenciye ait anahtarlar
     silinir, ses tercihi (fx_prefs_v1) gibi cihaza ait ayarlar kalır. */
  function clearProgress() {
    for (var i = 0; i < PROGRESS_KEYS.length; i++) remove(PROGRESS_KEYS[i]);
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i !== -1) listeners.splice(i, 1);
    };
  }

  window.Store = {
    PROGRESS_KEYS: PROGRESS_KEYS,
    get: get, set: set, remove: remove,
    getJSON: getJSON, setJSON: setJSON,
    snapshot: snapshot, applySnapshot: applySnapshot,
    clearProgress: clearProgress,
    subscribe: subscribe
  };
})();
