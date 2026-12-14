/* ============================================================
   learner-ui.js — Giriş ekranı ve köşedeki profil rozeti
   ============================================================
   Öğrenci KULLANICI ADI + ŞİFRE ile girer (karar:
   docs/superpowers/specs/2026-09-16-kullanici-adi-sifre.md).
   Bu dosya iki şey üretir:

   1. window.LearnerUI.requireAccount() — hesabı olmayan çocuğa
      KİLİTLİ giriş ekranı açar: ✕ yok, Esc yok, dışarı tık yok.
      Her sayfada (portal ve bütün ders sayfaları) çağrılır;
      "hesabı olmayan erişemez" kuralı bir uyarı metni değil,
      arayüz kısıtıdır.

   2. window.LearnerUI.mountBadge() — her sayfada otomatik
      kendini ekler (fx.js'in HUD'u gibi). Oturum varsa öğrencinin
      adını ve kullanıcı adını gösterir.

   Ekran dili SEVİYEYE göre değişir (yaştan hesaplanıyor): küçükte
   "kutu", 14 yaş ve üzerinde "hesap". Aynı siteyi 9. sınıf da
   kullanıyor; akış ve alanlar aynı, yalnızca sözcükler değişir.

   Bağımlılıklar: window.Learner (learner.js), window.FX (fx.js,
   ses/kutlama için), window.Dersler (dersler.js, ilk derse yönlendirme
   için), varsa window.LessonEngine (ders sayfalarında kopyalama toast'ı
   için — portal.html'de yok, o yüzden burada KENDİ pano yedek zinciri
   de var).
   ============================================================ */

