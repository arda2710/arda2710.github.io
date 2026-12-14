/* ============================================================
   DERSLER — ders listesinin TEK kaynağı (2026-10-19)
   ============================================================
   Arda: "kodlar karışık olmasın, dersler.js'de topla". Bu dosyadan
   önce liste ~20 yerde elle yazılıydı (portal, sekmeler, rozet albümü,
   yönetici, senkron anahtarları, sunucu izin listesi, araçlar,
   testler); yeni ders eklerken biri unutulunca sessiz hata çıkıyordu.

   Yeni ders eklemenin bütün adımları: README.md → "Yeni ders ekleme"
   (tarif tek yerde; burada ikinci kopyası tutulmaz, iki kopya ayrışıyordu).
   Listeyi OKUYAN dosyalara (portal, sekmeler, rozet albümü, yönetici,
   ilerleme anahtarları, araçlar) ders yazılmaz; tests/test-dersler.mjs
   taramayla denetler. Derse özel olan (sayfası, verisi, rozet amblemi,
   modül rengi) dersin kendi dosyalarında kalır; README hepsini sayar.

   Türetilen adlar (YAZILMAZ, değiştirilmez — kayıtlı ilerleme ve quiz
   cevap hash'leri ilk üçüne bağlı):
     on            'l11'                       XP / devam öneki (numarada iki
                                                basamaklı parça varsa ayırıcılı:
                                                'l1_11', 'l11_1' çakışmasın)
     quizAnahtari  'quiz_lesson_1_1_passed'    aynı zamanda cevap hash tuzu
     rozetAnahtari 'badge_lesson_1_1'
     veriAdi       'LESSON_DATA_1_1'           veri dosyasının window adı
     tireli        '1-1'                       dosya adlarındaki numara (rozet
                                                resmi, AI soru anahtarı)
     veriDosyasi   'assets/data/lesson-1-1.js'
   Liste türetmeden sonra dondurulur (Object.freeze): bir tüketici sıralarsa
   ya da alan yazarsa sessizce kaymaz, hata verir.

   Düz script: <script> ile senkron yüklenir (file:// de açılır), Node
   araçları da vm ile okur (tools/dersler-oku.mjs). Her sayfada storage.js'ten
   ÖNCE gelir.
   ============================================================ */
