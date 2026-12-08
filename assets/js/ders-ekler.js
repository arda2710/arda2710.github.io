/* ============================================================
   DERS EKLERİ — çocuğu nazikçe tutan küçük anlar (plan Aşama 4, 2026-10-05)
   ============================================================
   Bütün ders sayfalarında, motorun (lesson-engine.js) dışından, yalnız
   OKUYARAK çalışır; ders mantığına ve kapılara dokunmaz.
   1. Yakın hedef: adım değişince XP kutusunun altında kısa bir pil:
      "Sv.3'e 40 XP · sonraki adım +10". Hedef uzakta değil, hemen önünde.
   2. (Mola noktası 2026-10-06'da kalktı — Arda: "mola ver sistemi de kalksın".)
   3. Merak kancası: son adımdaki "Sıradaki ders" kartına bir merak
      sorusu ve "ilk adımı şimdi gör (1 dk)" çağrısı eklenir. Soru,
      sıradaki dersin satırında (dersler.js `merak`); son derste yok.
   4. Gerçek mucit fotoğrafı: son adımda "kartında LED yanarken bir
      fotoğraf çek" — küçültülüp YALNIZ bu tarayıcıya, HESAP BAŞINA
      kaydedilir (mucit_foto_v1:<öğrenci>; senkrona gitmez), portalda
      rozetin yanında. Hesap başına: ortak bilgisayarda önceki çocuğun
      fotoğrafı sonrakinde çıkıyordu (2026-10-16).
   Karanlık desen yok: geri sayım, kayıp korkusu, kapatılamayan pencere yok.
   ============================================================ */
