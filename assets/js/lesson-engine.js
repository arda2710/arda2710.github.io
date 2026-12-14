/* ============================================================
   LESSON ENGINE — Ders 1.1/1.2 arasında birebir kopyalanmış olan
   ortak mantık (ADIM NAVİGASYONU VE KİLİTLERİ, quiz, malzeme
   kontrolü, koda-tıkla, pano kopyalama, AI promptları, modal, toast,
   konfeti, akordeon). fx.js/profile.js deseniyle aynı: dosyasız modül,
   window.LessonEngine. Ders verisi assets/data/lesson-*.js dosyalarında
   (fetch/JSON DEĞİL — file:// altında da çalışsın diye <script>).

   Lesson'a özgü kalan kısımlar (Ders1.1: hotspot keşfi, canlı LED
   simülasyonu, video-player entegrasyonu, rozet zinciri; Ders1.2:
   statik devre şeması, "SEN YAP" görevleri) BİLEREK burada değil,
   ilgili ders betiğinde (bkz. script.js, bkz. lesson-1-2.js) kalıyor — bunları da
   tek motora sığdırmak, aralarındaki gerçek DOM farkını gizleyip
   kırılgan bir soyutlamaya dönüşürdü.

   Navigasyon neden burada: kilit kontrolleri eskiden her ders
   dosyasının kendi changeStep()'inde, üstelik `direction === 1`
   şartına bağlıydı. Adım noktalarına tıklamak changeStep(diff)'i
   diff=8 ile çağırdığı için TÜM kilitler atlanabiliyordu (Adım 1'den
   9. noktaya tıklayıp sınav çözmeden rozet alınabiliyordu). Artık
   "İleri" de, nokta da, tek kapıdan — navigate() — geçiyor ve ileri
   giderken aradaki HER kapı tek tek kontrol ediliyor.

   Kullanım: her ders dosyası önce LessonEngine.init(config) çağırır,
   sonra üretilen HTML'in inline onclick'leri LessonEngine.* metodlarını
   çağırır (tek sayfada tek ders aktif olduğu için tek global state
   yeterli — çoklu instance gerekmiyor).
   ============================================================ */
