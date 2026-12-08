/* ============================================================
   REHBER — devre/araç kurulumunun rehber durum makinesi (tek kaynak)
   ============================================================
   Robot ortak altyapısı (plan 2026-10-19 §1.1, §4.4; talimat R2): wiring-diagram.js'in (WD) rehberi buraya ÇIKARILDI,
   araç sahnesi (arac-sahne.js, AracSahne) aynı rehberi kopyalamadan kullanır ("rehber mantığı kopyalanmaz: rehber.js'e
   çıkarılır, sözleşme testiyle bağlanır"; tests/test-sahne-sozlesme.mjs). Taşıma YALNIZ taşımadır: metin, sıra, sınıf,
   zamanlama değişmedi (tests/test-wiring.mjs "Rehber tek kaynak"; 11 dersin DOM'u ve görüntüsü taşımadan önce ve sonra
   aynı ölçüldü).

   Ne burada: rehber kartının ve alt çubuğun işaretlemesi (kartHtml, altHtml; WD'deki dizenin bayt bayt aynısı), rehberin
   durumu (açık mı, devre bir kez kuruldu mu), kartın boyanması (neden / nereye / kontrol; boş tezgah ve bitiş metni),
   "Adım 3'te görmüştün" katmanı, "Hadi kuralım" / "Taktım" (ya da adımın düğmesi: Çıkardım, Koydum, Sıktım) / rehberden
   çıkış ve düğmenin görünürlüğü.
   Ne sahnede kalır: parçalar, halkalar, ilerleme yazısı, düğme metni, Geri/İleri, canlı durum, kutlama, ses (rehberin sesi
   sahnenin setStep'indeki gezinme sesidir; rehber ses çalmaz).

   Yüklenirken YALNIZ window.Rehber tanımlanır (izle-sahneleri.js kuralı); DOM'a kurulum anında, kök (o.kok) içinde
   kimlikle bakılır: aynı sayfada iki sahne iki ayrı rehber kurar, birbirini bozmaz. Sayfada sahnenin betiğinden ÖNCE gelir
   (wiring-diagram.js, arac-sahne.js; tests/test-ders-butunluk.mjs betik sırası).

   Rehber.kur(o) seçenekleri (sahne verir):
     kok          kimliklerin arandığı kök (#wd-guide-card, #wd-guide, #wd-done, #wd-prev, #wd-next, #wd-adim3-*)
     rehber       adım başına { neden, nereye, kontrol, adim3 } (ders verisinin wiringGuide'ı); boşsa boya() bir şey yapmaz
     parcaBilgi   "Adım 3'te görmüştün" için parça kartı okuyucusu (PartsGallery.get) ya da null
     adimSayisi() adim(i)  simdiki()  git(i, kullanici)   sahnenin adımları ve gezinmesi
     gucKes(a)    usb:false adımının beyanı (Çıkardım): sahne gücü keser, derse haber verir
     canliTazele  kutla  degisti(i)  bosIpucu  notlariGizle   sahnenin işlevleri (degisti null olabilir)
     devam        devam modu (taktim sonunda canlı durum ikinci kez tazelenir: güç uyarısı bitiş notunu ezsin)
     yerli(html)  rehber metnindeki yer kalıplarını ({kolYeri} …) sahnenin cümlesiyle doldurur
     metin        { bosBaslik, bosIpucu, bosNot, devreTamam, bitis, bitisKontrol }
   Dönüş: { acik(), kuruldu(), kurulduYap(), boya(), uyariYaz(html), baslat(), taktim(), durdur(), gorunur(v) }. */