(function () {
  'use strict';
  var L = window.LessonEngine;
  if (!L || !document.getElementById('stepTitle')) return;

  /* Ders kimliği ders listesinden (dersler.js): her sayfa yalnız kendi veri
     dosyasını yükler, Dersler.sayfadaki() onu bulur. Dosya başında DEĞİL,
     ilk kullanımda okunur (Dersler'in kuralı: veri dosyası sonra yüklenir;
     betik sırası bir gün değişirse kimlik sessizce adrese ya da boşa
     düşmesin). on(): XP ve fotoğraf öneki (l11…). merak(): son adımdaki
     kart SIRADAKİ dersi tanıtır, merak sorusu da onun satırında. */
  var kimlikBellek = null;
  function kimlik() {
    if (!kimlikBellek && window.Dersler) kimlikBellek = Dersler.sayfadaki();
    return kimlikBellek;
  }
  function on() { var k = kimlik(); return k ? k.on : ''; }
  function merak() { var k = kimlik(), s = k && Dersler.sonraki(k); return (s && s.merak) || ''; }
  /* Fotoğraf çağrısı derse göre (verinin ders.metinler.mucitFoto, plan 2026-10-19 §6.3):
     LED'siz derste "LED yanarken" demesin. Yoksa bugünkü metin. */
  function mucitMetni() {
    var k = kimlik(), v = k && Dersler.veri ? Dersler.veri(k) : null;
    // ders-sira'nın birleşmiş metinleri (robot eklentisinin varsayılanları + veri; talimat §4.2); ders-sira yoksa ham veri.
    var m = (window.DersSira && DersSira.metinler) || (v && v.ders && v.ders.metinler);
    return (m && m.mucitFoto) || 'Kartında LED yanarken bir fotoğraf çek; rozetinin yanında dursun.';
  }

  /* atolyem.js fotoAnahtari ile AYNI anahtar. */
  function fotoAnahtari() {
    var l = window.Learner && Learner.isActive && Learner.isActive() ? Learner.current() : null;
    return 'mucit_foto_v1:' + (l && l.id ? l.id : 'yerel');
  }

  // ---------- 1. Yakın hedef ----------
  var pil = null, pilZaman = null;
  function yakinHedef(adim) {
    if (!window.FX || !FX.xp) return;
    var hud = document.getElementById('fxXpChip');
    if (!hud) return;
    var per = FX.XP_PER_LEVEL || 100, xp = FX.xp(), lv = FX.level();
    var kalan = per - (xp % per);
    // Adım XP'si o adıma VARINCA verilir: gösterilen, bir sonrakinin ödülü.
    var bu = adim < L.totalSteps && !(FX.claimed && FX.claimed(on() + '_step_' + (adim + 1))) ? 10 : 0;
    if (!pil) {
      pil = document.createElement('div');
      pil.className = 'yakin-hedef'; pil.setAttribute('role', 'status');
      document.body.appendChild(pil);
    }
    pil.innerHTML = 'Sv.' + (lv + 1) + '’e <b>' + kalan + ' XP</b>' + (bu ? ' · sonraki adım <b>+' + bu + '</b>' : '');
    var r = hud.getBoundingClientRect();
    pil.style.left = Math.max(8, Math.min(window.innerWidth - 220, r.left)) + 'px';
    pil.style.top = (r.bottom + 6) + 'px';
    pil.classList.remove('is-gorunur'); void pil.offsetWidth; pil.classList.add('is-gorunur');
    clearTimeout(pilZaman);
    pilZaman = setTimeout(function () { pil.classList.remove('is-gorunur'); }, 3200);
  }

  // ---------- 3. Merak kancası + 4. Mucit fotoğrafı (son adım) ----------
  function sonAdim() {
    var alan = document.getElementById('interactiveArea');
    if (!alan) return;
    var ON = on(), MERAK = merak();
    var teaser = alan.querySelector('a.next-teaser');
    if (teaser && MERAK && !alan.querySelector('.merak-kanca')) {
      teaser.insertAdjacentHTML('afterbegin', '<span class="merak-kanca"><img class="fx-ikon" src="assets/img/fx/fx-ampul.webp" alt="" aria-hidden="true" draggable="false"> ' + MERAK + '</span>');
      // Baştaki boşluk: ortak kartta metinden sonra boşluk yok, çağrı metne yapışmasın.
      teaser.insertAdjacentHTML('beforeend', ' <span class="merak-cagri">İlk adımı şimdi gör (1 dk) →</span>');
    }
    // Kimliksiz sayfada fotoğraf 'null'/'' anahtarına yazılmasın.
    if (!ON || alan.querySelector('.mucit-foto')) return;
    var foto = {};
    try { foto = JSON.parse(localStorage.getItem(fotoAnahtari()) || '{}') || {}; } catch (e) {}
    var kutu = document.createElement('div');
    kutu.className = 'mucit-foto';
    kutu.innerHTML = '<div class="mucit-onizleme">' + (foto[ON] ? '<img src="' + foto[ON] + '" alt="Mucit fotoğrafın">' : '<img src="assets/img/fx/fx-yildiz.webp" alt="" class="mucit-bos">') + '</div>' +
      '<div><b>Gerçek mucit fotoğrafı</b><span>' + (foto[ON] ? 'Fotoğrafın rozetinin yanında, Atölyem’de.' : mucitMetni()) +
      '</span><small>Fotoğraf yalnız bu bilgisayarda saklanır.</small>' +
      '<label class="mucit-dugme">' + (foto[ON] ? 'Yeniden çek' : 'Fotoğraf çek') + '<input type="file" accept="image/*" capture="environment" hidden></label></div>';
    alan.appendChild(kutu);
    kutu.querySelector('input').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var oku = new FileReader();
      oku.onload = function () {
        var img = new Image();
        img.onload = function () {
          // Küçült: en uzun kenar 240 px, JPEG — localStorage'a sığsın.
          var s = Math.min(1, 240 / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var veri = c.toDataURL('image/jpeg', 0.72);
          try {
            var t = JSON.parse(localStorage.getItem(fotoAnahtari()) || '{}') || {};
            t[ON] = veri; localStorage.setItem(fotoAnahtari(), JSON.stringify(t));
          } catch (e) { if (window.showToast) showToast('Fotoğraf kaydedilemedi (tarayıcı izin vermedi).', 'warn'); return; }
          kutu.remove(); sonAdim();
          if (window.FX) { FX.awardOnce(ON + '_mucit_foto', 15, 'XP', document.querySelector('.mucit-onizleme')); }
          if (window.showToast) showToast('Mucit fotoğrafın rozetinin yanına eklendi!');
        };
        img.src = oku.result;
      };
      oku.readAsDataURL(f);
    });
  }

  // ---------- adım izleme ----------
  var sonAdimNo = 0;
  function bak() {
    var a = L.step;
    if (!a || a === sonAdimNo) return;
    sonAdimNo = a;
    yakinHedef(a);
    if (a === L.totalSteps) setTimeout(sonAdim, 60);
  }
  var alan = document.getElementById('interactiveArea');
  if (alan && window.MutationObserver) new MutationObserver(function () { bak(); if (L.step === L.totalSteps) sonAdim(); }).observe(alan, { childList: true });
  setInterval(bak, 600);
  window.DersEkler = { yakinHedef: yakinHedef, sonAdim: sonAdim };
})();
