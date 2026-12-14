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
   - seriSurus (8.1 Adım 5): kolu itince "Y ekseni: <y> | Hiz: %<h>" satırları ve
     yanda kumanda kolu (AracUstten gelince üstten araç, tekerlek yön okları) + Y'nin
     sayı doğrusu (olcumSahnesi + satirAt; sayılar dersin surusOrnekleri'nden ve
     DersModel.kolSurus).
   - seriPivot (8.2 Adım 5): "Y | X | Sol | Sag" satırları, yanda kumanda kolu (AracUstten
     gelince üstten araç, tekerlek yön okları); kolun itiş yönüne göre hâl (olcumSahnesi +
     satirAt; Sol/Sag DersModel.kolPivot'tan, X ve Y sayısı yazılmaz).
   - seriRota (9.1 Adım 5): Sistem hazir. / Dortgen / Ucgen satırları kodun kendi zamanlarında, yanda
     havadaki iki tekerleğin yön okları ve for sayacı (olcumSahnesi + akis/ek; DersModel.rotaAkis).
   - rotaKalibre (9.1 Adım 7): zeminde ilk deneme (kapanmaz) → sureDon90'ı ayarla → ayarlı dörtgen →
     üçgen (kurulum-sahne.js rota olayı; süreler DersModel.rotaAkis'ten, açılar ROTA_GORSEL örneği).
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
       akis()     İSTEĞE BAĞLI (9.1): [{ zaman, metin }] (AKIS_BAS'a göre sn); hz/satir yerine satırlar bu anlarda gelir
       ek()       İSTEĞE BAĞLI (9.1): olayların SONUNA eklenen olaylar (yerel zaman)
       sure       sayı ya da işlev (sahne kurulurken dersin modelinden)
       panel()    { id, sinif, baslik, resim, alt, haller, ilk }: kimlik <p>-<id>, hâl sınıfı is-<hâl>;
                  resim HTML (çok katmanlı olabilir: kol + LED katmanları)
       olaylar()  { kareler: [[t, hâl], …], altyazilar: [{t, alt, bitis}, …] } (yerel zaman)
     ------------------------------------------------------------ */
  function olcumSahnesi(o) {
    var p = o.p;
    function id(ad) { return p + '-' + ad; }
    function sure() { return typeof o.sure === 'function' ? o.sure() : o.sure; }
    return {
      get sure() { return BOLUM_SURE + sure(); },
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
        var A = KS.araclar, pn = o.panel(), ol = o.olaylar(), akis = o.akis ? o.akis() : null, satir = akis ? '' : o.satir(), liste = [], hal = [];
        for (var i = 0, n = akis ? 0 : Math.round((sure() - AKIS_BAS) * o.hz); i < n; i++) {
          liste.push(o.satirAt ? o.satirAt(AKIS_BAS + i / o.hz) : satir);
        }
        var akan = { t: AKIS_BAS, satirlar: '#' + id('satirlar'), liste: liste, bitis: sure() };
        if (akis) { akan.liste = akis.map(function (a) { return a.metin; }); akan.zaman = akis.map(function (a) { return a.zaman; }); }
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
            akan
          ], hal, altyazilar, o.ek ? o.ek() : []))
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
     Ders 8.1 (dk0090) Adım 5: kolu itince "Y ekseni: <y> | Hiz: %<h>" satırları (biçim dersin seriDogru[0]'ı) ve yanda tek
     panel (talimat task-6-talimat-8-1.md §6, §R6/1). Sayılar uydurulmaz: örnek Y'ler dersin surusOrnekleri'nden (birak, olu,
     ileri [2], geri [2]; kolun GERÇEK aralığından, veri testi 250..765), hız DersModel.kolSurus(y, sabitler(ctlLines),
     kolAraligi(ctlLines)) (kodun hesabı; map uçları kodun kendisinden). DersModel, örnekler ya da sabitler yoksa satırlar yer
     tutucuyla akar ({sayi} → "sayı"), işaret ve hız yazısı çizilmez.
     Panel: üstte (AracUstten gelene kadar: R-4 4g, K) kumanda kolunun karesi; altta Y'nin sayı doğrusu (Koda Tıkla'nın bolge
     karesinin markup'ı): bant geriEsik..ileriEsik (sayılar koddan), işaretin yeri --konum = y / DersModel.KOL_OLCEK (kolun okuma
     ölçeği; uçlarda sayı yok). Hâl sınıfları #s11-surus'ta: is-birak, is-olu, is-i1, is-i2, is-g1, is-g2 (bekçili).
     Satır hızı: sahnede saniyede 10; gerçekte çok daha hızlı (oran söylenmez: ölçülmedi). Fiziksel iddia yok: AO, BO, MOTOR1 =,
     sol/sağ motor yazılmaz; hız tavanına ulaşıldığı ima edilmez.
     ------------------------------------------------------------ */
  var SURUS_SURE = 25;
  var SURUS_KARELER = [[5.2, 'birak'], [8.8, 'olu'], [11.0, 'i1'], [13.0, 'i2'], [15.0, 'birak'], [16.5, 'g1'], [18.5, 'g2'], [20.5, 'birak']];
  function dersVeriTam() {
    try {
      var D = window.Dersler;
      return (D && D.veri && D.veri(D.sayfadaki())) || null;
    } catch (e) { return null; }
  }
  /* { s: sabitler, olcek, haller: { birak: {y, hiz, yon}, olu, i1, i2, g1, g2 } } ya da null. */
  function surusOrnekleri() {
    var v = dersVeriTam(), d = v && v.ders, M = window.DersModel, o = d && d.surusOrnekleri;
    if (!o || !M || typeof M.kolSurus !== 'function' || typeof M.kolAraligi !== 'function' || typeof M.KOL_OLCEK !== 'number') return null;
    if (!Array.isArray(o.ileri) || o.ileri.length < 2 || !Array.isArray(o.geri) || o.geri.length < 2) return null;
    var s = M.sabitler(v.ctlLines || []), a = M.kolAraligi(v.ctlLines || []);
    var ylar = { birak: o.birak, olu: o.olu, i1: o.ileri[0], i2: o.ileri[1], g1: o.geri[0], g2: o.geri[1] }, haller = {};
    for (var h in ylar) {
      var y = ylar[h], r = typeof y === 'number' && isFinite(y) ? M.kolSurus(y, s, a) : null;
      if (!r) return null;
      haller[h] = { y: y, hiz: r.hiz, yon: r.yon };
    }
    return { s: s, olcek: M.KOL_OLCEK, haller: haller };
  }
  function surusHali(t) {
    var hal = 'birak';
    SURUS_KARELER.forEach(function (k) { if (k[0] <= t + 1e-6) hal = k[1]; });
    return hal;
  }
  function surusBicim() {
    var d = dersVerisi();
    return (d && d.seriDogru && d.seriDogru[0]) || 'Y ekseni: {sayi} | Hiz: %{sayi}';
  }
  /* Sayının belirtme (540'ı) ve ilgi (480'in) eki: okunuşunun son sözcüğünden (lesson-engine ekDan'ın kalıbı). */
  var EK = {
    i: { bir: ['ı', 'i', 'yi', 'ü', 'ü', 'i', 'yı', 'yi', 'i', 'u'], on: ['', 'u', 'yi', 'u', 'ı', 'yi', 'ı', 'i', 'i', 'ı'], yuz: 'ü', bin: 'i' },
    in: { bir: ['ın', 'in', 'nin', 'ün', 'ün', 'in', 'nın', 'nin', 'in', 'un'], on: ['', 'un', 'nin', 'un', 'ın', 'nin', 'ın', 'in', 'in', 'ın'], yuz: 'ün', bin: 'in' }
  };
  function sayiEk(n, tur) {
    var t = EK[tur];
    if (typeof n !== 'number') return '';
    n = Math.abs(Math.trunc(n));
    var ek = !n ? t.bir[0] : n % 10 ? t.bir[n % 10] : n % 100 ? t.on[(n % 100) / 10] : n % 1000 ? t.yuz : t.bin;
    return '’' + ek;
  }
  var SURUS_YAZI = { birak: 'bırakılmış', olu: 'azıcık itildi', i1: 'ileri itildi', i2: 'ileri itildi', g1: 'geri itildi', g2: 'geri itildi' };
  kaydet('seriSurus', olcumSahnesi({
    p: 's11',
    bolum: ['Kolla tekerlekleri yönet', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nı açıp kumanda kolunu itince Y sayısının ve hızın değiştiğini, tekerleklerin döndüğünü gösteren animasyon',
    hz: 10,
    sure: SURUS_SURE,
    satir: surusBicim,
    // Satır, çıktığı anki hâlin sayılarını taşır: ilk {sayi} Y, ikincisi hız.
    satirAt: function (t) {
      var orn = surusOrnekleri(), bicim = surusBicim();
      if (!orn) return bicim;
      var v = orn.haller[surusHali(t)], sayi = [v.y, v.hiz], i = 0;
      return bicim.replace(/\{sayi\}/g, function (m) { return i < sayi.length ? String(sayi[i++]) : m; });
    },
    panel: function () {
      var orn = surusOrnekleri(), haller = Object.keys(SURUS_YAZI);
      var s = orn ? orn.s : {}, alt = s.geriEsik, ust = s.ileriEsik;
      var bant = orn && typeof alt === 'number' && typeof ust === 'number';
      var oran = function (y) { return +(y / orn.olcek).toFixed(4); };
      var dogru = '<div class="ks-bolge ks-surus-bolge"><span class="ks-dogru ks-bolge-dogru ks-surus-dogru"' +
          (bant ? ' style="--alt: ' + oran(alt) + '; --ust: ' + oran(ust) + '"' : '') + '>' +
          '<i class="ks-bolge-bant"></i>' +
          (bant ? '<b class="ks-esik-isaret is-alt">' + alt + '</b><small class="ks-esik-ad is-alt">geriEsik</small>' +
                  '<b class="ks-esik-isaret is-ust">' + ust + '</b><small class="ks-esik-ad is-ust">ileriEsik</small>' : '') +
          (orn ? haller.map(function (h) {
            return '<b class="ks-surus-isaret" data-hal="' + h + '" data-y="' + orn.haller[h].y + '" style="--konum: ' + oran(orn.haller[h].y) + '"></b>';
          }).join('') : '') +
          '<small class="ks-bolge-yon is-geri">geri</small><small class="ks-bolge-yon is-ileri">ileri</small></span>' +
          '<span class="ks-surus-olu">ölü bölge</span></div>';
      return {
        id: 'surus', sinif: 'ks-seri-surus', baslik: 'Kumanda kolu · Y sayısı', ilk: 'birak', haller: haller,
        resim:
          '<div class="ks-surus-kol"><img src="assets/img/kart/kumanda-kol-orta.webp" alt=""></div>' +
          '<div class="ks-surus-alt">' + dogru + '</div>',
        alt: '<span class="ks-surus-yazilar">' + haller.map(function (h) {
          return '<span data-hal="' + h + '">' + SURUS_YAZI[h] + (orn ? ' · %' + orn.haller[h].hiz : '') + '</span>';
        }).join('') + '</span>'
      };
    },
    olaylar: function () {
      var orn = surusOrnekleri(), s = orn ? orn.s : {};
      var ileri = typeof s.ileriEsik === 'number' ? s.ileriEsik : 'ileriEsik', geri = typeof s.geriEsik === 'number' ? s.geriEsik : 'geriEsik';
      var ekIleri = typeof ileri === 'number' ? sayiEk(ileri, 'i') : '’i', ekGeri = typeof geri === 'number' ? sayiEk(geri, 'in') : '’in';
      return {
        kareler: SURUS_KARELER,
        altyazilar: [
          { t: AKIS_BAS, alt: 'Kol bırakılmış: Y ölü bölgede, hız %0. Tekerlekler durur.', bitis: 8.6 },
          { t: 8.8, alt: 'Kolu azıcık ittik: Y ' + ileri + ekIleri + ' geçmedi, hız hâlâ %0. Burası ölü bölge.', bitis: 10.8 },
          { t: 11.0, alt: 'Y ' + ileri + ekIleri + ' geçince hız artar: iki tekerlek aracı öne itecek yönde döner.', bitis: 14.8 },
          { t: 15.0, alt: 'Bıraktık: hız yine %0.', bitis: 16.3 },
          { t: 16.5, alt: 'Öbür yöne it: Y ' + geri + ekGeri + ' altına inince tekerlekler ters döner.', bitis: 20.3 },
          { t: 20.7, alt: 'Senin ekranında satırlar çok daha hızlı akar; sayılar da biraz farklı olabilir.', bitis: 23.0 },
          { t: 23.0, alt: 'Tekerlekler havadayken kolu yavaşça it: tekerleklere ve Hiz sayısına bak. Kartında dene.', bitis: SURUS_SURE }
        ]
      };
    }
  }));

  /* ------------------------------------------------------------
     Ders 8.2 (dk0100) Adım 5: "Y: … | X: … | Sol: … | Sag: …" satırları ve yanda tek panel (talimat task-7-talimat-8-2.md §5).
     X ve Y sayısı YAZILMAZ: kolun X yönü doğrulanmadı (eksen.md), yazılsa "sağa itince X büyür" iddiası olur; satırda yer tutucu
     ("sayı") kalır. Sol ve Sag eşlemeden bağımsız: DersModel.kolPivot (kodun hesabı) bırakılmış kolda 0 / 0, yana itilmiş kolda
     donusHizi / donusHizi; ileri itişte yalnız "aynı sayı" söylenir (Y bilinmez). Sabit ya da DersModel yoksa yer tutucu akar.
     Panel: AracUstten gelene kadar (R-4 4g) kumanda kolunun karesi ve kolun itiş yazısı; tekerleklerin doğru dönüşü altyazıda.
     Hâl sınıfları #s12-pivot'ta: is-birak, is-saga, is-sola, is-ileri.
     ------------------------------------------------------------ */
  var PIVOT_SURE = 22;
  var PIVOT_KARELER = [[5.2, 'birak'], [8.8, 'saga'], [12.8, 'birak'], [13.6, 'sola'], [16.6, 'birak'], [17.2, 'ileri'], [19.8, 'birak']];
  var PIVOT_YAZI = { birak: 'kol bırakılmış', saga: 'kol sağa itildi', sola: 'kol sola itildi', ileri: 'kol ileri itildi' };
  function pivotBicim() {
    var d = dersVerisi();
    return (d && d.seriDogru && d.seriDogru[0]) || 'Y: {sayi} | X: {sayi} | Sol: {sayi} | Sag: {sayi}';
  }
  /* { birak: hız, yan: hız } ya da null (DersModel, sabitler ya da kolAraligi okunamazsa). */
  function pivotHizlari() {
    var v = dersVeriTam(), M = window.DersModel;
    if (!v || !M || typeof M.kolPivot !== 'function') return null;
    var s = M.sabitler(v.ctlLines || []);
    if (['ileriEsik', 'geriEsik', 'sagaEsik', 'solaEsik', 'maxHiz', 'donusHizi'].some(function (k) { return typeof s[k] !== 'number'; })) return null;
    var orta = Math.round((s.geriEsik + s.ileriEsik) / 2), b = M.kolPivot(orta, orta, s), d = M.kolPivot(orta, s.sagaEsik + 1, s);
    return b && d ? { birak: b.sol.hiz, yan: d.sol.hiz } : null;
  }
  function pivotHali(t) {
    var hal = 'birak';
    PIVOT_KARELER.forEach(function (k) { if (k[0] <= t + 1e-6) hal = k[1]; });
    return hal;
  }
  kaydet('seriPivot', olcumSahnesi({
    p: 's12',
    bolum: ['Tekerleklere bak', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nı açıp kolu sağa, sola ve ileri itince tekerleklerin nasıl dönmesi gerektiğini gösteren animasyon',
    hz: 10,
    sure: PIVOT_SURE,
    satir: pivotBicim,
    satirAt: function (t) {
      var h = pivotHizlari(), hal = pivotHali(t), i = 0;
      var sayi = !h || hal === 'ileri' ? [] : [null, null, hal === 'birak' ? h.birak : h.yan, hal === 'birak' ? h.birak : h.yan];
      return pivotBicim().replace(/\{sayi\}/g, function (m) { var x = sayi[i++]; return typeof x === 'number' ? String(x) : m; });
    },
    panel: function () {
      return {
        id: 'pivot', sinif: 'ks-seri-pivot', baslik: 'Kumanda kolu', ilk: 'birak', haller: Object.keys(PIVOT_YAZI),
        resim: '<div class="ks-pivot-kol"><img src="assets/img/kart/kumanda-kol-orta.webp" alt=""></div>',
        alt: '<span class="ks-pivot-yazilar">' + Object.keys(PIVOT_YAZI).map(function (h) {
          return '<span data-hal="' + h + '">' + PIVOT_YAZI[h] + '</span>';
        }).join('') + '</span>'
      };
    },
    olaylar: function () {
      var h = pivotHizlari(), yan = h ? 'Sol ' + h.yan + ', Sag ' + h.yan : 'Sol ile Sag aynı sayı';
      return {
        kareler: PIVOT_KARELER,
        altyazilar: [
          { t: AKIS_BAS, alt: 'Araç kutuda, tekerlekler havada. Kol bırakılmış: ' + (h ? 'Sol ' + h.birak + ', Sag ' + h.birak + ', ' : '') + 'tekerlekler duruyor.', bitis: 8.6 },
          { t: 8.8, alt: 'Kolu sağa ittik: soldaki teker ileri, sağdaki geri dönmeli. ' + yan + ': aynı hız, zıt yön.', bitis: 12.6 },
          { t: 13.6, alt: 'Sola itince tersi: soldaki geri, sağdaki ileri. Araç olduğu yerde öbür yöne döner.', bitis: 16.4 },
          { t: 17.2, alt: 'İleri itince ikisi de ileri; Sol ile Sag aynı sayı.', bitis: 19.6 },
          { t: 19.8, alt: 'Senin ekranında satırlar çok daha hızlı akar. Kendi aracında dene: tekerlekler böyle mi dönüyor?', bitis: PIVOT_SURE }
        ]
      };
    }
  }));

  /* ------------------------------------------------------------
     Ders 9.1 (dk0110) Adım 5: kodun satırları kendi zamanlarında ve havadaki tekerlekler (talimat task-8-talimat-9-1.md §13.5,
     §R9.5 A). Zaman, sıra, tekrar ve süreler DersModel.rotaAkis'ten (kodun kendisi); model okunamazsa yalnız dersin satırları akar,
     panel durur, altyazıda sayı yok. Panel: iki teker oku (aynı yöne / zıt yöne / duruyor; hangi teker hangi yöne İDDİA EDİLMEZ) ve
     for sayacı. AracUstten (R-4 4g) gelince üstten araç bu kutuya girer. Hâl sınıfları #s13-arac'ta: is-dur, is-duz, is-don.
     ------------------------------------------------------------ */
  var ROTA_AKIS = 0.3;   // ilk seri satırı panel açıldıktan sonra
  function rotaModel() {
    var v = dersVeriTam(), M = window.DersModel;
    var r = v && M && typeof M.rotaAkis === 'function' ? M.rotaAkis(v.ctlLines || []) : null;
    if (r && r.bolumler.some(function (b) { return b.tur === 'karisik'; })) {
      console.error('İzle sahnesi: rota kodunda karışık motor komutu var, rota çizilmedi.');
      return null;
    }
    return r;
  }
  function rotaT(ms) { return AKIS_BAS + ROTA_AKIS + ms / 1000; }
  function rotaSn(ms) { return (ms / 1000).toLocaleString('tr-TR') + ' saniye'; }
  var ROTA_YAZI = { dur: 'duruyor', duz: 'iki teker aynı yöne', don: 'biri ileri, biri geri' };
  kaydet('seriRota', olcumSahnesi({
    p: 's13',
    bolum: ['Havada dene', 'Seri Monitör'],
    aria: 'Arduino IDE\'de Seri Port Ekranı\'nda Dortgen ve Ucgen yazılarını, havadaki tekerleklerin sırasını gösteren animasyon',
    sure: function () { var r = rotaModel(); return r ? rotaT(r.periyot) + 1.5 : 16; },
    akis: function () {
      var r = rotaModel(), d = dersVerisi();
      if (!r) return ((d && d.seriDogru) || []).map(function (m, i) { return { zaman: i ? ROTA_AKIS + (i - 1) * 4 : 0, metin: m }; });
      var ilk = r.seri[0];
      return r.kurulum.map(function (m) { return { zaman: 0, metin: m }; })
        .concat(r.seri.map(function (s) { return { zaman: ROTA_AKIS + s.t / 1000, metin: s.metin }; }))
        .concat(ilk ? [{ zaman: ROTA_AKIS + (ilk.t + r.periyot) / 1000, metin: ilk.metin }] : []);   // döngü başa döner
    },
    panel: function () {
      var r = rotaModel();
      var ok = function (teker) {
        return '<span class="ks-teker" data-teker="' + teker + '"><i class="ks-teker-ok" data-yon="ileri"></i><i class="ks-teker-ok" data-yon="geri"></i></span>';
      };
      return {
        id: 'arac', sinif: 'ks-seri-arac', baslik: 'Tekerlekler (havada)', haller: Object.keys(ROTA_YAZI), ilk: 'dur',
        resim: '<div class="ks-teker-kutu">' + ok('1') + ok('2') + '</div>' +
          (r ? '<div class="ks-sayac-kutu">' + r.donguler.map(function (g, i) {
            var h = '';
            for (var n = 0; n < g.adet; n++) h += '<b id="s13-d' + i + '-' + n + '">' + n + '</b>';
            return '<div class="ks-sayac" id="s13-dongu' + i + '"><span>' + g.sayac + '</span>' + h + '</div>';
          }).join('') + '</div>' : ''),
        alt: '<span class="ks-rota-yazilar">' + Object.keys(ROTA_YAZI).map(function (h) {
          return '<span data-hal="' + h + '">' + ROTA_YAZI[h] + '</span>';
        }).join('') + '</span>'
      };
    },
    ek: function () {
      var r = rotaModel(), o = [];
      if (!r) return o;
      r.donguler.forEach(function (g, i) {
        o.push({ t: rotaT(g.t), sinif: '#s13-dongu' + i, ad: 'is-acik', var: true });
        o.push({ t: rotaT(g.bitis), sinif: '#s13-dongu' + i, ad: 'is-acik', var: false });
        r.bolumler.filter(function (b) { return b.dongu === i; }).forEach(function (b, j, l) {
          if (j && l[j - 1].tekrar === b.tekrar) return;
          o.push({ t: rotaT(b.t), sinif: '#s13-d' + i + '-' + b.tekrar, ad: 'is-on', var: true });
        });
      });
      return o;
    },
    olaylar: function () {
      var r = rotaModel();
      if (!r) {
        return { kareler: [], altyazilar: [
          { t: AKIS_BAS, alt: 'Seri Port Ekranı\'nda sırayla bu yazılar gelir. Kendi ekranında bir sonraki Dortgen\'i bekle.', bitis: 12 },
          { t: 12.2, alt: 'Kendi aracında dene.', bitis: 16 } ] };
      }
      var B = function (dongu, tekrar, tur) {
        return r.bolumler.filter(function (b) { return b.dongu === dongu && b.tekrar === tekrar && b.tur === tur; })[0];
      };
      var duz = B(0, 1, 'duz'), don = B(0, 1, 'don'), uc = B(0, 2, 'duz'), don3 = B(1, 0, 'don');
      var ara = r.bolumler.filter(function (b) { return b.dongu === null; }), ucgen = r.seri[1], kareler = [[5.2, 'dur']];
      r.bolumler.forEach(function (b) { kareler.push([rotaT(b.t), b.tur]); });
      kareler.push([rotaT(r.periyot), r.bolumler[0].tur]);   // döngü başa döner
      var sayac = [];
      for (var n = 0; n < r.donguler[0].adet; n++) sayac.push(n);
      return {
        kareler: kareler,
        altyazilar: [
          { t: AKIS_BAS, alt: 'Seri Port Ekranı\'nda ' + r.seri[0].metin + ' yazdı. Senin ekranında da bir sonraki ' + r.seri[0].metin + '\'i bekle: sıra oradan başlar.', bitis: rotaT(duz.t) - 0.1 },
          { t: rotaT(duz.t), alt: rotaSn(duz.ms) + ': iki teker aynı yöne döner. Yerde olsaydı araç düz giderdi.', bitis: rotaT(don.t) - 0.4 },
          { t: rotaT(don.t) - 0.3, alt: 'Kısa bir duruş, sonra ' + rotaSn(don.ms) + ': biri ileri, biri geri. Yerde olsaydı araç olduğu yerde dönerdi.', bitis: rotaT(uc.t) + uc.ms / 1000 },
          { t: rotaT(uc.t) + uc.ms / 1000 + 0.1, alt: 'Bu ' + r.donguler[0].adet + ' kez olur: sayaç ' + r.donguler[0].sayac + ' = ' + sayac.join(', ') + '. Panelin altında say.', bitis: rotaT(ara[0].t) - 0.1 },
          { t: rotaT(ara[0].t), alt: 'Dörtgen bitti: ' + rotaSn(ara[0].ms) + ' bekler.', bitis: rotaT(ucgen.t) - 0.1 },
          { t: rotaT(ucgen.t), alt: ucgen.metin + ' yazdı: aynı sıra ' + r.donguler[1].adet + ' kez; dönüş biraz daha uzun: ' + rotaSn(don3.ms) + '.', bitis: rotaT(ara[1].t) - 0.1 },
          { t: rotaT(ara[1].t), alt: rotaSn(ara[1].ms) + ' bekler, sonra yine ' + r.seri[0].metin + '.', bitis: rotaT(r.periyot) - 0.1 },
          { t: rotaT(r.periyot), alt: 'Senin tekerleklerin de bu sırayla dönmeli. Sorunun cevabı bu.', bitis: rotaT(r.periyot) + 1.5 }
        ]
      };
    }
  }));

  /* ------------------------------------------------------------
     Ders 9.1 Adım 7 (ders.senYapSahne): zeminde kalibrasyon (talimat §13.6, §R9.5 B). IDE = Ders 1.1 kurulumunun bitiş hâli, editörde
     dersin kodu; "Ayarla" anı 1.1'in olay diliyle (fare, tık, imleç satırı, durum çubuğu). Yeni değer UYDURULMAZ: sayının yerinde
     "sayı". Araç yolu kurulum-sahne.js'in rota olayı; süreler koddan (DersModel.rotaAkis).
     rotaKalibre'nin DÖNÜŞ AÇILARI ÖRNEKTİR: gerçek açı aracın kalibrasyonuna ve zeminine bağlı, bilinmiyor. Ekranda sayı olarak
     YAZILMAZ; yalnız 90° ve 120° (dk'nin hedefleri) yazılır; altyazı "senin aracın farklı dönebilir" der. tests/test-arac.mjs bu
     sayıların hiçbir görünür metinde geçmediğini sınar.
     ------------------------------------------------------------ */
  var ROTA_GORSEL = {
    HIZ: 2,                                   // 2 kat hızlı (altyazı söyler); seriRota gerçek hızda
    ALAN: 400,                                // zemin karesinin viewBox'ı
    KENAR: 0.4,                               // kenar = zeminin bu oranı (z1'in kutusu zemine sığsın)
    DONUS: { ilk: [70, 71, 69, 70],           // kalibre edilmemiş: az döner (dk:82 "az döndüyse büyüt" örneği)
             ayarli: [91, 89, 92, 88],        // gözle 90°'ye yakın, tam değil
             ucgen: [121, 119, 122] }         // oranla hesaplanan süreyle ≈ 120° (dk:88-91)
  };
  function ayarKonumu(kod) {
    var M = window.DersModel, v = dersVeriTam(), d = M && v ? M.sabitler(v.ctlLines || []).sureDon90 : null;
    var i = kod.findIndex(function (s) { return /^\s*const\b.*\bsureDon90\s*=/.test(s); });
    if (typeof d !== 'number' || i < 0) { console.error('rotaKalibre: sureDon90 koddan okunamadı.'); return null; }
    var bas = kod[i].indexOf(String(d), kod[i].indexOf('='));
    return bas < 0 ? null : { satir: i + 1, deger: d, sutun: bas + String(d).length + 1 };
  }
  /* Editör HTML'inde sayının IDE span'ini görünüşsüz sarmalayıcıya alır (IDE çizmez; "sayı" yer tutucusu IDE birliği'nin dili). */
  function ayarSar(html, yer, p) {
    if (!yer) return html;
    var t = document.createElement('template');
    t.innerHTML = html;
    var s = t.content.querySelectorAll('.ks-kodblok > .ks-satir')[yer.satir - 1], hedef = KS.araclar.renklendir(String(yer.deger));
    var span = s && Array.prototype.filter.call(s.querySelectorAll('span'), function (x) { return x.outerHTML === hedef; })[0];
    if (!span) { console.error('rotaKalibre: sureDon90 satırında sayı bulunamadı.'); return html; }
    var sar = document.createElement('span');
    sar.className = 'ks-ayar';
    sar.id = p + '-ayar';
    span.parentNode.insertBefore(sar, span);
    sar.appendChild(span);
    sar.insertAdjacentHTML('beforeend', '<span class="ks-sayi-yer">sayı</span>');
    return t.innerHTML;
  }
  /* Üç koşunun yolları ve işaretlerin yerleri (hepsi aynı integralden); model okunamazsa null. */
  function kalibreYollari() {
    var r = rotaModel(), R = ROTA_GORSEL, A = KS.araclar;
    if (!r || r.donguler.length < 2) return null;
    var ilkDuz = r.bolumler.filter(function (b) { return b.tur === 'duz'; })[0], olcek = R.KENAR * R.ALAN / ilkDuz.ms;
    var yap = function (dongu, acilar) {
      var k = 0;
      return r.bolumler.filter(function (b) { return b.dongu === dongu; }).map(function (b) {
        if (b.tur === 'duz') return { ms: b.ms / R.HIZ, tur: 'duz', uzun: olcek * b.ms };
        if (b.tur === 'don') return { ms: b.ms / R.HIZ, tur: 'don', aci: acilar[k++] };
        return { ms: b.ms / R.HIZ, tur: 'dur' };
      });
    };
    var y2 = yap(0, R.DONUS.ayarli), kutu = A.rotaYolu(y2, [0, 0, 0]).kutu;
    var bas = [(R.ALAN - kutu.w) / 2 - kutu.x, (R.ALAN - kutu.h) / 2 - kutu.y, 0];
    var y1 = yap(0, R.DONUS.ilk), h1 = A.rotaYolu(y1, bas), h2 = A.rotaYolu(y2, bas), son2 = h2.poz(h2.toplam);
    var araB = r.bolumler.filter(function (b) { return b.dongu === null; })[0];
    var y3 = [{ ms: araB.ms / R.HIZ, tur: 'dur' }].concat(yap(1, R.DONUS.ucgen)), bas3 = [son2.x, son2.y, son2.yon], h3 = A.rotaYolu(y3, bas3);
    var ms = 0, ilkDon = 0;
    y3.some(function (b) { if (b.tur === 'don') { ilkDon = ms; return true; } ms += b.ms; return false; });
    return { bas: bas, y1: y1, y2: y2, y3: y3, bas3: bas3, h1: h1, h2: h2, h3: h3, ilkDon: ilkDon, kenar: olcek * ilkDuz.ms };
  }
  kaydet('rotaKalibre', {
    get sure() { return BOLUM_SURE + kalibreZaman().son; },
    imlecBas: [700, 420],
    aria: 'Zeminde dörtgenin köşelerini sureDon90 ile ayarlamayı, sonra üçgeni gösteren animasyon',
    html: function () {
      var A = KS.araclar, kod = A.dersKodu(), y = kalibreYollari(), N = ROTA_GORSEL.ALAN;
      var kap = function (ad) {
        return '<div class="ks-zemin" id="s14-' + ad + '"><svg class="ks-rota-svg" viewBox="0 0 ' + N + ' ' + N + '"><path class="ks-rota-iz"/>' +
          '<g class="ks-rota-arac-g"><path class="ks-rota-nokta" d="M0 -14L10 10L0 5L-10 10Z"/></g></svg></div>';
      };
      var isaret = '';
      if (y) {
        var s = y.h1.poz(y.h1.toplam), b = y.bas, yuzde = function (v) { return (v / N * 100).toFixed(2) + '%'; };
        isaret = '<div class="ks-bosluk-isaret" id="s14-bosluk" style="left:' + yuzde(Math.min(s.x, b[0]) - 16) + ';top:' + yuzde(Math.min(s.y, b[1]) - 16) +
          ';width:' + yuzde(Math.abs(s.x - b[0]) + 32) + ';height:' + yuzde(Math.abs(s.y - b[1]) + 32) + '"></div>';
        var k = y.h3.poz(y.ilkDon), r0 = k.yon * Math.PI / 180, r1 = (k.yon + 120) * Math.PI / 180, R = 42;
        var nk = function (r, u) { return (k.x + Math.sin(r) * u).toFixed(1) + ' ' + (k.y - Math.cos(r) * u).toFixed(1); };
        var ro = (k.yon + 60) * Math.PI / 180;
        isaret += '<div class="ks-aci-hedef" id="s14-aci"><svg viewBox="0 0 ' + N + ' ' + N + '"><path class="ks-aci-duz" d="M' + nk(r0, 0) + 'L' + nk(r0, 70) + '"/>' +
          '<path class="ks-aci-yayi" d="M' + nk(r0, R) + 'A' + R + ' ' + R + ' 0 0 1 ' + nk(r1, R) + '"/></svg>' +
          '<b style="left:' + yuzde(k.x + Math.sin(ro) * 74) + ';top:' + yuzde(k.y - Math.cos(ro) * 74) + '">120°</b></div>';
      }
      return A.ide(Object.assign({}, A.KURULUM_SONU, {
        p: 's14', durum: A.sonKonum(kod),
        kod: ayarSar(A.kodBlok(kod, { etkin: 'son' }), ayarKonumu(kod), 's14'),
        cikti: A.ciktiYuklendi('s14'),
        // Sunum katmanı (zemin ve yol; IDE değil): ekran katmanında, kameradan bağımsız.
        ek: '<div class="ks-kartpanel ks-zemin-panel ks-ekran-sabit" id="s14-zemin"><div class="ks-kartpanel-bas">Araç yerde</div>' +
          '<div class="ks-kartpanel-resim">' + kap('z1') + kap('z2') + kap('z3') + isaret + '</div>' +
          '<div class="ks-kartpanel-alt ks-serit" id="s14-serit"><span id="s14-d1">Tahmin et</span><i>→</i><span id="s14-d2">Dene</span><i>→</i>' +
          '<span id="s14-d3">Ayarla</span><i id="s14-basa">↺</i></div></div>'
      }));
    },
    get olaylar() {
      var A = KS.araclar, y = kalibreYollari(), kod = A.dersKodu(), yer = ayarKonumu(kod), z = kalibreZaman(), o = [];
      var etkin = function (n) { return '#s14-editor .ks-kodblok > .ks-satir:nth-child(' + n + ')'; };
      var dugum = function (t, k) { [1, 2, 3].forEach(function (n) { o.push({ t: t, sinif: '#s14-d' + n, ad: 'is-on', var: n === k }); }); };
      var gor = function (t, ad, sinif, v) { o.push({ t: t, sinif: '#s14-' + ad, ad: sinif, var: v }); };
      o.push({ t: 0, ac: '#s14-zemin' });
      dugum(0, 1);
      o.push({ t: 0, alt: 'Yerde, ' + ROTA_GORSEL.HIZ + ' kat hızlı.' + (yer ? ' Kodda sureDon90 = ' + yer.deger + ': bu bir tahmin.' : ''), bitis: z.z1 + 5 });
      dugum(z.z1, 2);
      gor(z.z1, 'z1', 'is-acik', true);
      if (y) o.push({ t: z.z1, rota: '#s14-z1', yol: y.y1, bas: y.bas });
      gor(z.bosluk, 'bosluk', 'on', true);
      o.push({ t: z.bosluk, vurgu: '#s14-bosluk', bitis: z.ayar });
      gor(z.ayar, 'bosluk', 'on', false);
      o.push({ t: z.bosluk, alt: 'İlk deneme: köşeler 90° değil, şekil kapanmadı.', bitis: z.ayar });
      dugum(z.ayar, 3);
      o.push({ t: z.ayar, alt: 'Az döndü: sureDon90\'ı büyüt. Çok dönseydi küçültecektin.', bitis: z.dene });
      if (yer) {
        o.push({ t: z.ayar, kam: '#s14-ayar', z: 1.8, d: 0.9 });
        o.push({ t: z.ayar + 0.3, sekil: 'yazi' });
        o.push({ t: z.ayar + 0.9, imlec: '#s14-ayar', d: 0.6 });
        o.push({ t: z.ayar + 0.9, tik: 'sol' });
        o.push({ t: z.ayar + 0.9, sinif: etkin(kod.length), ad: 'ks-etkin', var: false });
        o.push({ t: z.ayar + 0.9, sinif: etkin(yer.satir), ad: 'ks-etkin', var: true });
        o.push({ t: z.ayar + 0.9, metin: '#s14-durum', deger: 'Satır ' + yer.satir + ', Sütun ' + yer.sutun });
        gor(z.ayar + 1.0, 'ayar', 'is-ayarli', true);
        o.push({ t: z.ayar + 1.0, vurgu: '#s14-ayar', bitis: z.ayar + 2.6 });
        o.push({ t: z.dene, kam: null, d: 0.9 });
        o.push({ t: z.dene, sekil: 'ok' });
      }
      dugum(z.dene, 2);
      o.push({ t: z.dene, parla: '#s14-basa' });
      o.push({ t: z.dene, alt: 'Kodu yükle, aracı yere koy, yine izle.', bitis: z.z2 });
      gor(z.z2, 'z1', 'is-soluk', true);
      gor(z.z2, 'z2', 'is-acik', true);
      if (y) o.push({ t: z.z2, rota: '#s14-z2', yol: y.y2, bas: y.bas });
      o.push({ t: z.z2son + 0.2, alt: 'Gözle 90°\'ye yakın: dörtgen neredeyse kapandı. Tam olmak zorunda değil.', bitis: z.z3 });
      gor(z.z3, 'z1', 'is-acik', false);
      gor(z.z3, 'z2', 'is-soluk', true);
      gor(z.z3, 'z3', 'is-acik', true);
      if (y) {
        o.push({ t: z.z3, rota: '#s14-z3', yol: y.y3, bas: y.bas3 });
        gor(z.z3 + y.ilkDon / 1000, 'aci', 'on', true);
      }
      o.push({ t: z.z3, alt: 'Üçgen: sureDon120 sureDon90\'dan oranla hesaplanır; araç her köşede 120° döner.', bitis: z.z3son + 0.1 });
      o.push({ t: z.z3son + 0.15, alt: 'Senin aracın farklı dönebilir: sayıyı kendi aracında bul.', bitis: z.son });
      return [{ t: 0, bolum: 'Köşeleri ayarla', no: 'Sen Yap', bitis: 2.6 }].concat(A.parca(BOLUM_SURE, o));
    }
  });
  /* rotaKalibre'nin anları (yerel): koşuların süresi kodun süresi ÷ HIZ. */
  function kalibreZaman() {
    var y = kalibreYollari(), tD = y ? y.h2.toplam / 1000 : 5.2, tU = y ? y.h3.toplam / 1000 : 5.2, z = { z1: 0.3 };
    z.bosluk = z.z1 + tD + 0.1;
    z.ayar = z.z1 + tD + 2.5;
    z.dene = z.ayar + 3;
    z.z2 = z.dene + 2;
    z.z2son = z.z2 + tD;
    z.z3 = z.z2son + 2.8;
    z.z3son = z.z3 + tU;
    z.son = z.z3son + 2.85;
    return z;
  }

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
