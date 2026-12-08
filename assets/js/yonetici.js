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
       2026-10-25 Arda: "panel kapanınca kilitlensin". Panel kapandığı an
       (×, Esc, dışına tıklama, giriş kapısı, başka ekrana geçiş, sayfadan
       ayrılma, yenileme) oturum silinir, yeniden açınca şifre sorulur; sayfa
       açılışında da koşulsuz silinir (panel açılışta hep kapalı). Açık
       panelde 30 dk sınırı aynen. Başka ekrana geçiş (2026-10-26): sayfa
       gizlenince (sekme ya da uygulama değişimi, pencereyi küçültme, ekran
       kilidi) panel kapanır ve kilitlenir.
       2026-10-29 Arda (seçenek 1, SERT): "panelde 30 dk hiçbir işlem
       yapılmazsa kilitlenir, çalışırken HİÇ kilitlenmez". Sunucu başarılı her
       işlemde yeni yb verir; panelde etkileşimden sonra gelen cevabın yb'si
       benimsenir, yerel bitiş o an + 30 dk. Panelin yerel etkileşimi
       (dokunma/tıklama, tuş, yazma, tekerlek) de işlem sayılır ve sunucuya
       iş gitmiyorsa en çok dakikada bir "tazele" ile taşınır (ana oturumun
       çıkarımı). Kendiliğinden giden istek (silinecek hesabın süresi dolunca
       tazelenen liste) bitişi uzatmaz (P1 çıkarımı). Kapanış, Kilitle,
       sayfadan çıkma ve başka ekrana geçiş AYNEN kilitler.
       2026-10-25 Arda: "silinen kullanıcı adı hemen silinmesin, mesela 30 dk
       dursun, hemen sil butonu olsun, ona basınca gitsin direkt" (göç 0007).
       "Sil" hesabı 30 dk bekletir; liste görünümünün başında "Silinecek
       hesaplar" kutusu (boşsa yok): kalan süre, "Geri al", "Hemen sil"
       (onaysız). Bekleyen hesabın kartında aynısı, öbür işlemler kapalı.
       "Geri al" ana oturumun çıkarımı (Arda istemezse kalkar: kutu ve
       karttaki düğme, geriAl / kutuIslem'deki dal, ISLEM_AD['geri-al'],
       bekleyen kartın açıklama metni).
       2026-10-26 Arda: "birde sadece ardaozirmak hesabına özel yönetici yap
       yani istediğim hesaba girdiğimde yönetici yap butonu olsun" + seçimi
       "Tam yetki" (göç 0008). SAHİBİN oturumunda (panel girişinin cevabındaki
       yonetici.sahip; kullanıcı adına bakılmaz, sunucu her istekte yine
       denetler) hesap kartında geniş "Yönetici yap" (sıradan hesapta;
       donmuş / bekleyende görünür ama kapalı, nedeni üstünde) ya da
       "Yöneticilikten al" (yönetici yapılmış hesapta). Onay panelin satır
       içi alanı (açıklama + Vazgeç + işlem). Sahip olmayan yönetici bu
       düğmeleri hiç görmez. Sahibin etiketi "Sahip". "Yöneticilikten al"
       ana oturumun çıkarımı. Arda istemezse burada kalkar: ac-yonetici-al
       düğmesi, tıklamadaki ac-yonetici-al ve yonetici-al dalları, alanAc'taki
       dal, yetkiDegistir'in alma dalı, ISLEM_AD['yonetici-al'], MESAJ ve
       KARTI_TAZELEYEN'deki 'yonetici-degil', korumalı kartın "önce
       yöneticilikten al" cümlesi. Sunucu, göç, duman ve testlerin TAM
       listesi: supabase/README.md "Yöneticilikten al'ı kaldırma".
       Başlık düğmesi: learner-sync hesabın
       güncel bayrağını verir, learner.js oturuma yazar, bayrakTazele() düğmeyi
       sayfa yenilenmeden ekler ya da kaldırır (yeniden giriş gerekmez).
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
  /* 2026-10-29 (30 dk işlem yapılmazsa kilit): yerel etkileşim sunucuya en çok dakikada bir taşınır (TAZELE_ARALIK);
     ilk taşınmamış etkileşimden en erken 1,5 sn sonra (TAZELE_GECIKME: aynı basışın kendi isteği önce yola çıksın, onun
     cevabı zaten yeniler; kapatan / kilitleyen basışta zamanlayıcı oturumSil'le silinir; sonraki etkileşimler gönderimi
     ileri itmez); düşen denemenin tek yeniden denemesi yerel bitişten en geç TAZELE_PAY önce (soğuk başlangıçta sunucu
     ~14 sn sürebiliyor). */
  var TAZELE_ARALIK = 60 * 1000, TAZELE_GECIKME = 1500, TAZELE_PAY = 15 * 1000;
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
  /* { yb, bitis (ms), username, sahip, yenilenir }. sahip (göç 0008): panel girişinin
     cevabından; yalnız "Yönetici yap / Yöneticilikten al" düğmelerini gösterir,
     yetki DEĞİL (learner-admin her istekte satırın sahip bayrağına bakar).
     Kullanıcı adı oturumdakiyle aynı değilse ya
     da süresi geçtiyse yok sayılır ve silinir. sessionStorage okunamıyorsa
     (engelli depo) yalnız bellekte durur: sayfa yenilenince biter.
     bitis YEREL saatle tutulur (2026-10-24 inceleme bulgusu): sunucunun mutlak
     bitis'i cihaz saatiyle karşılaştırılınca, saati 30 dakikadan fazla ileri
     olan cihazda panel hiç açılmıyordu (doğru şifreden hemen sonra "Süre
     doldu"). Şifreyle açılış = alındığı an + 30 dk. 2026-10-24: yb yenilenmezdi,
     kendi şifresi/oturumları değişince yerel bitiş korunurdu. 2026-10-29 (Arda,
     seçenek 1): yenilenir (girişin cevabı) sunucu her başarılı işlemde yeni yb
     verir demek; panelde etkileşimden sonra gelen cevabın yb'si yazılır, yerel
     bitiş o an + 30 dk (ybYaz). Eski sunucuda yenilenir yok: bitiş girişten 30 dk.
     Süreyi sunucu bilir: yerel bitiş biraz geç kalırsa sunucu 401
     yonetici-oturumu-bitti der, kapı yine açılır. */
  var bellek = null, depoYok = false;
  /* Oturum dönemi (2026-10-29). Oturum her silinince ve kendi sürümü artınca bir artar. Yola çıktığı dönem geçmiş bir
     cevabın yb'si YAZILMAZ: kapanan ya da kilitlenen panel geç gelen bir cevapla dirilmez, eski sürümün yb'si yenisinin
     üstüne yazılmaz. yolda: bu oturumun yoldaki yönetici istekleri (tazele onlar sürerken gitmez); oturumSil yenisini
     koyar, takılan eski bir istek yeni oturumun sayacını tutmasın. */
  var oturumNo = 0, yolda = { sayi: 0 };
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
  function oturumYaz(yb, bitis, sahipMi, yenilenir) {
    var o = { yb: yb, bitis: bitis, username: benimAdim(), sahip: sahipMi === true, yenilenir: yenilenir === true };
    bellek = o;
    if (!depoYok) { try { sessionStorage.setItem(OTURUM, JSON.stringify(o)); } catch (e) { depoYok = true; } }
  }
  function oturumSil() {
    bellek = null;
    oturumNo++;                                            // 2026-10-29: yoldaki cevaplar artık yazılmaz (dönem)
    yolda = { sayi: 0 };
    clearTimeout(tazeleZaman); tazeleZaman = null;         // kapanış / Kilitle / süre: bekleyen tazele gitmez
    sonDeneme = 0; tekrarHakki = false; tazeleKapali = false;
    try { sessionStorage.removeItem(OTURUM); } catch (e) { /* engelli depo */ }
  }
  /* Açık panel sahibin mi (göç 0008)? Yalnız düğmeleri gösterir. */
  function sahipOturumu() { var o = oturumOku(); return !!(o && o.sahip === true); }
  /* Sunucu "yalnız sahip" dedi: oturumdaki bilgi eskimiş (sahiplik elle devredilmiş ya da devtools'la yazılmış);
     düşer, kart düğmesiz yeniden çizilir. */
  function sahiplikDussun() { var o = oturumOku(); if (o && o.sahip) oturumYaz(o.yb, o.bitis, false, o.yenilenir); }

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
    'silme-bekliyor': 'Bu hesap silinmeyi bekliyor.',
    'silme-beklemiyor': 'Bu hesap silinmeyi beklemiyor.',
    // Göç 0008: yönetici yap / al.
    'yalniz-sahip': 'Bu işlemi yalnız sahip yapabilir.',
    'zaten-yonetici': 'Bu hesap zaten yönetici.',
    'yonetici-degil': 'Bu hesap yönetici değil.',
    'donmus': 'Donmuş hesap yönetici yapılamaz.',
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
  /* Kartta işlem reddedildi çünkü hesabın durumu o arada değişti (başka sekmeden silmeye alındı / geri alındı: göç 0007;
     yönetici yapıldı / alındı ya da dondu: göç 0008) ya da sahip bilgisi eskidi: kart sunucudan yeniden okunur, sebep
     kırmızı kalır. */
  var KARTI_TAZELEYEN = { 'silme-bekliyor': 1, 'silme-beklemiyor': 1, 'zaten-yonetici': 1, 'yonetici-degil': 1, 'donmus': 1, 'yalniz-sahip': 1 };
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
  /* Yönetici işlemi: belirteç oturumdan. Oturum yoksa sunucuya gitmeden "bitti". Cevaptaki yeni yb tek yerde yazılır
     (ybYaz). İstek yoldayken tazele gitmez (yolda); bitince bekleyen yerel etkileşim varsa tazele planlanır. */
  function yonCagir(islem, govde) {
    var o = oturumOku();
    if (!o) return Promise.reject({ kod: 'yonetici-oturumu-bitti' });
    var no = oturumNo, y = yolda;
    y.sayi++;
    return cagir(islem, birlestir(govde || {}, { yb: o.yb })).then(function (res) {
      y.sayi--;
      ybYaz(res, no);
      tazelePlanla();
      return res;
    }, function (h) {
      y.sayi--;
      // 401: oturum bitti, çağıran kapıyı açar; boşuna tazele planlanmaz.
      if (!h || h.kod !== 'yonetici-oturumu-bitti') tazelePlanla();
      throw h;
    });
  }
  /* Cevaptaki yeni yb (2026-10-29, Arda seçenek 1). Yola çıktığı dönem bittiyse yazılmaz (oturumNo). Yerel bitiş YALNIZ
     sunucu "yenilenir" dediyse ve son yenilemeden beri panelde kullanıcı etkileşimi olduysa uzar (P1 çıkarımı Ç1):
     kendiliğinden giden istek (silinecek hesabın süresi dolunca tazelenen liste / kart, sureDoldu) başında kimse yokken
     paneli açık tutmasın; o zaman yb de benimsenmez, eskisi kendi süresinde geçerli. Eski sunucuda bitiş hiç uzamaz
     (bugünkü gibi girişten 30 dk). Kendi şifresi / oturumları (cevapta yeni öğrenci belirteci): sürüm arttı, yb her
     durumda yazılır ve dönem ilerler; öncesinde yola çıkmış isteklerin yb'si eski sürümle, yazılmaz. Son yenileme =
     bitis - 30 dk (ayrı değişken yok). */
  function ybYaz(res, no) {
    if (no !== oturumNo || !res || typeof res.yb !== 'string' || !res.yb) return;
    var o = oturumOku();
    if (!o) return;
    var surum = typeof res.token === 'string' && !!res.token;
    var uzat = o.yenilenir === true && sonEtkinlik > o.bitis - OTUZ_DK;
    if (!uzat && !surum) return;
    oturumYaz(res.yb, uzat ? Date.now() + OTUZ_DK : o.bitis, o.sahip, o.yenilenir);
    if (uzat) tekrarHakki = false;   // yenilendi: düşen eski denemenin tekrar hakkı kalmaz
    if (surum) oturumNo++;
    zamanlayici();
    sureTazele();
  }
  /* Kendi hesabında şifre / oturum işlemi: sunucu bu cihaza yeni öğrenci belirteci verir (eskisi geçersiz); panel
     kapansa da yazılır. Yeni yb'yi yonCagir yazar (ybYaz: dönem ve etkileşim kuralıyla). */
  function yeniBelirtecler(res) {
    if (res && typeof res.token === 'string' && res.token && window.Learner &&
        typeof window.Learner.belirteciGuncelle === 'function') window.Learner.belirteciGuncelle(res.token);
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
  /* Sunucunun yönetici bayrağı değişti (göç 0008: learner-sync cevabı → learner.js): başlık düğmesi sayfa yenilenmeden
     gelir ya da gider. Yeri fx.js'inkiyle aynı (tema düğmesinin solu); başlık henüz kurulmadıysa fx.js kurarken bayrağı
     oturumdan zaten okur. Bayrak gidince açık panel de kapanır (kapanınca kilitlenir). Yetki değil: sunucu denetler. */
  function bayrakTazele() {
    var mevcut = document.getElementById('yoneticiBtn');
    if (hesap()) {
      if (mevcut) return;
      var ses = document.getElementById('fxSoundBtn'), hud = ses && ses.parentNode;
      if (!hud) return;
      hud.insertBefore(dugme(), hud.querySelector('#temaBtn') || ses);
    } else {
      /* Odak düğmedeyse ya da panel açıksa odak düğmenin sağındaki komşusuna (tema düğmesi) geçer (2026-10-26 F, C-arayuz
         bulgusu): kapat() odağı paneli açan düğmeye veriyor, o da silindiği için odak BODY'ye düşüyordu. Odak gizlenen
         panelin içinde kalmış görünebilir (tarayıcı onu sonra düşürür): o da boşta sayılır. */
      var odakVardi = !!mevcut && (document.activeElement === mevcut || (!!kok && !kok.hidden));
      var komsu = mevcut ? mevcut.nextElementSibling : null;
      if (mevcut && mevcut.parentNode) mevcut.parentNode.removeChild(mevcut);
      kapat();
      var a = document.activeElement;
      if (odakVardi && komsu && komsu.isConnected && (!a || a === document.body || (!!kok && kok.contains(a)))) {
        try { komsu.focus({ preventScroll: true }); } catch (e) {}
      }
    }
  }

  // ---------- panel iskeleti ----------
  var kok = null, pen = null, onceki = null, sekme = 'hesap';
  /* Zemine tıklama yalnız basış da zeminde başladıysa kapatır (2026-10-26 inceleme bulgusu): arama kutusunda
     fareyle seçerken bırakma pencerenin dışına taşınca click ortak ataya, zemine düşüyordu; panel kapanıp
     kilitleniyordu. */
  var zeminBasis = false;
  var gorunum = 'liste', secili = null, listeYuklendi = false;
  var araZaman = null, araNo = 0, kartNo = 0, kayitNo = 0;
  var sayac = null, sonZaman = null;
  /* Her açılış ve kapanış bir artırır: şifre çağrısı sürerken panel kapanırsa gelen yb YAZILMAZ
     (yazılsaydı kapanan panel 30 dk açık kalırdı; "panel kapanınca kilitlensin"). acilisNo yalnız giriş cevabını
     korur; öbür bütün yb'li cevapları oturum dönemi (oturumNo, 2026-10-29) korur. */
  var acilisNo = 0;
  /* Silinecek hesaplar (göç 0007): [{ username, display_name, bitis (YEREL ms) }]. Kalan süre sunucunun
     saniyesinden alındığı an + kalan diye yerel bitişe çevrilir (cihaz saati kayık olabilir). */
  var bekleyenler = [], bekleyenNo = 0, kutuMesgul = false, bitisZaman = null, sonDolum = 0;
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
                '<span class="yon-sure" title="İşlem yapılmazsa kilitlenmeye kalan süre">' + svg('saat') + '<span class="yon-sure-yazi"></span></span>' +
                '<button type="button" class="yon-btn ikincil kucuk" data-is="kilitle">' + svg('kilit') + 'Kilitle</button>' +
              '</div>' +
              '<div class="yon-liste-gorunum">' +
                '<section class="yon-silinecek" aria-labelledby="yonSilinecekBaslik" hidden>' +
                  '<h3 class="yon-silinecek-baslik" id="yonSilinecekBaslik">' + svg('cop') + 'Silinecek hesaplar</h3>' +
                  '<p class="yon-silinecek-not">Süre dolunca kendiliğinden silinir.</p>' +
                  '<ul class="yon-silinecek-liste"></ul>' +
                '</section>' +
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

    kok.addEventListener('pointerdown', function (e) { zeminBasis = e.target === kok; });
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
    /* 2026-10-29: panelde yerel etkileşim "işlem" sayılır (aşağıda etkinlik). Kökte, YAKALAMA evresinde: etkileşim, onu
       işleyen dinleyiciden (tikla, aramanın Enter'ı, …) ÖNCE kaydedilir, cevap ne kadar çabuk gelirse gelsin o basışı
       taşır (kabarcıklanmada anında gelen cevap basıştan önce sayılıyordu: benimsenmiyor ya da boşuna tazele
       planlanıyordu; U1 tarayıcı testi). Zemin dahil. Yalnız gerçek kullanıcı olayı (isTrusted): programla tıklama
       sayılmaz. */
    ['pointerdown', 'keydown', 'input', 'wheel', 'click'].forEach(function (ad) { kok.addEventListener(ad, etkinlik, { capture: true, passive: true }); });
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
    if (e.target === kok) { var zeminden = zeminBasis; zeminBasis = false; if (zeminden && !mesgul()) kapat(); return; }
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
      case 'ac-dondur': case 'ac-sifre': case 'ac-oturum': case 'ac-yonetici-yap': case 'ac-yonetici-al': alanAc(is.slice(3), t); break;
      case 'vazgec': alanKapat(true); break;
      case 'dondur': dondur(t); break;
      case 'coz': coz(t); break;
      case 'sifre': sifreDegistir(t); break;
      case 'kilit-ac': kilitAc(t); break;
      case 'oturum-kapat': oturumKapat(t); break;
      case 'sil': sil(t); break;
      // Kutudaki düğmede data-ad var; karttakinde yok (kartın hesabı).
      case 'hemen-sil': if (t.hasAttribute('data-ad')) kutuIslem(t, 'hemen-sil'); else hemenSil(t); break;
      case 'geri-al': if (t.hasAttribute('data-ad')) kutuIslem(t, 'geri-al'); else geriAl(t); break;
      case 'yonetici-yap': yetkiDegistir(t, true); break;
      case 'yonetici-al': yetkiDegistir(t, false); break;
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
    /* 2026-10-29 Arda (seçenek 1): "panelde 30 dk hiçbir işlem yapılmazsa kilitlenir". "Süre doldu…" AYNEN (P1 çıkarımı:
       401 başka nedenle de gelir; eski sunucuya bağlıyken panel girişten 30 dk sonra kilitlenir). */
    q('.yon-kapi-not').textContent = neden === 'bitti'
      ? 'Süre doldu. Şifreni yazınca kaldığın yerden devam edersin.'
      : 'Panel kapanınca ya da 30 dakika işlem yapılmazsa kilitlenir.';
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
    var no = acilisNo;
    bekle(btn, true, 'kapi');
    cagir('giris', { token: t, sifre: sifre }).then(function (res) {
      bekle(btn, false, 'kapi');
      inp.value = '';
      /* Çağrı sürerken panel kapandı (× işlem sürerken de kapatır): yb YAZILMAZ, panel kilitli kalır. */
      if (no !== acilisNo || !kok || kok.hidden) return;
      if (typeof res.yb !== 'string' || !res.yb) throw { kod: 'bilinmiyor' };
      /* Yerel saatle (yukarıda: oturum). sahip: göç 0008; eski sunucu vermez → düğmeler görünmez. yenilenir
         (2026-10-29): sunucu her işlemde yeni yb verir ve tazele'yi tanır; eski sunucu vermez → bitiş girişten 30 dk,
         tazele hiç gitmez. */
      oturumYaz(res.yb, Date.now() + OTUZ_DK, !!(res.yonetici && res.yonetici.sahip === true), res.yenilenir === true);
      kapiGizle();
      sureTazele();
      zamanlayici();
      var sonra = devam; devam = null;
      if (typeof sonra === 'function') sonra();
      else if (!listeYuklendi && gorunum === 'liste') listeYukle();
      else if (gorunum === 'liste') bekleyenYukle();   // Kilitle'den dönüş: kutudaki süreler eskimiş olabilir
      ilkOdak();
    }).catch(function (h) {
      h = kodu(h);
      bekle(btn, false, 'kapi');
      if (sahip(OTURUMU_BITIREN, h.kod)) {   // öğrenci oturumu geçersiz: panel kapalı olsa da oturum biter
        kapat();
        if (window.Learner && typeof window.Learner.expire === 'function') window.Learner.expire(h.kod);
        return;
      }
      if (no !== acilisNo || !kok || kok.hidden) return;
      durumYaz('kapi', metin(h), 'hata');
      try { inp.select(); inp.focus(); } catch (e) {}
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
      if (sekme === 'hesap' && !q('.yon-hesaplar').hidden) oturumBitti(gorunum === 'kart' ? null : function () { listeYukle(); });
      return;
    }
    var dk = Math.max(1, Math.ceil((o.bitis - Date.now()) / 60000));
    q('.yon-sure-yazi').textContent = 'Açık · ' + dk + BB + 'dk';
    bekleyenSureTazele();
  }

  // ---------- silinecek hesapların kalan süresi (göç 0007) ----------
  /* "12 dk kaldı": yerel bitişten, dakika yukarı yuvarlanır (son dakikada da 1). */
  function kalanMetni(bitis) { return Math.max(1, Math.ceil((bitis - Date.now()) / 60000)) + BB + 'dk kaldı'; }
  /* Metinler sureTazele ile (15 sn'de bir) tazelenir. */
  function bekleyenSureTazele() {
    if (!kok) return;
    [].forEach.call(kok.querySelectorAll('[data-bitis]'), function (el) {
      var b = Number(el.getAttribute('data-bitis'));
      if (isFinite(b)) el.textContent = kalanMetni(b);
    });
  }
  /* Süre dolduğu AN bir kez: liste (ve kutu) ya da bekleyen kart sunucudan yeniden okunur; sunucu süresi
     dolanı önce temizler, satır gider. İki yenileme arası en az 5 sn (sunucu dolanı hâlâ döndürürse istek
     yağmuru olmasın). Yalnız GÖRÜNEN görünümün süreleri izlenir: kartta kartın kendi süresi, listede kutunun
     satırları (2026-10-26 inceleme bulgusu: kart açıkken gizli kutu satırının süresi geçince 5 sn'de bir boş
     zamanlayıcı kuruluyordu). Listeye dönüşte kutu ya yeniden yüklenir ya da izleme yeniden kurulur (listeyeDon). */
  function sureyiIzle() {
    clearTimeout(bitisZaman); bitisZaman = null;
    if (!kok || kok.hidden) return;
    var kap = q(gorunum === 'kart' ? '.yon-kart-gorunum' : '.yon-liste-gorunum');
    if (!kap) return;
    var enYakin = Infinity;
    [].forEach.call(kap.querySelectorAll('[data-bitis]'), function (el) {
      var b = Number(el.getAttribute('data-bitis'));
      if (isFinite(b) && b < enYakin) enYakin = b;
    });
    if (enYakin === Infinity) return;
    var sure = Math.max(enYakin - Date.now() + 300, sonDolum + 5000 - Date.now(), 0);
    if (sure < 2147483000) bitisZaman = setTimeout(sureDoldu, sure);
  }
  function sureDoldu() {
    bitisZaman = null;
    if (!kok || kok.hidden || !oturumOku()) return;
    sonDolum = Date.now();
    listeYuklendi = false;   // listede "Silinecek" etiketi ya da hesabın kendisi eskidi
    if (gorunum === 'liste') { listeYukle(); return; }
    var kartta = q('.yon-kart-gorunum [data-bitis]');
    if (kartta && Number(kartta.getAttribute('data-bitis')) <= Date.now() && secili) kartYukle(secili);
    else sureyiIzle();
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

  // ---------- yerel etkileşim → tazele (2026-10-29) ----------
  /* ANA OTURUMUN ÇIKARIMI (Arda'nın sözü değil): "çalışırken HİÇ kilitlenmez" yalnız sunucu istekleri sayılırsa tutmaz
     (uzun listeyi okurken, şifre ya da not yazarken panel kilitlenirdi). Panelin kökünde dokunma/tıklama, tuş, yazma ve
     tekerlek "işlem" sayılır; sunucuya iş gitmiyorsa en çok dakikada bir "tazele" ile taşınır. Fareyi yalnız gezdirmek,
     programla tıklama ve programla kaydırma sayılmaz. Yalnız sunucu "yenilenir" dediyse (giriş cevabı; eski sunucuya hiç
     gitmez). Başka istek yoldayken gönderilmez (onun cevabı da yeniler; kendi şifresi sürerken eski sürümlü tazele 401
     alıp paneli kilitlemesin). Etkileşimden en erken TAZELE_GECIKME sonra: aynı basışın kendi isteği önce yola çıkar,
     kapatan / kilitleyen basışta (×, Esc, zemin, Kilitle) zamanlayıcı oturumSil'le silinir. Bu bekleme yalnız zamanlayıcı
     kurulurken (ilk taşınmamış etkileşimde) sayılır: zamanlayıcı dolunca (zamanGeldi) sonraki etkileşimler gönderimi ileri
     itmez (2026-11-01, R2 incelemesi: zamanlayıcı her dolumda en son etkileşimle yeniden kuruluyordu; aralarında 1,5 sn
     boşluk olmayan yazma / kaydırma sürdükçe tazele hiç gitmiyor, yerel bitiş gelince panel ÇALIŞIRKEN kilitleniyordu).
     Panel kapalı / sayfa gizliyken yok: kapanınca oturum ve zamanlayıcı silinir (oturumSil).
     Düşen deneme (ağ, 500; P2 denetimi): kilitlemez, kullanıcıya bir şey yazmaz; TEK yeniden deneme hakkı doğar, en geç
     yerel bitişten TAZELE_PAY önce. O da düşerse yalnız YENİ etkileşimle (ağ yokken arka planda döngü kurulmaz).
     Sunucu tazele'yi tanımıyor (400 gecersiz-islem: README "tazele'yi kaldırma" yolu ya da geri alınmış sunucu): o oturumda
     bir daha gönderilmez (tazeleKapali; oturumSil sıfırlar), kullanıcıya bir şey yazmaz. YALNIZ tazele durur: sunucu işlem
     cevaplarında yb veriyorsa bitiş onlarla uzamayı sürdürür (2026-11-01, R2 incelemesi: 400 "yenilenir"i de kapatıyordu,
     geçişte panel işlemler sürerken de kilitleniyordu). Bilinen bedel (P2 Minor 9): oturum açıkken sunucu v1'e TAM geri
     alınır ve kendi şifresi değiştirilirse yerel sayaç sunucudakinden uzun gösterir; o yb'nin süresi dolunca ilk sunucu
     isteği 401 → kapı "Süre doldu…". */
  var sonEtkinlik = 0, sonDeneme = 0, tazeleZaman = null, tekrarHakki = false, tazeleKapali = false;
  function etkinlik(e) {
    if (e && e.isTrusted === false) return;
    sonEtkinlik = Date.now();
    tazelePlanla();
  }
  function tazelePlanla(zamanGeldi) {
    if (tazeleZaman || tazeleKapali || yolda.sayi || !kok || kok.hidden || document.visibilityState === 'hidden') return;
    var o = oturumOku();
    if (!o || o.yenilenir !== true) return;
    var yenileme = o.bitis - OTUZ_DK;
    if (sonEtkinlik <= yenileme) return;                      // her etkileşim bir yenilemeyle taşındı
    if (sonEtkinlik <= sonDeneme && !tekrarHakki) return;     // son deneme düştü, tekrar hakkı yok: yeni etkileşim bekler
    // Pencere (son yenileme / deneme + 60 sn); etkileşimin 1,5 sn'si yalnız zamanlayıcı kurulurken (dolunca beklemez).
    var zaman = Math.max(Math.max(yenileme, sonDeneme) + TAZELE_ARALIK, zamanGeldi === true ? 0 : sonEtkinlik + TAZELE_GECIKME);
    if (tekrarHakki) zaman = Math.min(zaman, o.bitis - TAZELE_PAY);   // düşen denemeden sonra: yerel bitişten önce bir kez
    var kalan = zaman - Date.now();
    if (kalan > 0) { tazeleZaman = setTimeout(function () { tazeleZaman = null; tazelePlanla(true); }, kalan); return; }
    tazeleGonder();
  }
  function tazeleGonder() {
    var no = oturumNo, tekrar = tekrarHakki;
    tekrarHakki = false;
    sonDeneme = Date.now();
    yonCagir('tazele', {}).catch(function (h) {
      if (no !== oturumNo || !kok || kok.hidden) return;
      h = kodu(h);
      if (h.kod === 'yonetici-oturumu-bitti') {
        // Başka istek yoldaysa onun cevabı belirler (kendi şifresi sürerken sürüm artmış olabilir).
        if (yolda.sayi) return;
        // sureTazele'deki gibi: kapı Hesaplar sekmesinde açılır; listede dönüşte liste yeniden okunur, kartta form yerinde.
        if (sekme === 'hesap' && !q('.yon-hesaplar').hidden) oturumBitti(gorunum === 'kart' ? null : function () { listeYukle(); });
        else oturumSil();
        return;
      }
      // Sunucu tazele'yi tanımıyor: bu oturumda bir daha denenmez, sessiz; bitiş işlem cevaplarıyla uzamayı sürdürür.
      if (h.kod === 'gecersiz-islem') { tazeleKapali = true; return; }
      // Ağ / 500 / bilinmiyor: kilitlemez, yazmaz (hataCoz ağ hatasını öbür çağrılardaki gibi günlüğe yazar).
      if (!tekrar) { tekrarHakki = true; clearTimeout(tazeleZaman); tazeleZaman = null; tazelePlanla(); }
    });
  }

  // ---------- Hesaplar sekmesi ----------
  function hesapCiz() {
    if (!oturumOku()) { kapiGoster(); return; }
    kapiGizle();
    sureTazele();
    zamanlayici();
    if (gorunum === 'liste' && !listeYuklendi) listeYukle();
  }

  /* Liste görünümünü baştan yükler: arama (kutudaki sorguyla) + "Silinecek hesaplar" kutusu. */
  function listeYukle(tamamMesaji) {
    ara(q('#yonAra').value, tamamMesaji);
    bekleyenYukle();
  }

  function gorunumSec(ad, yon) {
    gorunum = ad;
    clearTimeout(bitisZaman); bitisZaman = null;   // öbür görünümün süresi izlenmez (sureyiIzle)
    var liste = q('.yon-liste-gorunum'), kart = q('.yon-kart-gorunum');
    liste.hidden = ad !== 'liste';
    kart.hidden = ad !== 'kart';
    q('.yon-govde').scrollTop = 0;
    if (window.Hareket && typeof window.Hareket.adim === 'function') window.Hareket.adim(ad === 'kart' ? kart : liste, yon || 1);
  }

  function etiketler(h) {
    var e = '';
    if (String(h.username || '') === benimAdim()) e += '<span class="yon-etiket sen">Sen</span>';
    // Göç 0008: sahip yönetici de olduğu için tek etiket "Sahip" (ikisi yan yana dar ekranda sıkışırdı).
    if (h.sahip === true) e += '<span class="yon-etiket sahip">Sahip</span>';
    else if (h.yonetici === true) e += '<span class="yon-etiket yon">Yönetici</span>';
    if (h.donduruldu || h.donduruldu_at) e += '<span class="yon-etiket buz">Donduruldu</span>';
    if (h.silinecek === true) e += '<span class="yon-etiket sil">Silinecek</span>';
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
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(function () { ara(sorgu); bekleyenYukle(); }); return; }
      durumYaz('liste', metin(h), 'hata');
    });
  }

  // ---------- silinecek hesaplar kutusu (göç 0007) ----------
  /* Bekleyenleri sunucudan okur. Okunamazsa kutu SESSİZCE gizlenir, liste durum satırı ezilmez: eski sunucu
     bu işlemi tanımaz (gecersiz-islem; yalnız learner-admin geri alınırsa: dağıtımda learner-admin siteden önce,
     supabase/README.md "Silme beklemesi"), ağ hatasını arama zaten söyler. */
  function bekleyenYukle() {
    var no = ++bekleyenNo;
    yonCagir('silinecekler', {}).then(function (res) {
      if (no !== bekleyenNo || !kok || kok.hidden) return;
      var simdi = Date.now();
      bekleyenler = (Array.isArray(res.hesaplar) ? res.hesaplar : []).map(function (h) {
        h = h || {};
        return { username: String(h.username || ''), display_name: String(h.display_name || ''),
          bitis: simdi + Math.max(0, Number(h.kalan_sn) || 0) * 1000 };
      }).filter(function (b) { return !!b.username; });
      bekleyenCiz();
    }).catch(function (h) {
      if (no !== bekleyenNo || !kok || kok.hidden) return;
      h = kodu(h);
      bekleyenler = [];
      bekleyenCiz();
      if (h.kod === 'yonetici-oturumu-bitti') {
        // Arama da aynı cevabı alıp kapıyı açmış olabilir (devamı kutuyu da yükler); açmadıysa burada açılır.
        if (q('.yon-kapi-yer').hidden) oturumBitti(function () { listeYukle(); });
        return;
      }
      try { console.error('[yonetici] silinecek hesaplar okunamadı:', h.kod); } catch (e) {}
    });
  }

  /* odak: { ad, is } ya da yok. Yeniden çizim odaktaki düğmeyi DOM'dan siler (2026-10-26 inceleme bulgusu: odak
     BODY'ye düşüyordu): odak aynı hesabın aynı düğmesine döner, satır gittiyse arama kutusuna. Kendiliğinden
     tazelemede odak buradan okunur; işlem hatasında düğme "Bekle…" olurken odak zaten düşmüştü, kutuIslem verir. */
  function bekleyenCiz(odak) {
    var kutu = q('.yon-silinecek'), ul = q('.yon-silinecek-liste');
    if (!kutu || !ul) return;
    var a = document.activeElement;
    if (!odak && a && a !== ul && ul.contains(a)) odak = { ad: a.getAttribute('data-ad'), is: a.getAttribute('data-is') };
    /* Sunucudan gelen her metin esc() ile (görünen adı çocuk yazıyor). Düğmelerin erişilebilir adı hesabı
       söyler: liste satırlarında yalnız "Hemen sil" yazıyor, ekran okuyucu hangisi olduğunu bilsin. Boşluklar
       yalnız metin okunurken sözcükler birleşmesin diye (ızgara ve esnek kutu onları göstermez). */
    ul.innerHTML = bekleyenler.map(function (b) {
      var ad = esc(b.username);
      return '<li class="yon-silinecek-satir" data-ad="' + ad + '">' +
        '<span class="yon-silinecek-kim"><span class="yon-silinecek-ad">' + esc(b.display_name || b.username) + '</span> ' +
          '<span class="yon-silinecek-kadi">@' + ad + '</span></span> ' +
        '<span class="yon-silinecek-sure" title="Kalan süre">' + svg('saat') + '<span data-bitis="' + b.bitis + '">' + kalanMetni(b.bitis) + '</span></span> ' +
        '<span class="yon-silinecek-dugmeler">' +
          '<button type="button" class="yon-btn ikincil kucuk" data-is="geri-al" data-ad="' + ad + '" aria-label="Geri al: @' + ad + '">Geri al</button> ' +
          '<button type="button" class="yon-btn tehlike kucuk" data-is="hemen-sil" data-ad="' + ad + '" aria-label="Hemen sil: @' + ad + '">Hemen sil</button>' +
        '</span>' +
      '</li>';
    }).join('');
    kutu.hidden = bekleyenler.length === 0;
    sustur();
    if (odak) {
      var hedef = [].filter.call(ul.querySelectorAll('button'), function (b) {
        return b.getAttribute('data-ad') === odak.ad && b.getAttribute('data-is') === odak.is;
      })[0];
      try { (hedef || q('#yonAra')).focus({ preventScroll: true }); } catch (e) {}
    }
    sureyiIzle();
  }

  /* Kutudaki Geri al / Hemen sil. Hemen sil ONAY SORMAZ (Arda: "ona basınca gitsin direkt"; onayı silmeye
     alırken kullanıcı adını yazarak verdi). Çağrı sürerken kutunun bütün düğmeleri kapalı: çift tık iki hesabı
     silmesin. Başarıda satır gider, liste ve kutu tazelenir, odak arama kutusuna (yıkıcı bir düğmeye değil). */
  function kutuIslem(btn, islem) {
    var ad = btn.getAttribute('data-ad');
    if (!ad || kutuMesgul) return;
    /* Odak düğmeler kapanmadan alınır (kapanan düğmeden odak BODY'ye düşer); hatada aynı düğmeye döner. */
    var a = document.activeElement;
    var odak = (a && a !== q('.yon-silinecek') && q('.yon-silinecek').contains(a)) ? { ad: a.getAttribute('data-ad'), is: a.getAttribute('data-is') } : null;
    kutuMesgul = true;
    [].forEach.call(q('.yon-silinecek').querySelectorAll('button'), function (b) { if (b !== btn) b.disabled = true; });
    durumYaz('liste', '');
    bekle(btn, true, 'liste');
    yonCagir(islem, { username: ad }).then(function (res) {
      kutuMesgul = false;
      if (!kok || kok.hidden) return;
      if (islem === 'hemen-sil' && (!res || res.silindi !== true)) throw { kod: 'bilinmiyor' };
      bekleyenler = bekleyenler.filter(function (b) { return b.username !== ad; });
      bekleyenCiz();
      listeYukle('@' + ad + (islem === 'hemen-sil' ? ' silindi.' : ' geri alındı.'));
      try { q('#yonAra').focus({ preventScroll: true }); } catch (e) {}
    }).catch(function (h) {
      kutuMesgul = false;
      if (!kok || kok.hidden) return;
      h = kodu(h);
      var bitti = h.kod === 'yonetici-oturumu-bitti';
      bekleyenCiz(bitti ? null : odak);   // yeni çizim: düğmeler yeniden etkin, odak basılan düğmeye (kapı açılacaksa şifreye)
      if (bitti) {
        oturumBitti(function () { durumYaz('liste', 'Panel yeniden açıldı. İşlemi tekrar başlat.'); bekleyenYukle(); });
        return;
      }
      durumYaz('liste', metin(h), 'hata');
      // Satır eskimiş olabilir (o arada silindi, süresi doldu ya da geri alındı): kutu tazelenir, hata yerinde kalır.
      if (h.kod === 'bulunamadi' || h.kod === 'silme-beklemiyor') { listeYuklendi = false; bekleyenYukle(); }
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
    if (!listeYuklendi) listeYukle();
    else sureyiIzle();   // kart açıkken süresi dolan kutu satırı şimdi tazelenir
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

  /* tamamMesaji: işlemden sonra kart yeniden yüklenince durum satırında kalacak sonuç; tur 'hata' ise
     kırmızı (ör. hesap o arada silmeye alınmış: kart güncel hâliyle, sebep yerinde). */
  function kartYukle(ad, tamamMesaji, tur) {
    var no = ++kartNo;
    durumYaz('kart', 'Yükleniyor…');
    var sabir = setTimeout(function () { if (no === kartNo) durumYaz('kart', SABIR); }, 3500);
    yonCagir('bilgi', { username: ad }).then(function (res) {
      clearTimeout(sabir);
      if (no !== kartNo || secili !== ad) return;
      if (!res.hesap || typeof res.hesap !== 'object') throw { kod: 'bilinmiyor' };
      var odakGeride = !!(document.activeElement && document.activeElement.classList.contains('yon-geri'));
      kartCiz(res.hesap);
      if (tamamMesaji) { durumYaz('kart', tamamMesaji, tur || 'tamam'); islemeOdak(); }
      else {
        durumYaz('kart', '');   // aynı düğüm kaldı: "Yükleniyor…" silinir
        if (odakGeride) { try { q('.yon-geri').focus({ preventScroll: true }); } catch (e) {} }
      }
    }).catch(function (h) {
      clearTimeout(sabir);
      if (no !== kartNo || secili !== ad) return;
      h = kodu(h);
      if (h.kod === 'yonetici-oturumu-bitti') { oturumBitti(function () { kartYukle(ad); }); return; }
      if (bekleyenGitti(h, ad)) return;
      durumYaz('kart', metin(h), 'hata');
    });
  }
  /* Silinmeyi bekleyen hesabın kartı açıkken hesap artık yok (404): süresi doldu ve sunucu sildi, ya da başka
     yerden Hemen sil. Kart bayat kalmaz (2026-10-26 inceleme bulgusu: "1 dk kaldı" ve etkin Geri al / Hemen sil
     altında "hesap yok" duruyordu): listeye dönülür, sonuç söylenir. Bekleyen olmayan kartta 404 eskisi gibi
     kartta yazılır. */
  function bekleyenGitti(h, ad) {
    if (h.kod !== 'bulunamadi' || !q('.yon-kart-gorunum .yon-bekliyor')) return false;
    listeyeGec('@' + ad + ' silindi.');
    return true;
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

  /* 'sil': göç 0007'den önceki kayıtlar (o zaman anında siliyordu). */
  var ISLEM_AD = {
    'panel-giris': 'Panel açıldı', 'panel-giris-red': 'Panel şifresi yanlış', 'yetkisiz': 'Yetkisiz deneme',
    'dondur': 'Donduruldu', 'coz': 'Çözüldü', 'sifre': 'Şifre değişti', 'kilit-ac': 'Giriş kilidi açıldı',
    'oturum-kapat': 'Oturumlar kapandı', 'sil': 'Silindi',
    'silmeye-al': 'Silmeye alındı', 'hemen-sil': 'Hemen silindi', 'geri-al': 'Silme geri alındı',
    'yonetici-yap': 'Yönetici yapıldı', 'yonetici-al': 'Yöneticilikten alındı'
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
    /* Silinmeyi bekleyen hesap (göç 0007): yalnız Geri al ve Hemen sil; sunucu öbürlerini 409 ile reddeder. */
    var bekliyor = !ben && h.silinecek === true;
    var bitis = bekliyor ? Date.now() + Math.max(0, Number(h.silinecek_kalan_sn) || 0) * 1000 : 0;
    var kapali = korumali || bekliyor;
    var kilit = kilitDurumu(h.kilit);
    /* Göç 0008: yönetici yap / al yalnız SAHİBİN oturumunda ve başkasının kartında (sahibin kendi kartı "ben"; ikinci
       bir sahip yok). Yetki değil: sunucu her istekte denetler. */
    var yetkiVer = sahipOturumu() && !ben && h.sahip !== true;
    var dugmeler = [];
    if (ben) {
      dugmeler.push(islemDugme('ac-sifre', 'anahtar', 'Şifremi değiştir'));
      dugmeler.push(islemDugme('kilit-ac', 'acikKilit', 'Kilidi aç', !kilit.kilitli, kilit.kilitli ? '' : 'Hesap kilitli değil'));
      // Uzun yazılı düğme iki sütunu kaplar: iki satıra kırılıp ızgarada boşluk bırakıyordu.
      dugmeler.push(islemDugme('ac-oturum', 'cikis', 'Diğer cihazlardaki oturumlarımı kapat', false, '', true));
    } else {
      // Çöz de korumalı (2026-10-26 F: sunucu başka yöneticiyi çözmez; donmuş yönetici yalnız elle SQL'le olur).
      dugmeler.push(donmus ? islemDugme('coz', 'gunes', 'Çöz', kapali) : islemDugme('ac-dondur', 'kar', 'Dondur', kapali));
      dugmeler.push(islemDugme('ac-sifre', 'anahtar', 'Şifre değiştir', kapali));
      dugmeler.push(islemDugme('kilit-ac', 'acikKilit', 'Kilidi aç', kapali || !kilit.kilitli, kilit.kilitli || kapali ? '' : 'Hesap kilitli değil'));
      dugmeler.push(islemDugme('ac-oturum', 'cikis', 'Oturumlarını kapat', kapali));
      /* Geniş: ızgaranın tek sütunlu son satırı (dört düğmenin altında). Donmuş ya da bekleyen hesapta görünür ama
         kapalı, nedeni üstünde (Kurallar: kontrol gizlenerek kilitlenmez; korumalı kartın düğmeleri de böyle). */
      if (yetkiVer && h.yonetici === true) {
        dugmeler.push(islemDugme('ac-yonetici-al', 'kalkan', 'Yöneticilikten al', bekliyor, '', true));
      } else if (yetkiVer) {
        dugmeler.push(islemDugme('ac-yonetici-yap', 'kalkan', 'Yönetici yap', donmus || bekliyor,
          donmus ? 'Donmuş hesap yönetici yapılamaz' : bekliyor ? 'Silinmeyi bekleyen hesap yönetici yapılamaz' : '', true));
      }
    }
    /* 2026-10-26 F: "kilit açma" (sunucu artık reddediyor); kapalı "Yönetici yap"ın nedeni yalnız title'da kalmasın (klavye
       ve dokunmatikte okunmuyordu): donmuş kartta açıklama satırında. Bekleyen yöneticide (yalnız elle SQL'le olur)
       "Yöneticilikten al" da kapalı: "önce yöneticilikten al" denmez. */
    var aciklama = ben ? 'Kendi hesabın: dondurma ve silme kapalı.'
      : korumali ? 'Yönetici hesabı korumalı: dondurma, şifre, kilit açma, oturum kapatma ve silme kapalı.' + (yetkiVer && !bekliyor ? ' Bunlar için önce yöneticilikten al.' : '')
      : bekliyor ? 'Silinmeyi bekleyen hesapta yalnız Geri al ve Hemen sil yapılır.'
      : yetkiVer && donmus ? 'Donmuş hesap yönetici yapılamaz; önce çöz.' : '';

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
      (bekliyor
        ? '<div class="yon-bekliyor">' + svg('cop') + '<div class="yon-bekliyor-metin"><b>Silinecek</b> ' +
            '<span class="yon-bekliyor-sure" data-bitis="' + bitis + '">' + kalanMetni(bitis) + '</span>' +
            '<p>Süre dolunca hesap bütün verisiyle kendiliğinden silinir. Bu sürede giriş yapamaz.</p>' +
            '<div class="yon-dugmeler">' +
              '<button type="button" class="yon-btn ikincil kucuk" data-is="geri-al">Geri al</button>' +
              '<button type="button" class="yon-btn tehlike kucuk" data-is="hemen-sil">Hemen sil</button>' +
            '</div></div></div>'
        : '') +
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
    /* Silme 30 dk bekletir (Arda 2026-10-25): metin bunu kısaca söyler; bekleyen hesapta bölge yok (yerinde
       bekleme kutusu: Geri al / Hemen sil). */
    var alt =
      (ben || korumali || bekliyor ? '' :
        '<section class="yon-tehlike" aria-labelledby="yonTehlikeBaslik">' +
          '<h4 id="yonTehlikeBaslik">' + svg('cop') + 'Tehlikeli bölge</h4>' +
          '<p>Hesap 30 dakika bekler, sonra bütün ilerlemesi ve rozetleriyle kalıcı olarak silinir. Beklerken giriş yapamaz.</p>' +
          '<label class="yon-etiket-ad" for="yonSilOnay">Silmek için kullanıcı adını aynen yaz: <b>' + esc(ad) + '</b></label>' +
          '<input type="text" id="yonSilOnay" class="yon-girdi" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false">' +
          '<button type="button" class="yon-btn tehlike genis" data-is="sil" disabled>' + svg('cop') + 'Sil</button>' +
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
    sureyiIzle();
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
    /* Onay açıklaması işlem düğmesine bağlı (2026-10-26 F, C-arayuz bulgusu): odak düğmeye gelince ekran okuyucu ne
       olacağını da okur. Aynı anda tek alan açık: kimlik tek. */
    var notKimlik = ' id="yonIslemNot"', notBagi = ' aria-describedby="yonIslemNot"';
    if (tur === 'dondur') {
      html = '<p class="yon-aciklama"' + notKimlik + '>Dondurulan hesap giriş yapamaz, açık oturumları kapanır. İlerlemesi silinmez.</p>' +
        '<label class="yon-etiket-ad" for="yonDondurNot">Not <small>isteğe bağlı, yalnız yöneticiler görür</small></label>' +
        '<input type="text" id="yonDondurNot" class="yon-girdi" maxlength="200" autocomplete="off">' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="dondur"' + notBagi + '>' + svg('kar') + 'Dondur</button></div>';
    } else if (tur === 'sifre') {
      /* YALNIZ ELLE (Arda, 2026-10-24): kişinin kendi seçtiği şifre yazılır, panel üretmez. */
      html = '<label class="yon-etiket-ad" for="yonYeniSifre">Yeni şifre</label>' +
        '<div class="yon-sifre"><input type="password" id="yonYeniSifre" class="yon-girdi" maxlength="72" autocomplete="new-password" spellcheck="false" aria-describedby="yonSifreNot">' +
          '<button type="button" class="yon-goz" data-goz="yonYeniSifre" aria-label="Şifreyi göster" aria-pressed="false">👁</button></div>' +
        '<p class="yon-aciklama" id="yonSifreNot">' + (ben ? 'Bu cihaz açık kalır, öbür cihazlardaki oturumların kapanır.' : 'Şifreyi kişiye sor, onun seçtiğini yaz. Öbür cihazlardaki oturumları kapanır.') + '</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="sifre">' + svg('anahtar') + 'Şifreyi değiştir</button></div>';
    } else if (tur === 'oturum') {
      html = '<p class="yon-aciklama"' + notKimlik + '>' + (ben ? 'Öbür cihazlardaki oturumların kapanır. Bu cihaz açık kalır.' : 'Bu hesap bütün cihazlarda çıkış yapar, yeniden girmesi gerekir.') + '</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="oturum-kapat"' + notBagi + '>' + svg('cikis') + 'Oturumları kapat</button></div>';
    } else if (tur === 'yonetici-yap') {
      /* Göç 0008, tek adımlı onay: başkalarını silme yetkisi verir. Metin Arda'nın seçtiği "Tam yetki"nin kendisi. */
      html = '<p class="yon-aciklama"' + notKimlik + '>Paneli kendi şifresiyle açar; hesap arar, dondurur, şifre değiştirir, siler. Sana ve öbür yöneticilere dokunamaz, kimseyi yönetici yapamaz.</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="yonetici-yap"' + notBagi + '>' + svg('kalkan') + 'Yönetici yap</button></div>';
    } else if (tur === 'yonetici-al') {
      /* 2026-10-26 F (C-arayuz bulgusu): eski metin "açık paneli de kapanır" diyordu; açık panel kapanmaz, bir sonraki
         işlemde sunucu reddeder ve şifre kapısı gelir (başlık düğmesi sonraki senkronda gider). */
      html = '<p class="yon-aciklama"' + notKimlik + '>Paneli artık açamaz; açık paneli bir sonraki işlemde kilitlenir. Hesabı ve ilerlemesi yerinde kalır.</p>' +
        '<div class="yon-dugmeler"><button type="button" class="yon-btn ikincil" data-is="vazgec">Vazgeç</button>' +
        '<button type="button" class="yon-btn ana" data-is="yonetici-al"' + notBagi + '>' + svg('kalkan') + 'Yöneticilikten al</button></div>';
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
    /* 2026-10-29: senkron duraklarken de istek "yolda" sayılır: araya eski sürümlü bir tazele girip şifre değiştikten
       sonra 401 almasın (hazir hiç reddetmez). */
    var y = yolda;
    y.sayi++;
    hazir.then(function () {
      y.sayi--;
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
      /* Hesap o arada başka yerden silmeye alındı ya da geri alındı (göç 0007), yönetici yapıldı, alındı ya da dondu (göç
         0008): kart güncel hâliyle yeniden okunur, sebep kırmızı kalır (bekleyen hesabın kartında yalnız Geri al ve Hemen
         sil açık). "Yalnız sahip" denirse oturumdaki sahip bilgisi eskimiştir: düşer, kart düğmesiz çizilir. */
      if (sahip(KARTI_TAZELEYEN, h.kod)) {
        if (h.kod === 'yalniz-sahip') sahiplikDussun();
        alanKapat();
        listeYuklendi = false;
        kartYukle(ad, metin(h), 'hata');
        return;
      }
      if (bekleyenGitti(h, ad)) return;   // bekleyen kartta Geri al / Hemen sil: hesap o arada silinmiş
      durumYaz('kart', metin(h), 'hata');
      if (islem === 'sil') silOnayTazele();
    });
  }
  /* Kart yeniden çizilince basılan düğme DOM'dan gider; odak boşa düşmesin
     diye kartın ilk etkin işlem düğmesine geçer (dondurunca "Çöz"); hepsi kapalıysa
     (silinmeyi bekleyen hesap) bekleme kutusunun ilk düğmesine (Geri al). */
  function islemeOdak() {
    var b = q('.yon-islemler .yon-islem:not(:disabled)') || q('.yon-bekliyor button');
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
  /* Sil = 30 dk sonra silinir (göç 0007; sunucu { silinecek, kalan_sn }). Eski sunucu hâlâ anında siler
     ({ silindi }): sonuç metni doğrusunu söyler, ama onay metni 30 dk bekleme vaat ediyor; bu yüzden dağıtımda
     learner-admin siteden ÖNCE (2026-10-26 inceleme bulgusu, supabase/README.md "Silme beklemesi"). */
  function sil(btn) {
    var inp = q('#yonSilOnay');
    if (!inp || inp.value.trim() !== secili) { silOnayTazele(); return; }
    var onay = inp.value.trim();
    islemYap(btn, 'sil', { onay: onay }, function (res, ad) {
      var mesaj = res && res.silinecek === true ? '@' + ad + ' 30 dakika sonra silinecek.'
        : res && res.silindi === true ? '@' + ad + ' silindi.' : '';
      if (!mesaj) { durumYaz('kart', MESAJ.bilinmiyor, 'hata'); return; }
      listeyeGec(mesaj);
    });
  }
  /* Kart kapanır, liste (ve kutu) sonuç metniyle yeniden yüklenir; odak arama kutusunda. */
  function listeyeGec(mesaj) {
    secili = null; kartNo++;
    q('.yon-kart-gorunum').innerHTML = '';
    gorunumSec('liste', -1);
    listeYukle(mesaj);
    try { q('#yonAra').focus(); } catch (e) {}
  }
  /* Kartta Hemen sil: onay SORMAZ (kutudakiyle aynı). */
  function hemenSil(btn) {
    islemYap(btn, 'hemen-sil', {}, function (res, ad) {
      if (!res || res.silindi !== true) { durumYaz('kart', MESAJ.bilinmiyor, 'hata'); return; }
      listeyeGec('@' + ad + ' silindi.');
    });
  }
  /* Kartta Geri al (ana oturumun çıkarımı; dosya başı): hesap eski hâline döner, kart tazelenir. */
  function geriAl(btn) {
    islemYap(btn, 'geri-al', {}, function (res) { hesapTazele(res, 'Silme geri alındı.'); });
  }
  /* Yönetici yap / Yöneticilikten al (göç 0008; onayı satır içi alanda verildi). Sunucu güncel kartı döner: etiket ve
     düğmeler yeniden çizilir, sonuç durum satırında; odak kartın ilk etkin işlem düğmesine. */
  function yetkiDegistir(btn, ver) {
    islemYap(btn, ver ? 'yonetici-yap' : 'yonetici-al', {}, function (res, ad) {
      hesapTazele(res, '@' + ad + (ver ? ' artık yönetici.' : ' artık yönetici değil.'));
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
    araNo++; kartNo++; kayitNo++; bekleyenNo++;
    clearTimeout(araZaman); clearTimeout(bitisZaman); bitisZaman = null;
    bekleyenler = []; kutuMesgul = false;
    q('.yon-silinecek-liste').innerHTML = '';
    q('.yon-silinecek').hidden = true;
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
    acilisNo++;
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
  /* Kapanınca KİLİTLENİR (Arda 2026-10-25: "panel kapanınca kilitlensin"): yönetici oturumu silinir, yeniden
     açınca şifre sorulur. Yolları: × (işlem sürerken de), Esc ve zemine tıklama (işlem sürmüyorsa), giriş
     kapısı açılırken (learner-ui), başka ekrana geçiş (visibilitychange, işlem sürerken de) ve sayfadan
     ayrılma (pagehide; ikisi aşağıda). Sürmekte olan şifre çağrısının yb'si de yazılmaz (acilisNo). */
  function kapat() {
    if (!kok || kok.hidden) return;
    kok.hidden = true;
    acilisNo++;
    oturumSil();
    clearInterval(sayac); clearTimeout(sonZaman); clearTimeout(araZaman); clearTimeout(bitisZaman);
    araNo++; kartNo++; kayitNo++; bekleyenNo++;
    secili = null; devam = null; kutuMesgul = false;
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

  /* Açılışta panel HEP kapalı: sekmede kalan her yb eskidir (sessionStorage yenilemede ve aynı sekmede
     başka sayfaya geçişte durur), koşulsuz silinir (Arda 2026-10-25: "panel kapanınca kilitlensin";
     2026-10-24'te yalnız süresi geçmiş ya da başka kullanıcı adına yazılmış yb siliniyordu, learner.js
     de açılışta bakıyor). */
  oturumSil();
  /* Sayfadan ayrılırken (yenileme, sitede başka sayfa, sekmeyi kapatma) panel kapanır ve kilitlenir: geri
     tuşuyla önbellekten (bfcache) dönen sayfa açık panel ve yb ile gelmesin. */
  window.addEventListener('pagehide', function () { kapat(); oturumSil(); });
  /* Başka ekrana geçiş (2026-10-26; Arda'nın "panel kapanınca kilitlensin" kararının ana oturum açıklaması:
     "kapat düğmesi, Esc, dışına tıklama, başka ekrana geçiş, sayfa yenileme ya da sayfadan ayrılma"): sayfa
     gizlenince (sekme ya da uygulama değişimi, pencereyi küçültme, ekran kilidi) panel kapanır ve kilitlenir;
     ortak bilgisayarda yönetici başka ekrandayken açık panel beklemesin. Odak kaybı (blur: adres çubuğu, yan
     yana pencere) kapatmaz: sayfa görünür kalıyor. */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { kapat(); oturumSil(); }
  });

  window.Yonetici = {
    ADMIN: ADMIN, hesap: hesap, aktif: aktif, ayarla: ayarla, dugme: dugme, ac: ac, kapat: kapat,
    bayrakTazele: bayrakTazele,   // learner.js: sunucunun yönetici bayrağı değişince (göç 0008)
    get acik() { return !!kok && !kok.hidden; }
  };
})();
