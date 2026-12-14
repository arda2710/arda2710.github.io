/* ============================================================
   LED SIRASI DERSLERİ — 1.5'ten beri derslerin ortak sayfa betiği
   ============================================================
   1.5 Kara Şimşek (dk0140) ve 1.6 Trafik Lambası (dk0150) aynı iskelet:
   birkaç LED üst blokta tek sırada, her biri kendi pininde (wiring-diagram.js
   ledSirasi); sonraki dersler de (bugün 2.1, 2.2, 3.1) bu betikle açılır;
   hangi sayfaların yüklediği HTML'lerde. Derse özgü içerik VERİDE
   (assets/data altında dersin kendi dosyası, `ders` alanı): LED'ler ve renkleri,
   kodun loop() deseni, rozet metinleri. Dersin KİMLİĞİ (numara, modül, ad, rozet
   adı, XP öneki, quiz/rozet anahtarı, sıradaki ders) ders listesinden gelir
   (dersler.js, 2026-10-19); veride yazılmaz. Sayfa yalnız kendi veri dosyasını
   yükler; Dersler.sayfadaki() hangisi geldiyse onu bulur.

   Yapı Ders 1.4'ünkiyle aynı (bkz. lesson-1-4.js): kapılar çocuğun sözüne bakar,
   SEN YAP kodu çocuk değiştirir, derinlik isteğe bağlı açılır. 1.4'ten farkı:
   devre baştan kurulur (Arda, 2026-10-05: "yeniden diz, tek sıra").
   ============================================================ */

/* EKLENTİ KAYDI (robot ortak altyapısı, plan 2026-10-19 §1.1; talimat R5 §4.1). Bir eklenti betiği (ders-arac.js; ileride
   ders-gorev.js) sayfada bu betikten ÖNCE gelir ve yüklenirken yalnız DersSira.eklenti(ad, tanim) ile kaydolur; ders verisinde
   ders.eklenti = ad yazan ders onu kullanır (kancalar aşağıda E.*; eklenti yoksa her satır bugünkü yol). Aşağıdaki satırlar
   eklenti betiğinin başındakilerle AYNI: hangisi önce yüklenirse kaydı o kurar. */
window.DersSira = window.DersSira || {};
DersSira.eklentiler = DersSira.eklentiler || {};
if (!DersSira.eklenti) DersSira.eklenti = function (ad, tanim) {
  if (DersSira.eklentiler[ad]) { console.error('DersSira: "' + ad + '" eklentisi zaten kayıtlı, ikinci kayıt reddedildi.'); return false; }
  DersSira.eklentiler[ad] = tanim; return true;
};

let currentStep = 1;
let kimlik = null;       // ders listesindeki satır (dersler.js): numara, modül, anahtarlar
let lessonData = null;
let ders = null;
let wiring = null;

let yuklemeUygulandi = false;   // Adım 4: "yükledim, uyguladım"
let kutuphaneKuruldu = false;   // Adım 4 (ders.kutuphane varsa): "Kurdum"
let kodYuklendi = false;        // yapışkan: Adım 5'e bir kez geçildi
let senYapDurum = {};           // Adım 7: görev id → true | seçim metni
let E = null, api = null;       // dersin eklentisi (ders.eklenti) ve kancalarına verilen ortak işlevler (initDersSira kurar)

/* İsteğe bağlı ders alanları (plan 2026-10-19 §6; hepsi yoksa bugünkü davranış):
     usbSonda    kablo kutusu devre sahnesinin ALTINDA; odak, kapı ve yönlendirme önce devre
     kutuphane   {ad, sahne}: Adım 4'te Kütüphane Yöneticisi sahnesi + "Kurdum" beyanı (kapı)
     kurulacak, eskiPin   wiring-diagram.js devam modu (önceki dersin devresi üstünde)
     hataSahneleri, seriDogru   "olmadı" kartları (lesson-engine.js)
     metinler    LED'e özgü ekran metinlerinin derse göre karşılığı (plan §6.3)
     eklenti     eklentinin adı (DersSira.eklentiler; robot dersleri 'arac': ders-arac.js), eklentinin alanları onun dosyasında
     kodCipleri  { sabit adı: yazı }: Adım 4 önizlemesinde o sabitin satırının sonunda kısa not çipi (9.1 "kalibre et")
     senYapSahne Adım 7'de görevlerin üstünde izlenen sahne (izle-sahneleri.js adı; başlığı metinler.senYapSahneBaslik)
     usbKapilari kartın bilgisayara bağlı olması gereken adımlar (kapı ve engel yalnız bunlarda USB'ye bakar; yoksa hepsi) */
function metin(ad, varsayilan) { return (ders.metinler && ders.metinler[ad]) || varsayilan; }

