/* ============================================================
   DEVRE KURMA ŞEMASI — adım adım etkileşimli SVG
   ============================================================
   Ders 1.2'nin sol panelindeki statik PNG'nin yerini alır.
   Çocuk her adımda parçanın YERLEŞTİĞİNİ ve kablonun ÇİZİLDİĞİNİ
   görür; devre tamamlanınca akım D5'ten çıkıp GND'ye döner.

   Kullanım:
     var wd = WiringDiagram.mount({
       container: document.getElementById('simulationBox'),
       steps: lessonData.wiringSteps   // dersin verisi (Ders 1.2: 5 madde)
     });
     wd.setStep(0);   // dışarıdan senkron (ders adımına bağlamak için)

   Bağımlılık yok. fx.js varsa kutlama/ses için kullanılır, yoksa sessizce
   atlanır. file:// ile çalışır, build gerekmez.

   ÖLÇÜ NOTU (viewBox -172 -16 730 302 = VB_TABAN; kumanda kolu düzeninde
   (6.1+) kadraj düzenden gelir, KOL_DUZEN; T1a'da sabit: laptop + breadboard + kol):
     breadboard x 44..546, y 14..272 (BB_KUTU); orta kanal y 135..151
     güç rayları y 30/42 (üst) ve 244/256 (alt) — bu derste BOŞ
     sütunlar   x = 70 + i*15.4  (i = 0..29) — adım kartın pin adımıyla AYNI
     üst satırlar y = 66, 81.4, 96.8, 112.2, 127.6
     kart       breadboard'a TAKILI: x 84.2..352.2, y 69.1..209.1
     satır harfleri: ROW_UP j i h g f (j en üstte), ROW_DOWN e d c b a
     KART 180 DERECE DÖNÜK (port solda, D5 aşağıda), bu yüzden pinleri
     ALT blokta: satır b'yi (y 204.6) DOLDURUYOR — o sütunlarda tek boş
     delik a (y 220). Kartın DIŞINDAKİ sütunlarda beş satır da boş.
     LED ve direnç ÜST blokta kaldı; kablolar kartın SAĞINDAN dolaşıyor.
   Devrenin kurulduğu satırlar:
     y 66   (SIRA_DIS / SIRA_KART) — LED bacakları, siyah kablonun direnç
            ucu, ve İKİ kablonun da KART ucu
     y 81.4 (SIRA_IC / SIRA_PIN)   — direnç, kabloların LED/direnç ucu
            (kartın dışındaki sütunlarda); kartın altında ise pin sırası
   Aynı sütundaki delikler bağlıdır; kartın pinleri de aynı sütunlarda:
     D5 (kartta Mİ) COL[11] ; GND COL[6] — ÖLÇÜLDÜ; pin b'de, kablo a'da
     (GND artık Mİ'nın SOLUNDA: kart dönünce alt sıra ters çevrildi)
     LED anot COL[20] ; LED katot COL[22] ; direnç sağ ucu COL[26]
   ============================================================ */

