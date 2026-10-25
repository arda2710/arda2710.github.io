/* ============================================================
   lesson-page.js — Ders sayfalarının ORTAK iskeleti (window.LessonPage)
   ============================================================
   Ders 1.1 (`script.js`) ve Ders 1.2 (bkz. `assets/js/lesson-1-2.js`) ayrı
   dosyalar ve ÖYLE KALIYOR: iki dersin adım içerikleri (hotspot keşfi,
   canlı LED, video oynatıcı / devre şeması, "SEN YAP") gerçekten farklı
   ve lesson-engine.js'in başındaki not haklı — hepsini tek motora
   sıkıştırmak, aradaki gerçek DOM farkını gizleyen kırılgan bir soyutlama
   olurdu.

   Ama iki dosyada BİREBİR AYNI duran bir tesisat vardı ve Ders 1.3
   yazılınca üçüncü kez kopyalanacaktı:

   - inline onclick'lerin çağırdığı ince sarmalayıcılar
     (changeStep / showToast / openModal / closeModal / toggleAiPrompts),
   - `syncUsbSahne()` (altı satır, iki dosyada harfi harfine aynıydı),
   - `updateReadyGlow()` iskeleti — yalnızca "hangi adımda ne şart"
     kısmı derse göre değişiyordu, gerisi aynıydı,
   - `usbDurumDegisti()` iskeleti (sahneyi eşitle → derse özgü iş →
     kapıları tazele → parıltıyı tazele) ve `UsbLink.init` bağlaması,
   - her adımda tekrar eden iki satır: `.fentop-container.step1-hero` ve
     `#codeContainer`un yalnızca kod adımında görünmesi,
   - ders dosyalarının motorun `LessonEngine.step`ini kendi
     `currentStep` değişkenine kopyalaması.

   Burada duran şey bu tesisat. Derse özgü olan her şey ders dosyasında
   kalır; bu modül onu `setup()` seçenekleriyle içeri alır.

   Ders LİSTESİNE bağlı iki ortak parça da burada (2026-10-19): üst ders
   sekmeleri ve ders sonundaki "Sıradaki" kartı. İkisi de ders listesinin
   tek kaynağından (assets/js/dersler.js, window.Dersler) üretilir; ders
   HTML'inde ya da ders betiğinde başka bir dersin adı yazılmaz.
   ============================================================ */

