/* ============================================================
   ROBOT DERSLERİ EKLENTİSİ (ders-arac.js) — 7.1, 8.1, 8.2, 9.1
   ============================================================
   Robot ortak altyapısı (plan 2026-10-19 §1.1, §4.4; talimat R5 §4.4). ders-sira.js'in eklenti kaydına (DersSira.eklenti)
   'arac' adıyla kaydolur; verisinde ders.eklenti = 'arac' yazan ders bunu kullanır. Eklentisiz derste ders-sira'nın her
   satırı bugünkü yoldur.
   YÜKLENME SIRASI: sayfada ders-sira.js'ten ÖNCE (ders-sira yüklenir yüklenmez dersi kurar, kayıt ondan önce olmalı;
   tests/test-ders-butunluk.mjs betik sırası). Yüklenirken YALNIZ kayıt yapılır: ders verisine, DOM'a, LessonEngine'e,
   AracSahne'ye kanca çağrılınca bakılır (izle-sahneleri.js kuralı; test enjeksiyonu da buna dayanır).
   Veri alanları (dersin `ders`'inde; hepsi isteğe bağlı):
     aracCipleri                           sahne çipleri { ad: metin } (9.1; yerleri AracSahneleri[ad].cipYerleri)
     aracSahne, aracBaslangic, kurulacak   araç sahnesi (8.1+; AracSahne + window.AracSahneleri[ad]); yoksa WD (7.1'in
                                           masa sahnesi)
     guvenlik   [{ adim, id, baslik, metin, gorsel, gorselAlt, dugme, kapi }]: adımın başında beyan kartı (RK A-7: güç fişi
                beyanları). Beyan SESSİZ (Kurallar: ses yalnız ödül anında), geri alınmaz (çocuğun sözü); beyan basılınca
                İleri PARLAMAZ: adımın kendi hazır şartı da gerekir (çocuk tekerleklere bakıp Evet/Hayır demeden geçmeye
                çağrılmaz; RK A-7 sırası beyan → gözle).
     yukleme    { gorsel, gorselAlt }: Adım 4 yükleme kartında doğru-hâl görseli (ek düğme yok)
     metinler   aşağıdaki robot varsayılanlarının üstüne yazılır (veri her zaman üstün; anahtar anahtar)
   K1 (10-21): tek 5 V powerbank, pil yuvası ve çıt çıt anahtar YOK: çocuğa giden hiçbir metinde onların dizeleri geçmez
   (liste testte: tests/test-ders-butunluk.mjs, RK E-5).
   ============================================================ */
window.DersSira = window.DersSira || {};
DersSira.eklentiler = DersSira.eklentiler || {};
if (!DersSira.eklenti) DersSira.eklenti = function (ad, tanim) {
  if (DersSira.eklentiler[ad]) { console.error('DersSira: "' + ad + '" eklentisi zaten kayıtlı, ikinci kayıt reddedildi.'); return false; }
  DersSira.eklentiler[ad] = tanim; return true;
};

