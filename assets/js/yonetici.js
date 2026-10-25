/* ============================================================
   YÖNETİCİ — hesap yönetimi + site ayrıcalıkları
   ============================================================
   2026-09-30 Arda: "ardaozirmak benim hesabım, ona admin panel gibi bir
   şey: sınırsız para, dersler sınırsız açık." (2026-10-06: mağaza ve Altın
   kalktı, "Sınırsız Altın" anahtarı da onlarla gitti.)
   2026-10-24 Arda: "admin hesabını bir panel olsun kullanıcı adını girince
   diğer hesabı köklü silinmesi hesabın dondurulması hesabın şifre değişimi
   gibi admin ayarları ekle". Plan ve sözleşme:
   docs/superpowers/plans/2026-10-24-yonetici-paneli.md (§4 learner-admin, §5).

   İKİ SEKME
     Hesaplar (varsayılan): hesap ara, aç, yönet. Şifre kapısı var (Arda'nın
       kararı: ortak okul bilgisayarında açık kalmış oturumdan bir çocuk hesap
       silemesin). Şifreyle açılan yönetici oturumu 30 dakika ve SEKMEYE ait
       (sessionStorage 'yonetici_oturum_v1'); learner.js öğrenci oturumu
       bitince, "Ben başkasıyım"da ve yeni girişte siler.
     Site: "Tüm kilitler açık" + "Derse git" (şifresiz, cihaz tercihi).

   GÜVEN
     Düğmenin görünmesi YETKİ DEĞİLDİR. Kim görür: oturumdaki learner.yonetici
     (sunucunun verdiği bayrak) ya da kullanıcı adı ADMIN listesinde (bayrak
     gelmeden açılmış eski oturumlar için). Her hesap işleminin yetkisini
     learner-admin Edge Function verir. Site sekmesindeki ayrıcalıklar zaten
     çocuğun devtools ile yapabileceğinden fazlası değil (kilitler tarayıcıda
     hesaplanıyor), sunucuya hiçbir şey açmaz.
     Sunucudan gelen her metin (görünen ad, kullanıcı adı, not) esc() ya da
     textContent ile yazılır: görünen adı çocuk yazıyor.
     Şifre değiştir YALNIZ ELLE: kişinin kendi seçtiği şifre yazılır (Arda,
     2026-10-24: "bu kişilerin kendi şifresini kendisi koyacaktı"; rastgele
     üretme yok). Yazılan şifre hiçbir depoya yazılmaz, başarıdan sonra
     ekranda yeniden gösterilmez; form pencere kapanınca, hesaptan çıkınca,
     Kilitle'ye basınca ve yönetici oturumu bitince DOM'dan silinir.

   Kancalar:
     fx.js         buildHud        → Yonetici.hesap() ise başlığa düğme
     lesson-engine gateFor         → 'kilit' açıkken adım kapıları açık
     lesson-page   sekmeleriBoya   → 'kilit' açıkken tüm ders sekmeleri açık
     learner-ui    kapı açılırken  → Yonetici.kapat() (kapı panelin altında kalmasın)
   ============================================================ */