(function (global) {
  'use strict';

  /* Rehber kartı. Adim 3 baglantisi: dugme kartin sag ust kosesinde MUTLAK konumlu, acilan katman da oyle
     (bkz. .wd-adim3-panel; katman sahnenin icinde durur, kartin overflow-y'si onu kirpardi): ikisi de yerlesimden yer
     calmaz, yani acilip kapanirken sahne kipirdamaz - kartin butun tasariminin dayandigi kural. */
  function kartHtml() {
    return '<div class="wd-guide-card" id="wd-guide-card" hidden aria-live="polite">' +
      '  <button type="button" class="wd-adim3-btn" id="wd-adim3-btn" hidden' +
      '          aria-expanded="false" aria-controls="wd-adim3-panel">Adım 3’te görmüştün</button>' +
      '  <p class="wd-guide-neden" id="wd-guide-neden"></p>' +
      '  <p class="wd-guide-nereye" id="wd-guide-nereye"></p>' +
      '  <p class="wd-guide-kontrol" id="wd-guide-kontrol"><span class="wd-guide-kontrol-ok">✓</span> <span id="wd-guide-kontrol-metin"></span></p>' +
      '</div>';
  }

  /* Alt çubuk: ilerleme yazısı ve düğmeler TEK SATIRDA (2026-09-19; alt alta 85 px, yan yana 43 px, kazanılan sahneye).
     ADIM ŞERİDİ KALDIRILDI (Arda, 2026-09-22: "o kısımlara basınca etkileşime giriyor ama ben bunu istemiyorum...
     öğrenciler direkt taktım kısmına basmayıp diğerlerine tıklıyor"): yerine TIKLANAMAZ ilerleme yazısı. durum: kurulum
     bitince görünen yazı (verilmezse WD'ninki). */
  function altHtml(durum) {
    return '<div class="wd-footer">' +
      '<p class="wd-ilerleme" id="wd-ilerleme" aria-live="polite"></p>' +
      '<div class="wd-bar">' +
      '  <button type="button" class="wd-btn" id="wd-prev">◀ Geri</button>' +
      '  <button type="button" class="wd-btn wd-btn-guide" id="wd-guide" hidden>▶ Hadi kuralım</button>' +
      '  <button type="button" class="wd-btn wd-btn-done" id="wd-done" hidden>Taktım</button>' +
      '  <button type="button" class="wd-btn" id="wd-next">İleri ▶</button>' +
      '  <span class="wd-status" id="wd-status">' + (durum === undefined || durum === null ? '✓ Devre tamam!' : durum) + '</span>' +
      '</div>' +
      '</div>';
  }

  function kur(o) {
    var kok = o.kok;
    var q = function (s) { return kok.querySelector(s); };
    var guide = o.rehber || [];
    var parcaBilgi = o.parcaBilgi || null;
    var M = o.metin || {};
    var yerli = o.yerli || function (h) { return h; };
    var guideCard = q('#wd-guide-card');
    var gNeden = q('#wd-guide-neden');
    var gNereye = q('#wd-guide-nereye');
    var gKontrolBox = q('#wd-guide-kontrol');
    var gKontrol = q('#wd-guide-kontrol-metin');
    var btnAdim3 = q('#wd-adim3-btn');
    var panelAdim3 = q('#wd-adim3-panel');
    var btnPrev = q('#wd-prev');
    var btnNext = q('#wd-next');
    var btnGuide = q('#wd-guide');
    var btnDone = q('#wd-done');

    /* Rehber açık mı, ve devre bir kez baştan sona kuruldu mu. kuruldu eski playedThrough'nun yerine geçer: LED'in canlı
       görünmesi ve Adım 4'ün kapısı buna bakar. */
    var guideOn = false;
    var devreKuruldu = false;

    /* Rehber kartı: o an takılan parçanın NEDEN / NEREYE / KONTROL metni. Eski hint+checkpoint kutusu rehber varken hiç
       çizilmez (o.notlariGizle) — ikisi birden açık kalırsa aynı şey iki kez ekranda olur. Porta takılı değil uyarısı
       ayrı kutuda değil, bu kartın kontrol alanına yazılır (uyariYaz; sahnenin canlı durumu çağırır). */
    function paintGuide() {
      if (!guide.length) return;                 // veri yoksa eski kutu çalışır
      o.notlariGizle();
      /* Kart HER ZAMAN görünür kalır (boş tezgahta da) — yalnızca içeriği boşalır. Yalnızca adıma göre gizlenip
         gösterilseydi kart 0 ile 108px arasında zıplar, sahne kurulumun ortasında boyut değiştirirdi. */
      guideCard.hidden = false;
      /* Devre bitti: kart artık parça anlatmıyor, sıradaki işi söylüyor. Son parçanın "nereye takılır" metni burada yanlış
         bilgi olurdu — çocuk onu çoktan taktı. Ekranı KAYDIRMAZ: yönü gösterir, çocuğu taşımaz (Arda: "animasyon bitince
         olduğu yerde kalsın"). */
      var current = o.simdiki();
      if (devreKuruldu && current === o.adimSayisi() - 1) {
        gNeden.innerHTML = M.devreTamam;
        gNereye.innerHTML = M.bitis;
        gKontrolBox.hidden = false;
        gKontrol.innerHTML = M.bitisKontrol;
        /* Kart artik bir parcayi anlatmiyor: "Adim 3'te gormustun" dugmesi de bir onceki parcanin bilgisiyle ekranda
           kalmasin. */
        adim3Tazele(null);
        return;
      }
      var g = (current >= 0) ? guide[current] : null;
      /* Bos tezgah: ne yapilacagini soyleyen iki cumle (eskiden .wd-caption ve Adim 4'un giris paragrafi) burada. */
      if (!g) {
        gNeden.innerHTML = M.bosBaslik;
        /* "kod asagida cikacak" bilgisi. Kontrol satirina YAZILMAZ: oradaki "✓" bir kendini-dogrulama isareti, bu ise
           bir bilgi (review bulgusu #2). */
        gNereye.innerHTML = M.bosIpucu + M.bosNot;
        gKontrolBox.hidden = true;
        gKontrol.innerHTML = '';
        /* Geri gidip bos tezgaha donunce eski parcanin Adim 3 dugmesi ekranda kalmasin. */
        adim3Tazele(null);
        return;
      }
      gNeden.innerHTML = g ? yerli(g.neden || '') : '';
      gNereye.innerHTML = g ? yerli(g.nereye || '') : '';
      /* Review bulgusu #2: "✓" glifi markup'ta SABİT — kontrol PARAGRAFININ TAMAMI (✓ dahil) g yokken gizlenir; kartın
         kendi min-height'ı korunduğu için sahne yine de kıpırdamaz. */
      gKontrolBox.hidden = !g;
      gKontrol.innerHTML = g ? yerli(g.kontrol || '') : '';
      adim3Tazele(g);
      if (g) yeniNotUyar();
    }

    /* Parca degisince kartin METNI degisiyor ama gozu sahnede olan cocuk fark etmiyordu (Arda: "bu 4 bilgi notunu
       vurgulat, kesinlikle adim adim okumasi lazim"). Uc kez vurup susar, sonsuz degil (Kurallar.md: dikkat degisim anina
       saklanir). Sinif her seferinde SIFIRLANIR: void offsetWidth animasyonu yeniden baslatir. */
    function yeniNotUyar() {
      if (!guideCard || guideCard.hidden) return;
      guideCard.classList.remove('is-yeni-not');
      void guideCard.offsetWidth;
      guideCard.classList.add('is-yeni-not');
    }

    /* Bos tezgahta ve rehber verisi olmayan derste kart da dugme de calismaz; ikisi de sessizce gizlenir. */
    function adim3Kapat() {
      panelAdim3.hidden = true;
      btnAdim3.classList.remove('is-on');
      btnAdim3.setAttribute('aria-expanded', 'false');
    }

    function adim3Tazele(g) {
      var idler = (g && g.adim3) || [];
      var html = '';
      if (parcaBilgi) {
        for (var i = 0; i < idler.length; i++) {
          var bilgi = parcaBilgi(idler[i]);
          if (!bilgi || !bilgi.lines || !bilgi.lines.length) continue;
          html += '<p class="wd-adim3-ad">' + bilgi.name + '</p><ul class="wd-adim3-liste">';
          for (var j = 0; j < bilgi.lines.length; j++) html += '<li>' + bilgi.lines[j] + '</li>';
          html += '</ul>';
        }
      }
      panelAdim3.innerHTML = html;
      btnAdim3.hidden = !html;
      /* Parca degisti: eski parcanin katmani acik kalmasin, cocuk yanlis parcanin bilgisini okur. */
      adim3Kapat();
    }

    /* Kurulum bitti ama kart porta takılı değil: uyarı kartın kendi kontrol alanına (sahnenin canlı durumu çağırır;
       kapanınca boya() o an aktif parçanın kontrol metnini geri yazar). */
    function uyariYaz(html) {
      gKontrolBox.hidden = false;
      gKontrol.innerHTML = html;
    }

    /* Rehberli kurulum. Eskiden setInterval(2200) vardı: parçalar kendiliğinden yerine oturuyordu, çocuk sadece
       izliyordu ve animasyon bitince kendi tezgahı hâlâ boştu. Artık her parçada duruyor ve çocuk "Taktım" diyene
       kadar beklenir. */
    function startGuide() {
      guideOn = true;
      btnGuide.hidden = true;
      btnDone.hidden = false;
      /* Geri/İleri rehber boyunca gizli: tek yol, tek buton. Açık kalsalar "İleri" son parçayı onaylamadan geçmenin
         ikinci bir yolu olurdu. */
      btnPrev.hidden = true;
      btnNext.hidden = true;
      if (o.simdiki() === o.adimSayisi() - 1) o.git(-1, false);
      o.git(0, true);
      o.bosIpucu();
    }

    /* "Taktım": çocuk bu parçayı gerçekten taktığını söyledi. Site tezgahı göremez; tek kaynak çocuğun beyanıdır (aynı
       desen kablo kutusunda ve "LED yandı mı?" sorusunda da var). */
    function taktim() {
      /* Güç kesme beyanı (usb:false, "Çıkardım"): sonraki adıma geçmeden sahne gücü keser ve ders haber alır
         (o.gucKes; ders-sira: UsbLink.cikar → kablo kutusu çıkık). Sessiz: ses yok. */
      var a = o.adim(o.simdiki());
      if (a && a.usb === false) o.gucKes(a);
      if (o.simdiki() < o.adimSayisi() - 1) {
        o.git(o.simdiki() + 1, true);
        return;
      }
      devreKuruldu = true;
      guideOn = false;
      btnDone.hidden = true;
      btnPrev.hidden = false;
      btnNext.hidden = false;
      o.canliTazele();
      paintGuide();
      /* Devam dersinde kablo bu noktada hep çıkık (ilk adımda çıkarıldı): kartın kontrol satırı hemen güç uyarısını
         göstersin; paintGuide onu bitiş notuyla ezmişti. */
      if (o.devam) o.canliTazele();
      o.kutla();
      if (o.degisti) o.degisti(o.simdiki());
    }

    function stopGuide() {
      guideOn = false;
      btnDone.hidden = true;
      btnPrev.hidden = false;
      btnNext.hidden = false;
      btnGuide.hidden = devreKuruldu;
    }

    /* Ders 1.2'de "Hadi kuralım" yalnızca Adım 4'te (Bağlantı Adımları) anlamlı — diğer adımlarda kurulacak bir devre
       ekranda yok. */
    function setGuideVisible(visible) {
      if (!visible) stopGuide();
      btnGuide.hidden = !visible || guideOn;
      o.bosIpucu();
    }

    btnGuide.addEventListener('click', startGuide);
    btnDone.addEventListener('click', taktim);
    btnAdim3.addEventListener('click', function () {
      var acilacak = panelAdim3.hidden;
      panelAdim3.hidden = !acilacak;
      btnAdim3.classList.toggle('is-on', acilacak);
      btnAdim3.setAttribute('aria-expanded', acilacak ? 'true' : 'false');
    });

    return {
      acik: function () { return guideOn; },
      kuruldu: function () { return devreKuruldu; },
      kurulduYap: function () { devreKuruldu = true; },
      boya: paintGuide,
      uyariYaz: uyariYaz,
      baslat: startGuide,
      taktim: taktim,
      durdur: stopGuide,
      gorunur: setGuideVisible
    };
  }

  global.Rehber = { kartHtml: kartHtml, altHtml: altHtml, kur: kur };
})(window);
