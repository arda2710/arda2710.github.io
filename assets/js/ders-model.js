/* ============================================================
   DERS MODELİ — kumandalı ve robot derslerinin hesabı (2026-10-20)
   ============================================================
   Plan: docs/superpowers/plans/2026-10-19-yeni-dersler-6-9.md §1.1, §6.2 madde 9.
   İzle sahneleri (izle-sahneleri.js), Koda Tıkla ve testler bir sayı
   gösterecekse onu BURADAN alır: sahne sayı uydurmaz, dersin kendi
   kodundaki sabitlerle Arduino'nun yapacağı hesabı yapar.

   Arduino'yla birebir:
     map(x, a, b, c, d)  C tamsayı bölmesi: (x-a)*(d-c)/(b-a) + c, bölüm
                         SIFIRA DOĞRU kesilir (-1.5 → -1, -0.7 → 0).
     constrain(x, a, b)  a..b aralığına kırpar.
     u8(x)               uint8_t: 256 → 0 (6.2'de kol sonuna kadar itilince
                         map 256 verir, değişken taşar, LED söner).
   Sabitler kodun KENDİSİNDEN okunur (sabitler(ctlLines)): yalnız
   `const <tamsayı türü> ad = ifade;` satırları; ifadede yalnız tamsayı,
   daha önce okunmuş sabit adı, + - * / ve parantez (beyaz liste). Çarpma
   ve bölme önce, aynı öncelikte soldan sağa (C gibi). Okunamayan sabit
   null olur; ona bakan hesap da null döner ve sahne o kareyi göstermez.

   Düz betik (file:// açılır): tarayıcıda window.DersModel, Node'da
   module.exports (tests/test-ders-model.mjs). Bağımlılığı yok.
   ============================================================ */
