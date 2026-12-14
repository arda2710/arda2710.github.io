/* Ders 8.1 — Kumandayla İleri ve Geri.
   Kaynak: github.com/ozgur79/01_deneyapGiris_dk → dk0090_kumandaIleriGeri/ders.md + .ino
   (haritada portal_ders 8.1, ✅; Test-Gunlugu: "kod çalışıyor"). Modül 8'in ilk dersi.
   Başlangıç: Ders 7.1'in sonu. Masada kart breadboard'da eski LED devresiyle, motor sürücü, kumanda kolu,
   powerbank (güç fişi büyük olasılıkla powerbank'ta); motorlu araç gövdesi dar kutunun üstünde. Adım 3'ün ilk işi
   gücü kesmek (önce güç fişi, sonra bilgisayar kablosu) ve gövdeyi masaya indirmek; sonra kart, motor sürücü, kumanda
   kolu ve powerbank ARACA kurulur, araç en son yeniden kutuya konur (araç sahnesi: ders-arac.js + arac-sahne.js; adım
   kütüphanesi arac-sahneleri.js). Zincir
   kart → motor sürücü → kumanda kolu, iki I2C kablosu. Ders yalnız havada denenir: araç kutuda, kart bilgisayarda.
   Kod dk .ino'nun 1-6 ve 47-110. satırları; değişen dört satır: KAVRAM'daki kişi adı, maxHiz yorumu ve map'in
   iki ucu (765 ve 250: kolun ölçülen aralığı, Ortak 11-01 #42; yayın Özgür'ün yeniden testini bekler).
   Uyarlananlar .superpowers/sdd/2026-10-19-yeni-dersler-6-9/task-6-talimat-8-1.md §3 tablosunda.
   Kimlik (numara, modül, ad, rozet adı, anahtarlar, sıradaki ders) assets/js/dersler.js'te. */