(function () {
  'use strict';

  var cfg = {
    readyWhen: {},        // { adımNo: function () { return şartSağlandıMı; } }
    heroStep: 1,          // .fentop-container.step1-hero hangi adımda
    ideStep: null,        // .fentop-container.step4-ide (yalnızca Ders 1.1)
    codeCardsStep: 6,     // #codeContainer hangi adımda flex
    onUsbChange: null     // kablo durumu değişince derse özgü ek iş
  };

  function step() {
    return (window.LessonEngine && LessonEngine.step) || 1;
  }

  /* ---------- inline onclick'lerin çağırdığı sarmalayıcılar ----------
     HTML'de `onclick="changeStep(1)"` gibi çağrılar var; bunların global
     olması şart. Dosya normal <script> ile yüklendiği için buradaki
     atamalar global. */
  window.changeStep = function (direction) { LessonEngine.changeStep(direction); };
  window.showToast = function (msg, type, durationMs) { LessonEngine.showToast(msg, type, durationMs); };
  window.openModal = function (title, bodyHtml) { LessonEngine.openModal(title, bodyHtml); };
  window.closeModal = function () { LessonEngine.closeModal(); };
  window.toggleAiPrompts = function () { LessonEngine.toggleAiPrompts(); };

  /* ---------- kablo/sahne ---------- */
  function syncUsbSahne() {
    var simBox = document.getElementById('simulationBox');
    if (!simBox) return;
    var bagli = UsbLink.connected();
    simBox.classList.toggle('usb-ready', step() >= 3 || bagli);
    simBox.classList.toggle('connected', bagli);
  }

  /* "İleri" HER ADIMDA GORUNUR (Arda, 2026-09-22: "ileri butonu surekli
     gozukür halde olsun; normalde adimi yapip gecebilirdi ama zaten
     gerekli onlemler var, gecmeye calisirsa uyari vermekte").

     Bir tur gizlenmisti (sart saglanana kadar kaldir). Geri alindi: kapi
     zaten LessonEngine.navigate icinde ve kapali kapi hem uyari yaziyor
     hem dugmeyi sallayip cocugu yapmasi gereken yere goturuyor
     (blockStep -> cfg.onBlocked). Dugmeyi gizlemek o yardimi hic
     tetiklemiyordu: cocuk neden ilerleyemedigini OGRENEMIYORDU, ekranda
     kaybolmus bir dugme ariyordu. Kilit kalkmadi, yalnizca gorunur oldu.
     "Hazir" parıltısı (FX.setReady) sinyali vermeye devam ediyor. */
  /* Kilitli adımlarda şart yerine gelir gelmez "İleri" nefes almaya
     başlar — öğrenciye "artık geçebilirsin" sinyali. Hangi adımda hangi
     şart olduğu derse ait, onu `readyWhen` söylüyor. */
  function updateReadyGlow() {
    // Kapı durumu değişmiş olabilir — nokta kilitleri FX olmasa da tazelensin.
    LessonEngine.refreshGates();
    var sart = cfg.readyWhen[step()];
    var ready = false;
    if (typeof sart === 'function') {
      try { ready = !!sart(); } catch (e) { ready = false; }
    }
    if (!window.FX) return;
    FX.setReady(ready);
  }

  function usbDurumDegisti() {
    syncUsbSahne();
    if (typeof cfg.onUsbChange === 'function') cfg.onUsbChange();
    LessonEngine.refreshGates();
    updateReadyGlow();
  }

  /* ---------- her adımda tekrar eden ortak DOM ----------
     Ders dosyasının onStepChange'i EN BAŞTA bunu çağırır, sonra kendi
     işine bakar. */
  function paintStepDom() {
    var s = step();
    var fentop = document.querySelector('.fentop-container');
    if (fentop) {
      fentop.classList.toggle('step1-hero', s === cfg.heroStep);
      /* `adim4-tam-video` BURADA takiliyor, ders dosyasinda degil:
         asagidaki ustBarOlc() ders seridini olcuyor ve serit tam bu
         sinifla gizleniyor (bkz. index-theme.css). Ders dosyasinda
         kalsaydi olcu bir adim GERIDEN gelirdi - sinif paintStepDom'dan
         SONRA takiliyordu. Yalnizca video adimi olan derste anlamli,
         o yuzden cfg.ideStep'e bagli. */
      if (cfg.ideStep !== null) {
        fentop.classList.toggle('step4-ide', s === cfg.ideStep);
        document.body.classList.toggle('adim4-tam-video', s === cfg.ideStep);
      }
    }
    var codeContainer = document.getElementById('codeContainer');
    if (codeContainer) codeContainer.style.display = (s === cfg.codeCardsStep) ? 'flex' : 'none';
    // Şeridin dolgusu adıma göre değişiyor (Adım 4 sıkıştırması), ölçü tazelensin.
    ustBarOlc();
  }

  /* ---------- üst yapışkan barların toplam boyu ----------
     Sol panel yapışkan (bkz. index-theme.css .left-panel): nereye
     yapışacağı, üstünde duran yapışkan başlık + ders şeridinin toplam
     boyuna bağlı. Sabit yazılmaz — şerit ekran darken iki satıra
     düşüyor, Adım 4'te dolgusu kısalıyor, ders sayısı değişebiliyor. */
  function ustBarOlc() {
    var toplam = 0;
    ['.header-bar', '.sidebar-panel'].forEach(function (sec) {
      var el = document.querySelector(sec);
      if (el) toplam += Math.round(el.getBoundingClientRect().height);
    });
    if (toplam > 0) document.documentElement.style.setProperty('--ust-bar', toplam + 'px');
  }
  window.addEventListener('resize', ustBarOlc);
  window.LessonPageUstBar = ustBarOlc;

  function setup(options) {
    options = options || {};
    for (var k in options) {
      if (Object.prototype.hasOwnProperty.call(options, k)) cfg[k] = options[k];
    }
    if (window.UsbLink && UsbLink.init) UsbLink.init({ onChange: usbDurumDegisti });
    /* Sayfa betiği veriyi okudu, LessonEngine.start() henüz çağrılmadı:
       sekmelerin üretilip boyanacağı an tam bu (bkz. sekmeleriUret).
       Sekmedeki bir hata dersi açılmaz hâle getirmesin (setup'tan sonra
       start() gelir); DOMContentLoaded yine dener, hata orada görünür. */
    try { sekmeleriBoya(); } catch (e) { if (window.console) console.error('[lesson-page] sekmeler boyanamadı', e); }
  }

  /* Ders dosyaları bu ikisini kendi adlarıyla da çağırıyor (ve
     video-player.js `window.updateReadyGlow`u arıyor). */
  window.syncUsbSahne = syncUsbSahne;
  window.updateReadyGlow = updateReadyGlow;
  window.usbDurumDegisti = usbDurumDegisti;

  /* Adımın şartı sağlandı mı? `readyWhen` zaten "İleri" parıltısı için
     duruyordu; köşedeki AI yardımcısı da aynı bilgiyi kullanıyor (çalışan
     çocuğu dürtmemek için). Şartsız adımda null döner — "bilinmiyor",
     "sağlanmadı" değil. */
  function stepReady() {
    var sart = cfg.readyWhen[step()];
    if (typeof sart !== 'function') return null;
    try { return !!sart(); } catch (e) { return null; }
  }

  /* ---------- üst ders sekmeleri: TEK kilit kuralı ----------
     Arda (2026-09-28): "1.2'ye geçince üstten oto 1.3'ün de kilidi
     açılıyor sanki." Her sayfa sekmeleri elle yazıyordu: 1.1'de 1.3 hep
     kilitli, 1.2'de 1.3 hep açıktı. Kural artık tek: bir ders, ondan
     önceki dersin rozeti kazanılmışsa açık. Rozet değişince (ders sonu,
     buluttan senkron) yeniden boyanır.

     Sekmelerin kendisi de artık elle yazılmıyor (2026-10-19, ders listesi
     tek kaynakta: assets/js/dersler.js). Ders HTML'inde yalnız boş
     #lessonList durur; burası onu bu sayfanın dersinin MODÜLÜNDEKİ
     derslerle doldurur (Arda, 2026-10-06: modül modül). Sekmenin
     data-step'i listedeki SIRA (1'den): modül değişince "1.n" varsayımı
     bozulmasın diye (Ders 2.1). Bir ders, listede kendinden öncekinin
     rozetiyle açılır: 2.1'in önkoşulu 1.6.

     NE ZAMAN üretilir: "bu sayfanın dersi" (Dersler.sayfadaki) önce veri
     dosyasına bakar, veri dosyası ise bu dosyadan SONRA yükleniyor; o
     yüzden dosya başında değil, ilk boyamada üretilir. İlk boyama
     setup()'ta: sayfa betiği veriyi okumuş, LessonEngine.start() henüz
     çağrılmamış olur. Sayfa betikleri sekmelere start()'tan sonra
     bakıyor (1.1: rozet gelince 2. sekmenin kilidini açarken onu arıyor),
     yani sekme o anda yerinde. DOMContentLoaded'daki boyama yedek. */
  function kacis(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var sekmelerUretildi = false;
  function sekmeleriUret() {
    if (sekmelerUretildi || !window.Dersler) return;
    var liste = document.getElementById('lessonList');
    var bu = Dersler.sayfadaki();
    if (!liste || !bu) return;
    liste.innerHTML = '';
    Dersler.modulDersleri(bu.modul).forEach(function (d) {
      var el = document.createElement('div');
      el.className = 'lesson-item' + (d === bu ? ' active' : '');
      el.dataset.step = String(d.sira);
      el.innerHTML = '<span class="lesson-num">' + kacis(d.no) + '</span>' +
        '<span class="lesson-name">' + kacis(d.sekme) + '</span>';
      liste.appendChild(el);
    });
    sekmelerUretildi = true;
    // Şerit boş geliyordu, şimdi doldu: yapışkan sol panelin yeri tazelensin.
    ustBarOlc();
  }

  function sekmeleriBoya() {
    sekmeleriUret();
    document.querySelectorAll('#lessonList .lesson-item').forEach(function (el) {
      var d = window.Dersler ? Dersler.LISTE[parseInt(el.dataset.step, 10) - 1] : null;
      if (!d) return;
      var onceki = Dersler.onceki(d);
      var aktif = el.classList.contains('active');
      var acik = aktif || !onceki || Dersler.rozetVar(onceki) || !!(window.Yonetici && Yonetici.aktif('kilit'));
      var bitti = Dersler.rozetVar(d);
      var yeni = document.createElement(acik && !aktif ? 'a' : 'div');
      yeni.className = 'lesson-item' + (aktif ? ' active' : '') + (acik ? '' : ' locked');
      yeni.dataset.step = String(d.sira);
      if (acik && !aktif) { yeni.href = d.sayfa; yeni.style.textDecoration = 'none'; }
      yeni.innerHTML = '<span class="lesson-num">' + kacis(d.no) + '</span>' +
        '<span class="lesson-name">' + kacis(d.sekme) + '</span>' +
        (bitti ? '<span class="lesson-status"><svg class="icon"><use href="#icon-check"/></svg></span>'
               : (acik ? '' : '<span class="lock-icon"><svg class="icon"><use href="#icon-lock"/></svg></span>'));
      if (!acik) {
        yeni.addEventListener('click', function () {
          if (window.showToast) showToast('Önce Ders ' + onceki.no + '’i bitir.', 'warn');
        });
      }
      el.replaceWith(yeni);
    });
  }
  /* Bir dersin rozeti yazılınca ya da silinince (ders sonu, buluttan
     senkron, hesap değişimi) yeniden boya. Anahtar adı Dersler'den. */
  if (window.Store && Store.subscribe) {
    Store.subscribe(function (key) {
      if (window.Dersler && Dersler.LISTE.some(function (d) { return d.rozetAnahtari === key; })) sekmeleriBoya();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sekmeleriBoya);
  else sekmeleriBoya();

  /* ---------- ders sonu "Sıradaki" kartı ----------
     Son adımdaki rozet kartının altında sıradaki dersi tanıtan kesikli
     kart. Ders 1.1-1.4'ün betikleri bunu elle yazıyordu, ders-sira.js
     veriden (`ders.sonraki`); yeni ders gelince bir önceki dersin kartı
     elle düzeltiliyordu. Artık tek yerden (2026-10-19): bağlantı, başlık
     ("Modül N tamam!" geçişi ve son dersin başlığı dahil: öbür derslerin
     hepsi bitmişse "Bütün dersleri bitirdin!", değilse "Son dersi
     bitirdin!") ve metin Dersler.sonrakiBilgi'den. Biçim ders-sira.js'teki
     kartın birebir aynısı. Sayfanın dersi bulunamazsa boş döner. */
  function sonrakiKartHtml() {
    var bilgi = window.Dersler ? Dersler.sonrakiBilgi(Dersler.sayfadaki()) : null;
    if (!bilgi) return '';
    return '<a class="next-teaser" href="' + bilgi.href + '" style="display:block; margin-top:14px; padding:14px 16px; border:2px dashed var(--color-primary); border-radius:var(--radius-md); text-decoration:none; color:inherit;">' +
      '<strong>' + bilgi.baslik + ' →</strong><br>' + bilgi.metin + '</a>';
  }

  window.LessonPage = {
    sekmeleriBoya: sekmeleriBoya,
    sonrakiKartHtml: sonrakiKartHtml,
    setup: setup,
    stepReady: stepReady,
    step: step,
    syncUsbSahne: syncUsbSahne,
    updateReadyGlow: updateReadyGlow,
    usbDurumDegisti: usbDurumDegisti,
    paintStepDom: paintStepDom
  };
})();