(function (kok) {
  'use strict';

  function tam(x) { return Math.trunc(x) + 0; }   // + 0: -0 yerine 0
  function map(x, a, b, c, d) {
    if (b === a) return null;
    return tam((x - a) * (d - c) / (b - a)) + c;
  }
  function constrain(x, a, b) { return x < a ? a : x > b ? b : x; }
  function u8(x) { return ((tam(x) % 256) + 256) % 256; }

  /* İfade: beyaz listeli tamsayı aritmetiği. Okunamazsa null. */
  function hesapla(ifade, tablo) {
    tablo = tablo || {};
    var s = String(ifade == null ? '' : ifade).trim();
    if (!s) return null;
    var parca = s.match(/\d+|[A-Za-z_]\w*|[-+*/()]|\S/g) || [];
    var i = 0;
    function bak() { return parca[i]; }
    function ifadeOku() {
      var v = terimOku();
      while (v !== null && (bak() === '+' || bak() === '-')) {
        var op = parca[i++], w = terimOku();
        if (w === null) return null;
        v = op === '+' ? v + w : v - w;
      }
      return v;
    }
    function terimOku() {
      var v = tekliOku();
      while (v !== null && (bak() === '*' || bak() === '/')) {
        var op = parca[i++], w = tekliOku();
        if (w === null) return null;
        if (op === '/') { if (w === 0) return null; v = tam(v / w); } else v = v * w;
      }
      return v;
    }
    function tekliOku() {
      var t = parca[i++];
      if (t === undefined) return null;
      if (t === '-') { var n = tekliOku(); return n === null ? null : 0 - n; }
      if (t === '+') return tekliOku();
      if (t === '(') {
        var v = ifadeOku();
        if (v === null || parca[i++] !== ')') return null;
        return v;
      }
      if (/^\d+$/.test(t)) {
        if (parca[i] === '.' || /^[A-Za-z_]/.test(parca[i] || '')) return null;   // 2.5, 10UL: okunmaz
        return parseInt(t, 10);
      }
      if (/^[A-Za-z_]\w*$/.test(t)) {
        if (parca[i] === '(') return null;                                     // fonksiyon çağrısı
        var d = Object.prototype.hasOwnProperty.call(tablo, t) ? tablo[t] : null;
        return typeof d === 'number' ? d : null;
      }
      return null;
    }
    var sonuc = ifadeOku();
    return (sonuc === null || i !== parca.length || !isFinite(sonuc)) ? null : sonuc;
  }

  var SABIT = /^\s*(?:static\s+)?const\s+(?:unsigned\s+)?(?:int|long|short|byte|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t)\s+([A-Za-z_]\w*)\s*=\s*([^;]*);/;
  /* ctlLines ({code} dizisi) ya da düz satır dizisi → { ad: sayı | null }. */
  function sabitler(satirlar) {
    var tablo = {};
    (satirlar || []).forEach(function (l) {
      var kod = String(typeof l === 'string' ? l : (l && l.code) || '').replace(/\/\/.*$/, '');
      var m = SABIT.exec(kod);
      if (m) tablo[m[1]] = hesapla(m[2], tablo);
    });
    return tablo;
  }

  function sayilar(s, adlar) {
    if (!s) return false;
    return adlar.every(function (a) { return typeof s[a] === 'number'; });
  }

  /* Ders 6.2 (kodu plan §2.2): ileri = 0; y > 540 ise map(y, 540, 1020, 0, 255);
     uint8_t'ye yazılır; 10'dan küçükse 0. Sayılar kodda yazılı (sabit adı yok),
     ayar ile değiştirilebilir. */
  function kolParlaklik(y, ayar) {
    ayar = ayar || {};
    var esik = ayar.esik != null ? ayar.esik : 540, ust = ayar.ust != null ? ayar.ust : 1020;
    var alt = ayar.alt != null ? ayar.alt : 10;
    var ileri = 0;
    if (y > esik) ileri = u8(map(y, esik, ust, 0, 255));
    if (ileri < alt) ileri = 0;
    return ileri;
  }

  /* Kolun okuma ölçeği: kumanda kolunun Y sayısı 0..1020 diye okunur (dk kodlarının map ucu). Sayı doğrusu
     (izle-sahneleri seriSurus) bu ölçeği kullanır; kolAraligi kodda uç bulamazsa ileri ucu budur. */
  var KOL_OLCEK = 1020;

  /* Ders 8.1 (Ortak 11-01 #42): map'in kolun ölçülen aralığına çekilmiş uçları dersin KENDİ kodundan:
     "map(<ad>, ileriEsik, <sayı>," ve "map(<ad>, geriEsik, <sayı>," (yorum atılır). Bulunamayan uç
     { ileriUst: KOL_OLCEK, geriAlt: 0 } (eski kodun uçları). ctlLines ya da düz satır dizisi. */
  function kolAraligi(satirlar) {
    var a = { ileriUst: KOL_OLCEK, geriAlt: 0 };
    (satirlar || []).forEach(function (l) {
      var kod = String(typeof l === 'string' ? l : (l && l.code) || '').replace(/\/\/.*$/, '');
      var m = /\bmap\s*\(\s*[A-Za-z_]\w*\s*,\s*(ileriEsik|geriEsik)\s*,\s*(-?\d+)\s*,/.exec(kod);
      if (m) a[m[1] === 'ileriEsik' ? 'ileriUst' : 'geriAlt'] = +m[2];
    });
    return a;
  }

  /* Ders 8.1: ölü bölge (geriEsik..ileriEsik) dışında map + constrain, en fazla maxHiz.
     yon: 1 ileri, 0 geri (ölü bölgede hız 0, yön 1). a = kolAraligi(ctlLines) (isteğe bağlı; yoksa
     1020/0: 8.2'nin kolPivot'u ve eski çağrılar aynı). */
  function kolSurus(y, s, a) {
    if (!sayilar(s, ['ileriEsik', 'geriEsik', 'maxHiz'])) return null;
    var ust = a && typeof a.ileriUst === 'number' ? a.ileriUst : KOL_OLCEK;
    var alt = a && typeof a.geriAlt === 'number' ? a.geriAlt : 0;
    if (y > s.ileriEsik) return { hiz: constrain(map(y, s.ileriEsik, ust, 0, s.maxHiz), 0, s.maxHiz), yon: 1 };
    if (y < s.geriEsik) return { hiz: constrain(map(y, s.geriEsik, alt, 0, s.maxHiz), 0, s.maxHiz), yon: 0 };
    return { hiz: 0, yon: 1 };
  }

  /* Ders 8.2: önce Y (8.1 gibi, iki motor aynı), Y ölü bölgedeyse X ile yerinde dönüş.
     Motorların sürücüye gidecek yönü (MOTOR2'de 1 - yon) burada çözülmez: sol/sağ
     tekerleğin kendi yönü döner. a: kolAraligi (8.2 kodunun map uçları 765/250); yoksa 1020/0. */
  function kolPivot(y, x, s, a) {
    if (!sayilar(s, ['ileriEsik', 'geriEsik', 'sagaEsik', 'solaEsik', 'maxHiz', 'donusHizi'])) return null;
    var d = kolSurus(y, s, a);
    if (d.hiz > 0 || y > s.ileriEsik || y < s.geriEsik) return { sol: { hiz: d.hiz, yon: d.yon }, sag: { hiz: d.hiz, yon: d.yon } };
    if (x > s.sagaEsik) return { sol: { hiz: s.donusHizi, yon: 1 }, sag: { hiz: s.donusHizi, yon: 0 } };
    if (x < s.solaEsik) return { sol: { hiz: s.donusHizi, yon: 0 }, sag: { hiz: s.donusHizi, yon: 1 } };
    return { sol: { hiz: 0, yon: 1 }, sag: { hiz: 0, yon: 1 } };
  }

  /* Ders 9.1: kodun loop()'u zaman bölümleri olarak, koddaki sırayla. Bölüm:
     { tur: 'duz' | 'dur' | 'don' | 'bekle', ms, hiz? }. Geometri (kaç derece döndüğü)
     burada YOK: gerçek açı kalibrasyona ve zemine bağlı, sahne mükemmel kare çizmez. */
  function rota(s) {
    if (!sayilar(s, ['hizDuz', 'sureDuz', 'hizDon', 'sureDon90', 'sureDon120'])) return null;
    function kenarlar(n, donMs) {
      var b = [];
      for (var k = 0; k < n; k++) {
        b.push({ tur: 'duz', hiz: s.hizDuz, ms: s.sureDuz }, { tur: 'dur', ms: 300 },
               { tur: 'don', hiz: s.hizDon, ms: donMs }, { tur: 'dur', ms: 300 });
      }
      return b;
    }
    return {
      dortgen: kenarlar(4, s.sureDon90),
      araBekle: { tur: 'bekle', ms: 2000 },
      ucgen: kenarlar(3, s.sureDon120),
      sonBekle: { tur: 'bekle', ms: 3000 }
    };
  }

  /* seriAkis ve rotaAkis'in ortak okuyucusu: yorumlar aynı boyda boşluğa döner (satır numarası kaymaz), setup() ve loop()
     gövdeleri süslü parantez sayılarak bulunur, üst düzey deyimlere bölünür ({ kod, ofs, satir }: satir = ctlLines indeksi).
     setup'ta tanınmayan deyim → null. Dönüş: { kurulum, loop, sayi, deyimler }. */
  var PRINTLN = /^Serial\.println\(\s*"((?:[^"\\]|\\.)*)"\s*\)\s*;$/;
  var BASARISIZ = /^if\s*\(\s*!\s*[A-Za-z_]\w*\.begin\([^)]*\)\s*\)\s*\{[\s\S]*\bwhile\s*\(\s*(?:1|true)\s*\)[\s\S]*\}$/;
  var MOTOR_SATIRI = /^[A-Za-z_]\w*\.MotorDrive\(\s*(MOTOR[12])\s*,\s*([A-Za-z_]\w*|\d+)\s*,\s*([01])\s*\)\s*;$/;
  var DELAY_SATIRI = /^delay\(\s*([A-Za-z_]\w*|\d+)\s*\)\s*;$/;
  var MOTOR_HATASI = /^if\s*\(\s*[A-Za-z_]\w*\.CheckMotorError\(\s*\)\s*==\s*1\s*\)\s*\{[\s\S]*\}$/;
  function kodOku(satirlar) {
    if (!satirlar || !satirlar.length) return null;
    var tablo = sabitler(satirlar);
    function bosalt(x) { return x.replace(/[^\n]/g, ' '); }
    var metin = satirlar.map(function (l) { return String(typeof l === 'string' ? l : (l && l.code) || ''); }).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, bosalt).replace(/\/\/[^\n]*/g, bosalt);
    function satirNo(ofs) { return metin.slice(0, ofs).split('\n').length - 1; }
    function govde(ad) {
      var m = new RegExp('\\bvoid\\s+' + ad + '\\s*\\(\\s*\\)\\s*\\{').exec(metin);
      if (!m) return null;
      var i = m.index + m[0].length, d = 1, bas = i;
      for (; i < metin.length && d > 0; i++) { if (metin[i] === '{') d++; else if (metin[i] === '}') d--; }
      return d === 0 ? deyimler(metin.slice(bas, i - 1), bas) : null;
    }
    /* Gövdeyi üst düzey deyimlere böler: "…;" ya da "… { … }" (blok kapanınca deyim biter). Yazı ("…") içi sayılmaz. */
    function deyimler(g, kok) {
      var o = [], bas = 0, p = 0, s = 0, yazi = false;
      function ekle(son) {
        var ham = g.slice(bas, son), kod = ham.trim(), ofs = kok + bas + (ham.length - ham.replace(/^\s+/, '').length);
        bas = son;
        if (kod && kod !== ';') o.push({ kod: kod, ofs: ofs, satir: satirNo(ofs) });
      }
      for (var i = 0; i < g.length; i++) {
        var c = g[i];
        if (yazi) { if (c === '\\') i++; else if (c === '"') yazi = false; continue; }
        if (c === '"') yazi = true;
        else if (c === '(') p++;
        else if (c === ')') p--;
        else if (c === '{') s++;
        else if (c === '}') { s--; if (s === 0 && p === 0) ekle(i + 1); }
        else if (c === ';' && p === 0 && s === 0) ekle(i + 1);
      }
      return g.slice(bas).trim() ? null : o;   // yarım deyim → null
    }
    function sayi(x) {
      x = String(x).trim();
      if (/^\d+$/.test(x)) return parseInt(x, 10);
      return (Object.prototype.hasOwnProperty.call(tablo, x) && typeof tablo[x] === 'number') ? tablo[x] : null;
    }
    var ds = govde('setup'), dl = govde('loop');
    if (!ds || !dl) return null;
    var kurulum = [];
    for (var i = 0; i < ds.length; i++) {
      var d = ds[i].kod, m;
      if (/^Serial\.begin\(\s*\d+\s*\)\s*;$/.test(d) || BASARISIZ.test(d)) continue;
      if ((m = PRINTLN.exec(d))) { kurulum.push(m[1]); continue; }
      return null;
    }
    return { kurulum: kurulum, loop: dl, sayi: sayi, deyimler: deyimler };
  }

  /* Robot dersleri (7.1+; plan §6.5, talimat R7 §6.5): kodun Seri Port Ekranı'na NE ZAMAN ne yazdığı ve o an motorların
     hâli, KODUN KENDİSİNDEN (izle-sahneleri.js seriMotor sahnesi sayı uydurmaz). setup() ve loop() gövdeleri süslü parantez
     sayılarak bulunur. setup: başarılı yolun Serial.println metinleri → kurulum (gövdesinde while (1) olan if (!…) { … }
     bloğu, yani bağlantı yoksa yolu, atlanır; Serial.begin geçilir). loop sırayla: Serial.println("…") → olay (o anki t),
     X.MotorDrive(MOTORn, h, y) → o olayın motor hâli (h sayı ya da sabit, y 0/1; yazılmayan motor önceki hâlinde kalır),
     delay(N) → t += N (N sayı ya da sabit), if (X.CheckMotorError() == 1) { … } atlanır. Başka her deyim (değişken, for,
     başka if, else) → null: o kodun sahnesi kendi dersinde (8.x/9.x). adim: olaylar arası süre (döngünün sonundan başına
     dönüş dahil) hep aynıysa o süre, değilse null. */
  function seriAkis(satirlar) {
    var k = kodOku(satirlar);
    if (!k) return null;
    var dongu = [], t = 0, hal = {};
    for (var j = 0; j < k.loop.length; j++) {
      var e = k.loop[j].kod, n;
      if ((n = PRINTLN.exec(e))) { dongu.push({ t: t, metin: n[1], motor: JSON.parse(JSON.stringify(hal)) }); continue; }
      if ((n = MOTOR_SATIRI.exec(e))) {
        var h = k.sayi(n[2]);
        if (h === null || !dongu.length) return null;
        hal[n[1]] = { hiz: h, yon: +n[3] };
        dongu[dongu.length - 1].motor[n[1]] = { hiz: h, yon: +n[3] };
        continue;
      }
      if ((n = DELAY_SATIRI.exec(e))) {
        var ms = k.sayi(n[1]);
        if (ms === null) return null;
        t += ms;
        continue;
      }
      if (MOTOR_HATASI.test(e)) continue;
      return null;
    }
    if (!dongu.length || !(t > 0)) return null;
    var aralik = dongu.map(function (o, k) { return (k + 1 < dongu.length ? dongu[k + 1].t : t + dongu[0].t) - o.t; });
    var adim = aralik.every(function (a) { return a === aralik[0]; }) ? aralik[0] : null;
    return { kurulum: k.kurulum, dongu: dongu, periyot: t, adim: adim };
  }

  /* Ders 9.1 (talimat task-8-talimat-9-1.md §13.2): loop()'u koddaki sırayla zaman çizelgesine çevirir; sayılar KODDAN.
     Okunan deyimler: Serial.println("…") → seri, for (int k = A; k < B; k++) { … } (ya da <=; A, B sayı ya da sabit; iç içe
     for okunmaz), X.MotorDrive(MOTORn, h, y), delay(N) → bölüm, if (X.CheckMotorError() == 1) { … } atlanır. Başkası → null.
     bolumler: { t, ms, tur, hiz, yon?, satirlar, dongu, tekrar }; tur o anki iki motor komutundan: iki hız 0 → dur; hızlar eşit,
     yön değerleri farklı → duz (motorlar karşılıklı takılı); yön aynı → don (yerinde dönüş); başkası → karisik. yon = MOTOR1'in
     yönü (duz ve don). satirlar: son delay'den beri gelen MotorDrive satırları + delay satırı (ctlLines indeksi). */
  function rotaAkis(satirlar) {
    var k = kodOku(satirlar);
    if (!k) return null;
    var seri = [], bolumler = [], donguler = [], t = 0, hal = {}, bekleyen = [];
    function durum() {
      var a = hal.MOTOR1 || { hiz: 0, yon: null }, b = hal.MOTOR2 || { hiz: 0, yon: null };
      if (a.hiz === 0 && b.hiz === 0) return { tur: 'dur', hiz: 0 };
      if (a.hiz !== b.hiz) return { tur: 'karisik', hiz: null };
      return { tur: a.yon !== b.yon ? 'duz' : 'don', hiz: a.hiz, yon: a.yon };
    }
    function yurut(liste, dongu, tekrar) {
      for (var j = 0; j < liste.length; j++) {
        var e = liste[j].kod, n;
        if ((n = PRINTLN.exec(e))) { seri.push({ t: t, metin: n[1], satir: liste[j].satir }); continue; }
        if ((n = MOTOR_SATIRI.exec(e))) {
          var h = k.sayi(n[2]);
          if (h === null) return false;
          hal[n[1]] = { hiz: h, yon: +n[3] };
          bekleyen.push(liste[j].satir);
          continue;
        }
        if ((n = DELAY_SATIRI.exec(e))) {
          var ms = k.sayi(n[1]);
          if (ms === null) return false;
          var b = Object.assign({ t: t, ms: ms }, durum(), { satirlar: bekleyen.concat([liste[j].satir]), dongu: dongu, tekrar: tekrar });
          bolumler.push(b);
          bekleyen = [];
          t += ms;
          continue;
        }
        if (MOTOR_HATASI.test(e)) continue;
        n = /^for\s*\(\s*int\s+([A-Za-z_]\w*)\s*=\s*(\w+)\s*;\s*([A-Za-z_]\w*)\s*(<=?)\s*(\w+)\s*;\s*([A-Za-z_]\w*)\s*\+\+\s*\)\s*\{/.exec(e);
        if (!n || n[1] !== n[3] || n[1] !== n[6] || dongu !== null) return false;
        var bas = k.sayi(n[2]), son = k.sayi(n[5]);
        if (bas === null || son === null) return false;
        var adet = Math.max(0, son - bas + (n[4] === '<=' ? 1 : 0));
        var ic = k.deyimler(e.slice(n[0].length, -1), liste[j].ofs + n[0].length);
        if (!ic) return false;
        var kayit = { satir: liste[j].satir, sayac: n[1], adet: adet, t: t, bitis: t };
        donguler.push(kayit);
        for (var x = 0; x < adet; x++) if (!yurut(ic, donguler.length - 1, x)) return false;
        kayit.bitis = t;
      }
      return true;
    }
    if (!yurut(k.loop, null, null) || !(t > 0)) return null;
    return { kurulum: k.kurulum, seri: seri, bolumler: bolumler, donguler: donguler, periyot: t };
  }

  var DersModel = {
    map: map, constrain: constrain, u8: u8,
    hesapla: hesapla, sabitler: sabitler,
    kolParlaklik: kolParlaklik, kolSurus: kolSurus, kolPivot: kolPivot, rota: rota, seriAkis: seriAkis, rotaAkis: rotaAkis,
    KOL_OLCEK: KOL_OLCEK, kolAraligi: kolAraligi
  };
  kok.DersModel = DersModel;
  if (typeof module !== 'undefined' && module.exports) module.exports = DersModel;
})(typeof window !== 'undefined' ? window : globalThis);