window.LessonEngine = (function () {
  let cfg = null;
  const state = {
    quizIndex: 0,
    quizPassed: false,
    materialsReadyFlag: false,
    displayedPrompts: [],
    currentStep: 1,
    ledCheckAnswer: null,   // "LED yandı mı?" — null = henüz sorulmadı
  };

  function init(config) {
    cfg = config;
    cfg.totalSteps = config.totalSteps || (config.stepsData ? config.stepsData.length : 9);
    cfg.gates = config.gates || {};
    cfg.onBlocked = config.onBlocked || null;   // kapı kapandığında ders ne yapsın
    cfg.aiStep = config.aiStep || 8;
    state.quizIndex = 0;
    // Sınav önceki oturumda geçilmişse kapı baştan açık olsun — yoksa
    // geri dönen öğrenci 7. adıma yürüyene kadar noktalar kilitli görünüyordu.
    state.quizPassed = Store.get(config.quizStorageKey) === '1';
    state.materialsReadyFlag = false;
    state.displayedPrompts = config.aiPrompts || [];
    state.currentStep = 1;
    state.ledCheckAnswer = null;
    state.devamSiniri = 0;
  }

  // ---------- KALDIĞIN YERDEN DEVAM (2026-10-04) ----------
  /* Arda: "çocuk tek başına yapmalı; ilerleme kaydı, oyundaki gibi
     kaldığı yerden devam". Her adım değişiminde ders başına iki sayı:
     şu anki adım ve EN İLERİ gidilen adım. Ders açılınca çocuk kaldığı
     adıma götürülür; en ileri adımdan önceki kapılar bir daha sorulmaz
     (geçtiği kapıyı ertesi gün yeniden geçmesin). Ders kendi sahnesini
     (kablo, devre, yükleme) cfg.devamHazirla ile geri kurar.
     Anahtar storage.js PROGRESS_KEYS'te: hesapla cihazlar arası taşınır. */
  const DEVAM_KEY = 'devam_v1';
  function devamTumu() {
    try { const v = JSON.parse(Store.get(DEVAM_KEY) || '{}'); return (v && typeof v === 'object') ? v : {}; }
    catch (e) { return {}; }
  }
  function devamOku() {
    const d = cfg && cfg.xpPrefix ? devamTumu()[cfg.xpPrefix] : null;
    if (d && d.adim) return d;
    /* devam_v1'den (2026-10-04) önce bitirilmiş ders: rozeti var ama kaydı
       yok. Bitmiş sayılır — zaman makinesi (?adim) o derste de çalışsın.
       Rozet anahtarı ders listesinden (dersler.js): önekten /^l(\d)(\d)$/
       ile çıkarmak 10. modülden sonra bozulurdu. */
    const ders = cfg && window.Dersler ? Dersler.bul(cfg.xpPrefix) : null;
    if (ders && Store.get(ders.rozetAnahtari) === 'earned') return { adim: cfg.totalSteps, enIleri: cfg.totalSteps };
    return null;
  }
  function devamYaz(adim) {
    if (!cfg || !cfg.xpPrefix) return;
    const tum = devamTumu(), eski = tum[cfg.xpPrefix] || {};
    const yeni = { adim: adim, enIleri: Math.max(eski.enIleri || 1, adim), t: Date.now() };
    /* ilerledi: en ileri adım GERÇEKTEN arttığı an. Portaldaki günlük görev
       buna bakar; t'ye baktığında bitmiş derste bir noktaya basıp geri
       dönmek görevi tamamlıyordu (2026-10-16 denetimi). */
    if (yeni.enIleri > (eski.enIleri || 1)) yeni.ilerledi = yeni.t;
    else if (eski.ilerledi) yeni.ilerledi = eski.ilerledi;
    if (eski.adim === yeni.adim && eski.enIleri === yeni.enIleri) return;
    tum[cfg.xpPrefix] = yeni;
    Store.set(DEVAM_KEY, JSON.stringify(tum));
    kayitIsareti();
  }
  /* "Kaydedildi ✓": çocuk "çıkarsam silinir mi" diye düşünmesin. Adım
     sayacının yanında 1.6 sn görünüp söner; ekran okuyucuya da söylenir. */
  let kayitZaman = null;
  function kayitIsareti() {
    const yer = document.getElementById('stepIndicator');
    if (!yer) return;
    let el = document.getElementById('kayitIsaret');
    if (!el) {
      el = document.createElement('span');
      el.id = 'kayitIsaret'; el.className = 'kayit-isaret';
      el.setAttribute('role', 'status');
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>Kaydedildi';
      yer.insertAdjacentElement('afterend', el);
    }
    el.classList.remove('is-gorunur'); void el.offsetWidth; el.classList.add('is-gorunur');
    clearTimeout(kayitZaman);
    kayitZaman = setTimeout(function () { el.classList.remove('is-gorunur'); }, 1600);
  }
  /* Açılışta: kaldığı adıma git. Bitmiş derste (son adımda kalmış) baştan
     açılır ama kapılar açık kalır — tekrar eden çocuk istediği adıma gider.
     ?bastan=1: kayıt dursun, ders 1. adımdan açılsın. */
  function devamEt() {
    const d = devamOku();
    if (!d) return;
    let bastan = false;
    try { bastan = new URLSearchParams(location.search).get('bastan') === '1'; } catch (e) {}
    state.devamSiniri = d.enIleri || 1;
    if (state.devamSiniri > 2) state.materialsReadyFlag = true;   // malzemeler bir kez onaylandı
    if (typeof cfg.devamHazirla === 'function') { try { cfg.devamHazirla(state.devamSiniri); } catch (e) {} }
    let hedef = (bastan || d.adim >= cfg.totalSteps) ? 1 : Math.min(d.adim, cfg.totalSteps);
    /* ?adim=N (zaman makinesi, portal): yalnız daha önce ULAŞILMIŞ bir adıma
       (≤ enIleri) götürür — kapı atlatmaz, öğrenmeyi atlatmaz. */
    let istek = 0;
    try { istek = parseInt(new URLSearchParams(location.search).get('adim'), 10) || 0; } catch (e) {}
    if (istek >= 1 && istek <= state.devamSiniri && istek <= cfg.totalSteps) hedef = istek;
    if (hedef > 1) {
      applyStep(hedef);
      showToast(istek === hedef ? 'Zaman makinesi: <strong>Adım ' + hedef + '</strong>’e döndün.'
        : 'Kaldığın yerden devam: <strong>Adım ' + hedef + '</strong>. Geri dönmek istersen üstteki noktalara bas.', 'info', 4200);
    } else paintDots();
  }

  /* Dersin kodu TEK kaynaktan gelir: "Koda Tıkla" kartındaki satırlar.
     Eskiden data dosyasında ayrı bir ledCode alanı vardı ve ekranda
     gösterilen kod ile panoya kopyalanan kod sessizce ayrışıyordu
     (yorum satırları kopyalanan kodda yoktu — Ders 1.2'de hocanın
     bilerek koyduğu "kara kutu" notları kayboluyordu). Artık ikisi
     aynı diziden üretiliyor, ayrışması imkânsız. */
  function lessonCode() {
    if (cfg.ledCode) return cfg.ledCode;
    return (cfg.ctlLines || []).map(function (l) { return l.code; }).join('\n');
  }

  // ---------- TOAST ----------
  function showToast(msg, type, durationMs) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    const iconId = type === 'warn' ? 'icon-alert' : 'icon-check';
    toast.innerHTML = `<svg class="icon"><use href="#${iconId}"/></svg><span>${msg}</span>`;
    toast.classList.toggle('warn', type === 'warn');
    toast.classList.add('show');
    clearTimeout(toast._hideTimer);
    // Kırmızı (varsayılan) mesajlar daha uzun ekranda kalır; sarı "warn"
    // uyarıları kısa/anlık kalır.
    const fallback = type === 'warn' ? 2500 : 4500;
    toast._hideTimer = setTimeout(() => toast.classList.remove('show'), durationMs || fallback);
  }

  // ---------- PANO KOPYALAMA ----------
  /* navigator.clipboard file:// altında (ve genel olarak güvensiz
     bağlamda) "Write permission denied" ile REDDEDİLİYOR. Eskiden
     hata yakalanmadığı için pano boş kalıyor ama ekranda yine de
     "Kopyalandı!" yazıyordu — öğrenci Arduino IDE'ye yapıştırıyor,
     hiçbir şey gelmiyordu. README "dosyayı tarayıcıda aç" dediği için
     bu, en sık karşılaşılacak senaryoydu.
     Sıra: clipboard API -> gizli textarea + execCommand -> prompt(). */
  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) return true;
    } catch (e) { /* aşağıdaki prompt'a düşülür */ }
    window.prompt('Kopyalamak için Ctrl+C, sonra Enter:', text);
    return 'manual';
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text)
        .then(function () { return true; })
        .catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }

  /* Toast SADECE gerçekten kopyalandıysa "Kopyalandı" der; prompt'a
     düşüldüyse öğrenciye ne yapması gerektiği söylenir. onSuccess
     (XP/efekt) da yalnızca gerçek başarıda çalışır. */
  function copyWithToast(text, okMsg, onSuccess) {
    return copyText(text).then(function (res) {
      if (res === 'manual') {
        showToast('Kopyalama kutusu açıldı — Ctrl+C ile kopyala.', 'warn');
        return false;
      }
      showToast(okMsg);
      if (typeof onSuccess === 'function') onSuccess();
      return true;
    });
  }

  // ---------- MODAL ----------
  function modalEscHandler(e) {
    if (e.key === 'Escape') closeModal();
  }
  function openModal(title, bodyHtml) {
    const backdrop = document.getElementById('modalBackdrop');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.classList.add('show');
    if (window.Hareket) Hareket.pencere(backdrop.querySelector('.modal-window'));
    document.addEventListener('keydown', modalEscHandler);
  }
  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    if (backdrop) backdrop.classList.remove('show');
    document.removeEventListener('keydown', modalEscHandler);
  }

  // ---------- KONFETİ ----------
  function burstConfetti() {
    if (window.FX) { FX.confetti({ count: 130, emojis: ['⭐', '✨', '🎉'] }); return; }
    const layer = document.getElementById('confettiLayer');
    if (!layer) return;
    const colors = ['#E63946', '#2F6FED', '#FFB627', '#2BB673', '#17B3A3'];
    for (let i = 0; i < 60; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      piece.style.animationDelay = (Math.random() * 0.4) + 's';
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      layer.appendChild(piece);
      setTimeout(() => piece.remove(), 3600);
    }
  }

  // ---------- AKORDEON (Koda Tıkla kartları) ----------
  function initAccordions(defaultOpenFirst) {
    const cards = document.querySelectorAll('[data-step-card]');
    if (!cards.length) return;
    cards.forEach((card, i) => {
      const toggle = card.querySelector('.step-card-toggle');
      const body = card.querySelector('.step-card-body');
      if (!toggle || !body) return;

      const defaultOpen = !!defaultOpenFirst && i === 0;
      toggle.setAttribute('aria-expanded', String(defaultOpen));
      if (defaultOpen) body.removeAttribute('hidden');
      else body.setAttribute('hidden', '');

      if (toggle.dataset.bound) return;
      toggle.dataset.bound = '1';
      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!expanded));
        body.toggleAttribute('hidden', expanded);
      });
    });
  }

  // ---------- AÇ-KAPA PANELİ (PİN HARİTASI) ----------
  /* Resmî pin diyagramını dersin İÇİNDE, kapalı bir panelde tutar.
     Kapalı başlar: her çocuk ihtiyaç duymaz, duyan tek tıkla açar
     (Kurallar.md — derinlik metinle değil, isteğe bağlı katmanla).

     Bileşen burada duruyor çünkü İKİ ders de kullanıyor: 1.2'de "D5'i
     kartta bulamıyorum" sorusunu, 1.1'de "yanan ışık hangi pinde"
     sorusunu cevaplıyor. Ders dosyasına kopyalanmaz, metni veriden gelir. */
  function pinMapHtml(opts) {
    const o = opts || {};
    if (!o.title || !o.body) return '';
    const id = o.id || 'pinMapBody';
    const img = o.img || 'assets/img/deneyap-mini-v2-pin-diyagrami.png';
    return `
    <div class="quiz-box pin-map">
      <button type="button" class="pin-map-toggle" aria-expanded="false" aria-controls="${id}"
              onclick="LessonEngine.togglePinMap(this)">
        <span style="display:flex; align-items:center; gap:8px;">
          <svg class="icon"><use href="#${o.icon || 'icon-box'}"/></svg><strong>${o.title}</strong>
        </span>
        <span class="pin-map-chevron" aria-hidden="true">▾</span>
      </button>
      <div class="pin-map-body" id="${id}" hidden>
        <p class="step-card-desc">${o.body}</p>
        <a class="pin-map-figure" href="${img}" target="_blank" rel="noopener"
           title="Büyütmek için tıkla" onclick="return LessonEngine.pinBuyut(event, this)">
          <img src="${img}" alt="${o.alt || ''}" loading="lazy">
        </a>
        <p class="step-card-desc pin-map-note">Büyütmek için resme tıkla.</p>
      </div>
    </div>`;
  }

  /* Hangi gövdeyi açacağını aria-controls'tan okur — eskiden `pinMapBody`
     id'si işin içine gömülüydü, o yüzden sayfada tek bir panel olabiliyordu. */
  /* Pin haritasını sayfa içinde büyüt (Canlı devre tasarımı "Ek", 12-10): eskiden resim yeni sekmede
     açılıyordu, çocuk siteden çıkıyordu. <dialog> kullanır; Esc, kapat düğmesi ya da resmin dışına tıklama
     kapatır. Bağlantı href'i yedek kalır (dialog yoksa ya da yeni sekme için Ctrl/orta tık). */
  function pinBuyut(ev, a) {
    if (ev && (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button === 1)) return true;
    if (typeof HTMLDialogElement === 'undefined') return true;
    let dlg = document.getElementById('pinBuyutPencere');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'pinBuyutPencere'; dlg.className = 'pin-buyut';
      dlg.setAttribute('aria-label', 'Pin haritası, büyük');
      dlg.innerHTML = '<button type="button" class="pin-buyut-kapat" aria-label="Kapat">×</button><img alt="">';
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.pin-buyut-kapat')) dlg.close(); });
      document.body.appendChild(dlg);
    }
    const kaynak = a.querySelector('img');
    const im = dlg.querySelector('img');
    im.src = a.getAttribute('href'); im.alt = kaynak ? kaynak.alt : '';
    dlg.showModal();
    if (window.FX) { try { FX.sound('step'); } catch (e) {} }
    return false;
  }

  function togglePinMap(btn) {
    const body = document.getElementById(btn.getAttribute('aria-controls'));
    if (!body) return;
    const acik = !body.hidden;
    body.hidden = acik;
    btn.setAttribute('aria-expanded', String(!acik));
    btn.classList.toggle('is-open', !acik);
    if (!acik && window.FX) { try { FX.sound('step'); } catch (e) {} }
  }

  // ---------- MALZEMELER ----------
  function renderMaterials() {
    const m = cfg.materials;
    const btnHtml = (label) => `<svg class="icon"><use href="#icon-check"/></svg>${label}`;
    const items = m.items.map((label, i) => `<div class="material-item"><span class="mat-num">${i + 1}</span>${label}</div>`).join('');
    return `
      <div class="quiz-box malzeme-kutu">
        <strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#${m.icon || 'icon-box'}"/></svg>Gerekli Malzemeler</strong>
        ${items}
        ${m.note ? `<p class="step-card-desc" style="margin-top:8px;">${m.note}</p>` : ''}
        <button class="ai-prompt-btn" id="materialsBtn" onclick="LessonEngine.materialsReady()">${state.materialsReadyFlag ? btnHtml('Malzemeler Hazır!') : btnHtml('Malzemeleri Hazırladım!')}</button>
      </div>`;
  }

  function materialsReady() {
    const first = !state.materialsReadyFlag;
    state.materialsReadyFlag = true;
    const btn = document.getElementById('materialsBtn');
    if (btn) btn.innerHTML = '<svg class="icon"><use href="#icon-check"/></svg>Malzemeler Hazır!';
    showToast(cfg.materials.readyMessage || 'Harika! Malzemelerin hazır.');

    if (window.FX && first) {
      FX.sound('correct');
      FX.vibrate(22);
      FX.pop(btn);
      FX.ring(btn);
      FX.burst(btn, { count: 14, power: 140, emojis: ['✅', '✨'] });
      FX.awardOnce(cfg.xpPrefix + '_materials', 15, 'XP', btn);
    }
    refreshGates();
    if (typeof cfg.onReadyGlowChange === 'function') cfg.onReadyGlowChange();

    /* Arda (2026-09-22): "malzemeler hazir deyince otomatik bir sonraki
       adima gecsin, ileri demeden." Cocuk zaten "hazirim" dedi; ondan bir
       de "Ileri"ye basmasini istemek fazladan bir engel.
       Gecikme: kutlama (ses, konfeti, XP) gorulsun, sonra gecilsin -
       aninda gecersek cocuk ne kazandigini hic gormuyor.
       Yalnizca ILK basista: adima geri donen cocuk yeniden firlatilmasin.
       Arda (2026-09-28): "ders 1.1'deki 2. adımda malzemeler hazır deyince
       oto ilerlemeyi kaldır" — derse göre: cfg.malzemeOtoIleri === false
       ise geçilmez, İleri parlar (odak.js) ve çocuk kendi basar. */
    if (first && cfg.malzemeOtoIleri !== false) {
      setTimeout(function () {
        if (state.currentStep === 2) navigate(3);
      }, 900);
    }
  }

  // ---------- KODA TIKLA ----------
  /* 2026-10-08 (Arda: "koda tıkla güzel, daha çok geliştir, animasyonlu
     olsun"): açıklama kutusu tıklanan satırın hemen ALTINA taşınır (aynı
     #ctlDesc öğesi, yer değiştirir); okunan satırın numarası ✓ olur;
     başlıkta "çözülen satır" çubuğu dolar. Hareket kapalıyken (otomasyon,
     reduced-motion) aynısı animasyonsuz olur. */
  function ctlOkundu(i) {
    return !!(window.FX && FX.claimed(cfg.xpPrefix + '_ctl_' + i));
  }
  /* Sayaca ve XP'ye yalnız KOD satırı girer (2026-10-16 denetimi): boş ve
     yorum satırları da sayılıyordu, Ders 1.5'te sayaç 0/63'tü (8 boş, 14
     yorum) ve boş satıra tıklamak +3 XP veriyordu. Boş/yorum satırı yine
     tıklanır, açıklaması açılır; ama "çözülecek satır" sayılmaz. */
  function ctlSayilir(i) {
    const lines = cfg.ctlLines || [];
    const ham = (lines[i] && lines[i].code) || '';
    if (!ham.trim()) return false;
    let blok = false;
    for (let k = 0; k < i; k++) {
      const c = lines[k].code || '';
      if (!blok && c.indexOf('/*') !== -1 && c.indexOf('*/') === -1) blok = true;
      else if (blok && c.indexOf('*/') !== -1) blok = false;
    }
    return !(blok || /^\s*(\/\/|\/\*|\*)/.test(ham));
  }
  function ctlSayac() {
    const sayilan = cfg.ctlLines.map((_, i) => i).filter(ctlSayilir);
    const n = sayilan.length;
    const k = sayilan.filter((i) => ctlOkundu(i)).length;
    return { k: k, n: n, yuzde: n ? Math.round(k * 100 / n) : 0 };
  }
  function ctlSayacBoya() {
    const c = ctlSayac();
    const sayi = document.getElementById('ctlSayac');
    const bar = document.getElementById('ctlBar');
    if (sayi) sayi.textContent = c.k + '/' + c.n;
    if (bar) bar.style.width = c.yuzde + '%';
    const kart = document.querySelector('.ctl-card');
    if (kart) kart.classList.toggle('ctl-tamam', c.k === c.n);
  }

  /* ---- Koda Tıkla kart sahnesi (2026-10-08, Arda: "hepsini ekle") ----
     Satırın ne yaptığı KODUN KENDİSİNDEN çıkarılır, ders verisine elle
     yazılmaz: yeni ders eklenince sahne kendiliğinden gelir. Yorum ve
     blok yorum satırlarının etkisi yok (sahne gizli). Görseller Blender:
     blender/kod-sahne.py → assets/img/kod/. */
  const KOD_RENK = { kirmizi: [255, 59, 38], sari: [255, 210, 63], yesil: [59, 227, 107] };
  function hexRgb(h) {
    const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function enYakinRenk(rgb) {
    let en = 'kirmizi', d = Infinity;
    Object.keys(KOD_RENK).forEach(function (k) {
      const c = KOD_RENK[k];
      const x = (c[0] - rgb[0]) ** 2 + (c[1] - rgb[1]) ** 2 + (c[2] - rgb[2]) ** 2;
      if (x < d) { d = x; en = k; }
    });
    return en;
  }
  function ctlIsimler() {
    const isim = {};
    (cfg.ctlLines || []).forEach(function (l) {
      const m = /^\s*const\s+int\s+(\w+)\s*=\s*(D\d+)\s*;/.exec(l.code);
      if (m) isim[m[1]] = m[2];
    });
    return isim;
  }
  /* Kodda adı geçen hazır araçlar (kütüphane sınıfları): sınıf adı → Koda Tıkla resmi (Blender, kod-sahne
     kalıbı). 6.1'den beri: Deneyap_KumandaKolu.h → Joystick. Yeni araç (7.1 motor sürücü) buraya kendi resmiyle. */
  const ARACLAR = { Joystick: { resim: 'assets/img/kod/kumanda.webp', ad: 'kumanda kolu' },
    // Robot dersleri (7.1+): Deneyap Çift Kanallı Motor Sürücü (M20); resim blender/kod-sahne.py (varlık #9).
    DualMotorDriver: { resim: 'assets/img/kod/surucu.webp', ad: 'motor sürücü' } };
  /* Dersin sayısal sabitleri (DersModel.sabitler) ve bir ifadenin sayısı: tamsayı ya da tablodaki ad; çözülemezse null. ctlIsimler
     (pin haritası) ayrı kalır: sayısal sabit oraya girseydi pin sanılırdı. */
  function ctlSayilar() { return window.DersModel ? DersModel.sabitler(cfg.ctlLines) : {}; }
  function ctlSayi(x) {
    if (/^-?\d+$/.test(x)) return +x;
    const s = ctlSayilar();
    return Object.prototype.hasOwnProperty.call(s, x) && typeof s[x] === 'number' ? s[x] : null;
  }
  // Kodda tanımlanan araçlar: `Joystick KumandaKolu;` → { KumandaKolu: 'Joystick' }.
  function ctlAraclar() {
    const a = {};
    (cfg.ctlLines || []).forEach(function (l) {
      const m = /^\s*([A-Z]\w*)\s+([A-Za-z_]\w*)\s*;/.exec(String(l.code || '').replace(/\/\/.*$/, ''));
      if (m && ARACLAR[m[1]]) a[m[2]] = m[1];
    });
    return a;
  }
  // Pin → LED rengi: ders verisindeki renk > değişken adı > kırmızı.
  function pinRengi(pin, ad) {
    const sira = cfg.ledSirasi || [];
    const kayit = sira.find(function (l) { return l.pin === pin; });
    const rgb = kayit && kayit.renk && hexRgb(kayit.renk.yanik);
    if (rgb) return enYakinRenk(rgb);
    const a = (ad || '').toLowerCase();
    if (a.indexOf('sari') !== -1) return 'sari';
    if (a.indexOf('yesil') !== -1) return 'yesil';
    return 'kirmizi';
  }
  /* Koşul doğruysa ne olur (esik sahnesinin notu, 6.2+): bloğun ilk komutu, KODDAN. "x = map(" → "dönüştür", "x = 5;" →
     "x = 5"; başkası null (sahne genel cümle der). Komut aynı satırdaysa onun devamı, satır "{" ile bitiyorsa sonraki kod satırı. */
  function kosulSonrasi(i, kalan) {
    const lines = cfg.ctlLines || [];
    let govde = String(kalan || '').replace(/^\s*\{/, '').trim();
    for (let k = i + 1; !govde && k < lines.length; k++) govde = String(lines[k].code || '').replace(/\/\/.*$/, '').trim();
    if (/=\s*map\(/.test(govde)) return 'dönüştür';
    const m = /^([A-Za-z_]\w*)\s*=\s*(-?\d+)\s*;/.exec(govde);
    return m ? m[1] + ' = ' + m[2] : null;
  }
  /* Sayının ayrılma eki (540'tan, 10'dan, 1020'den): okunuşunun son sözcüğünden (ünlü uyumu, sert ünsüz). */
  const EK_BIR = ['dan', 'den', 'den', 'ten', 'ten', 'ten', 'dan', 'den', 'den', 'dan'];   // sıfır, bir … dokuz
  const EK_ON = ['', 'dan', 'den', 'dan', 'tan', 'den', 'tan', 'ten', 'den', 'dan'];       // on, yirmi … doksan
  function ekDan(n) {
    n = Math.abs(Math.trunc(n));
    if (!n) return 'dan';
    if (n % 10) return EK_BIR[n % 10];
    if (n % 100) return EK_ON[(n % 100) / 10];
    return n % 1000000 ? 'den' : 'dan';   // yüz, bin / milyon
  }
  /* Karar zinciri (8.2+; talimat task-7-talimat-8-2.md §6.1): if / else if satırı, aynı girintide en az ÜÇ koşullu zincirin
     üyesiyse { kosullar, sira, degilse }; değilse null (iki koşullu zincir 8.1'in esik'i kalır). Metin ve sayı koddan;
     eşik adı DersModel.sabitler'den çözülür, çözülemezse null. */
  const KOSUL_SATIRI = /^(\s*)(\}\s*else\s+)?if\s*\((.*)\)\s*\{\s*$/;
  function zincirOf(i) {
    const satir = (cfg.ctlLines || []).map(function (l) { return String(l.code || '').replace(/\/\/.*$/, '').replace(/\s+$/, ''); });
    const ilk = KOSUL_SATIRI.exec(satir[i] || '');
    if (!ilk) return null;
    const g = ilk[1], girinti = function (s) { return /^\s*/.exec(s)[0].length; };
    let bas = i;
    while (KOSUL_SATIRI.exec(satir[bas]) && KOSUL_SATIRI.exec(satir[bas])[2]) {
      let k = bas - 1;
      for (; k >= 0; k--) {
        if (!satir[k].trim() || girinti(satir[k]) > g.length) continue;
        break;
      }
      if (k < 0 || girinti(satir[k]) !== g.length || !KOSUL_SATIRI.test(satir[k])) return null;
      bas = k;
    }
    const s = ctlSayilar(), kosullar = [];
    let sira = -1, degilse = false;
    for (let k = bas; k < satir.length; k++) {
      if (!satir[k].trim() || (k > bas && girinti(satir[k]) > g.length)) continue;
      const m = KOSUL_SATIRI.exec(satir[k]);
      if (m && m[1] === g && (k === bas || m[2])) {
        const kosul = { metin: m[3].trim() }, p = /^([A-Za-z_]\w*)\s*(>=|<=|>|<)\s*([A-Za-z_]\w*|-?\d+)$/.exec(kosul.metin);
        if (p) {
          kosul.ad = p[1]; kosul.op = p[2];
          if (/^-?\d+$/.test(p[3])) { kosul.esikAd = null; kosul.esik = +p[3]; }
          else { kosul.esikAd = p[3]; kosul.esik = typeof s[p[3]] === 'number' ? s[p[3]] : null; }
        }
        if (k === i) sira = kosullar.length;
        kosullar.push(kosul);
        continue;
      }
      if (/^\s*\}\s*else\s*\{\s*$/.test(satir[k])) { degilse = true; }
      break;
    }
    return kosullar.length >= 3 && sira >= 0 ? { tip: 'zincir', kosullar: kosullar, sira: sira, degilse: degilse } : null;
  }
  const ESIK_METNI = { '>': 'büyükse', '<': 'küçükse', '>=': 'büyük ya da eşitse', '<=': 'küçük ya da eşitse' };
  /* Hız kadranı (robot dersleri; varlık #10, blender/kod-sahne.py KADRAN = { bas: -120, yay: 240 }): %0 → KADRAN_BAS derece,
     %100 → KADRAN_BAS + KADRAN_YAY (0° yukarı, saat yönü). Elle aktarılır; tests/test-altyapi.mjs betiğin metninden denetler. */
  const KADRAN_BAS = -120, KADRAN_YAY = 240;
  function kadranAci(v) { return KADRAN_BAS + KADRAN_YAY * Math.max(0, Math.min(100, v)) / 100; }
  // Kronometrenin 12 çizgisi (bekle ve dur aynı saat).
  const SAAT_CIZGI = Array.from({ length: 12 }, (_, k) => `<line x1="50" y1="${k % 3 ? 16 : 13}" x2="50" y2="21" transform="rotate(${k * 30} 50 50)"/>`).join('');
  function kodEtkisi(i) {
    const lines = cfg.ctlLines || [];
    let blok = false;
    for (let k = 0; k < i; k++) {
      const c = lines[k].code;
      if (!blok && c.indexOf('/*') !== -1 && c.indexOf('*/') === -1) blok = true;
      else if (blok && c.indexOf('*/') !== -1) blok = false;
    }
    const ham = (lines[i] && lines[i].code) || '';
    if (blok || /^\s*(\/\/|\/\*|\*)/.test(ham)) return null;
    const c = ham.replace(/\/\/.*$/, '');
    const isim = ctlIsimler();
    const pinOf = function (x) { return isim[x] || (/^D\d+$/.test(x) ? x : null); };
    let m;
    if ((m = /const\s+int\s+(\w+)\s*=\s*(D\d+)/.exec(c))) {
      return { tip: 'isim', ad: m[1], pin: m[2], renk: pinRengi(m[2], m[1]) };
    }
    /* Robot dersleri (7.1+): adında "hiz" geçen tamsayı sabit kadranda. Değer DersModel'den (okunamazsa null: ibre yok, sayı
       uydurulmaz), sınır dersin verisinden (ders.hizSiniri: 7.x, 8.x, 9.x 20; RK A-5; yoksa null: sınır çizgisi yok). */
    if ((m = /^\s*const\s+int\s+(\w+)\s*=/.exec(c)) && /hiz/i.test(m[1])) {
      const s = ctlSayilar();
      return { tip: 'hiz', ad: m[1], deger: typeof s[m[1]] === 'number' ? s[m[1]] : null,
        sinir: typeof cfg.hizSiniri === 'number' ? cfg.hizSiniri : null };
    }
    /* 8.1'den beri (talimat task-6-talimat-8-1.md §5.2): düz sayılı sabit ("const uint16_t ileriEsik = 540;"). Tür listesi
       ders-model.js SABIT'inki; hesaplı sabit (= a + b) null kalır. isim (= D5) ve hiz (adında "hiz") önce yakalar. */
    if ((m = /^\s*(?:static\s+)?const\s+(?:unsigned\s+)?(?:int|long|short|byte|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t)\s+([A-Za-z_]\w*)\s*=\s*(-?\d+)\s*;/.exec(c))) {
      return { tip: 'sabit', ad: m[1], deger: +m[2] };
    }
    /* 9.1'den beri (talimat task-8-talimat-9-1.md §4.4): hesaplı sabit ("sureDon90 * 120 / 90"). Değer DersModel'den (okunamazsa
       null: sonuç "?"); sayili: bütün adlar çözüldüyse hesabın sayılı hâli. */
    if ((m = /^\s*(?:static\s+)?const\s+(?:unsigned\s+)?(?:int|long|short|byte|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t)\s+([A-Za-z_]\w*)\s*=\s*([^;]+);/.exec(c)) && !/^\s*D\d+\s*$/.test(m[2])) {
      const ifade = m[2].trim(), tablo = ctlSayilar();
      const e = { tip: 'sabit', ad: m[1], deger: typeof tablo[m[1]] === 'number' ? tablo[m[1]] : null, ifade: ifade };
      const sayili = ifade.replace(/[A-Za-z_]\w*/g, function (a) { const v = ctlSayi(a); return v === null ? a : String(v); });
      if (!/[A-Za-z_]/.test(sayili)) e.sayili = sayili;
      return e;
    }
    if ((m = /pinMode\(\s*(\w+)\s*,\s*(OUTPUT|INPUT)\s*\)/.exec(c)) && pinOf(m[1])) {
      return { tip: 'mod', ad: m[1], pin: pinOf(m[1]), mod: m[2] };
    }
    if ((m = /digitalWrite\(\s*(\w+)\s*,\s*(HIGH|LOW)\s*\)/.exec(c)) && pinOf(m[1])) {
      const pin = pinOf(m[1]);
      return { tip: 'yaz', ad: m[1], pin: pin, yuksek: m[2] === 'HIGH', renk: pinRengi(pin, m[1]) };
    }
    /* 9.1'den beri (§4.2): for (int k = A; k < B; k++) { … } → dongu. A ve B sayı ya da sabit (çözülemezse null: adet bilinmez).
       Başka biçimler (--, += 2, >) bu kalıba uymaz: sahnesiz, açıklama yeter. */
    if ((m = /^\s*for\s*\(\s*(?:int\s+)?([A-Za-z_]\w*)\s*=\s*([^;]+?)\s*;\s*\1\s*(<=?)\s*([^;]+?)\s*;\s*\1\s*\+\+\s*\)/.exec(c))) {
      const bas = ctlSayi(m[2]), son = ctlSayi(m[4]), esit = m[3] === '<=';
      return { tip: 'dongu', sayac: m[1], bas: bas, son: son, esit: esit,
        adet: bas === null || son === null ? null : Math.max(0, son - bas + (esit ? 1 : 0)) };
    }
    /* Robot derslerinin "while (1) delay(100);" satırı sonsuza dek bekler (plan 2026-10-19 §3):
       delay kalıbından ÖNCE yakalanır, yoksa 100 ms bekleme sanılır. Sahnesi dersle gelir. */
    if (/\bwhile\s*\(\s*(?:1|true)\s*\)/.test(c)) return { tip: 'dur' };
    if ((m = /delay\(\s*(\d+)\s*\)/.exec(c))) return { tip: 'bekle', ms: +m[1] };
    if ((m = /\bdelay\(\s*([A-Za-z_]\w*)\s*\)/.exec(c))) return { tip: 'bekle', ms: ctlSayi(m[1]), ad: m[1] };   // 9.1: süre sabitten
    if ((m = /Serial\.begin\(\s*(\d+)\s*\)/.exec(c))) return { tip: 'baslat', hiz: +m[1] };
    /* 6.1'den beri: hazır araçlar (kütüphane). #include kara kutu: sahnesi yok, açıklaması yeter.
       `Joystick KumandaKolu;` araç (ad + resim), `KumandaKolu.begin(0x1A)` kart ↔ modül bağlantısı (adres),
       `KumandaKolu.yRead()` kolun okunması: sayı uydurulmaz, sahnede "?" durur. */
    if (/^\s*#\s*include\b/.test(c)) return null;
    const arac = ctlAraclar();
    if ((m = /^\s*([A-Z]\w*)\s+([A-Za-z_]\w*)\s*;\s*$/.exec(c)) && ARACLAR[m[1]]) return { tip: 'arac', tur: m[1], ad: m[2] };
    if ((m = /\b([A-Za-z_]\w*)\.begin\(\s*(0x[0-9A-Fa-f]+)\s*\)/.exec(c)) && arac[m[1]]) {
      const b = { tip: 'baglan', ad: m[1], tur: arac[m[1]], adres: m[2] };
      // Robot dersleri: "if (!MotorSurucu.begin(0x16)) {" (başaramazsa blok çalışır). Yalnız doğruysa eklenir: 6.1'in satırı aynı.
      if (/\bif\s*\(\s*!/.test(c)) b.kosul = true;
      return b;
    }
    if ((m = /\b([A-Za-z_]\w*)\.([xy])Read\(\s*\)/.exec(c)) && arac[m[1]]) {
      const d = /\b([A-Za-z_]\w*)\s*=\s*[A-Za-z_]\w*\.[xy]Read\(/.exec(c);
      return { tip: 'analogOku', ad: m[1], tur: arac[m[1]], eksen: m[2].toUpperCase(), degisken: d ? d[1] : null };
    }
    /* Robot dersleri (7.1+): sürücüye motor komutu. MOTOR1 ↔ AO ya da sol/sağ İDDİA EDİLMEZ (RK A-4): yalnız koddaki motor adı,
       hız (sayı; sabitse değeri, değilse yalnız adı) ve yön (0/1, değişken ya da "1 - değişken"). */
    if ((m = /\b([A-Za-z_]\w*)\.MotorDrive\(\s*(MOTOR[12])\s*,\s*([^,()]+?)\s*,\s*([^)]+?)\s*\)/.exec(c)) && arac[m[1]] === 'DualMotorDriver') {
      const e = { tip: 'motor', ad: m[1], tur: arac[m[1]], motor: m[2] };
      if (/^\d+$/.test(m[3])) e.hiz = +m[3];
      else {
        const s = ctlSayilar();
        e.hiz = typeof s[m[3]] === 'number' ? s[m[3]] : null;
        e.hizAd = m[3];
      }
      let y;
      if (/^[01]$/.test(m[4])) e.yon = +m[4];
      else if ((y = /^1\s*-\s*([A-Za-z_]\w*)$/.exec(m[4]))) { e.yonAd = y[1]; e.yonTers = true; }
      else if (/^[A-Za-z_]\w*$/.test(m[4])) e.yonAd = m[4];
      else e.yonIfade = m[4];
      return e;
    }
    if ((m = /\b([A-Za-z_]\w*)\.CheckMotorError\(\s*\)/.exec(c)) && arac[m[1]] === 'DualMotorDriver') return { tip: 'hataKontrol', ad: m[1], tur: arac[m[1]] };
    /* 6.2'den beri (talimat .superpowers/sdd/2026-10-19-yeni-dersler-6-9/task-2-talimat-6-2.md §7.k): LED'e parlaklık
       (analogWrite → pwm), aralık çevirme (map → esle), bir sayıyla karşılaştıran koşul (if (ad > sayı) → esik). Sayılar
       KODDAN okunur; değişkenin o anki değeri bilinmez, sahne uydurmaz ("?"). 3.1'in "if (digitalRead(buton) == 1) {" satırı
       esik değil (== ve fonksiyon çağrısı). */
    if ((m = /\banalogWrite\(\s*(\w+)\s*,\s*([A-Za-z_]\w*|\d+)\s*\)/.exec(c)) && pinOf(m[1])) {
      const pin = pinOf(m[1]);
      return Object.assign({ tip: 'pwm', ad: m[1], pin: pin, renk: pinRengi(pin, m[1]) },
        /^\d+$/.test(m[2]) ? { deger: +m[2] } : { degisken: m[2] });
    }
    /* 8.1'den beri (talimat §5.4, §5.5): sınır ve eşik sayı YA DA sabit adı. Ad, dersin sabitlerinden (DersModel.sabitler)
       çözülür; çözülemezse null (sayı uydurulmaz, sahne adı yazar). Ad yoksa nesne 6.2'deki gibi (aralikAd/esikAd/degilse yok). */
    const SINIR = '(-?\\d+|[A-Za-z_]\\w*)';
    const sabitDeger = ctlSayi;
    const adMi = function (x) { return /^-?\d+$/.test(x) ? null : x; };
    /* 8.2 (talimat §6.1, §6.2): üç ve daha çok koşullu zincir; iç içe constrain(map(…), alt, üst) → sinirla + içinde esle. */
    const zincir = zincirOf(i);
    if (zincir) return zincir;
    if ((m = new RegExp('^\\s*(?:[A-Za-z_]\\w*\\s+)?([A-Za-z_]\\w*)\\s*=\\s*constrain\\(\\s*map\\(\\s*([A-Za-z_]\\w*)\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR +
        '\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR + '\\s*\\)\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR + '\\s*\\)').exec(c))) {
      const ic = { tip: 'esle', hedef: m[1], kaynak: m[2], aralik: [sabitDeger(m[3]), sabitDeger(m[4])], hedefAralik: [sabitDeger(m[5]), sabitDeger(m[6])] };
      if (adMi(m[3]) || adMi(m[4])) ic.aralikAd = [adMi(m[3]), adMi(m[4])];
      if (adMi(m[5]) || adMi(m[6])) ic.hedefAralikAd = [adMi(m[5]), adMi(m[6])];
      const e = { tip: 'sinirla', hedef: m[1], kaynak: m[2], alt: sabitDeger(m[7]), ust: sabitDeger(m[8]), esle: ic };
      if (adMi(m[7])) e.altAd = m[7];
      if (adMi(m[8])) e.ustAd = m[8];
      return e;
    }
    if ((m = new RegExp('^\\s*(?:[A-Za-z_]\\w*\\s+)?([A-Za-z_]\\w*)\\s*=\\s*map\\(\\s*([A-Za-z_]\\w*)\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR +
        '\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR + '\\s*\\)').exec(c))) {
      const e = { tip: 'esle', hedef: m[1], kaynak: m[2], aralik: [sabitDeger(m[3]), sabitDeger(m[4])], hedefAralik: [sabitDeger(m[5]), sabitDeger(m[6])] };
      if (adMi(m[3]) || adMi(m[4])) e.aralikAd = [adMi(m[3]), adMi(m[4])];
      if (adMi(m[5]) || adMi(m[6])) e.hedefAralikAd = [adMi(m[5]), adMi(m[6])];
      return e;
    }
    // 8.1 (§5.3): constrain(kaynak, alt, üst) → sinirla; sınırlar sayı ya da sabit adı.
    if ((m = new RegExp('^\\s*(?:[A-Za-z_]\\w*\\s+)?([A-Za-z_]\\w*)\\s*=\\s*constrain\\(\\s*([A-Za-z_]\\w*)\\s*,\\s*' + SINIR + '\\s*,\\s*' + SINIR + '\\s*\\)').exec(c))) {
      const e = { tip: 'sinirla', hedef: m[1], kaynak: m[2], alt: sabitDeger(m[3]), ust: sabitDeger(m[4]) };
      if (adMi(m[3])) e.altAd = m[3];
      if (adMi(m[4])) e.ustAd = m[4];
      return e;
    }
    if ((m = new RegExp('\\bif\\s*\\(\\s*([A-Za-z_]\\w*)\\s*(>=|<=|>|<)\\s*' + SINIR + '\\s*\\)').exec(c))) {
      const e = { tip: 'esik', ad: m[1], op: m[2], esik: sabitDeger(m[3]) };
      if (adMi(m[3])) e.esikAd = m[3];
      if (/^\s*\}\s*else\s+if\b/.test(c)) e.degilse = true;
      e.sonra = kosulSonrasi(i, c.slice(m.index + m[0].length));
      return e;
    }
    /* Seri: satırdaki bütün print/println'ler birleşir. Yalnız metin yazan satır bugünkü gibi { tip, metin };
       bir değişkenin değerini yazan satırda (6.1: `Serial.println(yEkseni)`) parçalar da gelir: pencerede
       değişkenin adı çip olur (değeri sahne uydurmaz). */
    const seri = [];
    c.replace(/Serial\.print(?:ln)?\(\s*(?:"([^"]*)"|([A-Za-z_]\w*))\s*\)/g, function (tum, yazi, ad) {
      seri.push(yazi !== undefined ? { metin: yazi } : { degisken: ad });
      return tum;
    });
    if (seri.length) {
      const metin = seri.map(function (p) { return p.metin || ''; }).join('');
      return seri.some(function (p) { return p.degisken; }) ? { tip: 'seri', metin: metin, parcalar: seri } : { tip: 'seri', metin: metin };
    }
    if ((m = /digitalRead\(\s*(\w+)\s*\)/.exec(c)) && pinOf(m[1])) return { tip: 'oku', ad: m[1], pin: pinOf(m[1]) };
    return null;
  }

  /* Kod ekranda METİN olarak durur: `#include <Deneyap_KumandaKolu.h>` kaçışsız yazılsa
     tarayıcı <…>'yı etiket sanıp yutardı (plan 2026-10-19 §6.2). Bugünkü `->` aynı görünür. */
  function kacisHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function kacisAttr(s) { return kacisHtml(s).replace(/"/g, '&quot;'); }
  /* Seri satırlarında {sayi}: sahne sayı uydurmaz, yerinde "sayı" yer tutucusu (kurulum-sahne.js sayiYer ile aynı). */
  const SAYI_YER = '<span class="ks-sayi-yer">sayı</span>';
  /* Seri Port Ekranı'nın hızı: Ders 2.1'de 115200 seçildi (IDE birliği: 1.1/2.1'den sonraki her Seri Port Ekranı bu hızda). */
  const SERI_HIZ = 115200;
  /* Küçük Seri Port Ekranı (KurulumSahne.seriKirpim) gerçek boyda (1x); dar ekranda (telefon) kendi kutusunda yatay kayar, sayfa
     kaymaz. Sorunun baktığı yer görünsün: data-kaydir="sag" (hata kartı, Serial.begin) → başta sağ uç, hız kutusu. Geniş ekranda
     kayma yok, etkisiz. İçerik yerleşince çağrılır. */
  function kirpimKaydir(kok) {
    if (!kok || !kok.querySelectorAll) return;
    kok.querySelectorAll('.ks-kirpim[data-kaydir="sag"]').forEach(function (k) { k.scrollLeft = k.scrollWidth; });
  }
  /* Derse özgü ekran metinleri (cfg.metinler, plan §6.3): verilmezse bugünkü LED metni. */
  function metin(ad, varsayilan) { return (cfg && cfg.metinler && cfg.metinler[ad]) || varsayilan; }

  function sn(ms) {
    const s = ms / 1000;
    return s.toLocaleString('tr-TR') + ' saniye';
  }
  function ledImg(renk, acik) {
    return `<img class="ks-led${acik ? ' is-acik' : ''}" src="assets/img/kod/led-${renk}-${acik ? 'acik' : 'kapali'}.webp" alt="" draggable="false">`;
  }
  /* onek: sayfada benzersiz IDE kimlik öneki (Koda Tıkla 'kt', Merak 'mk'; Seri Port Ekranı kırpımı kimlik taşır). */
  function kodSahneHtml(e, onek) {
    if (!e) return '';
    const cip = (pin, ek) => `<span class="ks-cip">${pin}${ek ? ' <small>' + ek + '</small>' : ''}</span>`;
    if (e.tip === 'yaz') {
      return `<div class="ks ks-yaz" data-tip="yaz">${cip(e.pin, e.yuksek ? 'HIGH' : 'LOW')}<span class="ks-tel${e.yuksek ? ' is-akim' : ''}"><i></i><i></i><i></i></span>${ledImg(e.renk, e.yuksek)}<span class="ks-not">${e.yuksek ? 'LED yanar' : 'LED söner'}</span></div>`;
    }
    if (e.tip === 'isim') {
      return `<div class="ks ks-isim" data-tip="isim"><span class="ks-etiket">${e.ad}</span><span class="ks-ok" aria-hidden="true">→</span>${cip(e.pin)}${ledImg(e.renk, false)}</div>`;
    }
    if (e.tip === 'mod') {
      const cikis = e.mod === 'OUTPUT';
      return `<div class="ks ks-mod" data-tip="mod">${cip(e.pin)}<span class="ks-yon ${cikis ? 'is-cikis' : 'is-giris'}" aria-hidden="true"><i></i></span><span class="ks-not">${cikis ? 'ÇIKIŞ: elektrik gönderir' : 'GİRİŞ: elektriği okur'}</span></div>`;
    }
    if (e.tip === 'bekle') {
      const tur = (e.ms || 0) / 1000;
      const cizgi = SAAT_CIZGI;
      // Süre bir sabitten (9.1): adı da yazılır; değeri okunamazsa sayı yazılmaz, ibre sıfırda durur.
      const bekleNot = !e.ad ? `<b>${e.ms}</b> ms = ${sn(e.ms)} bekle`
        : e.ms === null ? `<b>${kacisHtml(e.ad)}</b> kadar bekle` : `<b>${kacisHtml(e.ad)}</b> = ${e.ms} ms = ${sn(e.ms)} bekle`;
      return `<div class="ks ks-bekle" data-tip="bekle"${e.ms === null ? '' : ` data-ms="${e.ms}"`}><span class="ks-saat"><img src="assets/img/kod/kronometre.webp" alt="" draggable="false"><svg viewBox="0 0 100 100" aria-hidden="true"><g class="ks-cizgi">${cizgi}</g><line class="ks-ibre" x1="50" y1="50" x2="50" y2="22" style="transform: rotate(${(tur % 1) * 360}deg)"/><circle class="ks-merkez" cx="50" cy="50" r="3"/></svg></span><span class="ks-not">${bekleNot}</span></div>`;
    }
    if (e.tip === 'baslat' || e.tip === 'seri') {
      /* IDE BİRLİĞİ (2026-10-26; talimat .superpowers/sdd/2026-10-25-ide-birligi §2.4): Seri Port Ekranı Ders 1.1'in IDE'sinin
         KENDİSİ (KurulumSahne.seriKirpim: gerçek IDE'nin en küçük penceresinin alt paneli, her zaman 1x); ikinci bir IDE çizimi
         yok. IDE'de olmayan bir şey kırpımın İÇİNE girmez: "konuşma başladı" kırpımın DIŞINDA sitenin baglan diliyle (Kart çipi +
         akan tel); değişkenli satırda gövdede "sayı" yer tutucusu (6.1 Adım 5 sahnesi ve hata kartıyla aynı), değişkenin adı notta.
         kurulum-sahne.js yüklenmemişse sahne gösterilmez (sessiz bozuk çizim yok). */
      const KS = window.KurulumSahne;
      if (!KS || typeof KS.seriKirpim !== 'function') {
        console.error('LessonEngine: kurulum-sahne.js yüklenmemiş; Seri Port Ekranı sahnesi gösterilmedi.');
        return '';
      }
      const p = onek || 'kt';
      if (e.tip === 'baslat') {
        return `<div class="ks ks-seri" data-tip="baslat">${cip('Kart')}<span class="ks-tel is-akim"><i></i><i></i><i></i></span>` +
          KS.seriKirpim({ p: p, hiz: e.hiz, satirSayisi: 0, kaydir: 'sag' }) + `<span class="ks-not">Kart ile bilgisayar konuşmaya başlar</span></div>`;
      }
      if (e.parcalar) {
        // Değişkenli satır: yazı parçaları yazı, değişkenin yerinde "sayı" (değeri sahne uydurmaz); adı notta çip.
        const satir = e.parcalar.map((x) => x.degisken ? SAYI_YER : `<span class="ks-yazi">${kacisHtml(x.metin)}</span>`).join('');
        const adlar = e.parcalar.filter((x) => x.degisken).map((x) => `<span class="ks-cip ks-degisken">${kacisHtml(x.degisken)}</span>`).join(', ');
        return `<div class="ks ks-seri" data-tip="seri">` + KS.seriKirpim({ p: p, hiz: SERI_HIZ, satirlar: [satir], satirSayisi: 1 }) +
          `<span class="ks-not">Bilgisayara ${adlar} değişkeninin değeri gider</span></div>`;
      }
      return `<div class="ks ks-seri" data-tip="seri">` + KS.seriKirpim({ p: p, hiz: SERI_HIZ, satirlar: [kacisHtml(e.metin)], satirSayisi: 1 }) +
        `<span class="ks-not">Bilgisayara yazı gider</span></div>`;
    }
    /* Hazır araç sahneleri (6.1+). Resim boyu öznitelikte (yeni CSS yok; öbür kod görselleriyle aynı 256 px kaynak). */
    const aracResmi = (tur, boy) => ARACLAR[tur]
      ? `<img class="ks-arac-resim" src="${ARACLAR[tur].resim}" width="${boy}" height="${boy}" alt="" draggable="false">` : '';
    if (e.tip === 'arac') {
      return `<div class="ks ks-isim ks-arac" data-tip="arac"><span class="ks-etiket">${kacisHtml(e.ad)}</span><span class="ks-ok" aria-hidden="true">→</span>${aracResmi(e.tur, 64)}</div>`;
    }
    if (e.tip === 'baglan') {
      return `<div class="ks ks-baglan" data-tip="baglan">${cip('Kart')}<span class="ks-tel is-akim"><i></i><i></i><i></i></span>${aracResmi(e.tur, 56)}<span class="ks-cip ks-adres">${kacisHtml(e.adres)}</span><span class="ks-not">Kart ile ${(ARACLAR[e.tur] || {}).ad || 'modül'} konuşmaya başlar${e.kosul ? '; başaramazsa { } içi çalışır' : ''}</span></div>`;
    }
    if (e.tip === 'analogOku') {
      return `<div class="ks ks-analog" data-tip="analogOku">${aracResmi(e.tur, 56)}${cip(e.eksen)}<span class="ks-ok" aria-hidden="true">→</span><span class="ks-deger">?</span>${e.degisken ? `<span class="ks-not"><b>${kacisHtml(e.degisken)}</b>: o anki sayı</span>` : ''}</div>`;
    }
    if (e.tip === 'oku') {
      return `<div class="ks ks-oku" data-tip="oku">${cip(e.pin)}<img class="ks-buton" src="assets/img/kart/buton-ust.webp" alt="" draggable="false"><span class="ks-not">basılı = 1, değil = 0</span></div>`;
    }
    /* 6.2+ sahneleri (görünüm styles.css "Koda Tıkla" bölümü). Son durum HTML'de: --parlak (sayı/255) çubuğu ve LED'in ışık
       katmanını, --konum cetvellerdeki işareti tutar; Hareket (hareket.js kodSahne) yalnız oraya gelişi oynatır. */
    if (e.tip === 'pwm') {
      // Sayıda çubuk değerine dolar, LED o kadar parlar; değişkende çip + "?" (değer uydurulmaz), çubuk boş, LED sönük.
      const sayi = typeof e.deger === 'number';
      const p = sayi ? +(Math.max(0, Math.min(255, e.deger)) / 255).toFixed(4) : null;
      return `<div class="ks ks-pwm" data-tip="pwm"${sayi ? ` style="--parlak: ${p}"` : ''}>${cip(e.pin)}` +
        (sayi ? '' : `<span class="ks-cip ks-degisken">${kacisHtml(e.degisken)}</span><span class="ks-deger">?</span>`) +
        `<span class="ks-cubuk" aria-hidden="true"><i></i></span>` +
        `<span class="ks-pwm-led">${ledImg(e.renk, false)}<img class="ks-led ks-led-isik" src="assets/img/kod/led-${e.renk}-acik.webp" alt="" draggable="false"></span>` +
        // Değişkenin adı "değişkenindeki sayı" diye anılır: 6.2'nin `ileri`'si Türkçede yön sözcüğü ("ileri kadar" yanlış okunurdu).
        `<span class="ks-not">LED'e <b>${sayi ? e.deger : kacisHtml(e.degisken)}</b> ${sayi ? '' : 'değişkenindeki sayı kadar '}parlaklık gider</span></div>`;
    }
    if (e.tip === 'esle') {
      // İki cetvel: üstte kaynağın aralığı, altta hedefinki; uçlar eşleşir, işaret ikisinde aynı oranda (--konum). Yalnız koddaki sayılar.
      // Değişkenlerin adı cetvellerin çiplerinde; not adları tekrarlamaz (6.2'nin `ileri`'si "ileri aralığı" diye yön gibi okunurdu).
      // 8.1 (§5.5): uç sabit adıyla yazılmışsa sayısı (çözülemezse adı) uçta, ad = sayı notun sonunda.
      const uc = (v, ad) => (typeof v === 'number' ? v : kacisHtml(ad || '?'));
      const cetvel = (ad, a, b) => `<span class="ks-cetvel" data-ad="${kacisAttr(ad)}"><span class="ks-cip ks-degisken">${kacisHtml(ad)}</span>` +
        `<small>${a}</small><i><b class="ks-esle-isaret"></b></i><small>${b}</small></span>`;
      const aA = e.aralikAd || [null, null], hA = e.hedefAralikAd || [null, null];
      const adlar = [[aA[0], e.aralik[0]], [aA[1], e.aralik[1]], [hA[0], e.hedefAralik[0]], [hA[1], e.hedefAralik[1]]]
        .filter((x) => x[0]).map((x) => `<b>${kacisHtml(x[0])}</b> = ${typeof x[1] === 'number' ? x[1] : '?'}`);
      return `<div class="ks ks-esle" data-tip="esle"><span class="ks-cetveller" style="--konum: 0.5">` +
        cetvel(e.kaynak, uc(e.aralik[0], aA[0]), uc(e.aralik[1], aA[1])) + cetvel(e.hedef, uc(e.hedefAralik[0], hA[0]), uc(e.hedefAralik[1], hA[1])) + `</span>` +
        `<span class="ks-not">Üstteki aralık alttakine çevrilir${adlar.length ? ' (' + adlar.join(', ') + ')' : ''}</span></div>`;
    }
    if (e.tip === 'esik') {
      // Sayı doğrusu: yalnız eşik işaretli, koşulun doğru olduğu yan vurgulu; uçlarında sayı yok (kolun uçları kodda yok).
      // 8.1 (§5.4): eşik sabit adıyla yazılmışsa ad işaretin altında; "} else if" satırının notu "Değilse," ile başlar.
      const buyuk = e.op === '>' || e.op === '>=';
      const sayi = typeof e.esik === 'number';
      const kosul = sayi ? `${kacisHtml(e.ad)} ${e.esik}'${ekDan(e.esik)} ${ESIK_METNI[e.op] || ''}`
        : `${kacisHtml(e.ad)} ${kacisHtml(e.esikAd || '?')} değerinden ${ESIK_METNI[e.op] || ''}`;
      return `<div class="ks ks-esik" data-tip="esik" data-op="${kacisAttr(e.op)}"><span class="ks-cip ks-degisken">${kacisHtml(e.ad)}</span>` +
        `<span class="ks-dogru ${buyuk ? 'is-sag' : 'is-sol'}" aria-hidden="true"><i class="ks-dogru-yan"></i><b class="ks-esik-isaret">${sayi ? e.esik : kacisHtml(e.esikAd || '?')}</b>` +
        `${e.esikAd ? `<small class="ks-esik-ad">${kacisHtml(e.esikAd)}</small>` : ''}</span>` +
        `<span class="ks-not">${e.degilse ? 'Değilse, ' : ''}${kosul}: ${kacisHtml(e.sonra || 'içindekiler çalışır')}</span></div>`;
    }
    if (e.tip === 'zincir') {
      /* 8.2 (§6.1): koşullar yukarıdan aşağı, koddaki yazılarıyla; tıklanan satırın koşulu is-bu. Yön sözcüğü ve koddan
         gelmeyen sayı yok. */
      const ogeler = e.kosullar.map((k, n) => `<li class="ks-kosul${n === e.sira ? ' is-bu' : ''}"><code>${kacisHtml(k.metin)}</code>` +
        (typeof k.esik === 'number' && k.esikAd ? `<small>${k.esik}</small>` : '') + `</li>`).join('');
      const not = e.sira === 0 ? 'İlk koşul: doğruysa bloğu çalışır, alttakilere hiç bakılmaz.'
        : `Buraya ancak üstteki <b>${e.sira}</b> koşulun hepsi yanlışsa bakılır.`;
      return `<div class="ks ks-zincir" data-tip="zincir"><ol class="ks-zincir-liste">${ogeler}<li class="ks-kosul is-hicbiri">` +
        (e.degilse ? 'hiçbiri: <code>else</code> bloğu' : 'hiçbiri doğru değilse hiçbir blok çalışmaz') + `</li></ol>` +
        `<span class="ks-not">${not} Zincirde yalnız bir blok çalışır.</span></div>`;
    }
    if (e.tip === 'dongu') {
      /* 9.1 (§4.2): sayacın aldığı değerler hücre hücre; son hücre (is-son) döngüyü bitiren değer. Hepsi koddan; 12'den çok turda
         ya da sayı okunamazsa hücre çizilmez. */
      const ad = kacisHtml(e.sayac), bilinir = e.adet !== null;
      const bitir = bilinir ? e.bas + e.adet : null, hucreVar = bilinir && e.adet > 0 && e.adet <= 12;
      const hucreler = hucreVar ? `<span class="ks-dongu-hucreler">` + Array.from({ length: e.adet }, (_, k) =>
        `<span class="ks-dongu-hucre is-on" data-k="${e.bas + k}">${e.bas + k}</span>`).join('') +
        `<span class="ks-dongu-hucre is-son" aria-hidden="true">${bitir}</span></span>` : '';
      const not = !bilinir ? 'Süslü parantezin içi tekrar tekrar çalışır'
        : `<b>${e.adet} kez</b>: ${ad} = ${e.bas} ile başlar, her turda 1 artar; ${ad} = ${bitir} olunca döngü biter`;
      return `<div class="ks ks-dongu" data-tip="dongu"${bilinir ? ` data-adet="${e.adet}"` : ''}><span class="ks-etiket">${ad}</span>${hucreler}<span class="ks-not">${not}</span></div>`;
    }
    if (e.tip === 'sabit' && e.ifade) {
      /* 9.1 (§4.4): hesap üç adımda: adlarıyla → sayılarıyla → sonuç. Küsurat notu yalnız tamsayı bölmesi gerçekten kestiyse. */
      const goz = (x) => kacisHtml(x).replace(/\*/g, '×').replace(/\//g, '÷');
      const adli = goz(e.ifade).replace(/[A-Za-z_]\w*/g, (a) => `<span class="ks-cip ks-degisken">${a}</span>`);
      let not = 'Kart bunu kendisi hesaplar';
      const p = e.sayili && /^\s*(\d+)\s*\*\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(e.sayili);
      if (p && +p[3] && typeof e.deger === 'number' && (+p[1] * +p[2]) / +p[3] !== e.deger) {
        not = `Kart bölmede küsuratı atar: ${+p[1] * +p[2]} ÷ ${+p[3]} = ${e.deger}`;
      }
      const ok = '<span class="ks-ok" aria-hidden="true">→</span>';
      return `<div class="ks ks-isim ks-sabit ks-sabit-ifade" data-tip="sabit"><span class="ks-etiket">${kacisHtml(e.ad)}</span>${ok}` +
        `<span class="ks-ifade">${adli}</span>${ok}` + (e.sayili ? `<span class="ks-ifade">${goz(e.sayili)}</span>${ok}` : '') +
        `<span class="ks-cip ks-sayi"><b>${typeof e.deger === 'number' ? e.deger : '?'}</b></span><span class="ks-not">${not}</span></div>`;
    }
    if (e.tip === 'sabit') {
      // 8.1 (§5.2): isim'in kalıbı (ad → değer); "Kodda ileriEsik yazan her yer 540 demek".
      return `<div class="ks ks-isim ks-sabit" data-tip="sabit"><span class="ks-etiket">${kacisHtml(e.ad)}</span><span class="ks-ok" aria-hidden="true">→</span>` +
        `<span class="ks-cip ks-sayi">${e.deger}</span><span class="ks-not">Kodda <b>${kacisHtml(e.ad)}</b> yazan her yer ${e.deger} demek</span></div>`;
    }
    if (e.tip === 'sinirla') {
      /* 8.1 (§5.3): tek cetvel, iki ucu sınır (ks-sinir-uc); uçlarda koddaki sayı (yoksa ad). İşaret son hâlde üst uçta durur:
         constrain'in davranışı (taşan değer uçta kalır), bir değer iddiası değil; üstünde sayı yok. */
      const alt = typeof e.alt === 'number' ? e.alt : kacisHtml(e.altAd || '?');
      const ust = typeof e.ust === 'number' ? e.ust : kacisHtml(e.ustAd || '?');
      const adlar = [e.altAd, e.ustAd].filter(Boolean).map((a) => `<b>${kacisHtml(a)}</b>`);
      if (e.esle) {
        /* 8.2 (§6.2): iç içe constrain(map(…)): üstte esle'nin iki cetveli, altta kıskaç; tek kutu, tek not. */
        const aA = e.esle.aralikAd || [null, null], hA = e.esle.hedefAralikAd || [null, null];
        const uc = (v, ad) => (typeof v === 'number' ? v : kacisHtml(ad || '?'));
        const cetvel = (ad, a, b) => `<span class="ks-cetvel" data-ad="${kacisAttr(ad)}"><span class="ks-cip ks-degisken">${kacisHtml(ad)}</span>` +
          `<small>${a}</small><i><b class="ks-esle-isaret"></b></i><small>${b}</small></span>`;
        return `<div class="ks ks-sinirla is-esle" data-tip="sinirla"><span class="ks-cetveller" style="--konum: 0.5">` +
          cetvel(e.esle.kaynak, uc(e.esle.aralik[0], aA[0]), uc(e.esle.aralik[1], aA[1])) +
          `<span class="ks-cetvel" data-ad="${kacisAttr(e.hedef)}"><span class="ks-cip ks-degisken">${kacisHtml(e.hedef)}</span><small>${alt}</small>` +
          `<i><b class="ks-sinir-uc is-alt"></b><b class="ks-sinir-uc is-ust"></b><b class="ks-esle-isaret"></b></i><small>${ust}</small></span></span>` +
          `<span class="ks-not">Önce çevirir, sonra sınırda keser: sonuç ${alt} ile ${ust} arasında kalır</span></div>`;
      }
      return `<div class="ks ks-sinirla" data-tip="sinirla"><span class="ks-cetveller"><span class="ks-cetvel" data-ad="${kacisAttr(e.kaynak)}">` +
        `<span class="ks-cip ks-degisken">${kacisHtml(e.kaynak)}</span><small>${alt}</small>` +
        `<i><b class="ks-sinir-uc is-alt"></b><b class="ks-sinir-uc is-ust"></b><b class="ks-sinirla-isaret"></b></i><small>${ust}</small></span></span>` +
        `<span class="ks-not"><b>${kacisHtml(e.hedef)}</b> en az ${alt}, en çok ${ust} olur${adlar.length ? ' (' + adlar.join(', ') + ')' : ''}</span></div>`;
    }
    if (e.tip === 'bolge') {
      /* 8.1 Merak karesi (§5.6; kodEtkisi üretmez): esik'in sayı doğrusu, iki işaret (alt, üst) ve altlarında adları, arası
         vurgulu bant = ölü bölge; bandın solunda "geri", sağında "ileri" (kodun anlamı). Doğrunun uçlarında sayı yok; işaretlerin
         yeri görsel, ölçek iddiası yok. Son hâlde bant içindeki işaret ortada. */
      const isaret = (v, ad, sinif) => `<b class="ks-esik-isaret ${sinif}">${typeof v === 'number' ? v : kacisHtml(ad || '?')}</b>` +
        (ad ? `<small class="ks-esik-ad ${sinif}">${kacisHtml(ad)}</small>` : '');
      return `<div class="ks ks-bolge" data-tip="bolge"><span class="ks-cip ks-degisken">${kacisHtml(e.ad)}</span>` +
        `<span class="ks-dogru ks-bolge-dogru" aria-hidden="true"><i class="ks-bolge-bant"></i>${isaret(e.alt, e.altAd, 'is-alt')}${isaret(e.ust, e.ustAd, 'is-ust')}` +
        `<b class="ks-bolge-isaret"></b><small class="ks-bolge-yon is-geri">geri</small><small class="ks-bolge-yon is-ileri">ileri</small></span>` +
        `<span class="ks-not">ölü bölge: hız 0</span></div>`;
    }
    /* Robot dersleri (7.1+; görünüm styles.css "Koda Tıkla" bölümü: .ks-dur, .ks-sonsuz, .ks-motor, .ks-kadran, .ks-hata). Son
       durum HTML'de; Hareket yalnız oraya gelişi oynatır. Fiziksel iddia yok (RK A-4): ileri/geri, sol/sağ, AO/BO yazılmaz. */
    if (e.tip === 'dur') {
      // "while (1) delay(100);": bekle'nin kronometresi, ibre durur; ∞ sonsuza dek.
      return `<div class="ks ks-dur" data-tip="dur"><span class="ks-saat"><img src="assets/img/kod/kronometre.webp" alt="" draggable="false"><svg viewBox="0 0 100 100" aria-hidden="true"><g class="ks-cizgi">${SAAT_CIZGI}</g><line class="ks-ibre" x1="50" y1="50" x2="50" y2="22"/><circle class="ks-merkez" cx="50" cy="50" r="3"/></svg></span><span class="ks-sonsuz" aria-hidden="true">∞</span><span class="ks-not">Burada sonsuza dek bekler: sonraki satırlara hiç geçmez</span></div>`;
    }
    if (e.tip === 'motor') {
      const sayi = typeof e.hiz === 'number';
      const hizCip = sayi ? '%' + e.hiz : kacisHtml(e.hizAd || '?');
      const yonCip = typeof e.yon === 'number' ? 'yön ' + e.yon
        : e.yonTers ? 'yön: 1 − ' + kacisHtml(e.yonAd) : 'yön: ' + kacisHtml(e.yonAd || e.yonIfade || '?');
      let not = e.hiz === 0 ? `Hız 0: ${e.motor} durur`
        : sayi ? `${e.motor} %${e.hiz} hızla, ${yonCip} ile döner`
        : `${e.motor}, <b>${kacisHtml(e.hizAd)}</b> o an kaçsa o hızla döner`;
      if (e.yonTers) not += `. 1 − ${kacisHtml(e.yonAd)}: ${kacisHtml(e.yonAd)} 1 ise 0, ${kacisHtml(e.yonAd)} 0 ise 1`;
      return `<div class="ks ks-motor" data-tip="motor">${aracResmi(e.tur, 56)}<span class="ks-ok" aria-hidden="true">→</span>` +
        `${cip(e.motor)}<span class="ks-cip">${hizCip}</span><span class="ks-cip">${yonCip}</span><span class="ks-not">${not}</span></div>`;
    }
    if (e.tip === 'hiz') {
      // Kadran: ibre değerde, koyu sınır çizgisi (.ks-sinir) sınırda (yalnız veride sınır varsa); sayı okunamazsa ibre yok, notta adı.
      const ibre = typeof e.deger === 'number' ? `<line class="ks-ibre" x1="50" y1="50" x2="50" y2="18" style="transform: rotate(${kadranAci(e.deger)}deg)"/>` : '';
      const sinir = typeof e.sinir === 'number' ? `<line class="ks-sinir" x1="50" y1="11" x2="50" y2="24" style="transform: rotate(${kadranAci(e.sinir)}deg)"/>` : '';
      const not = typeof e.deger === 'number' ? `<b>%${e.deger}</b>${typeof e.sinir === 'number' ? ' · sınır %' + e.sinir : ''}` : `<b>${kacisHtml(e.ad)}</b>`;
      return `<div class="ks ks-kadran" data-tip="hiz"><span class="ks-saat"><img src="assets/img/kod/kadran.webp" alt="" draggable="false"><svg viewBox="0 0 100 100" aria-hidden="true">${sinir}${ibre}<circle class="ks-merkez" cx="50" cy="50" r="3"/></svg></span><span class="ks-not">${not}</span></div>`;
    }
    if (e.tip === 'hataKontrol') {
      return `<div class="ks ks-hata" data-tip="hataKontrol">${cip('Kart')}<span class="ks-ok" aria-hidden="true">→</span>${aracResmi(e.tur, 56)}` +
        `<span class="ks-deger">?</span><span class="ks-not">Sürücüye sorar: motorlarda hata var mı? 1 = var</span></div>`;
    }
    return '';
  }

  /* ---- Merak Köşesi sahnesi (2026-10-08) ----
     Merak metninin üstünde kendiliğinden dönen kısa sahne. Kareler ders
     verisinde (merakKosesi.sahne); görsel dili Koda Tıkla sahnesiyle aynı
     (kodSahneHtml tipleri + sira/kod/okuma). Hareket kapalıyken (reduced
     motion, otomasyon) dönmez: ilk kare durur, noktalarla elle geçilir. */
  function sahneKareHtml(k) {
    if (k.tip === 'sira') {
      return `<div class="ks ks-sira">${k.ledler.map((r, j) =>
        `<span class="ks-sira-led">${ledImg(r, (k.yanik || []).indexOf(j) !== -1)}<small>${j + 1}</small></span>`).join('')}</div>`;
    }
    if (k.tip === 'kod') {
      const vurgu = k.vurgu ? kacisHtml(k.vurgu) : '';
      const kod = vurgu ? kacisHtml(k.kod).replace(vurgu, function () { return `<mark>${vurgu}</mark>`; }) : kacisHtml(k.kod);
      return `<div class="ks ks-kod"><span class="ks-pencere ks-kod-pencere"><span class="ks-pencere-baslik">Kod</span><span class="ks-satir">${kod}</span></span>${k.not ? `<span class="ks-not">${k.not}</span>` : ''}</div>`;
    }
    if (k.tip === 'okuma') {
      const yanik = k.deger === 1;
      return `<div class="ks ks-okuma" data-deger="${k.deger}"><span class="ks-cip">${k.pin}</span>` +
        `<img class="ks-buton${k.basili ? ' is-basili' : ''}" src="assets/img/kart/buton-ust.webp" alt="" draggable="false">` +
        `<span class="ks-direnc${k.direnc ? '' : ' is-yok'}">10K</span>` +
        `<span class="ks-deger">${k.deger === '?' ? '?' : k.deger}</span>${ledImg(k.renk || 'kirmizi', yanik)}</div>`;
    }
    /* 9.1 Merak (talimat §4.6): düzgün çokgende dış açı = aracın köşede döndüğü açı. Geometri kose'den (360 / kose); tamsayı
       çıkmıyorsa kare boş (yuvarlanmış açı yazılmaz). Çizim anlatım katmanı (SVG çizgi ve yay). */
    if (k.tip === 'disAci') {
      const n = k.kose;
      if (!(Number.isInteger(n) && n >= 3 && n <= 8) || 360 % n) return '';
      const dis = 360 / n, ic = 180 - dis, rad = (d) => d * Math.PI / 180;
      // Kenar 90 birim; şekil alttan sağa başlar, araç saat yönünün tersine döner (ilk dönüş sağ alt köşede).
      const K = 90, nokta = [[0, 0]];
      for (let j = 0; j < n; j++) { const [x, y] = nokta[j]; nokta.push([x + K * Math.cos(rad(j * dis)), y - K * Math.sin(rad(j * dis))]); }
      const V = nokta[1], uz = 52, r1 = 30, r2 = 20;
      const kutup = (r, d) => [V[0] + r * Math.cos(rad(d)), V[1] - r * Math.sin(rad(d))];
      const yaz = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      const bas = kutup(r1, 0), son = kutup(r1, dis), i1 = kutup(r2, dis), i2 = kutup(r2, 180);
      const ucA = kutup(r1 - 6, dis - 12), ucB = kutup(r1 + 6, dis - 12);   // ok ucu: yayın bitişinde
      const xs = nokta.map((p) => p[0]).concat(V[0] + uz), ys = nokta.map((p) => p[1]);
      const kx = Math.min(...xs) - 8, ky = Math.min(...ys) - 8, en = Math.max(...xs) + 8 - kx, boy = Math.max(...ys) + 12 - ky;
      return `<div class="ks ks-aci" data-tip="disAci" data-kose="${n}"><svg class="ks-aci-svg" viewBox="${kx.toFixed(1)} ${ky.toFixed(1)} ${en.toFixed(1)} ${boy.toFixed(1)}" aria-hidden="true">` +
        `<polygon class="ks-aci-sekil" points="${nokta.slice(0, n).map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/>` +
        `<path class="ks-aci-dilim" d="M ${yaz(V)} L ${yaz(i1)} A ${r2} ${r2} 0 0 0 ${yaz(i2)} Z"/>` +
        `<line class="ks-aci-uzanti" x1="${V[0].toFixed(1)}" y1="${V[1].toFixed(1)}" x2="${(V[0] + uz).toFixed(1)}" y2="${V[1].toFixed(1)}"/>` +
        `<path class="ks-aci-yay" pathLength="1" d="M ${yaz(bas)} A ${r1} ${r1} 0 0 0 ${yaz(son)}"/>` +
        `<path class="ks-aci-uc" d="M ${yaz(ucA)} L ${yaz(son)} L ${yaz(ucB)}"/></svg>` +
        `<span class="ks-aci-yazilar"><span class="ks-aci-ic">iç açı ${ic}°</span><span class="ks-aci-dis">dönüş ${dis}°</span>` +
        `<span class="ks-aci-toplam">${n} × ${dis}° = 360°</span></span></div>`;
    }
    /* "ide": false (veride; 2.1 "SÃ¶NDÃ¼", 2.2 "YEÅžIL" kareleri): bozuk harfleri gösteren kare IDE ÇERÇEVESİZ, yalnız yazı.
       Gerçek Arduino IDE 2.3.10 seri veriyi UTF-8 çözer (TextDecoder), "SÖNDÜ"yü bozmaz: tıpatıp IDE kırpımında bozuk göstermek
       IDE'yi yanlış anlatırdı (IDE birliği K22; metin aynı, Arda'nın seçenekleri raporda). */
    if (k.tip === 'seri' && k.ide === false) {
      return `<div class="ks ks-seri" data-tip="seri"><span class="ks-cip">${kacisHtml(k.metin)}</span><span class="ks-not">Bilgisayara yazı gider</span></div>`;
    }
    return kodSahneHtml(k, 'mk');
  }
  function merakSahneHtml(kareler) {
    if (!kareler || !kareler.length) return '';
    const veri = encodeURIComponent(JSON.stringify(kareler));
    return `<div class="merak-sahne" data-kareler="${veri}" aria-hidden="true">
      <div class="ms-kare"></div><p class="ms-yazi"></p>
      <div class="ms-noktalar">${kareler.map((_, j) => `<button type="button" tabindex="-1" class="ms-nokta" data-k="${j}" aria-label="Kare ${j + 1}"></button>`).join('')}</div>
    </div>`;
  }
  function merakSahneKur(kok) {
    (kok || document).querySelectorAll('.merak-sahne:not([data-kuruldu])').forEach(function (el) {
      el.setAttribute('data-kuruldu', '1');
      let kareler = [];
      try { kareler = JSON.parse(decodeURIComponent(el.getAttribute('data-kareler'))); } catch (e) { return; }
      const kareEl = el.querySelector('.ms-kare'), yazi = el.querySelector('.ms-yazi');
      let k = 0, zaman = null, titre = null, gorunur = false;
      const donsun = !!(window.Hareket && Hareket.aktif);
      function goster(j) {
        k = (j + kareler.length) % kareler.length;
        const kare = kareler[k];
        kareEl.innerHTML = sahneKareHtml(kare);
        kirpimKaydir(kareEl);
        yazi.innerHTML = kare.yazi || '';
        el.querySelectorAll('.ms-nokta').forEach((n, x) => n.classList.toggle('is-aktif', x === k));
        clearInterval(titre); titre = null;
        if (window.Hareket) {
          Hareket.kodSahne(kareEl.firstElementChild, kare);
          Hareket.merakYazi(yazi);
        }
        // "Havada asılı" pin: değer rastgele 0/1 titrer (yalnız hareket açıkken).
        if (kare.tip === 'okuma' && kare.deger === '?' && donsun) {
          const d = kareEl.querySelector('.ks-deger'), led = kareEl.querySelector('.ks-led');
          titre = setInterval(function () {
            if (!el.isConnected) { clearInterval(titre); return; }
            const v = Math.random() < 0.5 ? 1 : 0;
            d.textContent = v;
            led.src = led.src.replace(/-(acik|kapali)\.webp$/, v ? '-acik.webp' : '-kapali.webp');
            led.classList.toggle('is-acik', !!v);
          }, 180 + Math.random() * 160);
        }
      }
      function planla() {
        clearTimeout(zaman);
        if (!donsun || !gorunur) return;
        zaman = setTimeout(function () {
          if (!el.isConnected) return;
          goster(k + 1); planla();
        }, kareler[k].ms || 3200);
      }
      el.querySelectorAll('.ms-nokta').forEach(function (n) {
        n.addEventListener('click', function () { goster(+n.dataset.k); planla(); });
      });
      goster(0);
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(function (g) {
          if (!el.isConnected) { io.disconnect(); return; }
          gorunur = g[0].isIntersecting;
          if (gorunur) planla(); else clearTimeout(zaman);
        }, { threshold: 0.3 });
        io.observe(el);
      }
    });
  }

  function clickToLearnHtml(opts) {
    opts = opts || {};
    const headerIcon = opts.headerIcon || 'icon-cursor';
    const headerText = opts.headerText || 'Koda Tıkla, Her Satırı Öğren';
    const extraButton = opts.extraButtonHtml || '';
    const c = ctlSayac();
    return `
      <div class="ctl-card${c.k === c.n ? ' ctl-tamam' : ''}">
        <div class="ctl-header"><svg class="icon"><use href="#${headerIcon}"/></svg><span class="ctl-baslik">${headerText}</span>
          <span class="ctl-ilerleme" title="Çözdüğün satırlar"><span class="ctl-bar"><i id="ctlBar" style="width:${c.yuzde}%"></i></span><b id="ctlSayac">${c.k}/${c.n}</b></span>
        </div>
        <div class="ctl-code">${cfg.ctlLines.map((l, i) => {
          const code = l.code === '' ? '&nbsp;' : kacisHtml(l.code);
          return `<div class="ctl-line${i % 2 ? ' alt' : ''}${ctlOkundu(i) ? ' okundu' : ''}" role="button" tabindex="0" aria-label="Kod satırı ${i + 1}, açıklamasını görmek için seç" onclick="LessonEngine.selectCtlLine(${i})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();LessonEngine.selectCtlLine(${i});}"><span class="ctl-num" data-n="${i + 1}"></span><span class="ctl-text">${code}</span></div>`;
        }).join('')}</div>
        <div class="ctl-desc" id="ctlDesc" aria-live="polite"><svg class="icon"><use href="#icon-cursor"/></svg><span id="ctlDescText">Yukarıdaki kod satırlarından birine tıkla, ne işe yaradığını öğren.</span></div>
        ${extraButton}
      </div>`;
  }

  function selectCtlLine(i) {
    const lines = document.querySelectorAll('.ctl-line');
    lines.forEach(l => l.classList.remove('active'));
    const satir = lines[i];
    if (satir) satir.classList.add('active');
    const desc = document.getElementById('ctlDesc');
    const descText = document.getElementById('ctlDescText');
    const yeni = satir && !satir.classList.contains('okundu');

    // Kutuyu satırın altına taşı; Hareket eski yerinden kaydırarak getirir.
    const once = desc ? desc.getBoundingClientRect() : null;
    if (desc && satir && satir.nextElementSibling !== desc) {
      satir.insertAdjacentElement('afterend', desc);
      desc.classList.add('satir-ici');
    }
    if (descText) descText.innerHTML = (cfg.ctlLines[i] && cfg.ctlLines[i].desc) || 'Boş satır, koda etkisi yoktur.';
    // Kart sahnesi: satırın etkisi varsa açıklamanın yanında oynar.
    let sahne = document.getElementById('ctlSahne');
    if (desc && !sahne) {
      sahne = document.createElement('div');
      sahne.id = 'ctlSahne';
      sahne.className = 'ctl-sahne';
      sahne.setAttribute('aria-hidden', 'true');
      desc.appendChild(sahne);
    }
    const etki = kodEtkisi(i);
    // Sahnesi henüz çizilmeyen etki (ör. 'dur') boş kutu bırakmasın: kutu yalnız içerik varsa açılır.
    const sahneHtml = kodSahneHtml(etki);
    if (sahne) { sahne.innerHTML = sahneHtml; sahne.hidden = !sahneHtml; kirpimKaydir(sahne); }
    if (window.Hareket) Hareket.kodSatiri(satir, desc, once, yeni);
    if (window.Hareket && sahneHtml && sahne) Hareket.kodSahne(sahne.firstElementChild, etki);
    const sayilir = ctlSayilir(i);
    if (sayilir) showToast("Bu satırın görevini öğrendin!");

    if (window.FX) {
      if (!window.Hareket || !Hareket.aktif) { FX.pop(desc, 1.03); FX.highlight(desc); }
      if (sayilir) {
        FX.awardOnce(cfg.xpPrefix + '_ctl_' + i, 3, 'XP', satir || desc);
        if (satir) satir.classList.add('okundu');
      }
      ctlSayacBoya();

      const allRead = cfg.ctlLines.every((_, k) => !ctlSayilir(k) || FX.claimed(cfg.xpPrefix + '_ctl_' + k));
      if (allRead && FX.awardOnce(cfg.xpPrefix + '_ctl_all', 25, 'XP', desc)) {
        FX.sound('unlock');
        FX.burst(desc, { count: 18, power: 170, emojis: ['🧠', '⭐'] });
        showToast("Kodun her satırını çözdün! +25 XP");
        if (window.Hareket) Hareket.kodBitti(lines);
      }
    }
  }

  function copyUserCode() {
    copyWithToast(lessonCode(), metin('kopyalandi', 'LED Kodu Panoya Kopyalandı!'), function () {
      if (window.FX) {
        FX.copied(document.getElementById('codeContainer') || document.body);
        FX.awardOnce(cfg.xpPrefix + '_copy_code', 10, 'XP');
      }
    });
  }

  // ---------- AI PROMPTLARI ----------
  /* ---------- AI YOLDAŞI ----------
     "AI Yoldaşına Sor" ADIM 8'İN KENDİ İÇERİĞİ — o adımın başlığı da bu
     (iki derste de). Yani görünürlük koşulu unutulmuş bir kilit değil,
     dersin akışı: mini sınavdan sonra gelen pekiştirme adımı. Promptlar da
     ders sonuna göre yazılmış (setup/loop farkı, neopixelWrite'taki sayılar,
     delay azalınca ne olur) — Adım 1'de gösterilse çocuk kodu daha görmemiş
     olur, soru bağlamsız kalır.

     2026-09-07'de bir tur "her adımda görünsün" diye açıldı ve geri alındı:
     istek makuldü (çocuk her adımda yardıma ulaşabilmeli) ama çözüm yanlıştı.
     Takılma anının yardımı zaten yerinde ve bağlamlı: Adım 5'teki
     "Hâlâ olmadı — AI yoldaşıma soracağım" butonu, data'daki helpPrompt ile.

     Kural yine de MOTORDA duruyor: eskiden iki ders dosyasında birebir
     kopyalanmış tek satırdı, kopya olması gerçek sorundu. Adım numarası
     artık veri (cfg.aiStep), kod değil. */
  function paintAiSection() {
    const el = document.getElementById('aiSection');
    if (el) el.style.display = (state.currentStep === cfg.aiStep) ? 'block' : 'none';
  }

  /* ---------- AI YOLDAŞINA SOR: site içi panel (2026-10-14) ----------
     Arda: "chatgpt'ye yönlendirmeyi bırak, site içinde kendi AI yardımcımız
     olacak" + "öğrenci kafasına göre sohbet edemez, sadece hazır promptlar".
     Kartlar artık ChatGPT/Claude/Gemini sekmesi açmaz, panoya da yazmaz:
     seçilen sorunun KİMLİĞİ panele gider (assets/js/ai-sohbet.js), metni
     sunucu kendi kopyasından kurar. Görüntüleme sırası seviyeye göre
     (Profile.sortByLevel) değişebilir; kimlik HER ZAMAN veri dosyasındaki
     sıra ('hazir:<i>') — sunucunun kopyası o sırayla üretildi
     (tools/ai-promptlar.mjs). Eski araç tercihi (ai_tool_v1) artık okunmuyor. */
  const AI_PANEL_YOK = 'AI yardımcısı açılamadı. Sayfayı yenileyip tekrar dene.';

  /* Kartta MODEL TALİMATI gösterilmez (2026-10-16 denetimi): prompt metni
     "Sen sabırlı bir öğretmensin… Bana pin numarası verme" diye modele
     yazılmış; eskiden panoya kopyalanıp dış AI'ya yapıştırıldığı için
     görünüyordu. Artık metni sunucu kuruyor (hazir:<i>), çocuk yalnız
     başlığı görür. Veride isteğe bağlı kısa `soru` alanı varsa o yazılır. */
  function toggleAiPrompts() {
    state.displayedPrompts = (window.Profile ? Profile.sortByLevel(cfg.aiPrompts) : cfg.aiPrompts);
    const giris = `<p class="step-card-desc" style="margin-bottom:12px;">Bir soru seç: <strong>AI yardımcın</strong> burada, sayfadan çıkmadan cevaplar. Sana soru sorarsa düğmelerle cevap verirsin.</p>`;
    const html = giris + state.displayedPrompts.map((p, i) => `
      <div class="ai-prompt-card">
        <span class="ai-prompt-cat cat-${p.catColor}">${p.cat}</span>
        <div class="ai-prompt-title">${p.title}</div>
        ${p.soru ? `<p class="ai-prompt-text">${p.soru}</p>` : ''}
        <button class="sim-btn copy-user" onclick="LessonEngine.copyPrompt(${i})"><svg class="icon"><use href="#icon-robot"/></svg>Yardımcıya sor</button>
      </div>`).join('');
    openModal('AI Yoldaşına Sor', html);
  }

  /* Adı tarihsel (eskiden panoya kopyalayıp sekme açıyordu); kartların inline
     onclick'i ve testler bu adla çağırıyor. Seçilen hazır soruyu panelde sorar. */
  function copyPrompt(i) {
    const p = state.displayedPrompts[i];
    if (!p) return;
    const sira = (cfg.aiPrompts || []).indexOf(p);
    closeModal();
    if (!window.AiSohbet || sira < 0) { showToast(AI_PANEL_YOK, 'warn'); return; }
    AiSohbet.baslat({ istek: 'hazir:' + sira, baslik: p.title });
    if (window.FX) FX.awardOnce(cfg.xpPrefix + '_copy_prompt', 10, 'XP');
  }

  // ---------- "LED YANDI MI?" KONTROLÜ ----------
  /* Sorun giderme HERKESE gösterilmiyor. LED'i yanan çocuk (çoğunluk)
     zafer anında arıza kılavuzu okumak zorunda kalıyordu. Önce tek bir
     soru sorulur, yardım sadece "yanmadı" diyene açılır.

     Metinler burada DEĞİL, ders verisinde (cfg.ledCheck): iki ders aynı
     motoru kullanıyor. Blok daha önce iki dosyaya kopyalanmış olsaydı
     (aiSection'da olduğu gibi) birinde yapılan düzeltme ötekine geçmezdi.

     cfg.ledCheck = { question, yesLabel, noLabel, successText,
                      fixesIntro, fixes: [{icon, title, text}] }
     Yardım promptu cfg.helpPrompt'tan gelir. */
  function ledCheckHtml() {
    const c = cfg.ledCheck;
    if (!c) return '';
    return `
      <div class="led-check" id="ledCheck">
        <div class="led-check-q">${c.question}</div>
        <div class="led-check-btns">
          <button type="button" class="led-check-btn ok" onclick="LessonEngine.ledCheck(true)">${c.yesLabel || 'Evet, yanıp sönüyor!'}</button>
          <button type="button" class="led-check-btn no" onclick="LessonEngine.ledCheck(false)">${c.noLabel || 'Hayır, bir şey olmadı'}</button>
        </div>
      </div>
      <div id="ledCheckResult"></div>`;
  }

  /* restore=true: adıma geri dönüldüğünde önceki cevabı sessizce geri koyar
     (ses yok, XP yok, konfeti yok). */
  function ledCheck(basarili, restore) {
    const c = cfg.ledCheck;
    const box = document.getElementById('ledCheckResult');
    if (!c || !box) return;
    state.ledCheckAnswer = basarili;
    /* "Ileri" gorunurlugu ve parilti bu cevaba bagli (Adim 5 kapisi):
       cagirmazsak cocuk soruyu cevaplar ama dugme hic cikmaz ve kilitli
       kalir (olculdu 2026-09-22). */
    if (typeof cfg.onReadyGlowChange === 'function') cfg.onReadyGlowChange();

    // Butonlar cevap sonrası KİLİTLENMEZ: site LED'in gerçekten yanıp
    // yanmadığını bilemez, tek kaynak çocuğun cevabı. Yanlış butona basan
    // ya da sonradan sorun yaşayan çocuk fikrini değiştirebilmeli.
    const q = document.getElementById('ledCheck');
    if (q) q.classList.add('answered');
    document.querySelectorAll('.led-check-btn').forEach(function (b) {
      b.classList.toggle('selected', b.classList.contains(basarili ? 'ok' : 'no'));
    });

    if (basarili) {
      box.innerHTML = `
        <div class="callout green"><svg class="icon callout-icon"><use href="#icon-medal"/></svg>
          <span>${c.successText}</span>
        </div>${c.sonraHtml ? '\n        ' + c.sonraHtml : ''}
        <button type="button" class="led-check-undo" onclick="LessonEngine.ledCheck(false)">Yine de bir sorun mu çıktı? Yardım al →</button>`;
      if (window.FX && !restore) {
        FX.sound('unlock');
        FX.awardOnce(cfg.xpPrefix + '_led_works', 25, 'XP', box);
        FX.burst(box, { count: 18, power: 160, emojis: ['💡', '🎉', '✨'] });
      }
      return;
    }

    // Sadece çocuğun kendi başına yapabileceği kontroller listelenir.
    // Sürücü/kart ayarı/derleyici hatası gibi teknik ayrıntılar ekrana
    // basılmıyor — AI yoldaşına giden promptun (cfg.helpPrompt) içinde.
    box.innerHTML = `
      <div class="callout yellow"><svg class="icon callout-icon"><use href="#icon-alert"/></svg>
        <span>${c.fixesIntro || '<strong>Olur böyle, hiç sorun değil.</strong> Sırayla şunlara bak:'}</span>
      </div>
      ${hataKartlariHtml()}
      ${(c.fixes || []).map(function (f, i) {
        return `<div class="callout"><svg class="icon callout-icon"><use href="#icon-${f.icon}"/></svg>
          <span><strong>${i + 1}. ${f.title}</strong> ${f.text}</span></div>`;
      }).join('')}
      <button class="ai-prompt-btn" onclick="LessonEngine.askHelpFromAI()"><svg class="icon"><use href="#icon-robot"/></svg>Hâlâ olmadı — AI yoldaşıma soracağım</button>
      <button type="button" class="led-check-undo" onclick="LessonEngine.ledCheck(true)">${metin('duzeldi', 'Düzeldi, LED şimdi yanıyor →')}</button>`;
    kirpimKaydir(box);
    if (!restore) hataSahnesiOynat();
    if (window.FX && !restore) {
      FX.sound('tick');
      /* "İlk Hata" rozeti: hata anını utançtan ödüle çevirir (Arda,
         2026-09-23). Tam ekran kutlama DEĞİL — çocuk sorun çözerken
         ekranı kapatmayalım; tek seferlik küçük bir ödül yeter. */
      if (!FX.claimed('ilk_hata')) {
        FX.awardOnce('ilk_hata', 15, 'XP', box);
        FX.burst(box, { count: 12, power: 120, emojis: ['🛠️', '⭐'] });
        showToast('🛠️ İlk Hata rozeti! Gerçek mühendisler de buradan geçer.', null, 4200);
      }
    }
  }

  /* ---- "Olmadı" hata sahneleri (2026-10-08) ----
     Çocuk "olmadı" deyince düzeltme listesinin üstünde sık hataların
     kartları. Arda: "basit çizimler çıkmasın, motion design veya Blender".
     Devre hataları Blender yakın çekimi (blender/hata-sahne.py →
     assets/img/hata/<id>-yanlis|dogru.webp): önce YANLIŞ, sorunlu noktada
     kırmızı halka atar; sonra resim doğrusuna geçer, halka yeşile döner ve
     doğru yere kayar. Halkanın yeri Blender kamerasından (HATA_ISARET).
     Seri hız hatası motion design: bozuk işaretler akar, hız 115200'e
     döner, yazı temizlenir. Ekranda hep TEK resim (karar: bkz. lesson-1-2.js).
     Metinler WiringDiagram.ERROR_ITEMS'tan; hangileri derse uyar →
     cfg.hataSahneleri.
     2026-10-20 (plan 2026-10-19 §6.1): cfg.hataSahneleri'nde dize kimliğin
     yanında NESNE de olabilir: { id, tur: 'foto' | 'seri', check, fix,
     isaret: { yanlis: [x, y], dogru: [x, y] }, yanlis?, dogru? }. Foto
     kartında yanlis/dogru resim dosyası (assets/img/hata/ altında; yoksa
     <id>-yanlis|dogru.webp); seri kartında yanlis bozuk yazı, dogru dersin
     satırları. Bilinmeyen dize kimlik sessizce düşmez: console.error.
     Seri kartın "doğru" yazısı dersin kendi çıktısı (cfg.seriDogru, {sayi}
     yer tutucusuyla); verilmezse bugünkü KIRMIZI/YESIL. */
  const HATA_ISARET = {"reversed":{"yanlis":[0.3808,0.1755],"dogru":[0.3808,0.1755]},"short":{"yanlis":[0.3553,0.5231],"dogru":[0.3808,0.1755]},"noresistor":{"yanlis":[0.6087,0.8263],"dogru":[0.5709,0.6282]},"wrongpin":{"yanlis":[0.5936,0.7641],"dogru":[0.5047,0.7851]}};
  /* IDE birliği (2026-10-26): kartın resmi Ders 1.1'in IDE'sinin kendisi (KurulumSahne.seriKirpim, gerçek düzende hız kutusu
     Seri Port Ekranı'nın sağ üstünde, gövdenin üstündeki şeritte); soru IDE'nin kendi adıyla (seslendirilmez, AI'a gitmez). */
  const SERI_HATA = {
    id: 'baud',
    tur: 'seri',
    check: 'Seri Port Ekranı\'nın sağ üstündeki hız kutusu <strong>115200 baud</strong> mu?',
    fix: 'Koddaki <code>Serial.begin</code> hızı ile ekrandaki hız aynı değilse yazı anlamsız işaretlere döner.'
  };
  /* Yanlış hızda (9600) gelen anlamsız satırlar: Ders 2.1'in Seri Port Ekranı sahnesindeki satırların aynısı (ekranlar arası tek dil). */
  const SERI_BOZUK = ['⸮⸮x⸮⸮⸮⸮', '⸮⸮⸮⸮⸮', '⸮x⸮⸮⸮⸮⸮'];
  const bildirilenHata = new Set();
  function hataOgeleri() {
    const ids = cfg.hataSahneleri || [];
    const devre = (window.WiringDiagram && WiringDiagram.ERROR_ITEMS) || [];
    return ids.map(function (x) {
      if (x && typeof x === 'object') return Object.assign({ tur: 'foto' }, x);
      if (x === 'baud') return SERI_HATA;
      const it = devre.find(function (o) { return o.id === x; });
      if (!it && !bildirilenHata.has(x)) {
        bildirilenHata.add(x);
        console.error('LessonEngine: bilinmeyen hata sahnesi "' + x + '" (cfg.hataSahneleri); kartı çizilmedi.');
      }
      return it || null;
    }).filter(Boolean);
  }
  /* Seri Port Ekranı gövdesinin satırları (HTML, kaçışlı, {sayi} → "sayı"); her satır bir <div> (gerçek IDE'deki gibi). */
  function seriSatirlar(satirlar) {
    return satirlar.map(function (s) { return kacisHtml(s).replace(/\{sayi\}/g, SAYI_YER); });
  }
  function seriSatirHtml(satirlar) {
    return satirlar.map(function (s) { return '<div>' + s + '</div>'; }).join('');
  }
  // doğru: dersin kendi satırları (cfg.seriDogru; kart nesnesinde dogru verilmişse o); verilmezse bugünkü KIRMIZI/YESIL
  function seriDogruSatirlar(it) {
    const satirlar = it.dogru != null ? [].concat(it.dogru) : cfg.seriDogru;
    return seriSatirlar((satirlar && satirlar.length) ? satirlar : ['KIRMIZI', 'YESIL']);
  }
  function seriDogruHtml(it) { return seriSatirHtml(seriDogruSatirlar(it)); }
  function seriBozukHtml(it) {
    return seriSatirHtml(seriSatirlar(typeof it.yanlis === 'string' ? it.yanlis.split('\n') : SERI_BOZUK));
  }
  function hataResimHtml(it, onek) {
    if (it.tur === 'mesaj') {
      /* I2C mesajı (robot dersleri, plan §2.8 #3/#4): hız doğru, YAZI yanlış. Seri kartının aynı sarmalayıcısı ve kırpımı
         (IDE birliği I10: Ders 1.1'in IDE'si, 1x); doğru satırlar önce (Kurallar: önce doğru hâl), yanlışı sarmalayıcıda. */
      const KS = window.KurulumSahne;
      if (!KS || typeof KS.seriKirpim !== 'function') {
        console.error('LessonEngine: kurulum-sahne.js yüklenmemiş; Seri Port Ekranı hata kartının resmi gösterilmedi.');
        return '';
      }
      const dogru = seriSatirlar([].concat(it.dogru || []));
      return `<div class="hata-seri" data-tur="mesaj" data-dogru="${kacisAttr(seriSatirHtml(dogru))}" data-yanlis="${kacisAttr(seriSatirHtml(seriSatirlar([String(it.yanlis || '')])))}">` +
        KS.seriKirpim({ p: onek || 'hk', hiz: SERI_HIZ, satirlar: dogru, satirSayisi: dogru.length }) + `</div>`;
    }
    if (it.tur === 'seri') {
      /* Doğru satırların HTML'i sarmalayıcının data-dogru'sunda (hataGoster ve Hareket sonda bunu koyar); IDE bileşenine
         ders verisi taşınmaz. kurulum-sahne.js yoksa resim gösterilmez (sessiz bozuk çizim yok). */
      const KS = window.KurulumSahne;
      if (!KS || typeof KS.seriKirpim !== 'function') {
        console.error('LessonEngine: kurulum-sahne.js yüklenmemiş; Seri Port Ekranı hata kartının resmi gösterilmedi.');
        return '';
      }
      const satirlar = seriDogruSatirlar(it);
      return `<div class="hata-seri" data-dogru="${kacisAttr(seriSatirHtml(satirlar))}">` +
        KS.seriKirpim({ p: onek || 'hk', hiz: SERI_HIZ, satirlar: satirlar, satirSayisi: 3, kaydir: 'sag' }) + `</div>`;
    }
    const m = it.isaret || HATA_ISARET[it.id] || { yanlis: [0.5, 0.5], dogru: [0.5, 0.5] };
    const d = m.dogru;
    const resim = (yon) => 'assets/img/hata/' + (typeof it[yon] === 'string' ? it[yon] : it.id + '-' + yon + '.webp');
    return `<div class="hata-foto" data-yanlis="${m.yanlis.join(',')}" data-dogru="${d.join(',')}">
        <img class="hf-yanlis" src="${kacisAttr(resim('yanlis'))}" alt="" draggable="false">
        <img class="hf-dogru" src="${kacisAttr(resim('dogru'))}" alt="" draggable="false">
        <span class="hata-halka" style="left:${d[0] * 100}%;top:${d[1] * 100}%"></span>
      </div>`;
  }
  function hataKartlariHtml() {
    const ogeler = hataOgeleri();
    if (!ogeler.length) return '';
    let kirpim = 0;
    return `<div class="hata-sahne">
      <p class="hata-sahne-baslik">${metin('hataBaslik', 'En sık olanlar: senin tezgahın <strong>doğrusu</strong> gibi mi?')}</p>
      <ol class="hata-kartlar">${ogeler.map(function (it, i) {
        // Seri kartı hep tam satır: küçük Seri Port Ekranı gerçek boyda (1x) sığsın (talimat §2.4). Kırpım kimlikleri sayfada tekil:
        // ilk kırpımlı kart 'hk' (bugünkü derslerde tek), sonrakiler hk2, hk3 (robot: baud + mesaj).
        const kirpimli = it.tur === 'seri' || it.tur === 'mesaj';
        const onek = kirpimli ? (++kirpim === 1 ? 'hk' : 'hk' + kirpim) : null;
        return `<li class="hata-kart${kirpimli ? ' is-seri' : ''}" data-hata="${i}">
          <div class="hata-soru"><span class="err-no">${i + 1}</span><span>${it.check}</span></div>
          <div class="hata-resim is-dogru">${hataResimHtml(it, onek)}</div>
          <span class="hata-etiket is-dogru">✓ Doğrusu</span>
          <p class="err-fix">${it.fix}</p>
          <button type="button" class="err-toggle" aria-pressed="false" onclick="LessonEngine.hataCevir(${i})">Yanlışı göster</button>
        </li>`;
      }).join('')}</ol></div>`;
  }
  function hataGoster(i, yanlis) {
    const it = hataOgeleri()[i];
    const kart = document.querySelector('.hata-kart[data-hata="' + i + '"]');
    if (!it || !kart) return;
    const resim = kart.querySelector('.hata-resim'), etiket = kart.querySelector('.hata-etiket');
    const btn = kart.querySelector('.err-toggle');
    resim.classList.toggle('is-dogru', !yanlis); resim.classList.toggle('is-yanlis', yanlis);
    etiket.classList.toggle('is-dogru', !yanlis); etiket.classList.toggle('is-yanlis', yanlis);
    etiket.textContent = yanlis ? '✗ Yanlış' : '✓ Doğrusu';
    btn.setAttribute('aria-pressed', String(yanlis));
    btn.textContent = yanlis ? 'Doğrusunu göster' : 'Yanlışı göster';
    const foto = resim.querySelector('.hata-foto');
    if (foto) {
      const xy = foto.getAttribute(yanlis ? 'data-yanlis' : 'data-dogru').split(',');
      const halka = foto.querySelector('.hata-halka');
      halka.style.left = (xy[0] * 100) + '%';
      halka.style.top = (xy[1] * 100) + '%';
    } else {
      // Seri kartı: Seri Port Ekranı'nın gövdesi ve hız kutusu (kırpımın kendi kimlikleri, kartın öneki). mesaj (I2C): hız iki
      // hâlde de 115200 (hız hatası değil), yanlışta sarmalayıcının data-yanlis satırı.
      const kap = resim.querySelector('.hata-seri'), mesaj = it.tur === 'mesaj';
      const y = resim.querySelector('.ks-kirpim [id$="-satirlar"]'), h = resim.querySelector('.ks-kirpim [id$="-hizAd"]');
      if (y) y.innerHTML = yanlis ? (mesaj ? (kap && kap.getAttribute('data-yanlis')) || '' : seriBozukHtml(it))
        : ((kap && kap.getAttribute('data-dogru')) || seriDogruHtml(it));
      if (h) h.textContent = (yanlis && !mesaj ? 9600 : SERI_HIZ) + ' baud';
    }
    if (window.Hareket) Hareket.hataGecis(resim, yanlis);
  }
  function hataCevir(i) {
    const btn = document.querySelector('.hata-kart[data-hata="' + i + '"] .err-toggle');
    if (btn) hataGoster(i, btn.getAttribute('aria-pressed') !== 'true');
  }
  /* Hareket açıksa her kart sırayla: yanlış → 2,2 sn → doğrusu. */
  function hataSahnesiOynat() {
    if (!window.Hareket || !Hareket.aktif) return;
    hataOgeleri().forEach(function (_, i) {
      hataGoster(i, true);
      setTimeout(function () {
        const kart = document.querySelector('.hata-kart[data-hata="' + i + '"]');
        if (kart && kart.isConnected) hataGoster(i, false);
      }, 2200 + i * 500);
    });
  }

  // Adım yeniden çizildiğinde önceki cevabı geri koyar.
  function restoreLedCheck() {
    if (state.ledCheckAnswer !== null) ledCheck(state.ledCheckAnswer, true);
  }

  /* Öğretmen yok, AI yoldaşı öğretmen: çocuğun tarif edemeyeceği teknik
     ayrıntılar dersin yardım notunda (helpPrompt). 2026-10-14'ten beri not
     sunucuda (ai-sohbet promptlar.ts); burada yalnız 'led' isteği panele gider. */
  function askHelpFromAI() {
    if (!cfg.helpPrompt) return;
    if (!window.AiSohbet) { showToast(AI_PANEL_YOK, 'warn'); return; }
    AiSohbet.baslat({ istek: 'led', baslik: metin('yardimBaslik', 'LED\'im yanmadı') });
  }

  // ---------- QUIZ ----------
  /* Doğru şık veride DÜZ SAYI olarak durmaz. Eskiden her soruda
     "correct": 0 yazıyordu ve bu dosya tarayıcıya gittiği için F12 açan
     çocuk cevapları okuyabiliyordu. Hedef hile yapmayı imkânsızlaştırmak
     DEĞİL — statik sitede bu mümkün değil, sunucu yok. Hedef KAZARA
     görmeyi engellemek: merakla geliştirici konsolunu açan çocuk cevabı
     istemeden görmesin. O yüzden kriptografik hash değil, kısa ve
     bağımlılıksız FNV-1a yeterli (SubtleCrypto file:// altında her
     tarayıcıda güvenli bağlam saymıyor; bu her yerde çalışır).

     Bakım: cevap artık insan tarafından okunamıyor. Bir soruyu
     güncellerken doğru şıkkı görmek için tools/quiz-answers.mjs --show
     kullanılır — hash'ten geri çözer. Cevap TEK temsilde kalır (hash),
     yani ayrışacak ikinci bir kopya yok. */
  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  }

  function optionHash(qIndex, optionText) {
    return fnv1a(cfg.quizStorageKey + '|' + qIndex + '|' + optionText);
  }

  /* Eski "correct" alanı hâlâ desteklenir — veri dosyası dönüştürülmemiş
     olsa da sınav çalışmaya devam etsin diye. */
  function isCorrectOption(q, qIndex, optIndex) {
    if (q.answer) return optionHash(qIndex, q.options[optIndex]) === q.answer;
    return optIndex === q.correct;
  }


  function renderQuiz() {
    state.quizIndex = 0;
    const alreadyPassed = Store.get(cfg.quizStorageKey) === '1';
    state.quizPassed = alreadyPassed;
    if (alreadyPassed) refreshGates();
    const questions = cfg.quizQuestions;
    const area = document.getElementById('interactiveArea');
    area.innerHTML = `
      <div class="quiz-box quiz-sinav">
        <div class="quiz-head"><strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-clipboard"/></svg>Mini Sınav</strong><span id="quizCounter">Soru 1 / ${questions.length}</span></div>
        ${alreadyPassed ? `<div class="callout green" style="margin-top:8px;"><svg class="icon callout-icon"><use href="#icon-medal"/></svg><span><strong>Bu sınavı zaten tamamladın!</strong> Sorular arasında serbestçe gezinebilirsin, tekrar cevaplamana gerek yok.</span></div>` : ''}
        <div class="quiz-progress"><div class="quiz-progress-fill" id="quizProgressFill" style="width:${alreadyPassed ? 100 : 0}%;"></div></div>
        <div id="quizBody"></div>
      </div>`;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    state.quizAwaitNext = false;
    const questions = cfg.quizQuestions;
    const q = questions[state.quizIndex];
    const body = document.getElementById('quizBody');
    const alreadyPassed = Store.get(cfg.quizStorageKey) === '1';

    if (alreadyPassed) {
      body.innerHTML = `
        <div class="quiz-question">${q.q}</div>
        ${q.options.map((opt, i) => `<div class="quiz-option${isCorrectOption(q, state.quizIndex, i) ? ' correct' : ''}" style="pointer-events:none;">${String.fromCharCode(65 + i)}) ${opt}</div>`).join('')}
        ${q.hint ? `<div class="callout green" style="margin-top:10px;"><svg class="icon callout-icon"><use href="#icon-brain"/></svg><span><strong>Çözüm Açıklaması:</strong> ${q.hint}</span></div>` : ''}
        <div style="display:flex; gap:8px; margin-top:14px;">
          <button class="ai-prompt-btn" ${state.quizIndex === 0 ? 'disabled' : ''} onclick="LessonEngine.quizPrev()">◀ Önceki Soru</button>
          <button class="ai-prompt-btn" ${state.quizIndex === questions.length - 1 ? 'disabled' : ''} onclick="LessonEngine.quizNext()">Sonraki Soru ▶</button>
        </div>`;
      document.getElementById('quizCounter').textContent = `Soru ${state.quizIndex + 1} / ${questions.length}`;
      return;
    }

    body.innerHTML = `
      <div class="quiz-question">${q.q}</div>
      ${/* ŞIK = <button>, <div onclick> DEĞİL: div'e Tab ile ulaşılmıyordu,
            yani klavyeyle çalışan (ya da ekran okuyucu kullanan) çocuk mini
            sınavı hiç çözemiyordu. Aynı hata "tıkla-öğren" satırlarında
            elle düzeltilmişti (role+tabindex+keydown); burada doğru öğe
            zaten var, onu kullanmak yeterli — Enter ve Boşluk kendiliğinden
            çalışıyor. Görünüm styles.css'te birebir korundu. */''}
      ${q.options.map((opt, i) => `<button type="button" class="quiz-option" onclick="LessonEngine.answerQuiz(this, ${i})">${String.fromCharCode(65 + i)}) ${opt}</button>`).join('')}
      ${/* İPUCU = cevabı değil YOLU verir (Arda 2026-09-29: "cevap bu demek
            yerine yolu vereceksin"). Kapalı durur, isteyen açar; yanlış
            cevapta kendiliğinden açılır. "hint" ayrı şey: doğru cevaptan
            SONRA gelen çözüm açıklaması. */''}
      ${q.ipucu ? `<details class="quiz-ipucu"><summary><svg class="icon"><use href="#icon-bulb"/></svg><span class="quiz-ipucu-baslik">Takıldın mı? İpucuna bak</span><span class="quiz-ipucu-ac" aria-hidden="true"></span></summary><div class="quiz-ipucu-body">${q.ipucu}</div></details>` : ''}
    `;
    document.getElementById('quizCounter').textContent = `Soru ${state.quizIndex + 1} / ${questions.length}`;
  }

  function quizNext() { state.quizIndex++; renderQuizQuestion(); }
  function quizPrev() { state.quizIndex--; renderQuizQuestion(); }

  function answerQuiz(el, idx) {
    const questions = cfg.quizQuestions;
    const q = questions[state.quizIndex];
    const options = el.parentElement.querySelectorAll('.quiz-option');

    if (isCorrectOption(q, state.quizIndex, idx)) {
      options.forEach(o => o.style.pointerEvents = 'none');
      el.classList.add('correct');
      document.getElementById('quizProgressFill').style.width = ((state.quizIndex + 1) / questions.length * 100) + '%';
      if (q.hint) {
        const hint = document.createElement('div');
        hint.className = 'callout green';
        hint.innerHTML = '<svg class="icon callout-icon"><use href="#icon-brain"/></svg><span><strong>Çözüm Açıklaması:</strong> ' + q.hint + '</span>';
        el.parentElement.appendChild(hint);
      }
      if (state.quizIndex < questions.length - 1) {
        /* "Sonraki Soru" düğmesi yok: İleri sonraki soruya geçirir.
           Arda (2026-09-23): "ben bile sonraki soruya basmadan ileriye
           basıyorum" — çocuğun eli zaten İleri'de. */
        state.quizAwaitNext = true;
        const next = document.createElement('div');
        next.className = 'quiz-next-hint';
        next.style.marginTop = '14px';
        next.style.fontWeight = '600';
        next.textContent = "Sonraki soru için İleri'ye bas ▶";
        el.parentElement.appendChild(next);

        if (window.FX) {
          FX.correct(el);
          FX.awardOnce(cfg.xpPrefix + '_quiz_' + state.quizIndex, 20, 'XP', el);
          const s = FX.streakHit();
          showToast(s >= 3 ? `🔥 ${s} doğru üst üste! Efsanesin!` : (s === 2 ? "Arka arkaya doğru! 🔥" : "Doğru!"));
          if (s >= 3) FX.burst(el, { count: 22, power: 200, emojis: ['🔥', '⭐', '✨'] });
        } else {
          showToast("Doğru!");
        }
      } else {
        state.quizPassed = true;
        Store.set(cfg.quizStorageKey, '1');
        const done = document.createElement('div');
        done.className = 'callout green';
        done.innerHTML = '<svg class="icon callout-icon"><use href="#icon-medal"/></svg><span><strong>Tüm soruları doğru cevapladın!</strong> Şimdi İleri butonuyla sonraki adıma geçebilirsin.</span>';
        el.parentElement.appendChild(done);
        showToast("Tebrikler! Mini Sınavı Tamamladın.");

        if (window.FX) {
          FX.correct(el);
          FX.awardOnce(cfg.xpPrefix + '_quiz_' + state.quizIndex, 20, 'XP', el);
          FX.streakHit();
          FX.awardOnce(cfg.xpPrefix + '_quiz_done', 50, 'XP bonus', done);
          FX.celebrate({
            emoji: '🧠',
            title: 'Mini Sınav Tamam!',
            sub: cfg.quizCelebrateSub || '6 sorunun hepsini doğru bildin. Rozet çok yakın!',
            confetti: 120,
            duration: 3000
          });
        }
        refreshGates();
        if (typeof cfg.onReadyGlowChange === 'function') cfg.onReadyGlowChange();
      }
    } else {
      el.classList.add('wrong');
      setTimeout(() => el.classList.remove('wrong'), 600);
      const ipucu = el.parentElement.querySelector('.quiz-ipucu');
      if (ipucu) ipucu.open = true;
      showToast("Tekrar Dene! Doğru cevabı bulana kadar devam et.", 'warn');
      if (window.FX) FX.wrong(el);
    }
  }

  // ---------- ADIM NAVİGASYONU VE KİLİTLER ----------
  /* cfg.gates: { adimNo: fn } — fn true dönerse kapı açık, string
     dönerse kapı kapalı ve o metin öğrenciye gösterilir. Kapı "o
     adımdan İLERİ çıkışı" korur (ör. 7 = sınav geçilmeden 8'e geçilmez). */
  function gateFor(step) {
    const gate = cfg.gates && cfg.gates[step];
    if (!gate) return null;
    if (window.Yonetici && Yonetici.aktif('kilit')) return null;   // yonetici.js
    if (state.devamSiniri && step < state.devamSiniri) return null; // bu kapıyı daha önce geçti (devam_v1)
    const res = gate();
    if (res === true || res == null) return null;
    return typeof res === 'string' ? res : 'Bu adımı tamamlamadan ilerleyemezsin.';
  }

  /* Şu anda ileri gidilebilecek en yüksek adım: 1'den başlar, ilk
     kapalı kapıda durur. Adım noktalarının "kilitli" görünmesi için de
     kullanılır — öğrenci nereye kadar gidebileceğini görür. */
  function maxAllowedStep() {
    for (let s = 1; s < cfg.totalSteps; s++) {
      if (gateFor(s)) return s;
    }
    return cfg.totalSteps;
  }

  function navigate(target) {
    target = Math.max(1, Math.min(cfg.totalSteps, target));
    if (target === state.currentStep) return false;

    // İleri giderken aradaki HER kapı kontrol edilir. Tek adım da,
    // nokta ile 8 adım atlama da aynı kontrolden geçer.
    if (target > state.currentStep) {
      for (let s = state.currentStep; s < target; s++) {
        const msg = gateFor(s);
        if (msg) { blockStep(msg, s); return false; }
      }
    }
    applyStep(target);
    return true;
  }

  function changeStep(direction) {
    // Doğru cevaplanmış bir sorudayken İleri adımı değil soruyu ilerletir.
    if (direction === 1 && state.quizAwaitNext && document.getElementById('quizBody')) {
      quizNext();
      return true;
    }
    /* Arda (2026-09-28): "her ders sonunda 9. adıma geldiğinde tekrar
       ileri tuşuna basınca bir sonraki derse geçsin." Son adıma ancak
       bütün kapılardan geçilerek gelinir ve rozet orada kazanılır, yani
       burada ayrıca kapı sorulmaz. Hedef ders verisinden (cfg.nextLesson);
       yoksa İleri eskisi gibi hiçbir şey yapmaz. */
    if (direction === 1 && state.currentStep === cfg.totalSteps && cfg.nextLesson) {
      sonrakiDerseGec();
      return true;
    }
    return navigate(state.currentStep + direction);
  }

  function sonrakiDerseGec() {
    const hedef = cfg.nextLesson.href;
    let gitti = false;
    const git = function () { if (gitti) return; gitti = true; window.location.href = hedef; };
    if (window.Hareket && Hareket.aktif) Hareket.cikis(git);
    else git();
  }

  /* Son adımda İleri'nin nereye gittiği düğmenin kendisinde de yazsın
     (ekran okuyucu + fareyle üstüne gelen çocuk). Metin "İleri" kalıyor:
     320px'te çubuk genişlemesin. */
  function paintNextBtn() {
    const btn = document.getElementById('nextBtn');
    if (!btn) return;
    const son = !!cfg.nextLesson && state.currentStep === cfg.totalSteps;
    btn.classList.toggle('is-sonraki-ders', son);
    if (son) {
      btn.setAttribute('aria-label', cfg.nextLesson.label);
      btn.title = cfg.nextLesson.label;
    } else {
      btn.removeAttribute('aria-label');
      btn.removeAttribute('title');
    }
  }

  function paintStepHeader() {
    const data = cfg.stepsData && cfg.stepsData[state.currentStep - 1];
    if (!data) return;
    const titleEl = document.getElementById('stepTitle');
    const descEl = document.getElementById('stepDescription');
    const indEl = document.getElementById('stepIndicator');
    const fillEl = document.getElementById('lessonProgressFill');
    if (titleEl) titleEl.innerText = data.title;
    if (descEl) descEl.innerHTML = (typeof data.desc === 'function') ? data.desc() : data.desc;
    if (indEl) indEl.innerText = state.currentStep + ' / ' + cfg.totalSteps;
    if (fillEl) fillEl.style.width = (state.currentStep / cfg.totalSteps * 100) + '%';
  }

  function paintDots() {
    document.body.dataset.adim = String(state.currentStep);   // açılışta da (applyStep çağrılmadan)
    /* Bu oturumda 3. adıma (kablo) bir kez gelindiyse geri dönünce de laptop kalır
       (eski istek: "takılıyken 1. adıma dönünce de gelsin"); yalnız SAYFA AÇILIŞI
       1–2. adımdaysa kart tek başına (2026-10-05: "ilk açılırken 1. adımda laptop var"). */
    if (state.currentStep >= 3) document.body.dataset.kabloGoruldu = '1';
    /* Laptop ekranı (IDE birliği, 2026-10-26): Arduino IDE'yi kuran derste (veride ideKurulumAdimi) o adıma
       kadar tarayıcı + masaüstü, sonra IDE; öbür derslerde açılıştan IDE. Kurulan IDE geri dönünce de kalır
       (kabloGoruldu gibi). Okuyanlar: styles.css (2B), kart-sahne3b.js (3B). */
    if (!cfg.ideKurulumAdimi || state.currentStep >= cfg.ideKurulumAdimi) document.body.dataset.ideKuruldu = '1';
    const allowed = maxAllowedStep();
    document.querySelectorAll('#stepDots .step-dot').forEach(function (dot) {
      const step = parseInt(dot.dataset.dot, 10) || 0;
      const locked = step > allowed;
      dot.classList.toggle('active', step === state.currentStep);
      dot.classList.toggle('done', step < state.currentStep);
      dot.classList.toggle('locked', locked);
      // Kilitli nokta aria-disabled DEĞİL: buton gerçekten çalışıyor,
      // basınca "neden geçemiyorsun" mesajını veriyor. disabled demek
      // hem ekran okuyucuya hem otomasyona yanlış bilgi olurdu; durumu
      // etikette söylüyoruz.
      dot.removeAttribute('aria-disabled');
      dot.setAttribute('aria-label', 'Adım ' + step + (locked ? ' — henüz kilitli' : ''));
      if (step === state.currentStep) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    paintNextBtn();
    if (window.Hareket) Hareket.rayGit();
  }

  function applyStep(target) {
    state.quizAwaitNext = false;
    const prev = state.currentStep;
    state.currentStep = target;
    // Sahneler (3B kart, düz çizim) adıma göre ne göstereceğini buradan okur:
    // ör. laptop + kablo 1–2. adımda görünmez (kablo kaydı olsa bile).
    document.body.dataset.adim = String(target);

    const stepContentEl = document.querySelector('.step-content');
    const hareketli = !!(window.Hareket && Hareket.aktif);
    // Hareket katmanı açıksa giriş onun işi; CSS animasyonu ikinci kez oynamasın.
    if (stepContentEl && !hareketli) {
      stepContentEl.classList.remove('step-enter');
      void stepContentEl.offsetWidth;
      stepContentEl.classList.add('step-enter');
    }

    paintStepHeader();
    paintDots();
    paintAiSection();
    devamYaz(target);

    // --- DOPAMİN: adım geçişi ödülü ---
    if (window.FX && target !== prev) {
      FX.sound(target > prev ? 'step' : 'back');
      FX.vibrate(14);
      const activeDot = document.querySelector('#stepDots .step-dot.active');
      if (activeDot) FX.hit(activeDot);
      if (target > prev) {
        // Her adım İLK KEZ tamamlandığında XP; ileri-geri gidip puan
        // biriktirmek mümkün olmasın diye awardOnce.
        const anchorEl = activeDot || document.getElementById('lessonProgressFill');
        FX.awardOnce(cfg.xpPrefix + '_step_' + target, 10, 'XP', anchorEl);
        if (activeDot) FX.burst(activeDot, { count: 8, power: 90, emojis: ['✨'] });
      }
    }

    // Derse özgü DOM (simülasyon kutusu, video sarmalayıcı, hotspot'lar,
    // interaktif alanın yeniden çizimi) ilgili ders dosyasında kalır.
    if (typeof cfg.onStepChange === 'function') cfg.onStepChange(target, prev);
    if (typeof cfg.onReadyGlowChange === 'function') cfg.onReadyGlowChange();
    // Yol gösterme (odak.js): ders DOM'u çizildikten SONRA — neyin
    // görüneceğine ve neyin parlayacağına çizilmiş içerik üstünden bakar.
    if (window.Odak) Odak.adim(target, cfg.odak);

    // İçerik ANINDA yerinde; hareket yalnızca görünümü canlandırır.
    if (hareketli) Hareket.adim(stepContentEl, target > prev ? 1 : -1);
  }

  /* Adım noktaları klavyeyle de çalışır (Enter/Space) — eskiden düz
     <span> oldukları için klavye kullanıcısı için tamamen erişilemezdi. */
  function bindDots() {
    document.querySelectorAll('#stepDots .step-dot').forEach(function (dot) {
      if (dot.dataset.bound) return;
      dot.dataset.bound = '1';
      const go = function () {
        const target = parseInt(dot.dataset.dot, 10);
        if (!Number.isFinite(target)) return;
        navigate(target);
      };
      dot.addEventListener('click', go);
      dot.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });
  }

  /* init()'ten sonra çağrılır: ilk adımı boyar, noktaları bağlar ve
     derse "1. adımdasın" der (renderStepContent buradan tetiklenir). */
  function start() {
    bindDots();
    if (window.Hareket) Hareket.rayKur();
    paintStepHeader();
    paintDots();
    paintAiSection();
    if (typeof cfg.onStepChange === 'function') cfg.onStepChange(state.currentStep, 0);
    if (typeof cfg.onReadyGlowChange === 'function') cfg.onReadyGlowChange();
    if (window.Odak) Odak.adim(state.currentStep, cfg.odak);
    devamEt();
  }

  /* Kilit durumu ders içinde değişince (malzeme onaylandı, video bitti,
     sınav geçildi) noktaların kilit görünümü tazelensin. */
  function refreshGates() { paintDots(); if (window.Odak) Odak.tazele(); }

  // ---------- ADIM GEÇİŞİ ENGELİ ----------
  /* Kapı kapalı: mesajı göster, sonra DERSE HABER VER.
     Arda: "3. adımda usb takmadan geçmeye çalışınca oto scroll kabloyu
     tak kısmına gitsin." Toast ekranın üstünde çıkıyor, çocuğun yapması
     gereken şey sayfanın altında kalabiliyor — ne yapacağını okuyor ama
     nereye bakacağını bilmiyor. Motor sayfanın neresinde ne olduğunu
     bilmez, o yüzden götürme işini derse bırakıyor: cfg.onBlocked. */
  function blockStep(msg, step) {
    showToast(msg, 'warn');
    if (window.FX) {
      FX.sound('warn');
      FX.vibrate([16, 40, 16]);
      FX.shake(document.getElementById('nextBtn'));
    }
    if (typeof cfg.onBlocked === 'function') {
      try { cfg.onBlocked(step == null ? state.currentStep : step, msg); } catch (e) {}
    }
    // Ders götürmek istediği yer henüz sırası gelmediği için gizliyse
    // (odak.js), çocuk sıradaki parlayan işe götürülür.
    if (window.Odak) Odak.goster();
  }

  return {
    init, start,
    navigate, changeStep, refreshGates, maxAllowedStep,
    copyText, copyWithToast, lessonCode,
    showToast,
    openModal, closeModal,
    burstConfetti,
    initAccordions,
    renderMaterials, materialsReady,
    pinMapHtml, togglePinMap, pinBuyut,
    clickToLearnHtml, selectCtlLine, kodEtkisi, kadranAci, merakSahneHtml, merakSahneKur, hataCevir, copyUserCode, lessonCode,
    toggleAiPrompts, copyPrompt,
    ledCheckHtml, ledCheck, restoreLedCheck, askHelpFromAI,
    paintAiSection,
    renderQuiz, renderQuizQuestion, answerQuiz, quizNext, quizPrev,
    blockStep,
    /* Dersin yardım notu ve adıma özel not. 2026-10-14'ten beri AI'ya giden metni
       sunucu kendi kopyasından kurar (tools/ai-promptlar.mjs veriden üretir);
       bunlar teşhis ve testler için duruyor. `stepHelp` bugün hiçbir derste yok. */
    get helpPrompt() { return cfg.helpPrompt || ''; },
    get stepHelp() {
      var d = cfg.stepsData && cfg.stepsData[state.currentStep - 1];
      return (d && d.aiHelp) || '';
    },
    get step() { return state.currentStep; },
    /* Robot yardımcı kademe 4: ders sonu sınav pratiği. Yalnız sınav
       GEÇİLDİKTEN sonra açılır — pratik, sınavın yerine geçmez; ödül vermez. */
    get quizPratik() {
      if (!cfg || !cfg.quizQuestions || Store.get(cfg.quizStorageKey) !== '1') return null;
      return {
        sayi: cfg.quizQuestions.length,
        soru: function (i) { var q = cfg.quizQuestions[i]; return q ? { q: q.q, options: q.options.slice(), hint: q.hint || '' } : null; },
        dogruMu: function (i, j) { var q = cfg.quizQuestions[i]; return !!q && isCorrectOption(q, i, j); }
      };
    },
    /* Şu anki adımdan sonrakinin kapısı kapalıysa o kapının cümlesi (robot
       kademe 3 "takılınca tek cümle yol"). Cevap değil, ne yapılacağı. */
    get kapiMesaji() { return cfg ? gateFor(state.currentStep + 1) : null; },
    get nextLesson() { return cfg.nextLesson || null; },
    get totalSteps() { return cfg.totalSteps; },
    get quizPassed() { return state.quizPassed; },
    get ledCheckAnswer() { return state.ledCheckAnswer; },
    get materialsReadyFlag() { return state.materialsReadyFlag; },
  };
})();
