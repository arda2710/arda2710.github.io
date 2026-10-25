/* ============================================================
   PORTAL (ANASAYFA) MANTIĞI
   ============================================================
   Ders kartları, modül kartları ve başlıktaki modül etiketi
   assets/js/dersler.js'ten gelir (ders listesinin tek kaynağı,
   2026-10-19); bu dosyada ve portal.html'de ders ya da modül elle yazılmaz.
   Ders bitince ders sayfası, dersin rozet anahtarıyla ('badge_lesson_X_Y',
   Dersler'de rozetAnahtari) Store'a (localStorage'ın tek kapısı) rozet
   yazar. Portal bu anahtarları okuyarak ilerleme çubuğunu ve ders
   kartlarının durumunu günceller. Henüz sayfası yapılmamış ders listeye
   hiç yazılmaz: EKRANA GELMEZ ve sayılmaz (Arda, 2026-09-28: "yakında
   falan demesin, direkt orada olmasın"). Bu yüzden portalda kilitli ya da
   "Yakında" kart yok; listedeki her ders açık bir bağlantı.
   ============================================================ */

(function () {
  'use strict';

  const D = window.Dersler;
  if (!D) {
    // dersler.js yüklenmeden portal çizilemez: sessiz boş sayfa yerine açık hata.
    console.error('[portal] assets/js/dersler.js yüklenmemiş: ders ve modül kartları çizilemiyor.');
    return;
  }

  /* Kartın beklediği alan adları (num, icon, title…) korunur; değerler listeden. */
  const LESSONS = D.LISTE.map((d) => ({
    id: d.id, num: d.no, icon: d.ikon, modul: d.modul,
    title: d.ad, desc: d.aciklama, hw: d.donanim, href: d.sayfa,
    on: d.on, rozetAnahtari: d.rozetAnahtari
  }));
  const modulunDersleri = (no) => LESSONS.filter((l) => l.modul === no);

  /* Portaldaki modül kartları: yalnız dersi olan modülün. Kimlikler eskiden
     portal.html'de elle yazılı kartlarınkiyle AYNI (atolyem.js, testler ve
     modul bağlantıları bunlara bakıyor): Modül 1'de sayı eki yok.
     Adı Dersler.MODULLER'den ayrı: bu dizi kartın DOM kimliklerini taşır. */
  const ek = (no) => (no === 1 ? '' : String(no));
  const MODUL_KARTLARI = D.MODULLER
    .filter((m) => modulunDersleri(m.no).length > 0)
    .map((m) => ({
      no: m.no, baslik: m.baslik, alt: m.alt,
      kart: 'modul' + m.no, grid: 'lessonGrid' + ek(m.no),
      pill: 'modulePill' + ek(m.no), fill: 'moduleProgressFill' + ek(m.no)
    }));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* Modül kartının iskeleti: eskiden portal.html'de elle yazılı olanla aynı
     yapı ve sınıflar. İçini (ders kartları, sayaç, çubuk, data-modul)
     renderLessons / renderProgress doldurur. */
  function modulKartiHtml(m) {
    const toplam = modulunDersleri(m.no).length;
    return `
    <section class="module-card" id="${m.kart}">
      <div class="module-card-head">
        <div>
          <h2>${esc(m.baslik)}</h2>
          <div class="module-sub">${esc(m.alt)}</div>
        </div>
        <span class="module-progress-pill" id="${m.pill}">0 / ${toplam} Ders Tamamlandı</span>
      </div>
      <div class="module-progress-track">
        <div class="module-progress-fill" id="${m.fill}"></div>
      </div>

      <div class="lesson-grid" id="${m.grid}"></div>
    </section>`;
  }

  /* Kartlar portal.html'deki yer tutucunun (#modulKartlari) yerine, yani
     eski elle yazılı kartların durduğu yere konur; main'in doğrudan
     çocukları olarak kalırlar. Yer tutucu gidince ikinci çağrı bir şey yapmaz. */
  function modulKartlariniKur() {
    const yer = document.getElementById('modulKartlari');
    if (!yer) return;
    yer.insertAdjacentHTML('beforebegin', MODUL_KARTLARI.map(modulKartiHtml).join(''));
    yer.remove();
  }

  /* portal.html#modul3 gibi bağlantılar (son dersin "Müfredata dön"ü):
     kartlar sayfayla değil betikle geldiği için tarayıcının kendi çapa
     kaydırması onları kaçırabilir. Kartlar dolduktan sonra biz kaydırırız.
     Yenileme ve geri/ileri gezintide tarayıcı eski konumu kendisi geri
     yükler; orada araya girilmez. */
  function capayaKaydir() {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
    const hedef = id && document.getElementById(id);
    if (!hedef || !hedef.closest('.module-card') || hedef.closest('[hidden]')) return;
    const gezinti = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    if (gezinti.type === 'reload' || gezinti.type === 'back_forward') return;
    hedef.scrollIntoView();
  }

  function isDone(lesson) {
    return Store.get(lesson.rozetAnahtari) === 'earned';
  }

  function renderLessons() {
    const activeId = (LESSONS.find((l) => !isDone(l)) || {}).id;
    MODUL_KARTLARI.forEach((m) => {
      const grid = document.getElementById(m.grid);
      const kart = document.getElementById(m.kart);
      if (!grid) return;
      // Modül rengi (styles.css [data-modul]; Modül 1 :root varsayılanı).
      if (kart) kart.dataset.modul = String(m.no);
      grid.innerHTML = kartlar(modulunDersleri(m.no), activeId);
    });
  }

  // Listedeki her ders açık bir bağlantı (bkz. dosya başı).
  function kartlar(dersler, activeId) {
    return dersler.map((l) => {
      const statusHtml = isDone(l)
        ? '<span class="lesson-card-status done"><svg class="icon"><use href="#icon-check"/></svg>Tamamlandı</span>'
        : '<span class="lesson-card-status open"><svg class="icon"><use href="#icon-play"/></svg>Başla</span>';
      const classes = 'lesson-card is-open' + (l.id === activeId ? ' is-featured' : '');

      return `
        <a class="${classes}" href="${l.href}">
          <div class="lesson-card-top">
            <span class="lesson-card-num">${l.num}</span>
            <svg class="icon lesson-card-icon"><use href="#${l.icon}"/></svg>
          </div>
          <div class="lesson-card-title">${l.title}</div>
          <p class="lesson-card-desc">${l.desc}</p>
          <div class="lesson-card-hw"><strong>Donanım:</strong> ${l.hw}</div>
          ${statusHtml}
        </a>`;
    }).join('');
  }

  function renderProgress() {
    // Yalnızca listedeki (sayfası olan) dersler sayılır: ekranda olmayan ders
    // "0 / 6" gibi bir eksik hissi vermesin.
    const toplamEl = document.getElementById('statToplam');
    if (toplamEl) toplamEl.textContent = String(LESSONS.length);

    MODUL_KARTLARI.forEach((m) => {
      const dersler = modulunDersleri(m.no);
      const total = dersler.length;
      const completed = dersler.filter(isDone).length;
      const pill = document.getElementById(m.pill);
      const fill = document.getElementById(m.fill);
      if (pill) pill.textContent = `${completed} / ${total} Ders Tamamlandı`;

      // İlerleme çubuğu 0'dan hedefe doğru dolsun — sayfa her açıldığında
      // öğrenci "buraya kadar geldim" hissini yeniden yaşasın (fx.css'teki
      // .module-progress-fill geçişi bunu yumuşatıyor).
      if (fill) {
        const target = (completed / total * 100) + '%';
        if (window.FX && !FX.reduced && completed > 0) {
          fill.style.width = '0%';
          setTimeout(() => { fill.style.width = target; }, 260);
        } else {
          fill.style.width = target;
        }
      }
    });

    const startedCount = document.getElementById('statStarted');
    if (startedCount) startedCount.textContent = String(LESSONS.filter(isDone).length);
  }

  /* Tamamlanmış ders kartlarını sırayla "damgala": küçük yıldız patlaması
     + kısa zafer sesi. Portal'a her dönüşte ilerleme görünür/duyulur olur. */
  function celebrateCompleted() {
    if (!window.FX || FX.reduced) return;
    const doneCards = document.querySelectorAll('.lesson-card-status.done');
    doneCards.forEach((badge, i) => {
      setTimeout(() => {
        FX.burst(badge, { count: 10, power: 110, emojis: ['⭐', '✨'] });
        FX.sound('discover');
      }, 600 + i * 260);
    });
  }

  /* Çocuğun sıradaki dersi (hero düğmesi oraya gider, başlıktaki modül
     etiketi onun modülü). "Kaldığın yerden devam" eskiden hep Ders 1.1'e
     gidiyordu; artık önce yarıda kalmış EN SON ders (devam_v1 t), yoksa
     bitmemiş ilk ders (Arda, 2026-10-05: "mola verdikten sonra devam et
     dediğimde kaldığım yerden devam etmiyor"). Hepsi bitmişse null.
     AYNASI sunucuda (AI yardımcısı "nereden devam edeyim?" sorusunda: ai-sohbet
     mesajlar.ts portalOzeti). Kural ya da düğme yazısı değişirse ikisi birlikte
     değişir; ortak fikstür tests/fikstur/portal-devam.json (2026-10-21). */
  function devamKaydi() {
    let devam = {};
    try { devam = JSON.parse(Store.get('devam_v1') || '{}') || {}; } catch (e) {}
    return (l) => devam[l.on];
  }
  function siradakiDers() {
    const kayit = devamKaydi();
    const yarida = LESSONS.filter(l => kayit(l) && kayit(l).adim > 1 && kayit(l).adim < 9)
      .sort((a, b) => (kayit(b).t || 0) - (kayit(a).t || 0))[0];
    return yarida || LESSONS.find(l => !isDone(l)) || null;
  }

  /* Sayfadaki TEK parlayan şey hero düğmesi (odak.css), çocuk nereye
     basacağını aramaz. */
  function initHeroCta() {
    const cta = document.getElementById('heroCta');
    if (!cta) return;
    const anyDone = LESSONS.some(isDone);
    const sirada = siradakiDers();
    if (sirada) {
      cta.href = sirada.href;
      /* Kaldığı ADIM da yazsın (lesson-engine devam_v1, 2026-10-04): ders
         açılınca çocuk zaten o adıma götürülüyor; düğme bunu önceden söyler. */
      const d = devamKaydi()(sirada);
      const adim = d && d.adim > 1 ? d.adim : 0;
      cta.textContent = adim ? `Devam Et: Ders ${sirada.num} · Adım ${adim} →`
        : (anyDone ? `Devam Et: Ders ${sirada.num} →` : `Ders ${sirada.num}'e Başla →`);
    } else {
      cta.textContent = "Dersleri Tekrar Et →";
    }
    cta.classList.add('odak-simdi');
  }

  /* Başlıktaki modül etiketi (yalnız geniş ekranda görünür). Eskiden
     portal.html'de ilk modülün adı elle yazılıydı; Modül 2 ve 3 gelince
     eskidi (2026-10-19 denetimi). Artık çocuğun sıradaki dersinin modülü,
     hepsi bitmişse son dersin modülü: yeni çocukta yine ilk modülün adı. */
  function modulEtiketi() {
    const el = document.getElementById('modulEtiketi');
    const ders = siradakiDers() || LESSONS[LESSONS.length - 1];
    const m = ders && D.modul(ders.modul);
    if (el && m) el.textContent = m.baslik;
  }

  /* Buluttan inen ilerleme (2026-10-21, tasarım eleştirisi Ö1): çekim eşzamansız
     (learner.js → Sync.start → applySnapshot), başka cihazda ilerleyen çocuğun rozetleri
     ve kaldığı yer sayfa açıldıktan SONRA inebiliyor. Eskiden portal yalnız açılışta
     boyanıyordu: düğme sayfa yenilenene kadar ESKİ yeri gösteriyor, çocuğu yanlış derse
     götürüyordu (AI yardımcısı ise sunucudaki kaydı okuyup başka yer söylüyordu). İlk
     çekim bitince rozetler ya da kaldığı yer değiştiyse kartlar, ilerleme, düğme ve modül
     etiketi yeniden boyanır; değişmediyse hiçbir şey (ilerleme çubuğu boşuna yeniden dolmasın). */
  function bulutInince() {
    const S = window.Sync;
    if (!S || !S.ready || typeof S.ready.then !== 'function') return;
    const imza = () => JSON.stringify(LESSONS.map((l) => Store.get(l.rozetAnahtari)).concat(Store.get('devam_v1')));
    const once = imza();
    S.ready.then(() => {
      if (imza() === once) return;
      renderLessons();
      renderProgress();
      initHeroCta();
      modulEtiketi();
    }, () => {});
  }

  /* Betik sayfanın sonunda, <main> hazır: kartlar ve modül etiketi HEMEN
     kurulur. Böylece sonra yüklenen betikler (atolyem.js kendini son modül
     kartının altına koyar) ve tarayıcının çapa kaydırması onları, elle
     yazılı kartlar gibi, baştan bulur. DOMContentLoaded'daki çağrı yalnız
     betik bir gün <head>'e taşınırsa iş görür. */
  modulKartlariniKur();
  modulEtiketi();

  document.addEventListener('DOMContentLoaded', () => {
    modulKartlariniKur();
    modulEtiketi();
    renderLessons();
    renderProgress();
    initHeroCta();
    bulutInince();
    capayaKaydir();
    celebrateCompleted();
    // Bilgi şeridi, modül kartları ve ders kartları görünüme girdikçe sırayla.
    if (window.Hareket) Hareket.belir('.portal-info-item, .module-card, .lesson-card');
    // Hero'daki kod önizlemesi daktiloyla yazılır (anime.js).
    if (window.Hareket) Hareket.daktilo(document.querySelector('.code-preview-body code'));
    // 3B kart: LED'i koddaki delay(1000) ritmiyle yanar, o an çalışan satır vurgulanır.
    if (window.Hareket) Hareket.kart3b(document.getElementById('hero3b'),
      document.querySelector('.code-preview-body'), document.querySelector('.code-preview-status .led-dot'));
  });
})();
