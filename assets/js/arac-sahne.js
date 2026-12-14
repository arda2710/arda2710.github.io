/* ============================================================
   ARAÇ SAHNESİ (AracSahne) — robot derslerinin (8.1, 8.2, 9.1) araç kurulum sahnesi
   ============================================================
   Robot ortak altyapısı (plan 2026-10-19 §1.1, §4.4; talimat R3 §3). Görünüm Blender'ın önceden işlenmiş katmanları: aynı
   kameradan taban görseli + parça başına saydam katman (window.AracSahneleri[ad]: blender/arac-sahne.py üretir, elle
   yazılmaz; dosyada ders adı geçmez). Kadraj SABİT (Arda 2026-10-24, 6.1: "kamera kayması yok"): adımın ayrıntısı
   sahnenin köşesindeki yakın çekim kutusunda, AYNI katmanların kırpımı (Kurallar: öğretici görsel asıl sahnenin kırpılmışı;
   yeni render değil). Yaklaşmayı Arda isterse kutu verisi hazır (yakinlar).

   WD (wiring-diagram.js) ile AYNI arayüz ve AYNI rehber: Rehber.kur (rehber.js; rehber mantığı burada YAZILMAZ). Kimlikler
   rehberin ve parçaların WD kimlikleri (#wd-guide, #wd-done, #wd-part-<parca>, #wd-ring-<ad> …): ders-sira ve testler iki
   sahneyi aynı yoldan sürer. #wd-stage ve #wd-svg YOK: sahne3b.js 3B'ye o kimliklerle bağlanır (araç sayfası sahne3b.js
   yüklemez; aracın 3B'si ayrı iş, arac3b.js). Canlı durum yok (tekerlek dönmez, LED yanmaz), sürükle-bırak yok (ekran
   gösterir, çocuk masada takar ve "Taktım" / "Çıkardım" / "Sıktım" / "Koydum" der). Ses: WD'nin aynı gezinme sesi ve
   kutlamada ödül sesi; beyanlar sessiz.

   Veri (AracSahneleri[ad]): goruntu [en, boy] (px), taban (resim), katmanlar { parca: resim }, halkalar { ad: [x, y, cap] }
   (0..1; cap = halka çapı / görüntü eni), yakinlar { ad: [x, y, en, boy] } (0..1 kırpım kutusu), durumlar { ad: [parca …] }
   (kurulum başında görünen katmanlar), adimlar [{ ad, part, chip, ring, dugme, usb, yakin, gizle, hint, checkpoint }]
   (kılavuzun montaj sırası). Görünürlük açık kurala bağlı: başlangıçta durumlar[baslangic]; seçili adım i'ye gelince
   (i ≤ adım) part görünür, gizle hayalet olur; başka hiçbir katman görünmez (seçilmeyen adımın parçası "önceden yapılmış"
   sayılmaz). İsteğe bağlı cipYerleri { çip: { katman: [x, y] } } (9.1; 0..1, çipin sol-orta noktası): metin dersten
   (mount'un cipler'i); çip o an görünen ilk katmanının yerinde, hiçbiri görünmüyorsa gizli. İsteğe bağlı breadboardYuz araç 3B'sinindir; bu 2B sahne okumaz.

   Yüklenirken YALNIZ window.AracSahne tanımlanır; sayfada rehber.js'ten SONRA gelir (tests/test-ders-butunluk.mjs).
   Sözleşme: tests/test-sahne-sozlesme.mjs (WD ile aynı arayüz, kimlikler ve rehber davranışı; sentetik sahneyle).
   ============================================================ */