(function () {
  'use strict';
  var ADMIN = ['ardaozirmak'];
  var TERCIH = 'yonetici_v1';
  var OTURUM = 'yonetici_oturum_v1';
  var UC = 'learner-admin';
  var OTUZ_DK = 30 * 60 * 1000;
  var OZELLIK = [
    ['kilit', 'Tüm kilitler açık', 'Ders sekmeleri ve adım kapıları açık; istediğin adıma atla.']
  ];
  /* "Derse git" listesi ve "son ders" adı ders listesinin tek kaynağından
     (dersler.js, 2026-10-19): ders buraya ayrıca yazılmaz. */
  function dersler() { return window.Dersler ? window.Dersler.LISTE : []; }

  // ---------- kim ----------
  function ogrenci() {
    try {
      var L = window.Learner;
      return (L && L.isActive()) ? (L.current() || {}) : null;
    } catch (e) { return null; }
  }
  function benimAdim() {
    var l = ogrenci();
    return l ? String(l.username || '').toLowerCase() : '';
  }
  function hesap() {
    var l = ogrenci();
    if (!l) return false;
    if (l.yonetici === true) return true;
    return ADMIN.indexOf(String(l.username || '').toLowerCase()) !== -1;
  }
  function tercih() {
    try { var v = JSON.parse(localStorage.getItem(TERCIH) || '{}'); return (v && typeof v === 'object') ? v : {}; } catch (e) { return {}; }
  }
  /* Varsayılan AÇIK: hesap yöneticiyse ilk girişte her şey açık gelir. */
  function aktif(ad) { return hesap() && tercih()[ad] !== false; }

  function ayarla(ad, acik) {
    var t = tercih(); t[ad] = !!acik;
    try { localStorage.setItem(TERCIH, JSON.stringify(t)); } catch (e) {}
  }

  // ---------- yardımcılar ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function sahip(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function birlestir(a, b) {
    var o = {}, k;
    for (k in a) if (sahip(a, k)) o[k] = a[k];
    for (k in b) if (sahip(b, k)) o[k] = b[k];
    return o;
  }
  function basHarf(ad) {
    var ch = String(ad || '?').trim().charAt(0);
    return ch ? ch.toLocaleUpperCase('tr') : '?';
  }
  /* Avatar rengi kullanıcı adından: beş logo rengi sırayla (malzeme çipleri gibi).
     Aynı hesap her yerde aynı renkte. */
  function renkNo(ad) {
    var h = 0, s = String(ad || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 5;
  }

  var IKON = {
    kalkan: '<path d="M12 2.5 19.5 5.5V11.5C19.5 16.2 16.4 19.8 12 21.5 7.6 19.8 4.5 16.2 4.5 11.5V5.5Z"/><path d="m9 12 2 2 4-4"/>',
    kilit: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    acikKilit: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
    ara: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    ileri: '<path d="m9 6 6 6-6 6"/>',
    geri: '<path d="M19 12H5"/><path d="m11 18-6-6 6-6"/>',
    kar: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9.5 3.8 2.5 2 2.5-2M9.5 20.2l2.5-2 2.5 2"/>',
    gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    anahtar: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M14.5 8.5l2 2"/>',
    cikis: '<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><path d="m16 16 4-4-4-4"/><path d="M20 12H9"/>',
    cop: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    kayit: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'
  };
  function svg(ad, sinif) {
    return '<svg' + (sinif ? ' class="' + sinif + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + IKON[ad] + '</svg>';
  }

  // ---------- zaman ----------
  var AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  /* Sayı ile birimi arasında bölünmeyen boşluk: dar kutuda "12" bir satırda, "dk"
     ötekinde kalıyordu (360 px ekran görüntüsü). */
  var BB = ' ';
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  /* Sunucunun zamanı ISO metin ya da sayı (saniye/ms) olabilir; okunamazsa null. */
  function zamanMs(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? (v < 1e12 ? v * 1000 : v) : null;
    var s = String(v);
    if (/^\d+$/.test(s)) { var n = Number(s); return n < 1e12 ? n * 1000 : n; }
    var t = Date.parse(s);
    return isNaN(t) ? null : t;
  }
  function goreli(v) {
    var t = zamanMs(v);
    if (t === null) return 'görülmedi';
    var sn = Math.max(0, (Date.now() - t) / 1000);
    if (sn < 60) return 'az önce';
    var dk = Math.floor(sn / 60); if (dk < 60) return dk + BB + 'dk önce';
    var sa = Math.floor(dk / 60); if (sa < 24) return sa + BB + 'saat önce';
    var gun = Math.floor(sa / 24); if (gun < 30) return gun + BB + 'gün önce';
    var ay = Math.floor(gun / 30); if (ay < 12) return ay + BB + 'ay önce';
    return Math.floor(gun / 365) + BB + 'yıl önce';
  }
  function tarih(v) {
    var t = zamanMs(v);
    if (t === null) return '—';
    var d = new Date(t);
    return d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear();
  }
  function tarihSaat(v) {
    var t = zamanMs(v);
    if (t === null) return '';
    var d = new Date(t), bu = new Date().getFullYear();
    return d.getDate() + ' ' + AYLAR[d.getMonth()] + (d.getFullYear() !== bu ? ' ' + d.getFullYear() : '') +
      ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes());
  }

  // ---------- yönetici oturumu (sekmeye ait) ----------
  /* { yb, bitis (ms), username }. Kullanıcı adı oturumdakiyle aynı değilse ya
     da süresi geçtiyse yok sayılır ve silinir. sessionStorage okunamıyorsa
     (engelli depo) yalnız bellekte durur: sayfa yenilenince biter.
     bitis YEREL saatle tutulur (2026-10-24 inceleme bulgusu): sunucunun mutlak
     bitis'i cihaz saatiyle karşılaştırılınca, saati 30 dakikadan fazla ileri
     olan cihazda panel hiç açılmıyordu (doğru şifreden hemen sonra "Süre
     doldu"). Şifreyle açılış = alındığı an + 30 dk (yb yenilenmez, ömrü sabit);
     kendi şifresi/oturumları değişince gelen yeni yb'nin ömrü eskisininki
     (sunucu korur), yerel bitiş de korunur. Süreyi sunucu bilir: yerel bitiş
     biraz geç kalırsa sunucu 401 yonetici-oturumu-bitti der, kapı yine açılır. */
  var bellek = null, depoYok = false;
  function oturumOku() {
    var o = null, ham = null;
    if (!depoYok) {
      try { ham = sessionStorage.getItem(OTURUM); } catch (e) { depoYok = true; }
    }
    if (depoYok) o = bellek;
    else { try { o = JSON.parse(ham || 'null'); } catch (e) { o = null; } }
    if (!o || typeof o.yb !== 'string' || !o.yb || typeof o.bitis !== 'number') return null;
    var ben = benimAdim();
    if (!ben || o.username !== ben || o.bitis <= Date.now()) { oturumSil(); return null; }
    return o;
  }
  function oturumYaz(yb, bitis) {
    var o = { yb: yb, bitis: bitis, username: benimAdim() };
    bellek = o;
    if (!depoYok) { try { sessionStorage.setItem(OTURUM, JSON.stringify(o)); } catch (e) { depoYok = true; } }
  }
  function oturumSil() {
    bellek = null;
    try { sessionStorage.removeItem(OTURUM); } catch (e) { /* engelli depo */ }
  }

  // ---------- sunucu ----------
  var MESAJ = {
    'ag': 'Sunucuya ulaşılamadı. İnterneti kontrol edip tekrar dene.',
    'bulut-kapali': 'Bulut kapalı. Yönetici işlemleri için internet gerekli.',
    'eksik-giris': 'Şifreni yaz.',
    'hatali-sifre': 'Şifre yanlış.',
    'cok-deneme': 'Çok fazla yanlış deneme. Biraz sonra tekrar dene.',
    'yetkisiz': 'Bu hesabın yönetici yetkisi yok.',
    'yonetici-oturumu-bitti': 'Yönetici oturumun bitti. Şifreni yeniden yaz.',
    'bulunamadi': 'Bu kullanıcı adıyla hesap yok.',
    'korumali': 'Yönetici hesabı korumalı.',
    'onay-uyusmuyor': 'Yazdığın kullanıcı adı tutmuyor.',
    'sifre-gecersiz': 'Şifre en az 4 karakter olmalı.',
    'islem-basarisiz': 'İşlem yapılamadı. Tekrar dene.',
    'gecersiz-islem': 'Sunucu bu işlemi tanımadı. Sunucu güncel olmayabilir.',
    'belirtec-gecersiz': 'Oturumun bitmiş. Yeniden giriş yap.',
    'hesap-yok': 'Bu hesap artık yok.',
    'hesap-donduruldu': 'Bu hesap donduruldu.',
    'bilinmiyor': 'Bir şeyler ters gitti. Tekrar dene.'
  };
  /* Kendi öğrenci oturumu geçersizse (giris işleminde) panel kapanır ve oturum
     nedeniyle biter: giriş ekranı bunu söyler (learner.js expire). */
  var OTURUMU_BITIREN = { 'belirtec-gecersiz': 1, 'hesap-yok': 1, 'hesap-donduruldu': 1 };
  var SABIR = 'Sunucu uyanıyor, birkaç saniye sürebilir…';

  function hataCoz(err) {
    if (err && typeof err.kod === 'string') return Promise.resolve(err);
    if (err && err.message === 'bulut-kapali') return Promise.resolve({ kod: 'bulut-kapali' });
    var ctx = err && err.context;
    if (ctx && typeof ctx.json === 'function') {
      return Promise.resolve().then(function () { return ctx.json(); }).then(function (b) {
        return {
          kod: (b && typeof b.error === 'string' && b.error) ? b.error : 'bilinmiyor',
          mesaj: (b && typeof b.message === 'string') ? b.message : ''
        };
      }, function () { return { kod: 'bilinmiyor' }; });
    }
    /* Sunucuya HİÇ ulaşılamadı (ağ yok ya da uç dağıtılmamış: CORS'ta ölür),
       learner-ui reasonFromError ile aynı ayrım. */
    var ag = !!err && (err.name === 'FunctionsFetchError' ||
      /failed to (send|fetch)|networkerror|load failed/i.test(String(err.message || '')));
    try { console.error('[yonetici] ' + (ag ? 'sunucuya ulaşılamadı' : 'beklenmeyen hata') + ':', err); } catch (e) {}
    return Promise.resolve({ kod: ag ? 'ag' : 'bilinmiyor' });
  }
  function kodu(h) { return (h && typeof h.kod === 'string') ? h : { kod: 'bilinmiyor' }; }
  /* Sunucu bir message verdiyse o (kural sunucuda yazılı, iki metin tutulmasın;
     learner-ui ile aynı ilke), yoksa koddan. */
  function metin(h) {
    h = kodu(h);
    if (h.mesaj && h.kod !== 'yonetici-oturumu-bitti') return h.mesaj;
    return sahip(MESAJ, h.kod) ? MESAJ[h.kod] : MESAJ.bilinmiyor;
  }

  function cagir(islem, govde) {
    if (!window.Cloud || typeof window.Cloud.enabled !== 'function' || !window.Cloud.enabled()) {
      return Promise.reject({ kod: 'bulut-kapali' });
    }
    var soz;
    try { soz = Promise.resolve(window.Cloud.call(UC, birlestir({ islem: islem }, govde || {}))); }
    catch (e) { soz = Promise.reject(e); }
    return soz.then(function (res) {
      return (res && typeof res === 'object') ? res : {};
    }, function (err) {
      return hataCoz(err).then(function (h) { throw h; });
    });
  }
  /* Yönetici işlemi: belirteç oturumdan. Oturum yoksa sunucuya gitmeden "bitti". */
  function yonCagir(islem, govde) {
    var o = oturumOku();
    if (!o) return Promise.reject({ kod: 'yonetici-oturumu-bitti' });
    return cagir(islem, birlestir(govde || {}, { yb: o.yb }));
  }
  /* Kendi hesabında şifre / oturum işlemi: sunucu bu cihaza yeni öğrenci
     belirteci ve yeni yb verir (eskiler geçersiz). Öğrenci belirteci panel
     kapansa da yazılır. yb yalnız bu sekmenin yönetici oturumu hâlâ açıksa
     (arada Kilitle'ye basılmadıysa) ve yerel bitişi korunarak yazılır. */
  function yeniBelirtecler(res) {
    var o = oturumOku();
    if (res && typeof res.token === 'string' && res.token && window.Learner &&
        typeof window.Learner.belirteciGuncelle === 'function') window.Learner.belirteciGuncelle(res.token);
    if (o && res && typeof res.yb === 'string' && res.yb) { oturumYaz(res.yb, o.bitis); zamanlayici(); }
  }

  // ---------- başlık düğmesi ----------
  function dugme() {
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'yoneticiBtn'; b.className = 'yonetici-btn';
    b.setAttribute('aria-label', 'Yönetici paneli');
    b.title = 'Yönetici paneli';
    b.innerHTML = svg('kalkan');
    b.addEventListener('click', function (e) { e.stopPropagation(); ac(); });
    return b;
  }

  // ---------- panel iskeleti ----------
  var kok = null, pen = null, onceki = null, sekme = 'hesap';
  var gorunum = 'liste', secili = null, listeYuklendi = false;
  var araZaman = null, araNo = 0, kartNo = 0, kayitNo = 0;
  var sayac = null, sonZaman = null;
  /* Şifre kapısı araya girince (süre doldu) bitince ne yapılacak: yükleme ise
     kendiliğinden yeniden denenir; yıkıcı işlem ise TEKRARLANMAZ, yazılanlar
     yerinde durur, yönetici yeniden basar. */
  var devam = null;

  function q(s) { return kok ? kok.querySelector(s) : null; }
  /* Panel SESSİZ (Kurallar: gezinmeye ses konmaz). fx.js her <button>
     tıklamasında 'tap' çalıyor; data-fx-silent onu bu düğmelerde kapatır (dalgası
     da çizilmez, zaten panelin altında, z 9000 < 9250). Her çizimden sonra çağrılır. */
  function sustur() {
    if (!kok) return;
    [].forEach.call(kok.querySelectorAll('button:not([data-fx-silent])'), function (b) { b.setAttribute('data-fx-silent', ''); });
  }

  function rozetHtml() {
    return '<span class="yon-rozet" aria-hidden="true">' +
      (window.Ikon && typeof window.Ikon.kalkan === 'function' ? window.Ikon.kalkan(40) : svg('kalkan')) + '</span>';
  }

  function kur() {
    kok = document.createElement('div');
    kok.id = 'yonetici'; kok.className = 'yonetici'; kok.hidden = true;
    kok.innerHTML =
      '<div class="yon-pencere" role="dialog" aria-modal="true" aria-labelledby="yonBaslik">' +
        '<div class="yon-baslik">' + rozetHtml() +
          '<div class="yon-kim"><h2 id="yonBaslik">Yönetici</h2><span class="yon-ben"></span></div>' +
          '<button type="button" class="yon-kapat" aria-label="Kapat">×</button>' +
        '</div>' +
        '<div class="yon-sekmeler" role="tablist" aria-label="Yönetici bölümleri">' +
          '<button type="button" role="tab" class="yon-sekme" id="yonSekmeHesap" data-sekme="hesap" aria-controls="yonPanoHesap">Hesaplar</button>' +
          '<button type="button" role="tab" class="yon-sekme" id="yonSekmeSite" data-sekme="site" aria-controls="yonPanoSite">Site</button>' +
        '</div>' +
        '<div class="yon-govde">' +
          '<section class="yon-pano" id="yonPanoHesap" role="tabpanel" aria-labelledby="yonSekmeHesap">' +
            '<div class="yon-kapi-yer" hidden></div>' +
            '<div class="yon-hesaplar" hidden>' +
              '<div class="yon-ust">' +
                '<span class="yon-sure" title="Yönetici oturumunun kalan süresi">' + svg('saat') + '<span class="yon-sure-yazi"></span></span>' +
                '<button type="button" class="yon-btn ikincil kucuk" data-is="kilitle">' + svg('kilit') + 'Kilitle</button>' +
              '</div>' +
              '<div class="yon-liste-gorunum">' +
                '<div class="yon-ara">' + svg('ara') +
                  '<input type="search" id="yonAra" class="yon-girdi" placeholder="Kullanıcı adı ya da ad" aria-label="Hesap ara" ' +
                    'maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false">' +
                '</div>' +
                '<h3 class="yon-alt yon-liste-baslik">En yeni hesaplar</h3>' +
                '<p class="yon-durum" data-durum="liste" role="status" aria-live="polite"></p>' +
                '<ul class="yon-liste" aria-label="Hesaplar"></ul>' +
                '<details class="yon-kayit-kutu">' +
                  '<summary>' + svg('kayit') + 'İşlem kaydı' + svg('ileri', 'yon-ok') + '</summary>' +
                  '<p class="yon-durum" data-durum="kayit" role="status" aria-live="polite"></p>' +
                  '<ol class="yon-kayit-liste"></ol>' +
                '</details>' +
              '</div>' +
              '<div class="yon-kart-gorunum" hidden></div>' +
            '</div>' +
          '</section>' +
          '<section class="yon-pano" id="yonPanoSite" role="tabpanel" aria-labelledby="yonSekmeSite" hidden></section>' +
        '</div>' +
      '</div>';
    pen = kok.querySelector('.yon-pencere');

    kok.addEventListener('click', tikla);
    kok.addEventListener('submit', function (e) {
      if (e.target.closest('.yon-kapi')) { e.preventDefault(); giris(); }
    });
    kok.addEventListener('input', function (e) {
      if (e.target.id === 'yonAra') { clearTimeout(araZaman); araZaman = setTimeout(function () { ara(e.target.value); }, 300); }
      else if (e.target.id === 'yonSilOnay') silOnayTazele();
    });
    kok.addEventListener('keydown', function (e) {
      if (e.target.id === 'yonAra' && e.key === 'Enter') { e.preventDefault(); clearTimeout(araZaman); ara(e.target.value); }
      else if (e.target.id === 'yonSilOnay' && e.key === 'Enter') { e.preventDefault(); var s = q('[data-is="sil"]'); if (s && !s.disabled) sil(s); }
      else if (e.target.id === 'yonDondurNot' && e.key === 'Enter') { e.preventDefault(); var d = q('[data-is="dondur"]'); if (d && !d.disabled) dondur(d); }
      else if (e.target.id === 'yonYeniSifre' && e.key === 'Enter') { e.preventDefault(); var b = q('[data-is="sifre"]'); if (b && !b.disabled) sifreDegistir(b); }
      else if (e.target.getAttribute('role') === 'tab') sekmeTusu(e);
    });
    kok.addEventListener('change', function (e) {
      var k = e.target.closest('[data-ozellik]');
      if (!k) return;
      ayarla(k.dataset.ozellik, k.checked);
      // Kilitler motorun ve sekmelerin açılış durumuna gömülü; yeniden
      // yüklemek her modülü tek hamlede tutarlı yapar (learner.js'teki
      // switchBox gerekçesiyle aynı).
      setTimeout(function () { location.reload(); }, 180);
    });
    // 'toggle' kabarcıklanmaz: doğrudan bağlanır.
    q('.yon-kayit-kutu').addEventListener('toggle', function () { if (this.open) kayitYukle(); });
    sustur();
    document.body.appendChild(kok);
  }

  /* Bir işlem sürüyor mu (düğme "Bekle…", aria-busy)? Sürerken zemine tıklama ve
     Esc paneli KAPATMAZ (2026-10-24 inceleme bulgusu): sunucu 14 sn'ye kadar
     bekletebiliyor, kazara kapanınca sonuç hiç gösterilmiyordu, yönetici işlemin
     olup olmadığını bilmiyordu. × düğmesi bilerek basıldığı için yine kapatır. */
  function mesgul() { return !!(kok && kok.querySelector('[aria-busy="true"]')); }

  function tikla(e) {
    if (e.target === kok) { if (!mesgul()) kapat(); return; }
    var t = e.target.closest('button');
    if (!t || !kok.contains(t)) return;
    if (t.classList.contains('yon-kapat')) { kapat(); return; }
    if (t.hasAttribute('data-sekme')) { sekmeSec(t.getAttribute('data-sekme'), true); return; }
    if (t.hasAttribute('data-goz')) { gozDegistir(t); return; }
    if (t.classList.contains('yon-hesap')) { kartAc(t.getAttribute('data-ad')); return; }
    var is = t.getAttribute('data-is');
    if (!is || t.disabled) return;
    switch (is) {
      case 'kilitle': kilitle(); break;
      case 'geri': listeyeDon(); break;
      case 'ac-dondur': case 'ac-sifre': case 'ac-oturum': alanAc(is.slice(3), t); break;
      case 'vazgec': alanKapat(true); break;
      case 'dondur': dondur(t); break;
      case 'coz': coz(t); break;
      case 'sifre': sifreDegistir(t); break;
      case 'kilit-ac': kilitAc(t); break;
      case 'oturum-kapat': oturumKapat(t); break;
      case 'sil': sil(t); break;
    }
  }

  function gozDegistir(b) {
    var input = q('#' + b.getAttribute('data-goz'));
    if (!input) return;
    var gizli = input.type === 'password';
    input.type = gizli ? 'text' : 'password';
    b.setAttribute('aria-label', gizli ? 'Şifreyi gizle' : 'Şifreyi göster');
    b.setAttribute('aria-pressed', gizli ? 'true' : 'false');
    input.focus();
  }

  /* Durum satırı: alan = 'kapi' | 'liste' | 'kart' | 'kayit'; tur = 'hata' | 'tamam' | ''. */
  function durumYaz(alan, yazi, tur) {
    var el = q('[data-durum="' + alan + '"]');
    if (!el) return;
    el.textContent = yazi || '';
    el.classList.toggle('hata', tur === 'hata' && !!yazi);
    el.classList.toggle('tamam', tur === 'tamam' && !!yazi);
    if (yazi) gorunurYap(el);
  }
  /* Sonuç satırı işlem düğmelerinin ALTINDA: uzun kartta basılan düğme görünümün
     dibindeyse cevap görünmeden kalıyordu (ekran görüntüsünde görüldü). Panelin
     gövdesi gerektiği kadar kaydırılır; sayfanın kendisi kilitli, ona dokunulmaz. */
  function gorunurYap(el) {
    var g = q('.yon-govde');
    if (!g || !kok || kok.hidden || !el.getClientRects().length || !g.contains(el)) return;
    var gr = g.getBoundingClientRect(), er = el.getBoundingClientRect();
    if (er.bottom > gr.bottom) g.scrollTop += er.bottom - gr.bottom + 12;
    else if (er.top < gr.top) g.scrollTop -= gr.top - er.top + 12;
  }
  function durumMetni(alan) { var el = q('[data-durum="' + alan + '"]'); return el ? el.textContent : ''; }

  /* Bekleme: Edge Function 300 ms – 14 sn sürebiliyor (learner-ui sabirNotu
     deseni). Düğme "Bekle…" olur, 3,5 sn sonra durum satırı nedenini söyler. */
  function bekle(btn, evet, alan) {
    if (!btn) return;
    if (evet) {
      if (btn._etiket == null) btn._etiket = btn.innerHTML;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = 'Bekle…';
      clearTimeout(btn._sabir);
      btn._sabir = setTimeout(function () { if (btn.isConnected && btn.disabled) durumYaz(alan, SABIR); }, 3500);
    } else {
      clearTimeout(btn._sabir);
      if (btn._etiket != null) { btn.innerHTML = btn._etiket; btn._etiket = null; }
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      if (durumMetni(alan) === SABIR) durumYaz(alan, '');
    }
  }

  // ---------- sekmeler ----------
  function sekmeSec(ad, odakla) {
    sekme = ad === 'site' ? 'site' : 'hesap';
    [].forEach.call(kok.querySelectorAll('[role="tab"]'), function (t) {
      var secik = t.getAttribute('data-sekme') === sekme;
      t.setAttribute('aria-selected', secik ? 'true' : 'false');
      t.tabIndex = secik ? 0 : -1;
    });
    q('#yonPanoHesap').hidden = sekme !== 'hesap';
    q('#yonPanoSite').hidden = sekme !== 'site';
    if (sekme === 'site') siteCiz(); else hesapCiz();
    if (odakla) { var s = q('[role="tab"][aria-selected="true"]'); if (s) s.focus(); }
  }
  /* Sekme şeridi klavyede: oklar, Home/End (ARIA sekme deseni). */
  function sekmeTusu(e) {
    var sira = ['hesap', 'site'], i = sira.indexOf(sekme), yeni = null;
    if (e.key === 'ArrowRight') yeni = sira[(i + 1) % sira.length];
    else if (e.key === 'ArrowLeft') yeni = sira[(i + sira.length - 1) % sira.length];
    else if (e.key === 'Home') yeni = sira[0];
    else if (e.key === 'End') yeni = sira[sira.length - 1];
    if (yeni === null) return;
    e.preventDefault();
    sekmeSec(yeni, true);
  }

  function siteCiz() {
    var t = tercih();
    var anahtarlar = OZELLIK.map(function (o) {
      var on = t[o[0]] !== false;
      return '<label class="yon-satir"><span class="yon-metin"><b>' + o[1] + '</b><small>' + o[2] + '</small></span>' +
        '<input type="checkbox" role="switch" data-ozellik="' + o[0] + '"' + (on ? ' checked' : '') + '>' +
        '<span class="yon-anahtar" aria-hidden="true"></span></label>';
    }).join('');
    var dersBaglantilari = dersler().map(function (d) {
      return '<a class="yon-ders" href="' + esc(d.sayfa) + '">Ders ' + esc(d.no) + '</a>';
    }).join('');
    q('#yonPanoSite').innerHTML =
      '<div class="yon-grup">' + anahtarlar + '</div>' +
      '<p class="yon-not">Değişiklik sayfa yenilenince her yere yansır. Şifre istemez, yalnız bu cihazda geçerli.</p>' +
      '<h3 class="yon-alt">Derse git</h3><div class="yon-dersler">' + dersBaglantilari + '</div>';
    sustur();
  }

  // ---------- şifre kapısı ----------
  function kapiHtml() {
    return '<form class="yon-kapi" novalidate>' +
      '<span class="yon-kapi-ikon" aria-hidden="true">' + svg('kilit') + '</span>' +
      '<h3 class="yon-kapi-baslik">Yönetici işlemleri için şifreni yaz</h3>' +
      '<p class="yon-kapi-not"></p>' +
      '<p class="yon-durum" data-durum="kapi" role="alert"></p>' +
      '<label class="yon-etiket-ad" for="yonSifre">Şifren</label>' +
      '<div class="yon-sifre">' +
        '<input type="password" id="yonSifre" class="yon-girdi" maxlength="72" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="yon-goz" data-goz="yonSifre" aria-label="Şifreyi göster" aria-pressed="false">👁</button>' +
      '</div>' +
      '<button type="submit" class="yon-btn ana genis" data-is="giris">' + svg('acikKilit') + 'Aç</button>' +
    '</form>';
  }
  function kapiGoster(neden) {
    var yer = q('.yon-kapi-yer');
    q('.yon-hesaplar').hidden = true;
    if (!yer.firstChild) { yer.innerHTML = kapiHtml(); sustur(); }
    q('.yon-kapi-not').textContent = neden === 'bitti'
      ? 'Süre doldu. Şifreni yazınca kaldığın yerden devam edersin.'
      : 'Panel 30 dakika açık kalır.';
    durumYaz('kapi', '');
    var inp = q('#yonSifre'), goz = q('.yon-kapi .yon-goz');
    inp.value = ''; inp.type = 'password';
    goz.setAttribute('aria-label', 'Şifreyi göster'); goz.setAttribute('aria-pressed', 'false');
    var dugmeA = q('[data-is="giris"]'); if (dugmeA) bekle(dugmeA, false, 'kapi');
    yer.hidden = false;
    clearInterval(sayac); clearTimeout(sonZaman);
    if (!kok.hidden && sekme === 'hesap') { try { inp.focus(); } catch (e) {} }
  }
  function kapiGizle() {
    q('.yon-kapi-yer').hidden = true;
    q('.yon-hesaplar').hidden = false;
  }
  /* Sunucu (ya da saat) "yönetici oturumu bitti" dedi: kapı açılır, panelin
     içi OLDUĞU GİBİ kalır (yazılan not, açık hesap kartı). İSTİSNA: açık şifre
     formu, içine yazılmış şifreyle gider (2026-10-24 inceleme bulgusu: kapının
     arkasında DOM'da kalan şifre, sonraki kişinin devtools'una açıktı; şifreyle
     yeniden açılınca da yine görünüyordu). Yönetici şifreyi yeniden yazar. */
  function oturumBitti(sonra) {
    oturumSil();
    devam = sonra || null;
    if (q('.yon-islem-alani[data-tur="sifre"]')) alanKapat();
    kapiGoster('bitti');
  }

  function giris() {
    var inp = q('#yonSifre'), btn = q('[data-is="giris"]');
    if (!inp || !btn || btn.disabled) return;
    var sifre = inp.value;
    durumYaz('kapi', '');
    if (!sifre) { durumYaz('kapi', MESAJ['eksik-giris'], 'hata'); inp.focus(); return; }
    var t = (window.Learner && typeof window.Learner.token === 'function') ? window.Learner.token() : null;
    if (!t) { durumYaz('kapi', MESAJ['belirtec-gecersiz'], 'hata'); return; }
    bekle(btn, true, 'kapi');
    cagir('giris', { token: t, sifre: sifre }).then(function (res) {
      if (typeof res.yb !== 'string' || !res.yb) throw { kod: 'bilinmiyor' };
      oturumYaz(res.yb, Date.now() + OTUZ_DK);   // yerel saatle (yukarıda: oturum)
      bekle(btn, false, 'kapi');
      inp.value = '';
      if (kok.hidden) return;
      kapiGizle();
      sureTazele();
      zamanlayici();
      var sonra = devam; devam = null;
      if (typeof sonra === 'function') sonra();
      else if (!listeYuklendi && gorunum === 'liste') ara(q('#yonAra').value);
      ilkOdak();
    }).catch(function (h) {
      h = kodu(h);
      bekle(btn, false, 'kapi');
      if (sahip(OTURUMU_BITIREN, h.kod)) {
        kapat();
        if (window.Learner && typeof window.Learner.expire === 'function') window.Learner.expire(h.kod);
        return;
      }
      durumYaz('kapi', metin(h), 'hata');
      if (!kok.hidden) { try { inp.select(); inp.focus(); } catch (e) {} }
    });
  }

  /* Kilitle: yönetici cihazdan uzaklaşıyor. Oturum silinir, açık hesap kartı
     (satır içi form, yazılmış şifre) DOM'dan gider (2026-10-24 inceleme bulgusu:
     şifre kapının arkasında kalıyor, şifreyle açılınca yeniden görünüyordu;
     yöneticinin KENDİ yeni şifresi sızarsa hesap kalıcı ele geçer). kapat()'taki
     temizliğin aynısı; liste (adlar) kalır. */
  function kilitle() {
    oturumSil();
    devam = null;
    secili = null; kartNo++;
    q('.yon-kart-gorunum').innerHTML = '';
    q('.yon-kart-gorunum').hidden = true;
    q('.yon-liste-gorunum').hidden = false;
    gorunum = 'liste';
    kapiGoster();
  }

  // ---------- kalan süre ----------
  function sureTazele() {
    if (!kok || kok.hidden) return;
    var o = oturumOku();
    if (!o) {
      if (sekme === 'hesap' && !q('.yon-hesaplar').hidden) oturumBitti(gorunum === 'kart' ? null : function () { ara(q('#yonAra').value); });
      return;
    }
    var dk = Math.max(1, Math.ceil((o.bitis - Date.now()) / 60000));
    q('.yon-sure-yazi').textContent = 'Açık · ' + dk + BB + 'dk';
  }
  /* Sayaç dakikada bir yetiyor; kapı da süre dolduğu AN kendiliğinden döner. */
  function zamanlayici() {
    clearInterval(sayac); clearTimeout(sonZaman);
    if (!kok || kok.hidden) return;
    var o = oturumOku();
    if (!o) return;
    sayac = setInterval(sureTazele, 15000);
    var kalan = o.bitis - Date.now();
    if (kalan < 2147483000) sonZaman = setTimeout(sureTazele, Math.max(0, kalan) + 50);
  }

  // ---------- Hesaplar sekmesi ----------
  function hesapCiz() {
    if (!oturumOku()) { kapiGoster(); return; }
    kapiGizle();
    sureTazele();
    zamanlayici();
    if (gorunum === 'liste' && !listeYuklendi) ara(q('#yonAra').value);
  }

  function gorunumSec(ad, yon) {
    gorunum = ad;
    var liste = q('.yon-liste-gorunum'), kart = q('.yon-kart-gorunum');
    liste.hidden = ad !== 'liste';
    kart.hidden = ad !== 'kart';
    q('.yon-govde').scrollTop = 0;
    if (window.Hareket && typeof window.Hareket.adim === 'function') window.Hareket.adim(ad === 'kart' ? kart : liste, yon || 1);
  }

  function etiketler(h) {
    var e = '';
    if (String(h.username || '') === benimAdim()) e += '<span class="yon-etiket sen">Sen</span>';
    if (h.yonetici === true) e += '<span class="yon-etiket yon">Yönetici</span>';
    if (h.donduruldu || h.donduruldu_at) e += '<span class="yon-etiket buz">Donduruldu</span>';
    return e;
  }

  /* tamamMesaji: liste gelince durum satırında kalacak sonuç (ör. "silindi"). */
  function ara(sorgu, tamamMesaji) {
    clearTimeout(araZaman);
    sorgu = String(sorgu || '').trim().slice(0, 40);
    var no = ++araNo;
    listeYuklendi = true;
    q('.yon-liste-baslik').textContent = sorgu ? 'Arama sonucu' : 'En yeni hesaplar';
    durumYaz('liste', tamamMesaji || 'Aranıyor…', tamamMesaji ? 'tamam' : '');
    var sabir = setTimeout(function () { if (no === araNo) durumYaz('liste', SABIR); }, 3500);
    yonCagir('ara', sorgu ? { sorgu: sorgu, limit: 50 } : { limit: 50 }).then(function (res) {
      clearTimeout(sabir);
      if (no !== araNo) return;
      var liste = Array.isArray(res.hesaplar) ? res.hesaplar : [];
      listeCiz(liste);
      if (tamamMesaji) durumYaz('liste', tamamMesaji, 'tamam');
      else durumYaz('liste', liste.length ? '' : (sorgu ? 'Bu aramayla hesap yok.' : 'Henüz hesap yok.'));
    }).catch(function (h) {
      clearTimeout(sabir);
      if (no !== araNo) return;
      h = kodu(h);
      listeYuklendi = false;
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(function () { ara(sorgu); }); return; }
      durumYaz('liste', metin(h), 'hata');
    });
  }

  function listeCiz(liste) {
    /* Liste yeniden çizilince odak bir satırdaysa aynı hesabın yeni satırına geçer
       (geri dönünce satıra odaklanılıyor, liste ardından tazeleniyor: odak boşa düşmesin). */
    var ul = q('.yon-liste');
    var odakAd = (document.activeElement && ul.contains(document.activeElement)) ? document.activeElement.getAttribute('data-ad') : null;
    ul.innerHTML = liste.map(function (h) {
      var ad = String(h.username || '');
      var gorunen = h.display_name || ad;
      return '<li><button type="button" class="yon-hesap" data-ad="' + esc(ad) + '">' +
        '<span class="yon-avatar" data-renk="' + renkNo(ad) + '" aria-hidden="true">' + esc(basHarf(gorunen)) + '</span>' +
        '<span class="yon-hesap-metin">' +
          '<span class="yon-hesap-ust"><span class="yon-hesap-ad">' + esc(gorunen) + '</span>' + etiketler(h) + '</span>' +
          '<span class="yon-hesap-alt">@' + esc(ad) + ' · ' + esc(goreli(h.last_seen_at)) + '</span>' +
        '</span>' + svg('ileri', 'yon-ok') +
      '</button></li>';
    }).join('');
    sustur();
    if (odakAd !== null) {
      var yeni = satirBul(odakAd);
      try { (yeni || q('#yonAra')).focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function satirBul(ad) {
    return [].filter.call(kok.querySelectorAll('.yon-hesap'), function (b) { return b.getAttribute('data-ad') === ad; })[0] || null;
  }
  function listeyeDon() {
    var ad = secili;
    secili = null; kartNo++;
    // Kart DOM'dan gider: yazılmış şifre gizli kartta bile kalmasın.
    q('.yon-kart-gorunum').innerHTML = '';
    gorunumSec('liste', -1);
    if (!listeYuklendi) ara(q('#yonAra').value);
    var satir = ad ? satirBul(ad) : null;
    try { (satir || q('#yonAra')).focus(); } catch (e) {}
  }

  // ---------- hesap kartı ----------
  function kartAc(ad) {
    if (!ad) return;
    secili = ad;
    var kap = q('.yon-kart-gorunum');
    kap.innerHTML = '<button type="button" class="yon-geri" data-is="geri">' + svg('geri') + 'Hesaplar</button>' +
      '<p class="yon-durum" data-durum="kart" role="status" aria-live="polite"></p>';
    sustur();
    gorunumSec('kart', 1);
    try { q('.yon-geri').focus({ preventScroll: true }); } catch (e) {}
    kartYukle(ad);
  }

  /* tamamMesaji: işlemden sonra kart yeniden yüklenince durum satırında kalacak sonuç. */
  function kartYukle(ad, tamamMesaji) {
    var no = ++kartNo;
    durumYaz('kart', 'Yükleniyor…');
    var sabir = setTimeout(function () { if (no === kartNo) durumYaz('kart', SABIR); }, 3500);
    yonCagir('bilgi', { username: ad }).then(function (res) {
      clearTimeout(sabir);
      if (no !== kartNo || secili !== ad) return;
      if (!res.hesap || typeof res.hesap !== 'object') throw { kod: 'bilinmiyor' };
      var odakGeride = !!(document.activeElement && document.activeElement.classList.contains('yon-geri'));
      kartCiz(res.hesap);
      if (tamamMesaji) { durumYaz('kart', tamamMesaji, 'tamam'); islemeOdak(); }
      else {
        durumYaz('kart', '');   // aynı düğüm kaldı: "Yükleniyor…" silinir
        if (odakGeride) { try { q('.yon-geri').focus({ preventScroll: true }); } catch (e) {} }
      }
    }).catch(function (h) {
      clearTimeout(sabir);
      if (no !== kartNo || secili !== ad) return;
      h = kodu(h);
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(function () { kartYukle(ad); }); return; }
      durumYaz('kart', metin(h), 'hata');
    });
  }

  function bilgi(etiket, deger) {
    return '<div><dt>' + etiket + '</dt><dd>' + esc(deger) + '</dd></div>';
  }
  function seviyeMetni(xp) {
    var x = Math.max(0, parseInt(xp, 10) || 0);
    var per = window.FX && window.FX.XP_PER_LEVEL;
    return per ? 'Sv. ' + (Math.floor(x / per) + 1) + ' · ' + x + ' XP' : x + ' XP';
  }
  function rozetMetni(r) {
    var n = Array.isArray(r) ? r.length : 0, toplam = dersler().length;
    return toplam ? n + ' / ' + toplam : String(n);
  }
  function sonDersMetni(sd) {
    if (!sd || !sd.anahtar) return 'Başlamadı';
    var d = dersler().filter(function (x) { return x.on === sd.anahtar; })[0];
    return (d ? 'Ders ' + d.no : String(sd.anahtar)) + (sd.adim ? ' · Adım ' + sd.adim : '');
  }
  function kilitDurumu(k) {
    var s = (k && k.sifre) || {}, r = (k && k.kurtarma) || {};
    var kilitli = !!(s.kilitli || r.kilitli);
    if (kilitli) {
      var ne = s.kilitli && r.kilitli ? 'şifre, kurtarma' : s.kilitli ? 'şifre' : 'kurtarma';
      var bit = zamanMs(s.kilitli ? s.bitis : r.bitis);
      var dk = bit ? Math.ceil((bit - Date.now()) / 60000) : 0;
      return { kilitli: true, metin: 'Kilitli (' + ne + ')' + (dk > 0 ? ' · ' + dk + BB + 'dk' : '') };
    }
    var n = (parseInt(s.sayi, 10) || 0) + (parseInt(r.sayi, 10) || 0);
    return { kilitli: false, metin: n ? n + ' yanlış deneme' : 'Yok' };
  }

  var ISLEM_AD = {
    'panel-giris': 'Panel açıldı', 'panel-giris-red': 'Panel şifresi yanlış', 'yetkisiz': 'Yetkisiz deneme',
    'dondur': 'Donduruldu', 'coz': 'Çözüldü', 'sifre': 'Şifre değişti', 'kilit-ac': 'Giriş kilidi açıldı',
    'oturum-kapat': 'Oturumlar kapandı', 'sil': 'Silindi'
  };
  function kayitSatiri(r, hedefli) {
    r = r || {};
    var ad = sahip(ISLEM_AD, r.islem) ? ISLEM_AD[r.islem] : String(r.islem || '?');
    var kim = '@' + String(r.yonetici_ad || '?') + (hedefli && r.hedef_ad ? ' → @' + String(r.hedef_ad) : '');
    return '<li class="yon-kayit-satir"><span class="yon-kayit-islem">' + esc(ad) + '</span>' +
      '<time class="yon-kayit-zaman">' + esc(tarihSaat(r.zaman)) + '</time>' +
      '<span class="yon-kayit-kim">' + esc(kim) + '</span></li>';
  }

  function islemDugme(is, ikon, yazi, kapali, ipucu, genis) {
    return '<button type="button" class="yon-islem' + (genis ? ' genis' : '') + '" data-is="' + is + '"' + (is.indexOf('ac-') === 0 ? ' aria-expanded="false"' : '') +
      (kapali ? ' disabled' : '') + (ipucu ? ' title="' + esc(ipucu) + '"' : '') + '>' + svg(ikon) + '<span>' + yazi + '</span></button>';
  }

  function kartCiz(h) {
    var ad = String(h.username || '');
    var gorunen = h.display_name || ad;
    var ben = ad === benimAdim();
    var korumali = !ben && h.yonetici === true;
    var donmus = !!(h.donduruldu || h.donduruldu_at);
    var kilit = kilitDurumu(h.kilit);
    var dugmeler = [];
    if (ben) {
      dugmeler.push(islemDugme('ac-sifre', 'anahtar', 'Şifremi değiştir'));
      dugmeler.push(islemDugme('kilit-ac', 'acikKilit', 'Kilidi aç', !kilit.kilitli, kilit.kilitli ? '' : 'Hesap kilitli değil'));
      // Uzun yazılı düğme iki sütunu kaplar: iki satıra kırılıp ızgarada boşluk bırakıyordu.
      dugmeler.push(islemDugme('ac-oturum', 'cikis', 'Diğer cihazlardaki oturumlarımı kapat', false, '', true));
    } else {
      dugmeler.push(donmus ? islemDugme('coz', 'gunes', 'Çöz') : islemDugme('ac-dondur', 'kar', 'Dondur', korumali));
      dugmeler.push(islemDugme('ac-sifre', 'anahtar', 'Şifre değiştir', korumali));
      dugmeler.push(islemDugme('kilit-ac', 'acikKilit', 'Kilidi aç', !kilit.kilitli, kilit.kilitli ? '' : 'Hesap kilitli değil'));
      dugmeler.push(islemDugme('ac-oturum', 'cikis', 'Oturumlarını kapat', korumali));
    }
    var aciklama = ben ? 'Kendi hesabın: dondurma ve silme kapalı.'
      : korumali ? 'Yönetici hesabı korumalı: dondurma, şifre, oturum kapatma ve silme kapalı.' : '';

    var ust =
      '<button type="button" class="yon-geri" data-is="geri">' + svg('geri') + 'Hesaplar</button>' +
      '<div class="yon-kart-bas">' +
        '<span class="yon-avatar buyuk" data-renk="' + renkNo(ad) + '" aria-hidden="true">' + esc(basHarf(gorunen)) + '</span>' +
        '<div class="yon-kart-kim">' +
          '<h3 class="yon-kart-ad">' + esc(gorunen) + '</h3>' +
          '<span class="yon-kart-kadi">@' + esc(ad) + '</span>' +
          (etiketler(h) ? '<span class="yon-etiketler">' + etiketler(h) + '</span>' : '') +
        '</div>' +
      '</div>' +
      (donmus
        ? '<div class="yon-donmus">' + svg('kar') + '<div><b>Donduruldu</b>' +
            (h.donduruldu_at ? ' <span>' + esc(tarihSaat(h.donduruldu_at)) + '</span>' : '') +
            (h.dondurma_notu ? '<p>Not: ' + esc(h.dondurma_notu) + '</p>' : '') + '</div></div>'
        : '') +
      '<dl class="yon-bilgi">' +
        bilgi('Yaş', h.age == null ? '—' : h.age) +
        bilgi('Seviye', seviyeMetni(h.xp)) +
        bilgi('Rozet', rozetMetni(h.rozetler)) +
        bilgi('Son ders', sonDersMetni(h.son_ders)) +
        bilgi('Açılış', tarih(h.created_at)) +
        bilgi('Son görülme', goreli(h.last_seen_at)) +
        // "AI bugün" Nunito'da "Al bugün" okunuyordu (I ile l aynı çizgi): yanına sözcük gelince okunuyor.
        bilgi('AI yardımcı', typeof h.ai_bugun === 'number' ? 'Bugün ' + h.ai_bugun + BB + 'mesaj' : '—') +
        '<div' + (kilit.kilitli ? ' class="kilitli"' : '') + '><dt>Giriş kilidi</dt><dd>' + esc(kilit.metin) + '</dd></div>' +
      '</dl>' +
      '<h4 class="yon-alt">İşlemler</h4>' +
      (aciklama ? '<p class="yon-aciklama">' + aciklama + '</p>' : '') +
      '<div class="yon-islemler">' + dugmeler.join('') + '</div>' +
      '<div class="yon-islem-alani" hidden></div>';
    var alt =
      (ben || korumali ? '' :
        '<section class="yon-tehlike" aria-labelledby="yonTehlikeBaslik">' +
          '<h4 id="yonTehlikeBaslik">' + svg('cop') + 'Tehlikeli bölge</h4>' +
          '<p>Bu hesap, bütün ilerlemesi ve rozetleriyle kalıcı olarak silinir. Geri alınamaz.</p>' +
          '<label class="yon-etiket-ad" for="yonSilOnay">Silmek için kullanıcı adını aynen yaz: <b>' + esc(ad) + '</b></label>' +
          '<input type="text" id="yonSilOnay" class="yon-girdi" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false">' +
          '<button type="button" class="yon-btn tehlike genis" data-is="sil" disabled>' + svg('cop') + 'Kalıcı olarak sil</button>' +
        '</section>') +
      '<h4 class="yon-alt">Bu hesabın son işlemleri</h4>' +
      (Array.isArray(h.kayit) && h.kayit.length
        ? '<ol class="yon-kayit-liste">' + h.kayit.slice(0, 10).map(function (r) { return kayitSatiri(r, false); }).join('') + '</ol>'
        : '<p class="yon-bos">Henüz işlem yok.</p>');

    /* Durum satırı (role=status, aria-live) kart yeniden çizilirken DOM'dan HİÇ ÇIKMAZ, yalnız
       metni değişir (2026-10-24 inceleme bulgusu): innerHTML her işlemden sonra yeni bir canlı
       bölge doğuruyordu, ekran okuyucu yeni eklenen bölgedeki metni duyurmayabilir. Söküp geri
       takmak da yetmez (çıkan düğüm erişilebilirlik ağacından da çıkar). Kartın geri kalanı
       satırın önüne ve arkasına yazılır; sıra ve görünüm aynı (sonuç işlem düğmelerinin altında). */
    var kap = q('.yon-kart-gorunum');
    var durum = kap.querySelector(':scope > [data-durum="kart"]');
    if (!durum) {
      kap.innerHTML = '<p class="yon-durum" data-durum="kart" role="status" aria-live="polite"></p>';
      durum = kap.firstChild;
    }
    [].slice.call(kap.childNodes).forEach(function (n) { if (n !== durum) kap.removeChild(n); });
    durum.insertAdjacentHTML('beforebegin', ust);
    durum.insertAdjacentHTML('afterend', alt);
    kap.setAttribute('data-ad', ad);
    sustur();
  }

  // ---------- satır içi işlem alanı ----------
  function alanAc(tur, dugmeEl) {
    var alan = q('.yon-islem-alani');
    if (!alan) return;
    var acik = dugmeEl.getAttribute('aria-expanded') === 'true';
    alanKapat();
    if (acik) return;   // aynı düğmeye ikinci basış kapatır
    var ben = secili === benimAdim();
    var html = '';
    if (tur === 'dondur') {
      html = '<p class="yon-aciklama">Dondurulan hesap giriş yapamaz, açık oturumları kapanır. İlerlemesi silinmez.</p>' +
        '<label class="yon-etiket-ad" for="yonDondurNot">Not <small>isteğe bağlı, yalnız yöneticiler görür</small></label>' +
        '<input type="text" id="yonDondurNot" class="yon-girdi" maxlength="200" autocomplete="off">' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="dondur">' + svg('kar') + 'Dondur</button></div>';
    } else if (tur === 'sifre') {
      /* YALNIZ ELLE (Arda, 2026-10-24): kişinin kendi seçtiği şifre yazılır, panel üretmez. */
      html = '<label class="yon-etiket-ad" for="yonYeniSifre">Yeni şifre</label>' +
        '<div class="yon-sifre"><input type="password" id="yonYeniSifre" class="yon-girdi" maxlength="72" autocomplete="new-password" spellcheck="false" aria-describedby="yonSifreNot">' +
          '<button type="button" class="yon-goz" data-goz="yonYeniSifre" aria-label="Şifreyi göster" aria-pressed="false">👁</button></div>' +
        '<p class="yon-aciklama" id="yonSifreNot">' + (ben ? 'Bu cihaz açık kalır, öbür cihazlardaki oturumların kapanır.' : 'Şifreyi kişiye sor, onun seçtiğini yaz. Öbür cihazlardaki oturumları kapanır.') + '</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="sifre">' + svg('anahtar') + 'Şifreyi değiştir</button></div>';
    } else if (tur === 'oturum') {
      html = '<p class="yon-aciklama">' + (ben ? 'Öbür cihazlardaki oturumların kapanır. Bu cihaz açık kalır.' : 'Bu hesap bütün cihazlarda çıkış yapar, yeniden girmesi gerekir.') + '</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="oturum-kapat">' + svg('cikis') + 'Oturumları kapat</button></div>';
    }
    alan.innerHTML = html;
    sustur();
    alan.hidden = false;
    alan.setAttribute('data-tur', tur);
    dugmeEl.setAttribute('aria-expanded', 'true');
    durumYaz('kart', '');
    var ilk = alan.querySelector('input') || alan.querySelector('[data-is]:not([data-is="vazgec"])');
    try { ilk.focus(); } catch (e) {}
  }
  /* odakla (Vazgeç): odak formu açan işlem düğmesine döner. Alan silinince
     odaktaki Vazgeç DOM'dan gidiyor, odak pencerenin dışına (body) düşüyordu
     (2026-10-24 inceleme bulgusu). */
  function alanKapat(odakla) {
    var acan = odakla ? kok.querySelector('.yon-islem[aria-expanded="true"]') : null;
    var alan = q('.yon-islem-alani');
    if (alan) { alan.hidden = true; alan.innerHTML = ''; alan.removeAttribute('data-tur'); }
    [].forEach.call(kok.querySelectorAll('.yon-islem[aria-expanded="true"]'), function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (acan) { try { acan.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* Ortak işlem akışı. basarili(res) yalnız panel açık ve kart hâlâ o hesaptayken
     çağrılır; kendi hesabının yeni belirteçleri her durumda yazılır. */
  function islemYap(btn, islem, govde, basarili) {
    var ad = secili;
    if (!ad) return;
    durumYaz('kart', '');
    bekle(btn, true, 'kart');
    /* KENDİ şifresi / oturumları: sunucu sürümü artırınca o arada eski belirteçle
       yolda olan senkronun 401'i bu cihazın oturumunu kapatıyordu; panel de
       kapanıyor, sonuç hiç gösterilmiyordu (2026-10-24 inceleme bulgusu).
       Senkron çağrı boyunca duraklar (sync.js duraklat): yoldakiler önce biter,
       cevap gelince yeni belirteçle sürer. Ağ takılırsa en çok 8 sn beklenir. */
    var S = window.Sync;
    var kendi = (islem === 'sifre' || islem === 'oturum-kapat') && ad === benimAdim() &&
      !!S && typeof S.duraklat === 'function';
    var hazir = kendi ? Promise.race([S.duraklat(), new Promise(function (r) { setTimeout(r, 8000); })]) : Promise.resolve();
    var surduruldu = false;   // duraklat sayaçlı: her işlem bir kez sürdürür (basarili fırlatsa da)
    function senkronSurdur() {
      if (!kendi || surduruldu) return;
      surduruldu = true;
      if (typeof S.surdur === 'function') S.surdur();
    }
    hazir.then(function () {
      return yonCagir(islem, birlestir({ username: ad }, govde || {}));
    }).then(function (res) {
      yeniBelirtecler(res);
      senkronSurdur();
      bekle(btn, false, 'kart');
      if (!kok || kok.hidden || secili !== ad) return;
      listeYuklendi = false;   // listedeki etiketler eskidi
      basarili(res, ad);
    }).catch(function (h) {
      senkronSurdur();
      h = kodu(h);
      bekle(btn, false, 'kart');
      if (!kok || kok.hidden || secili !== ad) return;
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(function () { durumYaz('kart', 'Panel yeniden açıldı. İşlemi tekrar başlat.'); }); return; }
      durumYaz('kart', metin(h), 'hata');
      if (islem === 'sil') silOnayTazele();
    });
  }
  /* Kart yeniden çizilince basılan düğme DOM'dan gider; odak boşa düşmesin
     diye kartın ilk etkin işlem düğmesine geçer (dondurunca "Çöz"). */
  function islemeOdak() {
    var b = q('.yon-islemler .yon-islem:not(:disabled)');
    try { if (b) b.focus({ preventScroll: true }); } catch (e) {}
  }
  function hesapTazele(res, mesaj) {
    if (res && res.hesap && typeof res.hesap === 'object') {
      kartCiz(res.hesap);
      durumYaz('kart', mesaj, 'tamam');
      islemeOdak();
    } else {
      // Cevapta hesap yoksa (oturum-kapat gibi) güncel hâli ayrıca istenir.
      alanKapat();
      kartYukle(secili, mesaj);
    }
  }

  function dondur(btn) {
    var notEl = q('#yonDondurNot');
    var not = notEl ? notEl.value.trim().slice(0, 200) : '';
    islemYap(btn, 'dondur', not ? { not: not } : {}, function (res) {
      hesapTazele(res, 'Hesap donduruldu. Açık oturumları kapandı.');
    });
  }
  function coz(btn) {
    islemYap(btn, 'coz', {}, function (res) { hesapTazele(res, 'Hesap çözüldü. Yeniden girebilir.'); });
  }
  function kilitAc(btn) {
    islemYap(btn, 'kilit-ac', {}, function (res) { hesapTazele(res, 'Giriş kilidi açıldı.'); });
  }
  function oturumKapat(btn) {
    var ben = secili === benimAdim();
    islemYap(btn, 'oturum-kapat', {}, function (res) {
      hesapTazele(res, ben ? 'Öbür cihazlardaki oturumların kapandı.' : 'Oturumları kapandı.');
    });
  }

  /* Şifre YALNIZ ELLE yazılır, kişinin kendi seçtiği (Arda, 2026-10-24). Başarıda yalnız onay:
     yazılan şifre ekranda yeniden GÖSTERİLMEZ, form girdisiyle DOM'dan gider, kart tazelenir
     (sunucu giriş kilidini de açtı). Hatada girdi yerinde kalır, yönetici düzeltip yeniden basar. */
  function sifreDegistir(btn) {
    var inp = q('#yonYeniSifre');
    if (!inp) return;
    var yeni = inp.value;
    /* Kural sunucudakiyle aynı (learner-ui passwordError): en az 4 karakter.
       Sunucu yine de kendisi bakar (sifre-gecersiz). */
    if (!yeni || yeni.length < 4) { durumYaz('kart', MESAJ['sifre-gecersiz'], 'hata'); inp.focus(); return; }
    var ben = secili === benimAdim();
    islemYap(btn, 'sifre', { yeni_sifre: yeni }, function (res) {
      inp.value = '';
      alanKapat(true);   // odak "Şifre değiştir" düğmesine; kart gelince ilk işlem düğmesine
      hesapTazele(res, ben ? 'Şifren değişti. Öbür cihazlardaki oturumların kapandı.' : 'Şifre değişti. Öbür cihazlardaki oturumları ve kurtarma kelimesi kapandı.');
    });
  }

  function silOnayTazele() {
    var inp = q('#yonSilOnay'), btn = q('[data-is="sil"]');
    if (!inp || !btn || btn.getAttribute('aria-busy') === 'true') return;
    // AYNEN: kırpma dışında hiçbir sadeleştirme yok (sunucu ayrıca sadeleştirip karşılaştırır).
    btn.disabled = inp.value.trim() !== secili;
  }
  function sil(btn) {
    var inp = q('#yonSilOnay');
    if (!inp || inp.value.trim() !== secili) { silOnayTazele(); return; }
    var onay = inp.value.trim();
    islemYap(btn, 'sil', { onay: onay }, function (res, ad) {
      if (!res || res.silindi !== true) { durumYaz('kart', MESAJ.bilinmiyor, 'hata'); return; }
      secili = null; kartNo++;
      q('.yon-kart-gorunum').innerHTML = '';
      gorunumSec('liste', -1);
      ara(q('#yonAra').value, '@' + ad + ' silindi.');
      try { q('#yonAra').focus(); } catch (e) {}
    });
  }

  // ---------- işlem kaydı (bütün hesaplar) ----------
  function kayitYukle() {
    var no = ++kayitNo;
    durumYaz('kayit', 'Yükleniyor…');
    var sabir = setTimeout(function () { if (no === kayitNo) durumYaz('kayit', SABIR); }, 3500);
    yonCagir('kayit', { limit: 50 }).then(function (res) {
      clearTimeout(sabir);
      if (no !== kayitNo) return;
      /* Sözleşme cevabın anahtarını yazmıyor: 'kayit' (Ayrinti.kayit ile aynı ad), yedek olarak 'kayitlar' / 'islemler'. */
      var l = Array.isArray(res.kayit) ? res.kayit : Array.isArray(res.kayitlar) ? res.kayitlar : Array.isArray(res.islemler) ? res.islemler : [];
      q('.yon-kayit-kutu .yon-kayit-liste').innerHTML = l.slice(0, 50).map(function (r) { return kayitSatiri(r, true); }).join('');
      durumYaz('kayit', l.length ? '' : 'Henüz işlem yok.');
    }).catch(function (h) {
      clearTimeout(sabir);
      if (no !== kayitNo) return;
      h = kodu(h);
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(kayitYukle); return; }
      durumYaz('kayit', metin(h), 'hata');
    });
  }

  // ---------- aç / kapat ----------
  function sifirla() {
    gorunum = 'liste'; secili = null; listeYuklendi = false; devam = null;
    araNo++; kartNo++; kayitNo++;
    clearTimeout(araZaman);
    q('#yonAra').value = '';
    q('.yon-liste').innerHTML = '';
    q('.yon-kart-gorunum').innerHTML = '';
    q('.yon-kart-gorunum').hidden = true;
    q('.yon-liste-gorunum').hidden = false;
    q('.yon-kayit-kutu').open = false;
    q('.yon-kayit-kutu .yon-kayit-liste').innerHTML = '';
    ['liste', 'kart', 'kayit'].forEach(function (a) { durumYaz(a, ''); });
  }
  function ilkOdak() {
    var hedef = null;
    if (sekme === 'site') hedef = q('#yonPanoSite input');
    else if (!q('.yon-kapi-yer').hidden) hedef = q('#yonSifre');
    // Kapıdan dönülünce açık işlem formu varsa odak onun düğmesine: yönetici yeniden basacak.
    else if (gorunum === 'kart') hedef = q('.yon-islem-alani:not([hidden]) [data-is]:not([data-is="vazgec"])') || q('.yon-geri');
    else hedef = q('#yonAra');
    try { (hedef || q('.yon-kapat')).focus({ preventScroll: true }); } catch (e) {}
  }

  function ac() {
    if (!hesap()) return;
    if (!kok) kur();
    if (!kok.hidden) return;
    onceki = document.activeElement;
    sifirla();
    q('.yon-ben').textContent = '@' + benimAdim();
    kok.hidden = false;
    if (window.KaydirmaKilidi) KaydirmaKilidi(true);
    document.addEventListener('keydown', tus);
    sekmeSec('hesap', false);   // plan §5: her açılışta Hesaplar
    if (window.Hareket && typeof window.Hareket.pencere === 'function') window.Hareket.pencere(pen);
    ilkOdak();
  }
  function kapat() {
    if (!kok || kok.hidden) return;
    kok.hidden = true;
    clearInterval(sayac); clearTimeout(sonZaman); clearTimeout(araZaman);
    araNo++; kartNo++; kayitNo++;
    secili = null; devam = null;
    // Kart (satır içi form, yazılmış şifre) DOM'dan gider.
    q('.yon-kart-gorunum').innerHTML = '';
    var sifre = q('#yonSifre'); if (sifre) sifre.value = '';
    if (window.KaydirmaKilidi) KaydirmaKilidi(false);
    document.removeEventListener('keydown', tus);
    if (onceki && onceki.isConnected && onceki.focus) { try { onceki.focus(); } catch (e) {} }
  }
  /* Esc kapatır; Tab pencerenin içinde döner (aria-modal). */
  function tus(e) {
    if (e.key === 'Escape') { e.preventDefault(); if (!mesgul()) kapat(); return; }   // işlem sürerken kapanmaz (mesgul)
    if (e.key !== 'Tab' || !pen) return;
    var odaklar = [].filter.call(pen.querySelectorAll('button, input, a[href], summary, [tabindex]:not([tabindex="-1"])'), function (el) {
      return !el.disabled && el.tabIndex !== -1 && el.getClientRects().length > 0;   // seçili olmayan sekme -1 (gezici tabindex)
    });
    if (!odaklar.length) { e.preventDefault(); return; }
    var ilk = odaklar[0], son = odaklar[odaklar.length - 1], icinde = pen.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === ilk || !icinde)) { e.preventDefault(); son.focus(); }
    else if (!e.shiftKey && (document.activeElement === son || !icinde)) { e.preventDefault(); ilk.focus(); }
  }

  /* Açılışta bir kez: süresi geçmiş ya da başka kullanıcı adına yazılmış yb silinir (learner.js
     açılışta da bakar; burası ikinci kat, 2026-10-24 inceleme bulgusu). learner.js bu dosyadan
     önce yükleniyor; yüklenmemişse dokunulmaz (kullanıcı adı bilinmeden geçerli yb silinmesin). */
  if (window.Learner && typeof window.Learner.isActive === 'function') oturumOku();

  window.Yonetici = {
    ADMIN: ADMIN, hesap: hesap, aktif: aktif, ayarla: ayarla, dugme: dugme, ac: ac, kapat: kapat,
    get acik() { return !!kok && !kok.hidden; }
  };
})();