(function (kok) {
  'use strict';

  /* Modül kartları (portal) buradan üretilir. Yalnız dersi olan modül görünür. */
  var MODULLER = [
    { no: 1, baslik: 'Modül 1: LED', alt: 'Temel Donanım & Algoritma — Deneyap Mini v2 ile başlangıç yolculuğu.' },
    { no: 2, baslik: 'Modül 2: LED + Seri Port', alt: 'Kartın içinde ne oluyor? Kart bilgisayara yazı göndersin, sen oku.' },
    { no: 3, baslik: 'Modül 3: Buton', alt: 'Kart artık seni dinliyor: buton, dijital giriş ve karar verme.' },
    { no: 4, baslik: 'Modül 4: Buton + Seri Port', alt: 'Butona kaç kez basıldı? Kart sayar, ekrana yazar.' },
    { no: 5, baslik: 'Modül 5: Işık Sensörü (LDR)', alt: 'Kart ışığı ölçer: analog giriş ve sayılarla karar.' },
    { no: 6, baslik: 'Modül 6: Kumanda Kolu', alt: 'Deneyap Kumanda Kolu: kolu oynat, kart sayıyı okusun.' },
    { no: 7, baslik: 'Modül 7: Motor Sürücü', alt: 'Motorlar dönüyor: Deneyap Çift Kanallı Motor Sürücü.' },
    { no: 8, baslik: 'Modül 8: Robot Araç — Kumanda', alt: 'Kumanda kolunu ve motorları birleştir, aracını sür.' },
    { no: 9, baslik: 'Modül 9: Robot Araç — Kodla Rota', alt: 'Aracın yolunu kodla çiz: kare, üçgen, yay.' }
  ];

  /* Öğrenci sırası. Bir dersin sekmesi, listede kendinden öncekinin
     rozetiyle açılır. `kanca`: bu dersi bir önceki dersin sonunda
     tanıtan cümle. `kancaBaslik` (isteğe bağlı): o kartın başlığı; yoksa
     "Sıradaki: Ders N — ad" ("Modül N tamam!" öneki ayrıca eklenir).
     2.1, 2.2 ve 3.1'dekiler, liste tek kaynağa taşınmadan önceki kart
     başlıklarını birebir korur (2026-10-19); yeni derse yazmak gerekmez.
     Araya ders girerse bir sonraki dersin kancası (ve kancaBaslik'i) yeni
     komşusuna göre gözden geçirilir.
     `sekme`: üst sekmedeki kısa ad. */
  var LISTE = [
    { id: '1_1', no: '1.1', modul: 1, sayfa: 'index.html', ikon: 'icon-bulb',
      ad: "Deneyap Mini'nin Dahili LED'i", sekme: 'Dahili LED', rozet: 'İlk Kıvılcım',
      aciklama: 'Dahili LED kontrolü, HIGH/LOW mantığı, gecikme hesabı ve frekans illüzyonu.',
      donanim: "Web'den kodu kopyala → Arduino IDE'ye yapıştır → Mavi LED'in yanıp sönmesini gözle.",
      kanca: '' },
    { id: '1_2', no: '1.2', modul: 1, sayfa: 'lesson-1-2.html', ikon: 'icon-breadboard',
      ad: 'Harici LED Devresi', sekme: 'Harici LED', rozet: 'İkinci Kıvılcım',
      aciklama: 'Breadboard yapısı, anot/katot kutupları, koruyucu direnç mantığı.',
      donanim: "Animasyonlu rehberle devreyi kur → Kodu yapıştır → Harici LED'i çalıştır.",
      kanca: "Kendi LED'ini devreye bağlayıp yakacaksın. Hazır mısın?",
      merak: 'Kartın içindeki LED yerine, masana kendi taktığın bir LED’i yakabilir misin?' },
    /* 1.3 ve sonrası: numara ve sıra dk deposundaki Portal-Ders-Haritasi.md'den
       (Özgür, 2026-09-24 — 12 modüllü yapı). Modül 1 yalnızca LED; seri port
       Modül 2'ye taşındı. */
    { id: '1_3', no: '1.3', modul: 1, sayfa: 'lesson-1-3.html', ikon: 'icon-zap',
      ad: "LED'i Hızlandır", sekme: "LED'i Hızlandır", rozet: 'Üçüncü Kıvılcım',
      aciklama: "delay() ile hız merdiveni: LED'in söndüğünü artık göremediğin hızı (görme eşiği) kendin bul.",
      donanim: "Ders 1.2'nin devresi aynen kalır → delay sayısını küçült → eşiği defterine yaz.",
      kanca: "Devren aynen kalıyor. LED'i hızlandırıp söndüğünü artık göremediğin hızı bulacaksın.",
      merak: 'LED’i hızlandırırsan bir yerden sonra gözün sönmeyi göremez. O hız ne kadar?' },
    { id: '1_4', no: '1.4', modul: 1, sayfa: 'lesson-1-4.html', ikon: 'icon-repeat',
      ad: 'İki LED', sekme: 'İki LED', rozet: 'Dördüncü Kıvılcım',
      aciklama: "İkinci LED D6'ya; iki LED birbirinin zıttı çalışır, pinlere sayı yerine isim verilir.",
      donanim: "İkinci LED'i D6'ya ekle → biri yanarken öteki sönsün → pinlere isim ver.",
      kanca: 'İkinci LED geliyor: biri yanarken öteki sönecek.',
      merak: 'İki LED’i aynı anda, biri yanarken öteki sönecek şekilde çalıştırabilir misin?' },
    { id: '1_5', no: '1.5', modul: 1, sayfa: 'lesson-1-5.html', ikon: 'icon-broadcast',
      ad: 'Kara Şimşek', sekme: 'Kara Şimşek', rozet: 'Beşinci Kıvılcım',
      aciklama: 'Dört LED arasında gidip gelen ışık; kodun neden uzadığını görmek (kod tekrarı).',
      donanim: "Dört LED'i tek sıraya diz (D5/D6/D9/D10) → ışığı sağa sola koştur.",
      kanca: 'Dört LED arasında gidip gelen bir ışık.',
      merak: 'Dört LED’in arasında ışığı bir uçtan öbür uca koşturabilir misin?' },
    { id: '1_6', no: '1.6', modul: 1, sayfa: 'lesson-1-6.html', ikon: 'icon-dice',
      ad: 'Trafik Lambası', sekme: 'Trafik Lambası', rozet: 'Altıncı Kıvılcım',
      aciklama: 'Kırmızı, sarı ve yeşil rolleriyle gerçek bir trafik lambası; öğrendiklerini tek işte birleştir.',
      donanim: "Trafik lambası modülünü breadboard'a tak, R/Y/G'yi D5/D6/D9'a bağla → 4 sn kırmızı, 3 sn yeşil, 1 sn sarı.",
      kanca: 'Trafik lambası modülünün kırmızı, sarı ve yeşil ışığı gerçek bir trafik lambası gibi çalışacak.',
      merak: 'Bir trafik lambası modülüyle kavşaktaki ışıkları sen yönetebilir misin?' },
    /* Modül 2: LED + Seri Port (haritada 2.1 dk0040, 2.2 dk0160). */
    { id: '2_1', no: '2.1', modul: 2, sayfa: 'lesson-2-1.html', ikon: 'icon-search',
      ad: "LED Durumunu Seri Monitör'e Yaz", sekme: 'Seri Monitör', rozet: 'Yedinci Kıvılcım',
      aciklama: 'Kart bilgisayara yazı gönderir: LED yanınca YANDI, sönünce SONDU. Seri Monitör ve 115200 hızı.',
      donanim: "Tek LED D5'te (1.6'nın devresi duruyorsa sökme) → kodu yükle → Seri Port Ekranı'nı aç.",
      kanca: "Altı dersin hepsini bitirdin. Modül 2'de kartın sana ne yaptığını bilgisayar ekranına yazacak: Seri Monitör.",
      kancaBaslik: 'Sıradaki: Ders 2.1',
      merak: 'Kartın sana ne yaptığını bilgisayar ekranına yazabilir mi?' },
    { id: '2_2', no: '2.2', modul: 2, sayfa: 'lesson-2-2.html', ikon: 'icon-dice',
      ad: 'Trafik Lambası Rengini Yazsın', sekme: 'Rengini Yazsın', rozet: 'Sekizinci Kıvılcım',
      aciklama: "Trafik lambası çalışırken yanan rengin adı Seri Monitör'e gelir: KIRMIZI, YESIL, SARI.",
      donanim: "1.6'nın trafik lambası modülü duruyorsa dokunma → kodu yükle → Seri Port Ekranı'nı 115200'de aç.",
      kanca: 'Kartın konuşmayı öğrendi. Şimdi trafik lambası hangi renkte olduğunu ekrana yazacak.',
      kancaBaslik: 'Sıradaki: Ders 2.2, Trafik Lambası Rengini Yazsın',
      merak: 'Trafik lambası hangi renkte olduğunu ekrana kendisi yazabilir mi?' },
    /* Modül 3: Buton (haritada 3.1 dk0050). İçerik önkoşulu 2.1 (Ortak, 2026-10-06);
       sekme kilidi sıralı olduğu için 2.2'den sonra açılır. */
    { id: '3_1', no: '3.1', modul: 3, sayfa: 'lesson-3-1.html', ikon: 'icon-bulb',
      ad: 'Butona Basınca LED Yansın', sekme: 'Buton', rozet: 'Dokuzuncu Kıvılcım',
      aciklama: 'Kart ilk kez dışarıdan bilgi okur: digitalRead, INPUT ve if / else. 10K pull-down direnç.',
      donanim: "LED D9'da, buton D10'da → butona basılı tut → LED parmağını takip etsin.",
      kanca: 'Kartın konuşmayı öğrendi. Şimdi dinlemeyi öğrenecek: butona basınca LED yansın.',
      kancaBaslik: 'Sıradaki: Ders 3.1, Buton',
      merak: 'Kart seni dinleyebilir mi? Butona basınca LED’i sen yak.' },
    /* Modül 6–9: numara ve sıra Portal-Ders-Haritasi.md'den (Özgür, 2026-09-24). Modül 4 ve 5'te
       üretilmiş ders yok; sekme kilidi sıralı olduğu için 6.1, 3.1'in rozetiyle açılır. Rozet adları
       geçici (Arda değiştirebilir). Plan: docs/superpowers/plans/2026-10-19-yeni-dersler-6-9.md §1.4. */
    { id: '6_1', no: '6.1', modul: 6, sayfa: 'lesson-6-1.html', ikon: 'icon-broadcast',
      ad: 'Kumanda Kolunu Oku', sekme: 'Kumanda Kolu', rozet: 'Onuncu Kıvılcım',
      aciklama: "Kart bir hareketi sayıya çevirir: Deneyap Kumanda Kolu, I2C kablosu ve Seri Monitör'de değişen Y sayısı.",
      donanim: "3.1'in devresi yerinde kalır → USB'yi çıkar, kumanda kolunu I2C kablosuyla karta bağla → kodu yükle, kolu oynat.",
      kanca: 'Buton yalnız iki şey söylüyordu: basılı ya da değil. Kumanda kolu ne kadar itildiğini bir sayıyla söyleyecek.',
      merak: 'Kolu ne kadar ittiğini kart bir sayıyla söyleyebilir mi?' },
    { id: '6_2', no: '6.2', modul: 6, sayfa: 'lesson-6-2.html', ikon: 'icon-bulb',
      ad: 'Kumanda Koluyla LED Parlaklığı', sekme: 'LED Parlaklığı', rozet: 'On Birinci Kıvılcım',
      aciklama: "Kolun sayısı LED'in ne kadar parlayacağına karar verir: if ile eşik, map ile aralık çevirme, analogWrite ile parlaklık.",
      donanim: "USB'yi çıkar → LED kablosunu D9'dan MI'ya (kodda D5) taşı, kumanda kolu bağlı kalsın → kodu yükle, kolu it.",
      kanca: "Kolun sayısını okudun. Şimdi o sayı LED'in ne kadar parlayacağına karar verecek.",
      merak: 'LED yalnız yanıp sönmez: kolu ittikçe yavaş yavaş parlayabilir mi?' },
    { id: '7_1', no: '7.1', modul: 7, sayfa: 'lesson-7-1.html', ikon: 'icon-bolt',
      ad: 'Motor Sürücüyle İleri, Dur, Geri', sekme: 'Motor Sürücü', rozet: 'On İkinci Kıvılcım',
      aciklama: "Kart ilk kez hareket verir: motor sürücü I2C ile komut alır, iki motoru powerbank'ın gücüyle döndürür; motorlar karşılıklı takılı.",
      donanim: "USB'yi çıkar → sürücüyü I2C ile bağla, motor kablolarını ve güç kablosunu sürücüye sık → güç fişi çıkıkken, tekerlekler havada kodu yükle → fişi powerbank'a tak.",
      kanca: 'Şimdiye kadar kart ışık yaktı ve sayı okudu. Şimdi ilk kez bir şeyi hareket ettirecek: aracın iki motorunu.',
      merak: 'Kart bir aracın tekerleklerini önce ileri, sonra geri döndürebilir mi?' },
    { id: '8_1', no: '8.1', modul: 8, sayfa: 'lesson-8-1.html', ikon: 'icon-play',
      ad: 'Kumandayla İleri ve Geri', sekme: 'İleri / Geri', rozet: 'On Üçüncü Kıvılcım',
      aciklama: 'Kolu ittiğin kadar tekerlekler hızlanır, bırakınca durur: ölü bölge, map ve constrain, en fazla %20 hız.',
      donanim: "Kartı, sürücüyü, kumanda kolunu ve powerbank'ı araca kur → güç fişi çıkıkken yükle → tekerlekler havadayken fişi tak, kolu it.",
      kanca: 'Motorlar sabit komutla döndü. Şimdi aracın üstündeki kumanda koluyla tekerlekleri sen yöneteceksin.',
      merak: 'Kolu ne kadar itersen tekerlekler o kadar hızlı dönebilir mi?' },
    { id: '8_2', no: '8.2', modul: 8, sayfa: 'lesson-8-2.html', ikon: 'icon-repeat',
      ad: 'Kumandayla Sağa ve Sola', sekme: 'Sağa / Sola', rozet: 'On Dördüncü Kıvılcım',
      aciklama: "Kolu yana ittiğinde araç olduğu yerde döner: X ekseni ve pivot dönüş; araç artık powerbank'la, kablosuz sürülür.",
      donanim: "8.1'in aracı → kodu bilgisayardan yükle, havada iki yönü dene → fişi çek, kartı kart kablosuyla powerbank'a bağla → yere koy, fişi tak, sür.",
      kanca: 'Kol tekerlekleri ileri geri döndürüyor. Şimdi araç olduğu yerde dönmeyi öğrenecek, sonra onu yerde süreceksin.',
      merak: 'Araç hiç ilerlemeden olduğu yerde dönebilir mi?' },
    { id: '9_1', no: '9.1', modul: 9, sayfa: 'lesson-9-1.html', ikon: 'icon-dice',
      ad: 'Kodla Dörtgen ve Üçgen', sekme: 'Dörtgen / Üçgen', rozet: 'On Beşinci Kıvılcım',
      aciklama: 'Kumanda kolu kullanılmaz: araç kodla, kendi kendine dörtgen ve üçgen çizer. for döngüsü, dış açı ve kalibrasyon.',
      donanim: "Kodu yükle, havada dene → fişi çek, kartı kart kablosuyla powerbank'a bağla → aracı geniş, boş zemine koy, güç fişini tak → köşeler 90°'ye yaklaşana kadar sureDon90'ı ayarla.",
      kanca: 'Aracı sen sürdün. Şimdi kodla kendi kendine şekil çizecek.',
      merak: 'Araç sen dokunmadan yerde bir kare çizebilir mi?' }
  ];

  LISTE.forEach(function (d, i) {
    d.sira = i + 1;
    /* Tek basamaklı parçalar bugünkü kayıtlı önek ('l11'); iki basamaklı
       parçası olan numara ayırıcıyla ('l1_11', 'l11_1'), yoksa ikisi de
       'l111' olurdu ve XP/devam kayıtları iki ders arasında paylaşılırdı. */
    d.on = 'l' + (/^\d_\d$/.test(d.id) ? d.id.replace('_', '') : d.id);
    d.quizAnahtari = 'quiz_lesson_' + d.id + '_passed';
    d.rozetAnahtari = 'badge_lesson_' + d.id;
    d.veriAdi = 'LESSON_DATA_' + d.id;
    d.tireli = d.id.replace('_', '-');
    d.veriDosyasi = 'assets/data/lesson-' + d.tireli + '.js';
  });
  /* Türetmeden sonra dondur: tüketiciler (portal, albüm, sekmeler) listenin
     KENDİSİNİ okuyor; biri sıralar ya da alan yazarsa sira'ya bağlı
     onceki/sonraki her yerde kayardı. Donmuşken bu, sessiz kayma yerine hata. */
  LISTE.forEach(Object.freeze);
  Object.freeze(LISTE);
  MODULLER.forEach(Object.freeze);
  Object.freeze(MODULLER);

  /* id ('1_1'), numara ('1.1'), önek ('l11') ya da sayfa adıyla bulur.
     Nesne verilirse: listedeki satırın kendisi olduğu gibi döner; bir KOPYA
     (ör. ders-sira.js'teki `ders`) id'sinden (yoksa numarasından) listedeki
     asıl satıra çevrilir. Kopyayı olduğu gibi döndürmek, sira'sı olmayan
     nesneyle onceki/sonraki/sonrakiBilgi'yi hatasız ama YANLIŞ çalıştırıyordu
     (2.1'in kopyası "Bütün dersleri bitirdin!" diyordu). */
  function bul(x) {
    if (x && typeof x === 'object') {
      if (LISTE.indexOf(x) !== -1) return x;
      x = x.id || x.no;
    }
    var s = String(x == null ? '' : x);
    for (var i = 0; i < LISTE.length; i++) {
      var d = LISTE[i];
      if (d.id === s || d.no === s || d.on === s || d.sayfa === s) return d;
    }
    return null;
  }
  function onceki(x) { var d = bul(x); return d && d.sira > 1 ? LISTE[d.sira - 2] : null; }
  function sonraki(x) { var d = bul(x); return d && d.sira < LISTE.length ? LISTE[d.sira] : null; }
  function modul(no) {
    for (var i = 0; i < MODULLER.length; i++) if (MODULLER[i].no === no) return MODULLER[i];
    return null;
  }
  function modulDersleri(no) { return LISTE.filter(function (d) { return d.modul === no; }); }

  /* Bu sayfanın dersi: önce yüklenen veri dosyası (her sayfa yalnız kendi
     verisini yükler), yoksa adres; birden çok veri yüklüyse adres seçer.
     Veri dersler.js'ten SONRA yüklendiği için sayfa betikleri bunu init
     anında (ya da ilk kullanımda) çağırır, dosya başında değil. */
  function sayfadaki() {
    var yuklu = LISTE.filter(function (d) { return !!kok[d.veriAdi]; });
    if (yuklu.length === 1) return yuklu[0];
    var adres = adrestekiDers();
    if (!yuklu.length) return adres;
    return adres && yuklu.indexOf(adres) !== -1 ? adres : yuklu[0];
  }
  /* Adresteki sayfa adı. Büyük/küçük harf farkı ('Lesson-1-2.html') ve
     uzantısız adres (GitHub Pages /lesson-1-2'yi de sunar) tanınır; bozuk
     %-kodu hata atmaz (sayfa adları ASCII, ham yol yeter). */
  function adrestekiDers() {
    var yol = (kok.location && kok.location.pathname) || '';
    try { yol = decodeURIComponent(yol); } catch (e) { /* ham yol */ }
    var ad = yol.split('/').pop().toLowerCase();
    if (!ad) return null;
    if (!/\.html$/.test(ad)) ad += '.html';
    for (var i = 0; i < LISTE.length; i++) if (LISTE[i].sayfa.toLowerCase() === ad) return LISTE[i];
    return null;
  }
  function veri(x) { var d = bul(x); return d ? kok[d.veriAdi] || null : null; }

  function rozetVar(x) {
    var d = bul(x), S = kok.Store;
    return !!(d && S && S.get(d.rozetAnahtari) === 'earned');
  }

  /* Hesapla taşınan ders anahtarları (storage.js PROGRESS_KEYS, sunucu izin listesi). */
  function ilerlemeAnahtarlari() {
    return LISTE.map(function (d) { return d.rozetAnahtari; })
      .concat(LISTE.map(function (d) { return d.quizAnahtari; }));
  }

  /* Ders sonundaki "Sıradaki" kartı ve son adımdaki İleri düğmesi.
     Modül değişiyorsa "Modül N tamam!"; liste bitmişse portala döner. */
  function sonrakiBilgi(x) {
    var d = bul(x), s = sonraki(d);
    if (!d) return null;
    /* Son ders: "yakında" denmez (Arda, 2026-09-28: olmayan ders görünmesin).
       "Bütün dersleri bitirdin!" yalnız öbür derslerin HEPSİNİN rozeti varsa:
       portal dersleri kilitlemiyor, çocuk son derse doğrudan gelip onu
       bitirebilir (albümde boş çerçeveler dururken "hepsini bitirdin" yalan
       olurdu). Bu dersin kendi rozetine bakılmaz: kart, rozet yazılmadan
       önce çiziliyor. */
    if (!s) {
      var hepsi = LISTE.every(function (o) { return o === d || rozetVar(o); });
      return { href: 'portal.html#modul' + d.modul, label: 'Müfredata dön',
        baslik: hepsi ? 'Bütün dersleri bitirdin!' : 'Son dersi bitirdin!',
        metin: hepsi ? 'Portala dön, rozet albümüne bak. Bitirdiğin her derse istediğin zaman geri dönebilirsin.'
          : 'Portala dön, rozet albümüne bak: boş çerçeveler henüz bitirmediğin dersler.',
        merak: '' };
    }
    var modulBitti = s.modul !== d.modul;
    return { href: s.sayfa, label: 'Sıradaki derse geç: Ders ' + s.no,
      baslik: (modulBitti ? 'Modül ' + d.modul + ' tamam! ' : '') + (s.kancaBaslik || 'Sıradaki: Ders ' + s.no + ' — ' + s.ad),
      metin: s.kanca, merak: s.merak || '' };
  }

  var Dersler = {
    MODULLER: MODULLER,
    LISTE: LISTE,
    bul: bul,
    onceki: onceki,
    sonraki: sonraki,
    modul: modul,
    modulDersleri: modulDersleri,
    sayfadaki: sayfadaki,
    veri: veri,
    rozetVar: rozetVar,
    ilerlemeAnahtarlari: ilerlemeAnahtarlari,
    sonrakiBilgi: sonrakiBilgi
  };
  kok.Dersler = Dersler;
  if (typeof module !== 'undefined' && module.exports) module.exports = Dersler;
})(typeof window !== 'undefined' ? window : globalThis);