function renderStepContent() {
  const area = document.getElementById('interactiveArea');
  area.innerHTML = '';

  if (currentStep === 2) {
    area.innerHTML = LessonEngine.renderMaterials();
  } else if (currentStep === 3) {
    const kablo = UsbLink.html();
    area.innerHTML = (ders.usbSonda ? '' : kablo) + `
      <div class="wiring-hero" id="wiringHero" aria-label="Devre şeması"></div>
      ${ders.usbSonda ? kablo : ''}${pinHaritasiHtml()}`;
    UsbLink.paint();
    mountMainWiring();
  } else if (currentStep === 4) {
    area.innerHTML = (ders.kutuphane ? kutuphaneHtml() : '') + `
      <div class="quiz-box">
        <strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-bolt"/></svg>Karta yükleyeceğin kod</strong>
        <p class="step-card-desc" style="margin-top:6px;">${ders.kodNotu}</p>
        ${kodOnizlemeHtml()}
        <button class="ai-prompt-btn" style="margin-top:10px;" onclick="LessonEngine.copyUserCode()"><svg class="icon"><use href="#icon-clipboard"/></svg>Kodu Kopyala</button>
      </div>
      ${yuklemeAdimlariHtml()}`;
    if (ders.kutuphane) sahneKutusuKur('kutuphane', ders.kutuphane.sahne);
  } else if (currentStep === 5) {
    area.innerHTML = (ders.seriSahne ? seriSahneHtml() : '') + `<div class="quiz-box">${LessonEngine.ledCheckHtml()}</div>`;
    LessonEngine.restoreLedCheck();
    if (ders.seriSahne) seriSahneKur();
  } else if (currentStep === 6) {
    area.innerHTML = LessonEngine.clickToLearnHtml({
      extraButtonHtml: `<button class="ai-prompt-btn" style="margin-top:12px;" onclick="LessonEngine.copyUserCode()"><svg class="icon"><use href="#icon-clipboard"/></svg>Kodu Panoya Kopyala</button>`
    }) + merakKosesiHtml();
    LessonEngine.initAccordions(false);
    LessonEngine.merakSahneKur(area);
  } else if (currentStep === 7) {
    area.innerHTML = (ders.senYapSahne ? sahneKutusuHtml({
      on: 'senyap',
      baslik: metin('senYapSahneBaslik', 'Önce izle'),
      aria: sahneAria(ders.senYapSahne, 'Görevin nasıl yapılacağını gösteren animasyon')
    }) : '') + senYapHtml();
    if (ders.senYapSahne) sahneKutusuKur('senyap', ders.senYapSahne);
  } else if (currentStep === 8) {
    LessonEngine.renderQuiz();
  } else if (currentStep === 9) {
    // "Sıradaki" kartı bütün derslerde ortak (LessonPage.sonrakiKartHtml ← Dersler.sonrakiBilgi).
    area.innerHTML = `
      <div class="badge-card">
        <img class="badge-medal" src="assets/img/rozet/ders-${kimlik.tireli}.webp" alt="" draggable="false">
        <h3 style="color: var(--color-primary);">${ders.rozet} Rozeti</h3>
        <p style="font-size: 12px; color: var(--color-text-muted); margin-top: 4px;">${ders.rozetAlt}</p>
      </div>
      ${LessonPage.sonrakiKartHtml()}`;
    const anahtar = kimlik.rozetAnahtari;
    const firstTime = Store.get(anahtar) !== 'earned';
    Store.set(anahtar, 'earned');
    if (window.FX) {
      FX.awardOnce(kimlik.on + '_badge', 100, 'XP', document.querySelector('.badge-medal'));
      FX.celebrate({
        emoji: '🏅',
        nesne: 'rozet/ders-' + kimlik.tireli,   // derse özel rozet (blender/ders-rozet.py)
        title: ders.rozet + ' Rozeti!',
        sub: firstTime ? ders.kutlamaAlt : 'Rozetin cebinde. Modül ' + ders.modul + ' yolculuğun sürüyor!',
        confetti: 160,
        duration: 3800
      });
    } else {
      LessonEngine.burstConfetti();
    }
  }

  /* Eklentinin bu adıma koyduğu içerik (robot: güç fişi beyan kartı): önce / sonra, dinleyicileri kur(area)'da. */
  const ek = E && E.adimlar ? ((E.adimlar(api) || {})[currentStep]) : null;
  if (ek) {
    if (ek.once) area.insertAdjacentHTML('afterbegin', ek.once);
    if (ek.sonra) area.insertAdjacentHTML('beforeend', ek.sonra);
    if (ek.kur) ek.kur(area);
  }

  syncLeftPanel();
  syncUsbSahne();
}

/* Sol paneldeki kart+laptop sahnesi yalnızca Adım 1'de (bkz. lesson-1-4.js). */
function syncLeftPanel() {
  const panel = document.getElementById('leftPanel');
  const kart = document.getElementById('layer-kart');
  if (!panel) return;
  const goster = currentStep === 1;
  panel.classList.toggle('is-off', !goster);
  if (kart && window.BoardSVG) {
    if (goster && !kart.innerHTML) kart.innerHTML = BoardSVG.groupMarkup({ ids: true });
    else if (!goster && kart.innerHTML) kart.innerHTML = '';
  }
}

function usbEkIs() {
  if (wiring && wiring.setPlugged) wiring.setPlugged(UsbLink.connected());
  if (wiring && wiring.setCodeUploaded) wiring.setCodeUploaded(kodYuklendi);
}

/* ---- Devre şeması --------------------------------------------------- */
function mountWiringDiagram() {
  const host = document.createElement('div');
  const ortak = {
    container: host,
    steps: lessonData.wiringSteps,
    guide: lessonData.wiringGuide,
    partInfo: (id) => (window.PartsGallery ? PartsGallery.get(id) : null),
    ledSirasi: ders.ledSirasi,
    trafikModulu: !!ders.trafikModulu,
    buton: !!ders.buton,                 // Ders 3.1: buton + 10K pull-down (wiring-diagram.js buton düzeni)   // Ders 1.6: trafik lambası modülü (wiring-diagram.js modul düzeni)
    desen: ders.desen,
    emptyTitle: ders.bosBaslik,
    emptyHint: ders.bosIpucu,
    emptyNote: ders.bosNot,
    doneText: 'Kodu bir sonraki adımda yükleyeceksin.',
    doneCheck: ders.bitisKontrol,
    // Devam modu (6.1, 6.2): yalnız yeni işler kurulur; ilk adım güç kesme ("Çıkardım").
    kurulacak: ders.kurulacak,
    kumanda: ders.kumanda,               // Ders 6.1+: kumanda kolu + I2C kablosu (varsa kumanda düzeni kurulur; kolun yeri wiring-diagram.js KOL_SECILEN)
    surucu: ders.surucu,                 // Ders 7.1: motor sürücü + teller (varsa sürücü düzeni kurulur; yeri wiring-diagram.js SURUCU_SECILEN)
    eskiPin: ders.eskiPin,
    gucYok: metin('gucYok', ''),
    devreTamam: metin('devreTamam', ''),
    onBeyan: function (adim) { if (adim && adim.usb === false) UsbLink.cikar(); },
    onStepChange: function () { LessonEngine.refreshGates(); updateReadyGlow(); }
  };
  // Eklentinin sahnesi (robot dersleri: ders.aracSahne varsa araç sahnesi; WD ile aynı arayüz). Yoksa bugünkü WD.
  const s = E && E.sahne ? E.sahne(ortak, api) : null;
  if (s) { wiring = window.wiring = s; return; }
  if (!window.WiringDiagram) return;
  wiring = window.wiring = WiringDiagram.mount(ortak);
}