(function () {
  'use strict';

  /* ---------- Ekran dili: seviyeye göre ----------
     level sunucuda yaştan hesaplanıyor (1: ≤13, 2: 14-15, 3: 16+).
     Arda: "9. sınıf aynı siteyi kullanabilir." Çocuk dili büyüğü
     iter, büyük dili çocuğu yabancılaştırır; ikisini de tek akışta
     tutmanın yolu sözcükleri ayırmak. */
  function sozluk(level) {
    var kucuk = !level || level <= 1;
    return {
      kucuk: kucuk,
      yer: kucuk ? 'kutun' : 'hesabın',
      acBaslik: kucuk ? 'Kutunu açalım' : 'Hesabını oluşturalım',
      hazirBaslik: kucuk ? 'Kutun hazır!' : 'Hesabın hazır!',
      eyebrowIkon: kucuk ? 'konfeti' : '', eyebrow: kucuk ? 'Kutun Hazır' : 'Hesap oluşturuldu',
      girisBaslik: kucuk ? 'Kutuna gir' : 'Giriş yap'
    };
  }

  /* Yaştan seviye — supabase/functions/learner-register içindeki
     computeLevel ile AYNI eşikler. İkisi ayrışırsa çocuk kayıt
     ekranında bir dil, girişte başka bir dil görür. */
  function seviyeTahmin(age) {
    if (!age || age <= 13) return 1;
    if (age <= 15) return 2;
    return 3;
  }

  /* Kullanıcı adı indirgemesi — supabase/functions/_shared/username.ts
     ile aynı kural. Çocuk "Ayşe" yazar, sunucu "ayse" arar; iki taraf
     ayrışırsa çocuk kendi adını doğru yazdığı hâlde giremez. */
  function normalizeUsername(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\s_]+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  function usernameError(name) {
    if (!name) return 'Kullanıcı adı yazmalısın.';
    if (name.length < 3) return 'Kullanıcı adı en az 3 harf olmalı.';
    if (name.length > 16) return 'Kullanıcı adı en fazla 16 harf olabilir.';
    return null;
  }

  function passwordError(pw) {
    if (!pw) return 'Şifre yazmalısın.';
    if (pw.length < 4) return 'Şifre en az 4 karakter olmalı.';
    return null;
  }

  /* Kurtarma kelimesi kuralı — supabase/functions/_shared/recovery.ts ile
     AYNI liste ve eşik. Neden var, orada yazıyor (kısaca: "kedi" yazan
     çocuğun hesabı sınıfta tahminle açılıyordu). Girdi indirgenmiş olmalı. */
  var KURTARMA_MIN = 5;
  var YAYGIN_KELIME = ('kedi kopek kus balik aslan kaplan tavsan zurafa maymun ayi kurt tilki inek ' +
    'koyun keci tavuk ordek kelebek yilan kaplumbaga penguen panda yunus hamster papagan kanarya ' +
    'sincap baykus kartal ejderha dinozor unicorn kirmizi mavi yesil sari mor pembe siyah beyaz ' +
    'turuncu pizza cikolata dondurma elma cilek karpuz makarna hamburger futbol basketbol voleybol ' +
    'galatasaray fenerbahce besiktas trabzonspor anne anneanne babaanne baba abla kardes deneyap ' +
    'sifre sifrem parola robot araba minecraft roblox fortnite oyun okul ogretmen istanbul ankara ' +
    'izmir turkiye ataturk 12345 123456 1234567 12345678 abcde qwerty').split(' ');

  function kurtarmaHatasi(rec, username) {
    if (!rec) return 'Kurtarma kelimesi yazmalısın.';
    if (rec.length < KURTARMA_MIN) return 'Kurtarma kelimen en az ' + KURTARMA_MIN + ' harf olsun.';
    if (rec === username) return 'Kurtarma kelimen kullanıcı adınla aynı olmasın.';
    if (YAYGIN_KELIME.indexOf(rec) !== -1 || YAYGIN_KELIME.indexOf(rec.replace(/[0-9-]+$/, '')) !== -1) {
      return 'Bu kelimeyi herkes tahmin eder. İki kelimeyi birleştir, örneğin uçan-patates.';
    }
    return null;
  }

  /* Adından kullanıcı adı önerilir. Beş alanlı bir formu 10 yaşındaki
     çocuk dolduramaz; öneri yazma yükünü alır, karar çocukta kalır
     (alan düzenlenebilir). */
  function onerilenKullaniciAdi(name) {
    var kok = normalizeUsername(name).slice(0, 12) || 'mucit';
    return kok + String(Math.floor(Math.random() * 90) + 10);
  }

  /* Rozet avatarı: hayvan emojisi gitti (giriş kodu ile birlikte),
     yerine çocuğun kendi baş harfi. */
  function basHarf(name) {
    var ch = String(name || '?').trim().charAt(0);
    return ch ? ch.toLocaleUpperCase('tr') : '?';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ============================================================
  // PANO KOPYALAMA — LessonEngine varsa onu kullan (ders sayfaları),
  // yoksa (portal.html) aynı yedek zinciri burada
  // tekrar kurulur: clipboard API -> gizli textarea -> prompt().
  // navigator.clipboard hiçbir yerde DOĞRUDAN çağrılmıyor.
  // ============================================================
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var okExec = document.execCommand('copy');
      document.body.removeChild(ta);
      if (okExec) return true;
    } catch (e) { /* aşağıdaki prompt'a düşülür */ }
    window.prompt('Kopyalamak için Ctrl+C, sonra Enter:', text);
    return 'manual';
  }

  function copyTextFallback(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; })
        .catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  /* btn: geri bildirimin göründüğü buton elemanı. Döner: Promise<boolean> (gerçekten kopyalandı mı). */
  function copyCode(text, btn) {
    var promise = (window.LessonEngine && typeof LessonEngine.copyWithToast === 'function')
      ? LessonEngine.copyWithToast(text, 'Kod kopyalandı!', function () { if (window.FX) FX.copied(btn); })
      : copyTextFallback(text).then(function (res) {
          if (res === 'manual') return false;
          if (window.FX) FX.copied(btn);
          return true;
        });

    return promise.then(function (copied) {
      if (!btn) return copied;
      var original = btn.getAttribute('data-label') || btn.textContent;
      btn.setAttribute('data-label', original);
      if (copied) {
        btn.classList.add('copied');
        btn.textContent = 'Kopyalandı! ✓';
      } else {
        btn.textContent = 'Kopyalama kutusu açıldı — Ctrl+C ile kopyala';
      }
      clearTimeout(btn._resetTimer);
      btn._resetTimer = setTimeout(function () {
        btn.classList.remove('copied');
        btn.textContent = original;
      }, 1800);
      return copied;
    });
  }

  // ============================================================
  // HATA METİNLERİ — sunucu kodu + kendi mesajını döndürüyor
  // (bkz. supabase/functions/learner-*). Cloud.call reddettiğinde
  // err.context bir Response'tur (FunctionsHttpError).
  // Sunucu bir "message" verdiyse O kullanılır: kural sunucuda
  // yazılı, iki yerde iki ayrı metin tutulmasın.
  // ============================================================
  function reasonFromError(err) {
    if (err && err.message === 'bulut-kapali') {
      return Promise.resolve('Şu an bağlanamıyorum. Birazdan tekrar dene.');
    }
    /* Sunucuya HİÇ ulaşılamadı: ağ yok, ya da çağrılan uç dağıtılmamış
       (olmayan bir Edge Function'a giden istek CORS'ta ölüyor, tarayıcı
       da bunu "Failed to fetch" diye bildiriyor — gövde okunamıyor).
       Eskiden ikisi de "Bir şeyler ters gitti"ye düşüyordu ve bu, uçlar
       dağıtılmadan denendiğinde ekranda gerçekten göründü. Çocuğa ne
       yapacağını söyleyen bir cümle, geliştiriciye konsolda ham hata. */
    var ag = err && (err.name === 'FunctionsFetchError' ||
      /failed to (send|fetch)|networkerror|load failed/i.test(String(err.message || '')));
    if (ag && !(err.context && typeof err.context.json === 'function')) {
      try { console.error('[learner] sunucuya ulaşılamadı:', err); } catch (e) {}
      return Promise.resolve('Sunucuya ulaşamadım. İnternetini kontrol edip tekrar dene.');
    }
    if (err && err.context && typeof err.context.json === 'function') {
      return err.context.json().then(function (body) {
        var code = body && body.error;
        /* Engel artık doğru şifreyi de durduruyor (deneme sınırı doğrulamadan
           önce, kullanıcı adı başına): çocuk "şifrem doğru ama giremiyorum"
           diye kalmasın, ne olduğunu bilsin. */
        if (code === 'cok-deneme') return 'Bu hesapta çok fazla yanlış deneme oldu, bir süre kilitli. Biraz sonra tekrar dene.';
        if (body && body.message) return body.message;
        /* Yönetici dondurdu (2026-10-24): sunucu bunu şifre DOĞRULANDIKTAN sonra
           söyler, yani hangi adın var olduğu sızmaz. */
        if (code === 'hesap-donduruldu') return 'Bu hesap donduruldu.';
        if (code === 'kullanici-adi-dolu') return 'Bu kullanıcı adı kullanılıyor.';
        if (code === 'hatali-giris') return 'Kullanıcı adı ya da şifre yanlış.';
        if (code === 'hatali-kurtarma') return 'Kullanıcı adı ya da kurtarma kelimesi yanlış.';
        if (code === 'isim-gerekli') return 'Adını yazar mısın?';
        return 'Bir şeyler ters gitti. Tekrar dener misin?';
      }).catch(function () { return 'Bir şeyler ters gitti. Tekrar dener misin?'; });
    }
    return Promise.resolve('Bir şeyler ters gitti. Tekrar dener misin?');
  }

  // ============================================================
  // GİRİŞ SAHNESİ "Canlı devre" (tasarım 2026-10-14 📥 Dump/2026-10-14-giris-ekrani-canli-devre.md;
  // Arda 2026-12-10 "giriş ekranındaki canlı devreyi de yap"). Kartın yanında (telefonda üstünde) Blender
  // sahnesi: Deneyap kartı + 4 LED (blender/giris-sahne.py → assets/img/giris/sahne.webp). Işımayı CSS
  // verir (learner.css .giris-sahne). Yazınca ışık bir LED kayar, şifrede kısılır, beklerken döner, hatada
  // kırmızı, başarıda hepsi yanar + kıvılcım. Sahne kapıyla bir kez kurulur, ekranlar arası KESİLMEZ.
  // ============================================================
  var GirisSahne = (function () {
    // blender/giris-sahne.py → isaret.json (görüntüde 0..1, sol üstten). Sahne yeniden çizilirse buraya.
    var NOKTA = {
      led: [[0.1745, 0.4776], [0.2412, 0.472], [0.307, 0.4665], [0.3719, 0.4611]],
      guc: [0.6962, 0.4612], rgb: [0.5984, 0.4777]
    };
    var el = null, sira = -1, sonmeZaman = [], durumZaman = null;
    function azalt() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
    function nokta(sinif, p, ek) {
      return '<i class="' + sinif + '"' + (ek || '') + ' style="left:' + (p[0] * 100).toFixed(2) + '%;top:' + (p[1] * 100).toFixed(2) + '%"></i>';
    }
    function olustur() {
      el = document.createElement('div');
      el.className = 'giris-sahne';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="giris-sahne-ic">' +
        '<img src="assets/img/giris/sahne.webp" alt="" draggable="false" decoding="async">' +
        NOKTA.led.map(function (p, i) { return nokta('gs-led', p, ' data-i="' + i + '"'); }).join('') +
        nokta('gs-guc', NOKTA.guc) + nokta('gs-rgb', NOKTA.rgb) +
        '<span class="gs-kivilcim" style="left:' + ((NOKTA.led[1][0] + NOKTA.led[2][0]) * 50).toFixed(2) + '%;top:' +
          (NOKTA.led[1][1] * 100).toFixed(2) + '%"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b></span>' +
        '</div>';
      sira = -1;
      return el;
    }
    function ledler() { return el ? el.querySelectorAll('.gs-led') : []; }
    function yak(i, sure) {
      var l = ledler()[i]; if (!l) return;
      clearTimeout(sonmeZaman[i]);
      l.classList.add('yanik');
      sonmeZaman[i] = setTimeout(function () { l.classList.remove('yanik'); }, sure || 520);
    }
    function durum(ad, acik) { if (el) el.classList.toggle('gs-' + ad, !!acik); }
    return {
      olustur: olustur,
      el: function () { return el; },
      /* Açılış: GÜÇ ışığı yanar, LED'ler bir tur döner. */
      acilis: function (gecikme) {
        if (!el) return;
        setTimeout(function () {
          if (!el) return;
          durum('acik', true);
          if (azalt()) return;
          [0, 1, 2, 3].forEach(function (i) { setTimeout(function () { yak(i, 380); }, 260 + i * 140); });
        }, gecikme || 0);
      },
      /* Ad / kullanıcı adı yazınca: her harfte ışık bir LED kayar. */
      harf: function () {
        if (!el || el.classList.contains('gs-bekle')) return;
        durum('sifre', false);
        sira = (sira + 1) % 4;
        yak(sira);
      },
      sifre: function (acik) { durum('sifre', acik); },
      bekle: function (acik) { durum('bekle', acik); },
      hata: function () {
        if (!el) return;
        durum('bekle', false); durum('hata', false);
        void el.offsetWidth;   // aynı hata üst üste gelince animasyon baştan oynasın
        durum('hata', true);
        clearTimeout(durumZaman);
        durumZaman = setTimeout(function () { durum('hata', false); }, 1100);
      },
      basari: function () {
        if (!el) return;
        durum('bekle', false); durum('sifre', false); durum('hata', false);
        durum('basari', true);
        clearTimeout(durumZaman);
        durumZaman = setTimeout(function () { durum('basari', false); }, 1600);
      },
      birak: function () { el = null; sonmeZaman.forEach(clearTimeout); sonmeZaman = []; clearTimeout(durumZaman); },
      gorunur: function () { return !!(el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none'); }
    };
  })();
  window.GirisSahne = GirisSahne;

  /* Başarı anı: sahne görünürse önce kutlama (~0,7 sn), sonra devam. Sahne yoksa, gizliyse ya da
     "hareketi azalt" açıksa bekletmez. */
  function basariIleDevam(devam) {
    if (GirisSahne.gorunur() && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      GirisSahne.basari();
      setTimeout(devam, 700);
    } else devam();
  }

  // ============================================================
  // GATE — .learner-gate kabuğu, tek DOM elemanı; ekranlar arası
  // geçiş içeriğini değiştirerek olur (yeniden açılıp kapanmaz).
  // ============================================================
  var gateEl = null;
  var gateYuva = null;
  var lockedScreen = false;
  var lastFocus = null;

  function onGateKeydown(e) {
    if (e.key === 'Escape' && !lockedScreen) closeGate();
    /* Odak tuzağı: Tab giriş kartının dışına çıkmasın. Denetim bulgusu
       (2026-10-16): kilitli kapı fareyle aşılamıyordu ama Tab ile arkadaki
       dersin düğmelerine gidilip Enter'la ders ilerletilebiliyordu.
       Asıl kilit arkaya konan inert (arkayiKapat); bu, inert'i
       desteklemeyen tarayıcı için yedek. */
    if (e.key === 'Tab' && gateEl) {
      var odaklar = [].filter.call(
        gateEl.querySelectorAll('button, input, a[href], [tabindex]:not([tabindex="-1"])'),
        function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!odaklar.length) { e.preventDefault(); return; }
      var ilk = odaklar[0], son = odaklar[odaklar.length - 1];
      var icinde = gateEl.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === ilk || !icinde)) { e.preventDefault(); son.focus(); }
      else if (!e.shiftKey && (document.activeElement === son || !icinde)) { e.preventDefault(); ilk.focus(); }
    }
  }

  /* Kapı açıkken arkadaki sayfa klavyeye, fareye ve ekran okuyucuya kapalı. */
  var inertEdilen = [];
  function arkayiKapat() {
    var cocuklar = document.body.children;
    for (var i = 0; i < cocuklar.length; i++) {
      var el = cocuklar[i];
      if (el === gateEl || el.hasAttribute('inert') || el.tagName === 'SCRIPT') continue;
      el.setAttribute('inert', '');
      inertEdilen.push(el);
    }
  }
  function arkayiAc() {
    for (var i = 0; i < inertEdilen.length; i++) inertEdilen[i].removeAttribute('inert');
    inertEdilen = [];
  }

  var bodyStyle = null;

  /* Kapı açılırken AI paneli ve robotun balonu kapanır (2026-10-21, yan bulgu): panel
     açıkken oturum biterse (learner.js expire) kapı onun ÜSTÜNE açılıyor, son AI cevabı
     karartmanın altında görünür kalıyordu; çocuk bunu "giriş ekranında AI'nın cevabı"
     diye görebiliyordu. Paneli kapatmak yoldaki isteği de iptal eder ve hata balonu
     bırakmaz. Kapıdan ÖNCE çağrılır: odak gizlenecek panele değil, paneli açan öğeye
     döner, kapı kapanınca da oraya. AI betikleri yüklenmemişse sessiz. */
  function aiKapat() {
    try {
      if (window.AiSohbet && window.AiSohbet.acik) window.AiSohbet.kapat();
      if (window.AiHelper && window.AiHelper.acik) window.AiHelper.kapat();
    } catch (e) { /* yardımcı yoksa sorun değil */ }
  }

  /* Yönetici paneli de kapanır (2026-10-24): kapıdan (z 2000) yüksekte duruyor
     (z 9250); panel açıkken oturum biterse giriş ekranı onun ALTINDA kalırdı. */
  function yoneticiKapat() {
    try { if (window.Yonetici && window.Yonetici.acik) window.Yonetici.kapat(); } catch (e) { /* panel yoksa sorun değil */ }
  }

  function ensureGate() {
    if (gateEl) return gateEl;
    aiKapat();
    yoneticiKapat();
    gateEl = document.createElement('div');
    gateEl.className = 'learner-gate';
    gateEl.setAttribute('role', 'dialog');
    gateEl.setAttribute('aria-modal', 'true');
    // Erişilebilir ad: her ekranın başlığı aynı id'yi taşır.
    gateEl.setAttribute('aria-labelledby', 'learnerGateTitle');
    gateEl.addEventListener('mousedown', function (e) {
      if (e.target === gateEl && !lockedScreen) closeGate();
    });
    document.addEventListener('keydown', onGateKeydown);
    /* Canlı devre: kabuk kalıcı; setScreen yalnız yuvayı (kartı) değiştirir, sahne kesilmez. */
    var kabuk = document.createElement('div');
    kabuk.className = 'learner-gate-kabuk';
    kabuk.appendChild(GirisSahne.olustur());
    gateYuva = document.createElement('div');
    gateYuva.className = 'learner-gate-yuva';
    kabuk.appendChild(gateYuva);
    gateEl.appendChild(kabuk);
    gateEl.addEventListener('input', function (e) {
      var h = e.target;
      if (!h || h.tagName !== 'INPUT') return;
      if (h.closest('.learner-gate-pass')) GirisSahne.sifre(true); else GirisSahne.harf();
    });
    gateEl.addEventListener('focusin', function (e) {
      GirisSahne.sifre(!!(e.target && e.target.closest && e.target.closest('.learner-gate-pass')));
    });
    document.body.appendChild(gateEl);
    kilitle();
    arkayiKapat();
    // Açılış ışığı: giriş gösterisi varsa o bitince (girisGosterisi gec), yoksa hemen.
    setTimeout(function () { if (gateEl && !gateEl.classList.contains('learner-gate--intro')) GirisSahne.acilis(250); }, 0);
    return gateEl;
  }

  /* Giriş ekranı açıkken arkadaki sayfa kaydırılamaz. Kaydırma
     çubuğu kaybolunca sayfa yana sıçramasın diye genişliği kadar
     dolgu bırakılır. */
  function kilitle() {
    if (bodyStyle !== null) return;
    var bar = window.innerWidth - document.documentElement.clientWidth;
    // Kaydıran eleman tarayıcıya göre <html> ya da <body> olabilir;
    // sadece birine kilit koymak yetmiyor.
    var kok = document.documentElement;
    bodyStyle = {
      overflow: document.body.style.overflow,
      padding: document.body.style.paddingRight,
      kokOverflow: kok.style.overflow
    };
    document.body.style.overflow = 'hidden';
    kok.style.overflow = 'hidden';
    if (bar > 0) document.body.style.paddingRight = bar + 'px';
  }

  function kilidiAc() {
    if (bodyStyle === null) return;
    document.body.style.overflow = bodyStyle.overflow;
    document.body.style.paddingRight = bodyStyle.padding;
    document.documentElement.style.overflow = bodyStyle.kokOverflow;
    bodyStyle = null;
  }

  function closeGate() {
    if (!gateEl) return;
    document.body.classList.remove('learner-gate-locked');
    document.removeEventListener('keydown', onGateKeydown);
    gateEl.parentNode.removeChild(gateEl);
    gateEl = null;
    gateYuva = null;
    GirisSahne.birak();
    kilidiAc();
    arkayiAc();
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus(); } catch (e) { /* eleman kalkmış olabilir */ }
    }
  }

  /* html: kartın İÇİ. locked true ise kapatma (X, dış tık, Esc) devre dışı —
     kod kartı ekranı bunu kullanır, kodun kaybolmaması bir tasarım kararı. */
  function setScreen(html, locked) {
    var gate = ensureGate();
    lockedScreen = !!locked;
    /* Kilitli ekranda köşedeki rozet gizlenir: "Giriş yap" düğmesini
       zaten kapatılamayan bir giriş ekranının üstünde göstermenin
       anlamı yok, çocuğa iki ayrı kapı varmış gibi duruyor. */
    document.body.classList.toggle('learner-gate-locked', lockedScreen);
    gateYuva.innerHTML = '<div class="learner-gate-card">' +
      '<div class="learner-gate-serit" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      (lockedScreen ? '' : '<button type="button" class="learner-gate-close" aria-label="Kapat">✕</button>') +
      html +
      '</div>';
    if (!lockedScreen) {
      gate.querySelector('.learner-gate-close').addEventListener('click', closeGate);
    }
    var firstField = gate.querySelector('input');
    if (firstField) firstField.focus();
  }

  function onEnter(el, handler) {
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); handler(); }
    });
  }

  /* Sunucuyu ISIT. Ölçüldü (2026-09-16): bu projede Edge Function çağrımı
     300 ms ile 14 sn arasında oynuyor ve bu, fonksiyonun İÇİNDEKİ işle
     ilgili değil — hiçbir import'u olmayan boş bir fonksiyon da aynı
     şekilde yavaş, aynı anda REST yolu 68 ms. Kodla düzeltilecek bir şey
     yok; ama çocuk ad/yaş/kullanıcı adı/şifre/kurtarma kelimesi yazarken
     10+ saniye geçiyor. Ekran açılır açılmaz boş bir istek göndermek o
     süreyi bekleme yerine kullanıyor. Hata umursanmaz: istek zaten
     "eksik-giris" ile dönecek, amacı sunucuyu ayağa kaldırmak. */
  function isit() {
    if (!window.Cloud || !window.Cloud.enabled()) return;
    ['learner-register', 'learner-login'].forEach(function (uc) {
      try { Cloud.call(uc, {}).catch(function () {}); } catch (e) {}
    });
  }

  /* Bekleme uzarsa çocuk "bozuldu" sanıp üst üste basıyor. Üç buçuk
     saniyeden sonra ne olduğunu söyleyen bir satır çıkıyor. */
  function sabirNotu(ac) {
    var gate = gateEl;
    if (!gate) return;
    var not = gate.querySelector('.learner-gate-wait');
    if (ac && !not) {
      not = document.createElement('p');
      not.className = 'learner-gate-wait';
      not.textContent = 'Sunucu uyanıyor, birkaç saniye sürebilir…';
      var yer = gate.querySelector('.learner-gate-actions');
      if (yer) yer.parentNode.insertBefore(not, yer.nextSibling);
    } else if (!ac && not) {
      not.parentNode.removeChild(not);
    }
  }

  var sabirZaman = null;

  function setBusy(btn, busy, busyLabel, idleLabel) {
    btn.disabled = busy;
    btn.innerHTML = busy
      ? '<span class="learner-gate-spin" aria-hidden="true"></span> ' + esc(busyLabel)
      : esc(idleLabel);
    clearTimeout(sabirZaman);
    GirisSahne.bekle(busy);
    if (busy) {
      sabirZaman = setTimeout(function () { sabirNotu(true); }, 3500);
    } else {
      sabirNotu(false);
    }
  }

  function showError(gate, msg) {
    var el = gate.querySelector('.learner-gate-error');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    GirisSahne.hata();
  }
  function hideError(gate) {
    var el = gate.querySelector('.learner-gate-error');
    if (el) el.classList.remove('show');
  }

  // ---------- Ekran 1: Seçim ----------
  /* Cihazda gerçekten ilerleme var mı? profile_v1 tek başına
     ilerleme değildir (sadece ad/yaş), sıfır XP de öyle — yoksa
     hiç ders yapmamış çocuğa da göç sorusu sorulur. */
  function yerelIlerlemeVar() {
    if (!window.Store) return false;
    /* Oturum hesap silindiği ya da dondurulduğu için bittiyse cihazdaki
       ilerleme o hesabındır: yeni hesaba sorulmaz, yeni hesap temiz başlar
       (learner.js TASINMAZ_KEY, 2026-10-24 inceleme bulgusu). */
    if (window.Learner && typeof window.Learner.yerelTasinabilir === 'function' && !window.Learner.yerelTasinabilir()) return false;
    var snap = window.Store.snapshot();
    for (var k in snap) {
      if (!Object.prototype.hasOwnProperty.call(snap, k)) continue;
      if (k === 'profile_v1') continue;
      if (k === 'fx_xp_v1' && !(parseInt(snap[k], 10) > 0)) continue;
      if (k === 'fx_claims_v1' && (!snap[k] || snap[k] === '{}')) continue;
      return true;
    }
    return false;
  }

  /* Kapı zorunlu mu? requireAccount ile açıldıysa evet: bütün
     ekranlar kilitli çizilir (✕ yok, Esc yok, dış tık yok). Rozetten
     elle açıldıysa (hesapsız modda) kapatılabilir kalır. */
  var kapiZorunlu = false;

  function kilitliMi() { return kapiZorunlu; }

  /* Şifre alanı: maskeli ama 👁 ile gösterilebilir. Çocuk yazdığını
     göremeyince yanlış yazıp nedenini anlamıyor; "tekrar yaz" alanı
     eklemek ise bir alan daha demek (kurtarma kelimesi zaten yanlış
     yazımı kurtarıyor). */
  function sifreAlani(id, label, placeholder) {
    return '<div class="learner-gate-field text">' +
      '<label for="' + id + '">' + esc(label) + '</label>' +
      '<div class="learner-gate-pass">' +
        '<input type="password" id="' + id + '" class="learner-gate-input" ' +
          'maxlength="72" placeholder="' + esc(placeholder || '') + '" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="learner-gate-eye" data-eye="' + id + '" ' +
          'aria-label="Şifreyi göster">👁</button>' +
      '</div>' +
    '</div>';
  }

  function goziBagla(gate) {
    var eyes = gate.querySelectorAll('.learner-gate-eye');
    for (var i = 0; i < eyes.length; i++) {
      eyes[i].addEventListener('click', function () {
        var input = gate.querySelector('#' + this.getAttribute('data-eye'));
        if (!input) return;
        var gizli = input.type === 'password';
        input.type = gizli ? 'text' : 'password';
        this.setAttribute('aria-label', gizli ? 'Şifreyi gizle' : 'Şifreyi göster');
        input.focus();
      });
    }
  }

  // ---------- Ekran 1: Ad + yaş ----------
  /* Bu ekranda "kutu"/"hesap" sözcüğü GEÇMEZ: seviye henüz bilinmiyor
     (yaş bu ekranda soruluyor). Açıklama kutusu ikisine de uyan bir
     dille yazıldı, doğru sözcük ikinci ekrandan itibaren geliyor.
     secenek.not (2026-10-24): ekranın neden açıldığı, ör. hesap silindi
     (renderLogin). HTML olarak yazılır: yalnız bu dosyadaki SABİT metin
     verilir, sunucudan ya da çocuktan gelen hiçbir şey değil. Düğme
     dinleyicisi olarak da çağrılır, o zaman gelen tıklama olayıdır ve
     notu yoktur. */
  function renderStart(secenek) {
    var not = (secenek && typeof secenek.not === 'string') ? secenek.not : '';
    var html =
      /* Logo ikonu: giriş gösterisinin büyük logosu buraya uçar. */
      '<span class="learner-gate-eyebrow"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M13 7 8 13h4l-1 4 5-6h-4l1-4Z" fill="currentColor"/></svg>Deneyap Atölyem</span>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">Başlayalım</h2>' +
      (not ? '<p class="learner-gate-sub learner-gate-biten">' + not + '</p>' : '') +
      '<div class="learner-gate-what">' +
        '<span class="learner-gate-what-icon">🎒</span>' +
        '<p class="learner-gate-what-text">' +
          '<strong>Burası senin kendi yerin.</strong> ' +
          'Rozetlerin ve puanların burada durur. ' +
          'Başka bir bilgisayarda da kullanıcı adınla girersin.' +
        '</p>' +
      '</div>' +
      '<p class="learner-gate-sub">Önce adını ve yaşını öğrenelim.</p>' +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-row">' +
        '<div class="learner-gate-field text">' +
          '<label for="gateNameInput">Adın</label>' +
          '<input type="text" id="gateNameInput" class="learner-gate-input" maxlength="40" placeholder="Adın" autocomplete="off">' +
        '</div>' +
        '<div class="learner-gate-field text">' +
          '<label for="gateAgeInput">Yaşın</label>' +
          '<input type="number" id="gateAgeInput" class="learner-gate-input" min="5" max="19" placeholder="Yaşın" autocomplete="off">' +
        '</div>' +
      '</div>' +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateNextBtn">Devam</button>' +
      '</div>' +
      '<div class="learner-gate-alt">' +
        '<button type="button" class="learner-gate-altlink" data-action="have-account">Hesabım var, giriş yapacağım</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    gate.querySelector('[data-action="have-account"]').addEventListener('click', renderLogin);
    var nameInput = gate.querySelector('#gateNameInput');
    var ageInput = gate.querySelector('#gateAgeInput');
    var btn = gate.querySelector('#gateNextBtn');

    function submit() {
      hideError(gate);
      var name = nameInput.value.trim();
      var age = parseInt(ageInput.value, 10);
      if (!name) { showError(gate, 'Adını yazar mısın?'); nameInput.focus(); return; }
      if (!age || age < 5 || age > 19) { showError(gate, 'Yaşını da yazar mısın?'); ageInput.focus(); return; }
      renderCredentials({ name: name, age: age, username: onerilenKullaniciAdi(name) });
    }
    btn.addEventListener('click', submit);
    onEnter(nameInput, submit);
    onEnter(ageInput, submit);
  }

  // ---------- Ekran 2: Kullanıcı adı + şifre ----------
  function renderCredentials(bilgi) {
    var d = sozluk(seviyeTahmin(bilgi.age));
    var html =
      '<button type="button" class="learner-gate-back">← Geri</button>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">' + esc(d.acBaslik) + '</h2>' +
      '<p class="learner-gate-sub">Her girişte bu ikisini yazacaksın.</p>' +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-field text">' +
        '<label for="gateUserInput">Kullanıcı adın</label>' +
        '<input type="text" id="gateUserInput" class="learner-gate-input" maxlength="16" ' +
          'value="' + esc(bilgi.username || '') + '" autocomplete="off" autocapitalize="off" ' +
          'spellcheck="false" style="text-transform:lowercase;">' +
        '<span class="learner-gate-hint">Küçük harf ve rakam. İstersen değiştir.</span>' +
      '</div>' +
      sifreAlani('gatePassInput', 'Şifren', 'en az 4 karakter') +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateCredBtn">Devam</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    goziBagla(gate);
    gate.querySelector('.learner-gate-back').addEventListener('click', renderStart);
    var userInput = gate.querySelector('#gateUserInput');
    var passInput = gate.querySelector('#gatePassInput');
    var btn = gate.querySelector('#gateCredBtn');

    function submit() {
      hideError(gate);
      var username = normalizeUsername(userInput.value);
      var uErr = usernameError(username);
      if (uErr) { showError(gate, uErr); userInput.focus(); return; }
      var pErr = passwordError(passInput.value);
      if (pErr) { showError(gate, pErr); passInput.focus(); return; }
      renderRecovery({ name: bilgi.name, age: bilgi.age, username: username, password: passInput.value });
    }
    btn.addEventListener('click', submit);
    onEnter(userInput, submit);
    onEnter(passInput, submit);
  }

  // ---------- Ekran 3: Kurtarma kelimesi ----------
  /* Arda'nın kararı: çocuk şifresini unutunca öğretmene bağımlı
     kalmadan kendini kurtarabilmeli. REDDEDİLEN seçenek "kullanıcı
     adını bilen şifreyi değiştirsin"di — sınıfta kullanıcı adları
     birbirine görünür, o hâlde şifre hiçbir şeyi korumaz. */
  function renderRecovery(bilgi) {
    var html =
      '<button type="button" class="learner-gate-back">← Geri</button>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">Şifreni unutursan</h2>' +
      '<div class="learner-gate-what">' +
        '<span class="learner-gate-what-icon">🔑</span>' +
        '<p class="learner-gate-what-text">' +
          /* <b>, <strong> değil: learner.css'te .learner-gate-what-text strong
             blok (ilk ekranın başlığı); cümle içinde üç satıra bölüyordu. */
          'Bir <b>kurtarma kelimesi</b> seç. Şifreni unutursan ' +
          'bu kelimeyle yeni şifre koyabilirsin. Kimseye söyleme. ' +
          'Arkadaşın tahmin edemesin: <b>iki kelimeyi birleştir</b>.' +
        '</p>' +
      '</div>' +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-field text">' +
        '<label for="gateRecInput">Kurtarma kelimen</label>' +
        '<input type="text" id="gateRecInput" class="learner-gate-input" maxlength="32" ' +
          'placeholder="örn. uçan patates" autocomplete="off" spellcheck="false">' +
      '</div>' +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateRecBtn">Hazırım</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    gate.querySelector('.learner-gate-back').addEventListener('click', function () { renderCredentials(bilgi); });
    var recInput = gate.querySelector('#gateRecInput');
    var btn = gate.querySelector('#gateRecBtn');

    function submit() {
      hideError(gate);
      var rec = normalizeUsername(recInput.value);
      var rErr = kurtarmaHatasi(rec, bilgi.username);
      if (rErr) { showError(gate, rErr); recInput.focus(); return; }
      var tam = { name: bilgi.name, age: bilgi.age, username: bilgi.username, password: bilgi.password, recovery: rec };
      // Cihazda ilerleme varsa kime ait olduğu sorulur; sormadan taşımak
      // başkasının rozetini, sormadan silmek çocuğun emeğini kaybettirir.
      if (yerelIlerlemeVar()) { renderAdoptAsk(tam); return; }
      acHesap(tam, false, btn, gate);
    }
    btn.addEventListener('click', submit);
    onEnter(recInput, submit);
  }

  // ---------- Ekran 3b: Göç sorusu (cihazda ilerleme varsa) ----------
  function renderAdoptAsk(bilgi) {
    var html =
      '<button type="button" class="learner-gate-back">← Geri</button>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">Burada bir ilerleme var</h2>' +
      '<p class="learner-gate-sub">Bu bilgisayarda rozetler duruyor. Senin mi?</p>' +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-actions column">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" data-action="adopt-yes">Evet, benim</button>' +
        '<button type="button" class="portal-btn ghost learner-gate-cta" data-action="adopt-no">Hayır, sıfırdan başla</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    gate.querySelector('.learner-gate-back').addEventListener('click', function () { renderRecovery(bilgi); });
    var yes = gate.querySelector('[data-action="adopt-yes"]');
    var no = gate.querySelector('[data-action="adopt-no"]');
    yes.addEventListener('click', function () { acHesap(bilgi, true, yes, gate); });
    no.addEventListener('click', function () { acHesap(bilgi, false, no, gate); });
  }

  /* Hesabı açan tek yol: kurtarma ekranı ya da göç sorusu buraya düşer. */
  function acHesap(bilgi, adoptLocal, btn, gate) {
    var etiket = btn.textContent;
    setBusy(btn, true, 'Hazırlanıyor…', etiket);
    window.Learner.register(bilgi, { adoptLocal: adoptLocal }).then(function (learner) {
      paintBadge();
      renderDone(learner);
    }).catch(function (err) {
      setBusy(btn, false, '', etiket);
      reasonFromError(err).then(function (msg) {
        showError(gate, msg);
        // Kullanıcı adı doluysa çocuk oraya dönebilmeli: hata mesajını
        // okuyup "ne yapacağım" diye kalmasın.
        if (/kullanılıyor/i.test(msg)) {
          setTimeout(function () { renderCredentials(bilgi); showError(gateEl, msg); }, 900);
        }
      });
    });
  }

  // ---------- Ekran 4: Özet (imza öğesi) ----------
  function renderDone(learner) {
    var d = sozluk(learner && learner.level);
    var kadi = (learner && learner.username) || '';
    var html =
      '<span class="learner-gate-eyebrow">' + (d.eyebrowIkon ? '<img class="fx-ikon" src="assets/img/fx/fx-' + d.eyebrowIkon + '.webp" alt="" aria-hidden="true" draggable="false"> ' : '') + esc(d.eyebrow) + '</span>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">' + esc(d.hazirBaslik) + '</h2>' +
      '<p class="learner-gate-sub">Kullanıcı adını bir yere yaz, unutma.</p>' +
      '<div class="learner-code-card">' +
        '<div class="learner-code-avatar">' + esc(basHarf(learner && learner.display_name)) + '</div>' +
        '<div class="learner-code-value"><span class="learner-code-seg">' + esc(kadi) + '</span></div>' +
        '<button type="button" class="portal-btn ghost learner-code-copy" id="gateCopyBtn">📋 Kullanıcı adımı kopyala</button>' +
        '<div class="learner-code-note">🔒 Şifreni kimseye söyleme.</div>' +
      '</div>' +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateStartBtn">Başlayalım</button>' +
      '</div>';
    setScreen(html, true); // her hâlükârda kilitli: kullanıcı adı ekrandan kazara kaybolmasın
    GirisSahne.basari();
    var gate = gateEl;
    var copyBtn = gate.querySelector('#gateCopyBtn');
    copyBtn.addEventListener('click', function () { copyCode(kadi, copyBtn); });
    gate.querySelector('#gateStartBtn').addEventListener('click', function () {
      if (ilkDerseGonder()) return;
      kapiZorunlu = false;
      closeGate();
      if (window.FX) FX.unlocked(null, { flash: false });
      paintBadge();
    });
  }

  /* Hesap değişince ileri bir derste kalınmaz: yeni (ya da ilk dersi
     bitirmemiş) çocuk ilk dersten başlar. Arda (2026-09-23): "sıfır
     ilerlemeli hesap ders 1.1'de başlaması lazım". Portal dersleri
     kilitlemiyor, o yüzden bu yalnızca HESAP DEĞİŞİMİNDE devreye girer.
     Eskiden yalnız 1.2-1.4 sayfalarına bakıyordu; 2026-10-19'dan beri
     listedeki her ders (dersler.js), ilki hariç. Yönlendirdiyse true
     döner (sayfa zaten yenileniyor). */
  function ilkDerseGonder() {
    var D = window.Dersler;
    var ders = D && D.sayfadaki();
    if (!ders || ders.sira <= 1) return false;
    var ilk = D.LISTE[0];
    if (D.rozetVar(ilk)) return false;
    window.location.href = ilk.sayfa;
    return true;
  }

  function hesapDegisti() {
    if (!ilkDerseGonder()) window.location.reload();
  }

  // ---------- Giriş ekranı ----------
  /* biten: süresi dolan oturumun izi ({ username, name, neden? }, learner.js
     expiredSession). Varsa ekran neden açıldığını söyler ve kullanıcı adı
     hazır gelir — çocuk "beni attı" sanmasın, ilerlemesinin durduğunu bilsin.
     neden (2026-10-24, yönetici paneli; sunucunun 401 kodu):
       'hesap-donduruldu' → "Hesabın donduruldu" (Arda 2026-10-25: sitede öğretmen yok, "Öğretmenine sor" kalktı);
       'hesap-yok'        → hesap silinmiş: iz silinir, yeni hesap ekranı açılır
                            (kullanıcı adı artık kimsenin değil, hazır yazılmaz). */
  function renderLogin(biten) {
    biten = (biten && biten.username) ? biten : null;
    if (biten && biten.neden === 'hesap-yok') {
      if (window.Learner && typeof window.Learner.bitenOturumuUnut === 'function') window.Learner.bitenOturumuUnut();
      renderStart({ not: '<strong>Bu hesap artık yok.</strong> Yeni hesap açabilirsin.' });
      return;
    }
    var donmus = !!(biten && biten.neden === 'hesap-donduruldu');
    var html =
      '<button type="button" class="learner-gate-back">← Geri</button>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">' + (donmus ? 'Hesabın donduruldu' : biten ? 'Tekrar hoş geldin' + (biten.name ? ', ' + esc(biten.name) : '') : 'Giriş yap') + '</h2>' +
      (donmus
        ? '<p class="learner-gate-sub learner-gate-biten">Bu hesap şu an kullanılamıyor.</p>'
        : biten
        ? '<p class="learner-gate-sub learner-gate-biten">Güvenlik için oturumun kapandı. Şifreni yaz, rozetlerin ve puanların yerinde.</p>'
        : '<p class="learner-gate-sub">Kullanıcı adın ve şifrenle gir.</p>') +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-field text">' +
        '<label for="gateLoginUser">Kullanıcı adın</label>' +
        '<input type="text" id="gateLoginUser" class="learner-gate-input" maxlength="16" ' +
          'value="' + esc(biten ? biten.username : '') + '" ' +
          'autocomplete="off" autocapitalize="off" spellcheck="false" style="text-transform:lowercase;">' +
      '</div>' +
      sifreAlani('gateLoginPass', 'Şifren', '') +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateLoginBtn">Gir</button>' +
      '</div>' +
      '<div class="learner-gate-alt">' +
        '<button type="button" class="learner-gate-altlink" data-action="forgot">Şifremi unuttum</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    goziBagla(gate);
    gate.querySelector('.learner-gate-back').addEventListener('click', renderStart);
    gate.querySelector('[data-action="forgot"]').addEventListener('click', renderForgot);
    var userInput = gate.querySelector('#gateLoginUser');
    var passInput = gate.querySelector('#gateLoginPass');
    var btn = gate.querySelector('#gateLoginBtn');
    if (biten) passInput.focus();

    function submit() {
      hideError(gate);
      var username = normalizeUsername(userInput.value);
      if (!username) { showError(gate, 'Kullanıcı adını yazmalısın.'); userInput.focus(); return; }
      if (!passInput.value) { showError(gate, 'Şifreni yazmalısın.'); passInput.focus(); return; }
      setBusy(btn, true, 'Giriliyor…', 'Gir');
      window.Learner.login(username, passInput.value).then(function () {
        if (window.FX) FX.sound('unlock');
        paintBadge();
        kapiZorunlu = false;
        basariIleDevam(function () {
          closeGate();
          /* Giriş yapan çocuk BAŞKA bir çocuk olabilir: bellekteki XP
             eski hesabınki. Yeniden yükleme bütün modüllere yeniden
             okutur (bkz. learner.js switchBox yorumu). */
          hesapDegisti();
        });
      }).catch(function (err) {
        setBusy(btn, false, '', 'Gir');
        reasonFromError(err).then(function (msg) { showError(gate, msg); });
      });
    }
    btn.addEventListener('click', submit);
    onEnter(userInput, submit);
    onEnter(passInput, submit);
  }

  // ---------- Şifremi unuttum ----------
  function renderForgot() {
    var html =
      '<button type="button" class="learner-gate-back">← Geri</button>' +
      '<h2 class="learner-gate-title" id="learnerGateTitle">Yeni şifre koyalım</h2>' +
      '<p class="learner-gate-sub">Kurtarma kelimeni hatırlıyor musun?</p>' +
      '<div class="learner-gate-error" role="alert"></div>' +
      '<div class="learner-gate-field text">' +
        '<label for="gateForgotUser">Kullanıcı adın</label>' +
        '<input type="text" id="gateForgotUser" class="learner-gate-input" maxlength="16" ' +
          'autocomplete="off" autocapitalize="off" spellcheck="false" style="text-transform:lowercase;">' +
      '</div>' +
      '<div class="learner-gate-field text">' +
        '<label for="gateForgotRec">Kurtarma kelimen</label>' +
        '<input type="text" id="gateForgotRec" class="learner-gate-input" maxlength="32" autocomplete="off" spellcheck="false">' +
      '</div>' +
      sifreAlani('gateForgotPass', 'Yeni şifren', 'en az 4 karakter') +
      '<div class="learner-gate-actions">' +
        '<button type="button" class="portal-btn primary learner-gate-cta" id="gateForgotBtn">Şifremi değiştir</button>' +
      '</div>';
    setScreen(html, kilitliMi());
    var gate = gateEl;
    goziBagla(gate);
    gate.querySelector('.learner-gate-back').addEventListener('click', renderLogin);
    var userInput = gate.querySelector('#gateForgotUser');
    var recInput = gate.querySelector('#gateForgotRec');
    var passInput = gate.querySelector('#gateForgotPass');
    var btn = gate.querySelector('#gateForgotBtn');

    function submit() {
      hideError(gate);
      var username = normalizeUsername(userInput.value);
      var rec = normalizeUsername(recInput.value);
      if (!username) { showError(gate, 'Kullanıcı adını yazmalısın.'); userInput.focus(); return; }
      if (!rec) { showError(gate, 'Kurtarma kelimeni yazmalısın.'); recInput.focus(); return; }
      var pErr = passwordError(passInput.value);
      if (pErr) { showError(gate, pErr); passInput.focus(); return; }
      setBusy(btn, true, 'Değiştiriliyor…', 'Şifremi değiştir');
      window.Learner.recover(username, rec, passInput.value).then(function () {
        if (window.FX) FX.sound('unlock');
        paintBadge();
        kapiZorunlu = false;
        basariIleDevam(function () { closeGate(); hesapDegisti(); });
      }).catch(function (err) {
        setBusy(btn, false, '', 'Şifremi değiştir');
        reasonFromError(err).then(function (msg) { showError(gate, msg); });
      });
    }
    btn.addEventListener('click', submit);
    onEnter(userInput, submit);
    onEnter(recInput, submit);
    onEnter(passInput, submit);
  }

  function openGate() {
    aiKapat();
    yoneticiKapat();
    lastFocus = document.activeElement;
    ensureGate();
    var biten = window.Learner && window.Learner.expiredSession && window.Learner.expiredSession();
    if (biten && biten.username) renderLogin(biten); else renderStart();
    isit();
  }

  /* Hesabı olmayan siteyi kullanamaz (Arda: "siteyi açınca hesabı
     olmayan erişim sağlayamaz"). Üç sayfa da açılışta bunu çağırır.

     Bulut kapalıyken kilit KURULMAZ: cloud-config.js yoksa ya da
     ?cloud=off verilmişse hesap açmak fiziken mümkün değil, kilit
     siteyi kullanılamaz hâle getirirdi. O kaçış kapısı cloud.js'te
     yalnızca file:// altında dinlenir — yayındaki sitede hesapsız
     giriş yolu yok. */
  function requireAccount() {
    if (window.Learner && window.Learner.isActive()) { ortuyuKaldir(); return false; }
    if (!window.Cloud || !window.Cloud.enabled()) { ortuyuKaldir(); return false; }
    kapiZorunlu = true;
    /* Ders ortasında oturum biterse (learner.js expire) kapı zaten açık
       olabilir; ikinci kez çizip çocuğun yazdığını silme. */
    if (gateEl) { paintBadge(); ortuyuKaldir(); return true; }
    var ortulu = document.documentElement.classList.contains('kapi-bekliyor');
    openGate();
    /* Sayfa tema.js'in örtüsü altındayken kapı solarak gelmez: solma
       sırasında alttaki site bir an görünüyordu (Arda, 2026-10-24). */
    if (ortulu && gateEl) gateEl.style.animation = 'none';
    girisGosterisi();
    paintBadge();
    ortuyuKaldir();
    return true;
  }
  /* tema.js'in "kapı bekleniyor" örtüsü (html.kapi-bekliyor). */
  function ortuyuKaldir() { document.documentElement.classList.remove('kapi-bekliyor'); }

  /* Siteye ilk giriş: kart gelmeden önce "Deneyap Atölyem" sahnesi
     (2026-10-24, Arda: "siteye girince Deneyap Atölyem yazısı
     animasyonlu bir şekilde, sonra hesap aç kısmı"). Logo halkası
     çizilir, şimşek yanar, harfler logonun renkleriyle düşer, beş
     renkli şerit akar; sonra sahne kalkar ve kart yükselir.
     Sekme başına bir kez: her ders sayfasında tekrar oynamasın.
     Kapalı: reduced-motion, ?motion=off, otomasyon (webdriver;
     ?motion=on açar) — hareket.js ile aynı kural, süitler kartı
     beklemeden ölçebilsin diye.
     Arda (2026-10-24 sabah): "yazı biraz daha kalsın, şu an çok hızlı;
     hızlı geçmek isteyen fare ya da boşlukla hemen girişe geçsin; girişe
     giderken animasyonla bağlantılı gibi geçsin". Yazı ~2 sn okunur
     kalır; sonra sahnedeki yazı, logo ve şerit kartın üstündeki
     "Deneyap Atölyem" etiketine, etiketin ikonuna ve kartın tepesindeki
     şeride UÇARAK küçülür, kart onların arkasından belirir. Tıklama ya
     da tuş aynı geçişi hızlı oynatır. */
  var GOSTERI_ANAHTAR = 'deneyap-giris-gosterisi';
  var GOSTERI_BEKLE = 4400, GECIS = 1000, GECIS_HIZLI = 450;
  function girisGosterisi() {
    var q = new URLSearchParams(location.search);
    var az = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (az || q.get('motion') === 'off' || (navigator.webdriver && q.get('motion') !== 'on')) return;
    try { if (sessionStorage.getItem(GOSTERI_ANAHTAR) && q.get('motion') !== 'on') return; } catch (e) {}
    try { sessionStorage.setItem(GOSTERI_ANAHTAR, '1'); } catch (e) {}
    var gate = gateEl;
    if (!gate) return;

    var RENK = ['kirmizi', 'turuncu', 'mavi', 'sari', 'sari', 'acikmavi', 'kirmizi'];
    var i = 0;
    function harfler(kelime, renkli) {
      return Array.prototype.map.call(kelime, function (h, k) {
        var sinif = 'learner-intro-harf' + (renkli ? ' r-' + RENK[k] : '');
        return '<span class="' + sinif + '" style="--i:' + (i++) + '">' + h + '</span>';
      }).join('');
    }
    var sahne = document.createElement('div');
    sahne.className = 'learner-intro';
    sahne.setAttribute('aria-hidden', 'true');
    sahne.innerHTML =
      '<svg class="learner-intro-logo" viewBox="0 0 24 24">' +
        '<circle class="learner-intro-halka" cx="12" cy="12" r="9" pathLength="1"/>' +
        '<path class="learner-intro-simsek" d="M13 7 8 13h4l-1 4 5-6h-4l1-4Z"/>' +
      '</svg>' +
      '<div class="learner-intro-yazi">' +
        '<span class="learner-intro-kelime">' + harfler('Deneyap', true) + '</span>' +
        '<span class="learner-intro-kelime">' + harfler('Atölyem', false) + '</span>' +
      '</div>' +
      '<div class="learner-intro-serit"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<p class="learner-intro-alt">Mucit atölyene hoş geldin</p>';
    gate.classList.add('learner-gate--intro');
    gate.appendChild(sahne);

    var basladi = false, zamanlayici;
    function atla(e) {
      // Atlatan Enter/boşluk forma yazılmasın, boş formu göndermesin.
      if (e && e.type === 'keydown' && (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) {
        e.preventDefault(); e.stopPropagation();
      }
      gec(GECIS_HIZLI);
    }
    function gec(sure) {
      if (basladi) return;
      basladi = true;
      clearTimeout(zamanlayici);
      document.removeEventListener('pointerdown', atla, true);
      document.removeEventListener('keydown', atla, true);
      /* Yarıda atlatılırsa sahnenin kendi animasyonları sonuna getirilir:
         uçuş, öğelerin son hâlinden ölçülür. */
      try { sahne.getAnimations({ subtree: true }).forEach(function (a) { a.finish(); }); } catch (err) {}
      GirisSahne.acilis(Math.round(sure * 0.6));
      var kart = gate.querySelector('.learner-gate-card');
      var etiket = kart && kart.querySelector('.learner-gate-eyebrow');
      if (kart && etiket && typeof sahne.animate === 'function') baglantiliGecis(kart, etiket, sure);
      else duzGecis();
    }

    /* Etiketi olmayan ekranda (oturumu biten çocuğun giriş ekranı) eski
       düz geçiş: sahne kalkar, kart kendi animasyonuyla gelir. */
    function duzGecis() {
      sahne.classList.add('kalkiyor');
      gate.classList.remove('learner-gate--intro');
      setTimeout(function () { if (sahne.parentNode) sahne.parentNode.removeChild(sahne); }, 450);
      odakla();
    }

    function baglantiliGecis(kart, etiket, sure) {
      var serit = kart.querySelector('.learner-gate-serit');
      var ikon = etiket.querySelector('svg');
      var yazi = sahne.querySelector('.learner-intro-yazi');
      var sSerit = sahne.querySelector('.learner-intro-serit');
      var logo = sahne.querySelector('.learner-intro-logo');
      var alt = sahne.querySelector('.learner-intro-alt');
      var anlar = [];
      function an(el, kareler, ayar) { if (el) anlar.push(el.animate(kareler, ayar)); }

      /* Kart görünmez kalırken yerleşir: etiket ve şerit .baglaniyor ile
         saklı, kendi giriş animasyonlarını oynamaz (sahnedekiler yerine
         inecek); kartın öbür içi sırayla yükselmeye başlar. */
      kart.classList.add('baglaniyor');
      kart.style.opacity = '0';
      // Kartın içi kart görünür olurken yükselsin (learner.css .baglaniyor).
      kart.style.setProperty('--gecis-bekle', Math.round(sure * 0.45) + 'ms');
      gate.style.transitionDuration = sure + 'ms';
      gate.classList.remove('learner-gate--intro');

      // Yalnız yazının kutusu (etiketin dolgusu ve ikonu hariç).
      var hedefYazi = etiket.getBoundingClientRect();
      try {
        var r = document.createRange();
        var metin = Array.prototype.filter.call(etiket.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0];
        if (metin) { r.selectNodeContents(metin); hedefYazi = r.getBoundingClientRect(); }
      } catch (err) {}

      var EGRI = 'cubic-bezier(0.65, 0, 0.35, 1)';
      function uc(el, hedef, oranli) {
        if (!el || !hedef || !hedef.width) return;
        var k = el.getBoundingClientRect();
        if (!k.width || !k.height) return;
        var sx = hedef.width / k.width;
        var sy = oranli ? sx : hedef.height / k.height;
        var dx = (hedef.left + hedef.width / 2) - (k.left + k.width / 2);
        var dy = (hedef.top + hedef.height / 2) - (k.top + k.height / 2);
        el.style.transformOrigin = '50% 50%';
        an(el, [
          { transform: 'translate(0px, 0px) scale(1, 1)' },
          { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + sx + ', ' + sy + ')' }
        ], { duration: sure, easing: EGRI, fill: 'forwards' });
      }
      uc(yazi, hedefYazi, true);
      if (serit) uc(sSerit, serit.getBoundingClientRect(), false);
      if (ikon) uc(logo, ikon.getBoundingClientRect(), true);
      else an(logo, [{ opacity: 1 }, { opacity: 0 }], { duration: sure * 0.4, fill: 'forwards' });

      /* Yer değiştirme uçanlar neredeyse indiğinde (%80'den sonra): erken
         başlarsa uçan ile karttaki bir an çift görünüyordu. */
      var once = Math.round(sure * 0.8), son = sure - once;
      [yazi, sSerit, ikon ? logo : null].forEach(function (el) {
        an(el, [{ opacity: 1 }, { opacity: 0 }], { duration: son, delay: once, fill: 'forwards' });
      });
      an(alt, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(8px)' }],
        { duration: Math.round(sure * 0.3), fill: 'forwards' });
      [etiket, serit].forEach(function (el) {
        an(el, [{ opacity: 0 }, { opacity: 1 }], { duration: son, delay: once, fill: 'forwards' });
      });
      /* Kart uçuşun ikinci yarısında belirir: erken belirince uçan yazı
         kartın içeriğinin üstünden geçiyordu. */
      an(kart, [
        { opacity: 0, transform: 'translateY(18px) scale(0.97)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { duration: Math.round(sure * 0.5), delay: Math.round(sure * 0.5), easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });

      setTimeout(function () {
        kart.classList.remove('baglaniyor');
        kart.classList.add('baglandi');
        kart.style.opacity = '';
        gate.style.transitionDuration = '';
        anlar.forEach(function (a) { try { a.cancel(); } catch (err) {} });
        if (sahne.parentNode) sahne.parentNode.removeChild(sahne);
        // Tıklayarak atlatan farenin bıraktığı odak da isim alanına dönsün.
        odakla();
      }, sure + 40);
      odakla();
    }

    function odakla() {
      var ilk = gate.querySelector('.learner-gate-card input');
      if (ilk) ilk.focus();
    }

    zamanlayici = setTimeout(function () { gec(GECIS); }, GOSTERI_BEKLE);
    document.addEventListener('pointerdown', atla, true);
    document.addEventListener('keydown', atla, true);
  }

  // ============================================================
  // ROZET — her sayfada köşede (fx.js'in HUD'u ile aynı desende:
  // header-bar bulunursa içine, yoksa sabit konumlu bir yedeğe eklenir).
  // ============================================================
  var badgeHost = null;
  var popOpen = false;

  function closePop() {
    popOpen = false;
    var pop = badgeHost && badgeHost.querySelector('.learner-badge-pop');
    if (pop) pop.hidden = true;
    var chip = badgeHost && badgeHost.querySelector('.learner-badge-chip');
    if (chip) chip.setAttribute('aria-expanded', 'false');
  }

  document.addEventListener('click', function (e) {
    if (!popOpen || !badgeHost) return;
    if (!badgeHost.contains(e.target)) closePop();
  });

  function paintBadge() {
    if (!badgeHost) return;
    var learner = (window.Learner && window.Learner.isActive()) ? window.Learner.current() : null;
    popOpen = false;

    if (!learner) {
      badgeHost.innerHTML =
        /* Oturum yokken yaş bilinmiyor, yani hangi dilin doğru olduğu
           da bilinmiyor: "Giriş yap" ikisine de uyar. Kapı zorunlu
           olduğu için bu hâl zaten yalnızca hesapsız modda görünür. */
        '<button type="button" class="learner-badge-open" id="learnerOpenBtn" aria-label="Giriş yap: ilerlemen kaydolsun" title="Giriş yap: ilerlemen kaydolsun">' +
          '<span class="learner-badge-open-icon">🔑</span>' +
          '<span class="learner-badge-open-text">' +
            '<span class="learner-badge-open-title">Giriş yap</span>' +
            '<span class="learner-badge-open-sub">İlerlemen kaydolsun</span>' +
          '</span>' +
        '</button>';
      badgeHost.querySelector('#learnerOpenBtn').addEventListener('click', openGate);
      return;
    }

    var name = learner.display_name || 'Sen';
    var avatar = basHarf(name);
    var kadi = learner.username ? '@' + learner.username : '';
    var d = sozluk(learner.level);

    badgeHost.innerHTML =
      '<button type="button" class="learner-badge-chip" id="learnerChipBtn" aria-haspopup="true" aria-expanded="false">' +
        '<span class="learner-badge-avatar">' + esc(avatar) + '</span>' +
        '<span class="learner-badge-meta">' +
          '<span class="learner-badge-name">' + esc(name) + '</span>' +
          '<span class="learner-badge-code">' + esc(kadi) + '</span>' +
        '</span>' +
      '</button>' +
      '<div class="learner-badge-pop" id="learnerPop" hidden>' +
        '<div class="learner-badge-pop-serit" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
        '<div class="learner-badge-pop-kim">' +
          '<span class="learner-badge-pop-avatar" aria-hidden="true">' + esc(avatar) + '</span>' +
          '<div class="learner-badge-pop-kimlik">' +
            '<div class="learner-badge-pop-name">' + esc(name) + '</div>' +
            '<div class="learner-badge-pop-code">' + esc(kadi) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="learner-badge-pop-seviye" id="learnerPopSeviye" hidden>' +
          '<div class="learner-badge-pop-seviye-ust">' +
            '<span class="learner-badge-pop-sv" id="learnerPopSv"></span>' +
            '<span class="learner-badge-pop-svad" id="learnerPopSvAd"></span>' +
            '<span class="learner-badge-pop-xp" id="learnerPopXp"></span>' +
          '</div>' +
          '<div class="learner-badge-pop-iz"><div class="learner-badge-pop-dolgu" id="learnerPopDolgu"></div></div>' +
        '</div>' +
        '<button type="button" class="portal-btn ghost learner-badge-pop-switch" id="learnerSwitchBtn">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h13l-3.5-3.5"/><path d="M20 15H7l3.5 3.5"/></svg>' +
          'Ben başkasıyım</button>' +
        '<div class="learner-badge-pop-confirm" id="learnerSwitchConfirm">' +
          '<p>' + esc(d.kucuk ? 'Bu kutuyu bırakıyorsun. Emin misin?' : 'Çıkış yapıyorsun. Emin misin?') + '</p>' +
          '<div class="learner-badge-pop-confirm-row">' +
            '<button type="button" class="portal-btn ghost" id="learnerSwitchCancel">Vazgeç</button>' +
            '<button type="button" class="portal-btn primary" id="learnerSwitchConfirmBtn">Evet, çık</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var chip = badgeHost.querySelector('#learnerChipBtn');
    var pop = badgeHost.querySelector('#learnerPop');
    var confirmBox = badgeHost.querySelector('#learnerSwitchConfirm');

    chip.addEventListener('click', function (e) {
      e.stopPropagation();
      popOpen = !pop.hidden ? false : true;
      pop.hidden = !popOpen;
      chip.setAttribute('aria-expanded', String(popOpen));
      confirmBox.classList.remove('show');
      if (popOpen) seviyeDoldur();
    });
    /* Seviye kutusu her açılışta güncel XP'yi okur (ders sırasında
       artıyor). fx.js yüklü olmayan sayfada kutu gizli kalır. Çubuk
       0'dan dolsun diye genişlik bir kare sonra verilir. */
    function seviyeDoldur() {
      var kutu = pop.querySelector('#learnerPopSeviye');
      if (!window.FX || typeof FX.xp !== 'function') { kutu.hidden = true; return; }
      var xp = FX.xp() || 0;
      var lv = FX.level();
      var adim = 100; /* fx.js XP_PER_LEVEL */
      var icinde = xp - (lv - 1) * adim;
      kutu.hidden = false;
      pop.querySelector('#learnerPopSv').textContent = 'Sv.' + lv;
      pop.querySelector('#learnerPopSvAd').textContent = FX.levelName();
      pop.querySelector('#learnerPopXp').textContent = icinde + '/' + adim + ' XP';
      var dolgu = pop.querySelector('#learnerPopDolgu');
      dolgu.style.width = '0%';
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { dolgu.style.width = Math.max(4, icinde / adim * 100) + '%'; });
      });
    }
    badgeHost.querySelector('#learnerSwitchBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      confirmBox.classList.add('show');
    });
    badgeHost.querySelector('#learnerSwitchCancel').addEventListener('click', function (e) {
      e.stopPropagation();
      confirmBox.classList.remove('show');
    });
    badgeHost.querySelector('#learnerSwitchConfirmBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      var dugme = this;
      /* Buluta gitmemiş ilerleme varsa çıkış onu siliyordu (2026-10-16
         denetimi: rozet + 640 XP uyarısız gitti). Önce bir kez gönder;
         gidemezse söyle, çocuk ya da yetişkin karar versin. */
      if (dugme.getAttribute('data-yine-de') !== '1' && window.Sync && Sync.bekleyenVar && Sync.bekleyenVar()) {
        dugme.disabled = true;
        dugme.textContent = 'Kaydediliyor…';
        Sync.flush().then(function (tamam) {
          if (tamam && !Sync.bekleyenVar()) { cik(); return; }
          dugme.disabled = false;
          dugme.textContent = 'Yine de çık';
          dugme.setAttribute('data-yine-de', '1');
          var p = confirmBox.querySelector('p');
          if (p) p.textContent = 'Son ilerlemen henüz hesabına kaydedilmedi (internet yok gibi). Çıkarsan bu bilgisayardaki son kısmı kaybolur.';
        });
        return;
      }
      cik();
    });
    function cik() {
      window.Learner.switchBox();
      /* Yeniden yükleme ŞART: fx.js XP'yi açılışta okuyup bellekte
         tutuyor, clearProgress belleği temizlemiyor. Ölçüldü: 60 XP'li
         çocuk çıkınca yeni çocuğun ilk 10 puanı depoya 70 olarak
         yazılıyordu. Sayfa yeniden yüklenince kilitli giriş ekranı
         zaten requireAccount ile geri geliyor. */
      hesapDegisti();
    }
  }

  /* Rozet header-bar'ın İÇİNE eklenmiyor: o kutu her sayfada ayrı
     genişlikte doluyor (fx.js HUD'u ekliyor, portal.html'de ayrıca
     bir modül etiketi var) ve dar ekranda zaten kendi
     taşma sınırında. fx.css'in ".header-bar > div:not(.fx-hud)"
     kuralı da dar ekranda HUD dışındaki her div'i gizliyor. Rozet
     bunların hiçbirine karışmasın diye sabit konumlu, bağımsız bir
     köşe elemanı: her sayfada aynı yerde, hep görünür. */
  /* Rozet sayfaya sabit duruyor; ders sayfalarında üst sekme şeridi
     tam oraya denk gelip dersi tıklanamaz hale getiriyordu. Şeridin
     gerçek alt kenarı ölçülüp altına iniliyor — şerit yüksekliği
     ekran genişliğiyle değiştiği için sabit bir değer yetmiyor. */
  function konumla() {
    if (!badgeHost) return;
    var serit = document.querySelector('.sidebar-panel');
    var altCubuk = document.querySelector('.bottom-nav');
    /* Ders sayfasında (Arda 2026-09-28: "çocuk sayfada basacağı 3-4
       şey olsun") rozet dersin ortasında büyük bir kırmızı düğme değil,
       başlıktaki ses düğmesinin yanında küçük bir anahtar (odak.css).
       Dar ekranda başlıkta yer yok: eskisi gibi alt köşe. */
    var hud = document.querySelector('.header-bar .fx-hud');
    /* Portal da (2026-10-05, site düzeni): eskiden başlığın altında havada büyük kırmızı
       düğmeydi, hero başlığının üstüne biniyordu. Artık başlıkta, ama yazısıyla (is-portal). */
    var portal = !altCubuk;
    var baslikta = !!(hud && window.innerWidth > 768);
    badgeHost.classList.toggle('is-baslikta', baslikta);
    badgeHost.classList.toggle('is-portal', portal);
    if (baslikta) {
      if (badgeHost.parentNode !== hud) hud.appendChild(badgeHost);
      badgeHost.style.top = badgeHost.style.bottom = '';
      return;
    }
    if (badgeHost.parentNode !== document.body) document.body.appendChild(badgeHost);
    // Dar ekranda şeridin altı ders başlığının tam üstüne düşüyor;
    // orada alt gezinme çubuğunun hemen üstüne demirlemek hem sekmeyi
    // hem başlığı serbest bırakıyor.
    if (window.innerWidth <= 768 && portal) {
      badgeHost.style.top = 'auto'; badgeHost.style.bottom = '16px';
      return;
    }
    if (window.innerWidth <= 768 && altCubuk) {
      var ustu = altCubuk.getBoundingClientRect().top;
      badgeHost.style.top = 'auto';
      badgeHost.style.bottom = Math.round(window.innerHeight - ustu + 10) + 'px';
      return;
    }
    badgeHost.style.bottom = 'auto';
    badgeHost.style.top = serit ? Math.round(serit.getBoundingClientRect().bottom + 10) + 'px' : '';
  }

  function mountBadge() {
    if (!badgeHost) {
      badgeHost = document.createElement('aside');
      badgeHost.className = 'learner-badge';
      badgeHost.id = 'learnerBadge';
      document.body.appendChild(badgeHost);
      window.addEventListener('resize', konumla);
    }
    paintBadge();
    konumla();
  }

  window.LearnerUI = {
    openGate: openGate,
    requireAccount: requireAccount,
    mountBadge: mountBadge
  };

  function autoMount() { mountBadge(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})();