(function (global) {
  'use strict';

  /* ---- IZGARA ----
     Kart artık breadboard'a TAKILI (Arda: "Deneyap kart breadboard'a da
     takılı olmalı"; dersin kendi devre görseli de böyle:
     assets/img/ders1-2-devre.png). Bunun bir zorunluluğu var: breadboard'un
     sütun adımı kartın PİN ADIMIYLA aynı olmalı, yoksa kart delikere
     oturmaz. Kartın pin adımı 15.4 birim (bkz. board-svg.js), o yüzden
     sütunlar da 15.4 adımla dizildi — eski 27 birimlik keyfi adım gitti.
     30 sütun: gerçek orta boy breadboard'da da 30 var. */
  var P = 15.4;
  var COL = (function () { var a = [], i; for (i = 0; i < 30; i++) a.push(+(70 + i * P).toFixed(1)); return a; })();
  var ROW_UP = [66, 81.4, 96.8, 112.2, 127.6];
  var ROW_DOWN = [158.4, 173.8, 189.2, 204.6, 220];
  var KANAL_Y = 135, KANAL_H = 16;

  /* Güç rayları: gerçek breadboard'un iki kenarındaki + / − sıraları.
     BU DERSTE KULLANILMIYOR — sadece ekrandaki tahta masadakine benzesin
     diye çiziliyor (Arda, 2026-09-17). Devre bugünkü gibi direnç ucundan
     doğrudan kartın GND pinine gidiyor; rayları devreye sokmak 5. bir adım
     ve 3. bir jumper getirirdi, "her adımda tek iş" kuralını bozardı. */
  var RAIL_UP = [30, 42];     // üst blok: + sırası, − sırası
  var RAIL_DOWN = [244, 256]; // alt blok

  /* Sahnenin taban çerçevesi ve breadboard render'ı (svgMarkup). BB_KUTU: breadboard.webp'nin saydam olmayan
     kutusu, sahne biriminde (ÖLÇÜ NOTU); kumanda kolunun yeri buna göre (KOL_DUZEN). tests/test-modul6.mjs
     resmin alfa kutusundan denetler. */
  var VB_TABAN = [-172, -16, 730, 302];
  var BB_RESIM = [40, 10, 510, 266];
  var BB_KUTU = { x0: 44, y0: 14, x1: 546, y1: 272 };

  /* Kartın yerleşimi: rotate(-90) sonrası kart -48..220 / 90..230
     aralığında; aşağıdaki kaydırma ilk pin sütununu COL[3]'e, kartın
     gövdesini de kanalın üstüne oturtuyor. Kart üst bloğun alt üç
     sırasını ve alt bloğun tamamını KAPATIYOR — gerçekte de öyle;
     serbest kalan iki üst sıra (66 ve 81.4) devrenin kurulduğu yer. */
  /* KART_DY: kartin pin pedleri TAM bir delik sirasina otursun diye
     OLCULEREK turetilir, asla tahminle yazilmaz.
     2026-09-22 olcumu: kart 180 derece cevrildikten (port solda, D5
     asagida) sonra pedin kart-yerel merkezi y=225.5 — yani pinler artik
     kartin ALT kenarinda. `225.5 + KART_DY = 204.6` (SIRA_PIN, 'b')
     -> KART_DY = -20.9. Govde boylece 69.1..209.1'de ve tek bos delik
     'a' (220) govdenin 10.9 ALTINDA kaliyor.
     Iki eski deger de bir delige OTURMUYORDU: -1.6 -> ped 92.9,
     -13.1 -> ped 212.4. Ikisi de iki sira ARASINDA kaldi ve tester
     dogru deligi bulamadi (Arda, 2026-09-20/21/22). */
  var KART_DX = 132.2, KART_DY = -20.9;
  var SIRA_DIS = ROW_UP[0];      // 66   — LED bacakları, siyah kablo
  var SIRA_IC  = ROW_UP[1];      // 81.4 — kırmızı kablo, direnç

  /* Breadboard harfleri (Arda, 2026-09-21): j üstte, a altta. Üst blok
     yukarıdan aşağı J I H G F. Yani ROW_UP[0]=j, ROW_UP[1]=i.
       SIRA_PIN  — kartın pinlerinin DOLDURDUĞU sıra (i). Buraya kablo
                   takılamaz, delik zaten dolu.
       SIRA_KART — kabloların kart ucunun gittiği sıra (j). Kartın
                   kapattığı sütunlarda çocuğun elinde kalan TEK boş delik.
     Kabloların öbür ucu (LED/direnç sütunları) kartın DIŞINDA kalıyor,
     orada beş sıra da boş — o uçlar SIRA_IC'te kalmaya devam ediyor. */
  /* 2026-09-22: kart 180 derece dönünce D5/GND pinleri kartın ALT
     kenarına indi. Pin sırası artık üst bloktaki i değil, alt bloktaki b.
     Kabloların kart ucu da pinin hemen ALTINDAKİ tek boş delik: a.
     LED ve direnç ÜST BLOKTA, olduğu yerde ve DİK kalıyor (aynalamak
     gövdeleri baş aşağı çevirdi, Arda: "led direnç falan ters") —
     bunun yerine kablolar kartın SAĞ kenarından dolaşıp yukarı çıkıyor. */
  var SIRA_PIN  = ROW_DOWN[3];   // 204.6 (b) — D5/GND pinleri burada
  var SIRA_KART = ROW_DOWN[4];   // 220   (a) — kabloların kart ucu

  /* Devrede kullanılan sütunlar. Kartın pinleri de aynı sütunlarda:
     D5 (kartta Mİ) COL[9], GND COL[14] — "aynı sütun birbirine bağlı"
     dersinin kalbi artık gözün önünde. */
  /* ÖLÇÜLDÜ (2026-09-22), tahmin edilmedi. Kart 180 derece dönünce alt
     sıra soldan sağa GND, 3V3, SD, SC, MC, MI, ... oldu; yani GND artık
     MI'nın SOLUNDA. Eski değerler (D5=9, GND=14) dönüşten önceki düzenin
     kalıntısıydı ve kabloları yanlış pine takıyordu: sütun 9 = SC pini,
     sütun 14 = D2 pini (Arda: "kablolar başka pine takılı").
     Doğrulama: #wd-ring-d5 sahne x'i sütun 11'e, #wd-ring-gnd sütun 6'ya
     denk geliyor. */
  var C_D5 = 11, C_GND = 6, C_ANOT = 20, C_KATOT = 22, C_DIRENC = 26;

  /* Kartı breadboard'a takma (Arda, 2026-10-14: "devre kurulumunda Deneyap'ı da breadboard'a takma
     kısmı gelsin; 1. adım eğitim kitinden çıkan kart breadboard'a takılsın"). Sıfırdan kurulan her
     dersin İLK adımı (1.2, 1.3, 1.5, 1.6, 2.1, 2.2, 3.1). 1.4'te yok: o ders 1.2'nin kurulu devresine
     ekleme yapıyor (STEPS2). Devam derslerinde (6.1, 6.2; aşağıda DEVAM MODU) de yok: önceki dersin
     kartı ve devresi baştan takılı, rehberin ilk adımı güç kesme ("Çıkardım"). Kart bu derslerde bir
     parça gibi davranır (#wd-part-kart): boş tezgahta yok, adımında yukarıdan inip oturur; USB kablosu
     ve fiş kartla birlikte gelir. */
  var KART_ADIMI = {
    part: 'kart',
    chip: 'Kart',
    ring: null,
    col: null,
    hint: 'Kartın pinleri orta kanalın iki yanına otursun.',
    checkpoint: 'Bütün pinler delikte, USB-C girişi solda; kartın üstünde ve altında birer sıra boş delik kaldı.'
  };

  /* DEVAM MODU (plan 2026-10-19 §4.1; 6.1, 6.2): ders önceki dersin devresi üstünde sürer.
     mount({ kurulacak: ['guc', …] }) → rehber yalnız bu parçaların adımlarını kurar; öbür
     parçalar baştan takılı görünür (markup'ta is-ghost yok, setStep yalnız ADIMLAR'a dokunur),
     kart adımı listede olmadığı için .is-kartsiz hiç devreye girmez. İlk iş güç kesmek:
     GUC_ADIMI yalnız `kurulacak`ta 'guc' varsa girer. Adım alanları (veri değil, motor):
       dugme      #wd-done metni eylemi söyler ("Çıkardım"); yoksa "Taktım"
       usb:false  "Çıkardım"a basınca fiş soketten çekilir ve opts.onBeyan(adım) çağrılır
                  (ders-sira → UsbLink.cikar); beyan sessiz
       gizle      [parça]: o adıma gelince parça hayalet olur, geri gidince geri gelir */
  var GUC_ADIMI = {
    part: 'guc',
    chip: 'Güç',
    ring: null,
    col: [],
    dugme: 'Çıkardım',
    usb: false,
    hint: 'Önce kartın kablosunu çıkar: kablo takıp çıkarırken kart çalışmasın.',
    checkpoint: 'Type-C kablo kartta takılı değil; kartın GÜÇ ışığı sönük.'
  };

  /* Adım tanımları: hangi parça açılır, hangi pin/sütun vurgulanır. */
  var STEPS = [
    KART_ADIMI,
    {
      part: 'led',
      chip: 'LED',
      ring: null,
      col: 'a',
      hint: 'LED’in uzun bacağı artı (+), kısa bacağı eksi (−).',
      checkpoint: 'Uzun bacak solda, kısa bacak sağda durmalı. Değilse LED’i çıkar, çevirip tekrar tak.'
    },
    {
      part: 'jumper-red',
      chip: 'D5 kablosu',
      ring: 'd5',
      col: 'a',
      hint: 'Aynı sütundaki delikler birbirine bağlıdır.',
      checkpoint: 'Kırmızı kablo LED’in bacağıyla AYNI sütunda olmalı. Kartın ucu D5’te (MI yazan pin) olmalı.'
    },
    {
      part: 'resistor',
      chip: 'Direnç',
      ring: null,
      col: 'k',
      hint: 'Direnç, LED’e giden akımı azaltır.',
      checkpoint: 'Direncin bir ucu LED’in kısa bacağıyla aynı sütunda olmalı. Değilse sütunu kontrol et.'
    },
    {
      part: 'jumper-black',
      chip: 'GND kablosu',
      ring: 'gnd',
      col: 'r',
      hint: 'Devre tamam. Şimdi aşağıdaki kodu karta yükle.',
      checkpoint: 'Siyah kablo direncin diğer ucundan kartın GND pinine gitmeli. LED henüz YANMAZ — karta kod yüklemedin. Kod hemen aşağıda.'
    },
    /* Kurulum dizisi burada biter. Arduino tarafı (kodu yapıştır, kartı
       ve portu seç, yükle) ANIMASYON DEĞİL: Arda "öyle istememiştim" dedi.
       O iş Adım 4'ün altında, gerçek kodla ve gerçek adımlarla anlatılıyor
       (bkz. lesson-1-2.js → kodOnizlemeHtml / yuklemeAdimlariHtml). */
  ];

  /* Sütun -> ring id eşlemesi: yalnızca 3 sütun devrede kullanılıyor
     (LED anot=2, LED katot/direnç sol=4, direnç sağ/GND=8 — bkz. dosya
     başındaki ÖLÇÜ NOTU). Faz C1'de metal şerit vurgusu bu üçü için. */
  var COL_KEY = { 20: 'a', 22: 'k', 26: 'r' };

  /* Her parçanın tahtaya girdiği delikler (sahne koordinatı). Takma
     hareketi "tık" halkasını buralarda çiziyor. Kablolarda sıra önemli:
     [başlangıç, bitiş] — yolun çizildiği yönle aynı. */
  var TAK_DELIK = {
    /* Kart: iki pin sırasının uç pinleri — üstte 5V..A0 (sütun 3..17, y 73.6 ölçüldü, bkz.
       SIRA_UST_PIN), altta GND..EN (sütun 6..17, satır b). 3B kamera da buraya yaklaşır. */
    'kart':         [[COL[3], 73.6], [COL[17], 73.6], [COL[6], ROW_DOWN[3]], [COL[17], ROW_DOWN[3]]],
    'led':          [[COL[C_ANOT], SIRA_DIS], [COL[C_KATOT], SIRA_DIS]],
    'resistor':     [[COL[C_KATOT], SIRA_IC], [COL[C_DIRENC], SIRA_IC]],
    'jumper-red':   [[COL[C_D5], SIRA_KART], [COL[C_ANOT], SIRA_IC]],
    'jumper-black': [[COL[C_DIRENC], SIRA_DIS], [COL[C_GND], SIRA_KART]]
  };

  /* Kartı takma işaretleri (2026-10-19; hareket.js KART_TAK/kartTak, sahne3b.js). Sahne koordinatı.
       hedef — pinlerin GİRDİĞİ sıralar: b (alt 12 pin, sütun 6..17) ve i (üst 15 pin, sütun 3..17). Gerçek
               tahtada üst sıra i'ye girer; modelde üst pinler 73.6'da (SIRA_UST_PIN, kanal 2 adım). Işık kart
               gelmeden yanar, kart gelince örtülür; uzak sıranın iğneleri PCB'nin arkasında kalır: fark görünmez.
       bos   — kartın altında ve üstünde BOŞ kalan sıralar: a ve j (rehberin kontrol sorusu).
       halka — "iki ucundan eşit bastır": port ucu (USB'nin 10 birim arkası; GÜÇ LED'inden 18.5 uzak) ve logo ucu,
               BoardSVG.KONUM'dan. */
  function delikSirasi(c0, c1, y) { var a = []; for (var c = c0; c <= c1; c++) a.push([COL[c], y]); return a; }
  function kartSahne(x, y) { return [+(y + KART_DX - 74).toFixed(1), +(KART_DY + 246 - x).toFixed(1)]; }   // rotate(-90 86 160) + translate
  var KU = global.BoardSVG && global.BoardSVG.KONUM;
  var KART_HALKA = KU ? [[86, KU.usb.y + KU.usb.h + 10], KU.logo] : [];
  var KART_DELIK = {
    hedef: delikSirasi(6, 17, ROW_DOWN[3]).concat(delikSirasi(3, 17, ROW_UP[1])),
    bos: delikSirasi(6, 17, ROW_DOWN[4]).concat(delikSirasi(3, 17, ROW_UP[0])),
    halka: KART_HALKA.map(function (p) { return kartSahne(p[0], p[1]); }),   // (121.2, 139.1), (332.7, 139.1)
    halkaYerel: KART_HALKA
  };

  /* ============================================================
     DERS 1.4 — İKİNCİ LED ZİNCİRİ (mount({ ikinciLed: true }))
     ============================================================
     Birinci zincir (D5 → LED → direnç → GND) Ders 1.2'den beri tezgahta
     duruyor ve bu derste SÖKÜLMÜYOR (dk0030 §4). İkinci zincir birincinin
     kopyası, ALT BLOKTA: üst blokta kartın sağında yalnızca 11 sütun var,
     birinci zincir 7'sini kullanıyor.
       LED2 bacakları   satır e (158.4)  sütun 22 (+) / 24 (−)
       direnç 2         satır d (173.8)  sütun 24 → 28
       D6 kablosu       kartın MC pini (sütun 10, alttaki boş delik a)
                        → sütun 22, satır d
       GND köprüsü      sütun 28 satır e → sütun 26 ÜST blok satır f
     GND KÖPRÜSÜ NEDEN KARTA GİTMİYOR: kartın alt GND sütununda (6) boş
     delik yalnızca bir tane (a) ve orada birinci siyah kablo var. Üstteki
     GND pini ise breadboard'un bir sırasına oturmuyor (kartın iki pin
     sırası 8.5 adım arayla çizili). Direncin ucu, zaten GND'ye giden
     sütun 26'ya kısa bir kabloyla bağlanıyor: 1.2'nin "aynı sütun
     bağlıdır" kuralı. Toplam kablo 4 — dk0030 malzeme listesiyle aynı.
     Zincirin geometrisi birincinin (DX2, DY2) kaydırılmışı; LED ve direnç
     çizimi TEK kaynaktan (ledIc/direncIc) geliyor. */
  var C2_D6 = 10, C2_ANOT = 22, C2_KATOT = 24, C2_DIRENC = 28;
  var DX2 = +(COL[C2_ANOT] - COL[C_ANOT]).toFixed(1);  // 30.8
  var DY2 = +(ROW_DOWN[0] - ROW_UP[0]).toFixed(1);   // 92.4: j → e, i → d
  var SIRA2_DIS = ROW_DOWN[0], SIRA2_IC = ROW_DOWN[1];
  var SIRA_KOPRU = ROW_UP[4];                         // f (127.6), sütun 26'nın boş deliği

  var STEPS2 = [
    {
      part: 'led2', chip: '2. LED', ring: null, col: ['a2'],
      hint: 'İkinci LED’in de uzun bacağı artı (+), kısa bacağı eksi (−).',
      checkpoint: 'İkinci LED kanalın ALTINDAKİ blokta. Uzun bacak solda, kısa bacak sağda.'
    },
    {
      part: 'jumper-d6', chip: 'D6 kablosu', ring: 'd6', col: ['a2'],
      hint: 'Aynı sütundaki delikler birbirine bağlıdır.',
      checkpoint: 'Kablonun kart ucu MC yazan pinin altında (kodda D6). Öbür ucu ikinci LED’in uzun bacağının sütununda.'
    },
    {
      part: 'resistor2', chip: '2. direnç', ring: null, col: ['k2'],
      hint: 'Her LED’in kendi direnci olmalı.',
      checkpoint: 'Direncin bir ucu ikinci LED’in kısa bacağıyla aynı sütunda.'
    },
    {
      part: 'jumper-gnd2', chip: 'GND köprüsü', ring: null, col: ['r2', 'g2'],
      hint: 'Birinci direncin sütunu zaten GND’ye gidiyor.',
      checkpoint: 'Kısa kablo ikinci direncin boş ucundan, birinci direncin GND’ye giden sütununa gidiyor.'
    }
  ];
  /* Nabız eşlemesi: üst blok (data-col) ve alt blok (data-col2) ayrı. */
  var COL_KEY2_UST = { 26: 'g2' };
  var COL_KEY2_ALT = { 22: 'a2', 24: 'k2', 28: 'r2' };

  function d6WirePath() {
    var a = COL[C2_D6], b = COL[C2_ANOT];
    return 'M' + a + ' ' + SIRA_KART +
      ' C ' + (a + 8) + ' 247 ' + (a + 76) + ' 244 ' + (a + 126) + ' 243' +
      ' C ' + (b - 17) + ' 242 ' + b + ' 222 ' + b + ' ' + SIRA2_IC;
  }
  function kopruPath() {
    var a = COL[C2_DIRENC], b = COL[C_DIRENC];
    return 'M' + a + ' ' + SIRA2_DIS +
      ' C ' + (a + 6) + ' ' + (SIRA2_DIS - 24) + ' ' + (b + 4) + ' ' + (SIRA_KOPRU + 26) + ' ' + b + ' ' + SIRA_KOPRU;
  }
  /* Birinci siyah kablo bu derste tahtanın SAĞ kenarından iner: 1.2'deki
     yolu ikinci direncin ve köprünün tam üstünden geçiyordu. Gerçekte
     kablo aynı kablo, yalnızca kıvrımı farklı; çocuk sökmüyor. */
  function blackWirePath2() {
    var x = COL[C_DIRENC];
    return 'M' + x + ' ' + SIRA_DIS +
      ' C ' + (x + 36) + ' 56 ' + (x + 68) + ' 86 ' + (x + 68) + ' 140' +
      ' C ' + (x + 68) + ' 214 ' + (x + 56) + ' 254 ' + (x - 4) + ' 256' +
      ' C ' + (COL[C_D5] + 60) + ' 260 ' + (COL[C_GND] + 24) + ' 262 ' + COL[C_GND] + ' ' + SIRA_KART;
  }

  TAK_DELIK['led2'] = [[COL[C2_ANOT], SIRA2_DIS], [COL[C2_KATOT], SIRA2_DIS]];
  TAK_DELIK['resistor2'] = [[COL[C2_KATOT], SIRA2_IC], [COL[C2_DIRENC], SIRA2_IC]];
  TAK_DELIK['jumper-d6'] = [[COL[C2_D6], SIRA_KART], [COL[C2_ANOT], SIRA2_IC]];
  TAK_DELIK['jumper-gnd2'] = [[COL[C2_DIRENC], SIRA2_DIS], [COL[C_DIRENC], SIRA_KOPRU]];

  /* ============================================================
     DERS 1.5 / 1.6 — LED SIRASI (mount({ ledSirasi: [...] }))
     ============================================================
     Arda (2026-10-05): "yeniden diz, tek sıra". 1.4'ün devresi sökülür;
     LED'ler üst blokta soldan sağa D5-D6-D9-D10 sırasıyla yan yana durur,
     ışığın gidip geldiği (1.5) ya da lambanın rengi (1.6) net görünür.
     Kartın sağında yalnız 11 boş sütun var (19..29), bu yüzden düzen sıkı.
     Standart breadboard düzeni (Arda, 2026-10-06: "internetten araştırarak öğren";
     Knight Rider / trafik lambası anlatımlarının ortak düzeni): LED'in İKİ bacağı da
     üst blokta yan yana iki sütunda, kısa bacağın sütunundan direnç − rayına, pinin
     kablosu uzun bacağın sütununa. dk'nın devresinin aynısı (kısa bacak → 220 Ω → GND).
       LED k        KISA bacak (−) sütun K = 19 + 3k, UZUN bacak (+) K+1; ikisi de
                    satır g (112.2). Kısa bacak solda: − rayında 18/24. delik yok
                    (beşerli gruplar) ve ray 28'de biter; K = 19/22/25/28'in hepsinde
                    ray deliği var, dirençler dümdüz iner. Aradaki K+2 sütunu boş.
       direnç k     K sütununda, − rayından (42) j satırına (66). Üst blokta aynı
                    sütun bağlı: j ile g, yani direnç kısa bacağa bağlanır. Kısa
                    aralık: 3B'de gerçek kitlerdeki gibi dik durur (sahne3b.js).
       kablo k      kartın pininden K+1 sütununa, LED'in KENDİ TARAFINDAN (aynı sütunun
                    bütün delikleri bağlı; 3B'de kablo LED'in arkasına dolanmasın,
                    Arda 2026-10-06 "estetik dursun"). D9 / D10 kartın ÜST kenarında
                    (ölçüldü: sütun 6 / 7, pin y 73.6): pinin üstündeki boş delikten
                    (j) çıkar, rayların üstünden geçip LED'in arkasındaki j deliğine
                    iner. D5 (MI) / D6 (MC) kartın ALT kenarında: alttaki boş delikten
                    (a) çıkar, kartın altından sağa, K+1 sütunundan dümdüz yukarı
                    çıkıp LED'in önündeki f deliğine girer.
       GND kablosu  kartın ÜST GND pini (sütun 5) j deliğinden − rayına.
     Toplam kablo: LED sayısı + 1. dk malzeme listesi 8 diyor (her direnç ayrı GND
     kablosu); kart takılıyken GND sütunlarında tek boş delik var, ray bunu çözüyor. */
  var SIRA_RAY = RAIL_UP[1];                 // 42: üst − rayı
  var SIRA_LED = ROW_UP[3];                  // 112.2 (g): LED'in iki bacağı
  var SIRA_DIR_UC = ROW_UP[0];               // 66 (j): direncin alt ucu
  /* Kablonun LED ucu: j / f. Devam dersinde TAŞINAN kablonun (eski verilirse) LED ucu eski kablonun deliğinde kalır
     (6.2, dk0070 §4.2: yalnız kart ucu taşınır; bkz. tasimaYolu). */
  function siraUc(pin, eski) { return SIRA_PINLER[eski || pin].ust ? ROW_UP[0] : ROW_UP[4]; }
  var SIRA_UST_PIN = 73.6;                   // kartın üst pin sırası (ölçüldü)
  var C_GND_UST = 5;
  var SIRA_PINLER = {                        // sütun, kartın hangi kenarında, kartta ne yazar
    D5: { s: 11, ust: false, etiket: 'MI' }, D6: { s: 10, ust: false, etiket: 'MC' },
    D9: { s: 6, ust: true, etiket: 'D9' }, D10: { s: 7, ust: true, etiket: 'D10' },
    '3V3': { s: 4, ust: true, etiket: '3V3' }                       // Ders 3.1: butonun beslemesi
  };
  function siraKatot(k) { return 19 + 3 * k; }        // kısa bacak + direnç sütunu
  function siraAnot(k) { return siraKatot(k) + 1; }   // uzun bacak + kablo sütunu
  function siraKartUcu(pin) {
    var p = SIRA_PINLER[pin];
    return [COL[p.s], p.ust ? SIRA_DIS : SIRA_KART];
  }
  var SIRA_KORIDOR = 236;                    // kartın altındaki koridor (y 236..250): alt kenardan çıkan kablolar
  function siraTelYolu(pin, k) {
    var a = siraKartUcu(pin), xA = COL[siraAnot(k)], u = siraUc(pin);
    if (!SIRA_PINLER[pin].ust) {
      /* Kartın altındaki koridordan (y 236..250) sağa, uzun bacağın sütunundan dümdüz
         yukarı, kanalın üstünden LED'in önündeki f deliğine. */
      var y = SIRA_KORIDOR + 6 * k;
      return 'M' + a[0] + ' ' + a[1] + ' C ' + (a[0] + 30) + ' ' + y + ' ' + (xA - 30) + ' ' + y + ' ' + xA + ' ' + (y - 40) +
        ' L ' + xA + ' ' + u;
    }
    /* Üst kenar: yukarı çık, rayların üstünden sağa, LED'in arkasındaki j deliğine in. */
    var yu = 12 - 5 * (k - 2);
    return 'M' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' ' + yu + ' ' + xA + ' ' + yu + ' ' + xA + ' ' + u;
  }
  /* Devam dersinde TAŞINAN kablo (6.2: LED kablosunun yalnız kart ucu D9 → MI; dk0070 §4.2 "kart tarafındaki jumper'ı
     taşı"). Aynı kablo: LED ucu eski kablonun deliğinde kalır (siraUc(pin, eski): üst kenardaki eski pinin kablosu LED'in
     arkasındaki j'ye giriyordu). Alt kenardaki yeni pinin boş deliğinden çıkar, kartın altındaki koridordan (siraTelYolu'nun
     k = 0 eğrisi) LED'in SAĞINDAKİ boş şeride gelir (A+1 ile A+2. sütunun ortası), şeritte dümdüz yukarı çıkar ve j'nin
     üstünden kancayla (tepe u − 18) deliğe girer. LED'in üstünden giden dik yol LED gövdesinin İÇİNDEN geçiyordu (ölçüldü:
     802 örnekten 97'si; talimat .superpowers/sdd/2026-10-19-yeni-dersler-6-9/task-2-talimat-6-2.md §7.a); bu yol hiçbir
     parçanın kutusuna girmez, I2C şeridine ve buton kablolarına değmez (tests/test-modul6.mjs ölçer). Bugün yalnız alt
     kenardaki pinden üst kenardaki pinin deliğine taşıma var; öbür yönde yol çizilmez, bugünkü yol ve konsola hata. */
  function tasimaYolu(pin, eski) {
    if (SIRA_PINLER[pin].ust || !SIRA_PINLER[eski].ust) {
      if (global.console) console.error('WiringDiagram: taşınan kablonun yolu yalnız alt kenardaki pinden üst kenardaki pinin deliğine çizilir (' + eski + ' → ' + pin + ')');
      return siraTelYolu(pin, 0);
    }
    var a = siraKartUcu(pin), A = siraAnot(0), xA = COL[A], u = siraUc(pin, eski);
    var xS = +((COL[A + 1] + COL[A + 2]) / 2).toFixed(1), y = SIRA_KORIDOR;
    return 'M' + a[0] + ' ' + a[1] + ' C ' + (a[0] + 30) + ' ' + y + ' ' + (xS - 30) + ' ' + y + ' ' + xS + ' ' + (y - 40) +
      ' L ' + xS + ' ' + u + ' C ' + xS + ' ' + (u - 18) + ' ' + xA + ' ' + (u - 18) + ' ' + xA + ' ' + u;
  }
  function siraGndYolu() {
    var x = COL[C_GND_UST];
    // Kısa kablo: iki delik arası 24 birim; hafif sola şişen yay (kanca görüntüsü vermesin).
    return 'M' + x + ' ' + SIRA_DIS + ' C ' + (x - 7) + ' ' + (SIRA_DIS - 9) + ' ' + (x - 7) + ' ' + (SIRA_RAY + 9) + ' ' + x + ' ' + SIRA_RAY;
  }
  /* Bir adımlık LED: iki bacak da f satırında (kısa sol K, uzun sağ K+1), gövde bacakların
     üstünde ayakta. Renkler grup üstündeki CSS değişkenlerinden (.is-sira, wiring-diagram.css). */
  function ledSiraIc(K) {
    var xk = COL[K], xa = COL[K + 1], xm = (xa + xk) / 2, y = SIRA_LED, t = y - 40;   // t: gövdenin tepesi
    return '' +
'    <circle class="wd-led-glow" cx="' + xm + '" cy="' + (t + 11) + '" r="22" filter="url(#wd-blur)"/>' +
'    <path d="M' + (xa - 2) + ' ' + (t + 32) + ' L' + xa + ' ' + y + '" stroke="url(#wd-leg-metal)" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
'    <path d="M' + (xk + 2) + ' ' + (t + 32) + ' L' + xk + ' ' + y + '" stroke="url(#wd-leg-metal)" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
'    <ellipse class="wd-leg-land" cx="' + xa + '" cy="' + y + '" rx="3" ry="1.8"/>' +
'    <ellipse class="wd-leg-land" cx="' + xk + '" cy="' + y + '" rx="3" ry="1.8"/>' +
'    <path class="wd-led-bulb" d="M' + (xk - 5) + ' ' + (t + 28) + ' L' + (xk - 5) + ' ' + (t + 13) + ' A12.7 12.7 0 0 1 ' + (xa + 5) + ' ' + (t + 13) + ' L' + (xa + 5) + ' ' + (t + 28) + ' Z"/>' +
'    <rect class="wd-led-bulb" x="' + (xk - 8) + '" y="' + (t + 26) + '" width="' + (xa - xk + 16) + '" height="6" rx="3"/>' +
'    <path class="wd-led-glass" d="M' + (xk - 5) + ' ' + (t + 28) + ' L' + (xk - 5) + ' ' + (t + 13) + ' A12.7 12.7 0 0 1 ' + (xa + 5) + ' ' + (t + 13) + ' L' + (xa + 5) + ' ' + (t + 28) + ' Z" fill="url(#wd-led-shade)"/>' +
'    <rect class="wd-led-glass" x="' + (xk - 8) + '" y="' + (t + 26) + '" width="' + (xa - xk + 16) + '" height="6" rx="3" fill="url(#wd-led-rim)"/>' +
'    <ellipse class="wd-led-glass" cx="' + (xk + 1) + '" cy="' + (t + 10) + '" rx="2.6" ry="5.5" fill="#fff" opacity="0.55" transform="rotate(18 ' + (xk + 1) + ' ' + (t + 10) + ')"/>';
  }
  /* − rayından j satırına inen dikey direnç (220 Ω: kırmızı-kırmızı-kahve + altın). */
  function direncDikIc(A, bant) {
    bant = bant || ['#C0392B', '#C0392B', '#6E4B23'];   // varsayılan 220 Ω; 10K: kahverengi-siyah-turuncu
    var x = COL[A], y0 = SIRA_RAY, y1 = SIRA_DIR_UC, b0 = y0 + 4, bh = y1 - y0 - 8;
    return '' +
'    <path d="M' + x + ' ' + y0 + ' V' + y1 + '" stroke="#A9B0BA" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
'    <rect x="' + (x - 6) + '" y="' + b0 + '" width="12" height="' + bh + '" rx="5" fill="#E7CF9C" stroke="#BC9C5E" stroke-width="0.8"/>' +
'    <rect x="' + (x - 6) + '" y="' + (b0 + 3) + '" width="12" height="2.6" fill="' + bant[0] + '"/>' +
'    <rect x="' + (x - 6) + '" y="' + (b0 + 7.5) + '" width="12" height="2.6" fill="' + bant[1] + '"/>' +
'    <rect x="' + (x - 6) + '" y="' + (b0 + 12) + '" width="12" height="2.6" fill="' + bant[2] + '"/>' +
'    <rect x="' + (x - 6) + '" y="' + (b0 + bh - 5.5) + '" width="12" height="2.4" fill="#C9A227"/>' +
'    <rect x="' + (x - 6) + '" y="' + b0 + '" width="12" height="' + bh + '" rx="5" fill="url(#wd-res-shade)" pointer-events="none"/>' +
'    <circle cx="' + x + '" cy="' + y0 + '" r="2.6" fill="#8E969F"/><circle cx="' + x + '" cy="' + y1 + '" r="2.6" fill="#8E969F"/>';
  }
  /* Üst kenardaki pin için kılavuz: pinden yukarı, j'deki boş deliğe. */
  function guideUstMarkup(id, sut) {
    var x = COL[sut];
    return '<g class="wd-guide" id="wd-guide-' + id + '">' +
      '<path d="M' + x + ' ' + (SIRA_UST_PIN + 4) + ' V' + (SIRA_DIS + 7) + '" fill="none"/>' +
      '<circle cx="' + x + '" cy="' + SIRA_DIS + '" r="6.4" fill="none"/>' +
    '</g>';
  }
  /* Ledler: [{ pin: 'D5', renk: { kapali, yanik, isik } | null }, ...] — renk yoksa
     mağazanın LED renkleri (--led1-*). */
  var SIRA_KABLO_RENK = { D5: ['#D6273A', '#FF8A86'], D6: ['#E8A317', '#FFE08A'], D9: ['#2F7DE1', '#9CC6FF'], D10: ['#8E44AD', '#D2A6E8'] };
  /* Devam dersinde LED'in ESKİ kablosu (6.2: D9'dan D5'e taşınır): ilk LED'in uzun bacağına
     eski pinden, bugünkü yolla. Adı kablo-<eski>-eski; yeni kablonun adımı onu gizler (mount). */
  function eskiKabloAdi(pin) { return 'kablo-' + pin.toLowerCase() + '-eski'; }
  function eskiKabloMarkup(pin) {
    var ad = eskiKabloAdi(pin), uc = siraKartUcu(pin), r = SIRA_KABLO_RENK[pin] || ['#D6273A', '#FF8A86'];
    return '<g class="wd-part" id="wd-part-' + ad + '" data-part="' + ad + '">' +
      wireMarkup('wd-path-' + ad, siraTelYolu(pin, 0), r[0], r[1]) +
      pinMarkup(uc[0], uc[1], r[0], SIRA_PINLER[pin].ust ? undefined : 'alt') +
      pinMarkup(COL[siraAnot(0)], siraUc(pin), r[0]) + '</g>';
  }
  function siraMarkup(ledler, eskiPin, eskiCiz) {
    var out = '', yGnd = siraGndYolu();
    // Kablolar parçalardan ÖNCE: LED'ler ve dirençler üstlerinde kalsın.
    out += '<g class="wd-part" id="wd-part-kablo-gnd" data-part="kablo-gnd">' +
      wireMarkup('wd-path-sira-gnd', yGnd, '#33383F', '#6E7682') +
      pinMarkup(COL[C_GND_UST], SIRA_DIS, '#33383F') + pinMarkup(COL[C_GND_UST], SIRA_RAY, '#33383F') + '</g>';
    // eskiCiz false: taşıma önceki derste yapıldı (7.1), eski kablo yok; yeni kablonun yolu ve rengi aşağıda aynı (tasi).
    if (eskiPin && eskiCiz !== false) out += eskiKabloMarkup(eskiPin);
    ledler.forEach(function (l, k) {
      /* Devam dersinde ilk LED'in kablosu TAŞINAN kablodur (eskiPin, 6.2): aynı jumper, eskisinin rengi (3.1'in D9 mavisi;
         çocuk "kırmızı kablo nereden çıktı" demesin), LED ucu eskisinin deliğinde, yolu tasimaYolu. */
      var tasi = !!eskiPin && k === 0;
      var ad = 'kablo-' + l.pin.toLowerCase(), uc = siraKartUcu(l.pin), r = SIRA_KABLO_RENK[tasi ? eskiPin : l.pin] || ['#D6273A', '#FF8A86'];
      out += '<g class="wd-part" id="wd-part-' + ad + '" data-part="' + ad + '">' +
        wireMarkup('wd-path-' + ad, tasi ? tasimaYolu(l.pin, eskiPin) : siraTelYolu(l.pin, k), r[0], r[1]) +
        pinMarkup(uc[0], uc[1], r[0], SIRA_PINLER[l.pin].ust ? undefined : 'alt') +
        pinMarkup(COL[siraAnot(k)], siraUc(l.pin, tasi ? eskiPin : null), r[0]) + '</g>';
    });
    ledler.forEach(function (l, k) {
      out += '<g class="wd-part wd-drop" id="wd-part-direnc-' + (k + 1) + '" data-part="direnc-' + (k + 1) + '">' + direncDikIc(siraKatot(k)) + '</g>';
    });
    ledler.forEach(function (l, k) {
      var stil = l.renk ? ' style="--sira-kapali:' + l.renk.kapali + ';--sira-yanik:' + l.renk.yanik + ';--sira-isik:' + l.renk.isik + '"' : '';
      out += '<g class="wd-part wd-drop wd-led-sira" id="wd-part-led-' + (k + 1) + '" data-part="led-' + (k + 1) + '"' + stil + '>' +
        ledSiraIc(siraKatot(k)) + '</g>';
    });
    return out + siraHalkalar(ledler);
  }
  /* Pin halkaları + kılavuzlar (kartın grubunun dışında, mutlak: bkz. guideMarkup). */
  function siraHalkalar(ledler) {
    var out = '<circle class="wd-ring" id="wd-ring-gndu" cx="' + COL[C_GND_UST] + '" cy="' + SIRA_UST_PIN + '" r="8.5"/>' + guideUstMarkup('gndu', C_GND_UST);
    ledler.forEach(function (l) {
      var p = SIRA_PINLER[l.pin], id = l.pin.toLowerCase();
      out += '<circle class="wd-ring" id="wd-ring-' + id + '" cx="' + COL[p.s] + '" cy="' + (p.ust ? SIRA_UST_PIN : SIRA_PIN) + '" r="8.5"/>' +
        (p.ust ? guideUstMarkup(id, p.s) : guideMarkup(id, p.s));
    });
    return out;
  }
  /* ============================================================
     BUTON (Ders 3.1, dk0050, 2026-10-06) — mount({ ledSirasi: [{ pin: 'D9' }], buton: true })
     ============================================================
     LED kısmı LED sırasının aynısı (D9, standart düzen). Buton orta kanalın üstüne oturur:
     sol bacakları sütun 23, sağ bacakları sütun 25 (f ve e satırları). Kanalın iki yanındaki
     bacaklar içeriden hep bağlı; basınca 23 ile 25 birleşir.
       3V3 kablosu   kartın üst 3V3 pini (sütun 4, j) → sütun 23, j       (butonun bir ucu)
       D10 kablosu   kartın üst D10 pini (sütun 7, j) → sütun 25, i       (butonun öbür ucu)
       10K direnç    sütun 25: − rayından j'ye (pull-down: basılı değilken D10 = LOW)
     Görünüm Blender (blender/buton.py → assets/img/kart/buton-ust.webp, 3B buton.glb).
     Kod yüklüyken desen butonu kendiliğinden basıp bırakır (desen[].basili), LED onunla yanar. */
  var BUTON_SOL = 23, BUTON_SAG = 25;
  var BUTON_X = COL[24], BUTON_Y = (ROW_UP[4] + ROW_DOWN[0]) / 2;
  function butonTelYolu(pin, sut, yUc, yu) {
    var a = siraKartUcu(pin), x = COL[sut];
    return 'M' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' ' + yu + ' ' + x + ' ' + yu + ' ' + x + ' ' + yUc;
  }
  function butonMarkup() {
    var out = '';
    // 10K direnç: kahverengi-siyah-turuncu + altın.
    out += '<g class="wd-part wd-drop" id="wd-part-direnc-10k" data-part="direnc-10k">' +
      direncDikIc(BUTON_SAG, ['#6E4B23', '#1A1A1A', '#E67E22']) + '</g>';
    out += '<g class="wd-part wd-drop wd-buton" id="wd-part-buton" data-part="buton">' +
      '<image href="assets/img/kart/buton-ust.webp" x="' + (BUTON_X - 24) + '" y="' + (BUTON_Y - 24) + '" width="48" height="48"/>' +
      '<circle class="wd-buton-kapak" cx="' + BUTON_X + '" cy="' + BUTON_Y + '" r="10.5"/></g>';
    out += '<g class="wd-part" id="wd-part-kablo-3v3" data-part="kablo-3v3">' +
      wireMarkup('wd-path-kablo-3v3', butonTelYolu('3V3', BUTON_SOL, ROW_UP[0], 2), '#D6273A', '#FF8A86') +
      pinMarkup(COL[SIRA_PINLER['3V3'].s], SIRA_DIS, '#D6273A') + pinMarkup(COL[BUTON_SOL], ROW_UP[0], '#D6273A') + '</g>';
    out += '<g class="wd-part" id="wd-part-kablo-d10" data-part="kablo-d10">' +
      wireMarkup('wd-path-kablo-d10', butonTelYolu('D10', BUTON_SAG, ROW_UP[1], -8), '#8E44AD', '#D2A6E8') +
      pinMarkup(COL[SIRA_PINLER.D10.s], SIRA_DIS, '#8E44AD') + pinMarkup(COL[BUTON_SAG], ROW_UP[1], '#8E44AD') + '</g>';
    ['3v3', 'd10'].forEach(function (id) {
      var p = SIRA_PINLER[id.toUpperCase()];
      out += '<circle class="wd-ring" id="wd-ring-' + id + '" cx="' + COL[p.s] + '" cy="' + SIRA_UST_PIN + '" r="8.5"/>' + guideUstMarkup(id, p.s);
    });
    return out;
  }
  function butonTakDelik() {
    TAK_DELIK['buton'] = [[COL[BUTON_SOL], ROW_UP[4]], [COL[BUTON_SAG], ROW_DOWN[0]]];
    TAK_DELIK['direnc-10k'] = [[COL[BUTON_SAG], SIRA_RAY], [COL[BUTON_SAG], SIRA_DIR_UC]];
    TAK_DELIK['kablo-3v3'] = [siraKartUcu('3V3'), [COL[BUTON_SOL], ROW_UP[0]]];
    TAK_DELIK['kablo-d10'] = [siraKartUcu('D10'), [COL[BUTON_SAG], ROW_UP[1]]];
  }
  function butonAdimlari() {
    return [
      { part: ['buton'], chip: 'Buton', ring: null, col: [],
        hint: 'Butonu orta kanalın üstüne bastır: bacaklar 23 ve 25. sütunlarda.',
        checkpoint: 'Buton kanalın iki yanında; dört bacağı da delikte.' },
      { part: ['direnc-10k'], chip: '10K direnç', ring: null, col: [],
        hint: 'Kahverengi-siyah-turuncu bantlı direnç: 25. sütundan − rayına.',
        checkpoint: '10K direnç butonun sağ sütunundan − rayına iniyor.' },
      { part: ['kablo-3v3'], chip: '3V3 kablosu', ring: '3v3', col: [],
        hint: 'Kartın üstteki 3V3 pininden butonun sol sütununa.',
        checkpoint: 'Kablo 3V3 pininden butonun sol sütununa gidiyor.' },
      { part: ['kablo-d10'], chip: 'D10 kablosu', ring: 'd10', col: [],
        hint: 'Kartta D10 yazan pinden butonun sağ sütununa.',
        checkpoint: 'Kablo D10 pininden butonun sağ sütununa, direncin yanına gidiyor.' }
    ];
  }
  /* ============================================================
     TRAFİK LAMBASI MODÜLÜ (Ders 1.6, 2026-10-06) — mount({ ledSirasi, trafikModulu: true })
     ============================================================
     Arda: "trafik ışığı dersi var ya, oradaki ışık bundan bahsediliyor" — LED'leri ve
     dirençleri hazır, T biçimli modül; 4 pinli yatay başlık R, Y, G, GND (Arda doğruladı).
     2026-10-07, Arda: "trafik ışığını breadboard'a tak, erkek erkek kablo verilecek."
     Yatay başlıkla takılınca modül DİK durur, LED'ler çocuğa bakar, kırmızı en üstte.
     Pinler üst blokta i satırında, soldan sağa GND G Y R = sütun 23..26 (kart sütun
     18'de biter). Gerçek boy (pin adımı = breadboard adımı); görünüm Blender, önden-yukarıdan
     75° (blender/trafik-modul.py DIK=1 → assets/img/kart/trafik-modul-dik.webp, 3B'de
     trafik.glb sahne3b.js'te ayağa kaldırılır). Dört ERKEK-ERKEK kablo, ikinci uçlar aynı
     sütunun modülün ÖNÜNDEKİ deliklerinde (aynı sütunun beş deliği bağlı):
       GND  üst kenar GND (sütun 5, j)  → sütun 23, g     D9  üst kenar (sütun 6, j) → sütun 24, h
       D6   alt kenar MC (sütun 10, a)  → sütun 25, f     D5  alt kenar MI (sütun 11, a) → sütun 26, f
     LED'ler .wd-led-sira grupları: desen, testler ve 3B ışığı 1.5'teki gibi çalışır. */
  var MODUL_PIN_SATIR = ROW_UP[1];                                  // i (81.4)
  var MODUL_SUTUN = { GND: 23, D9: 24, D6: 25, D5: 26 };            // modülde GND G Y R
  /* Kablonun modül tarafı. Üstten gelen iki kablo birbirini kesmesin: dıştan gelen GND aşağıdaki
     deliğe (g), içten gelen D9 yukarıdakine (h). */
  var MODUL_UC = { GND: ROW_UP[3], D9: ROW_UP[2], D6: ROW_UP[4], D5: ROW_UP[4] };   // g, h, f, f
  var MODUL_INIS = [360, 372];   // GND / D9 kablosunun kartla modül arasındaki iniş x'i
  // LED'ler (Blender kadrajından hesaplandı): tek sütunda, gövdenin ortasında; y kırmızı → yeşil.
  var MODUL_LED_X = 447.3, MODUL_LED_Y = [7.7, 28.4, 49.0];
  var MODUL_HARF = { D5: 'R', D6: 'Y', D9: 'G' };
  function modulUc(pin) { return [COL[MODUL_SUTUN[pin]], MODUL_UC[pin]]; }
  function modulTelYolu(pin, k) {
    var a = siraKartUcu(pin), u = modulUc(pin);
    if (SIRA_PINLER[pin].ust) {
      /* Üst kenar: yukarı çık, rayların üstünden sağa, kartla modül arasındaki boşluktan
         in, deliğe soldan gir (modülün gövdesinin üstünden geçmesin). */
      /* Rayların üstünden sağa, kartla modülün kolu arasındaki boşluktan (x 352..384) in,
         başlığın altından deliğe soldan gir. GND kablosu bunun DIŞINDAN geçer (bkz. modulGndYolu). */
      return 'M' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' 22, ' + MODUL_INIS[1] + ' 22, ' + MODUL_INIS[1] + ' 70' +
        ' C ' + MODUL_INIS[1] + ' ' + (u[1] - 6) + ', ' + (MODUL_INIS[1] + 10) + ' ' + u[1] + ', ' + u[0] + ' ' + u[1];
    }
    // Alt kenar: kartın altındaki koridordan sağa, sütundan dümdüz yukarı, kanalın üstünden f'ye.
    var y = 236 + 6 * k;
    return 'M' + a[0] + ' ' + a[1] + ' C ' + (a[0] + 30) + ' ' + y + ' ' + (u[0] - 30) + ' ' + y + ' ' + u[0] + ' ' + (y - 40) +
      ' L ' + u[0] + ' ' + u[1];
  }
  function modulGndYolu() {
    var x = COL[C_GND_UST], u = modulUc('GND');
    // D9 kablosunun dışından: daha yüksek kavis, daha solda iniş, daha aşağıdaki deliğe (g).
    return 'M' + x + ' ' + SIRA_DIS + ' C ' + x + ' 8, ' + MODUL_INIS[0] + ' 8, ' + MODUL_INIS[0] + ' 70' +
      ' C ' + MODUL_INIS[0] + ' ' + (u[1] - 8) + ', ' + (MODUL_INIS[0] + 12) + ' ' + u[1] + ', ' + u[0] + ' ' + u[1];
  }
  /* Modülün LED'i: kartına lehimli, çocuğa bakan kubbe; yukarıdan bakınca basık elips. */
  function modulLedIc(k) {
    var x = MODUL_LED_X, y = MODUL_LED_Y[k] + 3;
    return '' +
'    <ellipse class="wd-led-glow" cx="' + x + '" cy="' + y + '" rx="24" ry="16" filter="url(#wd-blur)"/>' +
'    <ellipse class="wd-led-bulb" cx="' + x + '" cy="' + y + '" rx="13" ry="8.5"/>' +
'    <ellipse class="wd-led-glass" cx="' + x + '" cy="' + y + '" rx="13" ry="8.5" fill="url(#wd-led-shade)"/>' +
'    <ellipse class="wd-led-glass" cx="' + (x - 4.5) + '" cy="' + (y - 3) + '" rx="3.6" ry="1.8" fill="#fff" opacity="0.55"/>';
  }
  function modulMarkup(ledler) {
    // Kablolar modülden SONRA: f/g/h'deki uçlar modülün başlığının önünde görünsün.
    var out = '<g class="wd-part wd-drop" id="wd-part-modul" data-part="modul">' +
      '<image href="assets/img/kart/trafik-modul-dik.webp" x="378" y="-16" width="138" height="108" preserveAspectRatio="none"/></g>';
    ledler.forEach(function (l, k) {
      var stil = l.renk ? ' style="--sira-kapali:' + l.renk.kapali + ';--sira-yanik:' + l.renk.yanik + ';--sira-isik:' + l.renk.isik + '"' : '';
      out += '<g class="wd-part wd-drop wd-led-sira" id="wd-part-led-' + (k + 1) + '" data-part="led-' + (k + 1) + '"' + stil + '>' + modulLedIc(k) + '</g>';
    });
    var g = modulUc('GND');
    out += '<g class="wd-part" id="wd-part-kablo-gnd" data-part="kablo-gnd">' +
      wireMarkup('wd-path-sira-gnd', modulGndYolu(), '#33383F', '#6E7682') +
      pinMarkup(COL[C_GND_UST], SIRA_DIS, '#33383F') + pinMarkup(g[0], g[1], '#33383F') + '</g>';
    ledler.forEach(function (l, k) {
      var ad = 'kablo-' + l.pin.toLowerCase(), uc = siraKartUcu(l.pin), u = modulUc(l.pin), r = SIRA_KABLO_RENK[l.pin] || ['#D6273A', '#FF8A86'];
      out += '<g class="wd-part" id="wd-part-' + ad + '" data-part="' + ad + '">' +
        wireMarkup('wd-path-' + ad, modulTelYolu(l.pin, k), r[0], r[1]) +
        pinMarkup(uc[0], uc[1], r[0], SIRA_PINLER[l.pin].ust ? undefined : 'alt') +
        pinMarkup(u[0], u[1], r[0]) + '</g>';
    });
    return out + siraHalkalar(ledler);
  }
  function modulTakDelik(ledler) {
    // Modül: dört pin i satırında; iki uç pin (GND, R) yeter. 3B (sahne3b.js modulKur) GND'yi esas alır.
    TAK_DELIK['modul'] = [[COL[MODUL_SUTUN.GND], MODUL_PIN_SATIR], [COL[MODUL_SUTUN.D5], MODUL_PIN_SATIR]];
    TAK_DELIK['kablo-gnd'] = [[COL[C_GND_UST], SIRA_DIS], modulUc('GND')];
    ledler.forEach(function (l, k) {
      // LED modülün üstünde: 'modul' işareti + sıra no (3B LED'i modülün dönüşüyle yerleştirir).
      TAK_DELIK['led-' + (k + 1)] = [[MODUL_LED_X, MODUL_LED_Y[k], 'modul', k], [MODUL_LED_X, MODUL_LED_Y[k], 'modul', k]];
      TAK_DELIK['kablo-' + l.pin.toLowerCase()] = [siraKartUcu(l.pin), modulUc(l.pin)];
    });
  }
  function modulAdimlari(ledler) {
    var A = [KART_ADIMI, { part: ['modul'].concat(ledler.map(function (l, k) { return 'led-' + (k + 1); })), chip: 'Modül', ring: null, col: [],
      hint: 'Modülü breadboard’a dik tak: LED’ler sana baksın, kırmızı en üstte.',
      checkpoint: 'Dört pin de üst blokta, kartın sağında; soldan sağa GND, G, Y, R.' },
      { part: ['kablo-gnd'], chip: 'GND kablosu', ring: 'gndu', col: [],
        hint: 'Kartın üstteki GND pininden modülün GND pininin önündeki deliğe.', checkpoint: 'Siyah kablo üstteki GND’den modülün GND sütununa gidiyor.' }];
    ledler.forEach(function (l) {
      var harf = MODUL_HARF[l.pin];
      A.push({ part: ['kablo-' + l.pin.toLowerCase()], chip: l.pin + ' kablosu', ring: l.pin.toLowerCase(), col: [],
        hint: 'Kartta ' + SIRA_PINLER[l.pin].etiket + ' yazan pin, kodda ' + l.pin + '; modülde ' + harf + '.',
        checkpoint: 'Kablo ' + SIRA_PINLER[l.pin].etiket + ' pininden modülün ' + harf + ' sütununa gidiyor.' });
    });
    return A;
  }

  function siraTakDelik(ledler, eskiPin) {
    TAK_DELIK['kablo-gnd'] = [[COL[C_GND_UST], SIRA_DIS], [COL[C_GND_UST], SIRA_RAY]];
    ledler.forEach(function (l, k) {
      var K = siraKatot(k), A = siraAnot(k);
      // LED: önce uzun bacak (anot), sonra kısa (katot) — sahne3b.js ledKur bu sırayı bekler.
      TAK_DELIK['led-' + (k + 1)] = [[COL[A], SIRA_LED], [COL[K], SIRA_LED]];
      TAK_DELIK['direnc-' + (k + 1)] = [[COL[K], SIRA_RAY], [COL[K], SIRA_DIR_UC]];
      // Taşınan kablonun (eskiPin, ilk LED) LED ucu eski kablonun deliği: 3B de aynı deliğe iner.
      TAK_DELIK['kablo-' + l.pin.toLowerCase()] = [siraKartUcu(l.pin), [COL[A], siraUc(l.pin, eskiPin && k === 0 ? eskiPin : null)]];
    });
  }
  /* Kurulum adımları: kart, GND kablosu, LED'ler, dirençler, sonra her pinin kablosu.
     Aynı işi tekrar eden parçalar (dört LED) TEK adım: her adımda tek iş. */
  function siraAdimlari(ledler, eskiPin) {
    var n = ledler.length, ids = function (on) { return ledler.map(function (l, k) { return on + (k + 1); }); };
    var A = [KART_ADIMI, { part: ['kablo-gnd'], chip: 'GND kablosu', ring: 'gndu', col: [],
      hint: 'Önce eksi rayını kartın GND’sine bağla.', checkpoint: 'Siyah kablo kartın üstteki GND pininden üst − rayına gidiyor.' },
      { part: ids('led-'), chip: n + ' LED', ring: null, col: [],
        hint: 'İki bacak da g satırında: kısa bacak (−) solda, uzun bacak (+) sağda.', checkpoint: n + ' LED yan yana, aralarında birer boş sütun; kısa bacaklar solda.' },
      { part: ids('direnc-'), chip: n + ' direnç', ring: null, col: [],
        hint: 'Her LED’in kendi direnci olmalı.', checkpoint: 'Her direnç − rayından kendi LED’inin kısa bacağının sütununa iniyor.' }];
    ledler.forEach(function (l, k) {
      var et = SIRA_PINLER[l.pin].etiket;
      if (eskiPin && k === 0) {
        /* Taşınan kablo (devam dersi, 6.2): yalnız kart ucu yer değiştirir. İlerleme yazısı chip'ten (#wd-ilerleme):
           "LED kablosu: D9 → MI" (kartta yazanlar). */
        A.push({ part: ['kablo-' + l.pin.toLowerCase()], chip: 'LED kablosu: ' + SIRA_PINLER[eskiPin].etiket + ' → ' + et, ring: l.pin.toLowerCase(), col: [],
          hint: 'Kablonun yalnız kart ucunu taşı: kartta ' + et + ' yazan pin, kodda ' + l.pin + '.',
          checkpoint: 'Kablonun kart ucu ' + et + ' pininde; LED tarafındaki ucu yerinde kaldı.' });
        return;
      }
      A.push({ part: ['kablo-' + l.pin.toLowerCase()], chip: l.pin + ' kablosu', ring: l.pin.toLowerCase(), col: [],
        hint: 'Kartta ' + et + ' yazan pin, kodda ' + l.pin + '.',
        checkpoint: 'Kablo ' + et + ' pininden ' + (k + 1) + '. LED’in uzun bacağının sütununa gidiyor.' });
    });
    return A;
  }

  function holes() {
    var out = '';
    var i, j;
    for (i = 0; i < COL.length; i++) {
      for (j = 0; j < ROW_UP.length; j++) {
        out += '<rect class="wd-hole" data-col="' + i + '" x="' + (COL[i] - 3) + '" y="' + (ROW_UP[j] - 3) + '" width="6" height="6" rx="1.6"/>';
      }
      for (j = 0; j < ROW_DOWN.length; j++) {
        /* data-col2: alt bloğun sütunu. Ders 1.4'te ikinci LED zinciri alt
           blokta kuruluyor; nabız o sütunlarda da atabilsin diye. Üst blokla
           AYNI anahtarı taşımaz: kanal iki bloğu ayırır, sütun 22'nin üstü
           ile altı birbirine bağlı değildir. */
        out += '<rect class="wd-hole" data-col2="' + i + '" x="' + (COL[i] - 3) + '" y="' + (ROW_DOWN[j] - 3) + '" width="6" height="6" rx="1.6"/>';
      }
    }
    return out;
  }

  /* Ray delikleri ayrı sınıfla çiziliyor: terminal delikleri sütun
     vurgusuna katılır (data-col), ray delikleri katılmaz — çünkü raylar
     DİKEY değil YATAY bağlıdır. */
  function railHoles() {
    var out = '', i, j;
    var rows = RAIL_UP.concat(RAIL_DOWN);
    for (j = 0; j < rows.length; j++) {
      for (i = 1; i < COL.length - 1; i++) {
        /* Gerçeğindeki gibi beşerli gruplar: her 6. delik atlanır. */
        if (i % 6 === 0) continue;
        out += '<rect class="wd-rail-hole" x="' + (COL[i] - 3) + '" y="' + (rows[j] - 3) +
               '" width="6" height="6" rx="1.6"/>';
      }
    }
    return out;
  }

  function railLines() {
    var out = '';
    var conf = [
      { y: RAIL_UP[0] - 8,    k: '+' }, { y: RAIL_UP[1] + 8,    k: '−' },
      { y: RAIL_DOWN[0] - 8,  k: '+' }, { y: RAIL_DOWN[1] + 8,  k: '−' }
    ];
    for (var i = 0; i < conf.length; i++) {
      var art = conf[i].k === '+';
      out += '<line class="wd-rail-line ' + (art ? 'is-plus' : 'is-minus') + '" x1="' + (COL[1] - 6) +
             '" y1="' + conf[i].y + '" x2="' + (COL[COL.length - 2] + 6) + '" y2="' + conf[i].y + '"/>' +
             '<text class="wd-rail-mark ' + (art ? 'is-plus' : 'is-minus') + '" x="' + (COL[0] - 10) +
             '" y="' + (conf[i].y + 4) + '">' + conf[i].k + '</text>';
    }
    return out;
  }

  /* x-ray: ray şeritleri YATAY, sütun şeritleri DİKEY. Aradaki fark tek
     görselde anlaşılsın diye ikisi aynı dille çiziliyor. */
  function railStrips() {
    var out = '', rows = RAIL_UP.concat(RAIL_DOWN);
    for (var j = 0; j < rows.length; j++) {
      out += '<rect class="wd-metal-strip wd-rail-strip" x="' + (COL[1] - 7) +
             '" y="' + (rows[j] - 6) + '" width="' + (COL[COL.length - 2] - COL[1] + 14) +
             '" height="12" rx="5"/>';
    }
    return out;
  }

  function colRect(id, i) {
    /* Sütun vurgusu yalnızca SERBEST iki sırayı kapsar; geri kalanı
       kartın altında kalıyor ve zaten görünmüyor. */
    return '<rect class="wd-col" id="wd-col-' + id + '" x="' + (COL[i] - 7) +
           '" y="' + (SIRA_DIS - 9) + '" width="14" height="' + (SIRA_IC - SIRA_DIS + 18) + '" rx="7"/>';
  }

  /* Faz C1 — "İçini gör": her sütunun 5 deliğinin altında metal bir klips
     var, dışarıdan görünmüyor (spec §C1, çocuğun göremediği ama bilmek
     zorunda olduğu tek kural). Normalde gizli (opacity 0); #wd-xray
     düğmesi plastiği yarı saydamlaştırıp şeritleri ortaya çıkarır. Bir
     parça sütuna takılınca o şerit bakır rengine döner (bkz. setStep). */
  function stripRect(i) {
    var key = COL_KEY[i];
    var idAttr = key ? ' id="wd-strip-' + key + '"' : '';
    return '<rect class="wd-metal-strip"' + idAttr + ' data-col="' + i +
           '" x="' + (COL[i] - 6) + '" y="' + (ROW_UP[0] - 7) +
           '" width="12" height="' + (ROW_UP[4] - ROW_UP[0] + 14) + '" rx="5"/>';
  }
  function strips() {
    var out = '';
    for (var i = 0; i < COL.length; i++) out += stripRect(i);
    return out;
  }

  /* Ders 1.4: alt bloğun şeritleri ve sütun vurguları. Yalnızca ikinci
     LED modunda çizilir; 1.2/1.3 sahnesi birebir aynı kalır. */
  function strips2() {
    var out = '';
    for (var i = 0; i < COL.length; i++) {
      var key = COL_KEY2_ALT[i];
      out += '<rect class="wd-metal-strip"' + (key ? ' id="wd-strip-' + key + '"' : '') +
        ' data-col2="' + i + '" x="' + (COL[i] - 6) + '" y="' + (ROW_DOWN[0] - 7) +
        '" width="12" height="' + (ROW_DOWN[4] - ROW_DOWN[0] + 14) + '" rx="5"/>';
    }
    return out;
  }
  function colRectY(id, i, y0, y1) {
    return '<rect class="wd-col" id="wd-col-' + id + '" x="' + (COL[i] - 7) +
           '" y="' + (y0 - 9) + '" width="14" height="' + (y1 - y0 + 18) + '" rx="7"/>';
  }
  function cols2() {
    return colRectY('a2', C2_ANOT, SIRA2_DIS, SIRA2_IC) +
           colRectY('k2', C2_KATOT, SIRA2_DIS, SIRA2_IC) +
           colRectY('r2', C2_DIRENC, SIRA2_DIS, SIRA2_IC) +
           colRectY('g2', C_DIRENC, SIRA_DIS, SIRA_KOPRU);
  }

  /* LED ve direnç çizimi TEK kaynak: birinci zincir olduğu yerde, ikinci
     zincir (Ders 1.4) aynısı translate ile alt blokta. */
  function direncIc() {
    return '' +
'    <path d="M' + COL[C_KATOT] + ' ' + SIRA_IC + ' H' + (COL[C_KATOT] + 12) + '" stroke="#A9B0BA" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
'    <path d="M' + (COL[C_DIRENC] - 12) + ' ' + SIRA_IC + ' H' + COL[C_DIRENC] + '" stroke="#A9B0BA" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
'    <rect x="' + (COL[C_KATOT] + 12) + '" y="' + (SIRA_IC - 9) + '" width="' + (COL[C_DIRENC] - COL[C_KATOT] - 24) + '" height="18" rx="8" fill="#E7CF9C" stroke="#BC9C5E" stroke-width="1"/>' +
'    <rect x="' + (COL[C_KATOT] + 18) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#C0392B"/>' +
'    <rect x="' + (COL[C_KATOT] + 26) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#C0392B"/>' +
'    <rect x="' + (COL[C_KATOT] + 34) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#6E4B23"/>' +
'    <circle cx="' + COL[C_KATOT] + '" cy="' + SIRA_IC + '" r="3" fill="#8E969F"/>' +
'    <circle cx="' + COL[C_DIRENC] + '" cy="' + SIRA_IC + '" r="3" fill="#8E969F"/>' +
'    <rect x="' + (COL[C_KATOT] + 12) + '" y="' + (SIRA_IC - 9) + '" width="' + (COL[C_DIRENC] - COL[C_KATOT] - 24) + '" height="18" rx="8" fill="url(#wd-res-shade)" pointer-events="none"/>' +
'    <text x="' + ((COL[C_KATOT] + COL[C_DIRENC]) / 2) + '" y="' + (SIRA_IC - 14) + '" class="wd-label">220Ω</text>';
  }

  function ledIc() {
    return '' +
'    <circle class="wd-led-glow" cx="' + ((COL[C_ANOT] + COL[C_KATOT]) / 2) + '" cy="18" r="26" filter="url(#wd-blur)"/>' +
'    <path d="M' + (COL[C_ANOT] + 5) + ' 36 L' + (COL[C_ANOT] + 5) + ' 48 L' + COL[C_ANOT] + ' ' + SIRA_DIS + '" stroke="url(#wd-leg-metal)" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
'    <path d="M' + (COL[C_KATOT] - 5) + ' 36 L' + (COL[C_KATOT] - 5) + ' 54 L' + COL[C_KATOT] + ' ' + SIRA_DIS + '" stroke="url(#wd-leg-metal)" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
'    <ellipse class="wd-leg-land" cx="' + COL[C_ANOT] + '" cy="' + SIRA_DIS + '" rx="3.2" ry="2"/>' +
'    <ellipse class="wd-leg-land" cx="' + COL[C_KATOT] + '" cy="' + SIRA_DIS + '" rx="3.2" ry="2"/>' +
'    <path class="wd-led-bulb" d="M' + (COL[C_ANOT] - 6) + ' 30 L' + (COL[C_ANOT] - 6) + ' 16 A13 13 0 0 1 ' + (COL[C_KATOT] + 6) + ' 16 L' + (COL[C_KATOT] + 6) + ' 30 Z"/>' +
'    <rect class="wd-led-bulb" x="' + (COL[C_ANOT] - 10) + '" y="28" width="' + (COL[C_KATOT] - COL[C_ANOT] + 20) + '" height="6" rx="3"/>' +
'    <path class="wd-led-post" d="M' + (COL[C_ANOT] + 2) + ' 30 L' + (COL[C_ANOT] + 2) + ' 20" />' +
'    <path class="wd-led-cup" d="M' + (COL[C_KATOT] - 3) + ' 30 L' + (COL[C_KATOT] - 3) + ' 22 L' + (COL[C_KATOT] + 6) + ' 14 L' + (COL[C_KATOT] + 6) + ' 24 Z" />' +
'    <path d="M' + (COL[C_KATOT] + 4) + ' 29 L' + (COL[C_KATOT] + 10) + ' 29 L' + (COL[C_KATOT] + 10) + ' 22" fill="none" stroke="#8a4038" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>' +
/* Cam: soldan ışık, sağdan gölge + üst-sol parlama + yaka gölgesi. */
'    <path class="wd-led-glass" d="M' + (COL[C_ANOT] - 6) + ' 30 L' + (COL[C_ANOT] - 6) + ' 16 A13 13 0 0 1 ' + (COL[C_KATOT] + 6) + ' 16 L' + (COL[C_KATOT] + 6) + ' 30 Z" fill="url(#wd-led-shade)"/>' +
'    <rect class="wd-led-glass" x="' + (COL[C_ANOT] - 10) + '" y="28" width="' + (COL[C_KATOT] - COL[C_ANOT] + 20) + '" height="6" rx="3" fill="url(#wd-led-rim)"/>' +
'    <ellipse class="wd-led-glass" cx="' + (COL[C_ANOT] + 1.5) + '" cy="13" rx="3.2" ry="6.5" fill="#fff" opacity="0.55" transform="rotate(18 ' + (COL[C_ANOT] + 1.5) + ' 13)"/>' +
'    <circle class="wd-led-glass" cx="' + (COL[C_ANOT] + 4) + '" cy="5.5" r="1.4" fill="#fff" opacity="0.8"/>' +
'    <text x="' + (COL[C_ANOT] - 11) + '" y="' + (SIRA_DIS - 22) + '" class="wd-sign wd-sign-plus">+</text>' +
'    <text x="' + (COL[C_KATOT] + 11) + '" y="' + (SIRA_DIS - 22) + '" class="wd-sign">−</text>';
  }

  /* Ders 1.4 ikinci zinciri. Parçalar dışta mutlak konumlu (takma hareketi
     delikleri sahne koordinatında arıyor), çizim içte translate ile. */
  function zincir2Markup() {
    var kay = '<g transform="translate(' + DX2 + ',' + DY2 + ')">';
    return '' +
      '<g class="wd-part" id="wd-part-jumper-gnd2" data-part="jumper-gnd2">' +
        wireMarkup('wd-path-gnd2', kopruPath(), '#33383F', '#6E7682') +
        pinMarkup(COL[C2_DIRENC], SIRA2_DIS, '#33383F') +
        pinMarkup(COL[C_DIRENC], SIRA_KOPRU, '#33383F', 'alt') +
      '</g>' +
      '<g class="wd-part" id="wd-part-jumper-d6" data-part="jumper-d6">' +
        wireMarkup('wd-path-d6', d6WirePath(), '#E8A317', '#FFE08A') +
        pinMarkup(COL[C2_D6], SIRA_KART, '#E8A317', 'alt') +
        pinMarkup(COL[C2_ANOT], SIRA2_IC, '#E8A317', 'alt') +
      '</g>' +
      '<g class="wd-part wd-drop" id="wd-part-resistor2" data-part="resistor2">' + kay + direncIc() + '</g></g>' +
      '<g class="wd-part wd-drop wd-led2" id="wd-part-led2" data-part="led2">' + kay + ledIc() + '</g></g>';
  }
  function kivilcim2() {
    var k = function (yol, dur, begin, ters) {
      return '<circle class="wd-spark wd-spark2" r="3.6"><animateMotion dur="' + dur + '" repeatCount="indefinite" begin="' + begin + '"' +
        (ters ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : '') + '><mpath href="#' + yol + '"/></animateMotion></circle>';
    };
    return k('wd-path-d6', '1.6s', '0s') + k('wd-path-d6', '1.6s', '0.8s') + k('wd-path-gnd2', '1.2s', '0.2s');
  }

  /* --- LAPTOP (2026-10-14): 3B sahnelerdeki modelin Blender render'ı ---
     blender/laptop.py → assets/img/kart/laptop.webp (1000 × 1019 px, önden 14°, yukarıdan 32°).
     Arda: "kartın yanında bilgisayar küçük kaldı" → "Büyük, köşesi kadraj dışı": genişlik 236 birim
     (eski çizim 124), sol çeyreği viewBox'ın (x -172) dışında; ekranın neredeyse tamamı görünür.
     Ekran içeriği (I13, 2026-10-29; Arda 10-25: "ide uygulaması ders 1.1 deki gibi tıpatıp aynısı olacak bütün
     derslerde", 10-28: "6.1 dersinde 1. adımdaki laptop ekranı aynı şekilde 3b devre kurulum kısımlarında filan da olsun"):
     Ders 1.1'in IDE'sinin kendi görüntüsü (assets/img/kart/ide-ekran.webp, tools/ide-ekran-uret.mjs), sol paneldeki laptopun
     11 HTML'deki bloğunun AYNI işaretlemesi; elle çizim yok. Devre sahnesinde IDE hep kurulu: masaüstü görüntüsü yok. 3B'si
     sahne3b.js'te aynı görüntü (IDE_EKRAN.ide). 160 × 100'lük yerel çerçevede, matrisle render'daki eğik ekrana oturur —
     ortografik render'da dikdörtgen paralelkenara düşer, afin matris birebir taşır. Ekran köşeleri
     ve kablo çıkışı (takılı fişin ucu) betiğin yazdırdığı ISARET satırından, piksel. */
  var LAPTOP_2B = {
    boy: [1000, 1019],
    ekran: [[209.9, 54.6], [949.6, 152.3], [914.0, 612.9], [174.3, 515.2]],   // sol üst, sağ üst, sağ alt, sol alt
    kablo: [914.0, 831.5], kabloIleri: [964.3, 838.1]
  };
  var LT_X = -236, LT_Y = -20, LT_W = 236;
  /* laptop.webp'nin saydam olmayan kutusunun sağı ve altı (sahne birimi, 1B-3 ölçümü; tests/test-modul6.mjs
     resimden denetler). Kumanda kolunun B yerleşimi laptopun altına buna göre oturur. */
  var LT_ALFA = { x1: -6.6, y1: 210.1 };
  function laptopNokta(q) { var s = LT_W / LAPTOP_2B.boy[0]; return [LT_X + q[0] * s, LT_Y + q[1] * s]; }
  /* Ekranın yerel çerçevesi (160 × 100) → sahne: render'daki eğik ekrana oturan afin matris (a b c d e f). */
  function laptopEkranMatris() {
    var E = LAPTOP_2B.ekran.map(laptopNokta), tl = E[0], tr = E[1], bl = E[3];
    return [(tr[0] - tl[0]) / 160, (tr[1] - tl[1]) / 160, (bl[0] - tl[0]) / 100, (bl[1] - tl[1]) / 100, tl[0], tl[1]];
  }
  function laptopEkranNokta(u, v) { var m = laptopEkranMatris(); return [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]]; }
  /* Ekranın T1a kadrajında görünmesi gereken üst-orta bölgesi (I13'ten, 2026-10-29, önce ekrandaki başlık yazısının yeri),
     yerel çerçevede: ortası x, taban çizgisi y, yazı boyu, yarı eni (Arial kalın 6,2 birimlik yazının tarayıcıdaki yarı eni ≈ 18,
     2026-10-24). Kumanda kolu düzeninin sabit kadrajı (T1a: T1_SOL, T1_TEPE) bu bölgeye göre çizilir. Sayılar I13'te (ekran
     Ders 1.1'in IDE görüntüsü oldu) DEĞİŞMEDİ: on dersin viewBox'ı aynı. tests/test-modul6.mjs bölgenin kutusunu (I13'ten önce
     ölçülmüş yazı kutusu, T1A.baslikKutu) kadrajda denetler. */
  var LT_BASLIK = { x: 80, y: 7.5, boy: 6.2, yariEn: 18 };
  function sayi(v) { return +v.toFixed(2); }
  function laptopMarkup() {
    var m = laptopEkranMatris().map(sayi);
    /* Resim fişsiz; takılı fiş ayrı küçük kırpıntı (render'ın 840,800–990,876 kutusu): kart tezgahta
       değilken kablosu da yok, fiş de gizlenir (.is-kartsiz). */
    var s = LT_W / LAPTOP_2B.boy[0];
    return '  <g id="wd-laptop">' +
      '<image class="wd-laptop-render" href="assets/img/kart/laptop.webp" x="' + LT_X + '" y="' + LT_Y + '" width="' + LT_W +
        '" height="' + sayi(LT_W * LAPTOP_2B.boy[1] / LAPTOP_2B.boy[0]) + '" preserveAspectRatio="none"/>' +
      '<image class="wd-laptop-fis" href="assets/img/kart/laptop-fis.webp" x="' + sayi(LT_X + 840 * s) + '" y="' + sayi(LT_Y + 800 * s) +
        '" width="' + sayi(150 * s) + '" height="' + sayi(76 * s) + '" preserveAspectRatio="none"/>' +
      /* Ekran: sol paneldeki laptopun bloğuyla aynı görüntü + parıltı (I13). Grup sınıfı ve matrisi aynı kalır (test-wiring
         laptop ekranının görünen payını, test-modul6 T1a kadrajını bu gruptan ölçer). */
      '<g class="wd-laptop-ekran" transform="matrix(' + m.join(' ') + ')">' +
        '<image class="lt-ide" href="assets/img/kart/ide-ekran.webp" width="160" height="100" preserveAspectRatio="none"/>' +
        '<rect width="160" height="100" fill="url(#wd-screenGlare)"/>' +
      '</g>' +
    '</g>';
  }
  /* Kablo laptoptaki fişin ucundan çıkış yönünde başlar, kartın fişine girer (bx: fişteki ucu, takılı 34 / çekik
     −6 = 34 − 40, wiring-diagram.css). Takılıyken fişe yatay girer. Çekikken fişin arkası laptopun ekran kenarına
     ≈ 8 birim yaklaşıyor, yatay giriş kısa bir S çiziyordu (T5 incelemesi §5 öneri 1, 2026-10-21): ikinci kontrol
     noktası 10 birim geriden ve 11 birim aşağıdan (y 150) geçer, kablo fişe aşağıdan kavisle girer. dx, dy: gölge
     ve parlama çizgisinin kayması. */
  function usbYol(bx, dx, dy) {
    var k = laptopNokta(LAPTOP_2B.kablo), ki = laptopNokta(LAPTOP_2B.kabloIleri);
    var ux = ki[0] - k[0], uy = ki[1] - k[1], L = Math.hypot(ux, uy);
    var cekik = bx < 34;
    var p = [k, [k[0] + ux / L * 24, k[1] + uy / L * 24], cekik ? [bx - 10, 150] : [bx - 18, 139.1], [bx, 139.1]];
    var f = function (q) { return sayi(q[0] + dx) + ' ' + sayi(q[1] + dy); };
    return 'M' + f(p[0]) + ' C ' + f(p[1]) + ' ' + f(p[2]) + ' ' + f(p[3]);
  }

  /* ============================================================
     KUMANDA KOLU DÜZENİ (Ders 6.1, 6.2) — mount({ ledSirasi, buton, kumanda: {}, kurulacak })
     ============================================================
     3.1'in devresinin (LED sırası + buton) yanına Deneyap Kumanda Kolu (M26) ve I2C kablosu gelir. Kol
     breadboard'a TAKILMAZ, masada durur (rehberde "Koydum"); kablo kartın I2C soketinden kolun soketine
     ("Taktım"; halka #wd-ring-i2c kartın ağzında). Devam dersinde ikisi rehberin adımı (kumandaAdimlari),
     kart ve 3.1'in devresi baştan takılı (bkz. DEVAM MODU).
     YER: kolun tezgahtaki yeri TEK yerde, KOL_SECILEN (ders verisinde yazılmaz). S1 görsel turunda (1B-3, 1B-4) dört aday,
     kol panelinde yedi aday gerçek sayfada ölçüldü; SEÇİLEN T1a: breadboard'un sağında, gerçek boy, kablo
     breadboard'un altından, sahne küçülmez (kol paneli 2026-10-23, .superpowers/sdd/2026-10-19-yeni-dersler-6-9/
     kol-paneli/SECIM.md; Arda 2026-10-22: "kolun yerini filan sen ayarla, güzel okunaklı yere koyulsun").
     Seçilmeyen adaylar (A, A1, B, C) ve adresteki ?kol= karşılaştırma kancası 2026-10-24'te kaldırıldı (kodları
     b29af61'de, ölçüleri SECIM.md'de).
     Ölçüler kaynaklarından (tests/test-modul6.mjs resimlerin alfa kutusuyla denetler, review-1b B7):
       kumanda-ust.webp  blender/deneyap-modul.py DAL=KOL (kumanda-konum.json). Kadraj −2..168 × −2..233
                         birim. Teknik resim (mm): PCB 25,4 × 38,1; kol ekseni soldan 14,10 + etek yarıçapı
                         13,15 = etek sağda 27,25'e taşar; I2C soketleri ALT yüzde, kısa kenarların ortasında,
                         ağız kenardan 0,5 içeride: kolun fişi modülün ALTINDA çizilir.
       jst-fis-ust.webp  blender/jst_olcu.py: kadraj x −28..0 × y −24..24 birim, ağız sağ-orta; fiş 5,0 mm,
                         takılıyken 3,0 mm'si sokette, 2,0 mm'si dışarıda; teller 1,0 mm adımla, Ø 0,8 mm.
       kartın soketi     BoardSVG.KONUM.jst → i2cAgzi(): ağız yerel (x; y + h/2) → kartSahne, ağız +y'ye.
       yerleşim          breadboard ve laptop render'larının alfa kutusundan (BB_KUTU, LT_ALFA); aradaki
                         boşluklar tasarım kararı (aşağıda KOL_DUZEN).
     Kablo fişin ucundan ucuna 10 cm (resmî ürün sayfası). SVG'deki tel fiş gövdesinin arka yüzünden öbür
     fişinkine: bu boydan iki ucun sokette kalanı ve gövdesi düşülür; yerleşimin tek serbest sayısı (kolun
     yüksekliği) bu boya göre çözülür. */
  var KOL_MM = P / 2.54;                                     // 1 mm = 6,063 birim (pin adımı 2,54 mm = 15,4)
  var KOL_KADRAJ = [-2, -2, 170, 235];                       // kumanda-ust.webp'nin kadrajı (birim)
  var KOL_PCB = [25.4 * KOL_MM, 38.1 * KOL_MM];              // 154 × 231
  var KOL_ETEK = 27.25 * KOL_MM;                             // 165,2: eteğin sağ ucu
  /* Kol ekseni (kolun başlığının merkezi), PCB'nin sol üst köşesinden: blender/deneyap-modul.py M26['kol'] = (14.10, 19.95) mm
     (teknik resim: soldan 14,10, alttan 18,15 → üstten 38,1 − 18,15). 6.2'nin yönsüz "itildi" halkası (kumandaMarkup
     .wd-kol-itik) burada; elle aktarılır, tests/test-modul6.mjs .py'nin metninden denetler. */
  var KOL_EKSEN = [14.10 * KOL_MM, 19.95 * KOL_MM];          // 85,5 / 121,0
  var KOL_AGIZ = { alt: [KOL_PCB[0] / 2, KOL_PCB[1] - 0.5 * KOL_MM], ust: [KOL_PCB[0] / 2, 0.5 * KOL_MM] };
  var JST_KADRAJ = [-28, -24, 28, 48], JST_IC = 3.0 * KOL_MM, JST_DIS = 2.0 * KOL_MM;
  var TEL_ADIM = 1.0 * KOL_MM, TEL_CAP = 0.8 * KOL_MM;
  var KABLO_BOY = 100 * KOL_MM;
  var KOL_PAY = 8;                                           // viewBox kenar payı (taban kadrajdaki gibi)
  var KOL_YARI = 1.5 * TEL_ADIM + TEL_CAP / 2;               // 4 telli şeridin yarı eni
  /* Kolun kadrajının hizası (preserveAspectRatio): boydan sınırlı ekranda (1024×768) yatay artık sola gider: laptop tam
     görünür, sahnenin sol üstündeki "İçini gör" düğmesi laptopun solundaki boş bantta kalır (xMid'de laptopun ekranına
     biner), kol ve kablo sağ kenarda. Geniş ekranda (enden sınırlı) yatay artık yok, hiza fark etmez. */
  var KOL_HIZA = 'xMaxYMid meet';
  /* I2C kablosunun dört teli (2026-10-24): Özgür'ün 2026-10-21 prototip fotoğrafları (kitin modülleriyle gelen 4'lü
     JST kablo; kartın ve kolun soketi yakından) Qwiic renklerini gösteriyor. Kartın soketinde soldan sağa siyah,
     kırmızı, mavi, sarı (GND, 3V3, SDA, SCL); kolun soketinde, "Kumanda Kolu" yazısı düz okunurken soldan sağa sarı,
     mavi, kırmızı, siyah: kablo dönmeden U çiziyor. ofs şeritteki yer (TEL_ADIM biriminde; kart ucunda +ofs solda,
     kol ucunda sağda: kolSerit'in normali). Renk ve parlama WD'nin kendi jumper paletinden, yeni renk yok: GND
     kablolarının siyahı, SIRA_KABLO_RENK'in D5 kırmızısı (butonun 3V3 kablosuyla aynı), D9 mavisi ve D6 sarısı.
     Fiş görseli (jst-fis-ust.webp, jst_olcu.py nötr #A9AFB6) tellerini gösterir ama şerit fişin arka yüzünden başlayıp
     onları örter: renk tek elden. Aynı görsel iki uçta da (U'da biri öbürünün aynası) kullanıldığı için nötr kalır. */
  var I2C_TEL = [
    { ofs: -1.5, ad: 'SCL', renk: SIRA_KABLO_RENK.D6 },
    { ofs: -0.5, ad: 'SDA', renk: SIRA_KABLO_RENK.D9 },
    { ofs: 0.5, ad: '3V3', renk: SIRA_KABLO_RENK.D5 },
    { ofs: 1.5, ad: 'GND', renk: ['#33383F', '#6E7682'] }
  ];
  /* T1a (kol paneli 2026-10-23, SEÇİLEN: tasarım T1 + hakemlerin düzeltmeleri; kol-paneli/SECIM.md). Kol gerçek boy,
     breadboard'un 4 birim sağında (B'nin aralığı; 7 ya da 10 birimde 10 cm kablo bu diple yetmiyor, boy 1-4 birim
     uzun kalıyor: hesaplandı). Kablo breadboard'un ALTINDAN geçer: dibi breadboard'un altında (T1_DIP), kolun
     yüksekliği 10 cm'den çözülür (A'nın kuralı).
     KADRAJ SABİT (2026-10-24, Arda: geniş ekranda kadraj dışında kalan laptop "görünsün bence"; kamera kayması yok):
     kurulumun başından son hâline aynı viewBox. Laptopun ekranı (üst-orta bölgesi LT_BASLIK), USB girişi, karttan
     çekilen Type-C fişi ve kablosu, breadboard ve kolun yeri birlikte görünür. Solu ve üstü ekranın o bölgesinden
     KOL_PAY (bölgenin sol alt köşesi en solda, sol üst köşesi en üstte: ekran eğik), sağı kolun eteğinden, altı
     kablonun dibinden KOL_PAY. Bedeli sahnenin küçülmesi (kolsuz 6.1'e göre; ölçüler .superpowers/sdd/
     2026-10-19-yeni-dersler-6-9/task-1e-kadraj.md): geniş ekranda enden, 1024×768'de boydan.
     Eski kayan kamera (2026-10-23/24): Güç'te kolsuz kadraj (VB_TABAN, laptop görünür), Çıkardım'da 620 ms kolun dar
     kadrajına (T1_KAYAN: sahne küçülmez, laptop geniş ekranda dışarıda) kayar, kol kayma bitince iner. Geri almak
     TEK SATIR: T1a'da "kadraj: T1_SABIT" yerine "kadraj: T1_KAYAN, kamera: true" (kamera() ve Hareket.kadraj duruyor).
     Alanlar: s ölçek (gerçek boy 1), x kolun sol kenarı, dip kablonun dibi, r/rh U'nun köşeleri (kolU), soket
     kablonun girdiği kol soketi ('alt': "Kumanda Kolu" kenarı), kadraj viewBox, kamera (isteğe bağlı) kolsuz
     kadrajdan kadraja kayma, yerMetni rehber metnindeki {kolYeri}. Kolun yüksekliği (y) 10 cm'den çözülür. */
  var T1_X = BB_KUTU.x1 + 4;
  var T1_SAG = T1_X + KOL_ETEK + KOL_PAY;
  var T1_UST = BB_KUTU.y0 - KOL_PAY;
  var T1_DIP = T1_UST + VB_TABAN[3] - KOL_PAY - KOL_YARI;
  var T1_ALT = T1_DIP + KOL_YARI + KOL_PAY;
  var T1_SOL = laptopEkranNokta(LT_BASLIK.x - LT_BASLIK.yariEn, LT_BASLIK.y)[0] - KOL_PAY;
  var T1_TEPE = Math.min(T1_UST, laptopEkranNokta(LT_BASLIK.x - LT_BASLIK.yariEn, LT_BASLIK.y - 0.72 * LT_BASLIK.boy)[1] - KOL_PAY);
  var T1_SABIT = [T1_SOL, T1_TEPE, T1_SAG - T1_SOL, T1_ALT - T1_TEPE];
  var T1_KAYAN = [T1_SAG - VB_TABAN[2], T1_UST, VB_TABAN[2], VB_TABAN[3]];
  var KOL_DUZEN = {
    T1a: { s: 1, x: T1_X, dip: T1_DIP, r: 0.5, rh: 0.15, soket: 'alt', kadraj: T1_SABIT, yerMetni: "breadboard'un sağına" }
  };
  /* Kolun yeri TEK yerde (2026-10-24, Ders 6.2 talimatı §7.b): kol panelinin 2026-10-23 seçimi (Arda 2026-10-22 "kolun yerini
     filan sen ayarla"; kol-paneli/SECIM.md). Ders verisi yalnız "kumanda düzeni var" der (ders.kumanda); 6.1 ve 6.2 aynı yeri
     ve aynı sabit kadrajı buradan okur, veride yer yazılırsa mount onu yok sayar ve konsola yazar. */
  var KOL_SECILEN = 'T1a';
  /* Kolun iki I2C soketi PCB'nin ALTINDA, iki kısa kenarın ortasında (resmî teknik resim, 1B-1): üstten bakan çocuk
     göremez. Rehber metnindeki {kolSoketi}: düzenin kablosunun girdiği soketin kenarı, o kenardaki baskıyla
     (kumanda-ust.webp: "Kumanda Kolu" alt kenarda, "DENEYAP" üst kenarda). Yer değişince metin de değişir.
     Bugünkü yol (kolU: aşağı → yatay → yukarı) kabloyu kola aşağıdan sokar, yani 'alt' sokete; üst sokete
     yukarıdan giren yol (C adayının kolJ'si) 2026-10-24'te adayla birlikte kalktı. */
  var KOL_SOKET_METNI = { alt: '<b>Kumanda Kolu</b> yazısının olduğu kenarda', ust: '<b>DENEYAP</b> yazısının olduğu kenarda' };
  function kolSayi(v) { return +v.toFixed(2); }
  function kolKubik(g, t) {
    var u = 1 - t;
    return [u * u * u * g[0][0] + 3 * u * u * t * g[1][0] + 3 * u * t * t * g[2][0] + t * t * t * g[3][0],
            u * u * u * g[0][1] + 3 * u * u * t * g[1][1] + 3 * u * t * t * g[2][1] + t * t * t * g[3][1]];
  }
  function kolTurev(g, t) {
    var u = 1 - t;
    return [3 * u * u * (g[1][0] - g[0][0]) + 6 * u * t * (g[2][0] - g[1][0]) + 3 * t * t * (g[3][0] - g[2][0]),
            3 * u * u * (g[1][1] - g[0][1]) + 6 * u * t * (g[2][1] - g[1][1]) + 3 * t * t * (g[3][1] - g[2][1])];
  }
  // Her kübikte n örnek: nokta, birim teğet, baştan birikimli boy.
  function kolOrnekle(segs, n) {
    var out = [], boy = 0, onceki = null;
    segs.forEach(function (g, si) {
      for (var i = si ? 1 : 0; i <= n; i++) {
        var p = kolKubik(g, i / n), v = kolTurev(g, i / n), L = Math.hypot(v[0], v[1]) || 1;
        if (onceki) boy += Math.hypot(p[0] - onceki[0], p[1] - onceki[1]);
        out.push({ p: p, t: [v[0] / L, v[1] / L], s: boy });
        onceki = p;
      }
    });
    return out;
  }
  function kolBoy(segs) { var o = kolOrnekle(segs, 160); return o[o.length - 1].s; }
  // Aşağı → yatay → yukarı: dipte yatay teğet; uçta kablo yukarı doğru fişe girer.
  function kolU(P0, P3, dip, r, rh) {
    var mx = (P0[0] + P3[0]) / 2;
    r = r || 0.6; rh = rh || 0.45;
    return [[P0, [P0[0], P0[1] + (dip - P0[1]) * r], [P0[0] + (mx - P0[0]) * rh, dip], [mx, dip]],
            [[mx, dip], [mx + (P3[0] - mx) * (1 - rh), dip], [P3[0], P3[1] + (dip - P3[1]) * r], P3]];
  }
  // Fişin arka yüzünden görselin tel ucuna düz parça: SVG teli görseldeki telin üstüne biner, renk tek elden.
  function kolDuz(a, b) { return [a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + (b[0] - a[0]) * 2 / 3, a[1] + (b[1] - a[1]) * 2 / 3], b]; }
  function kolCoz(f, lo, hi, hedef, artan) {
    for (var i = 0; i < 50; i++) { var m = (lo + hi) / 2; if ((f(m) < hedef) === artan) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /* Kartın I2C soketinin ağzı (sahne): KONUM.jst'in −x kenarının ortası, kart dönüşümüyle. Ağız sahnede +y'ye
     (aşağı) bakar; fiş ona aşağıdan girer. Sabit yazılmaz: kart çizimi değişirse halka ve kablo onunla gelir. */
  function i2cAgzi() { return (KU && KU.jst) ? kartSahne(KU.jst.x, KU.jst.y + KU.jst.h / 2) : null; }
  function kolDuzeni(yer) {
    var d = KOL_DUZEN[yer], agizKart = i2cAgzi();
    if (!d || !agizKart) return null;
    var s = d.s, yon = d.soket === 'alt' ? 1 : -1, ag = KOL_AGIZ[d.soket];
    var G0 = [agizKart[0], agizKart[1] + JST_DIS];                          // fiş gövdesinin arka yüzü (tel başlar)
    var P0 = [agizKart[0], agizKart[1] - JST_KADRAJ[0]];                    // fiş görselinin tel ucu
    var hedef = KABLO_BOY - (JST_IC + JST_DIS) * (1 + s);                  // iki uçta sokette + gövdede kalan
    var uc = function (y) {
      var agiz = [d.x + ag[0] * s, y + ag[1] * s];
      return { agiz: agiz, G3: [agiz[0], agiz[1] + yon * JST_DIS * s], P3: [agiz[0], agiz[1] - yon * JST_KADRAJ[0] * s] };
    };
    var zincir = function (u, egri) { return [kolDuz(G0, P0)].concat(egri, [kolDuz(u.P3, u.G3)]); };
    // Kolun yüksekliği 10 cm'den: U'nun dibi sabit (d.dip), kol yukarı çıktıkça kablo uzar. Üst sınır: kolun fiş
    // ucu kablonun dibinin üstünde kalır (altında U tanımsız, boy yeniden uzar).
    var yUst = Math.min(300, d.dip - (ag[1] - yon * JST_KADRAJ[0]) * s - 1);
    var y = kolCoz(function (yy) { var u = uc(yy); return kolBoy(zincir(u, kolU(P0, u.P3, d.dip, d.r, d.rh))); }, -300, yUst, hedef, false);
    var segs = zincir(uc(y), kolU(P0, uc(y).P3, d.dip, d.r, d.rh));
    var orn = kolOrnekle(segs, 80);
    var vb = d.kadraj.slice();                                           // kadraj düzenin kendisinden
    return { yer: yer, yerMetni: d.yerMetni, soketMetni: KOL_SOKET_METNI[d.soket], s: s, x: d.x, y: y, yon: yon, agizKart: agizKart,
             agizKol: uc(y).agiz, segs: segs, orn: orn, hedef: hedef, vb: vb, hiza: KOL_HIZA,
             kamera: d.kamera ? { bas: VB_TABAN.slice(), son: vb.slice() } : null };
  }
  // Tek telin şeridi: merkez çizgiden ofs uzakta, yarı eni yari; ölçek boyca 1'den kolun ölçeğine iner (s; T1a'da 1).
  function kolSerit(orn, s, ofs, yari) {
    var sol = [], sag = [], son = orn[orn.length - 1].s || 1;
    orn.forEach(function (o) {
      var k = 1 + (s - 1) * (o.s / son), nx = -o.t[1], ny = o.t[0], a = (ofs + yari) * k, b = (ofs - yari) * k;
      sol.push(kolSayi(o.p[0] + nx * a) + ' ' + kolSayi(o.p[1] + ny * a));
      sag.push(kolSayi(o.p[0] + nx * b) + ' ' + kolSayi(o.p[1] + ny * b));
    });
    return 'M' + sol.join(' L') + ' L' + sag.reverse().join(' L') + ' Z';
  }
  function kolFis(agiz, aci, s) {
    return '<g transform="translate(' + kolSayi(agiz[0]) + ' ' + kolSayi(agiz[1]) + ') rotate(' + aci + ')' + (s !== 1 ? ' scale(' + s + ')' : '') + '">' +
      '<image href="assets/img/kart/jst-fis-ust.webp" x="' + JST_KADRAJ[0] + '" y="' + JST_KADRAJ[1] + '" width="' + JST_KADRAJ[2] +
      '" height="' + JST_KADRAJ[3] + '" preserveAspectRatio="none"/></g>';
  }
  /* Kartın ağzına halka (pin halkaları gibi parçaların ÜSTÜNDE) ve kılavuz: ağzın altından sokete doğru kısa
     ok, "fişi buraya, aşağıdan it" (guideMarkup kalıbı; halkayla birlikte yanar). */
  function i2cHalkaMarkup(agiz) {
    var x = kolSayi(agiz[0]), y = agiz[1];
    return '<circle class="wd-ring" id="wd-ring-i2c" cx="' + x + '" cy="' + kolSayi(y) + '" r="8.5"/>' +
      '<g class="wd-guide" id="wd-guide-i2c">' +
        '<path d="M' + x + ' ' + kolSayi(y + 26) + ' V' + kolSayi(y + 5) + '" fill="none"/>' +
        '<path d="M' + kolSayi(x - 5) + ' ' + kolSayi(y + 10) + ' L' + x + ' ' + kolSayi(y + 5) + ' L' + kolSayi(x + 5) + ' ' + kolSayi(y + 10) + '" fill="none"/>' +
      '</g>';
  }
  function kumandaMarkup(D) {
    var tel = '', k = KOL_KADRAJ, s = D.s;
    // Her tel: kendi renginde gövde (tam en) + ince parlama (jumper'ların wd-wire / wd-wire-gloss ikilisi gibi).
    I2C_TEL.forEach(function (t) {
      var o = t.ofs * TEL_ADIM;
      tel += '<path class="wd-i2c-tel" data-tel="' + t.ad + '" d="' + kolSerit(D.orn, s, o, TEL_CAP / 2) + '" fill="' + t.renk[0] + '"/>' +
             '<path class="wd-i2c-parlama" data-tel="' + t.ad + '" d="' + kolSerit(D.orn, s, o + 0.5, 0.55) + '" fill="' + t.renk[1] + '"/>';
    });
    var merkez = 'M' + D.segs[0][0].map(kolSayi).join(' ') + D.segs.map(function (g) {
      return ' C ' + g.slice(1).map(function (p) { return kolSayi(p[0]) + ' ' + kolSayi(p[1]); }).join(' ');
    }).join('');
    return '<g id="wd-kumanda-duzen" data-yer="' + D.yer + '" data-hedef-boy="' + kolSayi(D.hedef) + '" data-olcek="' + s +
        '" data-agiz-kol="' + D.agizKol.map(kolSayi).join(' ') + '" data-agiz-kart="' + D.agizKart.map(kolSayi).join(' ') + '">' +
      '<g class="wd-part" id="wd-part-kablo-i2c" data-part="kablo-i2c">' +
        // Fişler önce: SVG teli fiş gövdesinin arka yüzünden başlar, görseldeki telin üstüne biner.
        kolFis(D.agizKol, D.yon === 1 ? -90 : 90, s) +     // kolun fişi: modülün görseli bunun üstüne biner (ALT yüz)
        kolFis(D.agizKart, -90, 1) +
        '<path d="' + kolSerit(D.orn, s, 0, KOL_YARI) + '" fill="#000" opacity="0.10" transform="translate(0.8 1.2)"/>' +
        tel +
        // Merkez çizgi görünmez: takma hareketinde kalem ucu bunun üstünde kartın ağzından kolun ağzına gider; testler ölçer.
        '<path id="wd-path-i2c" class="wd-kalem-yolu" d="' + merkez + '" fill="none" stroke="none"/>' +
      '</g>' +
      '<g class="wd-part wd-drop" id="wd-part-kumanda" data-part="kumanda">' +
        '<image class="wd-kumanda-render" href="assets/img/kart/kumanda-ust.webp" x="' + kolSayi(D.x + k[0] * s) + '" y="' + kolSayi(D.y + k[1] * s) +
          '" width="' + kolSayi(k[2] * s) + '" height="' + kolSayi(k[3] * s) + '" preserveAspectRatio="none"/>' +
        /* Kodun deseni kolu itince (desen[].kol 'itik' → .is-kol-itik, Ders 6.2) kol başlığını çepeçevre saran YÖNSÜZ halka:
           eksen KOL_EKSEN, yarıçap eteğin 4 birim dışı. Yön gösterilmez (6.2 yön iddia etmez); başka hâlde gizli (CSS). */
        '<circle class="wd-kol-itik" cx="' + kolSayi(D.x + KOL_EKSEN[0] * s) + '" cy="' + kolSayi(D.y + KOL_EKSEN[1] * s) +
          '" r="' + kolSayi((KOL_ETEK - KOL_EKSEN[0]) * s + 4) + '" fill="none"/>' +
      '</g>' +
      i2cHalkaMarkup(D.agizKart) +
    '</g>';
  }
  /* Takma işaretleri: kol masaya konur, deliğe girmez (tık yok; 3B yeri için WiringDiagram.KUMANDA); kablonun
     kalemi kartın ağzından kolun ağzına. */
  function kumandaTakDelik(D) {
    TAK_DELIK['kumanda'] = [];
    TAK_DELIK['kablo-i2c'] = [D.agizKart.slice(), D.agizKol.slice()];
  }
  /* Rehber adımları (devam dersinde GUC_ADIMI'ndan sonra; wiringGuide aynı sırada): kol "Koydum", kablo "Taktım". */
  function kumandaAdimlari() {
    return [
      { part: ['kumanda'], chip: 'Kumanda kolu', ring: null, col: [], dugme: 'Koydum',
        hint: 'Kumanda kolunu masaya, breadboard’un yanına koy: breadboard’a takılmaz.',
        checkpoint: 'Kumanda kolu masada, üstündeki yazı sana düz okunuyor.' },
      { part: ['kablo-i2c'], chip: 'I2C kablosu', ring: 'i2c', col: [],
        hint: 'USB değil: GÜÇ ışığının yanındaki küçük beyaz soket.',
        checkpoint: 'Kablonun bir ucu kartın I2C soketinde, öbür ucu kumanda kolunun soketinde.' }
    ];
  }
  // desen[].kol → #wd-part-kumanda sınıfı (is-kol-orta …): kolun hâli kodun desenden (3B ve CSS bu sınıftan okur).
  var KOL_HAL = { 'orta': 'orta', 'x+': 'x-arti', 'x-': 'x-eksi', 'itik': 'itik' };
  /* ===== KUMANDA KOLU DÜZENİ sonu ===== */

  /* ============================================================
     SÜRÜCÜ DÜZENİ (Ders 7.1; robot ortak altyapısı 4e, talimat §6) — mount({ ledSirasi, buton, kumanda: {}, surucu: {}, kurulacak })
     ============================================================
     B planı (RK A-9): 7.1'in masa sahnesi 6.2'nin tezgahının devamı (kart + breadboard; kol ve kablosu ilk adımda çıkarılır).
     Masaya Deneyap Çift Kanallı Motor Sürücü (M20) konur; I2C kablosu kartın soketinden sürücünün soketine, motor telleri ve
     güç kablosunun iki telli ucu klemenslere. Motorlar ve powerbank kadraj DIŞINDA (powerbank breadboard'dan büyük: sahne
     küçülürdü): tellerin ucu kadrajın SAĞ kenarında, çipli (SURUCU_CIP; RK A-4'ün fiziksel ataması: aracın arkasından bakınca
     soldaki motor → BO, sağdaki → AO; ekranda kutup ve "MOTOR1 = AO" iddiası yok). Veri yalnız "düzen var" der (ders.surucu);
     yer TEK yerde, SURUCU_SECILEN (kumandanın KOL_SECILEN kalıbı). 3B (sahne3b.js) aynı SVG'yi ve WiringDiagram.SURUCU'yu okur.
     ÖLÇÜLER: M20 kumanda koluyla aynı boyda (25,4 × 38,1 mm) ve I2C soketleri aynı yerde (alt yüz, kısa kenarların ortası,
     ağız kenardan 0,5 mm içeride): KOL_PCB, KOL_AGIZ. Klemensler (üst yüz, 2'li, adım 3,5 mm, gövde 7,0 × 8,0 mm): VM/GND sol
     kenarda alttan 4,1–12,1; AO sağda aynı yükseklikte; BO sağda alttan 26,0–34,0; teller dış uzun kenardan girer (resmî teknik
     resim, parcalar.md §3.2; talimat §8.1). SURUCU_OLCU (2026-11-01, R4-V): blender/deneyap-modul.py DAL=SURUCU'nun
     surucu-konum.json'undan elle aktarıldı (resmin kadrajı KADRAJ_M20['ust'], ağızlar = KOL_AGIZ, girişler + yönleri ve kutbu;
     kutup Fritzing parçasının bağlantı noktalarından: A0-/B0- ÜST vida, A0+/B0+ ALT vida, VM üst, GND alt. A'nın 10-30 geçici
     değerlerinde motor kutupları tersti), tests/test-arac.mjs resmin alfa kutusuyla denetler.
     YERLEŞİM (talimat §6.2, §6.6; ölçüler task-4-report.md §2): M20 dik (kolun T1a yeri, D1) konamaz: VM/GND girişi breadboard'a
     4 birim uzaktan SOLA bakar (180°'de AO/BO), sağa kaydırılırsa 10 cm kablo yetmez. Yaşayan adaylar YATAY: ağız sola bakar,
     kartın kablosu breadboard'un altından (kolun dibi T1_DIP) gelip breadboard'un SAĞINDA yükselir (S), klemens girişleri yukarı
     ve aşağı bakar, teller dönüp sağ kenara gider. Kablonun boyu (10 cm) M20'nin yüksekliğini çözer (kolDuzeni'nin çözücüsü). */
  function suMm(x, y) { return [x * KOL_MM, y * KOL_MM]; }
  var SURUCU_OLCU = {
    kadraj: [-2, -2, KOL_PCB[0] + 4, KOL_PCB[1] + 4],      // surucu-ust.webp'nin kadrajı (surucu-konum.json: x -2, y -2, w 158, h 235)
    pcb: KOL_PCB, agiz: KOL_AGIZ,
    // Tel girişleri (surucu-konum.json girisler): tel ağzının ortası, yerel (PCB sol üst (0, 0), y aşağı; mm) + giriş yönü (dışa).
    girisler: {
      VM: { p: suMm(0, 28.25), yon: [-1, 0] }, GND: { p: suMm(0, 31.75), yon: [-1, 0] },
      'AO+': { p: suMm(25.4, 31.75), yon: [1, 0] }, 'AO-': { p: suMm(25.4, 28.25), yon: [1, 0] },
      'BO+': { p: suMm(25.4, 9.85), yon: [1, 0] }, 'BO-': { p: suMm(25.4, 6.35), yon: [1, 0] }
    }
  };
  /* Tel çiftleri (çip başına bir çift) ve renkleri WD'nin paletinden (yeni renk yok): + ve VM kırmızı (D5 kablosu), − ve GND
     siyah (I2C kablosunun GND teli). Kırmızı tel resmî AO+/BO+ vidasına (RK A-4: sahne tek düzen çizer; metin kutup istemez). */
  var SU_CIFT = { BO: ['BO+', 'BO-'], AO: ['AO+', 'AO-'], VM: ['VM', 'GND'] };
  var SU_RENK = { 'BO+': SIRA_KABLO_RENK.D5, 'AO+': SIRA_KABLO_RENK.D5, VM: SIRA_KABLO_RENK.D5,
    'BO-': I2C_TEL[3].renk, 'AO-': I2C_TEL[3].renk, GND: I2C_TEL[3].renk };
  // Kenar çiplerinin metni TEK yerde (3B'nin .s3b-cip'i de buradan; Arda görsel turda okur, talimat §12/1).
  var SURUCU_CIP = { BO: 'sol motora →', AO: 'sağ motora →', VM: "← powerbank'tan" };
  /* Tel düzeni (birim): klemens pimi + telin düz başı (SU_UC), dönüş yarıçapı (SU_R). Dönen tellerde çiftin iki teli
     dönüşten sonra SU_CIFT_IC arayla yan yana koşar (iki telli motor kablosu gibi; tel kalınlığı + 7 birim boşluk), çip
     çiftin DIŞ telinin dışında SU_CIP_ARA uzakta durur: kendi iki teline en çok SU_CIP_ARA + SU_CIFT_IC (17,5 ≤ çip boyu),
     öbür çiftin teline SU_CIP_PAY daha uzak (çiftler arası SU_CIFT_ARA). Hangi çiftin hangi motora gittiği sahnede tek okunur
     (RK A-4, talimat §6.7/4). Çip yükselen tellerin üstüne binmez: yükselen teller çipin çiftine göre kutu tarafında kalır.
     Düz giden tellerde (yön +x, D1) aralık klemens adımıdır (3,5 mm). R4-A 10-31: ilk taslakta çift aralığı klemens adımıydı
     (21,2), çip kendi uzak telinden (26,7) öbür çiftin teline (11,5) daha yakın, iki çiftin arasında kalıyordu; "çip iki telin
     arasında" denemesi ise içteki telin yükselen kısmını örtüyordu (test-arac #4, rapor §2 R5). Çip ölçüsü .wd-sign'den
     (13 px kalın Arial; wiring-diagram.css .wd-kenar-cip): boy SU_CIP_BOY, en harf başına SU_CIP_HARF (tahmin, testte ölçülür). */
  var SU_UC = 20, SU_R = 12, SU_TEL = 5, SU_CIP_BOY = 21, SU_CIP_HARF = 7.6, SU_CIP_PAY = 6;
  var SU_CIP_ARA = SU_CIP_PAY / 2 + SU_TEL / 2, SU_CIFT_IC = SU_TEL + 7;
  var SU_CIFT_ARA = 2 * SU_CIP_ARA + SU_CIP_BOY + SU_CIFT_IC + SU_CIP_PAY;
  /* SU_UC (2026-11-01, R4-V): telin klemensten düz çıkan başı >= DuPont erkek ucunun dış ucu (blender/dupont_olcu.py dis_uc
     3,0 mm = 18,2 birim: pim + kısa gövde, talimat §R9.3 #24): 3B'de dupont glb'si orada durur ve tüp gövdenin arka ucundan
     başlar; 2B'nin düz başı onu örter (2B↔3B eşliği, "tel parçanın içinden geçmez"; talimat §R9.1 A/3). Uzun (14 mm) gövdeyle
     92 olurdu: Y270'in viewBox'ı 990 x 372 -> 1072 x 523 (task-4 raporu §3). tests/test-ders-butunluk.mjs dupont_olcu.py'den denetler. */
  /* Ağzı sola bakan adaylarda (Y270, Y90) kablonun S'si: breadboard'un altından (dip) gelen kablo breadboard'un sağ
     kenarında (BB_KUTU.x1) iki çeyrek daireyle (yarıçap SU_S_R) ağzın yüksekliğine çıkar. Yarıçap şeridin yarı eninin 1,5
     katı (kablonun karttan inişindeki ilk dönüşün sıkılığı, ≈ 16,8): içteki tel katlanmaz (iç kenarının yarıçapı > 0). İlk
     çeyreğin merkezi breadboard'un sağ kenarının üstünde: şerit breadboard'un köşesine binmez (test-arac #3, "bir kez çıkan
     kablo yeniden girmez"). M20'nin sol kenarı (SU_S_X) bundan: S fişin tel ucunda (P3) biter; fiş görseli −JST_KADRAJ[0]
     boyunda, ağız kenardan KOL_AGIZ.ust[1] içeride (Y90'ın 'alt' soketi dönüşten sonra aynı yerde). R4-A 11-01: ilk taslağın
     S'si (kübik, x = BB_KUTU.x1 + 54) 29 birimde 79 birim yükseliyordu; uçlarında yarıçap 3,9 < yarı en 11,5 (iki tel
     katlanıyordu), şerit breadboard'un köşesine biniyordu. */
  var SU_S_R = 1.5 * KOL_YARI;
  var SU_S_X = BB_KUTU.x1 + 2 * SU_S_R - JST_KADRAJ[0] - KOL_AGIZ.ust[1];
  /* Yer (talimat §6.6): üç aday gerçek sayfada ölçüldü, çakışmasızların en az küçüleni Y270 seçildi; seçilmeyenlerin (Y90:
     yatay, ağız ('alt' soket) sola, aynı küçülme ama sahne daha uzun; D1: dik, kolun T1a yeri, VM/GND breadboard'a bakar, çakışma)
     ölçüleri task-4-report.md §2–§4'te, Arda'nın ekran görüntüleri robot-ortak-gorsel/altyapi'de; kodları R4-B'de silindi (6.1
     kol paneli emsali). Arda başka yer seçerse girdisi buraya geri yazılır ve SURUCU_SECILEN değişir.
       x     M20'nin sol kenarı (sahne; S'den, SU_S_X); rot  dönüş (SVG rotate, derece); soket  kablonun girdiği
             I2C soketi (KOL_AGIZ)
       dip   kablonun breadboard'un altındaki yatay yolu (T1_DIP: kolunkiyle aynı); r/rh  kolU'nun köşeleri
     Y270: yatay, ağız ('ust' soket) sola; BO ve AO girişleri yukarı, VM/GND aşağı. */
  var SURUCU_DUZEN = {
    Y270: { rot: 270, soket: 'ust', x: SU_S_X, dip: T1_DIP, r: 0.5, rh: 0.15, yerMetni: "breadboard'un sağına" }
  };
  var SURUCU_SECILEN = 'Y270';   // talimat §6.6: çakışmasız adaylar içinde en az küçülen (ölçüm task-4-report.md §2, §3); Arda'nın görsel onayını bekliyor
  function suDondur(rot, v) {
    var a = rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    return [c * v[0] - s * v[1], s * v[0] + c * v[1]];
  }
  function suDuzenle(d, ty) {
    // Yerel → sahne: önce dönüş, sonra öteleme (tx, ty). tx, M20'nin sol kenarı d.x olacak biçimde.
    var kose = [[0, 0], [KOL_PCB[0], 0], [0, KOL_PCB[1]], [KOL_PCB[0], KOL_PCB[1]]].map(function (p) { return suDondur(d.rot, p); });
    var tx = d.x - Math.min.apply(null, kose.map(function (p) { return p[0]; }));
    return function (p) { var q = suDondur(d.rot, p); return [tx + q[0], ty + q[1]]; };
  }
  function surucuDuzeni(yer) {
    var d = SURUCU_DUZEN[yer], agizKart = i2cAgzi();
    if (!d || !agizKart) return null;
    var F = suDondur(d.rot, d.soket === 'alt' ? [0, 1] : [0, -1]);            // M20 soketinin sahnedeki bakışı (dışa)
    var G0 = [agizKart[0], agizKart[1] + JST_DIS], P0 = [agizKart[0], agizKart[1] - JST_KADRAJ[0]];
    var hedef = KABLO_BOY - (JST_IC + JST_DIS) * 2;
    var uc = function (ty) {
      var T = suDuzenle(d, ty), agiz = T(KOL_AGIZ[d.soket]);
      return { T: T, agiz: agiz, G3: [agiz[0] + F[0] * JST_DIS, agiz[1] + F[1] * JST_DIS],
               P3: [agiz[0] - F[0] * JST_KADRAJ[0], agiz[1] - F[1] * JST_KADRAJ[0]] };
    };
    var egri = function (u) {
      if (F[1] === 1) return kolU(P0, u.P3, d.dip, d.r, d.rh);                 // ağız aşağı: kolun U'su
      /* Ağız sola: breadboard'un altından sağına, orada S ile (çeyrek, dik parça, çeyrek; SU_S_R, bkz. SU_S_X) ağzın
         yüksekliğine çıkar, fişin tel ucunda (P3) biter. Yükseklik iki yarıçaptan azsa (10 cm çözücüsünün denemeleri)
         yarıçap ona iner, dipteki yatay yol uzar: boy yükseklikle sürekli ve artan kalır. Çeyrek kübikle (suYol'un k'si). */
      var H = d.dip - u.P3[1], R = Math.max(0, Math.min(SU_S_R, H / 2)), xa = u.P3[0] - 2 * R, k = 0.552;
      var parca = [[P0, [P0[0], P0[1] + (d.dip - P0[1]) * d.r], [P0[0] + (xa - P0[0]) * d.rh, d.dip], [xa, d.dip]]];
      if (R > 0.01) {
        var A = [xa + R, d.dip - R], B = [xa + R, u.P3[1] + R];
        parca.push([[xa, d.dip], [xa + k * R, d.dip], [A[0], A[1] + k * R], A]);
        if (A[1] - B[1] > 0.01) parca.push(kolDuz(A, B));
        parca.push([B, [B[0], B[1] - k * R], [u.P3[0] - k * R, u.P3[1]], u.P3]);
      }
      return parca;
    };
    var zincir = function (u) { return [kolDuz(G0, P0)].concat(egri(u), [kolDuz(u.P3, u.G3)]); };
    /* M20'nin yüksekliği 10 cm'den: fişin ucu (P3) dibin üstünde kaldıkça, M20 yukarı çıktıkça kablo uzar. P3'ün y'si ty ile
       bire bir kayar: üst sınır P3 dipte (ağız aşağıysa dibin 1 birim üstünde; altında U tanımsız, boy yeniden uzar). */
    var hi = d.dip - (F[1] === 1 ? 1 : 0) - uc(0).P3[1];
    var ty = kolCoz(function (t) { return kolBoy(zincir(uc(t))); }, hi - 500, hi, hedef, false);
    var u = uc(ty);
    if (Math.abs(kolBoy(zincir(u)) - hedef) > 0.5) return null;   // 10 cm'de çözülemedi (kablo kısa ya da uzun kalıyor)
    var segs = zincir(u), orn = kolOrnekle(segs, 80);
    // Tel girişleri ve yönleri (sahne)
    var girisler = {};
    Object.keys(SURUCU_OLCU.girisler).forEach(function (ad) {
      var g = SURUCU_OLCU.girisler[ad];
      girisler[ad] = { p: u.T(g.p), yon: suDondur(d.rot, g.yon) };
    });
    var kutu = (function () {
      var k = [[0, 0], [KOL_PCB[0], KOL_PCB[1]]].map(u.T);
      return { x0: Math.min(k[0][0], k[1][0]), y0: Math.min(k[0][1], k[1][1]), x1: Math.max(k[0][0], k[1][0]), y1: Math.max(k[0][1], k[1][1]) };
    })();
    /* Teller: girişten yönünde SU_UC düz, sonra sağa dönüp sağ kenara (XR). Aynı yöne bakan girişler sağdan sola iç içe
       döner (sağdaki önce): tel tele binmez; çiftin iki teli arası SU_CIFT_IC, çiftler arası SU_CIFT_ARA (çipin yeri).
       Yönü +x olan giriş düz sağa gider; −x olan (D1'in VM/GND'si) önce sola, sonra aşağı dolanır (ölçümde çakışma). */
    var XR = Math.max(kutu.x1 + SU_UC + SU_R + 4,
      Math.max.apply(null, Object.keys(girisler).map(function (a) { return girisler[a].p[0]; })) + SU_UC + SU_R + 4);
    var teller = {}, sirala = {};
    Object.keys(SU_CIFT).forEach(function (c) {
      SU_CIFT[c].forEach(function (ad) { var y = girisler[ad].yon; var k = y[0] + ',' + y[1]; (sirala[k] = sirala[k] || []).push({ ad: ad, cift: c }); });
    });
    Object.keys(sirala).forEach(function (k) {
      var liste = sirala[k], yon = girisler[liste[0].ad].yon;
      liste.sort(function (a, b) { return girisler[b.ad].p[0] - girisler[a.ad].p[0]; });   // sağdan sola
      var ofs = 0, onceki = null;
      liste.forEach(function (t) {
        var E = girisler[t.ad].p, h;
        if (onceki) ofs += onceki !== t.cift ? SU_CIFT_ARA : SU_CIFT_IC;          // çift değişti / aynı çiftin ikinci teli
        if (yon[1] !== 0) {                                                       // yukarı / aşağı
          h = E[1] + yon[1] * (SU_UC + SU_R + ofs);
          teller[t.ad] = { yol: [[E[0], E[1]], [E[0], h - yon[1] * SU_R], [E[0] + SU_R, h], [XR, h]], uc: [XR, h], kose: true };
        } else if (yon[0] === 1) {                                                // sağa: düz
          teller[t.ad] = { yol: [[E[0], E[1]], [XR, E[1]]], uc: [XR, E[1]], kose: false };
          h = E[1];
        } else {                                                                  // sola (D1): sola, aşağı, sağa
          var x1 = E[0] - SU_UC, yA = kutu.y1 + SU_UC + SU_R + ofs;
          teller[t.ad] = { yol: [[E[0], E[1]], [x1, E[1]], [x1, yA], [XR, yA]], uc: [XR, yA], kose: false };
        }
        onceki = t.cift;
      });
    });
    // Çipler: sağ kenara dayalı, çiftin dış telinin dışında SU_CIP_ARA uzakta (çiftin ucunda; RK A-4).
    var cipler = {};
    Object.keys(SU_CIFT).forEach(function (c) {
      var a = teller[SU_CIFT[c][0]].uc, b = teller[SU_CIFT[c][1]].uc, en = SURUCU_CIP[c].length * SU_CIP_HARF + 2 * SU_CIP_PAY;
      var y = girisler[SU_CIFT[c][0]].yon[1] === 1 ? Math.max(a[1], b[1]) + SU_CIP_ARA : Math.min(a[1], b[1]) - SU_CIP_ARA - SU_CIP_BOY;
      cipler[c] = { x: XR - en, y: y, en: en, boy: SU_CIP_BOY, metin: SURUCU_CIP[c] };
    });
    // Kadraj: kolun T1a kadrajının kuralı (sol ve üst ekranın bölgesinden KOL_PAY), sağ ve alt telden/çipten KOL_PAY.
    var xs = [], ys = [];
    Object.keys(teller).forEach(function (a) { teller[a].yol.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    Object.keys(cipler).forEach(function (c) { var k = cipler[c]; xs.push(k.x, k.x + k.en); ys.push(k.y, k.y + k.boy); });
    xs.push(kutu.x1); ys.push(kutu.y0, kutu.y1, d.dip + KOL_YARI);
    var sag = XR, alt = Math.max(T1_ALT, Math.max.apply(null, ys) + 3 + KOL_PAY), tepe = Math.min(T1_TEPE, Math.min.apply(null, ys) - 3 - KOL_PAY);
    var vb = [T1_SOL, tepe, sag - T1_SOL, alt - tepe];
    return { yer: yer, yerMetni: d.yerMetni, rot: d.rot, soket: d.soket, s: 1, x: kutu.x0, y: kutu.y0, kutu: kutu, ty: ty,
             matris: (function () { var o = u.T([0, 0]), ex = suDondur(d.rot, [1, 0]), ey = suDondur(d.rot, [0, 1]); return [ex[0], ex[1], ey[0], ey[1], o[0], o[1]]; })(),
             agizKart: agizKart, agizSurucu: u.agiz, F: F, segs: segs, orn: orn, hedef: hedef, vb: vb, hiza: KOL_HIZA,
             girisler: girisler, teller: teller, cipler: cipler, XR: XR };
  }
  function suYol(t) {
    var p = t.yol, f = function (q) { return kolSayi(q[0]) + ' ' + kolSayi(q[1]); };
    if (!t.kose) return 'M' + p.map(f).join(' L');
    // Köşe: girişten düz, çeyrek dönüş (kübik), düz sağa
    var a = p[1], b = p[2], k = 0.552;
    return 'M' + f(p[0]) + ' L' + f(a) + ' C ' + f([a[0], a[1] + (b[1] - a[1]) * k]) + ' ' + f([b[0] - (b[0] - a[0]) * k, b[1]]) + ' ' + f(b) + ' L' + f(p[3]);
  }
  /* yeniHalka: kartın ağzındaki #wd-ring-i2c kumanda düzeniyle PAYLAŞILIR (iki kez yazılmaz); kumandasız sürücü düzeninde
     burada çizilir. */
  function surucuMarkup(D, yeniHalka) {
    var tel = '', k = SURUCU_OLCU.kadraj, s = D.s;
    I2C_TEL.forEach(function (t) {
      var o = t.ofs * TEL_ADIM;
      tel += '<path class="wd-i2c-tel" data-tel="' + t.ad + '" d="' + kolSerit(D.orn, s, o, TEL_CAP / 2) + '" fill="' + t.renk[0] + '"/>' +
             '<path class="wd-i2c-parlama" data-tel="' + t.ad + '" d="' + kolSerit(D.orn, s, o + 0.5, 0.55) + '" fill="' + t.renk[1] + '"/>';
    });
    var merkez = 'M' + D.segs[0][0].map(kolSayi).join(' ') + D.segs.map(function (g) {
      return ' C ' + g.slice(1).map(function (p) { return kolSayi(p[0]) + ' ' + kolSayi(p[1]); }).join(' ');
    }).join('');
    var aci = function (v) { return Math.round(Math.atan2(v[1], v[0]) * 180 / Math.PI); };
    var cipMarkup = function (c) {
      var C = D.cipler[c];
      return '<g class="wd-kenar-cip" data-uc="' + c + '" transform="translate(' + kolSayi(C.x) + ' ' + kolSayi(C.y) + ')">' +
        '<rect width="' + kolSayi(C.en) + '" height="' + C.boy + '" rx="4"/>' +
        '<text x="' + kolSayi(C.en / 2) + '" y="' + kolSayi(C.boy / 2 + 4.5) + '">' + C.metin + '</text></g>';
    };
    var telGrubu = function (id, ciftler) {
      var g = '<g class="wd-part" id="wd-part-' + id + '" data-part="' + id + '">';
      ciftler.forEach(function (c) {
        SU_CIFT[c].forEach(function (ad) {
          g += wireMarkup('wd-tel-' + ad.replace('+', 'p').replace('-', 'm').toLowerCase(), suYol(D.teller[ad]), SU_RENK[ad][0], SU_RENK[ad][1])
            .replace('<path id=', '<path data-giris="' + ad + '" id=');
        });
      });
      ciftler.forEach(function (c) { g += cipMarkup(c); });
      return g + '</g>';
    };
    var ring = function (id, p, r) { return '<circle class="wd-ring" id="wd-ring-' + id + '" cx="' + kolSayi(p[0]) + '" cy="' + kolSayi(p[1]) + '" r="' + (r || 8.5) + '"/>'; };
    var orta = function (a, b) { return [(D.girisler[a].p[0] + D.girisler[b].p[0]) / 2, (D.girisler[a].p[1] + D.girisler[b].p[1]) / 2]; };
    var m = D.matris.map(kolSayi);
    return '<g id="wd-surucu-duzen" data-yer="' + D.yer + '" data-hedef-boy="' + kolSayi(D.hedef) + '" data-olcek="' + D.s +
        '" data-dondur="' + D.rot + '" data-soket="' + D.soket + '" data-agiz-surucu="' + D.agizSurucu.map(kolSayi).join(' ') +
        '" data-agiz-kart="' + D.agizKart.map(kolSayi).join(' ') + '">' +
      '<g class="wd-part" id="wd-part-kablo-i2c-surucu" data-part="kablo-i2c-surucu">' +
        kolFis(D.agizSurucu, aci(D.F), 1) +
        kolFis(D.agizKart, -90, 1) +
        '<path d="' + kolSerit(D.orn, s, 0, KOL_YARI) + '" fill="#000" opacity="0.10" transform="translate(0.8 1.2)"/>' +
        tel +
        '<path id="wd-path-i2c-surucu" class="wd-kalem-yolu" d="' + merkez + '" fill="none" stroke="none"/>' +
      '</g>' +
      '<g class="wd-part wd-drop" id="wd-part-surucu" data-part="surucu">' +
        '<image class="wd-surucu-render" href="assets/img/kart/surucu-ust.webp" transform="matrix(' + m.join(' ') + ')" x="' + k[0] +
          '" y="' + k[1] + '" width="' + kolSayi(k[2]) + '" height="' + kolSayi(k[3]) + '" preserveAspectRatio="none"/>' +
      '</g>' +
      telGrubu('motor-kablo', ['BO', 'AO']) +
      telGrubu('guc-kablosu', ['VM']) +
      ring('surucu-i2c', D.agizSurucu) +
      '<g class="wd-ring" id="wd-ring-motor">' +
        '<circle cx="' + orta('BO+', 'BO-').map(kolSayi).join('" cy="') + '" r="13.5"/>' +
        '<circle cx="' + orta('AO+', 'AO-').map(kolSayi).join('" cy="') + '" r="13.5"/>' +
      '</g>' +
      ring('vm', orta('VM', 'GND')) +
      (yeniHalka ? i2cHalkaMarkup(D.agizKart) : '') +
    '</g>';
  }
  /* Takma işaretleri: sürücü masaya konur (tık yok; 3B yeri WiringDiagram.SURUCU); kablonun kalemi kartın ağzından sürücünün
     ağzına; tellerin kalemi girişten kenara. */
  function surucuTakDelik(D) {
    TAK_DELIK['surucu'] = [];
    TAK_DELIK['kablo-i2c-surucu'] = [D.agizKart.slice(), D.agizSurucu.slice()];
    TAK_DELIK['motor-kablo'] = [D.girisler['BO+'].p.slice(), D.teller['BO+'].uc.slice()];
    TAK_DELIK['guc-kablosu'] = [D.girisler.VM.p.slice(), D.teller.VM.uc.slice()];
  }
  /* Rehber adımları (devam dersinde GUC_ADIMI'ndan sonra; wiringGuide aynı sırada; talimat §6.2 tablosu). yakin: adımın doğru
     hâli asıl modelin yakın çekimi (Blender kareleri, varlık #9; talimat §6.4). Kutu adımının yakın çekimi araç sahnesinin
     render'ını bekler (4g): o gelene kadar alan yok. */
  function surucuAdimlari() {
    var kare = function (on, n) { return { resim: 'assets/img/kart/' + on + '-' + n + '.webp', yazi: n + ' ' + ['Gevşet', 'Sok', 'Sık'][n - 1] }; };
    return [
      { part: ['kol-cikar'], chip: 'Kolun kablosu', ring: 'i2c', col: [], dugme: 'Çıkardım', gizle: ['kablo-i2c', 'kumanda'],
        hint: 'Kumanda kolunun I2C kablosunu kartın soketinden çıkar, kolu kenara koy.',
        checkpoint: 'Kartın I2C soketi boş; kumanda kolu masanın kenarında.' },
      { part: ['surucu', 'kablo-i2c-surucu'], chip: 'Motor sürücü', ring: 'i2c', col: [], dugme: 'Taktım',
        hint: 'Motor sürücüyü masaya koy; I2C kablosu kartın soketinden sürücünün soketine.',
        checkpoint: 'Kablonun bir ucu kartın I2C soketinde, öbür ucu motor sürücünün soketinde.' },
      { part: ['motor-kablo'], chip: 'Motor kabloları', ring: 'motor', col: [], dugme: 'Sıktım',
        yakin: { kareler: [kare('klemens-motor', 1), kare('klemens-motor', 2), kare('klemens-motor', 3)] },
        hint: 'Vidayı gevşet, telin ucunu deliğe sok, vidayı sık.', checkpoint: 'Dört tel klemenslerde; hafifçe çekince çıkmıyor.' },
      /* Şeridin başında güç kablosunun iki ucu (talimat §6.2 tablosu, §8.3; RK 7b; Arda 2026-12-02: Y değil çift kablo):
         rehber metni iki ucu anlatır (iki telli uç vidalara, güç fişi Adım 5'e), resim ikisini gösterir. genis:
         resim 640 × 440 (.hata-foto oranı), kareye kırpılmaz (R4-2, review-4-icerik I-1). */
      { part: ['guc-kablosu'], chip: 'Güç kablosu', ring: 'vm', col: [], dugme: 'Sıktım',
        yakin: { kareler: [{ resim: 'assets/img/kart/guc-kablosu.webp', yazi: 'Güç kablosu', genis: true },
          kare('klemens-vm', 1), kare('klemens-vm', 2), kare('klemens-vm', 3)] },
        hint: 'Kırmızı tel VM yazan deliğe, öbürü GND yazan deliğe; vidaları sık.', checkpoint: 'İki tel klemenste; güç fişi henüz takılı değil.' },
      { part: ['kutu'], chip: 'Kutu', ring: null, col: [], dugme: 'Koydum',
        hint: 'Aracı kutunun üstüne koy: tekerlekler havada kalsın.', checkpoint: 'Tekerlekler kutuya değmiyor.' }
    ];
  }
  /* ===== SÜRÜCÜ DÜZENİ sonu ===== */

  /* kolD: kumanda kolu düzeni (kolDuzeni) ya da null. viewBox düzene bağlı: kol ve kablosu kadraja girsin. suD: sürücü
     düzeni (surucuDuzeni, Ders 7.1) ya da null; varsa viewBox onun (M20, teller ve çipler kadraja girsin). */
  function svgMarkup(iki, sira, modul, buton, eskiPin, kolD, suD, eskiCiz) {
    return '' +
/* viewBox sola 140 birim genişletildi: laptop + Type-C kablosu oraya
   girdi (Arda: "burada da bilgisayara bağlı olacak, gösterebilir miyiz").
   Sahne KÜÇÜLMEDİ — eski 480x320 (oran 1.5) kutunun içinde yükseklikten
   sınırlanıyordu ve sağda ~200px boş kalıyordu; yeni 620x320 (oran 1.94)
   kutunun oranına (886x462 ≈ 1.88) oturuyor, breadboard ölçüldüğünde
   378px (eskiden 380px). Yani boşa giden yer kullanıldı.
   2026-09-30: -200 -44 790 350 -> -172 -16 730 302. Arda: "kartın üstündeki
   yazılar zor okunuyor." Çizimin tamamı (her kurulum durumunda, fiş çekikken
   de) x -164..550, y -8..278 aralığında — ölçüldü. Kenarda 8'er birim pay
   bırakıp boşluk kırpıldı; sahne yükseklikten sınırlıyken çizim ~%16 büyür. */
'<svg class="wd-svg" id="wd-svg" viewBox="' + (suD ? suD.vb.map(kolSayi).join(' ') : kolD ? (kolD.kamera ? kolD.kamera.bas : kolD.vb).map(kolSayi).join(' ') : VB_TABAN.join(' ')) + '"' +
  (suD ? ' preserveAspectRatio="' + suD.hiza + '"' : kolD && !kolD.kamera ? ' preserveAspectRatio="' + kolD.hiza + '"' : '') + ' xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="wd-t wd-d">' +
(modul
  ? '  <title id="wd-t">Trafik lambası modülü devre şeması</title>' +
    '  <desc id="wd-d">Trafik lambası modülü breadboard’un üst bloğunda, kartın sağında dik duruyor. Modülün R pini D5’e (kartta MI), Y pini D6’ya (MC), G pini D9’a, GND pini kartın üstteki GND pinine erkek-erkek kablolarla bağlı: her kablo modül pininin sütununda, modülün önündeki deliğe takılı. LED’lerin dirençleri modülün üstünde hazır.</desc>'
  : sira
  ? '  <title id="wd-t">' + sira.length + ' LED' + (kolD ? ' ve kumanda kolu' : '') + ' devre şeması</title>' +
    '  <desc id="wd-d">' + sira.map(function (l) { return l.pin; }).join(', ') + ' pinlerine bağlı ' + sira.length + ' LED üst blokta yan yana. Her LED’in uzun bacağı kendi pinine, kısa bacağı kendi 220 ohm direnci üzerinden − rayına gider; − rayı kartın GND pinine bağlıdır.' +
      (kolD ? ' Deneyap Kumanda Kolu masaya, ' + kolD.yerMetni + ' konmuş; I2C kablosuyla kartın I2C soketine bağlı.' : '') + '</desc>'
  : iki
  ? '  <title id="wd-t">İki LED devre şeması</title>' +
    '  <desc id="wd-d">Birinci LED D5 (kartta MI) pinine, ikinci LED D6 (kartta MC) pinine bağlı. Her LED’in kısa bacağı kendi 220 ohm direnciyle GND’ye gider; ikinci direnç, birinci direncin GND sütununa kısa bir kabloyla bağlanır.</desc>'
  : '  <title id="wd-t">Harici LED devre şeması</title>' +
    '  <desc id="wd-d">Deneyap Mini v2 kartının D5 pini LED’in uzun bacağına, LED’in kısa bacağı 220 ohm direnç üzerinden GND pinine bağlanır.</desc>') +

'  <defs>' +
/* wd-pcb/wd-gold/wd-shield eskiden karta aitti; kart artık kendi
   gradyanlarını (bsvg-*) getiriyor, bkz. assets/js/board-svg.js. */
'    <linearGradient id="wd-bb" x1="0" y1="0" x2="0" y2="1">' +
'      <stop offset="0" stop-color="#FFFDF8"/><stop offset="1" stop-color="#F2E7D6"/>' +
'    </linearGradient>' +
'    <radialGradient id="wd-sheen" cx="0.32" cy="0.1" r="0.75">' +
'      <stop offset="0" stop-color="#fff" stop-opacity="0.20"/>' +
'      <stop offset="1" stop-color="#fff" stop-opacity="0"/>' +
'    </radialGradient>' +
/* Faz C1: metal şerit gradyanları — bağlı değilken mat gri, bağlıyken bakır. */
'    <linearGradient id="wd-metal-grey" x1="0" y1="0" x2="1" y2="0">' +
'      <stop offset="0" stop-color="#9AA1AA"/><stop offset="0.5" stop-color="#D7DBE0"/><stop offset="1" stop-color="#9AA1AA"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-metal-copper" x1="0" y1="0" x2="1" y2="0">' +
'      <stop offset="0" stop-color="#B5651D"/><stop offset="0.5" stop-color="#E8A05C"/><stop offset="1" stop-color="#B5651D"/>' +
'    </linearGradient>' +
/* LED camı ve direnç gövdesi için hacim katmanları (2026-09-28). Taban
   renk .wd-led-bulb'da kalıyor — yanıp sönme onun fill'ini değiştiriyor;
   bunlar üstüne binen YARI SAYDAM ışık/gölge, her iki halde de çalışır. */
'    <linearGradient id="wd-led-shade" x1="0" y1="0" x2="1" y2="0">' +
'      <stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.38" stop-color="#fff" stop-opacity="0"/>' +
'      <stop offset="0.72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.26"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-led-rim" x1="0" y1="0" x2="0" y2="1">' +
'      <stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-res-shade" x1="0" y1="0" x2="0" y2="1">' +
'      <stop offset="0" stop-color="#fff" stop-opacity="0.50"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/>' +
'      <stop offset="1" stop-color="#5a3d12" stop-opacity="0.30"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-leg-metal" x1="0" y1="0" x2="1" y2="0">' +
'      <stop offset="0" stop-color="#8E959E"/><stop offset="0.5" stop-color="#E4E7EB"/><stop offset="1" stop-color="#8E959E"/>' +
'    </linearGradient>' +
'    <filter id="wd-blur" x="-70%" y="-70%" width="240%" height="240%">' +
'      <feGaussianBlur stdDeviation="7"/>' +
'    </filter>' +
'  </defs>' +

/* --- LAPTOP + TYPE-C KABLOSU + VERİ IŞILTISI ---
   Kart artık breadboard'a takılı ve yatay; Type-C soketi kartın SOL
   kenarında (x~76..90, y~140..176). Kablo laptoptan oraya giriyor.
   Gradyan id'leri "wd-" önekli, çünkü aynı id'ler çakışırsa gizli olan
   kazanıyor ve çizim soluyor (kart kırmızısında tam olarak bu olmuştu).
   2026-10-14: laptop Blender render'ı (laptopMarkup, aşağıda). */
'  <defs>' +
'    <linearGradient id="wd-screenGlare" x1="0" y1="0" x2="1" y2="1">' +
'      <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/>' +
'      <stop offset="0.35" stop-color="#ffffff" stop-opacity="0"/>' +
'      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-cableGrad" x1="0" y1="0" x2="0.4" y2="1">' +
'      <stop offset="0" stop-color="#fbfbfc"/><stop offset="0.5" stop-color="#dcdee2"/>' +
'      <stop offset="1" stop-color="#b6bbc3"/>' +
'    </linearGradient>' +
'    <linearGradient id="wd-plugGrad" x1="0" y1="0" x2="0" y2="1">' +
'      <stop offset="0" stop-color="#f2f4f7"/><stop offset="0.45" stop-color="#ced3da"/>' +
'      <stop offset="1" stop-color="#93a0ac"/>' +
'    </linearGradient>' +
'  </defs>' +

laptopMarkup() +

/* --- BREADBOARD --- */
'  <g id="wd-breadboard">' +
'    <rect x="48" y="20" width="502" height="258" rx="14" fill="#E0CFB2" opacity="0.45"/>' +
/* Gövde + orta kanal Blender render'ı (blender/breadboard.py), 2026-09-30.
   Delikler, raylar, şeritler aşağıda SVG: sütun dalgası, x-ray ve nabız onlara bağlı. */
'    <image class="wd-bb-render" href="assets/img/kart/breadboard.webp" x="' + BB_RESIM[0] + '" y="' + BB_RESIM[1] + '" width="' + BB_RESIM[2] +
       '" height="' + BB_RESIM[3] + '" preserveAspectRatio="none"/>' +
'    <g class="wd-rails">' + railLines() + railHoles() + '</g>' +
'  </g>' +
'  <g id="wd-strips">' + strips() + railStrips() + (iki ? strips2() : '') + '</g>' +
'  <g id="wd-holes">' + holes() + '</g>' +
'  <g id="wd-cols">' + (sira ? '' : colRect('a', C_ANOT) + colRect('k', C_KATOT) + colRect('r', C_DIRENC)) + (iki ? cols2() : '') + '</g>' +

/* --- LAPTOP KABLOSU ---
   Çizim sırası önemli: kablo BREADBOARD'DAN SONRA, KARTTAN ÖNCE geliyor.
   Tahtadan önce çizilince fişin gövdesi tahtanın altında kalıyor ve kablo
   havada bitiyormuş gibi duruyordu; karttan sonra çizilse bu sefer fiş
   soketin önüne binerdi. Aradaki yer doğrusu: kablo tahtanın üstünde
   uzanıyor, ucu kartın soketinin içinde kayboluyor. --- */
/* Kablonun iki hali: takılı ve fiş soketin D I Ş I N D A.
   Kablo fişin ucunda bittiği için yalnızca fişi kaydırmak kabloyu
   koparirdı — iki eğri ayrı çiziliyor, CSS birini gösteriyor. */
'  <g id="wd-usb">' +
'    <g class="wd-usb-on">' +
'      <path d="' + usbYol(34, 1, 1) + '" stroke="#000000" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.14"/>' +
'      <path id="wd-usb-path" d="' + usbYol(34, 0, 0) + '" stroke="url(#wd-cableGrad)" stroke-width="6.5" fill="none" stroke-linecap="round"/>' +
'      <path d="' + usbYol(34, -0.6, -1.6) + '" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.6"/>' +
'    </g>' +
'    <g class="wd-usb-off">' +
'      <path d="' + usbYol(-6, 1, 1) + '" stroke="#000000" stroke-width="8" fill="none" stroke-linecap="round" opacity="0.14"/>' +
'      <path d="' + usbYol(-6, 0, 0) + '" stroke="url(#wd-cableGrad)" stroke-width="6.5" fill="none" stroke-linecap="round"/>' +
'      <path d="' + usbYol(-6, -0.6, -1.6) + '" stroke="#ffffff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.6"/>' +
'    </g>' +
'    <g id="wd-usb-plug">' +
/* Kartın Type-C soketi gerçek oranında (BoardSVG.KONUM.usb, 46 birim): yatayda x 75.2..111.2, y 116.1..162.1
   (merkez 139.1), ağız x 75.2 (42.95 birim). Fiş blender/fis_olcu.py B ölçüsünde, 3B ile aynı (2026-10-19, Arda:
   "porta giren kısım çok büyük"; 2026-10-20: "kartın üstündeki type-c port gerçek type-c portu olsun"):
   - Gövde x 33.2..75.2, y 114.1..164.1 (50; soket 46, oran 1.09), ön yüzü ağızda. Kablo x 34'te biter (gövdenin
     0.8 içinde).
   - Metal gerçek Type-C kabuğu (fis_olcu.py dil 34.25 × 42.5): x 75.2..109.45, y 117.85..160.35. Gerçek fiş gibi
     takılıyken TAMAMI soketin içinde; kart fişten SONRA çizildiği için görünmez (test-wiring: metalin ortasında en
     üstte kart). Yalnız çekikken (−40, wiring-diagram.css) görünür, ucu ağızdan 5.75 birim dışarıda. */
'      <rect x="75.2" y="117.85" width="34.25" height="42.5" rx="2.4" fill="#B9C0C9" stroke="#7D8791" stroke-width="1"/>' +
'      <rect x="33.2" y="114.1" width="42" height="50" rx="6" fill="url(#wd-plugGrad)" stroke="#727d89" stroke-width="1.5"/>' +
'      <rect x="37.2" y="118" width="34" height="7" rx="3" fill="#ffffff" opacity="0.35"/>' +
'    </g>' +
'    <circle class="wd-data" r="4">' +
'      <animateMotion dur="1.9s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear"><mpath href="#wd-usb-path"/></animateMotion>' +
'    </circle>' +
'  </g>' +

/* --- KART: breadboard'un üzerinde, kanalı boydan boya kaplıyor ---
   Sıfırdan kurulan derslerde kart da bir parça (KART_ADIMI): #wd-part-kart sarar, #wd-board'a
   dokunulmaz (kendi transform'u, 1.1 kartıyla birebirliği ve 3B'nin okuduğu resmi onda). 1.4'te
   kart baştan takılı: sarılmaz. */
(iki ? '' : '  <g class="wd-part wd-drop wd-kart" id="wd-part-kart" data-part="kart">') +
'  <g id="wd-board" transform="translate(' + KART_DX + ',' + KART_DY + ')">' +
global.BoardSVG.groupMarkup({ rings: true, horizontal: true }) + '</g>' +
(iki ? '' : '  </g>') +

/* --- KILAVUZ ÇİZGİLER: pin yazısından üstündeki TEK boş deliğe --- */
(sira ? '' : guideMarkup('d5', C_D5) + guideMarkup('gnd', C_GND)) +
/* Ders 1.4: D6 (kartta MC) için halka + kılavuz. Halka kartın grubunda
   değil sahnede: kart çizimi (board-svg.js) iki derste birebir aynı kalsın. */
(iki ? guideMarkup('d6', C2_D6) +
  '<circle class="wd-ring" id="wd-ring-d6" cx="' + COL[C2_D6] + '" cy="' + SIRA_PIN + '" r="8.5"/>' +
  /* Kartın "= D5" çağrısı tam MC'nin altındaki deliğe düşüyor, D6 kablosu
     da oraya takılıyor. Bu derste kart çağrısı gizli (wiring-diagram.css
     .is-iki .wd-pin-alias), yerine iki satır: GND ile MC arasındaki boş
     bant (sütun 7-9, satır a çevresi); kablolar orada y>=240'ta. */
  '<text class="wd-pin-alias wd-alias2" x="' + (COL[C2_D6] - 9) + '" y="' + (SIRA_KART - 4) + '">MC = D6</text>' +
  '<text class="wd-pin-alias wd-alias2" x="' + (COL[C2_D6] - 9) + '" y="' + (SIRA_KART + 5) + '">MI = D5</text>' : '') +

/* --- SIYAH JUMPER: direnç sağ ucu -> kartın GND pini.
   Arda (2026-09-18): "GND kablosu alt taraftan gelsin, kablo LED'in
   arkasından gittiği için belli olmuyor." Eskiden yol yukarıdan kavis
   yapıyordu ve LED'in çizim alanının TAM İÇİNDEN geçiyordu (ölçüldü:
   240 örnek noktanın 77'si LED'in bbox'ı içinde, en tepe y=49).
   Yeni yol LED'e hiç girmiyor: direncin sağından aşağı iniyor, direncin
   ALTINDAN (y~104, kartın sağındaki boş sıralar) sola dolaşıyor ve GND'ye
   aşağıdan giriyor. Kritik ölçüler: LED bbox x 363..424 / y -8..68,
   kart x 84..352 / y 88.4..228 — üçüncü kavis kartın sol tarafına
   girmeden önce y~85'e çıkıyor, yani kartın üstüne binmiyor. --- */
(sira ? (modul ? modulMarkup(sira) : siraMarkup(sira, eskiPin, eskiCiz) + (buton ? butonMarkup() : '')) : ((function () {
  var d = iki ? blackWirePath2() : blackWirePath(COL[C_DIRENC]);
  return '<g class="wd-part" id="wd-part-jumper-black" data-part="jumper-black">' +
    wireMarkup('wd-path-black', d, '#33383F', '#6E7682') +
    pinMarkup(COL[C_DIRENC], SIRA_DIS, '#33383F') +
    pinMarkup(COL[C_GND], SIRA_KART, '#33383F', 'alt') +
  '</g>';
})() +

/* --- KIRMIZI JUMPER: kartın D5 (Mİ) pini -> LED'in uzun bacağı --- */
(function () {
  /* Kırmızı kablo (2026-09-22'de sıfırdan çizildi): D5 (Mİ) pininin
     ALTINDAKİ boş delikten çıkar, kartın altındaki koridorda y~230'da
     sağa uzanır, kartın sağ kenarını (x 352.2) geçtikten sonra yukarı
     dönüp kanalı aşar ve LED'in uzun bacağının sütununa üst bloktan
     girer. Kartın gövdesine hiç değmez: yatay bölüm gövdenin altında,
     dikey bölüm gövdenin sağında. */
  var d = 'M' + COL[C_D5] + ' ' + SIRA_KART +
    ' C ' + (COL[C_D5] + 40) + ' 232 ' + (COL[C_ANOT] - 26) + ' 232 ' + (COL[C_ANOT] - 8) + ' 214' +
    ' C ' + (COL[C_ANOT] + 14) + ' 176 ' + (COL[C_ANOT] - 12) + ' 120 ' + COL[C_ANOT] + ' ' + SIRA_IC;
  return '<g class="wd-part" id="wd-part-jumper-red" data-part="jumper-red">' +
    wireMarkup('wd-path-red', d, '#D6273A', '#FF8A86') +
    pinMarkup(COL[C_D5], SIRA_KART, '#D6273A', 'alt') +
    pinMarkup(COL[C_ANOT], SIRA_IC, '#D6273A') +
  '</g>';
})() +

/* --- DİRENÇ 220Ω --- */
'  <g class="wd-part wd-drop" id="wd-part-resistor" data-part="resistor">' +
direncIc() +
'  </g>' +

/* --- LED: gövde breadboard'un üzerinde, bacaklar iki ayrı sütunun
   dış sırasına giriyor. --- */
'  <g class="wd-part wd-drop" id="wd-part-led" data-part="led">' +
ledIc() +
'  </g>')) +

(iki ? zincir2Markup() : '') +

/* Ders 6.1+: kumanda kolu ve I2C kablosu (kartın ve parçaların üstünde; kolun fişi modülün altında), I2C halkası. */
(kolD ? kumandaMarkup(kolD) : '') +
(suD ? surucuMarkup(suD, !kolD) : '') +

/* --- AKIM AKIŞI: devre tamamlanınca D5 -> LED -> direnç -> GND --- */
/* LED sırasında her an tek LED yanıyor: sürekli dönen kıvılcım yanıltır, akış boş. */
'  <g id="wd-flow">' + (sira ? '' :
'    <circle class="wd-spark" r="3.6">' +
'      <animateMotion dur="1.6s" repeatCount="indefinite" begin="0s"><mpath href="#wd-path-red"/></animateMotion>' +
'    </circle>' +
'    <circle class="wd-spark" r="3.6">' +
'      <animateMotion dur="1.6s" repeatCount="indefinite" begin="0.55s"><mpath href="#wd-path-red"/></animateMotion>' +
'    </circle>' +
'    <circle class="wd-spark" r="3.6">' +
'      <animateMotion dur="1.6s" repeatCount="indefinite" begin="1.1s"><mpath href="#wd-path-red"/></animateMotion>' +
'    </circle>' +
'    <circle class="wd-spark" r="3.6">' +
'      <animateMotion dur="2.2s" repeatCount="indefinite" begin="0.3s" keyPoints="1;0" keyTimes="0;1" calcMode="linear"><mpath href="#wd-path-black"/></animateMotion>' +
'    </circle>' +
'    <circle class="wd-spark" r="3.6">' +
'      <animateMotion dur="2.2s" repeatCount="indefinite" begin="1.4s" keyPoints="1;0" keyTimes="0;1" calcMode="linear"><mpath href="#wd-path-black"/></animateMotion>' +
'    </circle>' +
(iki ? kivilcim2() : '')) +
'  </g>' +
'</svg>';
  }

  /* Faz C2 — büyüteç yakın planı: uzun bacak (+), kısa bacak (−) ve
     LED'in kenarındaki DÜZ YÜZ (spec §C2). Bacakları kesilmiş bir LED'de
     çocuğun elinde kalan tek ipucu düz kenardır, bu yüzden büyütülüyor. */
  function magnifySvg() {
    return '' +
      '<path class="wd-led-bulb" d="M45 100 L45 46 A32 32 0 0 1 109 46 L109 74 L96 74 A18 18 0 0 0 58 74 L45 74 Z"/>' +
      '<path d="M101 52 L112 52 L112 72" fill="none" stroke="#8a4038" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path class="wd-led-post" d="M60 100 L60 114" stroke-width="4"/>' +
      '<path class="wd-led-cup" d="M92 100 L92 88 L104 78 L104 92 Z" stroke-width="1.4"/>' +
      '<text x="60" y="26" class="wd-sign wd-sign-plus" font-size="17">+</text>' +
      '<text x="100" y="26" class="wd-sign" font-size="17">−</text>' +
      '<text x="118" y="60" font-size="9" fill="#8a4038" font-weight="700">düz&#160;kenar</text>' +
      '<path d="M114 60 L106 60" stroke="#8a4038" stroke-width="1.4" fill="none" marker-end="none"/>';
  }

  /* ============================================================
     FAZ A — YAYGIN HATA GALERİSİ
     ============================================================
     Yanında kimse olmayan çocuğun takıldığı yerde çıkışı yok. Dört hata
     kendi helpPrompt'umuzdaki (bkz. assets/data/lesson-1-2.js) kontrol
     listesinin ilk dördüyle birebir örtüşür. Metin listesi DEĞİL, küçük
     ÇİZİM — 5. sınıf metin listesi okumaz (spec §Faz A).
     ============================================================ */
  /* ============================================================
     HATA GALERİSİ ÇİZİMLERİ ("Bende olmadı")
     ============================================================
     Önceki hâl soyut kutucuklardı: LED düz bir daire, breadboard yok,
     delik ızgarası yok, kablo yok. Arda: "bende olmadı kısmını ben
     anlamadım, çizimler kötü, çocuk nasıl anlasın." Haklıydı — çocuk
     kendi tezgahını ekrandakiyle KARŞILAŞTIRACAK; ekrandaki şey tezgaha
     benzemiyorsa karşılaştırılacak bir şey yok.

     Artık her hata, ASIL SAHNENİN kırpılmış hâlidir: aynı breadboard,
     aynı delik ızgarası (holes() — tek kaynak), aynı LED çizimi, aynı
     koordinatlar (COL/ROW_UP, bkz. dosya başındaki ÖLÇÜ NOTU). Her
     karttan tek bir şey farklı: hatanın kendisi. Nereye bakılacağı da
     kırmızı kesikli halkayla işaretli.
     ============================================================ */

  /* Köşe rozeti. Kartların viewBox genişliği farklı olduğu için rozet
     viewBox'a oranlı ölçekleniyor — böylece hepsinde AYNI fiziksel
     büyüklükte çıkıyor. */
  function errBadge(ok, vb) {
    var k = vb[2] / 140;
    return '<g transform="translate(' + (vb[0] + vb[2] - 15 * k) + ',' + (vb[1] + 15 * k) + ') scale(' + k + ')">' +
      '<circle r="10" fill="' + (ok ? '#2BB673' : '#D6273A') + '"/>' +
      (ok
        ? '<path d="M-4 0.5l3 3.2 5.4-6.2" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        : '<path d="M-3.6 -3.6l7.2 7.2M3.6 -3.6l-7.2 7.2" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>') +
      '</g>';
  }

  function errFrame(vb, inner, ok) {
    return '<svg class="mh-svg" viewBox="' + vb.join(' ') + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect class="mh-bg" x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" rx="10"/>' +
      inner + errBadge(ok, vb) + '</svg>';
  }

  /* Breadboard gövdesi + orta kanal + GERÇEK delik ızgarası + KART.
     Kartın kendisi sade bir kırmızı gövde: asıl çizimi (BoardSVG) sekiz
     kez daha basmak gradyan id'lerini çakıştırır ve kartın kırmızısı
     söner — bu hata bir kez yaşandı. Kartın bu kartlardaki işi zaten
     "çocuğun tezgahına benzesin" demek: gövde yeter. */
  function errBoard() {
    return '<rect x="44" y="14" width="502" height="258" rx="14" fill="#FBF6EC" stroke="#E3D4BC" stroke-width="1.5"/>' +
      '<rect x="52" y="' + KANAL_Y + '" width="486" height="' + KANAL_H + '" rx="6" fill="#EADCC4"/>' +
      holes() +
      '<rect x="' + (KART_DX - 48) + '" y="' + (KART_DY + 90) + '" width="268" height="140" rx="6" fill="#A81F18"/>';
  }

  /* Bir sütunu boyar: "bu delikler birbirine bağlı" mesajı. Asıl
     sahnedeki colRect ile aynı kutu (serbest iki satır). */
  function errCol(i, color) {
    return '<rect x="' + (COL[i] - 7) + '" y="' + (SIRA_DIS - 9) + '" width="14" height="' +
      (SIRA_IC - SIRA_DIS + 16) + '" rx="7" fill="' + color +
      '" opacity="0.16" stroke="' + color + '" stroke-width="1.6"/>';
  }

  /* "Buraya bak" halkası — yalnızca yanlış kartta. */
  function errMark(cx, cy, r) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#D6273A" ' +
      'stroke-width="2.4" stroke-dasharray="5 4" opacity="0.92"/>';
  }

  /* Kırmızı jumper: asıl sahnedeki eğrinin AYNISI (D5 sütunundan LED
     sütununa). Kırpma neyi göstereceğine kendi karar veriyor. */
  /* Jumper'ın erkek ucu: delikten giren metal iğne + üstünde plastik kılıf.
     Eskiden tek bir daire vardı; kablonun deliğin İÇİNE girdiği anlaşılmıyordu.
     Halka rehberde o kablo aktifken nabız atar (bkz. .wd-pin-ring). */
  /* KILAVUZ ÇİZGİ — tester bulgusu (Arda, 2026-09-20): çocuk kartta `MI`
     yazısını görüyor ama kabloyu hangi deliğe sokacağını bulamıyor. Sebebi
     ölçüldü: pinin KENDİ deliği (satır i) kartın altında ve DOLU; elinde
     kalan tek boş delik bir üstteki j. Çizgi tam o bağı gösteriyor —
     yazıdan yukarı, pedin üstünden geçip boş deliğe.
     Kart grubunun DIŞINDA ve mutlak konumlu çiziliyor: kart kıpırdarsa
     çizgi onunla sürüklenmesin, sahne de kaymasın (19 Eylül sözleşmesi). */
  function guideMarkup(id, sut) {
    var x = COL[sut];
    return '<g class="wd-guide" id="wd-guide-' + id + '">' +
      /* Boş delik pinin ALTINDA: offsetlerin işareti döndü. */
      '<path d="M' + x + ' ' + (SIRA_PIN - 4) + ' V' + (SIRA_KART - 7) + '" fill="none"/>' +
      '<circle cx="' + x + '" cy="' + SIRA_KART + '" r="6.4" fill="none"/>' +
    '</g>';
  }

  /* Fişin yönü artık sabit değil: üst bloktaki uçlarda gövde deliğin
     ÜSTÜNDE (kablo yukarıdan gelir), kartın altındaki uçlarda ALTINDA
     (kablo aşağıdan gelir). yon='alt' verilince her şekil kendi deliğinin
     y'sine göre aynalanır — rect'lerde y' = 2y - (y0 + h). */
  function pinMarkup(x, y, renk, yon) {
    var alt = (yon === 'alt');
    var halka = alt ? (y + 2) : (y - 2);
    var metalY = alt ? (y - 6) : (y - 1);
    var govdeY = alt ? (y - 0.4) : (y - 8);
    return '<g class="wd-pin">' +
      '<circle class="wd-pin-ring" cx="' + x + '" cy="' + halka + '" r="8"/>' +
      '<rect x="' + (x - 1.4) + '" y="' + metalY + '" width="2.8" height="7" rx="1" fill="url(#wd-metal-grey)"/>' +
      '<rect x="' + (x - 3.4) + '" y="' + govdeY + '" width="6.8" height="8.4" rx="2.2" fill="' + renk +
        '" stroke="rgba(0,0,0,.28)" stroke-width="0.6"/>' +
      '<rect x="' + (x - 3.4) + '" y="' + govdeY + '" width="2.4" height="8.4" rx="1.6" fill="#fff" opacity=".22"/>' +
    '</g>';
  }

  /* Siyah jumper'ın yolu TEK KAYNAK: hem asıl sahne hem hata galerisi
     bunu kullanır. Ayrı ayrı yazıldıklarında biri değişip öbürü eski
     kaldı ve çocuk karşılaştıracağı iki çizimde farklı kablolar gördü
     (kural: öğretici çizim asıl sahnenin kırpılmış hali olmalı).
     x = kablonun tahtaya girdiği sütun; öbür uç her zaman GND. */
  /* Siyah kablo (2026-09-22'de sıfırdan çizildi): direncin sağ ucundan
     çıkar, kartın SAĞINDAKİ boş sütunlardan (x > 352.2) aşağı iner,
     kanalı geçer, kartın ALTINDAN (y ~240, gövdenin dibi 209.1 ile alt
     ray 244 arasındaki tek koridor) sola süzülür ve GND'ye alttan girer.
     Kırmızı kablo bu koridorda y~230'da yattığı için siyah 10 birim
     altından geçer; ikisi kesişmez, paralel uzanır. */
  function blackWirePath(x) {
    return 'M' + x + ' ' + SIRA_DIS +
      ' C ' + (x + 26) + ' 60 ' + (x + 40) + ' 96 ' + (x + 34) + ' 140' +
      ' C ' + (x + 28) + ' 186 ' + (x - 20) + ' 214 ' + (COL[C_ANOT] + 4) + ' 240' +
      ' C ' + (COL[C_D5] - 10) + ' 252 ' + (COL[C_GND] + 44) + ' 252 ' + COL[C_GND] + ' ' + SIRA_KART;
  }

  /* Bir kablonun üç katmanı. Aynı "d" üç kez çizilir:
       casing  — tahta yüzeyi renginde, en kalın: kablo LED bacağının
                 üstünden geçerken altındakinde boşluk açar, hangisinin
                 önde olduğu anlaşılır.
       gövde   — asıl renk.
       gloss   — üstte ince açık ton: yuvarlak kablo hissi. */
  function wireMarkup(id, d, renk, gloss) {
    /* Casing'de de pathLength=1 ŞART: yoksa wd-draw'ın dashoffset'i
       gerçek uzunlukta 1 birimlik çizgilere düşüyor, casing baştan TAMAMI
       görünüyor ve renkli kablonun önünde krem bir "hayalet" gibi
       uzanıyordu (2026-09-28, 3x ekran görüntüsüyle görüldü). */
    return '<path class="wd-wire-casing" pathLength="1" d="' + d + '" fill="none"/>' +
           '<path id="' + id + '" class="wd-wire" pathLength="1" d="' + d + '" stroke="' + renk +
             '" stroke-width="5" fill="none" stroke-linecap="round"/>' +
           '<path class="wd-wire-gloss" pathLength="1" d="' + d + '" stroke="' + gloss +
             '" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  }

  function errRedWire(fromCol) {
    var a = COL[fromCol === undefined ? C_D5 : fromCol], b = COL[C_ANOT];
    return '<path d="M' + a + ' ' + SIRA_KART + ' C ' + (a + 30) + ' ' + (SIRA_IC - 26) + ' ' +
      (b - 30) + ' ' + (SIRA_IC - 26) + ' ' + b + ' ' + SIRA_IC +
      '" stroke="#D6273A" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="' + a + '" cy="' + SIRA_KART + '" r="3.4" fill="#8E1220"/>' +
      '<circle cx="' + b + '" cy="' + SIRA_IC + '" r="3.4" fill="#8E1220"/>';
  }

  /* Siyah jumper: x sütunundan kartın GND pinine, LED'in üstünden kavis. */
  function errBlackWire(x) {
    return '<path d="' + blackWirePath(x) +
      '" stroke="#33383F" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<circle cx="' + x + '" cy="' + SIRA_DIS + '" r="3.4" fill="#22262B"/>';
  }

  /* Direnç — asıl sahnedeki çizim, id'siz. */
  function errResistor() {
    var k = COL[C_KATOT], r = COL[C_DIRENC];
    return '' +
      '<path d="M' + k + ' ' + SIRA_IC + ' H' + (k + 12) + '" stroke="#A9B0BA" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<path d="M' + (r - 12) + ' ' + SIRA_IC + ' H' + r + '" stroke="#A9B0BA" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<rect x="' + (k + 12) + '" y="' + (SIRA_IC - 9) + '" width="' + (r - k - 24) + '" height="18" rx="8" fill="#E7CF9C" stroke="#BC9C5E" stroke-width="1"/>' +
      '<rect x="' + (k + 18) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#C0392B"/>' +
      '<rect x="' + (k + 26) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#C0392B"/>' +
      '<rect x="' + (k + 34) + '" y="' + (SIRA_IC - 9) + '" width="5" height="18" fill="#6E4B23"/>' +
      '<circle cx="' + k + '" cy="' + SIRA_IC + '" r="3" fill="#8E969F"/>' +
      '<circle cx="' + r + '" cy="' + SIRA_IC + '" r="3" fill="#8E969F"/>';
  }

  /* Asıl sahnedeki LED çizimi.
     flip=true: içerideki ŞİŞMAN kâse ile İNCE çubuk yer değiştirir ve
     +/- işaretleri takas olur — yani LED ters takılmıştır. Bacakların
     kendisi yer değiştirmez; gerçekte de öyle, ters takmak LED'i
     çevirmektir, bacakları başka deliğe sokmak değil.
     legs: bacakların indiği delikler. */
  function errLed(flip, legs) {
    var A = COL[C_ANOT], K = COL[C_KATOT];
    var l = legs || [[A, SIRA_DIS], [K, SIRA_DIS]];
    var ic =
      '<path class="wd-led-post" d="M' + (A + 2) + ' 30 L' + (A + 2) + ' 20"/>' +
      '<path class="wd-led-cup" d="M' + (K - 3) + ' 30 L' + (K - 3) + ' 22 L' + (K + 6) + ' 14 L' + (K + 6) + ' 24 Z"/>' +
      '<path d="M' + (K + 4) + ' 29 L' + (K + 10) + ' 29 L' + (K + 10) + ' 22" fill="none" stroke="#8a4038" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>';
    return '' +
      '<path d="M' + (A + 5) + ' 36 L' + (A + 5) + ' 48 L' + l[0][0] + ' ' + l[0][1] + '" stroke="#B6BCC5" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M' + (K - 5) + ' 36 L' + (K - 5) + ' 54 L' + l[1][0] + ' ' + l[1][1] + '" stroke="#B6BCC5" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<ellipse class="wd-leg-land" cx="' + l[0][0] + '" cy="' + l[0][1] + '" rx="3.2" ry="2"/>' +
      '<ellipse class="wd-leg-land" cx="' + l[1][0] + '" cy="' + l[1][1] + '" rx="3.2" ry="2"/>' +
      '<path class="wd-led-bulb" d="M' + (A - 6) + ' 30 L' + (A - 6) + ' 16 A13 13 0 0 1 ' + (K + 6) + ' 16 L' + (K + 6) + ' 30 Z"/>' +
      '<rect class="wd-led-bulb" x="' + (A - 10) + '" y="28" width="' + (K - A + 20) + '" height="6" rx="3"/>' +
      '<g' + (flip ? ' transform="translate(' + (A + K) + ',0) scale(-1,1)"' : '') + '>' + ic + '</g>' +
      '<text x="' + (A - 11) + '" y="' + (SIRA_DIS - 22) + '" class="wd-sign' + (flip ? '' : ' wd-sign-plus') + '">' + (flip ? '\u2212' : '+') + '</text>' +
      '<text x="' + (K + 11) + '" y="' + (SIRA_DIS - 22) + '" class="wd-sign' + (flip ? ' wd-sign-plus' : '') + '">' + (flip ? '+' : '\u2212') + '</text>';
  }

  /* LED'in çevresini gösteren ortak kırpma. */
  function ledVb() { return [COL[C_ANOT] - 40, -12, 108, 130]; }

  /* 1) LED ters takılmış: içerideki şişman kâse yanlış tarafta, yani
     artının gitmesi gereken deliğe eksi bacak inmiş. */
  function errReversed(ok) {
    return errFrame(ledVb(),
      errBoard() + errCol(C_ANOT, ok ? '#2BB673' : '#D6273A') + errRedWire() + errLed(!ok) +
      (ok ? '' : errMark((COL[C_ANOT] + COL[C_KATOT]) / 2, 24, 27)),
      ok);
  }

  /* 2) İki bacak AYNI sütunda: sütunun beşi birbirine bağlı olduğu için
     LED'in iki ucu kısa devre olur, akım LED'e hiç uğramaz. */
  function errShort(ok) {
    var legs = ok
      ? [[COL[C_ANOT], SIRA_DIS], [COL[C_KATOT], SIRA_DIS]]
      : [[COL[C_ANOT], SIRA_DIS], [COL[C_ANOT], SIRA_IC]];
    return errFrame(ledVb(),
      errBoard() +
      (ok ? errCol(C_ANOT, '#2BB673') + errCol(C_KATOT, '#2BB673') : errCol(C_ANOT, '#D6273A')) +
      errRedWire() + errLed(false, legs) +
      (ok ? '' : errMark(COL[C_ANOT], (SIRA_DIS + SIRA_IC) / 2, 18)),
      ok);
  }

  /* 3) Direnç devrede değil: yanlışta direnç TAHTADA ama kanalın ÖBÜR
     tarafında — üst blokla alt blok ayrı olduğu için devreye hiç girmiyor.
     Siyah kablo da doğrudan LED'in kısa bacağının sütununa girmiş.
     Olması gereken yer kesikli hayalet olarak duruyor ki çocuk
     "orada bir şey eksik" desin. */
  function errNoResistor(ok) {
    var vb = [COL[C_KATOT] - 52, -10, 179, 216];
    var hayalet =
      '<rect x="' + (COL[C_KATOT] + 12) + '" y="' + (SIRA_IC - 9) + '" width="' + (COL[C_DIRENC] - COL[C_KATOT] - 24) +
      '" height="18" rx="8" fill="none" stroke="#BC9C5E" stroke-width="1.6" stroke-dasharray="5 4" opacity="0.85"/>' +
      '<text x="' + ((COL[C_KATOT] + COL[C_DIRENC]) / 2) + '" y="' + (SIRA_IC - 15) +
      '" font-size="10" font-weight="700" fill="#D6273A" text-anchor="middle" font-family="Arial, sans-serif">buraya</text>';
    var yanlisYer = '<g transform="translate(0,' + (ROW_DOWN[1] - SIRA_IC) + ')">' + errResistor() + '</g>';
    return errFrame(vb,
      errBoard() + errCol(C_KATOT, ok ? '#2BB673' : '#D6273A') + errLed(false) +
      (ok
        ? errResistor() + errBlackWire(COL[C_DIRENC])
        : hayalet + yanlisYer + errBlackWire(COL[C_KATOT]) +
          errMark((COL[C_KATOT] + COL[C_DIRENC]) / 2, ROW_DOWN[1], 38)),
      ok);
  }

  /* 4) Kablo yanlış pinde: kod D5'i kullanıyor, kartta o pin Mİ diye
     yazıyor. Bir yanındaki MC'ye takmak en sık yapılan hata.
     Kart artık breadboard'a takılı olduğu için hata artık "yanlış pin"
     değil, YANLIŞ SÜTUN olarak görünüyor — zaten öğretmek istediğimiz de
     bu: kablonun girdiği delik, kartın pini ile aynı sütunda olmalı. */
  function errWrongPin(ok) {
    var sut = ok ? C_D5 : C_D5 + 1;
    var vb = [COL[C_D5] - 36, 28, 105, 126];
    var pads = '';
    [[C_D5 - 1, 'MO'], [C_D5, 'MI'], [C_D5 + 1, 'MC']].forEach(function (pin) {
      var x = COL[pin[0]];
      /* Pedlerin y'si asil sahnedeki pin sirasi (SIRA_PIN = i) ile ayni
         olmali; sabit 96 eski KART_DY'ye gore yazilmisti. */
      pads += '<circle cx="' + x + '" cy="' + SIRA_PIN + '" r="4" fill="#E2B85F" stroke="#7c5a1e" stroke-width="0.5"/>' +
        '<text x="' + x + '" y="' + (SIRA_PIN + 9) + '" font-size="7" font-weight="700" fill="#F7E3C8" ' +
        'font-family="Arial, sans-serif" transform="rotate(90 ' + x + ' ' + (SIRA_PIN + 9) + ')">' + pin[1] + '</text>';
    });
    return errFrame(vb,
      errBoard() + pads +
      '<text x="' + COL[C_D5] + '" y="42" font-size="8" font-weight="700" fill="#8a4038" ' +
      'text-anchor="middle" font-family="Arial, sans-serif">MI = D5</text>' +
      errCol(sut, ok ? '#2BB673' : '#D6273A') + errRedWire(sut) +
      (ok ? '' : errMark(COL[sut], SIRA_KART, 12)),
      ok);
  }

  var ERROR_ITEMS = [
    {
      id: 'reversed',
      label: 'LED ters takılmış',
      check: 'LED’in UZUN bacağı kırmızı kablonun sütununda mı?',
      fix: 'Değilse LED’i çıkar, çevir, tekrar tak.',
      wrong: errReversed(false),
      correct: errReversed(true)
    },
    {
      id: 'short',
      label: 'İki bacak aynı sütunda',
      check: 'İki bacak FARKLI sütunlarda mı?',
      fix: 'Aynı sütundaysa akım LED’e hiç uğramaz. Bir bacağı yan sütuna al.',
      wrong: errShort(false),
      correct: errShort(true)
    },
    {
      id: 'noresistor',
      label: 'Direnç devrede değil',
      check: 'Direnç, LED’in KISA bacağı ile siyah kablonun arasında mı?',
      fix: 'Direncin iki ucu da kanalın AYNI tarafında olmalı.',
      wrong: errNoResistor(false),
      correct: errNoResistor(true)
    },
    {
      id: 'wrongpin',
      label: 'Kablo yanlış sütunda',
      check: 'Kırmızı kablo, kartın MI pini ile AYNI sütunda mı?',
      fix: 'Kodun kullandığı D5, kartta MI diye yazıyor. Yanındaki MC sütunu değil.',
      wrong: errWrongPin(false),
      correct: errWrongPin(true)
    }
  ];

  var BOS_BASLIK = 'Tezgah boş. Parçaları sırayla takalım.';
  var BOS_IPUCU = '▶ <strong>Hadi kuralım</strong>’a bas: parçaları birlikte, tek tek takacağız.';

  function mount(opts) {
    /* Rehber durum makinesi rehber.js'te (window.Rehber; tek kaynak, araç sahnesi de kullanır). Sayfada bu betikten önce
       gelmeli (tests/test-ders-butunluk.mjs); gelmemişse şema kurulmaz (ders-sira wiring'in null'una dayanıklı). */
    if (!global.Rehber) {
      if (global.console) console.error('WiringDiagram: rehber.js yüklenmemiş (sayfada wiring-diagram.js\'ten önce gelmeli)');
      return null;
    }
    var container = opts.container;
    /* Ders 1.4: birinci zincir tezgahta KURULU ve sabit; rehber yalnızca
       ikinci zinciri (LED2, D6 kablosu, direnç 2, GND köprüsü) kurar.
       -1 (boş tezgah) bu modda "yalnızca birinci LED devresi" demek. */
    var iki = !!opts.ikinciLed;
    /* Ders 1.5/1.6: LED sırası. desen = [{ yanik: [LED sırası], ms }, ...] — kodun loop()'u. */
    var sira = (opts.ledSirasi && opts.ledSirasi.length) ? opts.ledSirasi : null;
    var desen = opts.desen || [];
    /* Ders 1.6: trafik lambası modülü (LED sırası verisiyle, düzen modül). */
    var modul = !!(sira && opts.trafikModulu);
    /* Ders 3.1: LED sırası (D9) + buton (D10, 3V3, 10K pull-down). */
    var buton = !!(sira && !modul && opts.buton);
    /* Devam dersi (6.2): LED'in eski kablosu da çizilir (yalnız LED sırası düzeninde, sıradaki
       bir LED'in pini değilse); ilk LED'in yeni kablosu onun taşınmış hâli (tasimaYolu, aynı renk,
       LED ucu aynı delik). 3B aynı deliklere iner. Sonraki dersler (7.1) taşımayı kurmaz: eski kablo çizilmez (eskiCiz). */
    var eskiPin = (sira && !modul && opts.eskiPin && SIRA_PINLER[opts.eskiPin] &&
      !sira.some(function (l) { return l.pin === opts.eskiPin; })) ? opts.eskiPin : null;
    /* Devam dersi taşımayı ÖNCEKİ derste yaptıysa (7.1: kurulacak'ta 'kablo-d5' yok) eski kablo artık yok: yeni kablo
       taşınmış yolunda ve eski renginde durur (6.2'nin son hâli). Taşıma bu derste yapılıyorsa (6.2) eski kablo çizilir. */
    var kurOpt = (Array.isArray(opts.kurulacak) && opts.kurulacak.length) ? opts.kurulacak : null;
    var eskiCiz = !!eskiPin && (!kurOpt || kurOpt.indexOf('kablo-' + sira[0].pin.toLowerCase()) !== -1);
    if (sira) (modul ? modulTakDelik : siraTakDelik)(sira, eskiPin);
    if (buton) butonTakDelik();
    if (eskiCiz) TAK_DELIK[eskiKabloAdi(eskiPin)] = [siraKartUcu(eskiPin), [COL[siraAnot(0)], siraUc(eskiPin)]];
    /* Ders 6.1+: kumanda kolu düzeni (LED sırası düzeninde). opts.kumanda (dersin ders.kumanda'sı) yalnız "düzen var"
       bayrağı; kolun yeri TEK yerde, KOL_SECILEN. Veride yer yazılmışsa yok sayılır ve konsola yazılır: ikinci kopya
       sessizce geri gelmesin. Düzen kurulamazsa kol çizilmez ve konsola yazılır. */
    var kolD = null;
    if (sira && !modul && opts.kumanda) {
      if (opts.kumanda.yer !== undefined && global.console) console.error('WiringDiagram: kolun yeri veride yazılmaz (tek yer KOL_SECILEN)');
      kolD = kolDuzeni(KOL_SECILEN);
      if (kolD) kumandaTakDelik(kolD);
      else if (global.console) console.error('WiringDiagram: kumanda kolu düzeni kurulamadı (yer: ' + KOL_SECILEN + ')');
    }
    /* Ders 7.1: sürücü düzeni (LED sırası düzeninde; kumanda düzeninin kalıbı). opts.surucu (ders.surucu) yalnız "düzen var"
       bayrağı; yer TEK yerde, SURUCU_SECILEN; veride yazılırsa yok sayılır ve konsola yazılır. */
    var suD = null;
    if (sira && !modul && opts.surucu) {
      if (opts.surucu.yer !== undefined && global.console) console.error('WiringDiagram: sürücünün yeri veride yazılmaz (tek yer SURUCU_SECILEN)');
      var suYer = SURUCU_SECILEN;
      suD = surucuDuzeni(suYer);
      if (suD) surucuTakDelik(suD);
      else if (global.console) console.error('WiringDiagram: sürücü düzeni kurulamadı (yer: ' + suYer + ')');
    }
    var ADIMLAR = sira ? (modul ? modulAdimlari(sira)
      : siraAdimlari(sira, eskiPin).concat(buton ? butonAdimlari() : [], kolD ? kumandaAdimlari() : [], suD ? surucuAdimlari() : [])) : iki ? STEPS2 : STEPS;
    /* Devam modu (bkz. GUC_ADIMI): rehber yalnız `kurulacak` parçalarının adımlarını kurar. */
    var kurulacak = (Array.isArray(opts.kurulacak) && opts.kurulacak.length) ? opts.kurulacak : null;
    var devam = !!kurulacak;
    if (devam) {
      ADIMLAR = [GUC_ADIMI].concat(ADIMLAR).filter(function (s) {
        return [].concat(s.part).some(function (p) { return kurulacak.indexOf(p) !== -1; });
      });
    }
    if (eskiCiz) {
      // Yeni pinin kablosunu takan adım eski kabloyu kaldırır (kopya: ortak adım nesneleri değişmesin).
      var yeniKablo = 'kablo-' + sira[0].pin.toLowerCase();
      ADIMLAR = ADIMLAR.map(function (s) {
        return [].concat(s.part).indexOf(yeniKablo) === -1 ? s
          : Object.assign({}, s, { gizle: [].concat(s.gizle || [], [eskiKabloAdi(eskiPin)]) });
      });
    }
    var HALKALAR = sira ? ['gndu'].concat(sira.map(function (l) { return l.pin.toLowerCase(); })).concat(buton ? ['3v3', 'd10'] : [], kolD || suD ? ['i2c'] : [],
        suD ? ['surucu-i2c', 'motor', 'vm'] : [])
      : iki ? ['d6'] : ['d5', 'gnd'];
    var SUTUNLAR = sira ? [] : iki ? ['a2', 'k2', 'r2', 'g2'] : ['a', 'k', 'r'];
    var bosBaslik = opts.emptyTitle || BOS_BASLIK;
    var bosIpucu = opts.emptyHint || BOS_IPUCU;
    var bosNot = (opts.emptyNote !== undefined) ? opts.emptyNote
      : ' Devre bitince karta yükleyeceğin kod hemen aşağıda çıkacak.';
    var steps = opts.steps || [];
    /* Rehber metinleri ders VERİSİNDEN gelir (dersin veri dosyası →
       wiringGuide). Motor içeriği bilmez. Verilmezse eski hint/checkpoint
       kutusuna düşer — geriye dönük uyum. */
    var guide = opts.guide || [];
    /* Adim 3 parca kartlarini okuyan islev DISARIDAN gelir (ders sayfasi
       PartsGallery.get'i baglar). Motor ne parcalari ne cumleleri bilir;
       veride yalnizca id durur, metin tek kaynaktan (parts-gallery.js)
       okunur - Adim 3 ile Adim 4 ayrisamaz. */
    var parcaBilgi = opts.partInfo || null;
    var onChange = opts.onStepChange || null;
    /* Devre bitince rehber kartının "sırada ne var" satırı. Ders 1.2'de kod
       aynı adımda, hemen aşağıda; Ders 1.3'te bir SONRAKİ adımda — metin
       derse göre değişiyor, bileşen hangi derste olduğunu bilmiyor. */
    var bitisMetni = opts.doneText || 'Şimdi aşağıdaki kodu karta yükle.';
    var bitisKontrol = opts.doneCheck || 'LED henüz yanmaz — kod karta gitmeden yanmaz.';
    /* LED'e özgü iki metin dersten gelebilir (plan 2026-10-19 §6.3; ders verisinin metinler'i):
       devre bitince kartın başlığı ve kutlama, kablo takılı değilken uyarı. Yoksa bugünkü. */
    var devreTamamMetni = opts.devreTamam || 'Devre tamam! Akım artık tam tur atabilir.';
    function gucYokMetni() { return opts.gucYok || (global.UsbLink ? global.UsbLink.noPowerMessage() : ''); }
    /* Rehber metninde {kolYeri}: kumanda kolunun yeri düzenin kendi cümlesiyle (KOL_DUZEN[yer].yerMetni); {kolSoketi}:
       kablonun girdiği kol soketinin kenarı (KOL_SOKET_METNI). Yer tek değer (KOL_SECILEN); değişince metin kendiliğinden
       değişir, ikinci kopya yok. */
    function yerli(html) {
      return kolD ? String(html).replace(/\{kolYeri\}/g, kolD.yerMetni).replace(/\{kolSoketi\}/g, kolD.soketMetni) : html;
    }

    var root = document.createElement('div');
    root.className = 'wd-root';
    root.tabIndex = 0;
    root.innerHTML =
      '<div class="wd-stage-wrap">' +
      '  <div class="wd-stage" id="wd-stage">' + svgMarkup(iki, sira, modul, buton, eskiPin, kolD, suD, eskiCiz) + '</div>' +
      '  <div class="wd-stage-tools">' +
      '    <button type="button" class="wd-x-ray-btn" id="wd-xray" hidden>İçini gör</button>' +
      '    <button type="button" class="wd-x-ray-btn" id="wd-magnify" hidden><img class="fx-ikon" src="assets/img/esya/alet-kod.webp" alt="" aria-hidden="true" draggable="false"> Yakından bak</button>' +
      '  </div>' +
      /* Adim 3 katmani KARTIN ICINDE DEGIL, sahnenin icinde duruyor:
         .wd-guide-card'in overflow-y:auto'su mutlak konumlu cocugu
         kirpiyordu (ekran goruntusuyle goruldu, katman hic gorunmedi).
         Burada kirpan yok ve sahne kutusu zaten position:relative. */
      '  <div class="wd-adim3-panel" id="wd-adim3-panel" hidden></div>' +
      /* Adımın yakın çekimi (talimat §6.4; Ders 7.1'in klemens adımları): adımın doğru hâli metinle değil, asıl modelin yakın
         çekimiyle (vida → tel → vida). Yalnız bir adımı `yakin` taşıyan düzende eklenir (11 dersin DOM'u aynı); sahnenin içinde
         mutlak, yerleşimden yer çalmaz (.wd-adim3-panel kalıbı). */
      (ADIMLAR.some(function (s) { return s.yakin; }) ? '  <div class="wd-yakin" id="wd-yakin" hidden aria-hidden="true"></div>' : '') +
      '  <div class="wd-magnify-panel" id="wd-magnify-panel" hidden>' +
      '    <svg class="wd-magnify-svg" viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg">' + magnifySvg() + '</svg>' +
      '    <p class="wd-magnify-note">Düz kenar var mı? O taraf kısa bacak (−).</p>' +
      '  </div>' +
      '</div>' +
      '<p class="wd-caption" id="wd-caption" aria-live="polite"></p>' +
      /* Ipucu ve kontrol noktasi TEK bir kutuda, sabit yukseklikte.
         Eskiden ikisi alt alta gelebiliyordu: bos tezgahta yalnizca ipucu
         vardi, ilk parca takilinca kontrol noktasi da acilip 96px yer
         kapiyor ve sahne 488px'ten 392px'e DUSUYORDU (olculdu). Yani
         animasyon tam ortasinda kuculup tasiyordu. Artik kutunun yeri
         bastan ayrilmis; kontrol noktasi acilinca ipucu gizleniyor, sahne
         hic boyut degistirmiyor. */
      '<div class="wd-notes">' +
      '  <div class="wd-hint" id="wd-hint"></div>' +
      '  <div class="wd-noport" id="wd-noport" hidden aria-live="polite"></div>' +
      '  <div class="wd-checkpoint" id="wd-checkpoint" hidden aria-live="polite">' +
      '    <p class="wd-checkpoint-title">✓ Şu an tezgahın buna benzemeli</p>' +
      '    <p class="wd-checkpoint-tip" id="wd-checkpoint-tip"></p>' +
      '  </div>' +
      '</div>' +
      /* Rehber kartı ve alt çubuk (ilerleme yazısı; Geri / Hadi kuralım / Taktım / İleri; durum yazısı): rehber.js'te, aynı
         dize (tek kaynak; araç sahnesi de kullanır). Kart ve "Adım 3'te görmüştün" düğmesi yerleşimden yer çalmaz. */
      global.Rehber.kartHtml() + global.Rehber.altHtml();

    container.innerHTML = '';
    container.appendChild(root);

    var svg = root.querySelector('#wd-svg');
    if (iki) svg.classList.add('is-iki');
    if (sira) svg.classList.add('is-sira');
    if (modul) svg.classList.add('is-modul');
    /* Takma hareketi anime.js'teyse CSS yerleşmesi (wd-place) çekilir,
       ikisi aynı transform'u yarıştırmasın (bkz. hareket.css). */
    if (global.Hareket && global.Hareket.animeAcik) svg.classList.add('hk-anime');
    var caption = root.querySelector('#wd-caption');
    var hint = root.querySelector('#wd-hint');
    var checkpoint = root.querySelector('#wd-checkpoint');
    var checkpointTip = root.querySelector('#wd-checkpoint-tip');
    var noport = root.querySelector('#wd-noport');
    var ilerleme = root.querySelector('#wd-ilerleme');
    var status = root.querySelector('#wd-status');
    var btnPrev = root.querySelector('#wd-prev');
    var btnNext = root.querySelector('#wd-next');
    var btnGuide = root.querySelector('#wd-guide');
    var btnDone = root.querySelector('#wd-done');
    var btnXray = root.querySelector('#wd-xray');
    var btnMagnify = root.querySelector('#wd-magnify');
    var magnifyPanel = root.querySelector('#wd-magnify-panel');
    var notes = root.querySelector('.wd-notes');
    var yakinKutu = root.querySelector('#wd-yakin');

    /* -2 = henuz hic boyanmadi. -1 (bos tezgah) gecerli bir durum oldugu
       icin baslangic degeri -1 olamaz: setStep ayni indekste erken donuyor
       ve acilistaki ilk boyama hic calismiyordu. */
    var current = -2;

    /* Kablo takılı mı? Takılı değilse karta güç gitmiyor, LED yanamaz. */
    var plugged = true;
    /* Kod karta yüklendi mi? Devre tam olsa bile LED bundan önce yanmaz. */
    var codeUploaded = false;
    /* Rehber (rehber.js; tek kaynak): açık mı (R.acik), devre bir kez baştan sona kuruldu mu (R.kuruldu; eski playedThrough'nun
       yerine: LED'in canlı görünmesi ve Adım 4'ün kapısı buna bakar), kart, "Hadi kuralım" / "Taktım" / rehberden çıkış.
       Sahnenin işlevleri seçenek olarak verilir; setStep R.boya()'yı çağırdığı için ilk setStep'ten önce kurulur. */
    var R = global.Rehber.kur({
      kok: root,
      rehber: guide,                 // veri yoksa boya() bir şey yapmaz: eski ipucu kutusu çalışır
      parcaBilgi: parcaBilgi,
      adimSayisi: function () { return ADIMLAR.length; },
      adim: function (i) { return ADIMLAR[i]; },
      simdiki: function () { return current; },
      git: function (i, kullanici) { setStep(i, kullanici); },
      /* Güç kesme beyanı (usb:false, "Çıkardım"): fiş soketten çekilir ve ders haber alır (ders-sira: UsbLink.cikar → kablo
         kutusu çıkık). Sessiz: ses yok. */
      gucKes: function (a) {
        plugged = false;
        svg.classList.add('is-unplugged');
        if (typeof opts.onBeyan === 'function') opts.onBeyan(a);
      },
      canliTazele: tazeleCanli,
      kutla: celebrate,
      degisti: onChange,
      bosIpucu: updateEmptyHint,
      // Eski hint+checkpoint kutusu rehber varken hiç çizilmez (ikisi birden açık kalırsa aynı şey iki kez ekranda olur).
      notlariGizle: function () { hint.hidden = true; checkpoint.hidden = true; notes.hidden = true; },
      devam: devam,
      yerli: yerli,
      metin: { bosBaslik: bosBaslik, bosIpucu: bosIpucu, bosNot: bosNot, devreTamam: devreTamamMetni,
               bitis: bitisMetni, bitisKontrol: bitisKontrol }
    });

    /* Şerit yok: ilerleme yalnızca Geri / Taktım / İleri ile. */

    function fx(name) {
      if (global.FX && global.FX.sound) { try { global.FX.sound(name); } catch (e) {} }
    }

    /* Bos tezgah ipucu ("Hadi kuralım'a bas") sadece o dugme gorunurken
       anlamli. Dugme gizliyse (setGuideVisible(false)) ipucu da gizlenir,
       yoksa olmayan bir dugmeyi isaret eder. */
    function updateEmptyHint() {
      /* Rehber varken ipucu hiç çizilmez (R.boya zaten aynısını
         söylüyor) — ama bu fonksiyon setStep DIŞINDAN da çağrılıyor
         (bkz. setGuideVisible), o yüzden karar burada da tekrar edilmeli;
         yoksa dışarıdaki çağrı R.boya'nın gizlediğini geri açar. */
      if (guide.length) { hint.hidden = true; hint.innerHTML = ''; return; }
      if (current < 0) {
        var izleGorunur = !btnGuide.hidden;
        hint.hidden = !izleGorunur;
        hint.innerHTML = izleGorunur ? bosIpucu : '';
      } else {
        hint.hidden = false;
        hint.innerHTML = ADIMLAR[current].hint;
      }
    }

    /* Kumanda kolu kamerası: YALNIZ düzende kamera: true ise (2026-10-24'ten beri T1a'da KAPALI, kadraj sabit; geri
       almak KOL_DUZEN'in T1a yorumunda). Kol masaya gelmeden (Adım 3 girişi, Güç adımı) kolsuz kadraj (bas =
       VB_TABAN: laptop görünür); kol adımından sonra düzenin kadrajı (son, hizası KOL_HIZA). Kayma Hareket.kadraj
       ile, hep xMid'de (son'un o anki xMid karşılığına) yapılır, bitince hiza değişir: sıçrama yok. Yalnız çocuğun
       ilerlettiği adımda kayar; açılışta, kaldığın yerden devamda ve hareket kapalıyken anında. Rehber kolu
       kurdurmuyorsa (6.2: kol baştan masada) hep son. Kamerasız düzende hiçbir şey yazmaz (viewBox ve hiza
       svgMarkup'ta). Dönüş: kayma süresi (ms) ya da 0. */
    var KAYMA_MS = 620, HIZA_ORTA = 'xMidYMid meet', HIZA_SON = KOL_HIZA, kameraAd = null;
    function sonOrtaKarsiligi(K) {
      var r = svg.getBoundingClientRect(), gor = (r.width > 0 && r.height > 0) ? K[3] * r.width / r.height : 0;
      return gor > K[2] ? [K[0] - (gor - K[2]) / 2, K[1], K[2], K[3]] : K.slice();
    }
    function kamera(userDriven) {
      var K = kolD && kolD.kamera;
      if (!K) return 0;
      var kolAdim = -1;
      ADIMLAR.forEach(function (s, i) { if (kolAdim < 0 && [].concat(s.part).indexOf('kumanda') !== -1) kolAdim = i; });
      var ad = (kolAdim < 0 || current >= kolAdim) ? 'son' : 'bas';
      if (ad === kameraAd) return 0;
      var ilk = kameraAd === null;
      kameraAd = ad;
      svg.setAttribute('data-kadraj', ad);
      var H = global.Hareket;
      var yaz = function (vb, hiza) { svg.setAttribute('preserveAspectRatio', hiza); svg.setAttribute('viewBox', vb.map(kolSayi).join(' ')); };
      if (ilk || !userDriven || !(H && H.animeAcik && H.kadraj)) { yaz(K[ad], ad === 'son' ? HIZA_SON : HIZA_ORTA); return 0; }
      // son → bas: önce son'un xMid karşılığına (görüntü değişmez), sonra kay. Yarıda kalan kayma zaten xMid'de.
      if (ad === 'bas' && svg.getAttribute('preserveAspectRatio') === HIZA_SON) yaz(sonOrtaKarsiligi(K.son), HIZA_ORTA);
      var an = H.kadraj(svg, (ad === 'son' ? sonOrtaKarsiligi(K.son) : K.bas).map(kolSayi), KAYMA_MS, function () {
        if (kameraAd === 'son') yaz(K.son, HIZA_SON);
      });
      if (!an) { yaz(K[ad], ad === 'son' ? HIZA_SON : HIZA_ORTA); return 0; }
      return KAYMA_MS;
    }
    /* Kolun inişi (Hareket.tak): kadraj kayıyorsa kayma bitince başlar (gecikme). Düşüş kolun üstündeki görünen
       boşlukla sınırlı (en çok Hareket.tak'ın 42'si): boydan sınırlı ekranda (1024×768) kadrajın üstü ekranın
       üstü, inişin başı kesilmesin. Dönüş düşüşle orantılı; köşesinin yükselişi düşüşün ~%15'i (1,16 payı). */
    function kolTakSecenek(gecikme) {
      var o = { gecikme: gecikme || 0 }, K = kolD.kamera ? kolD.kamera.son : kolD.vb, r = svg.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        var gorBoy = Math.max(K[3], K[2] * r.height / r.width);
        var bosluk = kolD.y + KOL_KADRAJ[1] * kolD.s - (K[1] - (gorBoy - K[3]) / 2);
        o.dusus = Math.max(8, Math.min(42, bosluk / 1.16));
      }
      return o;
    }

    function setStep(index, userDriven) {
      /* -1 = bos tezgah: kart ve breadboard durur, hicbir parca takili
         degildir. Ders acilir acilmaz devrenin kurulmus gorunmesi cocuga
         kuracak bir sey birakmiyordu. */
      index = Math.max(-1, Math.min(ADIMLAR.length - 1, index));
      if (index === current) return;
      var forward = index > current;
      current = index;
      var kaymaMs = kamera(userDriven);   // kumanda kolu: kadraj kayarsa kol kayma bitince iner (kolTakSecenek)

      /* Bir adım birden çok parça açabilir (LED sırası: dört LED tek adım); ad dizisi
         ya da tek ad. Takma hareketleri aynı adımın parçalarında 140 ms arayla. */
      ADIMLAR.forEach(function (s, i) {
        [].concat(s.part).forEach(function (pad, sn) {
        var part = svg.querySelector('#wd-part-' + pad);
        if (!part) return;
        var revealed = i <= current;
        /* "is-placing" GEÇİCİ bir durumdur: yerleşme animasyonu. Parça
           sahneden kalkarken kaldırılmazsa wd-place'in fill-mode:both ile
           üstünde bıraktığı son kare (opacity:1) .is-ghost'un opacity:0'ını
           EZER — animasyon bildirimleri normal bildirimlerden önceliklidir.
           Arda'nın gördüğü hata buydu: geri alınca LED ve direnç ekranda
           kalıyordu. Kablolarda opacity animasyonu olmadığı için onlar
           doğru kalkıyordu, yani hata yalnızca .wd-drop parçalarındaydı. */
        if (!revealed) {
          part.classList.remove('is-placing');
          /* Takma hareketi yarıda kalmışsa satır içi opacity/transform
             .is-ghost'u ezmesin — yukarıdaki hatanın anime.js karşılığı. */
          if (global.Hareket) global.Hareket.birak(part);
        }
        part.classList.toggle('is-ghost', !revealed);
        part.classList.toggle('is-active', i === current);
        /* Kart adımı geçildiyse (Taktım, İleri) takma yarıda kalmasın: kart aynı anda oturmuş görünür. */
        if (pad === 'kart' && revealed && i !== current && part._hkKart && global.Hareket) global.Hareket.birak(part);
        /* Yeni açılan parça yerleşme animasyonunu baştan oynatsın. */
        if (revealed && i === current && forward) {
          part.classList.remove('is-placing');
          void part.getBoundingClientRect().width;
          part.classList.add('is-placing');
          /* 3B (sahne3b.js) takma hareketini bu olaya bağlar. Sınıf değişimini kare kare okumak 1.3'te ("Hadi kuralım"
             aynı görevde -1 → 0) hareketi kaçırıyor, kaldığın yerden devamda da istenmeden oynatıyordu. */
          svg.dispatchEvent(new CustomEvent('wd-tak', { detail: { parca: pad } }));
          /* Takma hareketi (hareket.js, anime.js): bacaklar deliklerin
             üstüne gelir, bastırılır, delikte "tık" halkası; kabloda
             ucunda kalem. Kapalıysa no-op ve CSS yerleşmesi oynar.
             Kart için Hareket.tak çağrılmaz: tik 73.6'ya (iki delik arası) düşmesin, sütun dalgası j'den
             başlamasın; kartın kendi takması (kartTak) hedef/boş sıra ışığı ve iki uç halkasıyla. */
          if (global.Hareket) {
            var takHareket = function () {
              // I2C şeridinin (6.1+) çizgisi yok: kalem görünmez merkez çizgisinde (.wd-kalem-yolu) gider.
              var tel = part.querySelector('.wd-wire, .wd-kalem-yolu');
              if (tel) global.Hareket.kalemUcu(tel, 620, TAK_DELIK[pad]);
              else if (pad === 'kart') global.Hareket.kartTak(part, KART_DELIK);   // 2B yedek; 3B açıkken no-op
              else global.Hareket.tak(part, TAK_DELIK[pad], pad === 'kumanda' ? kolTakSecenek(kaymaMs) : null);
            };
            if (sn) setTimeout(takHareket, 140 * sn); else takHareket();
          }
        }
        });

      });

      /* Devam dersi: adımın `gizle` listesi (bkz. GUC_ADIMI) — o adıma gelince (i <= current)
         parça hayalet, geri gidince yerinde. Birden çok adım aynı parçayı gizleyebilir. */
      var gizli = {};
      ADIMLAR.forEach(function (s, i) {
        (s.gizle || []).forEach(function (pad) { gizli[pad] = gizli[pad] || i <= current; });
      });
      Object.keys(gizli).forEach(function (pad) {
        var p = svg.querySelector('#wd-part-' + pad);
        if (p) p.classList.toggle('is-ghost', gizli[pad]);
      });

      /* Kart henüz tezgahta değilken (boş tezgah) ona takılı USB kablosu, fişi ve kartın
         dışındaki kılavuz çizgiler de görünmez: havada asılı fiş "kart nerede?" dedirtiyordu.
         Kart adımında kartla birlikte gelirler (wiring-diagram.css .is-kartsiz). */
      svg.classList.toggle('is-kartsiz', ADIMLAR[0] === KART_ADIMI && current < 0);

      /* Tıklanamaz ilerleme yazısı: "3/4 · Direnç". Şerit kaldırıldığı
         için çocuğun "kaçıncı parçadayım" bilgisi burada duruyor. */
      if (ilerleme) {
        if (current >= 0 && current < ADIMLAR.length) {
          ilerleme.textContent = (current + 1) + '/' + ADIMLAR.length + ' · ' + ADIMLAR[current].chip;
        } else if (R.kuruldu()) {
          ilerleme.textContent = '';
        } else {
          /* Rehber daha baslamadan da cocuk SIRADAKI parcayi gorsun:
             serit kaldirilinca bu bilgiyi soyleyen baska bir sey kalmadi. */
          ilerleme.textContent = 'Sıradaki: ' + ADIMLAR[0].chip;
        }
      }

      var aktif = (current >= 0) ? ADIMLAR[current] : null;
      // Düğme eylemi söyler (devam: "Çıkardım"); öbür her adımda bugünkü "Taktım".
      btnDone.textContent = (aktif && aktif.dugme) || 'Taktım';
      // Adımın yakın çekimi: yakin taşıyan adımda kareler (resim + kısa yazı), öbür adımlarda kutu kapalı ve boş.
      if (yakinKutu) {
        var yk = aktif && aktif.yakin;
        yakinKutu.innerHTML = yk ? yk.kareler.map(function (k) {
          return '<figure class="wd-yakin-kare' + (k.genis ? ' wd-yakin-genis' : '') + '"><img src="' + k.resim + '" alt="" draggable="false">' +
            '<figcaption>' + k.yazi + '</figcaption></figure>';
        }).join('') : '';
        yakinKutu.hidden = !yk;
      }
      HALKALAR.forEach(function (r) {
        var on = !!aktif && aktif.ring === r;
        // Halkası henüz çizilmeyen düzende (yeni ders parça parça gelir) sessizce atla.
        var halka = svg.querySelector('#wd-ring-' + r);
        if (halka) halka.classList.toggle('is-on', on);
        /* Kılavuz çizgi halkayla birlikte yanar: halka "pin bu", çizgi
           "delik şu" diyor. İkisi ayrı ayrı anlamsız. */
        var g = svg.querySelector('#wd-guide-' + r);
        if (g) g.classList.toggle('is-on', on);
      });
      SUTUNLAR.forEach(function (c) {
        var on = !!aktif && (Array.isArray(aktif.col) ? aktif.col.indexOf(c) !== -1 : aktif.col === c);
        svg.querySelector('#wd-col-' + c).classList.toggle('is-on', on);
        /* Faz C1: parça sütuna takılınca o şerit bakır rengine döner,
           aynı sütundaki diğer 4 delik hafifçe nabız atar — mesaj: "bu
           dördünden herhangi birine de taksan aynı şey olur" (spec §C1). */
        var strip = svg.querySelector('#wd-strip-' + c);
        if (strip) strip.classList.toggle('is-on', on);
      });
      svg.querySelectorAll(iki ? '.wd-hole' : '.wd-hole[data-col]').forEach(function (h) {
        var anahtar = iki
          ? (h.dataset.col !== undefined ? COL_KEY2_UST[h.dataset.col] : COL_KEY2_ALT[h.dataset.col2])
          : COL_KEY[h.dataset.col];
        var aktifSut = aktif ? [].concat(aktif.col) : [];
        h.classList.toggle('is-pulse', !!anahtar && aktifSut.indexOf(anahtar) !== -1);
      });

      /* Rehber varken aciklama satiri EKRANDA DURMAZ (2026-09-19).
         Ayni cumle rehber kartinin "nereye" satirinda zaten var; iki kez
         yazmak hem gereksiz hem de 50px'lik dusey butce yiyordu - o butce
         yuzunden Geri/Ileri cubugu ekranin altinda kaliyordu. Bos tezgahin
         iki cumlesi de karta tasindi (bkz. R.boya). Karar SABIT: mod
         degistikce acilip kapanmaz, yani sahne yine hic ziplamaz. */
      if (guide.length) {
        caption.hidden = true;
        caption.innerHTML = '';
      } else {
        caption.innerHTML = (current < 0) ? bosBaslik : (steps[current] || '');
      }
      updateEmptyHint();

      /* Faz B — her adımın sonunda kendi kendini doğrulama: "doğru mu
         yaptım?" Yanında kimse olmayan çocuğun en çok ihtiyacı bu (spec
         §Faz B). En fazla iki satır; bu bir kontrol noktası, ders değil. */
      checkpoint.hidden = current < 0;
      checkpointTip.textContent = current >= 0 ? ADIMLAR[current].checkpoint : '';
      R.boya();

      /* "İçini gör" yalnızca bir parça takılıyken anlamlı (boş tezgahta
         gösterilecek bir bağlantı yok). */
      btnXray.hidden = current < 0;
      xrayCagriTazele();

      /* Büyüteç yalnızca LED adımında anlamlı — her adımda TEK bir iş
         (spec §0): D5/direnç/GND adımlarında yön sorusu yok. */
      // Kart adımından sonra: 1.2'de LED 2. adım, LED sırasında LED'ler 3. adım (1.4'te kart adımı
      // yok, LED2 ilk adım); modülde LED'in bacağı yok, düz kenar büyüteci de yok.
      // Devam dersinde LED zaten takılı (rehber LED kurmaz): büyüteç hiç çıkmaz.
      var magAdim = (modul || devam) ? -99 : sira ? 2 : iki ? 0 : 1;
      btnMagnify.hidden = current !== magAdim;
      if (current !== magAdim && !magnifyPanel.hidden) {
        magnifyPanel.hidden = true;
        btnMagnify.classList.remove('is-on');
      }

      var done = current === ADIMLAR.length - 1;
      /* Devrenin tamam olması LED'i YAKMAZ — D5'ten sinyal ancak kod
         yüklenince çıkar (Arda). Üç şart birden: devre tam, kod yüklendi
         (ders Adım 5'e geçince açılır), kablo takılı. */
      tazeleCanli();
      status.classList.toggle('is-on', done);
      btnPrev.disabled = current <= -1;
      btnNext.disabled = done;

      if (userDriven) fx(forward ? 'step' : 'back');
      /* Rehber DIŞINDA son parçaya varmak (şerit çipine tıklamak, ders
         Adım 5'in dışarıdan senkronu) devreyi kurulmuş sayar. Rehber
         açıkken son sözü çocuğun "Taktım"ı söyler, bkz. taktim(). */
      if (current === ADIMLAR.length - 1 && !R.acik()) R.kurulduYap();
      if (onChange) onChange(current);
    }

    /* Rehber kartının boyanması, kartın vurgusu ve "Adım 3'te görmüştün" katmanı: rehber.js (R.boya). */

    /* "Icini gor" cagrisi: sorunun cevabi tahtanin ICINDE oldugu
       adimlarda (veride xray:true) dugme nabiz atar. Cocuk bir kez
       actiysa bir daha cagirmaz - bilgiyi gordu, dirsek durtmek kalir. */
    var xrayAcildi = false;
    var xrayCagriZaman = null;
    function xrayCagriTazele() {
      var g = (current >= 0) ? guide[current] : null;
      var cagir = !!(g && g.xray) && !xrayAcildi && !btnXray.hidden && !R.kuruldu();
      btnXray.classList.toggle('is-calling', cagir);
      /* Nabiz SONSUZ atmaz: adima girerken uc kez vurup susar. Surekli
         yanip sonen bir dugme, cocuk parcayi takmaya calisirken ekranin
         en gurultulu seyi olur (bkz. Kurallar.md - "her seye basinca
         bigid bigid" notuyla ayni sebep). */
      if (xrayCagriZaman) { clearTimeout(xrayCagriZaman); xrayCagriZaman = null; }
      if (cagir) {
        xrayCagriZaman = setTimeout(function () {
          btnXray.classList.remove('is-calling');
        }, 5200);
      }
    }

    function tazeleCanli() {
      var done = current === ADIMLAR.length - 1;
      /* Ders 1.4: ikinci LED ancak YENİ kod yüklenince yanar (kartta
         1.3'ün kodu duruyorken D6'ya sinyal gitmez). Birinci zincir hep
         kurulu: kablo takılıysa kartta hangi kod olursa olsun D5 çalışır. */
      var canli = done && plugged && ((iki || sira) ? codeUploaded : (codeUploaded || R.kuruldu()));
      if (iki) svg.classList.toggle('is-live1', plugged);
      if (sira) desenCal(canli);
      var oncedenCanli = svg.classList.contains('is-live');
      svg.classList.toggle('is-live', canli);
      /* Devrenin kapandığı AN: akımın ilk turu tek seferlik iz (hareket.js). */
      if (canli && !oncedenCanli && global.Hareket) global.Hareket.akimIzi(svg);
      /* Kurulum bitti ama kart porta takılı değilse LED yanmaz — ve çocuk
         NEDEN yanmadığını bilmeli. Sessiz kalmak, kurulumu yanlış yaptığını
         sandırır.
         Devam dersinde kablo rehberin ilk adımında bilerek çıkarılır ("Çıkardım"): uyarı son parçanın
         "Taktım"ından sonra gelir; yoksa son adımda (6.1: I2C kablosu) adımın kendi kontrol sorusunu ezerdi. */
      var uyar = done && !plugged && (!devam || R.kuruldu());
      noport.hidden = !uyar;
      if (uyar && global.UsbLink) noport.innerHTML = gucYokMetni();
      /* Review bulgusu #3: rehber modunda #wd-noport'un kendi kutusu
         (.wd-notes) kalıcı gizli (bkz. R.boya) — o kutuyu uyarı çıkınca
         açıp kapatmak sahnenin zıplamasına yol açıyordu, SABİT açık tutmak
         da >=440px sahne-boyu bütçesini aşıyordu. Üçüncü çözüm: uyarı, zaten
         sabit boyutlu rehber kartının KENDİ kontrol alanına yazılıyor —
         yeni kutu yok, yeni gap yok, sahne hiç etkilenmiyor. Uyarı kapanınca
         R.boya() o an aktif parçanın normal kontrol metnini geri yazar. */
      if (guide.length && global.UsbLink) {
        if (uyar) R.uyariYaz(gucYokMetni());
        else R.boya();
      }
    }

    /* LED sırası: kodun loop()'u (desen) zamanla oynatılır, o an yanan LED'lere .is-yanik.
       3B sahne ışımayı .wd-led-glow saydamlığından okuyor, kendiliğinden eşleşir. */
    var desenZaman = null, desenAdim = 0;
    function desenYak(adim) {
      var yanik = (desen[adim] && desen[adim].yanik) || [];
      /* Ders 6.2+: desen[].parlak (0-255; veride DersModel.kolParlaklik(y), tests/test-modul6.mjs denetler) LED'in ışımasını
         ayarlar: grubunda --parlak = parlak/255 (en çok 4 basamak) ve .is-parlak (görünümü wiring-diagram.css). Sayı yoksa
         ikisi de kalkar: bugünkü ikili yanık/sönük. Durum anında yazılır (Hareket beklenmez). */
      var parlak = desen[adim] && desen[adim].parlak;
      var parlakVar = typeof parlak === 'number' && isFinite(parlak);
      sira.forEach(function (l, k) {
        var e = svg.querySelector('#wd-part-led-' + (k + 1));
        if (!e) return;
        e.classList.toggle('is-yanik', yanik.indexOf(k) !== -1);
        e.classList.toggle('is-parlak', parlakVar);
        if (parlakVar) e.style.setProperty('--parlak', String(+(Math.max(0, Math.min(255, parlak)) / 255).toFixed(4)));
        else e.style.removeProperty('--parlak');
      });
      // Ders 3.1: buton desenle basılır/bırakılır (3B sahne kapağı bu sınıftan okur).
      var bt = svg.querySelector('#wd-part-buton');
      if (bt) bt.classList.toggle('is-basili', !!(desen[adim] && desen[adim].basili));
      // Ders 6.1+: kumanda kolunun hâli desenden (desen[].kol, yoksa orta): is-kol-orta / -x-arti / -x-eksi / -itik.
      var km = svg.querySelector('#wd-part-kumanda');
      if (km) {
        var kol = (desen[adim] && desen[adim].kol) || 'orta';
        Object.keys(KOL_HAL).forEach(function (h) { km.classList.toggle('is-kol-' + KOL_HAL[h], h === kol); });
      }
    }
    function desenCal(acik) {
      if (!acik) {
        if (desenZaman) { clearTimeout(desenZaman); desenZaman = null; }
        desenYak(-1);
        return;
      }
      if (desenZaman || !desen.length) return;
      var sonraki = function () {
        desenYak(desenAdim);
        var ms = desen[desenAdim].ms;
        desenAdim = (desenAdim + 1) % desen.length;
        desenZaman = setTimeout(sonraki, ms);
      };
      desenAdim = 0;
      sonraki();
    }

    /* Devam dersinde LED bu kurulumun işi değil: kutlama son adımın parçasında. Son adımın parçası çizili değilse (7.1'in
       "kutu"su: gövde kadraj dışında) geriye doğru, kablo OLMAYAN ilk çizili parça (7.1'de motor sürücü): kutlama eski
       devrenin LED'ine düşmesin (robot ortak R4-2 içerik M-5). Son adımı parçalı derslerde bu yol hiç çalışmaz. */
    function sonParca() {
      var son = ADIMLAR[ADIMLAR.length - 1];
      var adlar = son ? [].concat(son.part) : [];
      for (var i = adlar.length - 1; i >= 0; i--) {
        var e = svg.querySelector('#wd-part-' + adlar[i]);
        if (e) return e;
      }
      for (var a = ADIMLAR.length - 2; a >= 0; a--) {
        var oncekiler = [].concat(ADIMLAR[a].part);
        for (var b = oncekiler.length - 1; b >= 0; b--) {
          if (/^kablo-|^motor-kablo$|^guc-kablosu$/.test(oncekiler[b])) continue;
          var o = svg.querySelector('#wd-part-' + oncekiler[b]);
          if (o) return o;
        }
      }
      return null;
    }
    function duzMetin(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }
    function celebrate() {
      if (!global.FX) return;
      var bulb = (devam && sonParca()) || svg.querySelector(sira ? '#wd-part-led-1 .wd-led-bulb' : iki ? '#wd-part-led2 .wd-led-bulb' : '.wd-led-bulb');
      try {
        FX.sound('unlock');
        FX.burst(bulb, { count: 18, power: 150, color: '#FF6A5E' });
        FX.float(bulb, opts.devreTamam ? duzMetin(opts.devreTamam) : 'Devre çalışıyor!', 'good');
      } catch (e) {}
    }

    /* Rehberli kurulum ("Hadi kuralım", "Taktım" ya da adımın düğmesi, rehberden çıkış, düğmenin görünürlüğü): rehber.js. */

    btnPrev.addEventListener('click', function () { setStep(current - 1, true); });
    btnNext.addEventListener('click', function () { setStep(current + 1, true); });

    /* Faz C1 — "İçini gör": plastik yarı saydamlaşır, sütunların altındaki
       metal şeritler ortaya çıkar (spec §C1). Çocuğun GÖREMEDİĞİ ama bilmek
       zorunda olduğu tek kural: aynı sütunun 5 deliği metalle bağlı. */
    var xrayOn = false;
    btnXray.addEventListener('click', function () {
      xrayOn = !xrayOn;
      svg.classList.toggle('is-xray', xrayOn);
      btnXray.classList.toggle('is-on', xrayOn);
      btnXray.textContent = xrayOn ? 'Plastiği kapat' : 'İçini gör';
      if (xrayOn) { xrayAcildi = true; xrayCagriTazele(); }
      fx('tap');
    });

    btnMagnify.addEventListener('click', function () {
      var on = magnifyPanel.hidden;
      magnifyPanel.hidden = !on;
      btnMagnify.classList.toggle('is-on', on);
      fx('tap');
    });

    root.addEventListener('keydown', function (e) {
      /* Rehber açıkken de klavye oklarını bloke etmiyoruz — ama önce
         R.durdur() ile rehberden çıkıyoruz, yoksa "Taktım" basmadan ok
         tuşuyla ilerlemek, tek yol tek buton kuralını klavyeden delerdi. */
      if (e.key === 'ArrowRight') { R.durdur(); setStep(current + 1, true); e.preventDefault(); }
      if (e.key === 'ArrowLeft')  { R.durdur(); setStep(current - 1, true); e.preventDefault(); }
    });

    /* Acilista bos tezgah: cocuk "Hadi kuralım"a basinca kurulur. */
    setStep(-1, false);

    return {
      element: root,
      setStep: function (i) { R.durdur(); setStep(i, false); },
      next: function () { R.durdur(); setStep(current + 1, true); },
      step: function () { return current; },
      stepCount: function () { return ADIMLAR.length; },
      isBuilt: R.kuruldu,
      setGuideVisible: R.gorunur,
      /* Kablo takılı değilse sahne de öyle görünsün: fiş soketin üstünde,
         veri akışı yok, LED yanmaz. Ders 1.1'deki sol panel sahnesiyle aynı dil. */
      setPlugged: function (v) {
        plugged = !!v;
        svg.classList.toggle('is-unplugged', !plugged);
        tazeleCanli();
      },
      setCodeUploaded: function (v) {
        codeUploaded = !!v;
        tazeleCanli();
      },
      destroy: function () { R.durdur(); if (sira) desenCal(false); container.innerHTML = ''; }
    };
  }

  /* KUMANDA: kumanda kolu düzeni (6.1+). YERLER düzenin yerleri (bugün yalnız T1a), SECILEN derslerin kullandığı yer (tek yer,
     KOL_SECILEN), duzen(yer) yerleşimin kendisi (kol, ağızlar, kablonun hedef boyu, viewBox; 3B ve testler okur), OLCU
     kaynaklarından aktarılan ölçüler (tests/test-modul6.mjs resimlerin alfa kutusuyla denetler; kolEksen 6.2'nin halkası). */
  var KUMANDA = {
    YERLER: Object.keys(KOL_DUZEN),
    SECILEN: KOL_SECILEN,
    duzen: function (yer) {
      var D = kolDuzeni(yer);
      /* soket: kablonun girdiği kol soketi (KOL_DUZEN; 3B kol ucu glb'nin i2c_<soket> düğümünden okur, Ders 6.x 3B). */
      return D && { yer: D.yer, yerMetni: D.yerMetni, soketMetni: D.soketMetni, s: D.s, x: D.x, y: D.y, agizKart: D.agizKart.slice(),
        agizKol: D.agizKol.slice(), hedef: D.hedef, vb: D.vb.slice(), hiza: D.hiza, soket: KOL_DUZEN[yer].soket,
        kamera: D.kamera && { bas: D.kamera.bas.slice(), son: D.kamera.son.slice(), hiza: D.hiza } };
    },
    /* tel: I2C kablosunun dört teli (I2C_TEL'in kopyası: ofs, ad, renk [gövde, parlama]); 3B aynı sıra, yan ve renkle çizer. */
    OLCU: { mm: KOL_MM, kadraj: KOL_KADRAJ, pcb: KOL_PCB, etek: KOL_ETEK, kolEksen: KOL_EKSEN, agiz: KOL_AGIZ, jstKadraj: JST_KADRAJ, jstIc: JST_IC, jstDis: JST_DIS,
      telAdim: TEL_ADIM, telCap: TEL_CAP, kabloBoy: KABLO_BOY, yari: KOL_YARI, bb: BB_KUTU, bbResim: BB_RESIM, lt: LT_ALFA,
      ltResim: [LT_X, LT_Y, LT_W, LT_W * LAPTOP_2B.boy[1] / LAPTOP_2B.boy[0]], vbTaban: VB_TABAN,
      tel: I2C_TEL.map(function (t) { return { ofs: t.ofs, ad: t.ad, renk: t.renk.slice() }; }) }
  };

  /* SURUCU: sürücü düzeni (Ders 7.1; KUMANDA'nın kalıbı). YERLER düzenin yerleri (bugün yalnız SECILEN), SECILEN derslerin kullandığı yer, duzen(yer) yerleşimin
     kendisi (M20, ağızlar, kablonun hedef boyu, girişler, teller, çipler, viewBox; 3B ve testler okur), OLCU kaynaklarından
     aktarılan ölçüler (R4-V: surucu-konum.json'dan elle aktarıldı), CIPLER kenar çiplerinin metni (3B .s3b-cip de buradan). */
  var SURUCU = {
    YERLER: Object.keys(SURUCU_DUZEN),
    SECILEN: SURUCU_SECILEN,
    duzen: function (yer) {
      var D = surucuDuzeni(yer || SURUCU_SECILEN);
      if (!D) return null;
      var kopya = function (o) { return JSON.parse(JSON.stringify(o)); };
      return { yer: D.yer, yerMetni: D.yerMetni, rot: D.rot, soket: D.soket, s: D.s, x: D.x, y: D.y, kutu: kopya(D.kutu),
        matris: D.matris.slice(), agizKart: D.agizKart.slice(), agizSurucu: D.agizSurucu.slice(), hedef: D.hedef, vb: D.vb.slice(),
        hiza: D.hiza, girisler: kopya(D.girisler), teller: kopya(D.teller), cipler: kopya(D.cipler), XR: D.XR };
    },
    OLCU: { mm: KOL_MM, kadraj: SURUCU_OLCU.kadraj.slice(), pcb: KOL_PCB.slice(), agiz: { alt: KOL_AGIZ.alt.slice(), ust: KOL_AGIZ.ust.slice() },
      girisler: JSON.parse(JSON.stringify(SURUCU_OLCU.girisler)), ciftler: JSON.parse(JSON.stringify(SU_CIFT)),
      renk: JSON.parse(JSON.stringify(SU_RENK)), telUc: SU_UC, telR: SU_R, telAdim: TEL_ADIM, telCap: TEL_CAP,
      tel: I2C_TEL.map(function (t) { return { ofs: t.ofs, ad: t.ad, renk: t.renk.slice() }; }) },
    CIPLER: SURUCU_CIP
  };

  /* TAK_DELIK: 3B sahne (sahne3b.js) parçaların bacaklarını aynı deliklere indirir. KART_DELIK: kart takma işaretleri. */
  global.WiringDiagram = { mount: mount, STEP_COUNT: STEPS.length, ERROR_ITEMS: ERROR_ITEMS, TAK_DELIK: TAK_DELIK, KART_DELIK: KART_DELIK, KUMANDA: KUMANDA, SURUCU: SURUCU };
})(window);