function mountMainWiring() {
  if (!wiring) return;
  const host = document.getElementById('wiringHero');
  if (host && wiring.element.parentElement !== host) host.appendChild(wiring.element);
  heroYuksekligiAyarla();
}

/* Ölçü gerekçesi: bkz. lesson-1-2.js heroYuksekligiAyarla. */
function heroYuksekligiAyarla() {
  const hero = document.getElementById('wiringHero');
  if (!hero) return;
  let ust = 0, el = hero;
  while (el) { ust += el.offsetTop; el = el.offsetParent; }
  const altNav = document.querySelector('.bottom-nav');
  const alt = altNav ? Math.round(altNav.getBoundingClientRect().height) : 0;
  hero.style.setProperty('--wd-ust', (ust + alt + 6) + 'px');
}
window.addEventListener('resize', heroYuksekligiAyarla);

function syncWiringToStep() {
  if (!wiring) return;
  if (currentStep >= 5) kodYuklendi = true;
  if (wiring.setCodeUploaded) wiring.setCodeUploaded(kodYuklendi);
  wiring.setGuideVisible(currentStep === 3);
  if (wiring.setPlugged) wiring.setPlugged(UsbLink.connected());
}

function devreKuruldu() { return !!(wiring && wiring.isBuilt()); }
function kutuphaneTamam() { return !ders.kutuphane || kutuphaneKuruldu; }

function pinHaritasiHtml() {
  return LessonEngine.pinMapHtml({
    id: 'pinMapBody',
    icon: 'icon-box',
    title: ders.pinBaslik,
    body: ders.pinAciklama,
    alt: 'Deneyap Mini v2 genişletilmiş pin diyagramı: sol sırada A0-A7, DA0, DA1, D10, D9, GND, 3V3, 5V; sağ sırada EN, RX, TX, D2, D3, MO, MI, MC, SC, SD, 3V3, GND. MI pini Arduino tarafında D5, MC pini D6 adıyla kullanılır.'
  });
}

/* ---- Adım 4: kod + yükleme ------------------------------------------ */
function kodOnizlemeHtml() {
  const kod = LessonEngine.lessonCode();
  const kacis = kod.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  /* Robot dersleri (ders.hizSiniri; talimat §5.2, RK A-5): hız sabitinin satırının sonunda kadran çipi. Değer ve sınır Koda
     Tıkla'nın hiz tipinden (LessonEngine.kodEtkisi: değer DersModel'den, okunamazsa çip yok). Çip tıklanmaz ve seçilemez
     (styles.css .kod-kadran-cip): elle kopyalanan koda karışmaz; "Kopyala" lessonCode()'dan kopyalar. hizSiniri yoksa dize bugünkü. */
  const satirlar = lessonData.ctlLines || [];
  if ((typeof ders.hizSiniri === 'number' || ders.kodCipleri) && satirlar.map(function (l) { return l.code; }).join('\n') === kod) {
    const html = satirlar.map(function (l, i) {
      const e = LessonEngine.kodEtkisi(i);
      const k = String(l.code).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      // 9.1 (ders.kodCipleri): sabitin tanımlandığı satırın sonunda kısa not çipi.
      const t = ders.kodCipleri && /^\s*const\s+[\w\s]+?\s+(\w+)\s*=/.exec(String(l.code));
      const cip = t && Object.prototype.hasOwnProperty.call(ders.kodCipleri, t[1]) ? '<span class="kod-cip" aria-hidden="true">' + ders.kodCipleri[t[1]] + '</span>' : '';
      return k + cip + (typeof ders.hizSiniri === 'number' && e && e.tip === 'hiz' && typeof e.deger === 'number' ? '<span class="kod-kadran-cip" aria-hidden="true">' +
        '<img src="assets/img/kod/kadran.webp" alt="" draggable="false"><b>%' + e.deger + '</b> · sınır %' + e.sinir + '</span>' : '');
    }).join('\n');
    return `<pre class="kod-onizleme" aria-label="Karta yüklenecek kod"><code>${html}</code></pre>`;
  }
  return `<pre class="kod-onizleme" aria-label="Karta yüklenecek kod"><code>${kacis}</code></pre>`;
}

function yuklemeAdimlariHtml() {
  const adimlar = [
    'Arduino IDE’de eski kodu sil, bu kodu yapıştır.',
    'Üstteki kart kutusunda <b>Deneyap Mini v2</b> yazıyor mu bak. Yazmıyorsa kart kutusuna tıkla: <b>Başka Kart ve Port Seç</b>.',
    'Alttaki çubukta <b>COM</b> portu yazıyor mu bak (ör. <b>COM4</b>). Yazmıyorsa <b>Başka Kart ve Port Seç</b> penceresinde portu seç.',
    'Sol üstteki <b>→ Yükle</b> düğmesine bas.'
  ];
  return `
    <div class="quiz-box${yuklemeUygulandi ? ' is-done' : ''}" id="yuklemeKart" style="margin-top:14px;">
      <strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-wrench"/></svg>Arduino IDE’de yükle</strong>
      <ol class="yukleme-adimlari">
        ${adimlar.map(a => `<li>${a}</li>`).join('')}
      </ol>${E && E.yukleme ? (E.yukleme(api) || '') : ''}
      <button type="button" class="ai-prompt-btn yukleme-onay" id="yuklemeOnayBtn"
              onclick="yuklemeyiUyguladim(this)"${yuklemeUygulandi ? ' disabled' : ''}>
        <svg class="icon"><use href="#icon-${yuklemeUygulandi ? 'check' : 'bolt'}"/></svg>${yuklemeUygulandi ? 'Uyguladım' : 'Yükledim, uyguladım'}
      </button>
      <p class="step-card-desc yukleme-onay-not">${metin('yuklemeNotu', 'LED\'ler beklediğin gibi yanmasa bile bas — onlara <strong>Adım 5</strong>’te birlikte bakacağız.')}</p>
    </div>`;
}