(function (global) {
  'use strict';

  function kacis(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function yuzde(v) { return +(v * 100).toFixed(4) + '%'; }
  function duzMetin(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }

  /* mount({ container, sahne, sahneAdi, baslangic, kurulacak, guide, partInfo, emptyTitle, emptyHint, emptyNote, doneText,
             doneCheck, gucYok, devreTamam, durum, onBeyan, onStepChange, cipler })
     → { element, setStep, next, step, stepCount, isBuilt, setGuideVisible, setPlugged, setCodeUploaded, destroy } (WD'ninki) */
  function mount(o) {
    var container = o.container;
    if (!global.Rehber) {
      if (global.console) console.error('AracSahne: rehber.js yüklenmemiş (sayfada arac-sahne.js\'ten önce gelmeli)');
      return null;
    }
    var S = o.sahne;
    if (!S || typeof S !== 'object' || !Array.isArray(S.goruntu) || !Array.isArray(S.adimlar)) {
      if (global.console) console.error('AracSahne: sahne yok (' + o.sahneAdi + ')');
      return null;
    }
    var EN = S.goruntu[0], BOY = S.goruntu[1];
    var katmanlar = S.katmanlar || {}, halkalar = S.halkalar || {}, yakinlar = S.yakinlar || {};
    /* Ders yalnız seçer: kurulacak (adım adları; sıra kütüphanedeki gibi), baslangic (durum adı). */
    var kurulacak = (Array.isArray(o.kurulacak) && o.kurulacak.length) ? o.kurulacak : null;
    var ADIMLAR = S.adimlar.filter(function (a) { return !kurulacak || kurulacak.indexOf(a.ad) !== -1; });
    var bas = ((S.durumlar || {})[o.baslangic]) || [];
    var guide = o.guide || [];
    var onChange = o.onStepChange || null;
    /* Rehber metinleri dersin verisinden (robot dersleri hepsini yazar: tests/test-ders-butunluk.mjs); WD'nin LED'e özgü
       varsayılanları burada yok. */
    var metin = {
      bosBaslik: o.emptyTitle || '', bosIpucu: o.emptyHint || '',
      bosNot: (o.emptyNote !== undefined) ? o.emptyNote : '',
      devreTamam: o.devreTamam || 'Bağlantılar tamam!', bitis: o.doneText || '', bitisKontrol: o.doneCheck || ''
    };
    /* Çipler (9.1): yalnız sahnede yeri olanlar; yeri olmayan tek konsol hatası. */
    var cipYerleri = S.cipYerleri || {};
    var cipler = Object.keys(o.cipler || {}).filter(function (k) {
      if (cipYerleri[k]) return true;
      if (global.console) console.error('AracSahne: çip yeri yok (' + k + ')');
      return false;
    });
    function gucYokMetni() { return o.gucYok || (global.UsbLink ? global.UsbLink.noPowerMessage() : ''); }

    var root = document.createElement('div');
    root.className = 'wd-root as-root';
    root.tabIndex = 0;
    root.innerHTML =
      '<div class="wd-stage-wrap as-stage-wrap">' +
        /* Sahne resmin oranını korur: kabın en ve boyuna sığan en büyük kutu (kap container-type: size; arac-sahne.css). */
        '<div class="as-stage" id="as-stage" role="img" aria-label="' + kacis(['Aracın kurulum sahnesi'].concat(cipler.map(function (k) { return o.cipler[k]; })).join('; ')) + '" style="aspect-ratio: ' + EN + ' / ' + BOY +
          '; width: min(100cqw, calc(100cqh * ' + EN + ' / ' + BOY + '))">' +
          '<img class="as-taban" src="' + kacis(S.taban) + '" alt="" draggable="false">' +
          Object.keys(katmanlar).map(function (p) {
            return '<img class="as-katman wd-part" id="wd-part-' + kacis(p) + '" data-part="' + kacis(p) + '" src="' + kacis(katmanlar[p]) +
              '" alt="" draggable="false">';
          }).join('') +
          Object.keys(halkalar).map(function (h) {
            var r = halkalar[h];
            return '<span class="as-halka" id="wd-ring-' + kacis(h) + '" style="left:' + yuzde(r[0]) + '; top:' + yuzde(r[1]) + '; width:' + yuzde(r[2]) + '"></span>';
          }).join('') +
          cipler.map(function (k) {
            return '<span class="as-cip" id="as-cip-' + kacis(k) + '" data-cip="' + kacis(k) + '">' + kacis(o.cipler[k]) + '</span>';
          }).join('') +
        '</div>' +
        /* Adımın yakın çekimi: aynı katmanların kırpımı; sahnenin içinde mutlak (.wd-adim3-panel'in konum dili), yer çalmaz. */
        '<div class="as-yakin" id="as-yakin" hidden aria-hidden="true"><div class="as-yakin-ic"></div></div>' +
        '<div class="wd-adim3-panel" id="wd-adim3-panel" hidden></div>' +
      '</div>' +
      global.Rehber.kartHtml() + global.Rehber.altHtml(o.durum || '✓ Bağlantılar tamam!');

    container.innerHTML = '';
    container.appendChild(root);

    var stage = root.querySelector('#as-stage');
    var yakin = root.querySelector('#as-yakin'), yakinIc = yakin.querySelector('.as-yakin-ic');
    var ilerleme = root.querySelector('#wd-ilerleme');
    var status = root.querySelector('#wd-status');
    var btnPrev = root.querySelector('#wd-prev');
    var btnNext = root.querySelector('#wd-next');
    var btnDone = root.querySelector('#wd-done');

    var current = -2;          // -2: henüz boyanmadı (WD ile aynı: -1 boş tezgah geçerli bir durum)
    var plugged = true;        // bilgisayar kablosu takılı mı (ders-sira setPlugged; "Çıkardım" keser)
    var codeUploaded = false;  // yalnız saklanır: kurulum sahnesinde canlı durum yok

    function fx(ad) { if (global.FX && global.FX.sound) { try { global.FX.sound(ad); } catch (e) {} } }

    /* Bilgisayar kablosu katmanı (sahnede 'usb' adlı katman varsa) kablonun hâlini gösterir. Ders 8.1 talimatı (task-6-talimat-8-1.md
       §4.4 a): 'usb' YALNIZ kurulum bir kez bitmişken ve kablo takılıyken görünür. Araçta kart masadan araca geçer, tek 'usb' katmanı
       iki yerde olamaz: başlangıçta takılı kablo durumun kendi katmanıdır (8.1'de usb-masa; güç adımı gizler). Adım 3'e takılı
       USB'yle girilince (UsbLink açılışta izinli portu bağlı sayar) kablo araç kutudaymış gibi çizilmez. 8.2/9.1'de fark yok
       (kurulum başında USB çıkarılır). */
    function usbKatmani() {
      var u = root.querySelector('#wd-part-usb');
      if (u) u.classList.toggle('is-ghost', !(plugged && R.kuruldu()));
    }

    function cipleriYerlestir() {
      cipler.forEach(function (k) {
        var e = root.querySelector('#as-cip-' + k), yerler = cipYerleri[k];
        var kat = Object.keys(yerler).filter(function (p) { var x = root.querySelector('#wd-part-' + p); return x && !x.classList.contains('is-ghost'); })[0];
        e.hidden = !kat;
        if (kat) { e.style.left = yuzde(yerler[kat][0]); e.style.top = yuzde(yerler[kat][1]); }
      });
    }

    /* Robot kurulumu hep devam modunda ("Çıkardım"la başlar): güç uyarısı ancak kurulum bitmişken, rehber kartının kontrol
       satırında (WD tazeleCanli kalıbı); değilse kart o anki parçayı anlatır. */
    function tazeleCanli() {
      usbKatmani();   // rehber "Koydum"la bitince kurulum bitmiş sayılır: usb katmanı o anki kabloya göre (§4.4 a)
      var done = current === ADIMLAR.length - 1;
      var uyar = done && !plugged && R.kuruldu();
      if (guide.length) {
        if (uyar) R.uyariYaz(gucYokMetni());
        else R.boya();
      }
    }

    /* Yakın çekim: adımın yakin'i varsa kutu açılır, içine taban + o an görünen katmanların kopyası, kırpım kutusu kutuyu
       doldurur (scale(1/en, 1/boy) translate(-x, -y)). Kutu aktif halkanın karşı yarısında: halkayı örtmez, sahne kıpırdamaz. */
    function yakinGoster(aktif) {
      var k = aktif && aktif.yakin ? yakinlar[aktif.yakin] : null;
      if (!k) {
        yakin.hidden = true;
        yakin.removeAttribute('data-yakin');
        yakinIc.innerHTML = '';
        yakinIc.style.transform = '';
        return;
      }
      var html = '<img class="as-taban" src="' + kacis(S.taban) + '" alt="" draggable="false">';
      Array.prototype.forEach.call(stage.querySelectorAll('.as-katman:not(.is-ghost)'), function (e) {
        html += '<img class="as-katman" src="' + kacis(e.getAttribute('src')) + '" alt="" draggable="false">';
      });
      yakinIc.innerHTML = html;
      yakinIc.style.transform = 'scale(' + (1 / k[2]) + ', ' + (1 / k[3]) + ') translate(' + yuzde(-k[0]) + ', ' + yuzde(-k[1]) + ')';
      yakin.setAttribute('data-yakin', aktif.yakin);
      var h = aktif.ring && halkalar[aktif.ring];
      yakin.classList.toggle('is-sol', !!h && h[0] >= 0.5);
      yakin.hidden = false;
    }

    function celebrate() {
      if (!global.FX) return;
      var son = ADIMLAR[ADIMLAR.length - 1], adlar = son ? [].concat(son.part || []) : [], hedef = null;
      for (var i = adlar.length - 1; i >= 0 && !hedef; i--) hedef = root.querySelector('#wd-part-' + adlar[i]);
      hedef = hedef || stage;
      try {
        global.FX.sound('unlock');
        global.FX.burst(hedef, { count: 18, power: 150, color: '#FF6A5E' });
        global.FX.float(hedef, duzMetin(metin.devreTamam) || 'Bağlantılar tamam!', 'good');
      } catch (e) {}
    }

    /* Rehber: WD ile aynı durum makinesi (rehber.js). Eski ipucu kutusu yok (bosIpucu, notlariGizle boş). */
    var R = global.Rehber.kur({
      kok: root,
      rehber: guide,
      parcaBilgi: o.partInfo || null,
      adimSayisi: function () { return ADIMLAR.length; },
      adim: function (i) { return ADIMLAR[i]; },
      simdiki: function () { return current; },
      git: function (i, kullanici) { setStep(i, kullanici); },
      gucKes: function (a) {
        plugged = false;
        root.classList.add('is-unplugged');
        usbKatmani();
        if (typeof o.onBeyan === 'function') o.onBeyan(a);
      },
      canliTazele: tazeleCanli,
      kutla: celebrate,
      degisti: onChange,
      bosIpucu: function () {},
      notlariGizle: function () {},
      devam: true,
      yerli: function (h) { return h; },
      metin: metin
    });

    function setStep(index, kullanici) {
      index = Math.max(-1, Math.min(ADIMLAR.length - 1, index));
      if (index === current) return;
      var ileri = index > current;
      current = index;
      var aktif = (current >= 0) ? ADIMLAR[current] : null;
      var aktifPar = aktif ? [].concat(aktif.part || []) : [];
      var gorunur = {};
      bas.forEach(function (p) { gorunur[p] = true; });
      ADIMLAR.forEach(function (s, i) { if (i <= current) [].concat(s.part || []).forEach(function (p) { gorunur[p] = true; }); });
      ADIMLAR.forEach(function (s, i) { if (i <= current) (s.gizle || []).forEach(function (p) { gorunur[p] = false; }); });
      Array.prototype.forEach.call(stage.querySelectorAll('.as-katman'), function (k) {
        var p = k.getAttribute('data-part'), acik = !!gorunur[p];
        /* Yerleşme CSS'le (wd-place kalıbı); Hareket.tak YOK: katman deliğe girmez. Geri alınan parçada geçici sınıf kalmaz. */
        if (!acik) k.classList.remove('is-placing');
        k.classList.toggle('is-ghost', !acik);
        k.classList.toggle('is-active', aktifPar.indexOf(p) !== -1);
        if (acik && ileri && aktifPar.indexOf(p) !== -1) {
          k.classList.remove('is-placing');
          void k.offsetWidth;
          k.classList.add('is-placing');
        }
      });
      usbKatmani();
      cipleriYerlestir();
      Object.keys(halkalar).forEach(function (h) {
        var e = root.querySelector('#wd-ring-' + h);
        if (e) e.classList.toggle('is-on', !!aktif && aktif.ring === h);
      });
      /* Tıklanamaz ilerleme yazısı (WD ile aynı). */
      if (current >= 0) ilerleme.textContent = (current + 1) + '/' + ADIMLAR.length + ' · ' + aktif.chip;
      else if (R.kuruldu()) ilerleme.textContent = '';
      else ilerleme.textContent = ADIMLAR.length ? 'Sıradaki: ' + ADIMLAR[0].chip : '';
      btnDone.textContent = (aktif && aktif.dugme) || 'Taktım';
      yakinGoster(aktif);
      R.boya();

      var done = current === ADIMLAR.length - 1;
      tazeleCanli();
      status.classList.toggle('is-on', done);
      btnPrev.disabled = current <= -1;
      btnNext.disabled = done;
      if (kullanici) fx(ileri ? 'step' : 'back');
      /* Rehber DIŞINDA son adıma varmak kurulumu bitmiş sayar; rehber açıkken son sözü çocuğun beyanı söyler (WD). */
      if (done && !R.acik()) { R.kurulduYap(); usbKatmani(); }
      if (onChange) onChange(current);
    }

    btnPrev.addEventListener('click', function () { setStep(current - 1, true); });
    btnNext.addEventListener('click', function () { setStep(current + 1, true); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { R.durdur(); setStep(current + 1, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { R.durdur(); setStep(current - 1, true); e.preventDefault(); }
    });

    /* Açılışta başlangıç durumu. */
    setStep(-1, false);

    return {
      element: root,
      setStep: function (i) { R.durdur(); setStep(i, false); },
      next: function () { R.durdur(); setStep(current + 1, true); },
      step: function () { return current; },
      stepCount: function () { return ADIMLAR.length; },
      isBuilt: R.kuruldu,
      setGuideVisible: R.gorunur,
      setPlugged: function (v) {
        plugged = !!v;
        root.classList.toggle('is-unplugged', !plugged);
        usbKatmani();
        tazeleCanli();
      },
      setCodeUploaded: function (v) { codeUploaded = !!v; },
      destroy: function () { R.durdur(); container.innerHTML = ''; }
    };
  }

  global.AracSahne = { mount: mount };
})(window);