window.LESSON_DATA_8_1 = {
  "ders": {
    "rozetAlt": "Deneyap Atölyem - Kumandayla İleri ve Geri dersini başarıyla tamamladın! Aracının tekerleklerini artık kumanda kolu yönetiyor.",
    "kutlamaAlt": "Ders 8.1 tamamlandı: kolu ittikçe tekerlekler döndü!",
    "//eklenti": "Robot dersi eklentisi (ders-arac.js): araç sahnesi, güç fişi beyanı, robot metinleri varsayılanı. Sayfada ders-sira.js'ten ÖNCE yüklenir.",
    "eklenti": "arac",
    "//aracSahne": "Adım 3 araç sahnesi (arac-sahne.js). Sahne verisi blender/arac-sahne.py'nin ürettiği arac-sahneleri.js'te: başlangıç durumu masa71 = Ders 7.1'in sonu (kart + breadboard + eski LED devresi, motor sürücü, kumanda kolu, powerbank masada; güç fişi powerbank'ta; motorlu gövde dar kutunun üstünde, motor kabloları masadaki sürücüye uzanır: 7.1'in SEN YAP'ı her görevi 'aracı kutuya koy … havada fişi tak' diye bitirir, sonda fişi çektiren adım yok). İlk adım (guc) önce güç fişini, sonra bilgisayar kablosunu çıkartır ve gövdeyi masaya indirir; parçalar araç masadayken takılır, araç son adımda yeniden kutuya konur. kurulacak: kütüphaneden bu dersin adımları, sırası kütüphanedeki gibi (talimat §4). wiringGuide aynı sırada ve aynı uzunlukta.",
    "aracSahne": "arac",
    "aracBaslangic": "masa71",
    "kurulacak": ["guc", "devre-sok", "kart-yeni", "bb-tabla", "surucu-v5", "kol", "powerbank", "motor-kablo", "guc-kablosu", "kutu"],
    "usbSonda": true,
    "//hizSiniri": "8.x'te en fazla %20 (test-ders-butunluk hizSiniri ile aynı; Koda Tıkla kadranı ve Adım 4 kadran çipi bunu işaretler). 70 hiç anılmaz.",
    "hizSiniri": 20,
    "//guvenlik": "Adım 5'in ilk işi: güç fişi beyanı (sessiz, tek düğme, yanında doğru-hâl görseli: şimdilik Ders 7.1'in powerbank yakın çekimi, araç sahnesi gelince onun kırpımı). Ortak 11-01 #41 (ters kutup koruması yok: bir büyük kırmızı telin VM'de olduğuna bakar) ve #28 (acil durumda güç fişi çekilir, bilgisayar kablosu yetmez) 7.1'in beyanıyla aynı. Beyan basılmadan Adım 6'ya geçilmez; basılınca İleri parlamaz (tekerleklere bakıp Evet/Hayır demek gerekir).",
    "guvenlik": [
      { "adim": 5, "id": "gucFisi", "baslik": "Güç fişini powerbank’a tak", "metin": "Araç kutunun üstünde, tekerlekler havada. Takmadan önce bir büyüğün, güç kablosunun kırmızı telinin VM vidasında olduğuna baksın: motor sürücüde ters bağlamaya karşı koruma yok. Sonra güç kablosunun büyük ucunu (güç fişi) iki dayanak piminin arasından powerbank’a tak; takarken öbür elinle powerbank’ı tut. Güç fişi powerbank’tayken tekerlekler her an dönebilir. Kolu bıraktığın hâlde tekerlekler dönüyorsa fişi hemen çek. Bir sorun olursa da fişi çek: bilgisayar kablosunu çekmek yetmez.", "gorsel": "assets/img/kart/powerbank-fis-takili.webp", "gorselAlt": "Güç fişi powerbank’ın ağzına takılı, powerbank’ın ışığı yanıyor.", "dugme": "Taktım", "kapi": "Önce güç fişini powerbank’a tak, sonra <strong>Taktım</strong>’a bas." }
    ],
    "yukleme": {
      "gorsel": "assets/img/kart/powerbank-fis-cikik.webp",
      "gorselAlt": "Güç fişi powerbank’ın dışında: kodu böyle yükle"
    },
    "kodNotu": "Yeni olanlar: kolun Y sayısı artık motorların hızını ve yönünü belirliyor. <code>map</code> sayıyı hıza çevirir, <code>constrain</code> hızı <code>maxHiz</code>'de keser.",
    "seriSahne": "seriSurus",
    "seriDogru": ["Y ekseni: {sayi} | Hiz: %{sayi}", "Y ekseni: {sayi} | Hiz: %{sayi}"],
    "//surusOrnekleri": "Adım 5 sahnesinin (seriSurus) örnek Y'leri, kolun GERÇEK aralığından (kol-paneli/eksen.md, orta güven: ortası ≈ 505-512, uçları ≈ 250-765; dışı yazılmaz). Hız sahnede DersModel.kolSurus(y, sabitler(ctlLines), kolAraligi(ctlLines)) ile hesaplanır (map uçları koddan: 765/250, Ortak 11-01 #42): 512 → 0, 530 → 0, 640 → 8, 760 → 19, 380 → 8, 260 → 19. Veride hız yazılmaz. tests/test-arac.mjs aralıkları ve sırayı denetler.",
    "surusOrnekleri": {
      "birak": 512,
      "olu": 530,
      "ileri": [640, 760],
      "geri": [380, 260]
    },
    "//hataSahneleri": "Sıra 7.1'in kalıbıyla (talimat §R6/6): baud (önek hk) → kol-i2c (hk2) → surucu-i2c (hk3) → guc-fisi (7.1'in powerbank kareleri; 4g gelince araç kırpımı). Robot teşhis sırası (plan §2.8: kol, sürücü, güç) korunur. İki I2C kartı 7.1'in i2c-surucu kalıbıyla biter: bilgisayar kablosu yeniden takılır, güç fişi EN SON, araç kutudayken, tekerlekler havadayken (Ortak 11-01 #28 'USB-A en son'; RK V6'nın 10-25 'önce güç fişi' gerekçesini ezer: talimat §R6/12). Motor sürücünün ön ağzı araçta parmağın girmediği yerde: o uç için yetişkin (talimat §11 w).",
    "hataSahneleri": [
      "baud",
      { "id": "kol-i2c", "tur": "mesaj", "check": "Kumanda kolunun kablosu: Seri Port Ekranı'nda <strong>Sistem hazir.</strong> mı yazıyor?", "fix": "Ekranda <code>Kumanda kolu bulunamadi</code> yazıyorsa kart kumanda kolunu bulamadı. Güç fişini çek, bilgisayar kablosunu karttan çıkar; kumanda kolunun kablosunun iki fişini de sonuna kadar it: biri motor sürücünün arka ağzında, öbürü kolun altında, sol yanda. Sonra bilgisayar kablosunu yeniden tak. Güç fişini en son, araç kutudayken, tekerlekler havadayken tak. Kolun altındaki fişe parmağın yetişmiyorsa aracı yanındaki bir yetişkine göster.", "yanlis": "Kumanda kolu bulunamadi", "dogru": ["Sistem hazir."] },
      { "id": "surucu-i2c", "tur": "mesaj", "check": "Motor sürücünün kablosu: Seri Port Ekranı'nda <strong>Sistem hazir.</strong> mı yazıyor?", "fix": "Ekranda <code>Motor surucuye I2C baglantisi basarisiz</code> yazıyorsa kart motor sürücüyü bulamadı. Güç fişini çek, bilgisayar kablosunu karttan çıkar; kart ile motor sürücü arasındaki kablonun <strong>karttaki</strong> fişini (GÜÇ ışığının yanındaki küçük beyaz soket) sonuna kadar it. Sonra bilgisayar kablosunu yeniden tak. Güç fişini en son, araç kutudayken, tekerlekler havadayken tak. Yine yazıyorsa kablonun öbür ucu gevşek olabilir; o uç motor sürücünün altında kalır, parmak girmez: aracı yanındaki bir yetişkine göster.", "yanlis": "Motor surucuye I2C baglantisi basarisiz", "dogru": ["Sistem hazir."] },
      { "id": "guc-fisi", "tur": "foto", "check": "Güç fişi powerbank'ta mı?", "fix": "Kart bilgisayardan, motorlar powerbank'tan güç alır: güç fişi takılı değilse ya da powerbank kapalıysa tekerlekler dönmez. Araç kutuda, tekerlekler havadayken fişi iki dayanak piminin arasından powerbank'a tak. Işık yine yanmıyorsa powerbank kendini kapatmış ya da boşalmış olabilir: düğmesine bas. Düğmeye ulaşamıyorsan ya da şarj etmen gerekiyorsa önce fişi çek, aracı masaya indir; iki dayanak pimini önden çek, powerbank'ı öne doğru kaydırıp çıkar. Bitince önden sonuna kadar geri sür, iki dayanak pimini yeniden tak; aracı kutuya koy, fişi tekerlekler havadayken tak.", "dogru": "../kart/powerbank-fis-takili.webp", "yanlis": "../kart/powerbank-fis-cikik.webp", "isaret": { "yanlis": [0.4768, 0.444], "dogru": [0.4829, 0.4496] } }
    ],
    "metinler": {
      "yardimBaslik": "Tekerlekler kolu dinlemiyor",
      "senYapNotu": "Her görevde: güç fişini çek → kodu değiştir → <strong>Yükle</strong> → araç kutuda, tekerlekler havadayken fişi tak → kolu it, tekerleklere ve Seri Monitör'e bak.",
      "gucYok": "Son iş: ince fişli bilgisayar kablosunu kartın ağzına tak (aşağıdaki kutu). Güç fişini takma: onu Adım 5'te takacaksın.",
      "devreTamam": "Aracın kuruldu!",
      "mucitFoto": "Kurduğun aracın tekerleklerini kumanda koluyla döndürürken bir fotoğrafını çek; rozetinin yanında dursun."
    },
    "pinBaslik": "Kartın USB-C ağzını ve I2C soketini bulamıyor musun?",
    "pinAciklama": "Kartı yeniden takarken pin diyagramına bak: <strong>USB-C</strong> ağzı kartın kısa kenarında, <strong>I2C Konnektörü</strong> onun hemen yanında, GÜÇ ışığının yanındaki küçük beyaz soket. Pinler breadboard'da aynı satırlarda kalsın; USB-C ağzının tarafında breadboard'un ucunda tek boş sütun kalsın.",
    "kurKapisi": "Aracını kur: <strong>Hadi kuralım</strong>'a bas, her adımda kendi masanda aynısını yap. Bilgisayar kablosunu en son takacaksın.",
    "bosBaslik": "Ders 7.1'in düzeni masada. Şimdi kartı, motor sürücüyü, kumanda kolunu ve powerbank'ı araca kuracağız.",
    "bosIpucu": "▶ <strong>Hadi kuralım</strong>’a bas: önce gücü kesip aracı masaya indireceksin, sonra parçaları sırayla araca kuracaksın. Aracı en son yine kutuya koyacaksın.",
    "bosNot": " Güç fişi powerbank'taysa ilk adımda çekeceksin; Adım 5'e kadar takma.",
    "bitisKontrol": "Kartında Ders 7.1'in kodu duruyor: güç fişini takarsan tekerlekler kendi kendine ileri geri döner. Yeni kodu bir sonraki adımda yükleyeceksin; güç fişini Adım 5'e kadar takma."
  },
  "materials": {
    "icon": "icon-box",
    "items": ["Ders 7.1'in düzeni: kart breadboard'da, motor sürücü I2C kablosuyla karta bağlı, motor kabloları ve güç kablosu sürücüde", "Motorlu LEGO araç gövdesi (kutunun üstünde)", "Deneyap Kumanda Kolu (kendi I2C kablosuyla)", "5 V, USB-A çıkışlı, düşük akımda kendini kapatmayan powerbank; boy 142–161 mm, en ≤ 72 mm, kalınlık 12–24 mm (örnek: Power Way QC10)", "İnce fişli Type-C kablo (araçtaki kartı programlamak için)", "Küçük düz tornavida (ucu yaklaşık 2–2,5 mm) ve tekerlekleri havada tutacak dar bir kutu"],
    "note": "Bu derste parçalar masadan <strong>aracın üstüne</strong> geçecek. Breadboard'daki eski LED devresini söküp yalnız kartı bırakacaksın; LED, dirençler, buton ve kablolar bir kenarda dursun. Güç fişi powerbank'taysa çek; Adım 5'e kadar takma.",
    "readyMessage": "Harika! Malzemelerin hazır."
  },
  "helpPrompt": "Deneyap Mini v2 kartım, motor sürücü ve kumanda kolu aracımın üstünde; zincir kart → motor sürücü → kumanda kolu, iki I2C kablosuyla. İki motor sürücünün motor çıkışlarında. Sürücünün VM/GND girişinde 5 V powerbank'tan gelen güç kablosunun iki telli ucu var; USB-A fişi powerbank'a takılınca motorlar güç alır. Kart bilgisayara ince fişli Type-C kabloyla bağlı (fişi en çok 10 mm geniş, 22 mm boy). Araç kutunun üstünde, tekerlekler havada. Kodda yRead() ile Y okunuyor; Y 540'tan büyükse map ve constrain ile hız 0-maxHiz (20), yon = 1; 480'den küçükse yon = 0; arası ölü bölge, hız 0; MotorDrive(MOTOR1, hiz, yon) ve MotorDrive(MOTOR2, hiz, 1 - yon); Seri Monitör 115200'de Y ve hızı yazıyor. Ama beklediğim gibi olmuyor. Bana yardım et ama hepsini birden anlatma: her seferinde TEK bir soru sor, cevabımı bekle. Bana pin numarası ya da bağlantı tarifi verme; maxHiz'i 20'nin üstüne çıkarmayı önerme. Kontrol edilecekler: derlenmiyorsa kütüphane; 'Kumanda kolu bulunamadi' ya da 'Motor surucuye I2C baglantisi basarisiz' yazıyorsa ilgili I2C kablosu; Hiz hep %0 ise ölü bölge; Hiz artıyor ama tekerlek dönmüyorsa güç fişi, powerbank'ın kendini kapatması, VM/GND vidaları; ileri itince tekerlekler geri dönüyorsa yon = 1 ve yon = 0 atamaları yer değişir; tekerlekler zıt dönüyorsa MOTOR2'de 1 - yon yerine yon. Kolun kablosu çıkarsa kod kolu 0 okuyup tekerlekleri geri döndürebilir: önce güç fişini çekmemi söyle. Kısa cümlelerle, yaşıma uygun, sabırla anlat.",
  "ledCheck": {
    "question": "Kolu bırakınca tekerlekler duruyor; ileri itince ikisi de paneldeki gibi aracı öne itecek yönde dönüyor mu?",
    "yesLabel": "Evet, doğru yönde dönüyor!",
    "noLabel": "Hayır, olmadı",
    "successText": "<strong>Harika!</strong> Tekerlekleri artık kumanda kolu yönetiyor. Kolu ne kadar itersen <strong>Hiz</strong> o kadar büyüyor mu, geri itince tekerlekler ters dönüyor mu? Bitince kolu bırak ve güç fişini powerbank'tan çek: çekerken başparmağınla ön çerçevenin üst çubuğunu arkaya bastır. Sonra İleri'ye bas ve kodu keşfet.",
    "fixesIntro": "<strong>Olur böyle, hiç sorun değil.</strong> Bir kabloya ya da vidaya dokunmadan ve kodu yeniden yüklemeden önce güç fişini powerbank'tan çek; denemek için araç kutudayken, tekerlekler havadayken yeniden tak. Şimdi Seri Monitör'de ne yazdığına bak, sonra sırayla:",
    "fixes": [
      { "icon": "wrench", "title": "Kod derlenmedi mi (kırmızı hata yazısı)?", "text": "Kütüphanelerden biri bu bilgisayarda kurulu değil: Ders 7.1'deki gibi <strong>Deneyap Cift Kanalli Motor Surucu</strong>'yu, Ders 6.1'deki gibi <strong>Deneyap Kumanda Kolu</strong>'nu <strong>Kütüphane Yöneticisi</strong>'nden kur, sonra kodu yeniden yükle." },
      { "icon": "search", "title": "Seri Monitör <code>Sistem hazir.</code> yerine başka bir şey mi yazıyor?", "text": "Yukarıdaki kumanda kolu ve motor sürücü kartlarına bak: <code>Kumanda kolu bulunamadi</code> kolun kablosu, <code>Motor surucuye I2C baglantisi basarisiz</code> kartla motor sürücü arasındaki kablo demek. İki modül aynı hattı paylaşır ama ayrı adreslerle konuşur." },
      { "icon": "search", "title": "Tekerlekler hiç dönmüyor, Seri Monitör <code>Hiz: %0</code> mı gösteriyor?", "text": "Kolu, Y sayısı 540'ı geçecek ya da 480'in altına inecek kadar it. Arası <strong>ölü bölge</strong>: orada hız 0 olur, bu normal." },
      { "icon": "plug", "title": "Y değişiyor, <code>Hiz</code> artıyor ama tekerlekler dönmüyor mu?", "text": "Güç fişi powerbank'ta mı, powerbank'ın ışığı yanıyor mu? Fiş çıkıksa araç kutudayken, tekerlekler havadayken tak. Motorlar dururken bazı powerbank'lar kendini kapatır: düğmesine bas. Düğmeye ulaşamıyorsan ya da powerbank boşsa (şarj için de çıkarman gerekir): önce güç fişini çek, aracı masaya indir; iki dayanak pimini önden çek, powerbank'ı öne doğru kaydırıp çıkar. Düğmesine bas ya da şarj et; sonra önden sonuna kadar geri sür, iki dayanak pimini yeniden tak. Aracı kutuya koy, fişi tekerlekler havadayken tak. Tekerlekler yine dönmüyorsa fişi çekip motor sürücünün VM ve GND vidalarının sıkı olduğuna bak." },
      { "icon": "wrench", "title": "<code>HATA!</code> satırı mı çıkıyor?", "text": "Motor sürücü motorlarda bir sorun bildiriyor. Güç fişini çek; motor kablolarının sürücüdeki vidalarının sıkı olduğuna ve jumper'ların motor kablolarına tam girdiğine bak, powerbank'ın dolu olduğunu kontrol et." },
      { "icon": "wrench", "title": "Kolu ileri itince tekerlekler aracı geriye mi itiyor?", "text": "Kablolara dokunma. Kodda <code>yon = 1;</code> ile <code>yon = 0;</code> atamalarını yer değiştir: ileri bloğundaki 1'i 0, geri bloğundaki 0'ı 1 yap. Güç fişini çek, yükle, tekerlekler havadayken fişi tak ve yeniden dene." },
      { "icon": "wrench", "title": "Kolu itince tekerlekler zıt yönlere mi dönüyor?", "text": "Motorlardan biri öbürüne göre ters dönüyor. Kodda <code>MOTOR2</code> satırındaki <code>1 - yon</code> yerine <code>yon</code> yazmayı dene. Güç fişini çek, yükle, tekerlekler havadayken fişi tak ve yeniden dene." },
      { "icon": "wrench", "title": "Kod yüklenmiyor mu?", "text": "Üstteki kart kutusunda <strong>Deneyap Mini v2</strong>, alttaki çubukta bir <strong>COM</strong> portu yazıyor mu? Kablon veri aktaran bir kablo mu, fişi kartın ağzına tam giriyor mu?" }
    ]
  },
  "quizCelebrateSub": "6 sorunun hepsini doğru bildin. Rozetin çok yakın!",
  "stepsData": [
    { "title": "Adım 1: Hedefi Gör", "desc": "Ders 7.1'de motorlar kodda yazılı sabit bir hızla döndü. Bu derste aracını kuracaksın ve tekerlekleri <strong>kumanda koluyla</strong> sen yöneteceksin: kolu ittiğin kadar hızlanacak, bırakınca duracak, öbür yöne itince ters dönecek. <strong>Güvenlik:</strong> araç en fazla <strong>%20</strong> hızla gider. Bunu <code>maxHiz</code> satırından değiştirebilirsin ama 20'nin üstüne çıkma." },
    { "title": "Adım 2: Malzemeleri Topla", "desc": "Ders 7.1'deki her şey ve <strong>kumanda kolu</strong>. Kartı araçtayken programlamak için <strong>ince fişli</strong> bir Type-C kablo gerekecek. Hazırsan 'Malzemeleri Hazırladım!' butonuna bas." },
    { "title": "Adım 3: Aracı Kur", "desc": "<strong>Hadi kuralım</strong>'a bas: kart, motor sürücü, kumanda kolu ve powerbank araca geçecek. Güç fişini takma; bilgisayar kablosunu en son takacaksın.", "//aiHelp": "Ekranda GÖRÜNMEZ: yalnız site içi AI yardımcısına giden adım notu (tools/ai-promptlar.mjs → sunucu). Türün genel 'devre' cümlesi her parça için “Taktım” der; bu derste düğmeler adıma göre değişir, sonuncusu “Koydum”. Boy bütçesi: sunucunun bu adımdaki ilk mesajı ≤ 1300 karakter (mesajlar_test.ts). Metin Arda onayına bağlı.", "aiHelp": "Rehberin düğmesi adıma göre “Çıkardım”, “Taktım” ya da “Koydum”; sonuncusu aracı kutuya koyunca “Koydum”. Güç fişini bu adımda takmıyorum." },
    { "title": "Adım 4: Kodu Yükle", "desc": "Kütüphaneleri Ders 6.1 ve 7.1'de kurdun, yeniden kurman gerekmez. Güç fişi powerbank'ın dışındayken kodu kopyala, Arduino IDE'de karta yükle." },
    { "title": "Adım 5: Kolu İt, Tekerleklere Bak", "desc": "Önce güç fişini powerbank'a tak. Seri Port Ekranı'nı aç (hız 115200). Kolu bırakılmış hâlde izle, sonra yavaşça ileri it, bırak ve geri it. Bir elinle kolu iterken öbür elinle aracı tut. Tekerleklere ve <strong>Hiz</strong> sayısına bak." },
    { "title": "Adım 6: Kodu Keşfet", "desc": "<code>if</code> Y'nin hangi eşiği geçtiğine bakar, <code>map</code> sayıyı hıza çevirir, <code>constrain</code> hızı <code>maxHiz</code>'de keser, <code>MotorDrive</code> iki motoru sürer. Koda satır satır tıklayarak gör." },
    { "title": "Adım 7: Sen Yap", "desc": "Şimdi kodu sen değiştireceksin. Üç görev var; her birinde güç fişini çek, kodu değiştir ve yükle, sonra tekerlekler havadayken fişi tak ve kolu it." },
    { "title": "Adım 8: Sınavı Geç", "desc": "6 soru. Dersi tamamlamak için hepsini doğru bilmen gerekiyor; yanlış cevapta tekrar deneyebilirsin." },
    { "title": "Adım 9: Rozetini Al", "desc": "Tebrikler! Ders 8.1'i tamamladın. Merak ettiklerini <strong>AI Yoldaşına Sor</strong> butonuyla düşünerek keşfedebilirsin." }
  ],
  "wiringSteps": ["Güç fişini, sonra bilgisayar kablosunu çıkar.", "Eski devreyi sök, kart kalsın.", "Kartı yeniden tak.", "Breadboard'u tablaya oturt.", "Sürücüyü orta taşıyıcıya bastır.", "Kolu bağla, arka taşıyıcıya bastır.", "Powerbank'ı önden sür, pimle.", "Motor kablolarını yatır.", "Güç kablosunu yatır, fişi takma.", "Aracı kutuya koy."],
  "//wiringGuide": "Sıra arac-sahneleri.js adım kütüphanesiyle aynı (kurulacak): guc (Çıkardım, usb:false), devre-sok (Çıkardım), kart-yeni (Taktım), bb-tabla (Koydum), surucu-v5 (Taktım), kol (Taktım), powerbank (Koydum), motor-kablo (Koydum), guc-kablosu (Koydum), kutu (Koydum). Yön sözleri: ön = sarhoş tekerleklerin olduğu uç; sol/sağ aracın ARKASINDA durup öne bakana göre (KILAVUZ 'Yön sözcükleri': sol = V yanı, sağ = I yanı).",
  "wiringGuide": [
    { "ad": "Güç", "adim3": ["usb"], "xray": false, "neden": "Parçaları taşırken motorlar dönmesin, kart çalışmasın: önce gücü kes.", "nereye": "Güç fişi powerbank'taysa önce onu çek: fişin kendisinden tut, düz çek (kablodan çekme). Sonra bilgisayar kablosunun <b>karttaki</b> ucunu çıkar. Araç kutunun üstündeyse iki elle alttan kaldırıp masaya, tekerleklerinin üstüne indir (motor kabloları gergin olmasın): parçaları masada takacaksın.", "kontrol": "Güç fişi powerbank'ın dışında mı? Kartın <b>GÜÇ</b> ışığı söndü mü? Araç masada, tekerleklerinin üstünde mi?" },
    { "ad": "Eski devre", "adim3": ["led", "direnc", "jumper"], "xray": false, "neden": "Araçta breadboard'da yalnız kart duracak: LED devresi bu derste ve sonrakilerde kullanılmıyor.", "nereye": "Breadboard'daki LED'i, dirençleri, butonu ve jumper kabloları çıkar, bir kenara koy. Kart ve ona takılı I2C kablosu yerinde kalsın.", "kontrol": "Breadboard'da kartın dışında hiçbir parça kaldı mı?" },
    { "ad": "Kart", "adim3": ["kart", "breadboard"], "xray": false, "neden": "Araçta kartla motor sürücü arasındaki kablo kısa: kart breadboard'un USB-C tarafındaki ucuna yakın durmalı.", "nereye": "Kartı breadboard'dan çıkar. Pinleri <b>aynı satırlara</b> girecek, <b>USB-C ağzının</b> tarafında breadboard'un ucunda <b>tek boş sütun</b> kalacak şekilde yeniden bastır.", "kontrol": "USB-C ağzının tarafında kartın en yakın pini ile breadboard'un ucu arasında tek boş sütun mu var?" },
    { "ad": "Breadboard", "adim3": ["breadboard"], "xray": false, "neden": "Breadboard'un araçtaki yeri üst katın önündeki tabla.", "nereye": "Breadboard'u kartla birlikte tablanın üstüne, aracın önüne doğru oturt; kartın USB-C ağzı aracın <b>arkasına</b> (motorlara) baksın. Motor sürücü kablosuyla karta bağlı: onu da yanında taşı, şimdilik üst katın arkasına bırak.", "kontrol": "Breadboard tablada düz ve sallanmadan duruyor mu? USB-C ağzı arkaya mı bakıyor?" },
    { "ad": "Motor sürücü", "adim3": [], "xray": false, "neden": "Motor sürücü üst kattaki orta taşıyıcıya, breadboard'un hemen arkasına oturur.", "nereye": "Önce motor sürücüyle kart arasındaki kablonun <b>sürücüdeki</b> fişini sonuna kadar it: sürücü oturunca o ağız altta kalır, parmak girmez. Sonra motor sürücüyü orta taşıyıcıya bastır: kırmızı-siyah güç vidaları <b>öne</b>, aracın arkasından bakınca <b>sol</b> köşeye baksın; motor vidaları arkada kalır. Bastırırken öbür elinle üst katı aracın altından, powerbank'ın gireceği boşluktan tut.", "kontrol": "Motor sürücü sonuna kadar oturdu mu? Kartla arasındaki kablo gergin değil mi?" },
    { "ad": "Kumanda kolu", "adim3": [], "xray": false, "neden": "Bu dersten sonra kumanda kolu araçta kalır, araç onunla sürülür. Kart → motor sürücü → kumanda kolu: iki kablo aynı hattı paylaşır.", "nereye": "Kolun kablosunun boş ucunu motor sürücünün <b>arka ağzına</b> tak. Sonra kolu, I2C ağzı motor sürücünün arka ağzıyla aynı yana (aracın arkasından bakınca <b>sola</b>) bakacak şekilde arka taşıyıcıya bastır; öbür elinle üst katı alttan tut. Kısa kablo sol yanda, iki modülün arasında dışa doğru küçük bir kavis yapsın.", "kontrol": "Kolu her yöne oynat: kabloya değiyor mu? Kablo gergin değil mi?" },
    { "ad": "Powerbank", "adim3": [], "xray": false, "neden": "Powerbank iki katın arasındaki boşluğa önden girer; yükü taşımaz, yalnız durur.", "nereye": "Powerbank'ı portları <b>önde</b> tut; güç fişinin gireceği USB ağzı aracın <b>sol</b> yanına yakın olsun. Aracın <b>önünden</b> iki katın arasına sonuna kadar sür. Sonra iki dayanak pimini powerbank'ın önündeki deliklere sonuna kadar it.", "kontrol": "İki dayanak pimi de yerinde mi? Powerbank öne kaymıyor, yana oynamıyor mu? Portlar önde, pimlerin arasında mı?" },
    { "ad": "Motor kabloları", "adim3": ["jumper"], "xray": false, "neden": "Kablolar bağsız durur: tekere, yere ve motora değmemeli.", "nereye": "Vidalardan çıkarma, yalnız yolunu değiştir: iki motor kablosu motorların iç yüzünden yukarı çıksın, üst katta motor sürücü ile kumanda kolunun <b>arasındaki</b> boşluktan geçip vidalara arkadan girsin. Fazlası o boşlukta gevşek dursun.", "kontrol": "Tekerlekleri elle çevir: hiçbir kablo tekere değmiyor mu?" },
    { "ad": "Güç kablosu", "adim3": [], "xray": false, "neden": "Güç kablosunun iki telli ucu sürücüde kalır; güç fişi Adım 5'e kadar takılmaz.", "nereye": "Kabloyu aracın <b>sol</b> yanı boyunca öne yatır. Güç fişini (büyük uç) powerbank'ın önünde, iki dayanak piminin arasında boşta bırak: powerbank'a <b>takma</b>.", "kontrol": "Kırmızı tel VM'de, öbürü GND'de sıkı mı? Güç fişi powerbank'ın dışında mı?" },
    { "ad": "Kutu", "adim3": [], "xray": false, "neden": "Ders boyunca araç kutunun üstünde kalır: tekerlekler havada dönerken araç bir yere gitmez.", "nereye": "Aracı iki elle alttan kaldır: bir el öndeki alt çerçevenin, öbürü arkadaki alt çerçevenin altında (kumanda kolundan, tabladan, kablodan tutma). Dar kutunun üstüne koy: kutu tekerleklerin arasına girsin, tekerlekler kutuya değmesin.", "kontrol": "İki tahrik tekerleği de havada, kutuya ve masaya değmiyor mu? Araç kutuda kaymadan duruyor mu?" }
  ],
  "senYap": [
    { "id": "esik", "gorev": "<code>ileriEsik</code>/<code>geriEsik</code> değerlerini (540/480) birlikte değiştir; önce ölü bölgenin nasıl değişeceğini tahmin et, sonra kolu iterek gözlemle.", "ipucu": "İki eşiği birbirinden uzaklaştırırsan aradaki ölü bölge ne olur? <code>ileriEsik</code>'i Ders 6.1'de kolu sonuna kadar itince gördüğün en büyük sayıdan küçük, <code>geriEsik</code>'i en küçük sayıdan büyük seç; yoksa tekerlekler o yönde hiç dönmez. Ölü bölgeyi çok daraltırsan kol bırakılınca da tekerlekler kıpırdayabilir: o zaman güç fişini çek.", "tip": "gozlem", "secenekler": ["Ölü bölge büyüdü", "Ölü bölge küçüldü"] },
    { "id": "maxhiz", "gorev": "<code>maxHiz</code>'i 10 yap, yükle, kolu sonuna kadar it ve Seri Monitör'deki <code>Hiz: %</code> değerine bak. <code>maxHiz</code>'i 20'nin üstüne çıkarma: bu güvenlik sınırıdır.", "soru": "Bu kodda <code>Hiz: %</code> en fazla kaç olabilir?", "tip": "sayi", "cevap": 10, "ipucu": "Seri Monitör'deki sayı kolu ne kadar ittiğine bağlı. Kodda hızın üst sınırını hangi satır koyuyor? <code>constrain(hiz, 0, maxHiz)</code> satırına ve <code>maxHiz</code>'in yeni değerine bak. <code>maxHiz</code>'i 20'nin üstüne çıkarma.", "dogru": "Evet, <strong>10</strong>: <code>constrain(hiz, 0, maxHiz)</code> hızı <code>maxHiz</code>'de keser. Ekranda 10'dan küçük bir sayı gördüysen kolu sonuna kadar itmemiş olabilirsin ya da kolunun ucu 765'e varmıyor olabilir: kod en üst hıza Y 765'te ulaşır." },
    { "id": "gecikme", "gorev": "<code>delay(20)</code> süresini büyüt. Kolu hızlıca ileri-geri oynattığında motorların tepkisi ile ekrandaki sayıların güncellenme hızı arasındaki ilişkiyi kendi cümlenle anlat.", "ipucu": "Kart her turda önce kolu okur, sonra motorları sürer, en sonda bekler. Bekleme uzarsa kolu itmenle tekerleklerin tepki vermesi arasında ne olur? Tekerlekler havadayken dene.", "tip": "yaptim", "etiket": "Denedim" }
  ],
  "yetiskinKarti": ["Kod yüklenirken güç fişi powerbank'ta değil miydi, tekerlekler havada mıydı?", "Kol bırakılmışken motorlar duruyor mu, Seri Monitör <code>Hiz: %0</code> mı gösteriyor?", "Kolu ileri/geri ittiğinizde Y değeri ve hız birlikte, tutarlı biçimde mi değişiyor?", "Bir I2C kablosu çıkarsa tekerlekler kendiliğinden geri dönebilir: önce güç fişini çekeceğini, sonra Seri Monitör'deki yazıya bakacağını biliyor mu?"],
  "merakKosesi": {
    "baslik": "Merak Köşesi: Neden ölü bölge?",
    "sahne": [
      { "tip": "bolge", "ad": "yEkseni", "alt": 480, "ust": 540, "altAd": "geriEsik", "ustAd": "ileriEsik", "ms": 3600, "yazi": "Kol bırakılınca sayı bir noktada durmaz, biraz titrer. 480 ile 540 arası <strong>ölü bölge</strong>: orada hız 0." },
      { "tip": "kod", "kod": "if (yEkseni > ileriEsik) {", "vurgu": "ileriEsik", "yazi": "Ölü bölge olmasaydı titreyen sayı eşiği aşar, tekerlekler kendi kendine kıpırdardı." },
      { "tip": "kod", "kod": "hiz = map(yEkseni, ileriEsik, 765, 0, maxHiz);", "vurgu": "765", "yazi": "Tekerlekler havadayken kolu sonuna kadar it: hız %20'ye ulaşıyor mu?" }
    ],
    "metin": "Ölü bölge olmasaydı kol tam ortadayken bile okunan sayı 540'ın hafifçe üstüne ya da 480'in hafifçe altına düşebilir, motorlar istemeden dönebilirdi. 480–540 aralığı bu titremeyi yutan bir tampon bölgedir. Ders 6.2'deki <code>if (ileri &lt; 10) { ileri = 0; }</code> satırı da benzer bir işe yarıyordu: küçük, gürültülü değerleri sıfıra çekmek. Bir deney (araç kutuda, tekerlekler havadayken): kolu sonuna kadar it. <code>Hiz: %</code> 20'ye çıkıyor mu? Gözlemini not et."
  },
  "ctlLines": [
    { "code": "/* BU KOD NE YAPAR?", "desc": "Kodun en üstündeki not: kart okumaz, ne yaptığını bize anlatır." },
    { "code": "  Bu kod, kumanda kolunun (0x1A) Y değerine göre motor sürücüdeki (0x16) iki motoru sürer:", "desc": "Kumanda kolu (<code>0x1A</code>) ve motor sürücü (<code>0x16</code>) aynı I2C hattında; kod kolun Y sayısına göre iki motoru sürer." },
    { "code": "  Y 540'ın üstündeyse ileri, 480'in altındaysa geri, arası ölü bölgedir ve motorlar durur.", "desc": "540'ın üstü ileri, 480'in altı geri; arası <strong>ölü bölge</strong>: motorlar durur." },
    { "code": "  Hız kolun itilme miktarıyla 0-%20 arasında artar; Y ve hız Seri Monitör'e (115200) yazılır.", "desc": "Kolu ne kadar itersen hız o kadar artar, en fazla %20. Y ve hız Seri Monitör'de görünür." },
    { "code": "*/", "desc": "Not burada biter." },
    { "code": "", "desc": "Boş satır; kodun okunabilirliği için boşluk bırakılır." },
    { "code": "// Akış: joystick'i oku -> eşiklere göre yön belirle -> aralığı hıza çevir ->", "desc": "Kodun akışı yedi parça: <strong>oku → yön belirle → hıza çevir</strong> …" },
    { "code": "// hızı sınırla -> motorlara uygula -> hatayı kontrol et -> ekrana yaz.", "desc": "… <strong>→ sınırla → motorlara uygula → hatayı kontrol et → ekrana yaz</strong>." },
    { "code": "// 540/480 eşikleri ve ölü bölge kaynak kodun davranışıdır. maxHiz ve map'in", "desc": "540 ve 480 eşikleri ile aradaki ölü bölge kodun kendi davranışı." },
    { "code": "// hedef aralığı (0-maxHiz) ise kaynaktan bilinçli bir sapmadır: çocuk", "desc": "Hızın 0–<code>maxHiz</code> arasında kalması ise bilerek seçildi …" },
    { "code": "// güvenliği için hız %20 ile sınırlandı.", "desc": "… senin güvenliğin için: araç en fazla %20 hızla gider." },
    { "code": "#include <Deneyap_CiftKanalliMotorSurucu.h>", "desc": "<strong>Kara kutu:</strong> motor sürücünün hazır komutlarını programa getirir; kütüphaneyi Ders 7.1'de kurdun." },
    { "code": "#include <Deneyap_KumandaKolu.h>", "desc": "<strong>Kara kutu:</strong> kumanda kolunun hazır komutlarını getirir; kütüphaneyi Ders 6.1'de kurdun." },
    { "code": "", "desc": "Boş satır." },
    { "code": "DualMotorDriver MotorSurucu;", "desc": "<strong>Kara kutu:</strong> hazır motor sürücü aracını <code>MotorSurucu</code> adıyla kullanmamızı sağlar; sınıf/nesne ileride açılacak." },
    { "code": "Joystick KumandaKolu;", "desc": "<strong>Kara kutu:</strong> hazır kumanda kolu aracını <code>KumandaKolu</code> adıyla kullanmamızı sağlar." },
    { "code": "", "desc": "Boş satır." },
    { "code": "const uint16_t ileriEsik = 540;", "desc": "<code>ileriEsik</code>: Y bu sayıyı geçerse tekerlekler ileri döner. <strong>Kara kutu <code>uint16_t</code>:</strong> sayıyı saklayan tür; veri türleri ileride açılacak." },
    { "code": "const uint16_t geriEsik  = 480;", "desc": "<code>geriEsik</code>: Y bu sayının altına inerse tekerlekler geri döner. İki eşiğin arası <strong>ölü bölge</strong>." },
    { "code": "const int maxHiz = 20;  // guvenlik siniri: 20'nin ustune cikma", "desc": "Ders 7.1'deki sabit hızın burada <strong>üst sınıra</strong> dönüşmüş hâli: araç en fazla %20 hızla gider. Güvenlik sınırı: denemede ileri-geri geçişler sertti, araç elden fırlayıp masadan düşebilirdi. 20'nin üstüne çıkma." },
    { "code": "", "desc": "Boş satır." },
    { "code": "void setup() {", "desc": "<code>setup()</code> başlangıçta bir kez çalışır. <strong>Kara kutu <code>void</code>:</strong> bölüm sonunda değer döndürülmez; fonksiyonlarda açılacak." },
    { "code": "  Serial.begin(115200);", "desc": "Seri Monitör'e yazmayı başlatır; monitör de bu hızda olmalı." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  if (!MotorSurucu.begin(0x16)) {", "desc": "<strong>Kara kutu:</strong> motor sürücüyü <code>0x16</code> adresiyle başlatır. Kumanda kolu ve motor sürücü aynı I2C hattını paylaşır; ikisi de kendi adresiyle başlatılır, hattı bölüşmek için ek bir ayar gerekmez. Başaramazsa { } içi çalışır." },
    { "code": "    Serial.println(\"Motor surucuye I2C baglantisi basarisiz\");", "desc": "Motor sürücüyle bağlantı kurulamazsa ekrana bu yazılır." },
    { "code": "    while (1) delay(100);", "desc": "Kod burada sonsuza dek bekler: sonraki satırlara geçmez, motorlar dönmez." },
    { "code": "  }", "desc": "Kontrol bloğu biter." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  if (!KumandaKolu.begin(0x1A)) {", "desc": "<strong>Kara kutu:</strong> kumanda kolunu <code>0x1A</code> adresiyle başlatır; motor sürücüyle aynı hatta, kendi adresiyle konuşur. Başaramazsa { } içi çalışır." },
    { "code": "    Serial.println(\"Kumanda kolu bulunamadi\");", "desc": "Kumanda koluyla bağlantı kurulamazsa ekrana bu yazılır." },
    { "code": "    while (1) delay(100);", "desc": "Yine sonsuza dek bekler." },
    { "code": "  }", "desc": "Kontrol bloğu biter." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  Serial.println(\"Sistem hazir.\");", "desc": "İki modül de bulunduysa ekrana <strong>Sistem hazir.</strong> yazılır." },
    { "code": "}", "desc": "<code>setup</code> bitti. Bu bölüm kart açılınca bir kez çalışır." },
    { "code": "", "desc": "Boş satır." },
    { "code": "void loop() {", "desc": "İçindeki adımlar tekrar tekrar çalışır." },
    { "code": "  uint16_t yEkseni = KumandaKolu.yRead(); // önce kolu oku", "desc": "Her turda önce kolun Y sayısı okunur: Ders 6.1'deki aynı satır. <strong>Kara kutu <code>yRead()</code>:</strong> Y yönünün o anki sayısını verir." },
    { "code": "  int hiz = 0;", "desc": "Her turun başında hız 0 olur: kol ölü bölgedeyse öyle kalır ve motorlar durur." },
    { "code": "  int yon = 1;  // 1: ileri, 0: geri", "desc": "Yön önce 1 (ileri) kabul edilir; aşağıdaki bloklar değiştirebilir." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  if (yEkseni > ileriEsik) {", "desc": "Y 540'ı (<code>ileriEsik</code>) geçtiyse ileri hareket hesaplanır." },
    { "code": "    // İleri: joystick aralığını doğrudan 0-maxHiz'e dönüştür (0-100 değil)", "desc": "İleri yönde kolun sayısı doğrudan 0–<code>maxHiz</code> hızına çevrilir." },
    { "code": "    hiz = map(yEkseni, ileriEsik, 765, 0, maxHiz);", "desc": "<strong>Kara kutu <code>map</code>:</strong> 540–765 aralığını doğrudan 0–<code>maxHiz</code> hızına çevirir: 765 kolun yaklaşık en uç sayısı, kolu sonuna kadar itince hız <code>maxHiz</code>'e ulaşır." },
    { "code": "    hiz = constrain(hiz, 0, maxHiz); // emniyet: map sınır dışına taşarsa kırpar", "desc": "<strong>Kara kutu <code>constrain</code>:</strong> emniyet katı: hız 0'ın altına ya da <code>maxHiz</code>'in üstüne taşarsa keser." },
    { "code": "    yon = 1;", "desc": "Yön 1: ileri." },
    { "code": "  } else if (yEkseni < geriEsik) {", "desc": "İleri değilse ve Y 480'in (<code>geriEsik</code>) altındaysa geri hareket hesaplanır." },
    { "code": "    // Geri: joystick aralığını doğrudan 0-maxHiz'e dönüştür (0-100 değil)", "desc": "Geri yönde de aynı çevirme." },
    { "code": "    hiz = map(yEkseni, geriEsik, 250, 0, maxHiz);", "desc": "<strong>Kara kutu <code>map</code>:</strong> 480–250 aralığını 0–<code>maxHiz</code> hızına çevirir: kolu geri ittikçe hız artar, 250'de en üst hıza ulaşır." },
    { "code": "    hiz = constrain(hiz, 0, maxHiz); // emniyet: map sınır dışına taşarsa kırpar", "desc": "Yine emniyet: hız 0 ile <code>maxHiz</code> arasında kalır." },
    { "code": "    yon = 0;", "desc": "Yön 0: geri." },
    { "code": "  }", "desc": "Bloklar biter. Y iki eşiğin arasındaysa (ölü bölge) hiçbiri çalışmaz, hız 0 kalır." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  // Ölü bölgede (480-540 arası) hız 0 kalır; iki motor da durur.", "desc": "Ölü bölgede hız 0 kalır, iki motor da durur." },
    { "code": "  MotorSurucu.MotorDrive(MOTOR1, hiz, yon);", "desc": "Hesaplanan hız ve yönü birinci motora uygular." },
    { "code": "  MotorSurucu.MotorDrive(MOTOR2, hiz, 1 - yon); // MOTOR2 karşılıklı takılı: yönü ters çevir", "desc": "Aynı hızı ikinci motora uygular ama yönü <strong>ters çevirir</strong>: <code>yon</code> 1 ise 1 - 1 = 0, 0 ise 1 - 0 = 1. Ders 7.1'deki gibi motorlar araca karşılıklı takılı; aynı yön değeri aracı kendi etrafında döndürürdü." },
    { "code": "                                                // (1 - 1 = 0, 1 - 0 = 1)", "desc": "Bir önceki satırın hesabı." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  if (MotorSurucu.CheckMotorError() == 1) {", "desc": "Motorlarda hata var mı diye motor sürücüye sorar: Ders 7.1'deki aynı çağrı. 1 = hata var." },
    { "code": "    Serial.println(\"HATA! Lutfen motorlari kontrol edin\");", "desc": "Hata varsa ekrana bu yazılır." },
    { "code": "  }", "desc": "Blok biter." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  Serial.print(\"Y ekseni: \");", "desc": "Önce Y'nin etiketini yazar; satırı bitirmez." },
    { "code": "  Serial.print(yEkseni);", "desc": "Y sayısını aynı satıra yazar." },
    { "code": "  Serial.print(\" | Hiz: %\");", "desc": "Araya hızın etiketini koyar." },
    { "code": "  Serial.println(hiz);", "desc": "Hızı yazar; <code>println</code> satırı bitirir." },
    { "code": "", "desc": "Boş satır." },
    { "code": "  delay(20);", "desc": "Bir sonraki okuma için kısa süre bekler: 20 milisaniye." },
    { "code": "}", "desc": "<code>loop()</code> bitti, en başa döner: kolu yeniden oku." }
  ],
  "quizQuestions": [
    { "q": "Kol tam ortadayken (480-540 arası) motorlar ne yapar?", "options": ["Tam hızda dönerler", "Durur", "Rastgele yön değiştirirler", "Hata verirler"], "answer": "83602ca3", "hint": "Merak Köşesi'ndeki ölü bölgeye bak.", "ipucu": "Merak Köşesi'ndeki ölü bölgeye bak." },
    { "q": "<code>constrain(hiz, 0, maxHiz)</code> ne işe yarar?", "options": ["Hızı 0 ile maxHiz arasına sıkıştırır", "I2C adresini değiştirir", "Y değerini okur", "Motoru durdurur"], "answer": "4f8eb9d7", "hint": "Fonksiyon adı 'sınırlamak' anlamına gelir.", "ipucu": "Fonksiyon adı 'sınırlamak' anlamına gelir." },
    { "q": "<code>MotorDrive</code>'a gönderilen <code>yon</code> değeri nereden geliyor?", "options": ["Sabit bir sayıdan", "<code>if</code>/<code>else if</code> bloklarında Y eşiklerine göre belirleniyor", "<code>CheckMotorError()</code>'dan", "<code>Serial.print</code>'ten"], "answer": "197f4c14", "hint": "<code>yon = 1;</code> ve <code>yon = 0;</code> satırlarının hangi bloklarda olduğuna bak.", "ipucu": "<code>yon = 1;</code> ve <code>yon = 0;</code> satırlarının hangi bloklarda olduğuna bak." },
    { "q": "Motor sürücü ve kumanda kolu nasıl aynı anda bağlı kalabiliyor?", "options": ["Aynı I2C hattını farklı adreslerle (0x16 / 0x1A) paylaşarak", "Farklı USB kabloları kullanarak", "Sırayla bağlanıp sökülerek", "Aynı pinlere jumperla bağlanarak"], "answer": "ef98944e", "hint": "Adım 6'da iki <code>begin</code> satırının açıklamasına bak.", "ipucu": "Adım 6'da iki <code>begin</code> satırının açıklamasına bak." },
    { "q": "Ders 7.1'deki sabit <code>hiz</code> değişkeni bu derste neye dönüştü?", "options": ["Bir üst sınıra (<code>maxHiz</code>)", "Bir I2C adresine", "Bir eşik değerine (540)", "Kaldırıldı, hiç kullanılmıyor"], "answer": "6971575a", "hint": "Koddaki <code>const int maxHiz = 20;</code> satırına bak.", "ipucu": "Koddaki <code>const int maxHiz = 20;</code> satırına bak." },
    { "q": "480-540 ölü bölgesi olmasaydı ne olabilirdi?", "options": ["Kol tam ortadayken bile küçük okuma titremeleri motorları hareket ettirebilirdi", "I2C adresi değişirdi", "Seri Monitör hızı düşerdi", "Motorlar hiç dönmezdi"], "answer": "7e8b184d", "hint": "Merak Köşesi'ne bak.", "ipucu": "Merak Köşesi'ne bak." }
  ],
  "aiPrompts": [
    { "level": 1, "cat": "Kavramsal Anlama", "catColor": "green", "title": "Girdi → Hareket", "prompt": "Sen sabırlı bir öğretmensin. Bağlam: Deneyap Mini v2'de joystick Y değerini motor hızı ve yönüne çeviriyorum; motor sürücü 0x16, kumanda kolu 0x1A adresinde, seri hız 115200. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Okuma, eşiğe bakma, aralık çevirme ve motora uygulama adımlarını sıralatacak tek bir soru sor; cevabı söyleme." },
    { "level": 1, "cat": "Kod Okuma", "catColor": "blue", "title": "Ölü Bölge", "prompt": "Sen öğrenme koçumsun. Bağlam: Kodumda Y değeri 480-540 arasındayken motorlar duruyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Bu aralığın neden sıfır değil de bir bant olduğunu düşündüren bir soru sor; cevabı verme." },
    { "level": 1, "cat": "Hata Giderme", "catColor": "blue", "title": "Hata Ayıklama", "prompt": "Sen hata ayıklama koçumsun. Bağlam: Deneyap Mini v2'de motor sürücü ve kumanda kolu I2C ile bağlı; kolu ittiğimde motorlar tepki vermiyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. I2C bağlantısı, powerbank beslemesi ve ölü bölgeyi sırayla ayıran sorular sor; cevabı verme." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "map ve constrain Birlikte", "prompt": "Sen meraklı bir öğretmensin. Bağlam: Kodumda map(yEkseni, ileriEsik, 765, 0, maxHiz) sonrasında constrain(hiz, 0, maxHiz) çağrılıyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Aralık çevirmekle sonucu sınırlamak arasındaki farkı düşündüren bir soru sor; cevabı söyleme." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "İki I2C Modülü", "prompt": "Sen meraklı bir öğretmensin. Bağlam: MotorSurucu.begin(0x16) ve KumandaKolu.begin(0x1A) aynı programda yan yana duruyor. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. İki farklı adresin aynı hatta nasıl karışmadan çalışabildiğini düşündüren bir soru sor; cevabı söyleme, I2C ileride tam açılacak." },
    { "level": 1, "cat": "Kara Kutu", "catColor": "red", "title": "MotorDrive ve CheckMotorError", "prompt": "Sen meraklı bir öğretmensin. Bağlam: Her turda MotorDrive ile motorları sürüyor, CheckMotorError ile hatayı kontrol ediyorum. Bana pin numarası, direnç değeri, menü yolu veya bağlantı tarifi verme. Motoru sürmekle motoru denetlemek arasındaki farkı düşündüren bir soru sor; cevabı söyleme." }
  ]
};