/* ---- Adım 4 (ders.kutuphane): Kütüphane Yöneticisi sahnesi + "Kurdum" beyanı ----
   Kodun kullandığı kütüphane bir kez kurulur. Sahne izle-sahneleri.js'te (ders.kutuphane.sahne);
   altında tek beyan düğmesi. Beyan SESSİZ (Kurallar.md: ses yalnız ödül anında) ve geri
   alınmaz: çocuğun sözü. Kapı 4 bu beyana bakar. */
function kutuphaneHtml() {
  const k = ders.kutuphane;
  const dugme = `
      <button type="button" class="ai-prompt-btn beyan" id="beyan-kutuphane" style="margin-top:10px;"
              onclick="kutuphaneKurdum(this)"${kutuphaneKuruldu ? ' disabled' : ''}>
        <svg class="icon"><use href="#icon-${kutuphaneKuruldu ? 'check' : 'wrench'}"/></svg>Kurdum</button>`;
  return sahneKutusuHtml({
    on: 'kutuphane',
    kutuId: 'kutuphaneKart',
    baslik: 'Önce kütüphaneyi kur: ' + k.ad,
    aria: sahneAria(k.sahne, 'Arduino IDE’de Kütüphane Yöneticisi’nden ' + k.ad + ' kütüphanesini kurmayı gösteren animasyon'),
    ek: dugme
  });
}

function kutuphaneKurdum(btn) {
  kutuphaneKuruldu = true;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<svg class="icon"><use href="#icon-check"/></svg>Kurdum';
  }
  LessonEngine.refreshGates();
  updateReadyGlow();
}

function yuklemeyiUyguladim(btn) {
  yuklemeUygulandi = true;
  const kart = document.getElementById('yuklemeKart');
  if (kart) kart.classList.add('is-done');
  if (btn) {
    btn.classList.add('is-done');
    btn.disabled = true;
    btn.innerHTML = '<svg class="icon"><use href="#icon-check"/></svg>Uyguladım';
  }
  if (window.FX) { try { FX.sound('unlock'); FX.pop(btn, 1.18); } catch (e) {} }
  LessonEngine.refreshGates();
  updateReadyGlow();
}

/* ---- İzle sahnesi kutusu (Adım 5 seri sahnesi; Adım 4 kütüphane sahnesi) ----
   Motion design (kurulum-sahne.js SAHNELER, 6.1'den beri izle-sahneleri.js), etkileşimli
   alet değil: çocuk aynısını kendi Arduino IDE'sinde yapar. Oynatıcı yalın: oynat/durdur
   + sarma. Kimlikler önekle: Adım 5 'seri' (#seriSahne, #seriOynat, #seriCubuk,
   #seriCerceve, #seriBuyut; 2.1/2.2'den beri aynı), Adım 4 'kutuphane'. */
function sahneAria(ad, varsayilan) {
  const s = window.KurulumSahne && KurulumSahne.sahneler && KurulumSahne.sahneler[ad];
  return (s && s.aria) || varsayilan;
}
function sahneKutusuHtml(o) {
  return `
    <div class="quiz-box seri-sahne-kutu"${o.kutuId ? ` id="${o.kutuId}"` : ''} style="margin-bottom:14px;">
      <strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-search"/></svg>${o.baslik}</strong>
      <div class="seri-sahne-cerceve" id="${o.on}Cerceve">
        <div class="vp-video seri-sahne" id="${o.on}Sahne" role="img" aria-label="${o.aria}"></div>
        <button type="button" class="vp-fullscreen-btn" id="${o.on}Buyut" title="Videoyu büyüt"><svg class="icon"><use href="#icon-expand"/></svg></button>
        <div class="vp-durdu" aria-hidden="true"><svg viewBox="0 0 12 12"><rect x="2" y="1.5" width="2.8" height="9" rx="0.8" fill="currentColor"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8" fill="currentColor"/></svg>Durdu</div>
      </div>
      <div class="seri-sahne-kontrol">
        <button type="button" class="vp-btn vp-btn-pill" id="${o.on}Oynat">▶ Video Oynat</button>
        <input type="range" id="${o.on}Cubuk" min="0" max="1000" value="0" aria-label="Animasyonda ilerle">
      </div>${o.ek || ''}
    </div>`;
}

/* Adım 5 (Ders 2.1'den beri): Seri Monitör'ü açmayı gösteren sahne. Başlık derse göre
   (metinler.seriBaslik), aria sahnenin kendisinden (izle-sahneleri.js `aria`). */
function seriSahneAdi() { return typeof ders.seriSahne === 'string' ? ders.seriSahne : 'seri'; }
function seriSahneHtml() {
  return sahneKutusuHtml({
    on: 'seri',
    baslik: metin('seriBaslik', 'Seri Port Ekranı\'nı aç'),
    aria: sahneAria(seriSahneAdi(), 'Arduino IDE\'de Seri Port Ekranı\'nı açıp hızı 115200 seçmeyi gösteren animasyon')
  });
}

function seriSahneKur() {
  // 2.1: 'seri' (YANDI/SONDU); 2.2: ders.seriSahne = 'seriTrafik' (KIRMIZI/YESIL/SARI).
  sahneKutusuKur('seri', seriSahneAdi());
}

