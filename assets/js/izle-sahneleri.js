/* ============================================================
   İZLE SAHNELERİ — 6.1'den itibaren derslerin motion design sahneleri
   ============================================================
   Plan: docs/superpowers/plans/2026-10-19-yeni-dersler-6-9.md §1.1, §13.4.
   kurulum-sahne.js zaten çok büyük; yeni sahneler (Seri Monitör'de kolun
   sayısı, Kütüphane Yöneticisi, …) burada yazılır ve KurulumSahne.sahneler'e
   kaydedilir. Oynatıcı, kamera, imleç ve olay dili kurulum-sahne.js'in:
   iç yardımcılar KurulumSahne.araclar ile gelir (ide, kodHtml, dersKodu,
   parca, kacis, renklendir ve IDE birliğinin ortak parçaları). Bir sahne bir
   sayı gösterecekse onu DersModel (ders-model.js) hesaplar; DersModel yoksa
   ya da sabit okunamazsa o kare gösterilmez (sayı uydurulmaz).

   IDE BİRLİĞİ (Arda 2026-10-25: "ide uygulaması ders 1.1 deki gibi tıpatıp
   aynısı olacak bütün derslerde"; .superpowers/sdd/2026-10-25-ide-birligi/):
   buradaki IDE anları Ders 1.1'in IDE'sinin KENDİSİDİR. IDE işaretlemesi
   bu dosyada YAZILMAZ: yalnız KurulumSahne.araclar'ın parçaları çağrılır
   (KURULUM_SONU, ide, kodBlok, sonKonum, ciktiYuklendi, ciktiPanel,
   seriPanel, seriIpucu, seriAcilisOlaylari, yanPanel, paket, bildirim).
   tests/test-ide-birligi.mjs bunu denetler (bu dosyada IDE sınıfının class
   literali yok; IDE sınıfları seçici olarak okunabilir).
   Burada yalnız sunum katmanı (Blender kareli kol/LED paneli) yazılır.

   Kurallar:
   - Mevcut sahnelere (seri, seriTrafik, indir, …) dokunulmaz: aynı adla
     ikinci kayıt reddedilir ve konsola yazılır.
   - Sayfada kurulum-sahne.js'in HEMEN ardından yüklenir (ders-model.js
     gerekiyorsa ondan önce); tests/test-ders-butunluk.mjs sırayı denetler.
   - Düz betik (file://): fetch, import/export yok.
   - Yüklenirken yalnız kayıt yapılır. Araçlar (KurulumSahne.araclar), ders
     verisi ve belge sahne KURULURKEN okunur (html(), olaylar): sahne dersin
     kendi verisinden beslenir (kütüphanenin adı, kolun yana itilen ekseni).

   Sahneler:
   - seriKumanda (6.1 Adım 5): Seri Port Ekranı'nda "Y Ekseni: sayı" satırları,
     yanda kumanda kolu (ortak kalıp olcumSahnesi; 6.2'nin parlaklık sahnesi de).
   - seriParlaklik (6.2 Adım 5): kolu itince "Y Ekseni: <y> | LED parlaklik: <p>"
     satırları ve yanda kol + D5'teki LED (olcumSahnesi + satirAt; sayılar
     dersin deseni ve DersModel.kolParlaklik).
   - kutuphane (6.1 Adım 4; 7.1 de): Kütüphane Yöneticisi'nden dersin
     kütüphanesini kurmak (ders.kutuphane.ad).
   - seriMotor (7.1 Adım 5): robot kodunun satırları ("Sistem hazir.", sonra
     Ileri, Dur, Geri, Dur) kodun kendi temposuyla, yanda motor sürücü ve o anki
     MOTOR1 / MOTOR2 hızı (olcumSahnesi + satirAt; sayılar DersModel.seriAkis).
   ============================================================ */