(function () {
  'use strict';

  /* Robot dersinin ekran metinleri (LED metni sızmasın; plan §6.3). Veri yazarsa veri kazanır. seriBaslik ve
     kutuphaneKapisi bugünkü metinle doğru (LED geçmiyor): yazılmaz. senYapNotu RK E-1'in sırası, kart bilgisayardayken
     (7.1, 8.1); kart powerbank'a geçen dersler (usbKapilari: 8.2, 9.1) kendi notunu verisinde yazar. */
  var METINLER = {
    kopyalandi: 'Kod panoya kopyalandı!',
    duzeldi: 'Düzeldi, motorlar şimdi çalışıyor →',
    yardimBaslik: 'Motorlarım dönmedi',
    yuklemeNotu: 'Güç fişi çıkıkken motorlar dönmez: onlara <strong>Adım 5</strong>’te birlikte bakacağız.',
    yuklemeKapisi: "Kodu Arduino IDE'de karta yükle, sonra <strong>Yükledim, uyguladım</strong> düğmesine bas. Motorlar şimdi dönmez: güç fişi çıkık, onlara Adım 5'te bakacağız.",
    senYapNotu: 'Her görevde: güç fişini çek → aracı kutuya koy, tekerlekler havada → kodu değiştir → <strong>Yükle</strong> → fişi tak, tekerleklere bak.',
    gucYok: 'Kart bilgisayara bağlı değil: <strong>bilgisayar kablosunun</strong> iki ucunu da tak, sonra tekrar bak.',
    devreTamam: 'Bağlantılar tamam!',
    mucitFoto: 'Aracının tekerlekleri dönerken bir fotoğraf çek; rozetinin yanında dursun.'
  };

  function kacis(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function duz(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }

  /* Beyanların durumu: kimlik → true (bu sayfa açıkken; kaldığın yerden devamda geçilmiş adımın beyanı tamam sayılır). */
  var tamam = {};
  function beyanlar(api, adim) {
    var g = Array.isArray(api.ders.guvenlik) ? api.ders.guvenlik : [];
    return g.filter(function (b) { return adim === undefined || b.adim === adim; });
  }
  function eksikBeyan(api, adim) {
    return beyanlar(api, adim).filter(function (b) { return !tamam[b.id]; })[0] || null;
  }
  /* Doğru-hâl görseli .hata-foto çerçevesinde (asıl modelin yakın çekimi; Blender). */
  function gorselHtml(src, alt) {
    return '<div class="hata-foto beyan-gorsel"><img src="' + kacis(src) + '" alt="' + kacis(alt || '') + '" draggable="false"></div>';
  }
  /* Kart: .quiz-box + başlık (kutuphaneHtml'in <strong> kalıbı) + görsel + metin + düğme (#beyan-kutuphane kalıbı). */
  function beyanKartHtml(b) {
    var bitti = !!tamam[b.id];
    return '<div class="quiz-box beyan-kart" id="beyan-' + b.id + '-kart" style="margin-bottom:14px;">' +
      '<strong style="display:flex; align-items:center; gap:8px;"><svg class="icon"><use href="#icon-bolt"/></svg>' + b.baslik + '</strong>' +
      (b.gorsel ? gorselHtml(b.gorsel, b.gorselAlt) : '') +
      '<p class="step-card-desc" style="margin-top:6px;">' + b.metin + '</p>' +
      '<button type="button" class="ai-prompt-btn beyan" id="beyan-' + b.id + '" style="margin-top:10px;"' + (bitti ? ' disabled' : '') + '>' +
        '<svg class="icon"><use href="#icon-' + (bitti ? 'check' : 'bolt') + '"/></svg>' + b.dugme + '</button>' +
      '</div>';
  }
  /* Basınca: sessiz (FX.sound yok), geri alınmaz, kapı ve parıltı yeniden hesaplanır. */
  function beyanBas(api, b, btn) {
    if (tamam[b.id]) return;
    tamam[b.id] = true;
    btn.disabled = true;
    btn.innerHTML = '<svg class="icon"><use href="#icon-check"/></svg>' + b.dugme;
    api.tazele();
  }

  DersSira.eklenti('arac', {
    metinler: METINLER,

    /* Sahne: ders.aracSahne varsa araç sahnesi (AracSahne; WD ile aynı arayüz), yoksa null → ders-sira WD'yi kurar (7.1). */
    sahne: function (ortak, api) {
      var ad = api.ders.aracSahne;
      if (!ad) return null;
      if (!window.AracSahne) {
        console.error('ders-arac.js: arac-sahne.js yüklenmemiş (ders.aracSahne: ' + ad + ')');
        return null;
      }
      return window.AracSahne.mount(Object.assign({}, ortak, {
        sahne: (window.AracSahneleri || {})[ad], sahneAdi: ad, baslangic: api.ders.aracBaslangic, kurulacak: api.ders.kurulacak,
        cipler: api.ders.aracCipleri,
        durum: '✓ ' + duz(api.metin('devreTamam', METINLER.devreTamam))
      }));
    },

    /* Beyan kartları adımın başına (once); dinleyiciler kur(area)'da (satır içi onclick yok). */
    adimlar: function (api) {
      var o = {};
      beyanlar(api).forEach(function (b) {
        var n = b.adim;
        if (!o[n]) {
          o[n] = { once: '', sonra: '', kur: function (area) {
            beyanlar(api, n).forEach(function (x) {
              var btn = area.querySelector('#beyan-' + x.id);
              if (btn) btn.addEventListener('click', function () { beyanBas(api, x, btn); });
            });
          } };
        }
        o[n].once += beyanKartHtml(b);
      });
      return o;
    },

    /* Adım 4 yükleme kartının doğru-hâl görseli (güç fişi çıkık; RK A-7). */
    yukleme: function (api) {
      var y = api.ders.yukleme;
      return y && y.gorsel ? gorselHtml(y.gorsel, y.gorselAlt) : '';
    },

    /* Beyanı olan adımda kapı önce beyana bakar (beyan adımın ilk işi), sonra adımın kendi kapısı. */
    kapilar: function (api) {
      var k = {};
      beyanlar(api).forEach(function (b) {
        k[b.adim] = function (varsayilan) { var e = eksikBeyan(api, b.adim); return e ? e.kapi : varsayilan(); };
      });
      return k;
    },
    /* İleri parlaması: bütün beyanlar tamam VE adımın kendi hazır şartı (yoksa parlamaz). */
    hazir: function (api) {
      var h = {};
      beyanlar(api).forEach(function (b) {
        h[b.adim] = function (varsayilan) { return !eksikBeyan(api, b.adim) && varsayilan(); };
      });
      return h;
    },
    /* Odak: beyan düğmesi adımın ilk işi (Adım 4'teki kütüphane beyanı kalıbı). */
    odak: function (api) {
      var o = {};
      beyanlar(api).forEach(function (b) {
        (o[b.adim] = o[b.adim] || { once: [] }).once.push({ s: '#beyan-' + b.id, kutu: '#beyan-' + b.id + '-kart', bitti: '[disabled]' });
      });
      return o;
    },
    /* Engel: o adımda eksik beyan varsa çocuk karta götürülür. */
    engel: function (adim, api) {
      var e = eksikBeyan(api, adim);
      if (!e) return false;
      api.karta('beyan-' + e.id + '-kart');
      return true;
    },
    /* Kaldığın yerden devam: geçilmiş adımların beyanı tamam (kütüphane beyanının enIleri kalıbı). */
    devam: function (enIleri, api) {
      beyanlar(api).forEach(function (b) { if (b.adim < enIleri) tamam[b.id] = true; });
    }
  });
})();