function sahneKutusuKur(on, ad) {
  const el = document.getElementById(on + 'Sahne');
  if (!el || !window.KurulumSahne) return;
  KurulumSahne.bagla(el);
  el.src = 'sahne:' + ad;
  el.load();
  const dugme = document.getElementById(on + 'Oynat');
  const cubuk = document.getElementById(on + 'Cubuk');
  /* 1.1'deki oynatıcıyla aynı dil (video-player.js): sarı düğme "Video Oynat / Videoyu Durdur";
     bir kez oynamış video durunca sol üstte küçük "Durdu" + hafif karartma (video-player.css .vp-durdu). */
  const cerceve = document.getElementById(on + 'Cerceve');
  const boya = () => {
    dugme.textContent = el.paused ? (el.ended ? '↺ Tekrar İzle' : '▶ Video Oynat') : '⏸ Videoyu Durdur';
    cerceve.classList.toggle('vp-oynuyor', !el.paused);
    cerceve.classList.toggle('vp-bitti', !!el.ended);
    if (!el.paused) cerceve.classList.add('vp-basladi');
  };
  const cevir = () => { if (el.paused) el.play(); else el.pause(); };
  dugme.addEventListener('click', cevir);
  el.addEventListener('click', cevir);
  ['play', 'pause', 'ended'].forEach(o => el.addEventListener(o, boya));
  el.addEventListener('timeupdate', () => { if (el.duration) cubuk.value = Math.round(el.currentTime / el.duration * 1000); });
  cubuk.addEventListener('input', () => { if (el.duration) el.currentTime = cubuk.value / 1000 * el.duration; });
  // Büyüt/küçült: 1.1'deki video oynatıcının düğmesiyle aynı (Fullscreen API, kutu tam ekrana).
  const kutu = cerceve.closest('.seri-sahne-kutu');
  const buyut = document.getElementById(on + 'Buyut');
  const tamMi = () => (document.fullscreenElement || document.webkitFullscreenElement) === kutu;
  const boyaBuyut = () => {
    buyut.querySelector('use').setAttribute('href', tamMi() ? '#icon-collapse' : '#icon-expand');
    buyut.title = tamMi() ? 'Videoyu küçült' : 'Videoyu büyüt';
  };
  buyut.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!tamMi()) { const f = kutu.requestFullscreen || kutu.webkitRequestFullscreen; if (f) f.call(kutu); }
    else { const f = document.exitFullscreen || document.webkitExitFullscreen; if (f) f.call(document); }
  });
  document.addEventListener('fullscreenchange', boyaBuyut);
  document.addEventListener('webkitfullscreenchange', boyaBuyut);
}

/* 2026-10-08 (Arda): "2. modülden itibaren daha fazla kısmını kaldır, bilgi
   versin." Modül 2+ derslerde "Daha fazlası" katlaması yok (odak `daha`
   listeleri silinir) ve açılır kutular açık gelir. Modül 1 olduğu gibi. */
function bilgiAcik() { return ders.modul >= 2; }
function dahaSuz(odak) {
  if (!bilgiAcik()) return odak;
  Object.keys(odak).forEach(function (k) { delete odak[k].daha; });
  return odak;
}

/* ---- Adım 6: derinlik isteğe bağlı (Kurallar.md) ---------------------- */
function acilirKutu(id, icon, baslik, govde) {
  const acik = bilgiAcik();
  return `
    <div class="quiz-box pin-map" data-kutu="${id}" style="margin-top:14px;">
      <button type="button" class="pin-map-toggle${acik ? ' is-open' : ''}" aria-expanded="${acik}" aria-controls="${id}"
              onclick="LessonEngine.togglePinMap(this)">
        <span style="display:flex; align-items:center; gap:8px;">
          <svg class="icon"><use href="#${icon}"/></svg><strong>${baslik}</strong>
        </span>
        <span class="pin-map-chevron" aria-hidden="true">▾</span>
      </button>
      <div class="pin-map-body" id="${id}"${acik ? '' : ' hidden'}>${govde}</div>
    </div>`;
}

function merakKosesiHtml() {
  const m = lessonData.merakKosesi;
  return acilirKutu('merakBody', 'icon-search', m.baslik, LessonEngine.merakSahneHtml(m.sahne) + `<p class="step-card-desc">${m.metin}</p>`);
}

/* ---- Adım 7: SEN YAP (görev biçimleri 1.4'tekiyle aynı, bkz. lesson-1-4.js; CSS lesson-1-4.css) ---- */
/* Kapı için: görev CEVAPLANDI mı? Gözlemde her cevap kapıyı açar — çocuk
   takıldığında da devam edebilsin ("çocuğu boğma"). */
function gorevTamam(g) {
  const d = senYapDurum[g.id];
  return g.tip === 'sayi' ? d === true : !!d;
}
/* XP ve ✓ için: görev BAŞARILDI mı? Gözlem görevinde veri `beklenen`
   veriyorsa yalnız o seçenek başarıdır (2026-10-16 denetimi: "Hâlâ sürekli
   yanıyor" demek de görevi bitiriyor, 10 XP veriyordu). `beklenen` olmayan
   keşif görevlerinde (1.4 eşik, 1.6 süre) her cevap doğrudur. */
function gorevBasarili(g) {
  if (g.tip !== 'gozlem' || g.beklenen === undefined) return gorevTamam(g);
  return senYapDurum[g.id] === g.secenekler[g.beklenen];
}
function senYapTamam() { return lessonData.senYap.every(gorevTamam); }

