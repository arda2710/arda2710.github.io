/* Ders 6.1 — Kumanda Kolunu Oku.
   Kaynak: github.com/ozgur79/01_deneyapGiris_dk → dk0060_joystickOku/ders.md + .ino
   (haritada portal_ders 6.1, ✅; Test-Gunlugu: kullanıcı bildirimiyle çalıştı). Modül 6'nın ilk dersi.
   Devre: 3.1'in LED (D9) + buton (D10, 3V3, 10K) devresi yerinde kalır (dk §4.2 "sökme"); rehber
   yalnız yeni işi kurar: güç kes → kumanda kolu → I2C kablosu (wiring-diagram.js devam modu).
   Kod dk .ino'nun 1-4 ve 23-41. satırları; değişen tek satır 23 ("dk0050'de" → "Ders 3.1'de").
   Açıklamalar dk §5 tablosundan, sınav dk §7'den (uyarlananlar plan 2026-10-19 §13.3 tablosunda).
   Kimlik (numara, modül, ad, rozet adı, anahtarlar, sıradaki ders) assets/js/dersler.js'te. */
window.LESSON_DATA_6_1 = {
  "ders": {
    "rozetAlt": "Deneyap Atölyem - Kumanda Kolu dersini başarıyla tamamladın! Kartın artık hareketi sayıya çeviriyor.",
    "kutlamaAlt": "Ders 6.1 tamamlandı: kart kolun hareketini sayıyla okudu!",
    "buton": true,
    "ledSirasi": [
      { "pin": "D9", "renk": { "kapali": "#7A2A24", "yanik": "#FF3B26", "isik": "#FF5A45" } }
    ],
    "//kumanda": "Kumanda kolu düzeni var (wiring-diagram.js KOL_DUZEN). Kolun yeri ve sabit kadraj veride YAZILMAZ: tek yer wiring-diagram.js KOL_SECILEN (T1a; gerekçesi KOL_DUZEN'in yorumunda ve kol-paneli/SECIM.md, kadraj task-1e-kadraj.md); sonraki ders de oradan okur. yanEksen: kol, üstündeki yazı düz okunurken sağa-sola itilince değişen eksen; kol kareleri (assets/img/kart/kumanda-kol-x-arti|x-eksi.webp) bu yönde çizildi. 'x' ORTA güvenle doğru (kol-paneli/eksen.md: şemada OUT_X ve OUT_Y iki ayrı potta; resmî STEP/STL'de potlar kolun solunda ve altında, alttaki sağa-solu ölçer; Özgür'ün araçta denediği dk0090 yalnız yRead() ile ileri-geri, dk0100 xRead() ile dönüş: 'kod çalışıyor', 2026-09-24; iki üçüncü taraf M26 kodu X'i sağa-sola kullanıyor). İleri-geri = Y; ileri (yazıdan uzağa, DENEYAP kenarına) itince Y büyür (orta güven; 6.2/8.x için). X'in hangi yöne büyüdüğü BELİRSİZ (kaynaklar çelişiyor): sahne ve metin X sayısının yönünü söylemez. Ortası ≈ 505-512, uçları ≈ 250-765 (0-1023 değil). Yüksek güven: Arda'nın 10 saniyelik denemesi (Masaüstü ders-6-1-gorsel/kol-deneme/kol-deneme.ino); 'y' çıkarsa tek bu değer değişir; Adım 5 sahnesi ve altyazısı buradan okur.",
    "kumanda": { "yanEksen": "x" },
    "kurulacak": ["guc", "kumanda", "kablo-i2c"],
    "usbSonda": true,
    "//desen": "Bu kod LED'i ve butonu kullanmaz: şemada LED sönük, kol ortada durur.",
    "desen": [ { "yanik": [], "basili": false, "kol": "orta", "ms": 1000 } ],
    "//kutuphane": "Kütüphane Yöneticisi sahnesinin verisi (izle-sahneleri.js kutuphane; IDE birliği 2026-10-26, Ders 1.1'in Kart Yöneticisi'nin parçalarıyla). Kaynak: yerel Arduino15/library_index.json (2026-10-14): ad; yazar dizindeki yazımla ('Technnology'); surum = sabit 1.0.2 (Ortak 11-01 #13: Kütüphane Yöneticisi'nden kurulan sürüm sabit, Deneyap Kumanda Kolu 1.0.2; dizindeki sürümler 1.0.0, 1.0.1, 1.0.2; Arda kararı: sürüm gösterilir); aciklama = sentence + ' ' + paragraph (gerçek IDE list-item-renderer). Ekranda görünür; seslendirilmez, AI'a gitmez.",
    "kutuphane": { "ad": "Deneyap Kumanda Kolu", "sahne": "kutuphane", "yazar": "Turkish Technnology Team Foundation (T3) <destek@deneyapkart.org>", "surum": "1.0.2", "aciklama": "Arduino library for Deneyap Joystick A simple and efficient library to use Deneyap Joystick via I2C peripheral." },
    "kodNotu": "Yeni olanlar: <code>#include</code> kumanda kolunun hazır komutlarını getirir, <code>yRead()</code> kolun Y sayısını okur. Karta yüklemeden önce yukarıdaki kütüphaneyi kur (bir kez yeter).",
    "seriSahne": "seriKumanda",
    "seriDogru": ["Y Ekseni: {sayi}", "Y Ekseni: {sayi}"],
    "//hataSahneleri": "Sıra dk §6'dan: önce hız (baud, dersin kendi satırıyla), sonra I2C fişi. i2c-fis'in resimleri ASIL SAHNENİN kırpımı (Kurallar; review-1b B2, 2026-10-24): tools/hata-i2c-kirp.mjs Adım 3'ün kurulu devresini (Type-C takılı) kartın I2C ağzı çevresinde kırpar; doğru = sahnenin kendisi, yanlış = tek fark fiş yarım takılı (soketteki 3 mm'nin %70'i dışarıda; fişin tamamı blender/parca3b.py jst-fis-ust-tam). Rehber halkası ve vurgu kırpımda yok, işareti kartın halkası yapar. kirpim: sahne birimiyle kutu (x, y, en, boy); isaret: kutuya göre (0..1) doğruda ağız, yanlışta açıkta kalan gövdenin ortası. İkisi de araçtan; tests/test-modul6.mjs sahneyle karşılaştırır (kart ya da düzen değişirse aracı yeniden koş).",
    "hataSahneleri": [
      "baud",
      { "id": "i2c-fis", "tur": "foto",
        "check": "I2C kablosunun iki fişi de soketlerinin içine kadar girdi mi?",
        "fix": "Type-C kabloyu karttan çıkar, iki fişi de (kartta ve kumanda kolunun altında) sonuna kadar it, sonra Type-C kabloyu yeniden tak.",
        "isaret": { "yanlis": [0.5, 0.6704], "dogru": [0.5, 0.6061] },
        "kirpim": [62.6, 145.4, 144, 99] }
    ],
    "metinler": {
      "kopyalandi": "Kod panoya kopyalandı!",
      "yuklemeNotu": "Seri Monitör'de henüz bir şey görmesen de bas: <strong>Adım 5</strong>’te birlikte bakacağız.",
      "yuklemeKapisi": "Kodu Arduino IDE'de karta yükle, sonra <strong>Yükledim, uyguladım</strong> düğmesine bas. Sayılar görünmese de olur: Adım 5'te bakacağız.",
      "kutuphaneKapisi": "Önce kütüphaneyi kur: videoyu izle, Arduino IDE'de aynısını yap, sonra <strong>Kurdum</strong>'a bas.",
      "senYapNotu": "Her görevde: Arduino IDE'de kodu değiştir → <strong>Yükle</strong> → Seri Monitör'e bak.",
      "duzeldi": "Düzeldi, sayı şimdi değişiyor →",
      "yardimBaslik": "Sayı değişmiyor",
      "gucYok": "Son iş: Type-C kablonun iki ucunu da tak (aşağıdaki kutu). Kart güç alınca kumanda kolunu okuyabilir.",
      "devreTamam": "Bağlantı tamam!",
      "mucitFoto": "Kumanda kolun karta bağlıyken bir fotoğraf çek; rozetinin yanında dursun."
    },
    "pinBaslik": "I2C soketini kartta bulamıyor musun?",
    "pinAciklama": "USB-C girişinin hemen yanında, <strong>GÜÇ</strong> ışığının yanındaki küçük beyaz soket. Pin diyagramında <strong>I2C Konnektörü</strong> diye yazar. Kumanda kolundaki soket ise kolun <strong>altında</strong>, kenarda: üstten bakınca görünmez.",
    "kurKapisi": "Kumanda kolunu bağla: <strong>Hadi kuralım</strong>'a bas, her adımda kendi tezgahında aynısını yap. Type-C kabloyu en son takacaksın.",
    "bosBaslik": "Ders 3.1'in devresi yerinde. Şimdi karta kumanda kolunu ekleyeceğiz.",
    "bosIpucu": "▶ <strong>Hadi kuralım</strong>’a bas: önce Type-C kabloyu çıkar, sonra kumanda kolu, en son I2C kablosu.",
    "bosNot": " LED ve buton devresine dokunma: bu ders kullanmıyor ama bir sonraki derste lazım.",
    "bitisKontrol": "Kartında eski kod duruyorsa ekranda kumanda kolunun sayısı çıkmaz. Yeni kodu bir sonraki adımda yükleyeceksin."
  },
  "materials": {
    "icon": "icon-box",
    "items": [
      "Deneyap Mini v2 Kartı",
      "Type-C USB Kablosu",
      "Deneyap Kumanda Kolu (joystick)",
      "I2C kablosu (iki ucunda küçük beyaz fiş)",
      "Ders 3.1'in breadboard devresi (yerinde kalır)"
    ],
    "note": "Kumanda kolu karta <strong>tek bir kabloyla</strong> bağlanır: pinlere tek tek jumper kablo çekilmez. LED ve buton devresi yerinde kalsın, bir sonraki derste lazım olacak.",
    "readyMessage": "Harika! Malzemelerin hazır."
  },
  "helpPrompt": "Deneyap Mini v2 kartıma Deneyap Kumanda Kolu'nu I2C kablosuyla bağladım: kablonun bir ucu karttaki I2C soketinde, öbür ucu kumanda kolundaki sokette; SDA/SCL pinlerine tek tek kablo çekmedim. Kart bilgisayara Type-C USB kablosuyla bağlı. Kodda Deneyap_KumandaKolu.h kütüphanesi var; setup()'ta Serial.begin(115200) ve KumandaKolu.begin(0x1A), loop()'ta uint16_t yEkseni = KumandaKolu.yRead(); ile Y okunuyor, Serial.print ile 'Y Ekseni: ' etiketi ve Serial.println ile sayı yazılıyor, sonra delay(100). Ama beklediğim gibi olmuyor. Bana yardım et ama hepsini birden anlatma: her seferinde TEK bir soru sor, cevabımı bekle, sonra bir sonraki adıma geç. Bana pin numarası ya da bağlantı tarifi verme. Kontrol edilecekler şunlar olabilir: kod derlenmiyor ve Deneyap_KumandaKolu.h bulunamadı diyorsa kütüphane kurulu değildir (Arduino IDE'de soldaki kitap simgesi, Kütüphane Yöneticisi, aramaya Deneyap Kumanda Kolu yazılır, Kur); kod yüklendi ama Seri Monitör boşsa doğru karta ve porta yüklenmiş mi, Seri Monitör açık mı; karakterler bozuksa Seri Monitör hızı 115200 mü; etiket görünüyor ama sayı hiç değişmiyorsa kol gerçekten Y yönünde oynatılıyor mu, I2C kablosunun iki ucu da kartta ve kumanda kolunda soketlerine tam oturmuş mu; kod hiç yüklenmiyorsa Araçlar > Kart menüsünde Deneyap Mini v2, Araçlar > Port menüsünde bir port seçili mi ve kablo veri aktaran bir kablo mu. Bana kısa cümlelerle, yaşıma uygun ve sabırlı bir dille anlat.",
  "ledCheck": {
    "question": "Kolu yavaşça bir yöne, sonra öbür yöne ittiğinde <strong>Y Ekseni</strong> sayısı değişiyor mu?",
    "yesLabel": "Evet, sayı değişiyor!",
    "noLabel": "Hayır, olmadı",
    "successText": "<strong>Harika!</strong> Kart kolun hareketini bir sayıya çevirdi. Hangi yöne itince sayı büyüdü, hangisinde küçüldü? Aklında tut: bir sonraki derste LED'i, sayının büyüdüğü yöne iterek parlatacaksın. Şimdi İleri'ye bas ve kodu keşfet.",
    "fixesIntro": "<strong>Olur böyle, hiç sorun değil.</strong> Ne gördüğüne göre sırayla bak:",
    "fixes": [
      { "icon": "wrench", "title": "Kod derlenmedi mi (kırmızı hata yazısı)?",
        "text": "Kütüphane kurulu değil: Adım 4'teki <strong>Kütüphane Yöneticisi</strong> videosunu yeniden izle, <strong>Deneyap Kumanda Kolu</strong>'nu kur, sonra kodu yeniden yükle." },
      { "icon": "search", "title": "Seri Monitör boş mu?",
        "text": "Kodu bu karta ve doğru porta yüklediğini, sonra Seri Port Ekranı'nı açtığını kontrol et. Kartta başka bir kod varsa <code>Y Ekseni:</code> çıkmaz." },
      { "icon": "plug", "title": "Etiket görünüyor ama sayı hiç değişmiyor mu?",
        "text": "Kolu hem ileri-geri hem sağa-sola it: Y sayısı bu ikisinden yalnız birinde değişir. Yine değişmiyorsa Type-C kabloyu karttan çıkar. I2C kablosunun iki fişini de (kartta ve kumanda kolunun altında) sonuna kadar it, sonra Type-C kabloyu yeniden tak." },
      { "icon": "wrench", "title": "Kod yüklenmiyor mu?",
        "text": "Üstteki kart kutusunda <strong>Deneyap Mini v2</strong>, alttaki çubukta bir <strong>COM</strong> portu yazıyor mu? Kablon veri aktaran bir kablo mu?" }
    ]
  },
  "quizCelebrateSub": "6 sorunun hepsini doğru bildin. Rozetin çok yakın!",
  "stepsData": [
    { "title": "Adım 1: Hedefi Gör",
      "desc": "Buton yalnız iki şey söylüyordu: basılı ya da değil. Bu derste <strong>kumanda kolunu</strong> oynatacaksın; kart kolun hareketini bir <strong>sayıya</strong> çevirip Seri Monitör'e yazacak." },
    { "title": "Adım 2: Malzemeleri Topla",
      "desc": "Kart, Type-C kablo, <strong>Deneyap Kumanda Kolu</strong> ve <strong>I2C kablosu</strong>. Ders 3.1'in LED ve buton devresi breadboard'da kalsın; bu dersin kodu onu kullanmaz. Hazırsan 'Malzemeleri Hazırladım!' butonuna bas." },
    { "title": "Adım 3: Kolu Bağla",
      "desc": "<strong>Hadi kuralım</strong>'a bas: önce kartın kablosunu çıkaracaksın, sonra kumanda kolunu I2C kablosuyla karta bağlayacaksın. Type-C kabloyu en son takacaksın.",
      "//aiHelp": "Ekranda GÖRÜNMEZ: yalnız site içi AI yardımcısına giden adım notu (ai-adim-baglami dalı: tools/ai-promptlar.mjs → sunucu; bu dalda LessonEngine.stepHelp). Türün genel 'devre' cümlesi her parça için “Taktım” der; bu derste rehberin ilk iki düğmesi farklı. Boy bütçesi: sunucunun bu adımdaki ilk mesajı (ekran metni + wiringSteps + türün sabit cümleleri + bu not) ≤ 1300 karakter (mesajlar_test.ts; 2026-10-23 ölçümü 1277). Metin Arda onayına bağlı (2026-10-22, kısa hâli 2026-10-23).",
      "aiHelp": "Önceki dersin devresi yerinde kalıyor. Bu derste rehberin düğmeleri farklı: kartın kablosunu çıkarınca “Çıkardım”a, kumanda kolunu masaya koyunca “Koydum”a, I2C kablosunu iki sokete takınca “Taktım”a basıyorum." },
    { "title": "Adım 4: Kodu Yükle",
      "desc": "Önce kodun kullandığı <strong>Deneyap Kumanda Kolu</strong> kütüphanesini kur (bir kez yeter). Sonra kodu kopyala, Arduino IDE'de karta yükle.",
      "//aiHelp": "Ekranda GÖRÜNMEZ (bkz. Adım 3). Türün genel 'yukle' cümlesi kütüphane kapısını bilmez ve ışıklardan söz eder; bu kod LED yakmaz. Metin Arda onayına bağlı (2026-10-22).",
      "aiHelp": "Bu derste kodu yüklemeden önce Arduino IDE'nin Kütüphane Yöneticisi'nden Deneyap Kumanda Kolu kütüphanesini bir kez kurup ekrandaki “Kurdum” düğmesine basıyorum; basmadan “İleri” açılmıyor. Bu kod LED yakmıyor: kolun sayısına Adım 5'te Seri Monitör'de bakılacak." },
    { "title": "Adım 5: Kolu Oynat",
      "desc": "Seri Port Ekranı'nı aç (hız 115200). Önce kolu bırakılmış hâlde izle, sonra yavaşça bir yöne it, bırak ve öbür yöne it. <strong>Y Ekseni</strong> satırındaki sayıya bak." },
    { "title": "Adım 6: Kodu Keşfet",
      "desc": "<code>yRead()</code> kolun Y sayısını okur, <code>Serial.println</code> o sayıyı ekrana yazar. Koda satır satır tıklayarak gör." },
    { "title": "Adım 7: Sen Yap",
      "desc": "Şimdi kodu sen değiştireceksin. Üç görev var; her birini Arduino IDE'de dene, karta yükle ve Seri Monitör'e bak." },
    { "title": "Adım 8: Sınavı Geç",
      "desc": "6 soru. Dersi tamamlamak için hepsini doğru bilmen gerekiyor; yanlış cevapta tekrar deneyebilirsin." },
    { "title": "Adım 9: Rozetini Al",
      "desc": "Tebrikler! Ders 6.1'i tamamladın. Merak ettiklerini <strong>AI Yoldaşına Sor</strong> butonuyla düşünerek keşfedebilirsin." }
  ],
  "wiringSteps": [
    "Type-C kablonun karttaki ucunu çıkar: kart güçsüz kalsın.",
    "Kumanda kolunu breadboard'un yanına, masaya koy.",
    "I2C kablosu: bir ucu karttaki küçük beyaz sokete (GÜÇ ışığının yanında), öbür ucu kumanda kolunun altındaki sokete."
  ],
  "//wiringGuide": "Sıra wiring-diagram.js ile aynı: guc (Çıkardım, GUC_ADIMI), kumanda (Koydum), kablo-i2c (Taktım) — kumandaAdimlari. {kolYeri}: kolun yeri, düzenin kendi cümlesi (KOL_DUZEN[yer].yerMetni); {kolSoketi}: kablonun girdiği kol soketinin kenarı (iki soket de kolun ALTINDA, kısa kenarlarda; resmî teknik resim, 1B-1); yer değişince ikisi de kendiliğinden değişir.",
  "wiringGuide": [
    { "ad": "Güç", "adim3": ["usb"], "xray": false,
      "neden": "Kablo takıp çıkarırken kart çalışmasın: önce enerjiyi kes.",
      "nereye": "Type-C kablonun <b>karttaki</b> ucunu çıkar. Bilgisayardaki ucu takılı kalabilir.",
      "kontrol": "Karttaki <b>GÜÇ</b> ışığı söndü mü?" },
    { "ad": "Kumanda kolu", "adim3": [], "xray": false,
      "neden": "Bu dersin yeni parçası: kolu ittikçe kartın okuyacağı sayı değişir.",
      "nereye": "Kumanda kolunu {kolYeri}, masaya koy: üstündeki <b>Kumanda Kolu</b> yazısı sana düz okunsun. Breadboard'a takılmaz.",
      "kontrol": "Kumanda kolu masada mı, yazısı sana düz okunuyor mu?" },
    { "ad": "I2C kablosu", "adim3": [], "xray": false,
      "neden": "Kart kolun sayısını bu tek kablodan okur: dört ince tel bir arada, tek tek kablo çekilmez.",
      "nereye": "<b>USB değil:</b> GÜÇ ışığının yanındaki küçük beyaz soket. Kablonun bir ucunu karttaki bu sokete, öbür ucunu kumanda kolunun <b>altındaki</b> sokete sonuna kadar it. Kolun soketi {kolSoketi}.",
      "kontrol": "İki fiş de soketin içine kadar girdi mi? Kablo gergin değil mi?" }
  ],
  "senYap": [
    { "id": "etiket",
      "gorev": "<code>Serial.print(\"Y Ekseni: \");</code> satırındaki etiketi kendine göre değiştir; sayıyı okuyan satıra dokunma. Karta yükle, Seri Monitör'e bak.",
      "ipucu": "Yalnız tırnak içindeki yazıyı değiştir. <code>print</code> satırı bitirmez, <code>println</code> bitirir: sayı hangi satırda kalmalı?",
      "tip": "gozlem", "secenekler": ["Sayı yine etiketin yanında", "Sayı alt satıra geçti"], "beklenen": 0 },
    { "id": "bekleme",
      "gorev": "<code>delay(100)</code> değerini önce büyüt, sonra küçült. Kolu benzer hızda oynatıp satırların yenilenmesini karşılaştır.",
      "ipucu": "Her tekrarın sonunda kart bu kadar milisaniye bekler. Bekleme büyüdükçe satırlar ne sıklıkta gelir?",
      "tip": "gozlem", "secenekler": ["Büyük beklemede izlemek kolaydı", "Küçük beklemede izlemek kolaydı"] },
    { "id": "xekseni",
      "gorev": "Y'yi okuyan satırın benzerini <code>xRead()</code> ile yazarak X değerini de oku ve ayrı bir <code>Serial.println</code> satırında göster. Hangi satır <strong>okuyor</strong>, hangisi <strong>yazıyor</strong>?",
      "ipucu": "<code>uint16_t yEkseni = KumandaKolu.yRead();</code> satırını kopyala; değişkenin adını ve <code>yRead</code>'i değiştir. Sonra onu yazan satırları ekle.",
      "tip": "yaptim", "etiket": "X'i de yazdırdım" }
  ],
  "yetiskinKarti": [
    "Kod derlenip yüklendi mi, yoksa kütüphane hatasında mı durdu?",
    "Seri Monitör'de <code>Y Ekseni:</code> etiketi var mı, hız 115200 mü?",
    "Kolu Y yönünde oynatınca sayı değişiyor mu? Değişmiyorsa I2C kablosunun kart ve kumanda kolu üzerindeki soketlere tam oturduğunu kontrol edin."
  ],
  "merakKosesi": {
    "baslik": "Merak Köşesi: Neden yalnız Y?",
    "sahne": [
      { "tip": "kod", "kod": "uint16_t yEkseni = KumandaKolu.yRead();", "vurgu": "yRead()", "ms": 3600,
        "yazi": "Bu ders yalnız Y eksenini okuyor: önce tek bir <strong>oku → yaz</strong> zinciri." },
      { "tip": "kod", "kod": "KumandaKolu.xRead()", "vurgu": "xRead()",
        "yazi": "Kumanda kolu X yönünü de okutabilir: SEN YAP'ta sen ekleyeceksin." },
      { "tip": "kod", "kod": "Serial.println(yEkseni);", "vurgu": "yEkseni",
        "yazi": "Kolu bırakıp birkaç kez ölç: sayı her seferinde tamamen aynı mı?" }
    ],
    "metin": "Kumanda kolunun kütüphanesi Y'nin yanında X'i (<code>xRead()</code>) ve kolun düğmesini de okuyabiliyor. Bu ders bilerek yalnız Y'yi seçti: önce <strong>bir değeri okumak → ekrana yazmak</strong> zincirini görmek için. X, SEN YAP'ta senin görevin. Bir deney: kolu ilk konumuna bırakıp birkaç kez yeniden ölç. Sayı her seferinde tamamen aynı mı? Gözlemini not et; kolun ortası ya da uçları için kesin bir sayı verilmiyor, sen bulacaksın."
  },
  "ctlLines": [
    { "code": "/* BU KOD NE YAPAR?", "desc": "Kodun en üstündeki not: kart okumaz, ne yaptığını bize anlatır." },
    { "code": "  Bu kod, kumanda kolunu (I2C adresi 0x1A) başlatır ve kolun Y eksenindeki değeri", "desc": "Kumanda kolu karta I2C kablosuyla bağlı; <code>0x1A</code> onun adresi." },
    { "code": "  her 100 ms'de bir okuyup Seri Monitör'e (115200) \"Y Ekseni: <değer>\" olarak yazar.", "desc": "Saniyede 10 kez okur ve ekrana yazar." },
    { "code": "*/", "desc": "Not burada biter." },
    { "code": "", "desc": "Boş satır; kodun okunabilirliği için boşluk bırakılır." },
    { "code": "// Ders 3.1'de buton yalnız basılı/basılı değil diyordu. Joystick'in Y ekseninde", "desc": "Buton iki durum bildiriyordu: basılı ya da değil." },
    { "code": "// kol hareket ettikçe değişen bir sayı okuruz. Bu kod, ışığı değiştirmez;", "desc": "Kumanda kolu hareketi değişen bir sayıyla bildirir. Bu derste LED kullanılmaz." },
    { "code": "// okuduğu sayıyı Seri Monitör'de görünür yapar.", "desc": "Sayıyı Ders 2.1'de tanıdığın Seri Monitör'de göreceksin." },
    { "code": "// Seri Monitör hızı karttaki Serial.begin(115200) ile aynı olmalıdır.", "desc": "İki taraftaki hız aynı değilse yazı anlamsız işaretlere döner." },
    { "code": "#include <Deneyap_KumandaKolu.h>", "desc": "<strong>Kara kutu:</strong> kumanda kolunun hazır komutlarını programa getirir; bu yüzden Adım 4'te kütüphaneyi kurdun. İçi ileride açılacak." },
    { "code": "", "desc": "Boş satır." },
    { "code": "Joystick KumandaKolu;", "desc": "<strong>Kara kutu:</strong> hazır joystick aracını <code>KumandaKolu</code> adıyla kullanmamızı sağlar; sınıf/nesne konusu ileride açılacak." },
    { "code": "", "desc": "Boş satır." },
    { "code": "void setup() {", "desc": "<code>setup()</code> başlangıçta bir kez çalışır. <strong>Kara kutu <code>void</code>:</strong> bu kod bölümünün sonunda değer döndürülmediğini belirtir; fonksiyon konusunda açılacak." },
    { "code": "  Serial.begin(115200);       // bilgisayara yazı göndermeyi başlat", "desc": "Kartın Seri Monitör'e yazı göndermesini başlatır; monitörün hızı da aynı olmalı." },
    { "code": "  KumandaKolu.begin(0x1A);    // kaynaktaki adresle joystick'i başlat", "desc": "<strong>Kara kutu:</strong> kumanda koluyla iletişimi <code>0x1A</code> adresiyle başlatır. I2C ileride açılacak." },
    { "code": "}", "desc": "<code>setup</code> bitti. Bu bölüm kart açılınca bir kez çalışır." },
    { "code": "", "desc": "Boş satır." },
    { "code": "void loop() {", "desc": "İçindeki komutlar <code>setup()</code> bittikten sonra sürekli tekrarlanır." },
    { "code": "  uint16_t yEkseni = KumandaKolu.yRead(); // o andaki Y değerini oku", "desc": "<strong>Kara kutu <code>yRead()</code>:</strong> Y yönünün o anki sayısını verir. <strong>Kara kutu <code>uint16_t</code>:</strong> bu sayıyı saklamak için seçilmiş tam sayı türü; veri türleri ileride açılacak. <code>yEkseni</code> sayıya verdiğimiz ad." },
    { "code": "  Serial.print(\"Y Ekseni: \");             // etiketi yaz, aynı satırda kal", "desc": "Önce açıklayıcı etiketi yazar; satırı bitirmez, böylece sayı hemen arkasına gelir." },
    { "code": "  Serial.println(yEkseni);               // sayıyı yaz, yeni satıra geç", "desc": "Okunan sayıyı yazar ve sonraki ölçüm için yeni satıra geçer." },
    { "code": "  delay(100);                            // ekrandaki satırlar arasına zaman koy", "desc": "Ölçümler arasına 100 milisaniye koyar; ekrandaki satırlar biraz daha izlenebilir olur." },
    { "code": "}", "desc": "<code>loop()</code> bitti, en başa döner: kolu yeniden oku." }
  ],
  "quizQuestions": [
    { "q": "Buton ile joystick arasındaki bu derste gördüğün fark nedir?",
      "options": ["İkisi de yalnız açık/kapalı bildirir", "Joystick hareketi değişen bir sayı olarak gözlenebilir", "Joystick yalnız LED yakar", "Buton Seri Monitör'ü açar"],
      "answer": "f3b5d477",
      "hint": "Ders 3.1'deki <code>digitalRead</code> sonucuyla <code>yRead()</code> sonucunu karşılaştır.",
      "ipucu": "Ders 3.1'deki <code>digitalRead</code> sonucuyla <code>yRead()</code> sonucunu karşılaştır." },
    { "q": "<code>yRead()</code> sonucu hangi değişkende saklanıyor?",
      "options": ["<code>KumandaKolu</code>", "<code>yEkseni</code>", "<code>Serial</code>", "<code>setup</code>"],
      "answer": "8fba029b",
      "hint": "Eşittir işaretinin solundaki ada bak.",
      "ipucu": "Eşittir işaretinin solundaki ada bak." },
    { "q": "<code>Serial.print</code> neden <code>Serial.println</code>'den önce geliyor?",
      "options": ["Etiketle değeri aynı satırda tutmak için", "LED'i yakmak için", "Joystick'e güç vermek için", "Kod yüklemek için"],
      "answer": "dcf3ba8c",
      "hint": "Ekranda <code>Y Ekseni:</code> ile sayının yerleşimine bak.",
      "ipucu": "Ekranda <code>Y Ekseni:</code> ile sayının yerleşimine bak." },
    { "q": "<code>Serial.begin(115200)</code> ile Seri Monitör'deki hız farklı olursa önce neyi kontrol edersin?",
      "options": ["Direnç rengini", "İki hızın eşleşmesini", "LED'in yönünü", "X eksenini"],
      "answer": "ec03610f",
      "hint": "Ders 2.1'de de aynı kural vardı.",
      "ipucu": "Ders 2.1'de de aynı kural vardı." },
    { "q": "Kumanda kolunun kütüphanesi X'i ve kolun düğmesini de okuyabilirken bu ders niçin yalnız Y'yi gösteriyor?",
      "options": ["Önce tek bir okuma ve yazma zincirini izleyebilmek için", "Modülde X yok diye", "Seri Monitör X yazamaz diye", "Buton kartı kapatır diye"],
      "answer": "d9c443c6",
      "hint": "Merak Köşesi'ne bak.",
      "ipucu": "Merak Köşesi'ne bak." },
    { "q": "<code>delay(100)</code> büyürse ekrandaki yeni ölçümlere ne olur?",
      "options": ["Daha seyrek gelirler", "LED parlaklaşır", "I2C adresi değişir", "Kartın pini değişir"],
      "answer": "d58a7989",
      "hint": "Her <code>loop()</code> tekrarı arasındaki beklemeyi düşün.",
      "ipucu": "Her <code>loop()</code> tekrarı arasındaki beklemeyi düşün." }
  ],
  "aiPrompts": [
    { "level": 1, "cat": "Kavramsal Anlama", "catColor": "green", "title": "İki Durumdan Sayıya",
      "prompt": "Sen sabırlı bir öğretmensin. Bağlam: Deneyap Mini v2'de butonun iki durumunu öğrendim; şimdi Deneyap Kumanda Kolu'nun Y değerini Seri Monitör'de 115200 hızında izliyorum. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. İki durum ile değişen sayı arasındaki farkı bulduracak bir soru sor; cevabı söyleme." },
    { "level": 1, "cat": "Kod Okuma", "catColor": "blue", "title": "Etiket ve Sayı",
      "prompt": "Sen öğrenme koçumsun. Bağlam: Deneyap Mini v2, seri hız 115200; kodum Serial.print ile etiket, Serial.println ile Y sayısını gösteriyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. İki yazma satırının sırası değişirse ekranda ne olacağını tahmin ettiren bir soru sor; cevabı verme." },
    { "level": 1, "cat": "Hata Giderme", "catColor": "blue", "title": "Hata Ayıklama",
      "prompt": "Sen hata ayıklama koçumsun. Bağlam: Deneyap Mini v2'de joystick Y değeri Seri Monitör'de görünmüyor; hız 115200. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Önce derleme, sonra yükleme, sonra ekrandaki belirtiyi ayıran soruları sırayla sor; cevabı verme." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "Kütüphane ve Joystick Aracı",
      "prompt": "Sen meraklı bir öğretmensin. Bağlam: Deneyap Mini v2'de Deneyap_KumandaKolu.h ve Joystick KumandaKolu yazıyorum. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Hazır araç ile o araca verdiğim adın işlerini ayırmamı sağlayan bir soru sor; cevabı söyleme, sınıf/nesne konusu ileride açılacak." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "begin(0x1A) ve yRead()",
      "prompt": "Sen meraklı bir öğretmensin. Bağlam: Deneyap Mini v2'de kumanda kolu begin(0x1A) ile başlatılıyor, yRead() Y değerini veriyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Başlatma ile tekrar tekrar okuma arasındaki farkı düşündüren bir soru sor; cevabı söyleme, I2C ileride açılacak." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "uint16_t ve void",
      "prompt": "Sen meraklı bir öğretmensin. Bağlam: Deneyap Mini v2 kodumda uint16_t yEkseni ve void loop() var. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Bir sayıyı saklamakla kod bölümünün sonunda değer döndürmek arasındaki farkı düşündüren bir soru sor; cevabı söyleme, veri türleri/fonksiyonlar ileride açılacak." }
  ]
};