(function () {
  'use strict';
  var KS = window.KurulumSahne;
  if (!KS || !KS.sahneler) {
    console.error('izle-sahneleri.js: kurulum-sahne.js yüklenmemiş (sayfada ondan sonra gelmeli).');
    return;
  }

  /* Ad çakışırsa eski sahne kalır: yeni sahne bir mevcut dersin sahnesini ezmesin. */
  function kaydet(ad, sahne) {
    if (Object.prototype.hasOwnProperty.call(KS.sahneler, ad)) {
      console.error('izle-sahneleri.js: "' + ad + '" sahnesi zaten var, ikinci kayıt reddedildi.');
      return false;
    }
    KS.sahneler[ad] = sahne;
    return true;
  }

  /* Sayfadaki dersin `ders` bloğu (sahne kurulurken okunur; yoksa null). */
  function dersVerisi() {
    try {
      var D = window.Dersler;
      var v = D && D.veri && D.veri(D.sayfadaki());
      return (v && v.ders) || null;
    } catch (e) { return null; }
  }

  var BOLUM_SURE = 2.4;   // bölüm kartı 0–2,6; sahnenin kendisi 2,4'te başlar (kurulum-sahne.js kalıbı)
  var AKIS_BAS = 5.4;     // satırların akmaya başladığı yerel an (panel 5,2'de açılır)

  /* ------------------------------------------------------------
     olcumSahnesi: kod karta yüklü; Seri Port Ekranı açılır (115200'de hazır gelir: hız 2.1'de
     öğrenildi, burada yalnız gösterilir). IDE BİRLİĞİ: Ders 2.2'nin seriTrafik sahnesinin AYNI
     kalıbı: IDE = Ders 1.1 kurulumunun bitiş hâli (KURULUM_SONU), editörde yüklenen kod (imleç son
     satırda, durum çubuğunda sonKonum), alt panelde yüklemeden kalan Çıkış + Seri Port Ekranı
     (seriPanel), açılış olayları seriAcilisOlaylari (2.2'ninkilerle birebir), panel 2.x'teki gibi
     ekran katmanında (ks-ekran-sabit), okuma altyazıları üstte (Seri Port Ekranı'nı örtmesin).
     Ölçüm satırları saniyede hz satır akar; {sayi} yer tutucusu: sahne sayı uydurmaz, satırda "sayı" durur.
     Yanda modülün paneli; panelin hâli (ör. kol ortada / yana itik) BEKÇİLİ sınıf olaylarıyla
     değişir: her değişimde bütün hâllerin sınıfı yazılır, sarma ve geri sarma doğru kareyi verir.
       p          kimlik öneki ('s7')
       bolum      [başlık, rozet yazısı]
       aria       ekran okuyucu metni (ders-sira.js sahne kutusu buradan okur)
       hz         saniyedeki satır (koddaki delay'den: delay(100) → 10)
       sure       yerel süre (bölüm kartından sonra; sahnenin süresi bölüm kartıyla birlikte)
       satir()    akan satırın biçimi ({sayi} yer tutucusuyla)
       satirAt(t) İSTEĞE BAĞLI: yerel t anında akan satırın metni (k. satır AKIS_BAS + k / hz anının
                  satırı; satır o anki hâlin sayısını taşır). Yoksa her satır satir() (6.1).
       panel()    { id, sinif, baslik, resim, alt, haller, ilk }: kimlik <p>-<id>, hâl sınıfı is-<hâl>;
                  resim HTML (çok katmanlı olabilir: kol + LED katmanları)
       olaylar()  { kareler: [[t, hâl], …], altyazilar: [{t, alt, bitis}, …] } (yerel zaman)
     ------------------------------------------------------------ */
  function olcumSahnesi(o) {
    var p = o.p;
    function id(ad) { return p + '-' + ad; }
    return {
      sure: BOLUM_SURE + o.sure,
      imlecBas: [700, 420],
      aria: o.aria,
      html: function () {
        var A = KS.araclar, pn = o.panel(), kod = A.dersKodu();
        return A.ide(Object.assign({}, A.KURULUM_SONU, {
          p: p, durum: A.sonKonum(kod),
          kod: A.kodBlok(kod, { etkin: 'son' }),
          cikti: A.ciktiYuklendi(p) + A.seriPanel(p, 115200),
          ek:
            A.seriIpucu(p) +
            // Sunum katmanı (Blender kareleri; IDE değil): 2.1/2.2'deki gibi ekran katmanında, kameradan bağımsız.
            '<div class="ks-kartpanel ks-seri-led ks-ekran-sabit ' + pn.sinif + ' is-' + pn.ilk + '" id="' + id(pn.id) + '">' +
              '<div class="ks-kartpanel-bas">' + pn.baslik + '</div>' +
              '<div class="ks-kartpanel-resim">' + pn.resim + '</div>' +
              '<div class="ks-kartpanel-alt">' + pn.alt + '</div>' +
            '</div>'
        }));
      },
      // kurulum-sahne.js kur(): önce html(), sonra olaylar okunur.
      get olaylar() {
        var A = KS.araclar, pn = o.panel(), ol = o.olaylar(), satir = o.satir(), liste = [], hal = [];
        for (var i = 0, n = Math.round((o.sure - AKIS_BAS) * o.hz); i < n; i++) {
          liste.push(o.satirAt ? o.satirAt(AKIS_BAS + i / o.hz) : satir);
        }
        ol.kareler.forEach(function (k) {
          pn.haller.forEach(function (h) { hal.push({ t: k[0], sinif: '#' + id(pn.id), ad: 'is-' + h, var: h === k[1] }); });
        });
        // Okuma altyazıları 2.x'teki gibi üstte: alttaki altyazı Seri Port Ekranı'nın satırlarını örtüyordu (verilmişse dokunulmaz).
        var altyazilar = ol.altyazilar.map(function (a) { return 'ust' in a ? a : Object.assign({}, a, { ust: true }); });
        return [].concat(
          [{ t: 0, bolum: o.bolum[0], no: o.bolum[1], bitis: 2.6 }],
          A.parca(BOLUM_SURE, A.seriAcilisOlaylari(p).concat([
            { t: 5.2, ac: '#' + id(pn.id) },
            // panel açılırken satırlara ve koddaki Serial.begin(115200)'e (2.2'nin kadrajı)
            { t: 5.2, kam: [430, 590], z: 1.6, d: 1.0 },
            { t: AKIS_BAS, satirlar: '#' + id('satirlar'), liste: liste, bitis: o.sure }
          ], hal, altyazilar))
        );
      }
    };
  }

  /* ------------------------------------------------------------
     Ders 6.1 (dk0060) Adım 5: Seri Port Ekranı'nda kumanda kolunun Y satırları. Kodda delay(100):
     saniyede 10 satır, "Y Ekseni: sayı" (dk merkez ya da uç değer için kesin sayı vermiyor; sahne
     sayı uydurmaz). Kol YALNIZ okunmayan eksende itilir: "Y satırı değişmedi" doğru kalsın;
     ileri-geri itince ne olacağı çocuğun kendi kartındaki denemesi.
     Kolun yana itilince hangi ekseni değiştirdiği verinin TEK değeri: ders.kumanda.yanEksen (kol,
     üstündeki yazı düz okunurken sağa-sola itilince değişen eksen). 'x' (orta güven: kol paneli
     eksen.md, şema + STEP/STL + Özgür'ün araç denemesi; yüksek güven Arda'nın 10 saniyelik denemesiyle):
     kol sağa, sola, ortaya. X sayısının hangi yöne büyüdüğü belirsiz: altyazı ve panel yalnız İTME
     yönünü söyler ("sağa itildi"), sayının büyüdüğünü ya da küçüldüğünü söylemez. Başka değer ya da değer
     yoksa ('y': yana itmek Y'yi değiştirir; ileri-geri eğik kol karesi yok) kol durağan kalır ve
     altyazı yön söylemez (plan §10 S1: doğrulanamazsa kol sahnede durağan).
     Kol kareleri Blender (blender/deneyap-modul.py DAL=KOL → assets/img/kart/kumanda-kol-*.webp,
     üçü aynı kadraj); hâl sınıfı #s7-kol'da: is-orta / is-x-arti / is-x-eksi.
     ------------------------------------------------------------ */
  var KOL_HALLER = ['orta', 'x-arti', 'x-eksi'];
  var KOL_ILK_ALT = 'Saniyede 10 satır: her biri kolun o anki Y sayısı. Senin ekranında burada bir sayı akacak.';
  function kolYana() { var d = dersVerisi(); return !!(d && d.kumanda && d.kumanda.yanEksen === 'x'); }
  kaydet('seriKumanda', olcumSahnesi({
    p: 's7',
    bolum: ['Kolun sayısını gör', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nı açıp kumanda kolunun Y satırlarını izlemeyi gösteren animasyon',
    hz: 10,
    sure: 22,
    // Satırın biçimi dersin doğru satırından (ders.seriDogru; koddaki Serial.print metniyle birebir).
    satir: function () {
      var d = dersVerisi();
      return (d && d.seriDogru && d.seriDogru[0]) || 'Y Ekseni: {sayi}';
    },
    panel: function () {
      return {
        id: 'kol', sinif: 'ks-seri-kol', baslik: 'Kumanda kolu', haller: KOL_HALLER, ilk: 'orta',
        resim: KOL_HALLER.map(function (h) {
          return '<img src="assets/img/kart/kumanda-kol-' + h + '.webp" data-hal="' + h + '" alt="">';
        }).join(''),
        alt: '<span class="ks-kol-yazilar"><span data-hal="orta">bırakılmış</span>' +
             '<span data-hal="x-arti">sağa itildi</span><span data-hal="x-eksi">sola itildi</span></span>'
      };
    },
    olaylar: function () {
      if (!kolYana()) {
        return {
          kareler: [],
          altyazilar: [
            { t: AKIS_BAS, alt: KOL_ILK_ALT, bitis: 13.0 },
            { t: 13.2, alt: 'Kolu bir yöne, sonra öbür yöne itince bu sayı ne olacak?', bitis: 17.3 },
            { t: 17.5, alt: 'Kolu itince ne olacak? Kartında dene.', bitis: 22 }
          ]
        };
      }
      return {
        kareler: [[11, 'x-arti'], [14, 'x-eksi'], [16, 'orta']],
        altyazilar: [
          { t: AKIS_BAS, alt: KOL_ILK_ALT, bitis: 10.8 },
          { t: 11, alt: 'Kolu yana ittik: bu kod yalnız Y\'yi okuyor, Y satırı değişmedi.', bitis: 17.3 },
          { t: 17.5, alt: 'İleri-geri itince ne olacak? Kartında dene.', bitis: 22 }
        ]
      };
    }
  }));

  /* ------------------------------------------------------------
     Ders 6.2 (dk0070) Adım 5: kolu itince LED'in parlaklığı değişir. Seri Port Ekranı'nda
     "Y Ekseni: <y> | LED parlaklik: <p>" satırları (biçim dersin doğru satırından, ders.seriDogru[0]),
     yanda tek panel: üstte kumanda kolu, altta D5'teki LED.
     Sayılar uydurulmaz: örnek Y'ler dersin deseninden (ders.desen[].y: kolun bırakılmış ve itik
     adımları, kolun GERÇEK aralığından; 765'in üstünü veri testi yasaklar), parlaklık
     DersModel.kolParlaklik(y) (kodun hesabı: 600 → 31). DersModel ya da desen yoksa satırlar yer
     tutucuyla akar ({sayi} → "sayı"), LED katmanı ve halka çizilmez.
     Kodda delay(20): gerçekte saniyede ~50 satır akar; sahne 10 gösterir, altyazı "yaklaşık 5 kat" der.
     Kolun itildiği YÖN gösterilmez (dk0070: ileri yönü fiziksel deneyle doğrulanır): tek kol karesi
     (kumanda-kol-orta) ve başlığı çepeçevre saran yönsüz "itildi" halkası; altyazı "6.1'de sayıyı
     büyüttüğün yöne" der. Tam parlaklık iddia edilmez (kolun tavanı ≈ 765 → LED en çok ≈ 119/255;
     map aralığı 540-1020 kodun kendisi).
     Hâl sınıfı #s9-parlak'ta: is-birak ve itik değer başına is-p1, is-p2, … (en çok PARLAK_HAL_EN:
     kurulum-sahne.css .ks-seri-parlak dört itik hâl tanır). Hâller visibility ile görünür (geçişsiz);
     LED katmanının saydamlığı kendi parlaklığı (style="opacity: p/255").
     Halkanın yeri kol karesinin kadrajından: KOL_KARE = blender/deneyap-modul.py KADRAJ['kol']
     (x0, y0, x1, y1; birim; elle aktarılır, tests/test-modul6.mjs .py'nin metninden denetler),
     merkez WiringDiagram.KUMANDA.OLCU.kolEksen, yarıçap eteğin 4 birim dışı (şemadaki halka gibi).
     ------------------------------------------------------------ */
  var KOL_KARE = [-20, -2, 192, 233];
  var PARLAK_HAL_EN = 4;
  var PARLAK_ITIK_BAS = 8.8, PARLAK_ITIK_ADIM = 2, PARLAK_BIRAK = 15.5;   // yerel zaman
  /* { birak: {y, p}, itik: [{hal, y, p}, …] } ya da null. uyar: fazla itik değeri konsola yaz (sahne
     kurulurken bir kez; satirAt her satırda çağırır). */
  function parlakOrnekleri(uyar) {
    var d = dersVerisi(), M = window.DersModel;
    if (!d || !Array.isArray(d.desen) || !M || typeof M.kolParlaklik !== 'function') return null;
    var birak = null, itikY = [];
    d.desen.forEach(function (a) {
      if (!a || typeof a.y !== 'number' || !isFinite(a.y)) return;
      if (a.kol === 'itik') { if (itikY.indexOf(a.y) === -1) itikY.push(a.y); }
      else if (birak === null) birak = a.y;
    });
    if (birak === null || !itikY.length) return null;
    if (itikY.length > PARLAK_HAL_EN) {
      if (uyar) console.error('izle-sahneleri.js seriParlaklik: desende ' + itikY.length + ' itik değer var, sahne ilk ' + PARLAK_HAL_EN + ' değeri gösterir.');
      itikY = itikY.slice(0, PARLAK_HAL_EN);
    }
    function deger(y) { var p = M.kolParlaklik(y); return typeof p === 'number' && isFinite(p) ? p : null; }
    var o = { birak: { y: birak, p: deger(birak) }, itik: itikY.map(function (y, i) { return { hal: 'p' + (i + 1), y: y, p: deger(y) }; }) };
    return o.birak.p === null || o.itik.some(function (v) { return v.p === null; }) ? null : o;
  }
  /* [[t, hâl], …] (yerel): itik değerler PARLAK_ITIK_BAS'tan 2'şer sn, sonra bırakılır. Sayı yoksa kol
     yine itilir (tek itik hâl), LED ve halka çizilmez. */
  function parlakHalleri(orn) {
    return (orn ? orn.itik : [{ hal: 'p1' }]).map(function (v, i) { return [PARLAK_ITIK_BAS + PARLAK_ITIK_ADIM * i, v.hal]; })
      .concat([[PARLAK_BIRAK, 'birak']]);
  }
  function parlakBicim() {
    var d = dersVerisi();
    return (d && d.seriDogru && d.seriDogru[0]) || 'Y Ekseni: {sayi} | LED parlaklik: {sayi}';
  }
  /* Halka kol karesinin kutusuna göre yüzde: merkez kol ekseni, çap eteğin 4 birim dışı. */
  function kolHalkasi() {
    var K = window.WiringDiagram && WiringDiagram.KUMANDA, O = K && K.OLCU;
    if (!O || !O.kolEksen || typeof O.etek !== 'number') return null;
    var en = KOL_KARE[2] - KOL_KARE[0], boy = KOL_KARE[3] - KOL_KARE[1], r = O.etek - O.kolEksen[0] + 4;
    return { x: (O.kolEksen[0] - KOL_KARE[0]) / en * 100, y: (O.kolEksen[1] - KOL_KARE[1]) / boy * 100,
      en: 2 * r / en * 100, boy: 2 * r / boy * 100 };
  }
  function yuzde(x) { return +x.toFixed(3) + '%'; }
  var seriParlaklik = olcumSahnesi({
    p: 's9',
    bolum: ['LED’i kolla parlat', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nı açıp kumanda kolunu itince LED\'in parlaklığının değiştiğini gösteren animasyon',
    hz: 10,
    sure: 22,
    satir: parlakBicim,
    // Satır, çıktığı anki hâlin sayılarını taşır: ilk {sayi} Y, ikincisi parlaklık.
    satirAt: function (t) {
      var orn = parlakOrnekleri(), bicim = parlakBicim();
      if (!orn) return bicim;
      var hal = 'birak', v = orn.birak, i = 0;
      parlakHalleri(orn).forEach(function (k) { if (k[0] <= t + 1e-6) hal = k[1]; });
      orn.itik.forEach(function (x) { if (x.hal === hal) v = x; });
      var sayi = [v.y, v.p];
      return bicim.replace(/\{sayi\}/g, function (m) { return i < sayi.length ? String(sayi[i++]) : m; });
    },
    panel: function () {
      var orn = parlakOrnekleri(), H = orn && kolHalkasi();
      var en = KOL_KARE[2] - KOL_KARE[0], boy = KOL_KARE[3] - KOL_KARE[1];
      return {
        id: 'parlak', sinif: 'ks-seri-parlak', baslik: 'Kumanda kolu · D5’teki LED', ilk: 'birak',
        haller: ['birak'].concat((orn ? orn.itik : [{ hal: 'p1' }]).map(function (v) { return v.hal; })),
        resim:
          '<div class="ks-parlak-kol"><div class="ks-parlak-kare" style="aspect-ratio: ' + en + ' / ' + boy + '">' +
            '<img src="assets/img/kart/kumanda-kol-orta.webp" alt="">' +
            (H ? '<span class="ks-kol-itildi" style="left: ' + yuzde(H.x) + '; top: ' + yuzde(H.y) + '; width: ' + yuzde(H.en) +
                 '; height: ' + yuzde(H.boy) + '"></span>' : '') +
          '</div></div>' +
          '<div class="ks-parlak-led"><img src="assets/img/kurulum/seri-led-sonuk.webp" alt="">' +
            (orn ? orn.itik.map(function (v) {
              return '<img class="ks-led-parlak" data-hal="' + v.hal + '" data-y="' + v.y + '" data-parlak="' + v.p +
                '" style="opacity: ' + (+(v.p / 255).toFixed(4)) + '" src="assets/img/kurulum/seri-led-yanik.webp" alt="">';
            }).join('') : '') +
          '</div>',
        alt: '<span class="ks-parlak-yazilar"><span data-hal="birak">bırakılmış</span><span data-hal="itik">itildi</span></span>'
      };
    },
    olaylar: function () {
      return {
        kareler: parlakHalleri(parlakOrnekleri(true)),
        altyazilar: [
          { t: AKIS_BAS, alt: 'Kol bırakılmış: Y 540’ı geçmiyor, parlaklık 0, LED sönük.', bitis: 8.6 },
          { t: 8.8, alt: 'Kolu, Ders 6.1’de sayıyı büyüttüğün yöne itiyoruz: Y 540’ı biraz geçince LED yanmaya başlar.', bitis: 12.6 },
          { t: 12.8, alt: 'İttikçe Y büyür, parlaklık da büyür.', bitis: 15.3 },
          { t: 15.5, alt: 'Kolu bıraktık: parlaklık yine 0.', bitis: 17.3 },
          { t: 17.5, alt: 'Senin ekranında satırlar yaklaşık 5 kat hızlı akar; sayılar da biraz farklı olabilir.', bitis: 20 },
          { t: 20, alt: 'Kolu yavaşça it: LED’e ve iki sayıya bak. Kartında dene.', bitis: 22 }
        ]
      };
    }
  });
  seriParlaklik.kolKare = KOL_KARE;   // tests/test-modul6.mjs deneyap-modul.py KADRAJ['kol'] ile karşılaştırır
  kaydet('seriParlaklik', seriParlaklik);

  /* ------------------------------------------------------------
     Ders 7.1 (dk0080) Adım 5: robot kodunun Seri Port Ekranı akışı (robot ortak altyapısı 4e; talimat §6.5, §R9.6). Satırlar,
     süreleri ve her satırın anındaki motor hâli KODUN KENDİSİNDEN (DersModel.seriAkis): önce bir kez kurulum satırları
     ("Sistem hazir."), sonra döngünün satırları kodun kendi temposuyla (adım 500 ms → saniyede 2; 6.2'deki gibi hızlandırma
     yok). Panel "Motor sürücü": sürücünün kuşbakışı (varlık #9) ve o anki hâlde MOTOR1 / MOTOR2'nin hızı ve yönü, yalnız
     koddaki sayılar; motor ↔ çıkış, dönüş yönü, ileri/geri İDDİA EDİLMEZ (RK A-4). seriAkis okunamazsa (null) ya da DersModel
     yoksa satırlar dersin seriDogru'sundan sabit akar, panel hâlsiz (sayı uydurulmaz). Hâl sınıfları is-bas (döngüden önce)
     ve is-m<k> (k: koddaki farklı motor hâllerinin sırası, en çok MOTOR_HAL_EN; kurulum-sahne.css .ks-seri-surucu).
     ------------------------------------------------------------ */
  var MOTOR_HAL_EN = 8;
  function motorAkisi() {
    try {
      var D = window.Dersler, v = D && D.veri && D.veri(D.sayfadaki());
      var a = window.DersModel && DersModel.seriAkis && v ? DersModel.seriAkis(v.ctlLines || []) : null;
      return a && a.adim && a.dongu.length ? a : null;
    } catch (e) { return null; }
  }
  // Döngü olaylarının motor hâllerini tekile indirir: her olay bir hâl adı (m0, m1, …) alır; ad ve yazı panelde.
  function motorHalleri(a) {
    var adlar = [], yazilar = [], olayHal = a.dongu.map(function (o) {
      var y = ['MOTOR1', 'MOTOR2'].filter(function (m) { return o.motor[m]; }).map(function (m) {
        return m + ' %' + o.motor[m].hiz + ' · yön ' + o.motor[m].yon;
      }).join('<br>');
      var k = yazilar.indexOf(y);
      if (k === -1) { k = yazilar.length; yazilar.push(y); adlar.push('m' + k); }
      return adlar[k];
    });
    if (adlar.length > MOTOR_HAL_EN) return null;
    return { adlar: adlar, yazilar: yazilar, olayHal: olayHal };
  }
  function motorSatirlari(a, hz, n) {
    // Önce kurulum satırları, sonra döngü sırayla tekrar (her satır bir tık: 1 / hz saniye)
    var liste = [];
    for (var i = 0; i < n; i++) liste.push(i < a.kurulum.length ? a.kurulum[i] : a.dongu[(i - a.kurulum.length) % a.dongu.length].metin);
    return liste;
  }
  var SERI_MOTOR_SURE = 22;
  kaydet('seriMotor', olcumSahnesi({
    p: 's10',
    bolum: ['Motorların sırasını gör', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nı açıp motor sürücü kodunun yazdığı satırları ve motorların o anki hızını izlemeyi gösteren animasyon',
    get hz() { var a = motorAkisi(); return a ? 1000 / a.adim : 2; },
    sure: SERI_MOTOR_SURE,
    satir: function () {
      var d = dersVerisi();
      return (d && d.seriDogru && d.seriDogru[0]) || '';
    },
    satirAt: function (t) {
      var a = motorAkisi(), hz = a ? 1000 / a.adim : 2;
      if (!a) return this.satir();
      var i = Math.round((t - AKIS_BAS) * hz);
      return motorSatirlari(a, hz, i + 1)[i];
    },
    panel: function () {
      var a = motorAkisi(), H = a && motorHalleri(a);
      return {
        id: 'surucu', sinif: 'ks-seri-surucu', baslik: 'Motor sürücü', ilk: 'bas',
        haller: ['bas'].concat(H ? H.adlar : []),
        resim: '<img src="assets/img/kart/surucu-ust.webp" alt="">',
        alt: '<span class="ks-motor-yazilar"><span data-hal="bas">—</span>' + (H ? H.adlar.map(function (ad, k) {
          return '<span data-hal="' + ad + '">' + H.yazilar[k] + '</span>';
        }).join('') : '') + '</span>'
      };
    },
    olaylar: function () {
      var a = motorAkisi(), H = a && motorHalleri(a);
      if (!a || !H) {
        return {
          kareler: [],
          altyazilar: [
            { t: AKIS_BAS, alt: 'Kodun Seri Monitör’e yazdığı satırlar burada akar.', bitis: 15 },
            { t: 15.2, alt: 'Senin tekerleklerin de kodun sırasıyla dönüp duracak: kendi aracında bak.', bitis: SERI_MOTOR_SURE }
          ]
        };
      }
      var hz = 1000 / a.adim, n = Math.round((SERI_MOTOR_SURE - AKIS_BAS) * hz), kareler = [[AKIS_BAS, 'bas']];
      for (var i = a.kurulum.length; i < n; i++) {
        kareler.push([+(AKIS_BAS + i / hz).toFixed(3), H.olayHal[(i - a.kurulum.length) % a.dongu.length]]);
      }
      var sn = a.adim === 500 ? 'yarım saniyede bir' : (a.adim / 1000).toLocaleString('tr-TR') + ' saniyede bir';
      return {
        kareler: kareler,
        altyazilar: [
          { t: AKIS_BAS, alt: 'Önce bir kez: ' + a.kurulum.join(', '), bitis: 9.8 },
          { t: 10, alt: 'Sonra ' + sn + ': ' + a.dongu.map(function (o) { return o.metin; }).join(', '), bitis: 16.8 },
          { t: 17, alt: 'Senin tekerleklerin de bu sırayla dönüp duracak: kendi aracında bak.', bitis: SERI_MOTOR_SURE }
        ]
      };
    }
  }));

  /* ------------------------------------------------------------
     Kütüphane Yöneticisi (6.1 Adım 4; 7.1'in motor sürücü kütüphanesi de): kodun #include ettiği
     kütüphane bir kez kurulur. IDE BİRLİĞİ: Ders 1.1'in Kart Yöneticisi sahnesinin (kurulum-sahne.js
     SAHNELER.kart) AYNI parçaları: yanPanel (başlık, arama, Tür/Konu satırları), paket() öğeleri,
     ciktiPanel (Çıkış), bildirim; IDE = Ders 1.1 kurulumunun bitiş hâli (KURULUM_SONU), editörde yeni boş
     taslak (sıra "önce kütüphane, sonra kodu kopyala"; 1.1'in kart anındaki gibi). Akış 1.1'inki: soldaki
     kitap simgesi → arama → sonuç → KUR (kurulurken sönük, Çıkış açılır, satırlar akar) → KALDIR + "1.0.2
     kuruldu" + bildirim. Veri dersin (ders.kutuphane: ad, yazar, surum, aciklama; kaynak notu veride).
     Arayüz yazıları Arduino IDE 2.3.10'un Türkçe paketinden (arduino/library/title "Kütüphane Yöneticisi",
     common/type "Tür", librarySearchProperty/topic "Konu", common/all "Tümü", component/installed
     "{0} kuruldu", library/installedSuccessfully "{0}:{1} kütüphanesi başarıyla kuruldu"); başlık 1.1'in
     "KART YÖNETICISI"si gibi İngilizce büyük harf kuralıyla (noktasız I). Sürüm GÖSTERİLİR (Arda kararı:
     "tıpatıp"; K1). Sahnenin altındaki "Kurdum" beyanı ders-sira.js'te (kapı 4 ona bakar).
     ------------------------------------------------------------ */
  /* Aramadan önceki liste: gerçek IDE'nin ilk üç öğesi (IDE çalıştırılmadan, statik kaynaktan: arduino-cli boş aramayı ada göre
     bayt sırasıyla döndürür; IDE sortComponents (resources/app/lib/backend/main.js) "Arduino" türünü öne alır; ad, yazar,
     açıklama = sentence + " " + paragraph, son sürüm: yerel Arduino15/library_index.json 2026-10-14). Kayıtla doğrulanmadı. */
  var KUTUPHANE_ILK_LISTE = [
    { ad: 'AlPlc_Opta', yazar: 'Arduino', surum: '1.3.2',
      aciklama: 'Arduino IDE PLC runtime library for Arduino Opta This is the runtime library and plugins for supporting the Arduino Opta in the Arduino PLC IDE.' },
    { ad: 'AlPlc_PMC', yazar: 'Arduino', surum: '1.0.6',
      aciklama: 'Arduino IDE PLC runtime library for Arduino Portenta Machine Control This is the runtime library and plugins for supporting the Arduino Portenta Machine Control in the Arduino PLC IDE.' },
    { ad: 'Arduino Cloud Provider Examples', yazar: 'Arduino', surum: '1.2.1',
      aciklama: 'Examples of how to connect various Arduino boards to cloud providers' }
  ];
  /* Kurulumda Çıkış'a düşenler (arduino-cli service_library_install.go görev adları ve iletisi; IDE ExecuteWithProgress
     bunları satır satır yazar; TR arayüzde de İngilizce). Statik kaynaktan, kayıtla doğrulanmadı. */
  function kutuphaneSatirlari(ad, surum) { var s = ad + '@' + surum; return ['Downloading ' + s, s, 'Installing ' + s, 'Installed ' + s]; }
  function kutuphane() {
    var d = dersVerisi(), k = (d && d.kutuphane) || {};
    return { ad: k.ad || 'Kütüphane', yazar: k.yazar || '', surum: k.surum || '', aciklama: k.aciklama || '' };
  }
  kaydet('kutuphane', {
    sure: BOLUM_SURE + 13.6,
    imlecBas: [640, 380],
    html: function () {
      var A = KS.araclar, k = kutuphane();
      var ilk = KUTUPHANE_ILK_LISTE.map(function (o, i) {
        return A.paket({ id: 's8-p' + (i + 1), sinif: 'ks-eski on', ad: A.kacis(o.ad), yazar: A.kacis(o.yazar), surum: A.kacis(o.surum),
          aciklama: A.kacis(o.aciklama), surumSec: A.kacis(o.surum) });
      }).join('');
      var pd = A.paket({ id: 's8-pd', sinif: 'ks-deneyap', ad: A.kacis(k.ad), yazar: A.kacis(k.yazar), uc: true, surum: A.kacis(k.surum),
        yukluId: 's8-yuklu', aciklamaId: 's8-pdAciklama', aciklama: A.kacis(k.aciklama), surumSec: A.kacis(k.surum),
        btnId: 's8-kurBtn', btnYaziId: 's8-kurYazi' });
      return A.ide(Object.assign({}, A.KURULUM_SONU, {
        p: 's8', kod: A.kodHtml(A.varsayilanKod(), { etkin: 1 }),
        panel: A.yanPanel({ p: 's8', baslik: 'KÜTÜPHANE YÖNETICISI', filtreler: [['Tür:', 'Tümü'], ['Konu:', 'Tümü']], paketler: ilk + pd }),
        cikti: A.ciktiPanel('s8', false),
        ek: A.bildirim('s8-bildirim', k.ad + ':' + k.surum + ' kütüphanesi başarıyla kuruldu', 'bilgi')
      }));
    },
    // kurulum-sahne.js kur(): önce html(), sonra olaylar okunur. Kalıp 1.1'in kart sahnesi (0,2–13,6).
    get olaylar() {
      var A = KS.araclar, k = kutuphane(), ad = k.ad;
      return [].concat(
        [{ t: 0, bolum: 'Kütüphaneyi kur', no: 'Kütüphane Yöneticisi', bitis: 2.6 }],
        A.parca(BOLUM_SURE, [
          { t: 0.3, alt: 'Soldaki kitap simgesine tıkla: Kütüphane Yöneticisi', bitis: 3.0 },
          { t: 0.2, kam: '#s8-ikonKitap', z: 1.9, d: 1.0 },
          { t: 1.0, imlec: '#s8-ikonKitap', d: 1.0 },
          { t: 2.0, tik: 'sol' },
          { t: 2.2, ac: '#s8-panel' }, { t: 2.2, sinif: '#s8-ikonKitap', ad: 'ks-secili', var: true },
          { t: 2.2, sinif: '#s8-ara', ad: 'ks-odak', var: true },
          { t: 2.5, kam: '#s8-ara', z: 1.8, d: 0.9 },
          // yazı kutusunun üstünde Windows I-imleci; kutudan ayrılınca ok (1.1 kart sahnesi gibi)
          { t: 2.6, sekil: 'yazi' },
          { t: 2.7, imlec: '#s8-ara', d: 0.6 },
          { t: 2.9, tik: 'sol' },
          { t: 3.0, kapa: '#s8-araIpucu' },
          { t: 3.0, yaz: '#s8-araMetin', metin: ad, hiz: Math.min(0.09, 1.8 / Math.max(1, ad.length)) },
          { t: 3.1, alt: 'Arama kutusuna kütüphanenin adını yaz: ' + ad, bitis: 6.0 },
          { t: 5.0, kapa: '#s8-p1' }, { t: 5.0, kapa: '#s8-p2' }, { t: 5.0, kapa: '#s8-p3' },
          { t: 5.0, ac: '#s8-pd' },
          /* öğe kadrajı (z 1,75: öğe 2 satır başlık + 3 satır açıklama, tümü kadrajda). Merkez öğenin ortası (158, 311) değil (158, 289)
             (K-0, review-gorsel G4): öğeye bakınca üst kenar "KÜTÜPHANE YÖNETICISI" ve sekme yazısını ortadan kesiyordu. Şimdi üst kenar
             83 (araç çubuğunun yazısız alt şeridi; başlık ve sekme 96'da başlar), alt kenar 494,7 (6,8'de açılan Çıkış'ın yazısız başlık
             şeridi; "Çıkış" yazısı 496,5'te). Tuval koordinatı (1280 × 720), ekran boyundan bağımsız; "kuruldu" kadrajı da aynı nokta. */
          { t: 5.2, kam: [158, 289], z: 1.75, d: 0.9 },
          { t: 5.9, sekil: 'ok' },
          { t: 6.0, imlec: '#s8-kurBtn', d: 0.9 },
          { t: 6.1, alt: 'Bulduğun kartta KUR’a bas', bitis: 7.0 },
          { t: 6.6, tik: 'sol' },
          // kurulum sürerken KUR sönük, Çıkış açılır ve satırlar akar (1.1 kart sahnesi 8,6–13,4)
          { t: 6.7, sinif: '#s8-kurBtn', ad: 'ks-pasif', var: true },
          { t: 6.8, ac: '#s8-cikti' },
          // kadraj: soldaki öğe (sönük KUR) + Çıkış satırları (1.1'in [430, 593] z 1,6'sı)
          { t: 6.9, kam: [430, 593], z: 1.6, d: 1.0 },
          { t: 6.9, satirlar: '#s8-satirlar', liste: kutuphaneSatirlari(ad, k.surum), bitis: 8.4 },
          { t: 7.0, alt: 'Kuruluyor, bekle (hızlandırıldı)', bitis: 8.6 },
          // imleç KUR tıkından SONRA panelin boş altına çekilir (yolu 6,7'de başlar; kadrajda kalır, hiçbir şeyi örtmez)
          { t: 7.2, imlec: [150, 430], d: 0.5 },
          { t: 8.7, sinif: '#s8-kurBtn', ad: 'ks-pasif', var: false },
          { t: 8.7, metin: '#s8-kurYazi', deger: 'KALDIR' }, { t: 8.7, sinif: '#s8-kurBtn', ad: 'ks-ikincil', var: true },
          { t: 8.7, ac: '#s8-yuklu' },
          { t: 8.7, ac: '#s8-bildirim' },
          { t: 8.7, vurgu: '#s8-yuklu', bitis: 10.0 },
          /* "kuruldu" kadrajı: öğe "1.0.2 kuruldu" ile uzadı (ortası 323,5); oraya bakınca alt kenar Çıkış'ın ilk satırını ("Downloading …")
             ortadan kesiyordu (G4). KUR kadrajıyla aynı nokta: öğe tümüyle kadrajda, kenarlarda yazı kesilmez. */
          { t: 8.8, kam: [158, 289], z: 1.75, d: 0.8 },
          { t: 8.8, alt: '“kuruldu” yazısını gördün mü? Kütüphane hazır.', bitis: 10.0 },
          { t: 10.0, kam: null, d: 0.9 },
          /* son altyazı ÜSTTE (K-0, review-gorsel G2): bildirim (K21: sona kadar açık) sağ altta; alttaki altyazı onun %81'ini ve
             Çıkış'ın satırlarını örtüyordu. Kamera hedefsizken altyazı kendiliğinden alta iner; 2.x/6.x okuma altyazılarının ust'u (K20). */
          { t: 10.2, alt: 'Bir kez kurman yeter. Şimdi Kurdum\'a bas, sonra kodu kopyala.', bitis: 13.6, ust: true }
        ])
      );
    }
  });
})();