function gorevHtml(g, i) {
  const bitti = gorevBasarili(g);
  const ipucu = `<details class="quiz-ipucu l14-ipucu"><summary><svg class="icon"><use href="#icon-bulb"/></svg><span class="quiz-ipucu-baslik">Takıldın mı? İpucuna bak</span><span class="quiz-ipucu-ac" aria-hidden="true"></span></summary><div class="quiz-ipucu-body">${g.ipucu}</div></details>`;
  let eylem = '';
  if (g.tip === 'yaptim') {
    eylem = `<button type="button" class="ai-prompt-btn l14-yaptim" onclick="gorevYaptim('${g.id}', this)"${bitti ? ' disabled' : ''}>
        <svg class="icon"><use href="#icon-${bitti ? 'check' : 'bolt'}"/></svg>${bitti ? 'Yaptım' : g.etiket}</button>`;
  } else if (g.tip === 'gozlem') {
    const secim = senYapDurum[g.id];
    eylem = `<div class="l14-sec" role="group" aria-label="Ne gördün?">` +
      g.secenekler.map((s, k) => `<button type="button" class="led-check-btn ${k === 0 ? 'ok' : 'no'}${secim === s ? ' selected' : ''}" onclick="gorevGozlem('${g.id}', ${k})">${s}</button>`).join('') +
      `</div><div class="l14-geri" id="geri-${g.id}" aria-live="polite"></div>`;
  } else if (g.tip === 'sayi') {
    // Soru görevden ayrı satırda, ipucu sorunun altında (gerekçe: bkz. lesson-1-4.js).
    eylem = `<div class="l14-sayi">
        <label class="l14-soru" for="sayi-${g.id}">${g.soru}</label>
        <input type="number" min="0" max="99" inputmode="numeric" id="sayi-${g.id}"${bitti ? ` value="${g.cevap}" disabled` : ''}
               onkeydown="if(event.key==='Enter') gorevSayi('${g.id}')">
        <button type="button" class="ai-prompt-btn" onclick="gorevSayi('${g.id}')"${bitti ? ' disabled' : ''}>Kontrol et</button>
      </div>
      ${ipucu}
      <div class="l14-geri" id="geri-${g.id}" aria-live="polite">${bitti ? `<div class="callout green"><svg class="icon callout-icon"><use href="#icon-check"/></svg><span>${g.dogru}</span></div>` : ''}</div>`;
  }
  return `
    <li class="l14-gorev${bitti ? ' is-done' : ''}" id="gorev-${g.id}">
      <div class="l14-gorev-bas"><span class="l13-no">${i + 1}</span><span>${g.gorev}</span></div>
      ${g.tip === 'sayi' ? '' : ipucu}
      ${eylem}
    </li>`;
}

/* Yetişkin kartı 3–4 madde (tests/test-ders-butunluk.mjs denetler); cümle sayıyı söyler. */
const YETISKIN_SAYI = { 3: 'üçünü', 4: 'dördünü' };
function senYapHtml() {
  const kac = YETISKIN_SAYI[lessonData.yetiskinKarti.length] || 'hepsini';
  const yetiskin = `
    <p class="step-card-desc">Bu kart çocuğa değil, yanındaki büyüğe yazıldı; AI ve internet gerekmez. Cevabı söylemeyin, şu ${kac} sırayla sorun:</p>
    <ol class="l13-liste">${lessonData.yetiskinKarti.map(s => `<li>${s}</li>`).join('')}</ol>`;
  return `
    <div class="quiz-box">
      <strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-clipboard"/></svg>SEN YAP</strong>
      <p class="step-card-desc" style="margin-top:6px;">${metin('senYapNotu', 'Her görevde: Arduino IDE\'de kodu değiştir → <strong>Yükle</strong> → LED\'lerine bak.')}</p>
      <ol class="l14-gorevler">${lessonData.senYap.map(gorevHtml).join('')}</ol>
    </div>
    ${acilirKutu('yetiskinBody', 'icon-brain', 'Yanındaki yetişkine', yetiskin)}`;
}

function gorevBitti(id, el) {
  const li = document.getElementById('gorev-' + id);
  if (li) li.classList.add('is-done');
  if (window.FX && li) {
    try { FX.awardOnce(kimlik.on + '_senyap_' + id, 10, 'XP', el || li); } catch (e) {}
    if (senYapTamam()) { try { FX.sound('unlock'); } catch (e) {} }
  }
  LessonEngine.refreshGates();
  updateReadyGlow();
}

function gorevYaptim(id, btn) {
  senYapDurum[id] = true;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<svg class="icon"><use href="#icon-check"/></svg>Yaptım';
  }
  gorevBitti(id, btn);
}

function gorevGozlem(id, k) {
  const g = lessonData.senYap.find(x => x.id === id);
  senYapDurum[id] = g.secenekler[k];
  const li = document.getElementById('gorev-' + id);
  if (li) li.querySelectorAll('.led-check-btn').forEach((b, j) => b.classList.toggle('selected', j === k));
  const geri = document.getElementById('geri-' + id);
  if (gorevBasarili(g)) {
    if (geri) geri.innerHTML = '';
    gorevBitti(id, li);
    return;
  }
  /* Beklenmeyen gözlem: sayı görevinin yanlış dalıyla aynı desen — suçlama
     yok, yol gösterilir, ipucu kendiliğinden açılır. Kapı yine açılır. */
  if (li) li.classList.remove('is-done');
  if (geri) geri.innerHTML = `<div class="callout yellow"><svg class="icon callout-icon"><use href="#icon-search"/></svg><span>Henüz olmamış. Kodu ve kabloyu bir daha kontrol edip yeniden yükle; aşağıdaki ipucu nereye bakacağını söylüyor.</span></div>`;
  const ip = li && li.querySelector('.l14-ipucu');
  if (ip) ip.open = true;
  LessonEngine.refreshGates();
  updateReadyGlow();
}

function gorevSayi(id) {
  const g = lessonData.senYap.find(x => x.id === id);
  const inp = document.getElementById('sayi-' + id);
  const geri = document.getElementById('geri-' + id);
  if (!inp || !geri || senYapDurum[id] === true) return;
  const v = parseInt(inp.value, 10);
  if (isNaN(v)) {
    geri.innerHTML = `<p class="step-card-desc">Önce bir sayı yaz.</p>`;
    return;
  }
  if (v === g.cevap) {
    senYapDurum[id] = true;
    inp.disabled = true;
    const btn = inp.parentElement.querySelector('button');
    if (btn) btn.disabled = true;
    geri.innerHTML = `<div class="callout green"><svg class="icon callout-icon"><use href="#icon-check"/></svg><span>${g.dogru}</span></div>`;
    gorevBitti(id, inp);
  } else {
    // Yanlışta sayı söylenmez, yol gösterilir; ipucu kendiliğinden açılır.
    geri.innerHTML = `<div class="callout yellow"><svg class="icon callout-icon"><use href="#icon-search"/></svg><span><strong>${v}</strong> değil. Kodu bir daha tara; aşağıdaki ipucu nereye bakacağını söylüyor.</span></div>`;
    const ip = document.querySelector('#gorev-' + id + ' .l14-ipucu');
    if (ip) ip.open = true;
  }
}

