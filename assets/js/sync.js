/* ============================================================
   sync.js — Bulut ile yerel ilerlemeyi birleştirir (window.Sync)
   ============================================================
   Kural: hiçbir kazanım kaybolmaz. Aynı öğrenci iki cihazda
   ilerlemişse iki tarafın da kazandığı korunur; çakışmada "daha
   ilerlemiş olan" kazanır, "daha yeni yazan" değil. Zaman damgası
   yerine bu kuralı seçtik çünkü cihaz saatleri güvenilmez ve
   öğrenciye rozet kaybettirmek en kötü sonuç.
   ============================================================ */

(function () {
  'use strict';

  /* Store yüklüyse onun sözlüğü tek kaynaktır; aşağıdaki yedek yalnızca
     saf birleştirme testinin (test-merge.mjs, tarayıcısız) içindir. Ders
     anahtarları orada da elle yazılmaz, dersler.js'ten türer (2026-10-19). */
  var PROGRESS_KEYS = (window.Store && window.Store.PROGRESS_KEYS) ||
    (window.Dersler ? window.Dersler.ilerlemeAnahtarlari() : []).concat([
      'fx_xp_v1', 'fx_claims_v1',
      'cuzdan_esya_v1', 'cuzdan_hafta_v1', 'cuzdan_kalkan_v1', 'cuzdan_takili_v1',
      'profile_v1', 'devam_v1'
    ]);

  function parseObj(raw) {
    try { var v = JSON.parse(raw); return (v && typeof v === 'object') ? v : {}; }
    catch (e) { return {}; }
  }

  /* JSON tutan anahtarlar: buluttaki değer bozuksa (learner-sync eskiden
     4000 karakterde KESİYORDU, fx_claims_v1 Ders 1.6'dan sonra geçersiz JSON
     oluyordu — 2026-10-16 denetimi) cihaza yazılmaz; yerel varsa yerel
     kazanır, yerel yoksa hiç yazılmaz. */
  var JSON_ANAHTAR = ['fx_claims_v1', 'cuzdan_esya_v1', 'cuzdan_hafta_v1', 'cuzdan_kalkan_v1', 'devam_v1', 'profile_v1'];
  function gecerliJson(raw) {
    try { var v = JSON.parse(raw); return !!v && typeof v === 'object'; } catch (e) { return false; }
  }

  /* devam_v1: { <dersin XP öneki>: { adim, enIleri, t, ilerledi? }, ... }. Ders bazında:
     enIleri hiç küçülmez (geçilmiş kapı geri kapanmasın), "kaldığın yer"
     (adim) en son yazılan taraftan gelir. Eskiden bulut topluca kazanıyordu:
     yavaş ilk çekimde ya da çevrimdışı ilerlemede ders geri gidiyordu. */
  function devamBirlestir(local, remote) {
    var a = parseObj(local), b = parseObj(remote), out = {};
    var k, x, y;
    for (k in a) if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k];
    for (k in b) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) continue;
      x = out[k]; y = b[k];
      if (!x || typeof x !== 'object') { out[k] = y; continue; }
      if (!y || typeof y !== 'object') continue;
      var yeni = (y.t || 0) > (x.t || 0) ? y : x;
      var birlesik = {};
      for (var p in yeni) if (Object.prototype.hasOwnProperty.call(yeni, p)) birlesik[p] = yeni[p];
      birlesik.enIleri = Math.max(x.enIleri || 0, y.enIleri || 0, x.adim || 0, y.adim || 0);
      var il = Math.max(x.ilerledi || 0, y.ilerledi || 0);
      if (il) birlesik.ilerledi = il;
      out[k] = birlesik;
    }
    return JSON.stringify(out);
  }

  function mergeKey(key, local, remote) {
    if (remote !== undefined && JSON_ANAHTAR.indexOf(key) !== -1 && !gecerliJson(remote)) remote = undefined;
    if (local === undefined) return remote;
    if (remote === undefined) return local;
    if (key === 'devam_v1') return devamBirlestir(local, remote);

    if (key.indexOf('badge_lesson_') === 0) {
      return (local === 'earned' || remote === 'earned') ? 'earned' : local;
    }
    if (key.indexOf('quiz_lesson_') === 0) {
      return (local === '1' || remote === '1') ? '1' : local;
    }
    if (key === 'fx_xp_v1') {
      return String(Math.max(parseInt(local, 10) || 0, parseInt(remote, 10) || 0));
    }
    // Yalnız büyüyen kümeler: birleşim. Cüzdanın bakiyesi bunlardan
    // hesaplandığı için (cuzdan.js) harcama ne geri gelir ne çiftlenir.
    if (key === 'fx_claims_v1' || key === 'cuzdan_esya_v1' ||
        key === 'cuzdan_hafta_v1' || key === 'cuzdan_kalkan_v1') {
      var merged = parseObj(local), r = parseObj(remote);
      for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) merged[k] = r[k];
      return JSON.stringify(merged);
    }
    if (key === 'cuzdan_takili_v1') return remote;   // tercih: son yazan
    if (key === 'profile_v1') return remote; // profil öğrenciye bağlı, kutuya değil
    return remote;
  }

  function mergeProgress(local, remote) {
    local = local || {}; remote = remote || {};
    var out = {};
    for (var i = 0; i < PROGRESS_KEYS.length; i++) {
      var key = PROGRESS_KEYS[i];
      var value = mergeKey(key, local[key], remote[key]);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }

  // ---------- Gecikmeli gönderim ----------
  var token = null, pending = {}, timer = null, unsubscribe = null;
  /* Oturum nesli (2026-10-24): her start() ve stop() bir artırır. Yoldaki bir
     isteğin cevabı geldiğinde nesil değişmişse cevap artık kimsenin değil: ne
     ilerleme yazılır, ne sıraya geri konur, ne oturum kapatılır. Eskiden hesap
     değişiminden sonra gelen eski 401 YENİ oturumu kapatabiliyor, eski çocuğun
     değişiklikleri yeni çocuğun belirteciyle gidebiliyordu. Aynı öğrencinin
     belirteci yenilenince (belirteciDegistir) nesil DEĞİŞMEZ. */
  var nesil = 0;

  /* Sunucu cevabı iki şey taşıyabilir (2026-10-16):
     - token: süresi azalan belirtecin yenisi (kayan süre, learner-sync).
       learner.js oturuma yazar; çocuk ayda bir girse bile düşmez.
     - 401 belirtec-gecersiz: belirteç gerçekten bitmiş. Eskiden bu da "ağ
       yok" sayılıp sessizce yutuluyordu, ilerleme buluta hiç gitmiyordu.
       Artık learner.js'e haber verilir, o da giriş ekranını açıklamayla açar.
     Çağıran bu kancaları API.onToken / API.onExpired ile bağlar.
     gonderilen: isteğin gittiği belirteç. Bu arada belirteç değiştiyse
     (yönetici kendi şifresini değiştirdi) eski isteğin yenilediği belirteç
     yenisinin üstüne yazılmaz: o eski sürümle imzalı, artık geçersiz. */
  function cevabiIsle(res, gonderilen) {
    var guncel = gonderilen === token;   // belirteç aşağıda yenilenebilir: karar önce
    if (res && typeof res.token === 'string' && res.token && guncel) {
      token = res.token;
      if (typeof API.onToken === 'function') { try { API.onToken(res.token); } catch (e) {} }
    }
    /* Hesabın güncel yönetici bayrağı (2026-10-26, göç 0008: sahip bir hesabı yönetici yapar ya da yöneticilikten
       alır). learner.js oturuma yazar, başlıktaki Yönetici düğmesi yeniden giriş beklemeden gelir ya da gider. Yalnız
       bu oturumun cevabı; bayrağı vermeyen (eski) sunucuda hiçbir şey değişmez. Yetki değil. */
    if (res && typeof res.yonetici === 'boolean' && guncel && typeof API.onYonetici === 'function') {
      try { API.onYonetici(res.yonetici); } catch (e) {}
    }
    return res;
  }

  function bittiMi(err) {
    return !!(err && err.context && err.context.status === 401);
  }

  /* 401'in NEDENİ cevabın gövdesinde (2026-10-24, yönetici paneli): belirteç
     bitmiş (belirtec-gecersiz), hesap dondurulmuş (hesap-donduruldu) ya da
     silinmiş (hesap-yok). Giriş ekranı nedene göre konuşur (learner-ui
     renderLogin). Gövde okunamazsa ya da 1,5 sn'de gelmezse bugünkü gibi
     "oturum bitti" sayılır: çocuk hiçbir durumda girişli görünüp ilerlemesi
     buluta gitmeyen hâlde kalmaz. */
  function hataKodu(err) {
    var varsayilan = 'belirtec-gecersiz';
    var ctx = err && err.context;
    if (!ctx || typeof ctx.json !== 'function') return Promise.resolve(varsayilan);
    return new Promise(function (resolve) {
      var oldu = false;
      function ver(k) { if (!oldu) { oldu = true; resolve(k); } }
      setTimeout(function () { ver(varsayilan); }, 1500);
      try {
        Promise.resolve(ctx.json()).then(function (b) {
          ver(b && typeof b.error === 'string' && b.error ? b.error.slice(0, 40) : varsayilan);
        }, function () { ver(varsayilan); });
      } catch (e) { ver(varsayilan); }
    });
  }

  /* Oturum biter: senkron HEMEN durur (yeni istek gitmez), neden okununca
     learner.js'e haber verilir. */
  function bitti(err) {
    var cagir = API.onExpired;
    stop();
    hataKodu(err).then(function (kod) {
      if (typeof cagir === 'function') { try { cagir(kod); } catch (e) {} }
    });
  }

  /* Sunucunun YAZMADIĞI anahtarlar (2026-10-19): learner-sync izin listesinde
     olmayanı (yeni ders, _shared/dersler.ts üretilip fonksiyon yeniden
     dağıtılmadan yayınlanmış) ya da değer sınırını aşanı cevapta
     "reddedilen" diye döndürür. Eskiden istemci buna bakmıyordu: rozet
     buluta gitmiş sanılıyor, "Ben başkasıyım" uyarmadan çıkıyor ve hesap
     değişiminde (clearProgress) rozet kayboluyordu. Artık bekleyen sayılır
     (sonraki gönderimde yeniden denenir) ve konsola yazılır. */
  function reddedilenleriGeriKoy(res, changes) {
    var red = res && Array.isArray(res.reddedilen) ? res.reddedilen : [];
    if (!red.length || !token) return;
    for (var i = 0; i < red.length; i++) {
      var k = red[i];
      if (Object.prototype.hasOwnProperty.call(changes, k) && !(k in pending)) pending[k] = changes[k];
    }
    try { console.warn('[sync] sunucu bu anahtarları yazmadı (learner-sync izin listesi ya da değer sınırı): ' + red.join(', ')); } catch (e) {}
  }

  /* Yolda olan gönderim: "Ben başkasıyım" bunun bitmesini bekleyebilsin. */
  var yolda = 0;
  /* Duraklatma (2026-10-24 inceleme bulgusu): yönetici KENDİ şifresini
     değiştirirken ya da kendi oturumlarını kapatırken sunucu oturum sürümünü
     artırır. O arada eski belirteçle yolda olan bir gönderimin 401'i bu
     cihazın oturumunu kapatıyordu (yeni belirteç daha gelmeden; panel de
     kapanıyor, gösterilecek yeni şifre kayboluyordu). duraklat(): bekleyenler
     eski (henüz geçerli) belirteçle gönderilir, yoldakilerin bitmesi beklenir,
     sonra yeni gönderim olmaz; değişiklikler sırada birikir. surdur(): yeni
     belirteçle (belirteciDegistir) kaldığı yerden.
     durak bir SAYAÇ: iki işlem üst üste binerse (şifre sürerken "oturumları kapat"
     da basıldı) ilkinin surdur()'ü ikincisi sürerken senkronu açmasın. Yeni oturum
     (start/stop) sıfırlar. */
  var durak = 0, yoldakiler = [];
  function izle(soz) {
    yoldakiler.push(soz);
    function birak() { var i = yoldakiler.indexOf(soz); if (i !== -1) yoldakiler.splice(i, 1); }
    soz.then(birak, birak);
    return soz;
  }

  /* Döner: söz — true = bekleyen her şey buluta ulaştı. */
  function flush() {
    if (timer) { clearTimeout(timer); }
    timer = null;
    if (durak) return Promise.resolve(false);   // duraklatıldı: bekleyenler sırada kalır
    if (!token || !window.Cloud || !window.Cloud.enabled()) return Promise.resolve(false);
    var changes = pending; pending = {};
    if (!Object.keys(changes).length) return Promise.resolve(true);
    yolda++;
    var buNesil = nesil, gonderilen = token;
    return izle(window.Cloud.call('learner-sync', { token: gonderilen, changes: changes })
      .then(function (res) {
        yolda--;
        if (buNesil !== nesil) return false;   // bu arada oturum değişti
        cevabiIsle(res, gonderilen);
        reddedilenleriGeriKoy(res, changes);
        return Object.keys(pending).length === 0;
      })
      .catch(function (err) {
        yolda--;
        if (buNesil !== nesil) return false;
        /* Belirteç bitmişse yeniden denemenin anlamı yok; değişiklikler
           zaten localStorage'da (tek gerçek kaynak), yeniden girişte ilk
           çekim hepsini buluta taşır. İSTİSNA: istek giderken belirteç
           yenilendiyse (belirteciDegistir) bu 401 eski belirtecin cevabı:
           oturum kapanmaz, değişiklikler yenisiyle yeniden gider. */
        if (bittiMi(err) && gonderilen === token) { bitti(err); return false; }
        /* Ağ yoksa kayıp olmasın: değişiklikler sıraya geri konur,
           bir sonraki yazmada yeniden denenir. Ders akışı beklemez. */
        for (var k in changes) if (!(k in pending)) pending[k] = changes[k];
        if (bittiMi(err) && !timer) timer = setTimeout(flush, 1500);
        return false;
      }));
  }

  /* Döner: söz — yoldaki her gönderim (ilk çekim dahil) bitince çözülür; o andan
     surdur()'e kadar yeni gönderim yok. Senkron çalışmıyorsa hemen çözülür. */
  function duraklat() {
    var once = flush();   // bekleyenler, sürüm artmadan önce, eski belirteçle
    durak++;
    var hepsi = yoldakiler.concat([once, API.ready]).map(function (s) {
      return Promise.resolve(s).then(null, function () {});
    });
    return Promise.all(hepsi).then(function () { return true; });
  }
  function surdur() {
    if (!durak) return;
    durak--;
    if (durak) return;   // başka bir işlem hâlâ sürüyor
    if (token && Object.keys(pending).length && !timer) timer = setTimeout(flush, 1500);
  }

  /* Gönderilmemiş değişiklik var mı? ("Ben başkasıyım" uyarısı için.) */
  function bekleyenVar() { return Object.keys(pending).length > 0 || yolda > 0; }

  /* Sekme kapanırken 1,5 sn'lik gecikme dolmamış olabilir: bekleyenler
     keepalive ile gönderilir (sayfa kapansa da tarayıcı isteği bitirir).
     Gitmezse de kayıp yok — localStorage'da duruyor, sonraki açılışta ilk
     çekim hepsini buluta taşır; bu yalnızca başka cihaza geçen çocuk için. */
  function sonGonderim() {
    if (!token || !Object.keys(pending).length) return;
    var cfg = window.CLOUD_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey || typeof fetch !== 'function') return;
    try {
      fetch(cfg.url.replace(/\/$/, '') + '/functions/v1/learner-sync', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
        body: JSON.stringify({ token: token, changes: pending })
      }).catch(function () {});
      pending = {};
    } catch (e) { /* keepalive gövde sınırı (64 KB) ya da eski tarayıcı */ }
  }
  // test-merge.mjs sync.js'i tarayıcısız (vm) koşuyor: orada olay yok.
  if (typeof window.addEventListener === 'function') window.addEventListener('pagehide', sonGonderim);

  function start(activeToken) {
    nesil++;
    var buNesil = nesil;
    token = activeToken;
    durak = 0;   // önceki oturumun duraklatması yeni oturuma geçmez
    if (unsubscribe) unsubscribe();
    unsubscribe = window.Store.subscribe(function (key, value) {
      if (PROGRESS_KEYS.indexOf(key) === -1) return;
      pending[key] = value;
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, 1500);
    });
    /* İlk açılışta bulutu çek ve birleştir.
       Bu istek bir SÖZ döndürür ve Sync.ready'de de durur; çağıran
       (learner.js) ilerlemenin cihaza inmesini bekleyebilsin diye.
       Arda'nın 2026-09-21 bulgusu tam buradaydı: giriş çözülür çözülmez
       sayfa yenileniyordu, bu istek daha yoldaydı ve çocuk kendi
       hesabını XP'siz, rozetsiz görüyordu (bkz. test-learner.mjs
       "Hesaplar arasi gezinme"). */
    var ilkCekim = Promise.resolve(false);
    if (window.Cloud && window.Cloud.enabled()) {
      ilkCekim = window.Cloud.call('learner-sync', { token: activeToken, changes: {} })
        .then(function (res) {
          /* Oturum bu arada kapandıysa (Ben başkasıyım, süre) ya da başka
             öğrenci girdiyse bu ilerleme artık bu cihazın çalışma alanına
             yazılmaz. */
          if (buNesil !== nesil) return false;
          cevabiIsle(res, activeToken);
          var merged = mergeProgress(window.Store.snapshot(), (res && res.progress) || {});
          window.Store.applySnapshot(merged);
          return true;
        })
        .catch(function (err) {
          if (buNesil === nesil && bittiMi(err) && token === activeToken) bitti(err);
          return false;   /* çevrimdışı: yerel veriyle devam */
        });
    }
    API.ready = ilkCekim;
    return ilkCekim;
  }

  function stop() {
    nesil++;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    if (timer) { clearTimeout(timer); timer = null; }
    token = null; pending = {}; durak = 0;
  }

  /* Aynı öğrencinin YENİ belirteci (2026-10-24): yönetici kendi şifresini
     değiştirince ya da öbür cihazlardaki oturumlarını kapatınca sunucu bu
     cihaza yenisini verir, eskisi artık geçersiz (oturum sürümü). Senkron
     durmadan yenisiyle sürer; nesil değişmez, öğrenci aynı. Senkron
     çalışmıyorsa (hesapsız mod, oturum kapalı) dokunulmaz. */
  function belirteciDegistir(t) {
    if (!token || typeof t !== 'string' || !t) return false;
    token = t;
    return true;
  }

  /* ready: son start()'in ilk çekimi. Hiç başlatılmadıysa çözülmüş
     bir söz — bekleyen taraf hesapsız modda da takılı kalmasın. */
  var API = {
    mergeProgress: mergeProgress, start: start, stop: stop, ready: Promise.resolve(false),
    flush: flush, bekleyenVar: bekleyenVar, belirteciDegistir: belirteciDegistir,
    duraklat: duraklat, surdur: surdur,
    onToken: null, onExpired: null, onYonetici: null
  };
  window.Sync = API;
})();