function gorevlereGotur() {
  const g = lessonData.senYap.find(x => !gorevTamam(x));
  karta(g ? 'gorev-' + g.id : null);
}

function vurgula(el) {
  if (!el) return;
  el.classList.remove('is-calling');
  void el.offsetWidth;
  el.classList.add('is-calling');
  clearTimeout(el._vurguZaman);
  el._vurguZaman = setTimeout(function () { el.classList.remove('is-calling'); }, 1800);
}

function karta(id) {
  const el = id && document.getElementById(id);
  if (!el) return;
  const yumusak = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: yumusak ? 'smooth' : 'auto', block: 'center' });
  vurgula(el);
}

function devreyeGotur() {
  const hero = document.getElementById('wiringHero');
  if (!hero) return;
  const yumusak = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  hero.scrollIntoView({ behavior: yumusak ? 'smooth' : 'auto', block: 'start' });
  vurgula(document.querySelector('#wd-guide:not([hidden]), #wd-done:not([hidden])'));
}

/* usbKapilari (genel veri alanı; plan §6.1, §8.3; RK A-10): kart Adım 5'ten sonra powerbank'la sürdüğü dersler (8.2, 9.1)
   bilgisayarsız sürer, kapılar orada kilitlenmemeli. Alan YOKSA hep true (yalnız 3–8 değil: engel bugün her adımda USB'ye
   bakıyor), yani ifadeler bugünküne indirgenir. */
function usbGerek(n) { return !Array.isArray(ders && ders.usbKapilari) || ders.usbKapilari.indexOf(n) !== -1; }

const READY_WHEN = {
  2: () => LessonEngine.materialsReadyFlag,
  3: () => (!usbGerek(3) || UsbLink.connected()) && devreKuruldu(),
  4: () => (!usbGerek(4) || UsbLink.connected()) && kutuphaneTamam() && yuklemeUygulandi,
  7: () => senYapTamam(),
  8: () => LessonEngine.quizPassed
};

function onStepChange(step, prevStep) {
  currentStep = step;
  LessonPage.paintStepDom();
  syncWiringToStep();
  renderStepContent();
  if (step !== prevStep && (step === 3 || step === 7)) basaDon();
}

function basaDon() {
  const yumusak = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hedef = document.scrollingElement || document.documentElement;
  hedef.scrollTo({ top: 0, behavior: yumusak ? 'smooth' : 'auto' });
}

(function initDersSira() {
  /* Kimlik ders listesinden, içerik veriden. Veri dosyası bu betikten önce
     yüklendi; sayfadaki() yüklü veriden (yoksa adresten) dersi bulur.
     `ders` = verideki içerik + listeden numara/modül/ad/rozet adı. */
  kimlik = Dersler.sayfadaki();
  lessonData = Dersler.veri(kimlik);
  ders = Object.assign({}, lessonData.ders, { no: kimlik.no, modul: kimlik.modul, ad: kimlik.ad, rozet: kimlik.rozet });
  /* Eklenti (ders.eklenti): kayıtlı değilse konsola yazılır, ders eklentisiz (bugünkü yol) açılır. Eklentinin metinleri
     varsayılandır: veri her zaman üstün (anahtar anahtar). Birleşmiş metinler dışa: ders-ekler.js mucitMetni() ham veriyi
     değil bunu okur (ders, verinin SIĞ kopyası; birleştirme ham veriye yansımaz). */
  E = ders.eklenti ? (DersSira.eklentiler[ders.eklenti] || null) : null;
  if (ders.eklenti && !E) console.error('ders-sira.js: "' + ders.eklenti + '" eklentisi yüklenmemiş (betiği ders-sira.js\'ten önce gelmeli).');
  api = { ders, lessonData, metin, karta, vurgula, tazele: () => { LessonEngine.refreshGates(); updateReadyGlow(); } };
  if (E && E.metinler) ders.metinler = Object.assign({}, E.metinler, ders.metinler || {});
  DersSira.metinler = ders.metinler || {};
  const sonraki = Dersler.sonrakiBilgi(kimlik);   // son derste portala döner

  const usb = () => UsbLink.connected() || UsbLink.gateMessage();

  const odakHam = {
    3: {
      // usbSonda (devam dersleri): önce rehber, kablo en son.
      sira: ders.usbSonda ? [
        { s: '#wd-guide, #wd-done', bitti: devreKuruldu },
        { s: '#usbTak', bitti: '.is-on' }
      ] : [
        { s: '#usbTak', bitti: '.is-on' },
        { s: '#wd-guide, #wd-done', bitti: devreKuruldu }
      ],
      daha: ['.pin-map', '#wd-prev', '#wd-next']
    },
    4: {
      sira: (ders.kutuphane ? [{ s: '#beyan-kutuphane', kutu: '#kutuphaneKart', bitti: '[disabled]' }] : []).concat([
        { s: '#interactiveArea .ai-prompt-btn:not(.yukleme-onay):not(.beyan)' },
        { s: '#yuklemeOnayBtn', kutu: '#yuklemeKart', bitti: '[disabled]' }
      ])
    },
    6: {
      rehber: ['.ctl-line'],
      daha: ['[data-step-card]', '#interactiveArea .ai-prompt-btn', '.pin-map']
    },
    7: {
      sira: lessonData.senYap.map(g => ({ s: '#gorev-' + g.id, bitti: '.is-done' })),
      daha: ['.pin-map']
    }
  };
  const gates = {
    2: () => LessonEngine.materialsReadyFlag ||
         "Önce malzemelerini hazırlayıp 'Malzemeleri Hazırladım!' butonuna basmalısın!",
    3: () => {
      // usbSonda: kablo kurulumun son işi, kapı önce devreye bakar.
      if (ders.usbSonda && !devreKuruldu()) return ders.kurKapisi;
      if (usbGerek(3) && !UsbLink.connected()) return UsbLink.gateMessage();
      if (!devreKuruldu()) return ders.kurKapisi;
      return true;
    },
    4: () => {
      if (usbGerek(4) && !UsbLink.connected()) return UsbLink.gateMessage();
      if (!kutuphaneTamam())
        return metin('kutuphaneKapisi', "Önce kütüphaneyi kur: videoyu izle, Arduino IDE'de aynısını yap, sonra <strong>Kurdum</strong>'a bas.");
      if (!yuklemeUygulandi)
        return metin('yuklemeKapisi', "Kodu Arduino IDE'de karta yükle, sonra <strong>Yükledim, uyguladım</strong> düğmesine bas. LED'ler yanmasa da olur — onlara Adım 5'te bakacağız.");
      return true;
    },
    5: () => usbGerek(5) ? usb() : true,
    6: () => usbGerek(6) ? usb() : true,
    7: () => {
      if (usbGerek(7) && !UsbLink.connected()) return UsbLink.gateMessage();
      if (!senYapTamam()) return "SEN YAP görevlerinin hepsini (" + lessonData.senYap.length + ") dene.";
      return true;
    },
    8: () => (usbGerek(8) && !UsbLink.connected()) ? UsbLink.gateMessage()
         : (LessonEngine.quizPassed || "Lütfen önce mini sınavı doğru cevaplayın!")
  };
  /* Eklenti kancaları (ders.eklenti): kapı, hazır ve odak adım başına sarılır; eklenti yoksa nesneler bugünküyle aynı. */
  if (E) {
    const K = (E.kapilar && E.kapilar(api)) || {};
    Object.keys(K).forEach((n) => { gates[n] = ((v, f) => () => f(v))(gates[n] || (() => true), K[n]); });
    const H = (E.hazir && E.hazir(api)) || {};
    Object.keys(H).forEach((n) => { READY_WHEN[n] = ((v, f) => () => f(v))(READY_WHEN[n] || (() => false), H[n]); });
    const O = (E.odak && E.odak(api)) || {};
    Object.keys(O).forEach((n) => {
      const once = O[n].once || [];
      if (odakHam[n]) odakHam[n].sira = once.concat(odakHam[n].sira || []); else odakHam[n] = { sira: once };
    });
  }

  LessonEngine.init({
    nextLesson: { href: sonraki.href, label: sonraki.label },
    xpPrefix: kimlik.on,
    ledSirasi: ders.ledSirasi,   // Koda Tıkla kart sahnesi LED rengini buradan alır
    // "Olmadı" hata sahneleri: veride yazılıysa o (6.1+: dize kimlik ya da nesne, lesson-engine.js);
    // yoksa türetilir: modülde LED/direnç hazır (1.6, 2.2) → devre hataları yok.
    hataSahneleri: ders.hataSahneleri ||
      (ders.trafikModulu ? [] : ['reversed', 'short', 'noresistor']).concat(ders.seriSahne ? ['baud'] : []),
    seriDogru: ders.seriDogru,       // seri hata kartının doğrusu dersin kendi satırı ({sayi})
    metinler: ders.metinler || {},   // LED'e özgü metinlerin derse göre karşılığı (plan §6.3)
    hizSiniri: ders.hizSiniri,       // robot dersleri: Koda Tıkla kadranının sınır çizgisi (7.x, 8.x, 9.x 20; yoksa yok)
    // Kaldığın yerden devam: geçilen adımların sahnesi geri gelir.
    devamHazirla: function (enIleri) {
      if (enIleri > 3) { UsbLink.geriYukle(); if (wiring) wiring.setStep(wiring.stepCount() - 1); }
      if (enIleri > 4) { yuklemeUygulandi = true; kutuphaneKuruldu = true; }
      if (E && E.devam) E.devam(enIleri, api);
    },
    quizStorageKey: kimlik.quizAnahtari,   // cevap hash'lerinin tuzu da bu
    materials: lessonData.materials,
    ctlLines: lessonData.ctlLines,
    stepsData: lessonData.stepsData,
    totalSteps: 9,
    aiStep: 9,
    quizQuestions: lessonData.quizQuestions,
    aiPrompts: lessonData.aiPrompts,
    quizCelebrateSub: lessonData.quizCelebrateSub,
    ledCheck: lessonData.ledCheck,
    helpPrompt: lessonData.helpPrompt,
    odak: dahaSuz(odakHam),
    gates: gates,
    onBlocked: function (adim) {
      // Eklenti işlediyse (ör. eksik beyan kartına götürdü) başka bir şey yapılmaz.
      if (E && E.engel && E.engel(adim, api)) return;
      // usbSonda: devre bitmeden kablo kutusuna değil devreye götür (kapı 3 ile aynı sıra).
      if (ders.usbSonda && adim === 3 && !devreKuruldu()) { devreyeGotur(); return; }
      if (window.UsbLink && !UsbLink.connected() && usbGerek(adim)) { UsbLink.focusGate(); return; }
      if (adim === 3 && !devreKuruldu()) devreyeGotur();
      else if (adim === 4 && !kutuphaneTamam()) karta('kutuphaneKart');
      else if (adim === 4 && !yuklemeUygulandi) karta('yuklemeKart');
      else if (adim === 7 && !senYapTamam()) gorevlereGotur();
    },
    onStepChange: onStepChange,
    onReadyGlowChange: updateReadyGlow,
  });

  const leftKart = document.getElementById('layer-kart');
  if (leftKart && window.BoardSVG) leftKart.innerHTML = BoardSVG.groupMarkup({ ids: true });

  LessonPage.setup({
    readyWhen: READY_WHEN,
    onUsbChange: usbEkIs
  });
  mountWiringDiagram();

  LessonEngine.start();

  const leftToggle = document.getElementById('leftPanelToggle');
  const leftPanel = document.getElementById('leftPanel');
  if (leftToggle && leftPanel) {
    leftToggle.addEventListener('click', () => {
      const collapsed = leftPanel.classList.toggle('collapsed');
      leftToggle.setAttribute('aria-expanded', String(!collapsed));
      const label = leftToggle.querySelector('.panel-toggle-label');
      if (label) label.textContent = collapsed ? 'Büyüt' : 'Küçült';
    });
  }
})();
