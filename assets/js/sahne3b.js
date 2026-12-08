/* ============================================================
   SAHNE 3B — devre sahnesinin gerçek 3B hali (2026-09-30)
   ============================================================
   Arda: "3B animasyon yap, ders SVG yerine; laptopu da değiş, laptoptan
   karta giden kablo da güzel değil." Kapsam: sahnenin tamamı 3B.
   Spec: docs/superpowers/specs/2026-09-30-sahne-3b.md

   3B AYNA: SVG sahne (wiring-diagram.js) DOM'da kalır ve dersin tek
   doğru kaynağıdır — adım, parça durumu, USB, LED ritmi, tezgah eşyaları.
   Bu katman SVG'nin üstüne bir <canvas> koyar, SVG'yi her karede okur ve
   aynısını 3B çizer; SVG görünmez olur ama yerinde kalır.
     - Koordinat: SVG birimi × 0.01 → three; x → X, y → Z, yükseklik Y.
       Blender modelleri (blender/*.py) aynı ölçüyle üretildi.
     - Kartın yeri SVG'deki kart resminin dönüşüm matrisinden okunur;
       parça bacakları WiringDiagram.TAK_DELIK'teki deliklere iner.
     - LED parlaklığı SVG'deki ışıma katmanının o anki saydamlığından:
       1.3'ün hızlı, 1.4'ün sıralı yanıp sönmesi kendiliğinden eşleşir.
   Kurulmaz (SVG görünür kalır): WebGL yoksa ya da Hareket kapalıysa
   (otomasyon, "hareketi azalt"). Testler bu yüzden SVG'yi görür.
   file://: modeller ve dokular data:/tuvalden — dosyadan yüklenen resim
   WebGL dokusu olamıyor (tuvali kirletir).
   ============================================================ */
window.Sahne3B = (function () {
  'use strict';
  var S = 0.01;
  var MASA_Y = -0.092;           // breadboard tabanı (blender/breadboard.py: -9 birim)
  var KART_Y = 0.07;             // kart, pin başlıklarının üstünde
  /* Parça listesi SVG'den okunur (sahneKur): 1.2/1.4'ün sabit adları ve 1.5/1.6 LED sırasının
     led-1…, direnc-1…, kablo-d9… adları aynı yoldan gelir. */

  var kurulu = null;             // { stage, svg } — aynı sahneye iki kez kurma

  // ---------------- yardımcılar ----------------
  /* Bir kez sınanır: her sınama yeni bir WebGL bağlamı açıyor, gözlemci
     defalarca çağırınca tarayıcı "çok fazla bağlam" deyip sahneninkini kapatıyordu. */
  var webgl = null;
  function webglVar() {
    if (webgl === null) {
      try {
        var c = document.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl');
        webgl = !!g;
        var k = g && g.getExtension('WEBGL_lose_context'); if (k) k.loseContext();
      } catch (e) { webgl = false; }
    }
    return webgl;
  }
  /* Aynı betik için tek söz: sahne çizilirken gözlemci defalarca tetikleniyor;
     ikinci çağrı yüklemesi bitmemiş betiği "hazır" sanıp THREE'siz kalıyordu. */
  var sozler = {};
  function yukle(src) {
    if (!sozler[src]) sozler[src] = new Promise(function (ok, hata) {
      var s = document.createElement('script'); s.src = src;
      s.onload = ok; s.onerror = hata; document.head.appendChild(s);
    });
    return sozler[src];
  }
  var kuruluyor = null;            // şu an kurulumu süren svg
  var kurulamayan = null;          // paketi/modeli eksik ya da kurulumu düşen svg: yeniden denenmez (yükleyici sözleri önbellekte; tek uyarı)
  function tampon(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  /* Ders paketleri (Ders 6.x 3B, 2026-10-27; plan §5 #8 "Paketleme"): yeni modeller ana pakete (modeller.js: 684 KB, her 3B
     derste iner) GİRMEZ, ayrı pakette ve AYRI globalde durur. modeller.js window.SAHNE3B_GLB'yi ATAR ve paketler paralel iner:
     aynı globale yazan küçük paket önce inseydi silinirdi (ders rastgele 2B'de kalırdı). Anahtar → global (PAKET) ve global →
     dosya (PAKET_DOSYA) tek yerde; robot dersleri (sürücü, araç) aynı sözlüklere ekler. Yükleyici paketin değil ANAHTARIN
     varlığına bakar. Ders 7.1 (robot ortak altyapısı 4i): M20 motor sürücü (surucu), DuPont uçları (dupont) ve M20'nin baskısı
     (surucu-baski) kendi paketinde ve kendi globalinde (modeller-surucu.js → SAHNE3B_GLB_SURUCU; V üretir). */
  var PAKET = { kumanda: 'SAHNE3B_GLB_MODUL', jst: 'SAHNE3B_GLB_MODUL', 'kumanda-baski': 'SAHNE3B_GLB_MODUL',
    surucu: 'SAHNE3B_GLB_SURUCU', dupont: 'SAHNE3B_GLB_SURUCU', 'surucu-baski': 'SAHNE3B_GLB_SURUCU' };
  var PAKET_DOSYA = { SAHNE3B_GLB_MODUL: 'assets/3b/modeller-modul.js', SAHNE3B_GLB_SURUCU: 'assets/3b/modeller-surucu.js' };
  /* SVG parçası → gereken paket anahtarları (kur yalnız SVG'de olan parçaların anahtarlarını ister). */
  var PARCA_ANAHTARLARI = { kumanda: ['kumanda', 'kumanda-baski'], 'kablo-i2c': ['jst'],
    surucu: ['surucu', 'surucu-baski'], 'kablo-i2c-surucu': ['jst'], 'motor-kablo': ['dupont'], 'guc-kablosu': ['dupont'] };
  /* Glb modelli parçalar (kurucusu sahneKur'da MODEL_PARCALAR), JST uçlu kablolar (uç çözücüsü sahneKur'da JST_KABLOLAR) ve kenar
     telleri (Ders 7.1: klemensten kadrajın kenarına giden motor ve güç telleri; kurucusu kenarTelKur): TANINIR bu adları TAM AD
     olarak tanır. */
  var MODEL_PARCA_ADLARI = ['kumanda', 'surucu'];
  var JST_KABLO_ADLARI = ['kablo-i2c', 'kablo-i2c-surucu'];
  var KENAR_TEL_ADLARI = ['motor-kablo', 'guc-kablosu'];
  /* Tek sabit kamera ve adım işareti olan dersler: parça adı deseni (Ders 6.x kumanda, 7.1 sürücü). 1.x'te ikisi de yok. */
  var SABIT_KADRAJ_PARCA = /^(kumanda|surucu)$/;
  function girdi(ad) { return (window[PAKET[ad] || 'SAHNE3B_GLB'] || {})[ad]; }
  function glb(ad) {
    return new Promise(function (ok, hata) {
      new THREE.GLTFLoader().parse(tampon(girdi(ad)), '', function (g) { ok(g.scene); }, hata);
    });
  }
  /* data: URI'den resim (baskı dokusu; file:// altında tuvali kirletmez). */
  function resim(src) {
    return new Promise(function (ok, hata) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = hata; i.src = src; });
  }
  /* PCB lehim maskesi (kart ve kumanda kolu AYNI kural ve katsayılar): ACES tonlaması ve ortam yansıması parlak kırmızıyı
     turuncuya/pembeye çekiyordu (2026-10-14 yeni kartta ~(240,110,85) ölçüldü); gerçek kart parlak ama DOYGUN kırmızı (Arda'nın
     fotoğrafı ~(240,34,34)). Taban koyulaşır, yansıma ve cila kısılır. kart-sahne3b.js ile aynı. Malzeme paylaşılabiliyor
     (viyalar + yollar aynı 'yol'; klonlar glb'ninkini): her malzeme TEK kez koyulaşır. */
  function pcbKoyulastir(kok) {
    kok.traverse(function (n) {
      if (n.isMesh && /^(pcb|yol)/.test(n.material.name) && !n.material.userData.s3bKoyu) {
        n.material.userData.s3bKoyu = true; n.material.color.multiplyScalar(0.55); n.material.envMapIntensity = 0.35;
        n.material.roughness = 0.5; if ('clearcoat' in n.material) n.material.clearcoat = 0;
      }
    });
  }
  /* Bir düğümün ağlarının kutusu, kok'un yerel çerçevesinde (geometrinin kendi kutusundan; ağ birden çok parçalıysa birleşimi). */
  function yerelKutu(kok, dugum) {
    kok.updateMatrixWorld(true);
    var ters = new THREE.Matrix4().copy(kok.matrixWorld).invert(), k = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4();
    dugum.traverse(function (n) {
      if (!n.isMesh) return;
      if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
      k.union(b.copy(n.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(ters, n.matrixWorld)));
    });
    return k;
  }
  function kutuKoseleri(b) {
    return [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) {
      return new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
    });
  }
  /* Malzeme rengi #rrggbb (sRGB; renk yönetimi açıkken doğrusaldan çevrilir, yuvarlanır): test kancaları için. */
  function hex(c) {
    var s = c.clone();
    if (THREE.ColorManagement && !THREE.ColorManagement.legacyMode && s.convertLinearToSRGB) s.convertLinearToSRGB();
    return '#' + [s.r, s.g, s.b].map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); }).join('');
  }

  /* Kumanda kolu modeli (Ders 6.1+; yerleşimsiz: araç sahnesi de çağırabilir). glb (deneyap-modul.py GLB= dalı → modeller-modul.js
     'kumanda'): kök = PCB'nin sol üst köşesi, PCB üst yüzü 0; kol_pivot → kol + kol_sap + kol_tepe; kol_halka ve I2C ağızları
     (i2c_alt/i2c_ust, yerel +x fişin giriş yönü) kökte. PCB kartınkiyle aynı koyulaştırmadan geçer (aynı kırmızı), şapka (kol)
     koyu kalsın diye ortam yansıması kısık. Baskı (serigrafi) glb'de YOK: Blender baskı geçişi → kayıpsız WebP → pakette
     'kumanda-baski' → PCB'nin hemen üstünde şeffaf düzlem (kartYazilari kalıbı). kol_pivot'a HİÇBİR yerde yazılmaz: kol sahnede
     kendiliğinden oynamaz (6.2'nin "itildi"si yönsüz halkayla, §7 K2).
     ALPS gövdesinin plastiği (potansiyometre blokları + taban; review-3-gorsel B1): Blender rengi (#3A2B28: 2B kol karelerinin
     ışığına göre seçilmiş koyu kahve) ACES + ortam yansımasıyla 3B'de çikolata kahvesine dönüyordu ((80, 58, 49): şapka tepesinin
     ≈ 0,68'i). Gerçeği SİYAH plastik (fotoğraf: şapka tepesinin 0,08-0,12'si). Renk nötrlenir (doğrusal parlaklığı kadar gri),
     × ALPS_KOYU, ortam yansıması şapkadaki gibi kısılır: 3B'de şapka tepesinin ≈ 0,09-0,11'i (ölçüm task-3-report §4). Blender
     rengi değişmez (2B kol kareleri assets/img'de). */
  var ALPS_KOYU = 0.45;
  function kumandaModel(M) {
    var o = M.kumanda.clone(true);
    pcbKoyulastir(o);
    o.traverse(function (n) {
      if (!n.isMesh) return;
      n.castShadow = true; n.receiveShadow = true;
      if (n.material.name === 'kol' && !n.material.userData.s3bKol) { n.material.userData.s3bKol = true; n.material.envMapIntensity = 0.3; }
      if (n.material.name === 'alps_plastik' && !n.material.userData.s3bAlps) {
        var c = n.material.color, g = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * ALPS_KOYU;
        n.material.userData.s3bAlps = true; c.setRGB(g, g, g); n.material.envMapIntensity = 0.3;
      }
    });
    var capa = {};
    ['i2c_alt', 'i2c_ust', 'kol_halka', 'kol_tepe'].forEach(function (a) { capa[a] = o.getObjectByName(a); });
    var pcb = o.getObjectByName('pcb'), baski = pcb && M.kumandaBaski ? baskiDuzlemi(o, pcb, M.kumandaBaski, 'kumanda_baski') : null;
    return { o: o, pivot: o.getObjectByName('kol_pivot'), capa: capa, baski: baski, halka: null };
  }
  /* Modülün baskısı (serigrafi, şeffaf zemin): PCB ağının üst yüzünün hemen üstünde şeffaf düzlem (kartın yazı düzlemi gibi: PCB'nin
     0,12 birim üstü). Kumanda kolu ve M20 AYNI yöntem (6.x 3B; kartYazilari kalıbı). */
  function baskiDuzlemi(o, pcb, img, ad) {
    var k = yerelKutu(o, pcb), t = new THREE.Texture(img);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true;
    var b = new THREE.Mesh(new THREE.PlaneGeometry(k.max.x - k.min.x, k.max.z - k.min.z),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    b.name = ad; b.rotation.x = -Math.PI / 2;
    b.position.set((k.min.x + k.max.x) / 2, k.max.y + 0.0012, (k.min.z + k.max.z) / 2);
    o.add(b);
    return b;
  }
  /* M20 motor sürücü modeli (Ders 7.1; robot ortak altyapısı 4i; yerleşimsiz: araç sahnesi de çağırır, talimat §R9.1 C e). glb
     (blender/deneyap-modul.py DAL=SURUCU GLB= → modeller-surucu.js 'surucu'; V üretir): kök = PCB'nin sol üst köşesi, PCB üst yüzü
     0, yereli 2B resmin (surucu-ust) yereliyle AYNI (§R9.2: P(), birim × 0,01). Çapalar boş düğüm, adları sözleşme: i2c_on,
     i2c_arka (yerel +x fişin giriş yönü; kumandanın i2c_alt/i2c_ust kalıbı), giris_<VM|GND|AO+|AO-|BO+|BO-> (klemens girişi),
     vida_<giriş> (klemens vidası ayrı düğüm: "Sıktım"da yarım tur). PCB kartınkiyle aynı koyulaştırmadan geçer; baskı glb'de YOK
     (surucu-baski → baskiDuzlemi). */
  var SURUCU_CAPA = ['i2c_on', 'i2c_arka', 'giris_VM', 'giris_GND', 'giris_AO+', 'giris_AO-', 'giris_BO+', 'giris_BO-'];
  function surucuModel(M) {
    var o = M.surucu.clone(true), capa = {}, vidalar = {};
    pcbKoyulastir(o);
    o.traverse(function (n) {
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; }
      if (/^vida_/.test(n.name)) vidalar[n.name] = { n: n, q0: n.quaternion.clone() };
    });
    SURUCU_CAPA.forEach(function (a) { capa[a] = o.getObjectByName(a) || null; });
    var pcb = o.getObjectByName('pcb'), baski = pcb && M.surucuBaski ? baskiDuzlemi(o, pcb, M.surucuBaski, 'surucu_baski') : null;
    return { o: o, capa: capa, vidalar: vidalar, baski: baski, halka: null };
  }
  /* JST fişi (parca3b.py jst glb'si: gövde + kulak, jst_agiz boşu = ağız çizgisinin ortası; teller glb'de YOK, kablo türü çizer).
     olcekY yalnız yükseklikte (three Y): kart ucunda kartın basık soketine göre (§7 K5), kol ucunda 1. */
  function jstFisModel(M, olcekY) {
    var f = M.jst.clone(true);
    f.scale.set(1, olcekY, 1);
    f.traverse(function (n) { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
    return f;
  }
  function renk(css, yedek) {
    var c = new THREE.Color();
    try { c.setStyle((css || '').trim() || yedek); } catch (e) { c.setStyle(yedek); }
    return c;
  }
  function cssVar(ad, yedek) { return getComputedStyle(document.documentElement).getPropertyValue(ad).trim() || yedek; }
  function yay(t) { var s = 1.70158 * 1.4; t -= 1; return t * t * ((s + 1) * t + s) + 1; }    // outBack
  function yumusak(t) { return 1 - Math.pow(1 - t, 3); }
  function dongu(x) { return ((x % 1) + 1) % 1; }      // her zaman 0..1 (eğri dışına taşmasın)

  /* SVG elemanının yerel koordinatını SVG kök (viewBox) koordinatına götüren matris. */
  function svgMatris(svg, el) {
    return svg.getScreenCTM().inverse().multiply(el.getScreenCTM());
  }
  /* 2B afin (a b c d e f) → 3B: x → X, y → Z; öteleme × S. */
  function matris4(m) {
    var M = new THREE.Matrix4();
    M.set(m.a, 0, m.c, m.e * S, 0, 1, 0, 0, m.b, 0, m.d, m.f * S, 0, 0, 0, 1);
    return M;
  }
  function nokta(x, y, h) { return new THREE.Vector3(x * S, h || 0, y * S); }

  // ---------------- tuval dokuları ----------------
  /* Laptop ekranı (I13, 2026-10-29; Arda 10-25: "ide uygulaması ders 1.1 deki gibi tıpatıp aynısı olacak bütün derslerde",
     10-28: "laptop ekranı aynı şekilde 3b devre kurulum kısımlarında filan da olsun"): kart-sahne3b.js'teki ekranın AYNISI,
     Ders 1.1'in IDE'sinin kendi görüntüsü (assets/3b/ide-ekran.js: 2B'deki assets/img/kart/ide-ekran.webp'nin aynı baytları,
     data: URI; kur'da tembel yüklenir), elle çizim yok. Devre sahnesinde IDE hep kurulu: yalnız 'ide' (masaüstü yok).
     Görüntü yüklenmeden/yoksa yalnız zemin (sahte IDE yok). Parıltı bandı kart-sahne3b'ninki. Ekran ışığı YOK (on dersin 3B
     ışığı ve shader'ları değişmesin). */
  var ekranResim = null;
  var ekranCizilen = null;   // test kancası (bilgi().ekran): son çizimde ekranda ne vardı ('ide' | 'zemin')
  function ekranResmi() {
    var E = window.IDE_EKRAN;
    if (!E || !E.ide) return null;
    if (!ekranResim) { ekranResim = new Image(); ekranResim.src = E.ide; }
    return ekranResim.complete && ekranResim.naturalWidth ? ekranResim : null;
  }
  function ekranCiz(tuval, zaman) {
    var x = tuval.getContext('2d'), W = tuval.width, H = tuval.height, resim = ekranResmi();
    x.fillStyle = cssVar('--lt-ekran', '#0b1220'); x.fillRect(0, 0, W, H);
    ekranCizilen = 'zemin';
    if (resim) { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(resim, 0, 0, W, H); ekranCizilen = 'ide'; }
    // Parıltı: 5 sn'de bir çapraz geçen yumuşak ışık bandı (kart-sahne3b.js ile aynı).
    var p = dongu(zaman / 5000) * 2.2 - 0.6;
    var g = x.createLinearGradient(W * p - 120, 0, W * p + 120, H);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }

  /* Kartın yazıları ve LED'leri (BoardSVG): gövde render'ı olmadan, şeffaf zeminde.
     Resim olarak çizilen SVG içindeki <image> yüklenmez — tam istediğimiz bu. */
  function kartYazilari(cb) {
    var olcek = 6;
    var stil = BoardSVG.STIL_3B;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="16 26 140 268" width="' + 140 * olcek + '" height="' + 268 * olcek +
      '"><style>' + stil + '</style>' + BoardSVG.pinlerUstte(BoardSVG.groupMarkup({ isiksiz: true })) + '</svg>';
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = 140 * olcek; c.height = 268 * olcek;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      cb(c);
    };
    img.onerror = function () { cb(null); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* Breadboard üst yüzü: delikler, ray çizgileri, + / − işaretleri — SVG'deki
     elemanların kendi koordinatlarından (x40..550, y10..276). */
  function breadboardYuzu(svg) {
    var olcek = 4, X0 = 40, Y0 = 10, W = 510, H = 266;
    var c = document.createElement('canvas'); c.width = W * olcek; c.height = H * olcek;
    var x = c.getContext('2d'); x.scale(olcek, olcek); x.translate(-X0, -Y0);
    svg.querySelectorAll('.wd-rail-line').forEach(function (l) {
      x.strokeStyle = l.classList.contains('is-plus') ? 'rgba(214,39,58,0.75)' : 'rgba(29,78,216,0.7)';
      x.lineWidth = 1.4; x.beginPath();
      x.moveTo(+l.getAttribute('x1'), +l.getAttribute('y1')); x.lineTo(+l.getAttribute('x2'), +l.getAttribute('y2')); x.stroke();
    });
    svg.querySelectorAll('.wd-rail-mark').forEach(function (t) {
      x.fillStyle = t.classList.contains('is-plus') ? '#D6273A' : '#1D4ED8';
      x.font = 'bold 11px Arial'; x.fillText(t.textContent, +t.getAttribute('x'), +t.getAttribute('y'));
    });
    /* Gerçek breadboard'daki baskı (Arda, 2026-10-05: "daha gerçekçi"): satır harfleri iki yanda
       (üst blok j..f, alt blok e..a — wiring-diagram.js ROW_UP/ROW_DOWN), sütun numaraları 1,5,10..30. */
    var satirlar = {}, sutunlar = {};
    svg.querySelectorAll('.wd-hole').forEach(function (h) {
      satirlar[+h.getAttribute('y') + 3] = 1; sutunlar[+h.getAttribute('x') + 3] = 1;
    });
    var ys = Object.keys(satirlar).map(Number).sort(function (a, b) { return a - b; });
    var xs = Object.keys(sutunlar).map(Number).sort(function (a, b) { return a - b; });
    x.fillStyle = 'rgba(110,98,84,0.75)'; x.font = '600 7px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (ys.length === 10 && xs.length) {
      'jihgfedcba'.split('').forEach(function (harf, i) {
        x.fillText(harf, xs[0] - 13, ys[i]); x.fillText(harf, xs[xs.length - 1] + 13, ys[i]);
      });
      xs.forEach(function (sx, i) {
        if (i !== 0 && (i + 1) % 5) return;
        x.fillText(String(i + 1), sx, ys[0] - 10); x.fillText(String(i + 1), sx, ys[9] + 10);
      });
    }
    /* Delik: kare huni (üst kenar ışığa bakar → açık, ön kenar gölgede → koyu), dipte koyu
       boşluk ve içerideki metal klipsin ince parıltısı. Aynı şekil kabartma haritasına
       çukur olarak çizilir (k): ışık değişince de delik içe göçük görünür. */
    var k = document.createElement('canvas'); k.width = c.width; k.height = c.height;
    var kx = k.getContext('2d'); kx.fillStyle = '#fff'; kx.fillRect(0, 0, k.width, k.height);
    kx.scale(olcek, olcek); kx.translate(-X0, -Y0);
    svg.querySelectorAll('.wd-hole, .wd-rail-hole').forEach(function (h) {
      var hx = +h.getAttribute('x') + 3, hy = +h.getAttribute('y') + 3;
      var g = x.createLinearGradient(0, hy - 3.6, 0, hy + 3.6);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(150,135,115,0.35)'); g.addColorStop(1, 'rgba(90,75,60,0.45)');
      x.fillStyle = g; x.fillRect(hx - 3.6, hy - 3.6, 7.2, 7.2);
      x.fillStyle = '#1E1914'; x.fillRect(hx - 2.2, hy - 2.2, 4.4, 4.4);
      x.fillStyle = 'rgba(190,196,204,0.55)'; x.fillRect(hx - 1.5, hy - 1.9, 3.0, 0.7);   // klips
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(hx - 2.2, hy + 1.2, 4.4, 1.0);
      kx.fillStyle = '#9a9a9a'; kx.fillRect(hx - 3.4, hy - 3.4, 6.8, 6.8);
      kx.fillStyle = '#000'; kx.fillRect(hx - 2.2, hy - 2.2, 4.4, 4.4);
    });
    c.kabartma = k;
    return c;
  }

  /* Parçanın 3B kurucusu var mı (parcaGuncelle'deki dağıtımla aynı küme; kart kendi yolundan).
     Kablolar jumper; JST uçlu I2C kablosu jumper DEĞİL: kendi türü (jstKabloKur), adı JST_KABLO_ADLARI'nda. Glb modelli parçalar
     MODEL_PARCA_ADLARI'nda, kenar telleri (kenarTelKur) KENAR_TEL_ADLARI'nda. Listelerin adları TAM AD olarak tanınır: listede
     olmayan kablo-i2c-* yine tanınmaz (1A koruması); kablo-i2c-surucu jumper deseninin (?!i2c)'si yüzünden yalnız listeden tanınır. */
  var TANINIR = new RegExp('^(kart|modul|buton|led.*|resistor.*|direnc.*|(?:kablo|jumper)-(?!i2c).+|' +
    MODEL_PARCA_ADLARI.concat(JST_KABLO_ADLARI, KENAR_TEL_ADLARI).join('|') + ')$');
  function hepsiTaninir(svg) {
    return Array.prototype.every.call(svg.querySelectorAll('[id^="wd-part-"]'), function (e) { return TANINIR.test(e.id.slice(8)); });
  }
  /* SVG'deki parçaların gerektirdiği paket anahtarları (PARCA_ANAHTARLARI); 1.x'te boş. */
  function gerekenAnahtarlar(svg) {
    var a = [];
    Array.prototype.forEach.call(svg.querySelectorAll('[id^="wd-part-"]'), function (e) {
      (PARCA_ANAHTARLARI[e.id.slice(8)] || []).forEach(function (k) { if (a.indexOf(k) < 0) a.push(k); });
    });
    return a;
  }
  /* Paket (assets/3b/modeller.js) gerekenleri taşıyor mu: başka bir paket SAHNE3B_GLB'yi önce
     kurduysa (ayrı ders paketi) ana paket yine yüklensin. */
  var GEREKEN_GLB = ['breadboard', 'deneyap-kart', 'laptop', 'fis'];
  function paketTamam() {
    var g = window.SAHNE3B_GLB;
    return !!g && GEREKEN_GLB.every(function (ad) { return !!g[ad]; });
  }

  // ---------------- kur ----------------
  function kur(stage) {
    var svg = stage && stage.querySelector('#wd-svg');
    if (!svg || !window.WiringDiagram || !(window.Hareket && Hareket.aktif) || !webglVar()) return;
    if ((kurulu && kurulu.svg === svg) || kuruluyor === svg || kurulamayan === svg) return;
    /* Yeni ders 3B modeli gelmeden yayına girebilir (plan 2026-10-19 §6.2): tanınmayan parça
       jumperKur'a düşüp görünmez kalırdı. 3B kurulmaz, SVG hemen görünür (8 sn bekleme yok). */
    if (!hepsiTaninir(svg)) { bekleBitti(); return; }
    if (kurulu) kurulu.yoket();
    kuruluyor = svg;
    document.documentElement.classList.add('s3b-bekle');   // devre sonradan çizildiyse de SVG görünmesin

    var yukler = [], gereken = gerekenAnahtarlar(svg);
    if (!window.THREE) yukler.push(yukle('assets/vendor/three.min.js'));
    Promise.all(yukler)
      .then(function () {
        /* Ders paketi (6.x): gereken anahtarı globalinde olmayan paket, YALNIZ o, ana paketle paralel yüklenir (ayrı global: yarış yok). */
        var ekler = [];
        gereken.forEach(function (a) { var d = PAKET[a] && PAKET_DOSYA[PAKET[a]]; if (d && !girdi(a) && ekler.indexOf(d) < 0) ekler.push(d); });
        return Promise.all([window.THREE.GLTFLoader ? 0 : yukle('assets/vendor/GLTFLoader.js'),
                            paketTamam() ? 0 : yukle('assets/3b/modeller.js'),
                            window.MASA_DOKU ? 0 : yukle('assets/3b/masa-dokulari.js'),
                            // Laptop ekranının görüntüsü (I13): yüklenemezse sahne yine kurulur, ekran yalnız zemin.
                            window.IDE_EKRAN ? 0 : yukle('assets/3b/ide-ekran.js').catch(function () {})].concat(ekler.map(yukle)));
      })
      .then(function () {
        /* Gereken anahtar yüklemeden sonra da yoksa (paket inmedi ya da eksik): 3B kurulmaz, bugünkü 2B (SVG hemen görünür). */
        var eksik = gereken.filter(function (a) { return !girdi(a); });
        if (eksik.length) {
          if (kuruluyor === svg) kuruluyor = null;
          kurulamayan = svg;
          bekleBitti(); if (window.console) console.warn('Sahne3B kurulamadı: ' + eksik[0] + ' yok');
          return null;
        }
        var adlar = ['breadboard', 'deneyap-kart', 'laptop', 'fis', 'led', 'direnc', 'trafik', 'buton', 'direnc10k', 'igne'];
        /* Ders paketlerinin modelleri (6.x: kumanda, jst; 7.1: surucu, dupont) ve baskı dokuları (<parça>-baski → M.<parça>Baski):
           SVG'nin gerektirdiği anahtarlardan (sabit liste yok; robot ortak altyapısı 4i). */
        var modul = gereken.filter(function (a) { return !/-baski$/.test(a); });
        var baskilar = gereken.filter(function (a) { return /-baski$/.test(a); });
        // Yalnız pakette olan anahtarlar çözülür (olmayan null): eksik girdi tampon(undefined) ile bütün 3B'yi
        // düşürmesin (pin iğnesi 2026-10-19'da böyle eklenmişti; artık her model için aynı kural).
        return Promise.all([Promise.all(adlar.map(function (ad) { return window.SAHNE3B_GLB[ad] ? glb(ad) : null; })),
                            Promise.all(modul.map(glb)),
                            Promise.all(baskilar.map(function (a) { return resim(girdi(a)); }))])
          .then(function (r) {
            var m = r[0], M = { breadboard: m[0], kart: m[1], laptop: m[2], fis: m[3], led: m[4], direnc: m[5], trafik: m[6], buton: m[7], direnc10k: m[8], igne: m[9] || null };
            modul.forEach(function (a, i) { M[a] = r[1][i]; });
            M.kumandaBaski = null;
            baskilar.forEach(function (a, i) { M[a.replace(/-baski$/, '') + 'Baski'] = r[2][i]; });
            return M;
          });
      })
      .then(function (M) {
        if (!M) return;
        if (kuruluyor === svg) kuruluyor = null;
        if (!svg.isConnected) return;
        kurulu = sahneKur(stage, svg, M);
      })
      .catch(function (e) { kuruluyor = null; kurulamayan = svg; bekleBitti(); if (window.console) console.warn('Sahne3B kurulamadı:', e); });
  }

  function sahneKur(stage, svg, M) {
    /* r149'da renk yönetimi varsayılan "eski mod": koddan verilen #D6273A gibi
       renkler doğrusala çevrilmeden basılıyor, çıkışta ikinci kez açılıp
       yıkanıyordu (kırmızı kablo pembe, siyah gri). glTF renkleri zaten doğru. */
    if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var tuval = renderer.domElement;
    tuval.className = 's3b-tuval';
    tuval.setAttribute('aria-hidden', 'true');
    stage.style.position = stage.style.position || 'relative';
    stage.appendChild(tuval);

    var sahne = new THREE.Scene();
    // Ortam yansıması (metaller için): sıcak atölye tonlu basit oda.
    var pm = new THREE.PMREMGenerator(renderer);
    var oda = new THREE.Scene();
    oda.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0xE8DCCB, side: THREE.BackSide })));
    [[0, 8, 0, 0xffffff, 6], [-6, 3, 4, 0xfff1dd, 4], [6, 3, -4, 0xdfe8ff, 3]].forEach(function (l) {
      var p = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(l[3]).multiplyScalar(l[4]) }));
      p.position.set(l[0], l[1], l[2]); p.lookAt(0, 0, 0); oda.add(p);
    });
    sahne.environment = pm.fromScene(oda, 0.04).texture;

    var hemi = new THREE.HemisphereLight(0xfff6ea, 0x8f7c66, 0.4); sahne.add(hemi);
    var gunes = new THREE.DirectionalLight(0xfff8ee, 1.75);
    gunes.position.set(-1.5, 7, 4.5); gunes.target.position.set(1.9, 0, 1.4);
    gunes.castShadow = true; gunes.shadow.mapSize.set(2048, 2048); gunes.shadow.radius = 5; gunes.shadow.bias = -0.0004;
    var sk = gunes.shadow.camera; sk.left = -5; sk.right = 5; sk.top = 4; sk.bottom = -4; sk.near = 1; sk.far = 16;
    sahne.add(gunes, gunes.target);
    /* LED ışıkları baştan sahnede (sönük): ışık sayısı değişince three.js BÜTÜN
       standart malzemelerin shader'ını yeniden derliyor — LED takıldığı karede
       sayfa ~1.2 sn donuyordu (ölçüldü, 2026-10-04, takma animasyonu kayıyordu). */
    var ledIsik = {};
    // Sahnedeki her LED parçası için (1.2: led · 1.4: led, led2 · 1.5: led-1…led-4).
    Array.prototype.map.call(svg.querySelectorAll('[id^="wd-part-led"]'), function (e) { return e.id.slice(8); }).forEach(function (ad) {
      var l = ledIsik[ad] = new THREE.PointLight(0xff3b26, 0, 1.4, 2);
      l.position.set(0, -5, 0); sahne.add(l);
    });

    // Masa: mağazadaki masa eşyasına göre renk.
    var masaMat = new THREE.MeshStandardMaterial({ color: 0xF6EFE4, roughness: 0.85 });
    var masa = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), masaMat);   // çevirince kenarı görünmesin
    sahne.fog = new THREE.Fog(0xF6EFE4, 16, 46);   // ufuk sise karışır; rengi masayla aynı (aşağıda)
    masa.rotation.x = -Math.PI / 2; masa.position.set(1.9, MASA_Y, 1.4); masa.receiveShadow = true;
    sahne.add(masa);
    /* Masa dokusu (Blender, blender/masa.py → assets/3b/masa-dokulari.js): kart sahnesiyle
       aynı (Arda, 2026-10-05: "mağazadaki eşyalar daha çok yerde"). Doku yoksa düz renk kalır. */
    var MASA_YUZEY = { varsayilan: [0.75, 0, 0], ahsap: [0.6, 0, 0], metal: [0.38, 0.65, 0], gece: [0.55, 0, 0.55],
      mat: [0.85, 0, 0], mermer: [0.22, 0, 0], uzay: [0.5, 0, 0.8] };
    var masaDokular = {};
    function masaDokuUygula(ad) {
      var y = MASA_YUZEY[ad] || MASA_YUZEY.varsayilan;
      masaMat.roughness = y[0]; masaMat.metalness = y[1];
      var uygula = function (t) {
        masaMat.map = t; masaMat.color.set(0xffffff);   // doku kendi rengini taşır
        masaMat.emissiveMap = y[2] ? t : null;
        masaMat.emissive = new THREE.Color(y[2] ? 0xffffff : 0x000000); masaMat.emissiveIntensity = y[2];
        masaMat.needsUpdate = true;
      };
      if (!window.MASA_DOKU || !MASA_DOKU[ad]) return false;
      if (masaDokular[ad]) { uygula(masaDokular[ad]); return true; }
      new THREE.TextureLoader().load(MASA_DOKU[ad], function (t) {
        t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(40, 40);
        masaDokular[ad] = t;
        if ((document.documentElement.getAttribute('data-masa') || 'varsayilan') === ad) uygula(t);
      });
      return true;
    }
    var MASA_RENK = { ahsap: 0xC99862, metal: 0x9AA3AD, gece: 0x1A2140, mat: 0x2E7D5B, mermer: 0xEDEAE4, uzay: 0x0B0E2A };

    function golgeli(o) { o.traverse(function (n) { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } }); return o; }

    // Breadboard (mutlak koordinat) + delik yüzü
    sahne.add(golgeli(M.breadboard));
    var yuz = new THREE.Mesh(new THREE.PlaneGeometry(5.10, 2.66),
      (function () {
        var c = breadboardYuzu(svg), t = new THREE.CanvasTexture(c);
        t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
        return new THREE.MeshStandardMaterial({ map: t, bumpMap: new THREE.CanvasTexture(c.kabartma), bumpScale: 0.6,
          transparent: true, roughness: 0.62 });
      })());
    yuz.rotation.x = -Math.PI / 2; yuz.position.set(2.95, 0.0015, 1.43); yuz.receiveShadow = true;
    sahne.add(yuz);

    // Kart: SVG'deki kart resminin matrisiyle, pin başlıklarının üstünde
    var kart = new THREE.Group(); kart.matrixAutoUpdate = false;
    kart.add(golgeli(M.kart));
    /* Bakır yollar (blender/deneyap.py) çift taraflı ince şerit: kendi üstüne gölge düşürmesin. */
    M.kart.traverse(function (n) { if (n.isMesh && /^yollar/.test(n.name)) { n.castShadow = false; n.material.side = THREE.FrontSide; } });
    /* Lehim maskesi: koyu ve doygun kırmızı (pcbKoyulastir; kumanda kolunun PCB'si de aynı kuraldan geçer). */
    pcbKoyulastir(M.kart);
    var baslik = new THREE.MeshStandardMaterial({ color: 0x1B1F24, roughness: 0.6 });
    /* Pin başlıkları: gerçeğindeki gibi pin başına bir siyah plastik blok (2.54 mm adım,
       aralarında ince yarık), her pedin altında. Pedler board-svg.js: sol 12 (y 100.7 + i·15.4),
       sağ 15 (y 54.5 + i·15.4), ped boyu 7 → merkez +3.5. */
    var blok = new THREE.BoxGeometry(0.13, KART_Y, 0.146);
    var BASLIK = [[20.5, 100.7, 12], [151.5, 54.5, 15]], baslikBloklari = [];   // dizi: test kancası engeller()
    BASLIK.forEach(function (b) {
      for (var i = 0; i < b[2]; i++) {
        var h = new THREE.Mesh(blok, baslik);
        h.position.set(b[0] * S, -KART_Y / 2, (b[1] + 3.5 + i * 15.4) * S); h.castShadow = true; h.receiveShadow = true; kart.add(h);
        baslikBloklari.push(h);
      }
    });
    /* Pin iğneleri (blender/parca3b.py → igne.glb, 2026-10-19): blokların altından deliğe giren metal uç.
       Kart takılırken havadayken görünür; oturunca uçlar yerel Y −0.15'te (dünya −0.08), tahta (0..−0.09)
       örter. Malzeme glb'den (kartın üstündeki pin uçlarının pin_ucu'su). Gölge düşürmez: çok ince,
       gölge dokusunda leke yapar. clone(true) geometri ve malzemeyi paylaşır. */
    var igneSay = 0;
    if (M.igne) BASLIK.forEach(function (b) {
      for (var i = 0; i < b[2]; i++) {
        var ig = M.igne.clone(true);
        ig.position.set(b[0] * S, -KART_Y, (b[1] + 3.5 + i * 15.4) * S);
        ig.traverse(function (n) { if (n.isMesh) { n.castShadow = false; n.receiveShadow = true; } });
        kart.add(ig); igneSay++;
      }
    });
    kartYazilari(function (c) {
      if (!c || calisiyor === false) return;   // sahne bu arada söküldüyse (yoket)
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      var d = new THREE.Mesh(new THREE.PlaneGeometry(1.40, 2.68), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      d.rotation.x = -Math.PI / 2; d.position.set(0.86, 0.0032, 1.60); kart.add(d);
      /* ESP32-S2 baskısı çipin üst yüzünde (BoardSVG.KONUM.cip; çip 2.3 birim yüksek, yazı katmanını
         örter): aynı dokunun çip bölgesi çipin üstüne ikinci düzlem olarak basılır. */
      var C = BoardSVG.KONUM.cip, g = new THREE.PlaneGeometry(C.w * S, C.h * S), uv = g.attributes.uv;
      for (var i = 0; i < uv.count; i++) {
        uv.setXY(i, (C.x - 16 + uv.getX(i) * C.w) / 140, 1 - (C.y - 26 + (1 - uv.getY(i)) * C.h) / 268);
      }
      var e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      e.rotation.x = -Math.PI / 2; e.position.set((C.x + C.w / 2) * S, 0.0232, (C.y + C.h / 2) * S); kart.add(e);
      if (renderer.initTexture) renderer.initTexture(t);
      /* Yazı katmanının malzemesi sahne kurulduktan SONRA geliyor (resim yüklenince): boş tezgahta kart gizli
         olduğundan shader'ı kartın ilk göründüğü karede (takmanın getir evresi) derleniyordu, yazılımsal
         WebGL'de ~1-1.4 sn donma (ölçüldü). Burada, kart daha gelmeden derlenir; doku da şimdi yüklenir. */
      renderer.compile(sahne, kamera);
    });
    sahne.add(kart);

    /* Kart takma yalnız kartın parça olduğu derslerde (1.4'te #wd-part-kart yok: halka kurulmaz). kartParca
       burada kullanılamaz: aşağıda (kartDurum'la) atanıyor, var yukarı taşınır ama değeri henüz undefined. */
    var KART_TAK_ACIK = !!(svg.querySelector('#wd-part-kart') && window.Hareket && Hareket.kartPoz);
    /* Takma işaretleri (hareket.js KART_TAK; 2026-10-19). Işık EKLENMEZ (yukarı: ışık sayısı değişince ~1.2 sn
       donma); delik başına 10×10 birimlik parıltı dörtgeni, katman başına TEK ağ. Renk 2B dalgasıyla aynı (#FFC531).
       renderOrder 2: breadboard malzemeleri her karede saydam yapılıyor (kare()), sırası verilmeyen işaret onların
       altında silinir. */
    var KD = WiringDiagram.KART_DELIK || { hedef: [], bos: [], halkaYerel: [] };
    var isikDoku = (function () {
      var c = document.createElement('canvas'); c.width = c.height = 64;
      var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
    function isikKatman(noktalar) {
      var poz = [], uv = [], ix = [], r = 0.05, Y = 0.003;
      noktalar.forEach(function (p, i) {
        var X = p[0] * S, Z = p[1] * S, k = i * 4;
        poz.push(X - r, Y, Z - r, X + r, Y, Z - r, X + r, Y, Z + r, X - r, Y, Z + r);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        ix.push(k, k + 2, k + 1, k, k + 3, k + 2);   // normal +Y (yukarı bakar; elle doğrulandı)
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xFFC531, map: isikDoku, transparent: true,
        opacity: 0, depthWrite: false, toneMapped: false }));
      m.renderOrder = 2; m.visible = false; sahne.add(m);
      return m;
    }
    var hedefIsik = isikKatman(KD.hedef), bosIsik = isikKatman(KD.bos);
    /* "İki ucundan eşit bastır": kartın iki ucunda sarı halka (1.1 Adım 4'teki .ks-parmak dili: #FFD23F, %22 dolgu).
       Kart grubunda, PCB'nin hemen üstünde (yerel Y 0.006; yazı katmanı 0.0032); derinlik testi AÇIK. Çevresinde
       halkayı kapatacak yüksek parça yok (USB kabuğu y ≤ 53, halka 53.5..72.5). */
    var halkalar = (KART_TAK_ACIK ? KD.halkaYerel : []).map(function (p) {
      var mat = function () { return new THREE.MeshBasicMaterial({ color: 0xFFD23F, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }); };
      var dolgu = new THREE.Mesh(new THREE.CircleGeometry(0.07, 32), mat()), cember = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.095, 40), mat());
      dolgu.renderOrder = cember.renderOrder = 3;
      var g = new THREE.Group(); g.add(dolgu, cember);
      g.rotation.x = -Math.PI / 2; g.position.set(p[0] * S, 0.006, p[1] * S); g.visible = false; kart.add(g);
      return { g: g, dolgu: dolgu.material, cember: cember.material };
    });

    /* Laptop (blender/laptop.py, 2026-10-14). Arda: "kartın yanında bilgisayar ucuz ve küçük kaldı"
       → "Büyük, köşesi kadraj dışı". Model gerçek 14" oranında, kendi yerelinde (orijin taban izinin
       ortası, +x port yanı, +z ekranın baktığı yön); sahne yerini, dönüşünü ve ölçeğini burada verir.
       Tezgâhın solunda, ekranı kameraya biraz dönük; sol ön köşesi kadrajın dışına taşar. Kablo sağ
       yandaki takılı fişin ucundan ('kablo_cikis') başlar. */
    var LAPTOP = { x: -0.96, z: 2.93, don: THREE.MathUtils.degToRad(12), olcek: 0.76 };
    var laptop = new THREE.Group(); laptop.add(golgeli(M.laptop));
    laptop.position.set(LAPTOP.x, MASA_Y, LAPTOP.z); laptop.rotation.y = LAPTOP.don; laptop.scale.setScalar(LAPTOP.olcek);
    sahne.add(laptop); laptop.updateMatrixWorld(true);
    var kabloCikis = M.laptop.getObjectByName('kablo_cikis');
    var laptopFis = M.laptop.getObjectByName('lt_fis');   // takılı fiş (laptop.py: malzemeye göre birleşik ağ)
    var kabloBas = kabloCikis ? kabloCikis.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(-0.4, MASA_Y + 0.05, 1.5);
    var kabloYon = new THREE.Vector3(1, 0, 0).applyQuaternion(laptop.quaternion);   // fişten dışarı (yerel +x)
    var ekranTuval = document.createElement('canvas'); ekranTuval.width = 512; ekranTuval.height = 320;
    var ekranDoku = new THREE.CanvasTexture(ekranTuval); ekranDoku.encoding = THREE.sRGBEncoding;
    ekranDoku.flipY = false;   // glTF UV'leri ters eksenli: yoksa başlık altta kalıyordu
    // Ekran gerçekten ışık saçar: tonlamasız (ACES parlak IDE renklerini soldurmasın).
    laptop.traverse(function (n) { if (n.isMesh && /ekran/.test(n.name)) n.material = new THREE.MeshBasicMaterial({ map: ekranDoku, toneMapped: false }); });

    // Fiş + Type-C kablo
    // Fiş ölçüsü (test kancası, bilgi().kart.fisOlcu; SVG birimi): blender/fis_olcu.py glb'ye gerçekten girdi mi.
    // glTF Y-yukarı: Blender z → three Y, Blender y → three −Z. x = 0 gövdenin ön yüzü (2026-10-20 gerçek Type-C: metal
    // kabuk +x'te 0..34.25, takılıyken tamamı soketin içinde; ucX = Box3 max.x = metalin ucu), merkez yüksekliği 6.
    var fk = new THREE.Box3().setFromObject(M.fis), fs = fk.getSize(new THREE.Vector3());
    var fisOlcu = { boy: +(fs.x / S).toFixed(1), en: +(fs.z / S).toFixed(1), kalin: +(fs.y / S).toFixed(1), ucX: +(fk.max.x / S).toFixed(2), merkezY: +((fk.min.y + fk.max.y) / 2 / S).toFixed(2) };
    var fis = golgeli(M.fis); sahne.add(fis);
    /* Fişin soketten dışarı payı (dünya birimi, `dis` yönünde; nokta ağzın 2 birim içinden alınır, fisGuncelle):
       takılı 0.02 → gövdenin ön yüzü (yerel x = 0) tam ağızda, metal kabuk (34.25) soketin içinde. Çekik 0.60 → ön yüz
       ağızdan 58 birim, metalin ucu 60 − 2 − 34.25 = 23.75 birim dışarıda (2026-10-20; eski 0.34 gerçek Type-C oranındaki
       (34.25 birim) metalin ucunu tam ağızda bırakıyordu, fiş yarı takılı görünüyordu). FIS_ARKA: kablonun girdiği nokta
       ön yüzden 0.52 geride, boyun ucunun (fis_olcu.py çıkış 54) 2 birim içi: dikiş görünmesin. */
    var FIS_PAY = { takili: 0.02, cekik: 0.60 }, FIS_ARKA = 0.52;
    var KABLO_R = 0.021;   // USB kablosunun yarıçapı (dünya birimi; test kancası kabloCevre de verir)
    /* Veri topu kablonun iki katı kalın (2026-10-22, Görev F). Top kablonun orta çizgisinde akar; eskiden 0.018'di (kablo
       0.021) ve opak borunun içinde kalıp hiç görünmüyordu. 2 × KABLO_R ≈ 2B'deki .wd-data topu (r 4 birim = 0.04): kablonun
       iki yanından net taşar, fişten (boyun r 5 birim, gövde 10 kalın) ve karttan küçük kalır. 1.5 ve 1.75 katı denendi,
       top değil kabloya takılı mavi halka gibi görünüyordu. Test: test-sahne3b.mjs "Veri topu kablodan net kalın" + render. */
    var VERI_R = 2 * KABLO_R;
    var kabloMat = new THREE.MeshStandardMaterial({ color: 0xE9ECEF, roughness: 0.45 });
    var kablo = null, kabloEgri = null, kabloDurum = null;
    var veri = [0, 1, 2].map(function () {
      var v = new THREE.Mesh(new THREE.SphereGeometry(VERI_R, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4DA3FF }));
      sahne.add(v); return v;
    });

    // Parçalar
    var bacakMat = new THREE.MeshStandardMaterial({ color: 0xD8DDE3, metalness: 1, roughness: 0.28 });
    var elektronMat = new THREE.MeshBasicMaterial({ color: 0xFFD23F });
    var parca = {};
    var parcaAdlari = Array.prototype.map.call(svg.querySelectorAll('[id^="wd-part-"]'), function (e) { return e.id.slice(8); })
      .filter(function (ad) { return ad !== 'kart'; });   // kart kendi yolundan (kartGuncelle)

    function tup(noktalar, r, mat) {
      var e = new THREE.CatmullRomCurve3(noktalar);
      var m = new THREE.Mesh(new THREE.TubeGeometry(e, Math.max(24, noktalar.length * 8), r, 10, false), mat);
      m.castShadow = true; m.userData.egri = e;
      return m;
    }
    function delikler(ad) { return (WiringDiagram.TAK_DELIK || {})[ad] || null; }

    function ledKur(ad) {
      var d = delikler(ad); if (!d) return null;
      var g = new THREE.Group();
      var govde = M.led.clone(true);
      var mat = null;
      govde.traverse(function (n) { if (n.isMesh) { mat = mat || n.material.clone(); n.material = mat; n.castShadow = true; } });
      // Blender'daki geçirgenlik three'de camsı, soluk pembe yapıyordu: dolu epoksi.
      mat.transmission = 0; mat.transparent = false; mat.opacity = 1; mat.roughness = 0.32; mat.envMapIntensity = 0.5;
      // Gerçek 5 mm LED: buzlu (dağıtıcı) epoksi + üstte parlak cila — sönükken koyu, cam gibi parlak yansıma.
      mat.clearcoat = 1; mat.clearcoatRoughness = 0.06;
      /* Trafik lambası modülünün LED'i (Ders 1.6): bacak yok, modülün kartına lehimli. Modelin
         yatık koordinatında (kubbe yukarı, LED'in yeri x MODUL_LED_X, y 231, kart yüzü z 6)
         kurulur, sonra modülle aynı dönüşle ayağa kalkar: kubbe çocuğa bakar. Işığı aşağıdaki
         ortak döngü yakar. */
      if (d[0][2] === 'modul') {
        var don = modulDonusu(); if (!don) return null;
        govde.scale.setScalar(0.6);
        govde.position.set(MODUL_LED_X[d[0][3]] * S, 6 * S, 231 * S);
        govde.updateMatrix(); govde.applyMatrix4(don);
        g.add(govde);
        var mIsik = ledIsik[ad];
        if (!mIsik) { mIsik = new THREE.PointLight(0xff3b26, 0, 1.4, 2); g.add(mIsik); }
        mIsik.position.copy(new THREE.Vector3(MODUL_LED_X[d[0][3]] * S, 40 * S, 231 * S).applyMatrix4(don));
        g.userData = { tur: 'led', mat: mat, isik: mIsik };
        return g;
      }
      var a = nokta(d[0][0], d[0][1]), k = nokta(d[1][0], d[1][1]);
      var orta = a.clone().add(k).multiplyScalar(0.5), yon = k.clone().sub(a).normalize();
      var H = 0.14;
      govde.position.copy(orta).setY(H);
      govde.rotation.y = -Math.atan2(yon.z, yon.x);   // flanşın düz kesiği (+x) katot deliğine baksın
      g.add(govde);
      // Uzun (+) bacak dizden kıvrılır, kısa (−) düz iner — gerçek LED gibi.
      g.add(tup([orta.clone().addScaledVector(yon, -0.06).setY(H), a.clone().setY(H * 0.55), a.clone().setY(0.02), a.clone().setY(-0.03)], 0.011, bacakMat));
      g.add(tup([orta.clone().addScaledVector(yon, 0.06).setY(H), k.clone().setY(H * 0.6), k.clone().setY(-0.03)], 0.011, bacakMat));
      // Işık grupta DEĞİL sahnede kalır: grup gizlenince (geri gidince) görünmez ışık
      // sayılmaz ve sayı yine değişirdi. Söndürmek için yalnız parlaklık sıfırlanır.
      var isik = ledIsik[ad];
      if (!isik) { isik = new THREE.PointLight(0xff3b26, 0, 1.4, 2); g.add(isik); }
      isik.position.copy(orta).setY(H + 0.3);
      g.userData = { tur: 'led', mat: mat, isik: isik };
      return g;
    }
    function direncKur(ad) {
      var d = delikler(ad); if (!d) return null;
      var g = new THREE.Group();
      var a = nokta(d[0][0], d[0][1]), b = nokta(d[1][0], d[1][1]);
      var orta = a.clone().add(b).multiplyScalar(0.5), yon = b.clone().sub(a).normalize(), H = 0.085;
      // Ders 3.1: 10K pull-down direnci kendi bantlarıyla (blender/buton.py).
      var govde = golgeli((ad === 'direnc-10k' && M.direnc10k ? M.direnc10k : M.direnc).clone(true));
      /* 1.5/1.6: − rayından j satırına, iki delik arası 0.24 — yatık direnç sığmaz. Gerçek
         kitlerdeki gibi DİK durur: gövde ray deliğinin üstünde ayakta, alt bacak dümdüz
         raya, üst bacak tepeden kıvrılıp öbür deliğe iner. */
      if (a.distanceTo(b) < 0.3) {
        var o = 0.7, yr = 0.19 * o, alt = 0.06, cy = alt + yr, tepe = cy + yr;
        govde.scale.setScalar(o);
        govde.rotation.set(0, 0, Math.PI / 2);   // modelin ekseni yerel x → dikey
        govde.position.copy(a).setY(cy);
        g.add(govde);
        g.add(tup([a.clone().setY(alt + 0.01), a.clone().setY(alt * 0.5), a.clone().setY(-0.03)], 0.009, bacakMat));
        g.add(tup([a.clone().setY(tepe - 0.01), a.clone().setY(tepe + 0.05), a.clone().lerp(b, 0.5).setY(tepe + 0.08),
                   b.clone().setY(tepe + 0.03), b.clone().setY(tepe * 0.5), b.clone().setY(-0.03)], 0.009, bacakMat));
        g.userData = { tur: 'direnc' };
        return g;
      }
      /* Gövde 0.38 birim (blender/parca3b.py). Kısa aralıkta gövde sığacak kadar küçülür,
         bacaklar geriye kıvrılmasın. */
      var olcek = Math.min(1, (a.distanceTo(b) - 0.06) / 0.38), yari = 0.19 * olcek;
      govde.scale.setScalar(olcek);
      govde.position.copy(orta).setY(H);
      govde.rotation.y = -Math.atan2(yon.z, yon.x);
      g.add(govde);
      [[a, -1], [b, 1]].forEach(function (u) {
        var uc = orta.clone().addScaledVector(yon, u[1] * yari).setY(H);
        g.add(tup([uc, u[0].clone().setY(H), u[0].clone().setY(H * 0.4), u[0].clone().setY(-0.03)], 0.009, bacakMat));
      });
      g.userData = { tur: 'direnc' };
      return g;
    }
    /* Trafik lambası modülü (Ders 1.6): Blender modeli (blender/trafik-modul.py) yatık çizildi,
       pinleri +x, şemanın ~0.6 katı. 2026-10-07'den beri breadboard'a takılı (Arda: "trafik
       ışığını breadboard'a tak"): yatay başlıkla takılınca modül DİK durur. Dönüş 2B görselle
       (DIK=1) aynı: pin yönü aşağı, ön yüz çocuğa (+z), R tarafı sağa; pin adımı breadboard'unkine
       büyür (gerçek boy). GND pininin başlık altı TAK_DELIK.modul[0] deliğine oturur. */
    var MODUL_PIN_Y = [217.1, 226.4, 235.6, 244.9], MODUL_LED_X = [-138, -90, -42];
    var MODUL_K = 15.4 / ((MODUL_PIN_Y[3] - MODUL_PIN_Y[0]) / 3);
    function modulDonusu() {
      var d = delikler('modul'); if (!d) return null;
      var R = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
      var m = R.multiply(new THREE.Matrix4().makeScale(MODUL_K, MODUL_K, MODUL_K));
      var p0 = new THREE.Vector3(21 * S, 9.5 * S, MODUL_PIN_Y[3] * S).applyMatrix4(m);   // GND pini, başlığın altı
      return new THREE.Matrix4().makeTranslation(d[0][0] * S - p0.x, -p0.y, d[0][1] * S - p0.z).multiply(m);
    }
    function modulKur() {
      var don = modulDonusu(); if (!M.trafik || !don) return null;
      var g = new THREE.Group();
      var m = golgeli(M.trafik.clone(true));
      m.applyMatrix4(don);
      g.add(m);
      g.userData = { tur: 'modul' };
      return g;
    }
    /* Ders 3.1 butonu (blender/buton.py): kanalın üstünde, dört bacak deliklerde. Kapak ayrı
       obje: 2B'de .is-basili olunca aşağı iner. */
    function butonKur() {
      var d = delikler('buton'); if (!d || !M.buton) return null;
      var g = new THREE.Group();
      var m = golgeli(M.buton.clone(true));
      m.position.copy(nokta((d[0][0] + d[1][0]) / 2, (d[0][1] + d[1][1]) / 2, 0.02));
      g.add(m);
      var kapak = null;
      m.traverse(function (n) { if (!kapak && /buton_kapak/.test(n.name)) kapak = n; });
      g.userData = { tur: 'buton', kapak: kapak, kapakY: kapak ? kapak.position.y : 0 };
      return g;
    }
    /* Jumper'ın altındaki AYAKTA direnç (Ortak kırmızıları 2026-11-05; Kurallar: 3B'de kablo hiçbir parçanın içinden geçmez).
       Ders 3.1/6.2'nin D10 kablosu 2B'de 25. sütun boyunca iner; o sütunda − rayından j'ye dik duran 10K direnç var (gövde ray
       deliğinin üstünde, üst bacak tepeden j'ye kıvrılır; direncKur). Sabit kemer (uca doğru ≈ 0,35) direncin kutusunun
       (y −0,03…0,415) içinden geçiyordu; 3.1/6.x'in D9 ve 1.5'in D9/D10 kablosu da LED'in sütununa inerken komşu sütundaki dik
       direncin üst bacağını kesiyordu (tests/test-sahne3b.mjs "jumper" bölümü). Tel 2B'deki yolunu (planda) aynen izler; yalnız YÜKSEKLİĞİ, planda direncin kutusunun
       (tüp yarıçapı + pay kadar geniş) üstünde kalan noktalarda kutunun tepesinin üstüne çıkar, kutunun dışında eğimle (EGIM)
       eski kemerine iner: gerçekte de tel dik direncin üstünden aşar. Engel yoksa ya da tel zaten üstündeyse hiçbir nokta
       değişmez (öbür derslerin kabloları aynı kalır). Uçlardaki dört nokta (delik + Dupont gövdesinin tepesi) yerinde kalır.
       Direncin kutusu kendi kurucusundan (direncKur; düşüş bitince yeri bu), bir kez hesaplanır. */
    var dikEngel = null;
    function dikEngeller() {
      if (dikEngel) return dikEngel;
      dikEngel = [];
      Object.keys(WiringDiagram.TAK_DELIK || {}).forEach(function (ad) {
        if (!/^(direnc|resistor)/.test(ad) || !svg.querySelector('#wd-part-' + ad)) return;
        var d = delikler(ad);
        if (!d || nokta(d[0][0], d[0][1]).distanceTo(nokta(d[1][0], d[1][1])) >= 0.3) return;   // yatık direnç alçak, tel zaten üstünde
        var o = direncKur(ad); if (!o) return;
        o.updateMatrixWorld(true);
        dikEngel.push(new THREE.Box3().setFromObject(o));
      });
      return dikEngel;
    }
    function engelUstunden(n, r) {
      var E = dikEngeller(); if (!E.length) return;
      // Yalnız telin GERÇEKTEN girdiği kutular (eğrinin 200 örneği, uçlardaki delik + gövde tepesi hariç): dirence yalnız
      // yakın geçen kablolar (ör. 1.5'in d9 ↔ direnc-2, açıklık 0,006) değişmez.
      var orn = new THREE.CatmullRomCurve3(n).getSpacedPoints(199).slice(8, -8);
      E = E.filter(function (k) { return orn.some(function (p) { return k.clone().expandByScalar(r).containsPoint(p); }); });
      if (!E.length) return;
      var PAY = r + 0.03, EGIM = 1.2, i;
      for (i = 2; i < n.length - 2; i++) {
        var p = n[i];
        E.forEach(function (k) {
          var dx = Math.max(k.min.x - PAY - p.x, 0, p.x - k.max.x - PAY), dz = Math.max(k.min.z - PAY - p.z, 0, p.z - k.max.z - PAY);
          p.y = Math.max(p.y, k.max.y + PAY - EGIM * Math.hypot(dx, dz));
        });
      }
      /* Çukur yok: kemerin tepesiyle direncin üstü arasında tel inip yeniden kalkmasın (yükseltme tek başına, uca doğru inen
         kemerde bir tümsek bırakıyordu; kareyle görüldü). Her nokta, solundaki ve sağındaki en yüksek noktanın küçüğünden alçak
         olmaz: tel kalkar, düz gider, direncin üstünden aşar, iner. */
      var sol = [], sag = [], a = -Infinity;
      for (i = 2; i < n.length - 2; i++) { a = Math.max(a, n[i].y); sol[i] = a; }
      a = -Infinity;
      for (i = n.length - 3; i >= 2; i--) { a = Math.max(a, n[i].y); sag[i] = a; }
      for (i = 2; i < n.length - 2; i++) n[i].y = Math.max(n[i].y, Math.min(sol[i], sag[i]));
    }
    function jumperKur(el, ad) {
      var yol = el.querySelector('.wd-wire'); if (!yol) return null;
      var d = delikler(ad);
      var mat = svgMatris(svg, yol), L = yol.getTotalLength(), N = 28, n = [];
      for (var i = 0; i <= N; i++) {
        var p = yol.getPointAtLength(L * i / N), q = new DOMPoint(p.x, p.y).matrixTransform(mat);
        var t = i / N, h = 0.03 + 0.2 * Math.pow(Math.sin(Math.PI * t), 0.6);
        n.push(nokta(q.x, q.y, h));
      }
      /* Uçlar Dupont başlığı (Arda, 2026-10-05: "daha gerçekçi"): kare siyah plastik gövde,
         altından deliğe giren metal iğne; tel gövdenin TEPESİNDEN dikey çıkıp kavis yapar. */
      var GOVDE_UST = 0.27;
      if (d) {
        n[0] = nokta(d[0][0], d[0][1], GOVDE_UST);
        n[1].y = Math.max(n[1].y, GOVDE_UST + 0.08);
        for (var j = 2; j < N - 1; j++) n[j].y += GOVDE_UST - 0.03;
        n[N] = nokta(d[1][0], d[1][1], GOVDE_UST);
        n[N - 1].y = Math.max(n[N - 1].y, GOVDE_UST + 0.08);
        n.splice(1, 0, n[0].clone().setY(GOVDE_UST + 0.06));
        n.splice(n.length - 1, 0, n[n.length - 1].clone().setY(GOVDE_UST + 0.06));
        engelUstunden(n, 0.02);
      }
      // Ortam yansıması açık renge çekiyordu (kırmızı pembe, siyah gri): yansıma kısık, mat plastik.
      var cMat = new THREE.MeshStandardMaterial({ color: renk(yol.getAttribute('stroke'), '#D6273A'), roughness: 0.55, envMapIntensity: 0.25 });
      var g = new THREE.Group();
      var t = tup(n, 0.02, cMat); g.add(t);
      var ucMat = new THREE.MeshStandardMaterial({ color: 0x15171B, roughness: 0.42 });
      var ignMat = new THREE.MeshStandardMaterial({ color: 0xD9DEE4, metalness: 1, roughness: 0.25 });
      [n[0], n[n.length - 1]].forEach(function (p) {
        if (!d) return;
        var u = new THREE.Mesh(new THREE.BoxGeometry(0.1, GOVDE_UST - 0.02, 0.1), ucMat);
        u.position.copy(p).setY(0.02 + (GOVDE_UST - 0.02) / 2); u.castShadow = true; g.add(u);
        var boyun = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 10), ucMat);   // telin girdiği kılıf ağzı
        boyun.position.copy(p).setY(GOVDE_UST + 0.02); g.add(boyun);
        var ig = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.018), ignMat);
        ig.position.copy(p).setY(-0.01); g.add(ig);
      });
      var el3 = [0, 1].map(function () { var s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), elektronMat); g.add(s); return s; });
      g.userData = { tur: 'jumper', tup: t, egri: t.userData.egri, elektron: el3, toplam: t.geometry.index.count };
      t.geometry.setDrawRange(0, 0);
      return g;
    }

    /* ---------------- Ders 6.x: kumanda kolu ve JST uçlu I2C kablosu (talimat task-3-talimat-6x-3b.md §1.2) ----------------
       3B, 2B'nin AYNISINI gösterir: her yer 2B'nin kaynağından (SVG DOM, WiringDiagram.KUMANDA, BoardSVG.KONUM) ya da glb'nin adlı
       düğümünden okunur; 6.x için yer sayısı ve el sabiti yazılmaz (tests/test-ders-butunluk.mjs statik denetim). */
    /* Kolun dinlenme pozu (düşüş hareketinin dışında): grup yalnız yükseklikte oynar, okumalar y = 0'da yapılır. */
    function dinlenmede(o, f) {
      var y = o.position.y; o.position.y = 0; o.updateMatrixWorld(true);
      var r = f(); o.position.y = y; o.updateMatrixWorld(true);
      return r;
    }
    function kumandaKur(el) {
      var K = WiringDiagram.KUMANDA, img = el.querySelector('.wd-kumanda-render'), duzen = svg.querySelector('#wd-kumanda-duzen');
      if (!M.kumanda || !K || !img || !duzen) return null;
      var s = +duzen.getAttribute('data-olcek') || 1, kd = K.OLCU.kadraj, km = kumandaModel(M), o = km.o;
      /* Yerleşim SVG'den, HİÇ OYNAMAYAN ebeveynin matrisiyle (#wd-kumanda-duzen; resmin x/y'si onun kullanıcı uzayında). Resmin ya
         da #wd-part-kumanda'nın CTM'i KULLANILMAZ: Koydum'da .wd-drop.is-placing CSS animasyonu (translateY(−16px) scale(0.93),
         460 ms) ve Hareket'in satır içi takma dönüşümü onlara girer (çürütücü M-7). PCB yereli → sahne: düzen · T(PCB'nin sol üst
         köşesi = resmin köşesi − kadraj·s) · ölçek s. */
      var yer = matris4(svgMatris(svg, duzen))
        .multiply(new THREE.Matrix4().makeTranslation((+img.getAttribute('x') - kd[0] * s) * S, 0, (+img.getAttribute('y') - kd[1] * s) * S))
        .multiply(new THREE.Matrix4().makeScale(s, s, s));
      yer.decompose(o.position, o.quaternion, o.scale);
      /* Masada PİN UÇLARIYLA durur (§7 K6: teknik resim + resmî yan görünüş; PCB masadan 10 mm yukarıda): modelin en alçak noktası
         (pin uçları) masaya; sayı yazılmaz. */
      o.position.y += MASA_Y - new THREE.Box3().setFromObject(o).min.y;
      var g = new THREE.Group(); g.add(o);
      /* "İtik" halkası (Ders 6.2; §7 K2): 2B'nin yönsüz .wd-kol-itik halkasının aynası, eteğin alt kenarı (kol_halka) yüksekliğinde,
         merkez SVG'den (düzenin matrisiyle); görünürlük her karede #wd-part-kumanda.is-kol-itik'ten. Kol hiç eğilmez. */
      var itik = el.querySelector('.wd-kol-itik'), halka = null;
      if (itik && km.capa.kol_halka) {
        g.updateMatrixWorld(true);
        halka = halkaAynasi(itik, km.capa.kol_halka.getWorldPosition(new THREE.Vector3()).y, svgMatris(svg, duzen));
        halka.mesh.visible = false; g.add(halka.mesh);
      }
      km.halka = halka;
      g.userData = { tur: 'kumanda', model: km, halka: halka };
      return g;
    }

    /* 2B halkasının 3B aynası: adım işareti (§7 K18) ve 6.2 "itik" halkası (§7 K2) için TEK yardımcı. Yatay torus: yarıçap halkanın
       r'si, tüp yarıçapı stroke-width / 2 (40°'den düz halka ön/arka yayda ≈ 2,4 px'e incelirdi); yer SVG'den (cx, cy → kök). Işık
       EKLENMEZ (ışık sayısı değişince bütün malzemeler yeniden derlenir), MeshBasicMaterial, tonlamasız, derinliğe yazmaz,
       derinlik testi açık (cismin arkasında kalan yay görünmez). Nabız, renk ve görünürlük her karede 2B'den (halkaGuncelle). */
    function halkaAynasi(daire, yukseklik, m) {
      var cs = getComputedStyle(daire), mm = m || svgMatris(svg, daire), olcek = Math.sqrt(Math.abs(mm.a * mm.d - mm.b * mm.c));
      var r0 = (parseFloat(daire.getAttribute('r')) || 1) * olcek, sw = (parseFloat(cs.strokeWidth) || 2) * olcek;
      var p = new DOMPoint(+daire.getAttribute('cx'), +daire.getAttribute('cy')).matrixTransform(mm);
      var mesh = new THREE.Mesh(new THREE.TorusGeometry(r0 * S, sw / 2 * S, 8, 48),
        new THREE.MeshBasicMaterial({ color: renk(cs.stroke, '#1D4ED8'), transparent: true, depthWrite: false, toneMapped: false }));
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(p.x * S, yukseklik, p.y * S); mesh.renderOrder = 3;
      return { mesh: mesh, daire: daire, r0: r0, olcek: olcek, x: p.x, y: p.y };
    }
    /* Her kare: görünürlük, hesaplanmış r (board-svg.css wd-pulse: halka yarıçapına yatay ölçekle; tüpün yatay kalınlığı da en çok
       ×1,35 olur, 2B'de stroke-width sabit: kabul), stroke-opacity × opacity (nabız ve 220 ms'lik yanış) ve stroke (--wd-accent). */
    function halkaGuncelle(h, gorun) {
      h.mesh.visible = gorun;
      if (!gorun) return;
      var cs = getComputedStyle(h.daire), r = parseFloat(cs.r), so = parseFloat(cs.strokeOpacity), op = parseFloat(cs.opacity);
      var k = isFinite(r) && r > 0 ? r * h.olcek / h.r0 : 1;
      h.mesh.scale.set(k, k, 1);
      h.mesh.material.opacity = (isFinite(so) ? so : 1) * (isFinite(op) ? op : 1);
      h.mesh.material.color.copy(renk(cs.stroke, '#1D4ED8'));
    }

    /* Kartın I2C ucu (§1.2 uç çözücü; §7 K4, K5). PLANDA BoardSVG.KONUM.jst (ağız: soket kutusunun −x kenarının ortası) + kartın
       matrisi (fisGuncelle'nin USB kalıbı); fiş kart yerelinde +x yönünde girer. YÜKSEKLİK ve ÖLÇEK kart glb'sinin jst (I2C soketi)
       ve pcb (levha) düğümlerinden, el sabiti yok: kart modelinde soket yükseklikçe gerçeğinin ×0,28'i (5,0 birim ↔ 17,6), fiş
       aynı oranda inceltilir (USB fişinin ×0,39 emsali); fişin alt yüzü levhanın 0,01 birim üstünde (ağız oyuğunun ortasına
       konsaydı ağzın dışındaki 3,7 birimi levhaya 0,214 birim gömülürdü). Kart dinlenme pozunda (KART_Y). */
    function kartI2cAgzi() {
      var J = BoardSVG.KONUM && BoardSVG.KONUM.jst, img = svg.querySelector('#wd-board image.bsvg-render');
      var soket = M.kart.getObjectByName('jst'), levha = M.kart.getObjectByName('pcb'), agizDugum = M.jst && M.jst.getObjectByName('jst_agiz');
      if (!J || !img || !soket || !levha || !agizDugum) return null;
      var km = svgMatris(svg, img);
      var a = new DOMPoint(J.x, J.y + J.h / 2).matrixTransform(km), b = new DOMPoint(J.x + 10, J.y + J.h / 2).matrixTransform(km);
      var sk = yerelKutu(M.kart, soket), lk = yerelKutu(M.kart, levha), fk = new THREE.Box3().setFromObject(M.jst);
      var olcekY = (sk.max.y - sk.min.y) / (2 * agizDugum.position.y);
      var kok = lk.max.y + 0.01 * S - fk.min.y * olcekY;   // fişin kökü, kart yereli (alt yüz = levha + 0,01 birim)
      return { uc: 'kart', agiz: nokta(a.x, a.y, KART_Y + kok + agizDugum.position.y * olcekY),
        giris: new THREE.Vector3(b.x - a.x, 0, b.y - a.y).normalize(), olcekY: olcekY };
    }

    /* JST uçlu kablo türü (Ders 6.1+ I2C kablosu; jumper DEĞİL). Uçlar JST_KABLOLAR[ad]()'dan: iki uç, her biri { agiz (dünya,
       ağzın ortası), giris (fişin giriş yönü, yatay birim), olcekY }; fişin jst_agiz düğümü ağzın ortasına, yerel +x giriş yönüne.
       Merkez çizgi 2B'nin TEK kaynağı #wd-path-i2c (.wd-kalem-yolu: iki fişin arka yüzleri arası), N = 120 örnek (jumperKur kalıbı).
       Dört tel KUMANDA.OLCU.tel'in sırası, ofs'u ve adıyla; renk SVG'nin .wd-i2c-tel fill'inden (ikinci renk tablosu yok); ofs
       normali 2B'nin kolSerit'indeki normal (plan düzleminde teğete dik; kablo yükselirken de yatay kalır).
       Yükseklik (§7 K3; 2B'de yok): yassı şerit gergin değil, yatar. Örneğin desteği dört telin plan izdüşümünden: herhangi biri
       (yarıçap dahil) breadboard'un plan kutusundaysa breadboard üstü, hepsi dışındaysa masa; tel desteğin r (+0,002: delik yüzü
       0,0015'te) üstünde yatar. Destek değişince (breadboard kenarı) şeridin TAMAMI kutudan çıktıktan sonra yumuşak geçişle
       (smoothstep, C1; boyu >= 2 × düşüş, en az 0,3) iner. Uçlarda tel fişin arka yüzünden fiş boyu kadar YATAY çıkar, sonra aynı
       yumuşak geçişle desteğe iner (kol pin uçlarında durduğu için kol ucunda ≈ 0,5). Hiçbir örnek desteğin altına inmez.
       Tüplerin uçları fişin 0,02 içine girer (dikiş görünmesin; USB kablosunun kalıbı). Geliş jumper kalıbı (drawRange 650 ms,
       yumusak; 2B kalemi 620 ms): kart ucundaki fiş baştan, kol ucundaki çizim bitince. Akış yok (2B'de I2C'de akış yok). */
    function yumusakAdim(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    function jstKabloKur(el, ad) {
      var uclar = JST_KABLOLAR[ad] && JST_KABLOLAR[ad](), yol = el.querySelector('.wd-kalem-yolu');
      var K = WiringDiagram[JST_KAYNAK[ad] || 'KUMANDA'], O = K && K.OLCU, agizDugum = M.jst && M.jst.getObjectByName('jst_agiz');
      if (!uclar || !yol || !agizDugum || !O || !O.tel) return null;
      var g = new THREE.Group(), fk = new THREE.Box3().setFromObject(M.jst), ay = agizDugum.position.y;
      var fisler = uclar.map(function (u) {
        var f = jstFisModel(M, u.olcekY);
        f.rotation.y = Math.atan2(-u.giris.z, u.giris.x);
        f.position.set(u.agiz.x, u.agiz.y - ay * u.olcekY, u.agiz.z);
        f.userData = { uc: u.uc, olcekY: u.olcekY, giris: u.giris.clone() };
        g.add(f); f.updateMatrixWorld(true);
        return f;
      });
      var arka = fisler.map(function (f) { return f.localToWorld(new THREE.Vector3(fk.min.x, ay, 0)); });   // tellerin başladığı yer
      var N = 120, L = yol.getTotalLength(), mt = svgMatris(svg, yol), P = [], s = [0], i, j;
      for (i = 0; i <= N; i++) { var q = yol.getPointAtLength(L * i / N), w = new DOMPoint(q.x, q.y).matrixTransform(mt); P.push(new THREE.Vector2(w.x * S, w.y * S)); }
      for (i = 1; i <= N; i++) s.push(s[i - 1] + P[i].distanceTo(P[i - 1]));
      var nrm = P.map(function (p, k) {
        var t = P[Math.min(N, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize();
        return new THREE.Vector2(-t.y, t.x);
      });
      var r = O.telCap / 2 * S, adim = O.telAdim * S, bk = new THREE.Box3().setFromObject(M.breadboard), PAY = 0.002, EN_AZ = 0.3;
      var ustBB = bk.max.y + r + PAY, ustMasa = MASA_Y + r + PAY, gecisBB = Math.max(2 * (ustBB - ustMasa), EN_AZ);
      var bbde = P.map(function (p, k) {
        return O.tel.some(function (t) {
          var x = p.x + nrm[k].x * t.ofs * adim, z = p.y + nrm[k].y * t.ofs * adim;
          return x > bk.min.x - r && x < bk.max.x + r && z > bk.min.z - r && z < bk.max.z + r;
        });
      });
      var H = s.map(function (si, k) {
        if (bbde[k]) return ustBB;
        var w = 0;
        for (j = 0; j <= N; j++) if (bbde[j]) w = Math.max(w, 1 - yumusakAdim(Math.abs(si - s[j]) / gecisBB));
        return ustMasa + (ustBB - ustMasa) * w;
      });
      var yatay = fk.max.x - fk.min.x;   // fiş boyu
      [[0, arka[0].y], [N, arka[1].y]].forEach(function (e) {
        var hu = e[1], gecis = Math.max(2 * Math.abs(hu - H[e[0]]), EN_AZ);
        H = H.map(function (h, k) {
          var d = e[0] === 0 ? s[k] : s[N] - s[k];
          return h + (hu - h) * (d <= yatay ? 1 : 1 - yumusakAdim((d - yatay) / gecis));
        });
      });
      var merkez = new THREE.CatmullRomCurve3(P.map(function (p, k) { return new THREE.Vector3(p.x, H[k], p.y); }));
      var tupler = [], teller = O.tel.map(function (t) {
        var nok = P.map(function (p, k) { return new THREE.Vector3(p.x + nrm[k].x * t.ofs * adim, H[k], p.y + nrm[k].y * t.ofs * adim); });
        nok.unshift(nok[0].clone().addScaledVector(fisler[0].userData.giris, 0.02));
        nok.push(nok[nok.length - 1].clone().addScaledVector(fisler[1].userData.giris, 0.02));
        var e = new THREE.CatmullRomCurve3(nok), cizgi = svg.querySelector('.wd-i2c-tel[data-tel="' + t.ad + '"]');
        var tup = new THREE.Mesh(new THREE.TubeGeometry(e, Math.max(96, Math.round(1.2 * N)), r, 6, false),
          new THREE.MeshStandardMaterial({ color: renk(cizgi && cizgi.getAttribute('fill'), t.renk[0]), roughness: 0.55, envMapIntensity: 0.25 }));
        tup.castShadow = true; tup.geometry.setDrawRange(0, 0); g.add(tup); tupler.push(tup);
        return { ad: t.ad, ofs: t.ofs, r: r, egri: e, tup: tup };
      });
      fisler[1].visible = false;
      g.userData = { tur: 'jst', tupler: tupler, toplam: tupler.map(function (t) { return t.geometry.index.count; }), fisler: fisler,
        teller: teller, merkez: merkez, arka: arka, kutu: fk };
      return g;
    }
    /* Parça → kurucu (glb modelli parçalar) ve JST kablosu → uç çözücü (modül düzeyindeki ad listeleriyle aynı adlar). */
    /* ---------------- Ders 7.1: M20 motor sürücü, I2C kablosu, motor ve güç telleri (robot ortak altyapısı 4i; talimat §R9.1 A) ----------------
       3B, 2B'nin AYNISINI gösterir (6.x'in kalıbı): M20'nin yeri hiç oynamayan #wd-surucu-duzen'in matrisi × 2B resmin transform
       niteliği (resmin x/y'si PCB'nin sol üst köşesinden kadraj kadar: PCB yereli = resmin kullanıcı uzayı), ağızlar ve girişler
       glb'nin adlı düğümlerinden, tel yolları SVG'den, yönler ve çip metinleri WiringDiagram.SURUCU'dan. Yer sayısı yazılmaz. */
    function surucuKur(el) {
      var img = el.querySelector('.wd-surucu-render'), duzen = svg.querySelector('#wd-surucu-duzen');
      if (!M.surucu || !img || !duzen) return null;
      var sm = surucuModel(M), o = sm.o, m = svgMatris(svg, duzen), im = img.transform.baseVal.consolidate();
      /* #wd-part-surucu .wd-drop: Koydum'daki CSS animasyonu ve Hareket'in takma dönüşümü ona girer (çürütücü M-7): resmin CTM'i
         değil, düzenin matrisi × resmin kendi dönüşümü. */
      if (im) m = m.multiply(im.matrix);
      matris4(m).decompose(o.position, o.quaternion, o.scale);
      o.position.y += MASA_Y - new THREE.Box3().setFromObject(o).min.y;   // masada, en alçak noktasıyla (kumandanın kalıbı)
      var g = new THREE.Group(); g.add(o);
      g.userData = { tur: 'surucu', model: sm };
      return g;
    }
    var MODEL_PARCALAR = { kumanda: kumandaKur, surucu: surucuKur };
    /* JST kablosunun tel ölçüsü (OLCU.tel, telAdim, telCap) hangi düzenden: kumandanın kablosu KUMANDA, sürücünün SURUCU (WiringDiagram). */
    var JST_KAYNAK = { 'kablo-i2c-surucu': 'SURUCU' };
    var JST_KABLOLAR = {
      /* Ders 7.1 I2C kablosu: kart ucu kumandanınkiyle aynı (kartI2cAgzi); sürücü ucu M20 modelinin i2c_on / i2c_arka düğümlerinden
         2B'nin girdiği ağza (#wd-surucu-duzen data-agiz-surucu) planda en yakın olanı (hangi soket olduğu 2B'den; çapa adı ↔ soket
         eşlemesi yazılmaz), olcekY 1; M20 dinlenme pozunda okunur. */
      'kablo-i2c-surucu': function () {
        var sp = parca.surucu, duzen = svg.querySelector('#wd-surucu-duzen'), sm = sp && sp.o.userData.model, kartUc = kartI2cAgzi();
        if (!kartUc || !sm || !duzen) return null;
        var a = (duzen.getAttribute('data-agiz-surucu') || '').split(' ').map(Number);
        var q = new DOMPoint(a[0], a[1]).matrixTransform(svgMatris(svg, duzen)), hedef = nokta(q.x, q.y);
        var su = dinlenmede(sp.o, function () {
          var cap = null, en = Infinity;
          ['i2c_on', 'i2c_arka'].forEach(function (ad) {
            var n = sm.capa[ad]; if (!n) return;
            var w = n.getWorldPosition(new THREE.Vector3()), d = Math.hypot(w.x - hedef.x, w.z - hedef.z);
            if (d < en) { en = d; cap = n; }
          });
          return cap && { uc: 'surucu', agiz: cap.getWorldPosition(new THREE.Vector3()),
            giris: new THREE.Vector3(1, 0, 0).transformDirection(cap.matrixWorld).setY(0).normalize(), olcekY: 1 };
        });
        return su && [kartUc, su];
      },
      /* I2C kablosu: kart ucu kartın I2C soketi (kartI2cAgzi), kol ucu kumanda modelinin i2c_<soket> düğümü (soket =
         KUMANDA.duzen(SECILEN).soket: kablonun 2B'de girdiği kenar), olcekY 1; kol dinlenme pozunda okunur. */
      'kablo-i2c': function () {
        var kp = parca.kumanda, K = WiringDiagram.KUMANDA, d = K && K.duzen(K.SECILEN);
        var km = kp && kp.o.userData.model, cap = km && d && km.capa['i2c_' + d.soket], kartUc = kartI2cAgzi();
        if (!kartUc || !cap) return null;
        return [kartUc, dinlenmede(kp.o, function () {
          return { uc: 'kol', agiz: cap.getWorldPosition(new THREE.Vector3()),
            giris: new THREE.Vector3(1, 0, 0).transformDirection(cap.matrixWorld).setY(0).normalize(), olcekY: 1 };
        })];
      }
    };
    /* Kenar teli türü (Ders 7.1 motor ve güç telleri; jumper DEĞİL: kemersiz gevşek tel, masaya yatar; talimat §R9.1 A.3). Parçanın
       her .wd-wire[data-giris]'i için: klemens ucunda DuPont erkek pim (dupont glb'nin dupont_erkek düğümü: yerel +x pimin giriş
       yönü, köken pimin klemens ağzına girdiği yer; §R9.3 #24) glb'nin giris_<ad> düğümünde, girişin içe yönünde (2B'nin yönü:
       SURUCU.duzen().girisler). Tüp DuPont gövdesinin arka ucundan başlar (0,02 içeriden: dikiş görünmesin), SVG yolunu aynı yay
       uzunluğundan sonra TEL_N noktada örnekler (jumperKur'un 28'i), gövdenin yüksekliğinden masaya (tel yarıçapı + 0,002) yumuşak
       iner (jstKabloKur'un geçişi). TubeGeometry(max(24, 4 × yol köşesi), TEL_R, 8): tel başına ≤ 2 000 Ç (§R9.4; tup() DEĞİŞMEZ).
       Kenar ucu: SVG'de tel kadrajın kenarında biter; 3B'de aynı doğrultuda masanın üstünde DÜZ KUYRUK (ayrı silindir: aynı malzeme ve
       yarıçap, 1 segment, 8 radyal, uçları açık = 16 Ç) kadrajdan çıkar; boyu kuyrukBoyla'dan. Renk yolun stroke'u (2B'yle aynı).
       Geliş jumper kalıbı (drawRange 650 ms), kuyruk çizim bitince; sonra klemensin vidası yarım tur (vida_<giriş>; bir kez). */
    var KENAR_TELLER = {}; KENAR_TEL_ADLARI.forEach(function (a) { KENAR_TELLER[a] = true; });
    var TEL_N = 28, TEL_R = 0.02;   // jumperKur'un örneği ve tel yarıçapı (2B'de ikisi de stroke-width 5)
    var YUKARI = new THREE.Vector3(0, 1, 0);
    function kenarTelKur(el, ad) {
      var duzen = svg.querySelector('#wd-surucu-duzen'), erkek = M.dupont && M.dupont.getObjectByName('dupont_erkek');
      var sp = parca.surucu, sm = sp && sp.o.userData.model, SU = WiringDiagram.SURUCU, D = SU && duzen && SU.duzen(duzen.getAttribute('data-yer') || SU.SECILEN);
      var yollar = el.querySelectorAll('.wd-wire[data-giris]');
      if (!sm || !D || !duzen || !erkek || !yollar.length) return null;
      var mt = svgMatris(svg, duzen), ek = yerelKutu(erkek, erkek), g = new THREE.Group(), hMasa = MASA_Y + TEL_R + 0.002, teller = [];
      var basYerel = new THREE.Vector3(ek.min.x, (ek.min.y + ek.max.y) / 2, (ek.min.z + ek.max.z) / 2);   // gövdenin arka ucu
      for (var yi = 0; yi < yollar.length; yi++) {
        var y = yollar[yi], gad = y.getAttribute('data-giris'), cap = sm.capa['giris_' + gad], g2 = D.girisler[gad];
        if (!cap || !g2) return null;
        var pim = dinlenmede(sp.o, function () { return cap.getWorldPosition(new THREE.Vector3()); });
        var ice = new THREE.Vector3(-g2.yon[0], 0, -g2.yon[1]).normalize();   // pimin giriş yönü (2B'nin dışa yönünün tersi)
        var f = erkek.clone(true); f.position.set(0, 0, 0); f.quaternion.identity(); f.scale.set(1, 1, 1);
        f.traverse(function (n) { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
        var fg = new THREE.Group(); fg.add(f); fg.position.copy(pim); fg.rotation.y = Math.atan2(-ice.z, ice.x);
        fg.updateMatrixWorld(true); g.add(fg);
        var bas = fg.localToWorld(basYerel.clone());
        // Yolun yay uzunluğu: tüp, girişten gövdenin arka ucuna kadarki plan uzaklığından sonra başlar.
        var L = y.getTotalLength(), yp = function (s) { var q = y.getPointAtLength(s); return new DOMPoint(q.x, q.y).matrixTransform(mt); };
        var E = yp(0), s0 = Math.min(L * 0.5, Math.hypot(bas.x / S - E.x, bas.z / S - E.y)), gecis = Math.max(2 * Math.abs(bas.y - hMasa), 0.3);
        var nok = [bas.clone().addScaledVector(ice, 0.02), bas.clone()];
        for (var i = 1; i <= TEL_N; i++) {
          var si = s0 + (L - s0) * i / TEL_N, q = yp(si);
          nok.push(nokta(q.x, q.y, hMasa + (bas.y - hMasa) * (1 - yumusakAdim((si - s0) * S / gecis))));
        }
        var son = yp(L), once = yp(Math.max(0, L - 2)), yon = new THREE.Vector3(son.x - once.x, 0, son.y - once.y).normalize();
        var egri = new THREE.CatmullRomCurve3(nok), mat = new THREE.MeshStandardMaterial({ color: renk(y.getAttribute('stroke'), '#D6273A'), roughness: 0.55, envMapIntensity: 0.25 });
        var kose = (D.teller[gad] && D.teller[gad].yol.length) || 2;
        var tup = new THREE.Mesh(new THREE.TubeGeometry(egri, Math.max(24, 4 * kose), TEL_R, 8, false), mat);
        tup.castShadow = true; tup.geometry.setDrawRange(0, 0); g.add(tup);
        var kuyruk = new THREE.Mesh(new THREE.CylinderGeometry(TEL_R, TEL_R, 1, 8, 1, true), mat);
        kuyruk.quaternion.setFromUnitVectors(YUKARI, yon); kuyruk.visible = false; g.add(kuyruk);
        teller.push({ giris: gad, tup: tup, egri: egri, toplam: tup.geometry.index.count, kuyruk: kuyruk, kenar: nok[nok.length - 1].clone(),
          yon: yon, boy: 0, r: TEL_R, pim: pim, bas: bas, dupont: fg, vida: sm.vidalar['vida_' + gad] || null });
      }
      g.userData = { tur: 'kenar', teller: teller };
      kuyrukBoyla(teller);
      return g;
    }
    /* Kuyruğun boyu (çürütücü 3b I-5): ucu her izinli kamera pozunda sisin içinde: |uç − hedef| ≥ sis uzağı + izinli en büyük kamera
       uzaklığı (kamera.userData.uzak × 1,25: tekerlek/kıstırma sınırı). Kamera pozu (sabit kadraj) ve boyut değişince yeniden. */
    function kuyrukBoyla(liste) {
      var R = sahne.fog.far + 1.25 * (kamera.userData.uzak || 12);
      (liste || KENAR_TEL_ADLARI.reduce(function (a, ad) { return parca[ad] ? a.concat(parca[ad].o.userData.teller) : a; }, [])).forEach(function (t) {
        t.boy = R + t.kenar.distanceTo(HEDEF);
        t.kuyruk.scale.set(1, t.boy, 1);
        t.kuyruk.position.copy(t.kenar).addScaledVector(t.yon, t.boy / 2);
        /* Çipin kesişme araması için örnekler (tüp 41 nokta + kuyruk 60 parça): boy değişince bir kez (her kare nesne üretilmez). */
        var uc = t.kenar.clone().addScaledVector(t.yon, t.boy);
        t.ornek = t.egri.getSpacedPoints(40);
        for (var i = 1; i <= 60; i++) t.ornek.push(t.kenar.clone().lerp(uc, i / 60));
      });
    }

    /* Kamera SABİT (Arda, 2026-10-04: "devreyi de hareket ettir butonu olsun, istediğim gibi
       hareket ettireyim"). Eskiden fare sahnenin üstünde gezince kendiliğinden biraz eğiliyordu;
       artık yalnız "Hareket ettir" açıkken sürükleyerek çevrilir, "Sabitle" ilk açıya döndürür.
       Düğme ve ipucu kart sahnesindekiyle aynı (hareket.css .ks3b-*). */
    var kamera = new THREE.PerspectiveCamera(32, 2, 0.1, 60);
    var HEDEF = new THREE.Vector3(1.9, 0, 1.52), ACI0 = THREE.MathUtils.degToRad(40);
    /* Trafik lambası modülü breadboard'da dik (~3.1 birim boy, gerçek ölçü): tam görünümde
       tepesi kadraja girsin diye kamera daha yukarıdan bakar (dik nesne kısalır), hedef
       modüle doğru kayar, biraz geri çekilir. Diğer derslerde aynı. */
    var MODUL_DIK = parcaAdlari.indexOf('modul') >= 0, UZAK_KAT = MODUL_DIK ? 1.55 : 1;
    if (MODUL_DIK) { HEDEF.set(2.2, 0.75, 1.15); ACI0 = THREE.MathUtils.degToRad(57); }
    /* Ders 6.x: TEK SABİT kamera (§3, §7 K7; VARSAYILAN, karar Arda'da: talimat §9/1). Kaynaklar: Arda 10-04 kendiliğinden oynayan
       kamerayı kaldırttı ("Hareket ettir" çocuğun eylemi); 10-05 "3B devre kurulumunda zoom atılsın" → 1.x'te kamera adımın
       deliklerine yaklaşır (odakHesapla); 10-24, 6.1'in 2B'si için laptop "görünsün bence". "Kadraj baştan sabit, kayma yok"
       task-1e'nin varsayılanıydı, Arda'nın sözü değil. Kurulumun bütün adımlarında aynı poz (2B'nin T1a kadrajı gibi tek ve
       sabit), adımın yerini adım işareti gösterir (ADIM_ISARETI). Adıma yaklaşmayı kapatan TEK koşul SABIT_KADRAJ (odakHesapla):
       Arda yaklaşmayı seçerse yalnız o koşul açılır. Poz ilk karede ve boyut değişince hesaplanır (sabitKadrajHesapla; lerp yok). */
    var SABIT_KADRAJ = parcaAdlari.some(function (ad) { return SABIT_KADRAJ_PARCA.test(ad); });
    var sabitKirli = SABIT_KADRAJ;
    /* Adım işareti (§1.2, §7 K18; çürütücü I-2): 2B'de rehberin aktif adımında .wd-ring.is-on yanar ("buraya tak"); 3B açıkken SVG
       gizli (s3b-gizli) olduğundan sahne bugüne kadar hiçbirini çizmiyordu, 1.x'te adımın yerini kameranın yaklaşması gösteriyordu.
       Sabit kameralı derste her .wd-ring için 3B halka GİZLİ kurulur (renderer.compile onu da derler); görünürlüğü, nabzı ve rengi
       her karede 2B'den. Kılavuz çizgileri (.wd-guide) taşınmaz: 3B'de pin yazıları başka yerde (BoardSVG.pinlerUstte), I2C'de
       soketin ağzı zaten görünür. Kameradan bağımsız (Arda yaklaşmayı seçse de kalır); 1.x'te kurulmaz. */
    var ADIM_ISARETI = parcaAdlari.some(function (ad) { return SABIT_KADRAJ_PARCA.test(ad); });
    var isaretler = [];
    /* .wd-ring bir <circle> ya da daireleri olan bir <g> (Ders 7.1 #wd-ring-motor: iki klemensin iki dairesi, is-on grupta): her daire
       için ayrı ayna; yanma sınıfı halkanın kendisinden (h.sinif), kimlik grubunki + sıra. 6.x'te hepsi daire: bugünkü gibi. */
    if (ADIM_ISARETI) Array.prototype.forEach.call(svg.querySelectorAll('.wd-ring'), function (d) {
      var daireler = d.tagName.toLowerCase() === 'circle' ? [d] : Array.prototype.slice.call(d.querySelectorAll('circle'));
      daireler.forEach(function (c, i) {
        var h = halkaAynasi(c, MASA_Y); h.zemin = null; h.mesh.visible = false; h.sinif = d; h.id = c === d ? d.id : d.id + '-' + i;
        sahne.add(h.mesh); isaretler.push(h);
      });
    });
    /* Halkanın yüksekliği: altındaki en yüksek yüzey + 0,003; merkezden ve çemberin 8 noktasından aşağı ışın (kart, kumanda ve
       breadboard ağlarının ÜÇGENLERİ, Box3 değil; görünmeyen ağ sayılmaz), halka ilk görünür olduğu karede. I2C halkasında kart
       soketinin tepesi, pin halkalarında pin başlığı. */
    var isin = new THREE.Raycaster(), ASAGI = new THREE.Vector3(0, -1, 0);
    function zeminBul(h) {
      sahne.updateMatrixWorld(true);
      var hedef = [], enY = -Infinity;
      [M.kart, M.breadboard].forEach(function (k) { k.traverse(function (n) { if (n.isMesh) hedef.push(n); }); });
      baslikBloklari.forEach(function (b) { hedef.push(b); });
      MODEL_PARCA_ADLARI.forEach(function (ad) {
        var p = parca[ad]; if (p) p.o.userData.model.o.traverse(function (n) { if (n.isMesh && !/_baski$/.test(n.name)) hedef.push(n); });
      });
      var gorunur = function (n) { for (; n; n = n.parent) if (!n.visible) return false; return true; };
      for (var i = -1; i < 8; i++) {
        var a = i * Math.PI / 4, x = (h.x + (i < 0 ? 0 : Math.cos(a) * h.r0)) * S, z = (h.y + (i < 0 ? 0 : Math.sin(a) * h.r0)) * S;
        isin.set(new THREE.Vector3(x, 10, z), ASAGI);
        var c = isin.intersectObjects(hedef, false);
        for (var j = 0; j < c.length; j++) if (gorunur(c[j].object)) { enY = Math.max(enY, c[j].point.y); break; }
      }
      return enY === -Infinity ? MASA_Y : enY;
    }
    var hareket = { acik: false, yon: 0, egim: 0, surukle: null };
    var dugme = document.createElement('button');
    dugme.type = 'button'; dugme.className = 'ks3b-hareket s3b-hareket';
    var ipucu = document.createElement('p'); ipucu.className = 'ks3b-ipucu'; ipucu.hidden = true;
    ipucu.textContent = 'Sürükle: çevir · Tekerlek ya da iki parmak: yaklaş';
    ipucu.style.zIndex = 9;   // tuval hareketliyken 5'te; ipucu üstünde kalsın
    ipucu.style.color = '#fff';   // devre sahnesinin p rengi (kahve) ezmesin — ölçüldü: rgb(92,75,58)
    stage.appendChild(dugme); stage.appendChild(ipucu);
    function dugmeYaz() {
      dugme.innerHTML = hareket.acik
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg>Sabitle'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>Hareket ettir';
      dugme.setAttribute('aria-pressed', String(hareket.acik));
      dugme.setAttribute('aria-label', hareket.acik ? 'Devreyi sabitle' : 'Devreyi hareket ettir: sürükleyerek çevir');
      stage.classList.toggle('s3b-hareketli', hareket.acik);
      ipucu.hidden = !hareket.acik;
    }
    dugme.addEventListener('click', function () { hareket.acik = !hareket.acik; dugmeYaz(); });
    dugmeYaz();
    /* Eğim sınırı açıya göre (Arda, 2026-10-07: "hareket ettirirken kamera bir anda ters yere
       kayıyor"): ACI0 + egim 90°'yi geçerse kamera tepeden aşıyor, lookAt görüntüyü ters
       çeviriyordu. 1.6'da ACI0 57° iken eski sabit 0.75 sınırı 100°'ye çıkarıyordu. Tavan 85°. */
    var EGIM_UST = THREE.MathUtils.degToRad(85) - ACI0;
    function sinirla() {
      hareket.yon = Math.max(-1.4, Math.min(1.4, hareket.yon));
      hareket.egim = Math.max(-0.45, Math.min(Math.min(0.75, EGIM_UST), hareket.egim));
    }
    tuval.addEventListener('pointerdown', function (e) {
      if (!hareket.acik) return;
      hareket.surukle = { id: e.pointerId, x: e.clientX, y: e.clientY, yon: hareket.yon, egim: hareket.egim };
      try { tuval.setPointerCapture(e.pointerId); } catch (er) {}
    });
    tuval.addEventListener('pointermove', function (e) {
      var s = hareket.surukle; if (!s || !hareket.acik) return;
      /* Bırakma kaçırıldıysa (tuval dışında bırakıldı, yakalama düştü) sürükleme takılı
         kalıyor, fare basılı değilken her kıpırtı kamerayı çeviriyordu: tuş basılı değilse bitir. */
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) { birakSurukle(); return; }
      if (e.pointerId !== s.id) return;   // ikinci parmak sürüklemeyi zıplatmasın
      hareket.yon = s.yon - (e.clientX - s.x) * 0.01; hareket.egim = s.egim + (e.clientY - s.y) * 0.007; sinirla();
    });
    function birakSurukle() { hareket.surukle = null; }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { tuval.addEventListener(t, birakSurukle); });
    dugme.addEventListener('keydown', function (e) {
      if (!hareket.acik) return;
      var d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
      if (!d) return;
      e.preventDefault(); hareket.yon += d[0]; hareket.egim += d[1]; sinirla();
    });

    function kameraKonumla() {
      var r = svg.getBoundingClientRect();
      var w = Math.max(1, r.width), h = Math.max(1, r.height);
      renderer.setSize(w, h, false);
      tuval.style.width = w + 'px'; tuval.style.height = h + 'px';
      var s = stage.getBoundingClientRect();
      var sol = r.left - s.left + stage.scrollLeft, ust = r.top - s.top + stage.scrollTop;
      tuval.style.left = sol + 'px'; tuval.style.top = ust + 'px';
      // Düğme sahnenin (tuvalin) sağ üst köşesinde, ipucu alt ortasında.
      dugme.style.top = (ust + 10) + 'px'; dugme.style.right = Math.max(10, s.width - (sol + w) + 10) + 'px';
      ipucu.style.left = (sol + w / 2) + 'px'; ipucu.style.top = (ust + h - 40) + 'px'; ipucu.style.bottom = 'auto';
      kamera.aspect = w / h;
      kamera.userData.en = w; kamera.userData.boy = h;   // test kancası bilgi().kamera
      // 7.6 birim genişliği görünür kılacak uzaklık
      var yatayFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2) * kamera.aspect);
      var uzak = UZAK_KAT * 4.05 / Math.tan(yatayFov / 2);   // sağ ön köşe kesilmesin (perspektifte ön taraf geniş)
      // Sabit kadrajda poz yeni boyutta bir sonraki karede, çizimden ÖNCE hesaplanır (sabitKadrajHesapla; geçiş yok).
      if (SABIT_KADRAJ) sabitKirli = true; else { kamera.userData.uzak = uzak; kuyrukBoyla(); }
      kamera.updateProjectionMatrix();
    }
    /* Yakınlaştırma (Arda, 2026-10-05: "3B devre kurulumunda zoom atılsın"): rehber açıkken
       ("Taktım" görünürken) kamera o an takılan parçanın iki deliğine yaklaşır; devre bitince
       ya da rehber kapalıyken bütün tezgaha geri açılır. Hareket ettir açıkken tekerlek/kıstırma
       ile de yaklaşılır (yakin: 1 = tam görünüm). */
    var odak = { hedef: HEDEF.clone(), uzak: 0, yakin: 1 };
    var doneDugme = (stage.closest('.wd-root') || document).querySelector('#wd-done');
    function odakHesapla() {
      var tam = kamera.userData.uzak || 12, h = HEDEF, u = tam;
      /* Bir adımda birden çok parça açılabiliyor (1.5: dört LED tek adım): hepsinin
         deliklerini kapsayan kutuya bakılır. */
      var noktalar = [];
      // Sabit kadrajlı derste (6.x) adıma yaklaşma YOK: TEK koşul burası (Arda yaklaşmayı seçerse yalnız bu açılır; §3, §7 K7).
      if (doneDugme && !doneDugme.hidden && !SABIT_KADRAJ) {
        svg.querySelectorAll('[id^="wd-part-"].is-active').forEach(function (e) {
          (delikler(e.id.replace('wd-part-', '')) || []).forEach(function (p) { noktalar.push(nokta(p[0], p[1])); });
        });
      }
      if (noktalar.length) {
        var kutuA = new THREE.Box3().setFromPoints(noktalar);
        h = kutuA.getCenter(new THREE.Vector3());
        var yaricap = kutuA.getSize(new THREE.Vector3()).length() / 2;
        var yatayFov = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(kamera.fov) / 2) * kamera.aspect);
        // Deliklerin yayıldığı alan + her yanda pay: kısa parçada (LED) çok dibe girmesin.
        u = Math.min(tam, Math.max(2.4, (yaricap + 1.1) / Math.tan(yatayFov / 2)));
      }
      odak.hedefUzak = u;   // kart takma H0'ı (kartOlcu) geçişteki değil HEDEF uzaklığı okur
      // Kare hızından bağımsız (~0.6 sn'de varır): yavaş makinede de kamera hedefte durur.
      var simdi = performance.now(), k = 1 - Math.exp(-Math.min(100, simdi - (odak.son || simdi)) / 180);
      odak.son = simdi;
      if (!hareket.acik) odak.yakin += (1 - odak.yakin) * k;
      if (!odak.uzak) odak.uzak = u;
      odak.hedef.lerp(h, k);
      odak.uzak += ((u * odak.yakin) - odak.uzak) * k;
    }
    tuval.addEventListener('wheel', function (e) {
      if (!hareket.acik) return;
      e.preventDefault();
      odak.yakin = Math.max(0.35, Math.min(1.25, odak.yakin * Math.exp(e.deltaY * 0.0012)));
    }, { passive: false });
    var dokunus = {}, kistirBas = null;   // iki parmak: aradaki mesafe değişimi = yaklaş/uzaklaş
    function kistirma() {
      var p = Object.keys(dokunus).map(function (k) { return dokunus[k]; });
      return p.length === 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    }
    tuval.addEventListener('pointerdown', function (e) {
      dokunus[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (kistirma()) { hareket.surukle = null; kistirBas = { d: kistirma(), yakin: odak.yakin }; }
    });
    tuval.addEventListener('pointermove', function (e) {
      if (!dokunus[e.pointerId]) return;
      dokunus[e.pointerId] = { x: e.clientX, y: e.clientY };
      var d = kistirma();
      if (kistirBas && d && hareket.acik) { hareket.surukle = null; odak.yakin = Math.max(0.35, Math.min(1.25, kistirBas.yakin * kistirBas.d / d)); }
    });
    ['pointerup', 'pointercancel'].forEach(function (t) {
      tuval.addEventListener(t, function (e) { delete dokunus[e.pointerId]; kistirBas = null; });
    });
    function kameraYerlestir() {
      if (!hareket.acik && !hareket.surukle) { hareket.yon *= 0.9; hareket.egim *= 0.9; }   // Sabitle: yavaşça ilk açıya
      odakHesapla();
      var u = odak.uzak, aci = ACI0 + hareket.egim, yon = hareket.yon, H = odak.hedef;
      kamera.position.set(H.x + Math.sin(yon) * Math.cos(aci) * u, H.y + Math.sin(aci) * u,
                          H.z + Math.cos(yon) * Math.cos(aci) * u);
      kamera.lookAt(H);
    }

    /* ---- Sabit kadraj (6.x; §3) ----
       Görülmesi gereken noktalar: 2B T1a kadrajının içeriği "laptop ekranı + USB + breadboard + kol". Breadboard'un üst 4 köşesi ve
       tabanın ön 2 köşesi; kartın kutusu; kartın USB fişinin iki hâli (takılı, çekik) ve laptopun kablo_cikis'i; kumanda modelinin
       ağ kutuları (pin uçları dahil) ve şapkanın tepesi (kol_tepe); JST fişleri ve dört telin örnekleri; laptop ekranının sağ %60'ı
       (sol ön köşe bugünkü tasarım gereği kadraj dışında kalabilir). Hepsi dinlenme pozunda ve görünürlükten bağımsız (gizli ön
       kurulu parçalar dahil): poz adım değişince değişmez. */
    var ekranAgi = null;
    laptop.traverse(function (n) { if (!ekranAgi && n.isMesh && /ekran/.test(n.name)) ekranAgi = n; });
    // Laptop ekranının dört köşesi (dünya): sol-alt, sağ-alt, sağ-üst, sol-üst. glTF uv'si u sağa, v aşağı (ekranDoku.flipY false).
    function ekranKoseleri() {
      var g = ekranAgi && ekranAgi.geometry, pos = g && g.attributes.position, uv = g && g.attributes.uv;
      if (!uv) return null;
      ekranAgi.updateMatrixWorld(true);
      return [[0, 1], [1, 1], [1, 0], [0, 0]].map(function (h) {
        var en = 0, d = Infinity;
        for (var i = 0; i < uv.count; i++) { var e = Math.hypot(uv.getX(i) - h[0], uv.getY(i) - h[1]); if (e < d) { d = e; en = i; } }
        return new THREE.Vector3().fromBufferAttribute(pos, en).applyMatrix4(ekranAgi.matrixWorld);
      });
    }
    function ekranNoktasi(L, u, v) {   // çift doğrusal (u sağa, v yukarı)
      return new THREE.Vector3().addScaledVector(L[0], (1 - u) * (1 - v)).addScaledVector(L[1], u * (1 - v))
        .addScaledVector(L[2], u * v).addScaledVector(L[3], (1 - u) * v);
    }
    /* Kartın USB fişinin iki hedef pozu (takılı ve çekik): fisGuncelle'nin aynı aritmetiği (o işlev DEĞİŞMEDİ; değişirse bu da). */
    function usbFisNoktalari() {
      var img = svg.querySelector('#wd-board image.bsvg-render'); if (!img) return [];
      var km = svgMatris(svg, img), A = BoardSVG.KONUM.usb.agiz;
      var agiz = new DOMPoint(A[0], A[1] + 2).matrixTransform(km), ic = new DOMPoint(A[0], A[1] + 22).matrixTransform(km);
      var dis = new THREE.Vector3((agiz.x - ic.x), 0, (agiz.y - ic.y)).normalize();
      var don = new THREE.Matrix4().makeRotationY(Math.atan2(dis.z, -dis.x)), P = [];
      [FIS_PAY.takili, FIS_PAY.cekik].forEach(function (pay) {
        var u = nokta(agiz.x, agiz.y, KART_Y + 0.0325 - 0.06).addScaledVector(dis, pay);
        var m = new THREE.Matrix4().makeTranslation(u.x, u.y, u.z).multiply(don);
        kutuKoseleri(fk).forEach(function (k) { P.push(k.applyMatrix4(m)); });
      });
      return P;
    }
    /* Bir kökün ağ kutuları (dünya), düğüm adıyla (glTF'te birden çok parçalı ağ bir grup: grup tek kutu). */
    function agKutulari(kok, onek, out) {
      kok.updateMatrixWorld(true);
      var dugumler = [];
      kok.traverse(function (n) {
        if (!n.isMesh) return;
        var d = (n.parent && n.parent !== kok && !n.parent.isMesh && n.parent.children.every(function (c) { return c.isMesh; })) ? n.parent : n;
        if (dugumler.indexOf(d) < 0) dugumler.push(d);
      });
      dugumler.forEach(function (d) { var k = new THREE.Box3().setFromObject(d); if (!k.isEmpty()) out[onek + (d.name || 'ag')] = k; });
      return out;
    }
    function gorulecekNoktalar() {
      var P = [], ekle = function (a) { a.forEach(function (p) { P.push(p); }); };
      sahne.updateMatrixWorld(true);
      var bb = new THREE.Box3().setFromObject(M.breadboard);
      ekle([[bb.min.x, bb.max.y, bb.min.z], [bb.max.x, bb.max.y, bb.min.z], [bb.min.x, bb.max.y, bb.max.z], [bb.max.x, bb.max.y, bb.max.z],
            [bb.min.x, bb.min.y, bb.max.z], [bb.max.x, bb.min.y, bb.max.z]].map(function (a) { return new THREE.Vector3().fromArray(a); }));
      ekle(kutuKoseleri(new THREE.Box3().setFromObject(kart)));
      ekle(usbFisNoktalari()); P.push(kabloBas.clone());
      MODEL_PARCA_ADLARI.forEach(function (ad) {
        var p = parca[ad]; if (!p) return;
        dinlenmede(p.o, function () {
          var m = p.o.userData.model, k = agKutulari(m.o, '', {}), kol = m.o.getObjectByName('kol');
          Object.keys(k).forEach(function (a) { if (!/_baski$/.test(a) && !(a === 'kol' && kol && kol.isMesh)) ekle(kutuKoseleri(k[a])); });
          /* Şapka (kol) torna biçimli: kutusunun köşeleri cisimde olmayan noktalar (ön-sağ-üst köşe silüetin ≈ 64 px dışındaydı; sahne
             1366'da ≈ %7 küçük kalıyordu: review-3-gorsel B5). Ağın kendi köşeleri (≈ 1 300; ilk karede ve boyut değişiminde bir kez). */
          if (kol && kol.isMesh) {
            var kp = kol.geometry.attributes.position;
            for (var i = 0; i < kp.count; i++) P.push(new THREE.Vector3().fromBufferAttribute(kp, i).applyMatrix4(kol.matrixWorld));
          }
          if (m.capa.kol_tepe) P.push(m.capa.kol_tepe.getWorldPosition(new THREE.Vector3()));
        });
      });
      JST_KABLO_ADLARI.forEach(function (ad) {
        var p = parca[ad]; if (!p) return;
        p.o.userData.fisler.forEach(function (f) { ekle(kutuKoseleri(new THREE.Box3().setFromObject(f))); });
        p.o.userData.teller.forEach(function (t) { ekle(t.egri.getSpacedPoints(40)); });
      });
      // Ders 7.1: motor ve güç tellerinin kadrajdan çıktığı yere kadarki kısmı ve DuPont uçları (kuyruk kadrajdan ÇIKAR, sayılmaz).
      KENAR_TEL_ADLARI.forEach(function (ad) {
        var p = parca[ad]; if (!p) return;
        p.o.userData.teller.forEach(function (t) { ekle(t.egri.getSpacedPoints(20)); ekle(kutuKoseleri(new THREE.Box3().setFromObject(t.dupont))); });
      });
      var L = ekranKoseleri();
      if (L) [[0.4, 0], [1, 0], [1, 1], [0.4, 1]].forEach(function (k) { P.push(ekranNoktasi(L, k[0], k[1])); });
      return P;
    }
    /* Tuvalin üstünde o an GÖRÜNEN düğmelerin dikdörtgenleri (NDC): yasak bölge, hiçbir görülmesi gereken nokta altlarında kalmaz.
       Bugün 6.x 3B'de yalnız "Hareket ettir" (sağ üst); "İçini gör" 3B açıkken CSS'le gizli, "Yakından bak" varsayılan hidden.
       Çevresinde DUGME_PAY CSS px pay: kadraj düğmeye dayandığında (1024×768, 390) şapka düğmenin kenarına değmesin. Pay küçük
       tutulur: 390'da tuval 200 px, 6 px'lik pay sahneyi ≈ %14 küçültüyordu (ölçüm task-3-report §4). */
    var DUGME_PAY = 2;
    function dugmeYasak() {
      var t = tuval.getBoundingClientRect(); if (!(t.width > 0 && t.height > 0)) return [];
      var kap = stage.closest('.wd-stage-wrap') || stage;
      return Array.prototype.filter.call(kap.querySelectorAll('button'), function (d) {
        var r = d.getBoundingClientRect(), cs = getComputedStyle(d);
        return r.width > 0 && r.height > 0 && !d.hidden && cs.display !== 'none' && cs.visibility !== 'hidden';
      }).map(function (d) {
        var r = d.getBoundingClientRect(), p = DUGME_PAY;
        return { x0: (r.left - p - t.left) / t.width * 2 - 1, x1: (r.right + p - t.left) / t.width * 2 - 1,
          y0: 1 - (r.bottom + p - t.top) / t.height * 2, y1: 1 - (r.top - p - t.top) / t.height * 2 };
      }).filter(function (k) { return k.x1 > -1 && k.x0 < 1 && k.y1 > -1 && k.y0 < 1; });
    }
    /* Poz: açı ACI0 (40°, 1.x ile aynı), yön 0, hedef masa düzleminde (y = 0). Görülmesi gereken noktaların tuvalde NDC ±0,94 içinde
       ve düğmelerin dışında kaldığı EN KÜÇÜK uzaklık. Belirlenimci ve hafif (ızgara yok): hedef = noktaların plan kutusunun ortası →
       uzaklık 40 adımlık ikiye bölmeyle → izdüşüm kutusunun NDC ortası kadar hedef kameranın sağ ve masa üstündeki ileri ekseninde
       kaydırılır → 3 tur; SON adım her zaman ikiye bölme (kaydırma ±0,94'ü bozabilir: çürütücü M-8). Gölge kamerası: noktaların
       IŞIK UZAYINDAKİ izdüşümü (yükseklik dahil; plan kutusu eğik ışıkta yüksek noktayı kaçırırdı) + 0,5, bugünkü ±5/±4'ten küçük
       olmaz (kumandanın gölgesi kesilmesin). */
    var SINIR = 0.94, GOLGE0 = { left: sk.left, right: sk.right, top: sk.top, bottom: sk.bottom };
    function sabitKadrajHesapla() {
      var P = gorulecekNoktalar(); if (!P.length) return;
      var yasak = dugmeYasak(), v = new THREE.Vector3(), vfov = THREE.MathUtils.degToRad(kamera.fov) / 2;
      kamera.updateProjectionMatrix();
      var konumla = function (h, u) {
        kamera.position.set(h.x, h.y + Math.sin(ACI0) * u, h.z + Math.cos(ACI0) * u); kamera.lookAt(h); kamera.updateMatrixWorld(true);
      };
      var sigar = function (h, u) {
        konumla(h, u);
        for (var i = 0; i < P.length; i++) {
          v.copy(P[i]).project(kamera);
          if (!(v.z < 1) || Math.abs(v.x) > SINIR || Math.abs(v.y) > SINIR) return false;
          for (var j = 0; j < yasak.length; j++) { var k = yasak[j]; if (v.x >= k.x0 && v.x <= k.x1 && v.y >= k.y0 && v.y <= k.y1) return false; }
        }
        return true;
      };
      var ikiyeBol = function (h) { var lo = 0.5, hi = 80; for (var i = 0; i < 40; i++) { var m = (lo + hi) / 2; if (sigar(h, m)) hi = m; else lo = m; } return hi; };
      var h = new THREE.Box3().setFromPoints(P).getCenter(new THREE.Vector3()); h.y = 0;
      var u = ikiyeBol(h), hfov = Math.atan(Math.tan(vfov) * kamera.aspect);
      for (var tur = 0; tur < 3; tur++) {
        konumla(h, u);
        var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        P.forEach(function (p) { v.copy(p).project(kamera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); });
        var sag = new THREE.Vector3(1, 0, 0).applyQuaternion(kamera.quaternion).setY(0).normalize();
        var ileri = new THREE.Vector3(0, 0, -1).applyQuaternion(kamera.quaternion).setY(0).normalize();
        h.addScaledVector(sag, (x0 + x1) / 2 * u * Math.tan(hfov)).addScaledVector(ileri, (y0 + y1) / 2 * u * Math.tan(vfov) / Math.sin(ACI0));
        u = ikiyeBol(h);
      }
      HEDEF.copy(h); odak.hedef.copy(h); odak.uzak = u * odak.yakin; odak.hedefUzak = u; kamera.userData.uzak = u;
      gunes.updateMatrixWorld(); gunes.target.updateMatrixWorld(); gunes.shadow.updateMatrices(gunes);
      var g = { left: GOLGE0.left, right: GOLGE0.right, top: GOLGE0.top, bottom: GOLGE0.bottom };
      P.forEach(function (p) {
        v.copy(p).applyMatrix4(sk.matrixWorldInverse);
        g.left = Math.min(g.left, v.x - 0.5); g.right = Math.max(g.right, v.x + 0.5); g.bottom = Math.min(g.bottom, v.y - 0.5); g.top = Math.max(g.top, v.y + 0.5);
      });
      sk.left = g.left; sk.right = g.right; sk.top = g.top; sk.bottom = g.bottom; sk.updateProjectionMatrix();
      kuyrukBoyla();
    }
    /* ---- Kenar çipleri (Ders 7.1; talimat §R9.1 A.4): SVG s3b-gizli olduğu için 2B'nin .wd-kenar-cip'i görünmez; 3B'de HTML kaplaması
       .s3b-cip (UI etiketi), metin WiringDiagram.SURUCU.CIPLER'den (tek yer). Yer: telin (tüp + kuyruk) izdüşümünün tuval kenarını
       kestiği noktaya bitişik, tuvalin içinde; sol/sağ kenarda 2B'deki yanında (çiftin üstü/altı), üst/alt kenarda kenara dayalı.
       Her kare izdüşümden (kamera sabitken yer değişmez; "Hareket ettir" açıkken izler, "Sabitle"de ilk yerine döner). Telin izdüşümü
       kenarı kesmiyorsa (çevrilince tel tuvalin içinde sise karışıyor) çip GİZLİ; aynı data-uc'lu 2B çipinin parçası hayaletse de gizli. */
    var cipler = [], CIP_ARA = 4, kv = new THREE.Vector3(), kq = new THREE.Vector3();
    /* Nokta tuvalin içinde mi: kameranın önünde (yakın düzlemin ötesinde) ve izdüşümü ±1 içinde. Uzak düzlem SAYILMAZ: tuvalin içinde
       sise uzanan kuyruk kenarı kesmiyor demektir (çip gizlenir). */
    function icerde(p) {
      kv.copy(p).applyMatrix4(kamera.matrixWorldInverse);
      if (kv.z > -kamera.near) return false;
      kv.applyMatrix4(kamera.projectionMatrix);
      return Math.abs(kv.x) <= 1 && Math.abs(kv.y) <= 1;
    }
    function kenarKesisme(t) {
      var P = t.ornek, i, j, q = kq;
      if (!P) return null;
      for (i = 1; i < P.length; i++) {
        if (!icerde(P[i - 1]) || icerde(P[i])) continue;
        var a = 0, b = 1;
        for (j = 0; j < 30; j++) { var m = (a + b) / 2; if (icerde(q.copy(P[i - 1]).lerp(P[i], m))) a = m; else b = m; }
        q.copy(P[i - 1]).lerp(P[i], a).project(kamera);
        return { x: (q.x + 1) / 2 * kamera.userData.en, y: (1 - q.y) / 2 * kamera.userData.boy,
          kenar: Math.abs(Math.abs(q.x) - 1) < Math.abs(Math.abs(q.y) - 1) ? (q.x > 0 ? 'sag' : 'sol') : (q.y > 0 ? 'ust' : 'alt') };
      }
      return null;
    }
    (function cipKur() {
      var SU = WiringDiagram.SURUCU, du = svg.querySelector('#wd-surucu-duzen'), D = SU && du && SU.duzen(du.getAttribute('data-yer') || SU.SECILEN);
      if (!D || !KENAR_TEL_ADLARI.some(function (a) { return parcaAdlari.indexOf(a) >= 0; })) return;
      Object.keys(SU.CIPLER).forEach(function (uc) {
        var e = document.createElement('div');
        e.className = 's3b-cip'; e.setAttribute('data-uc', uc); e.setAttribute('aria-hidden', 'true'); e.textContent = SU.CIPLER[uc]; e.hidden = true;
        stage.appendChild(e);
        var cift = SU.OLCU.ciftler[uc] || [], k = D.cipler[uc], uclar = cift.map(function (g) { return D.teller[g] && D.teller[g].uc; }).filter(Boolean);
        // 2B'de çip çiftin hangi yanında (−1 üstü, +1 altı): 3B'de sol/sağ kenarda aynı yana.
        var yan = k && uclar.length ? (k.y + k.boy / 2 < uclar.reduce(function (t, u) { return t + u[1]; }, 0) / uclar.length ? -1 : 1) : -1;
        var e2 = svg.querySelector('.wd-kenar-cip[data-uc="' + uc + '"]'), p2 = e2 && e2.closest('.wd-part');   // 2B çipinin parçası (aynası)
        cipler.push({ el: e, uc: uc, cift: cift, yan: yan, son: '', parca2: p2, ad: p2 ? p2.id.slice(8) : null, w: 0, h: 0 });
      });
    })();
    function cipGuncelle() {
      if (!cipler.length) return;
      kamera.updateMatrixWorld();
      var W = kamera.userData.en, H = kamera.userData.boy, sol = parseFloat(tuval.style.left) || 0, ust = parseFloat(tuval.style.top) || 0, kutular = [];
      cipler.forEach(function (c) {
        var p = c.parca2 && !c.parca2.classList.contains('is-ghost') && parca[c.ad], K = [];
        if (p && p.o.visible) p.o.userData.teller.forEach(function (t) { if (c.cift.indexOf(t.giris) >= 0) { var k = kenarKesisme(t); if (k) K.push(k); } });
        if (!K.length) { if (!c.el.hidden) { c.el.hidden = true; c.son = ''; } return; }
        if (c.el.hidden) c.el.hidden = false;
        if (!c.w) { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; }   // çipin ölçüsü bir kez (metni değişmez)
        var x = K.reduce(function (t, k) { return t + k.x; }, 0) / K.length, y = K.reduce(function (t, k) { return t + k.y; }, 0) / K.length;
        var w = c.w, h = c.h, kenar = K[0].kenar, L, T;
        if (kenar === 'sag' || kenar === 'sol') { L = kenar === 'sag' ? W - w : 0; T = c.yan < 0 ? y - CIP_ARA - h : y + CIP_ARA; }
        else { L = x - w / 2; T = kenar === 'alt' ? H - h : 0; }
        kutular.push({ c: c, L: Math.max(0, Math.min(W - w, L)), T: Math.max(0, Math.min(H - h, T)), w: w, h: h, kenar: kenar });
      });
      // Aynı kenardaki çipler birbirine binmesin: kenar boyunca sıralanır, binen bir sonraki CIP_ARA arayla kaydırılır.
      ['sag', 'sol'].forEach(function (kn) {
        var a = kutular.filter(function (k) { return k.kenar === kn; }).sort(function (p, q) { return p.T - q.T; });
        for (var i = 1; i < a.length; i++) if (a[i].T < a[i - 1].T + a[i - 1].h + CIP_ARA) a[i].T = Math.min(H - a[i].h, a[i - 1].T + a[i - 1].h + CIP_ARA);
      });
      kutular.forEach(function (k) {
        var s = (sol + k.L).toFixed(1) + ',' + (ust + k.T).toFixed(1);
        if (s !== k.c.son) { k.c.son = s; k.c.el.style.left = (sol + k.L) + 'px'; k.c.el.style.top = (ust + k.T) + 'px'; }
      });
    }
    kameraKonumla();

    svg.classList.add('s3b-gizli');   // SVG yerinde, görünmez (wiring-diagram.css)
    stage.classList.add('s3b-acik');
    bekleBitti();

    // ---------------- her kare: SVG'yi oku, 3B'yi güncelle ----------------
    var basla = performance.now(), sonCizim = 0, sonEkran = 0, gorunur = true, rafId = 0, calisiyor = true, masaSon = null;
    var io = window.IntersectionObserver ? new IntersectionObserver(function (e) { gorunur = e[0].isIntersecting; }) : null;
    if (io) io.observe(stage);
    var ro = window.ResizeObserver ? new ResizeObserver(kameraKonumla) : null;
    if (ro) ro.observe(stage);

    /* Kart adımı (2026-10-14, wiring-diagram.js KART_ADIMI): kartın #wd-part-kart parçası olduğu
       derslerde boş tezgahta kart yok. Takma (2026-10-19, Arda: "kartı breadboard'a takma animasyonu"):
       tetik setStep'in attığı 'wd-tak' olayı — sınıf geçişini kare kare yakalamak 1.3'te ("Hadi kuralım"
       aynı görevde -1 → 0) hareketi kaçırıyor, kaldığın yerden devamda da istenmeden oynatıyordu. Poz saf
       Hareket.kartPoz(t)'den (2B yedekle aynı saat, hareket.js KART_TAK): hedef delikler yanar, kart fişi ve
       kablosuyla yalnız Y'de iner (eğilmez, kaymaz), Blender iğneleri b deliklerinin üstünde durur, iki uçta
       bastırma halkası, oturunca boş sıra (a) nabız atar. y hiç 0'ın altına inmez (eski outBack kartı tahtaya
       gömüyordu). Durum beklemez: Taktım/İleri yarıda → kart is-active'i kaybeder, bir sonraki karede oturmuş.
       Matris kartın 2B yerinden; 2B'de satır içi transform yalnız 2B yedekte (3B açıkken kartTak no-op).
       Son iyi matris tutulur (kart hayaletken de okunabiliyor: opacity 0). */
    var kartParca = svg.querySelector('#wd-part-kart');
    var kartDurum = { gorun: true, bas: null, istek: false, dondur: null, m: null, y: 0, evre: 'bitti', p: null, olcu: null };
    function takOlayi(e) { if (e.detail && e.detail.parca === 'kart') kartDurum.istek = true; }
    svg.addEventListener('wd-tak', takOlayi);                    // yoket'te removeEventListener
    function kartOlcu() {
      /* H0: kartın ön alt kenarı (yakın bloklar + iğne uçları: kutu merkezinden 0.72 önde, kart orijininin 0.15 altında)
         kadrajın ÜST kenarının 5° üstünde başlasın. 5° payın ~4°'ü kameranın hâlâ yaklaştığı 400. ms içindir.
         Hesap: 40° (1.2) → ≈0.5u, 57° (1.6) → ≈0.64u. u = kart adımındaki HEDEF kamera uzaklığı
         (odakHesapla'nın u'su; geçişte değil, hedefte). Üst sınır: kameranın altında kalsın ("Hareket ettir" uç açıları). */
      var u = odak.hedefUzak || kamera.userData.uzak || 6, A = ACI0 + hareket.egim;
      var e = Math.tan(A - THREE.MathUtils.degToRad(kamera.fov / 2 + 5));
      var H0 = Math.max(0.6, Math.min(u * Math.sin(A) + 0.15 - e * (u * Math.cos(A) - 0.72), 0.8 * u * Math.sin(A)));
      return { H0: H0, H1: Math.min(0.42, 0.1 * u), Hh: 0.09 };   // Hh: iğne boyu 0.08 + 1 birim
    }
    var POZ_YOK = { evre: 'bitti', gorun: true, y: 0, hedef: 0, bos: 0, halka: 0, halkaOlcek: 1 };
    function kartPoz(t, o) { return KART_TAK_ACIK ? Hareket.kartPoz(t, o) : POZ_YOK; }   // eski hareket.js önbellekte kalırsa düşmesin
    function kartGuncelle(zaman) {
      var img = svg.querySelector('#wd-board image.bsvg-render');
      if (!img) return null;
      if (kartParca) {
        var gorun = !kartParca.classList.contains('is-ghost');
        if (!gorun) { kartDurum.bas = null; kartDurum.istek = false; }
        else if (kartDurum.istek) { kartDurum.istek = false; kartDurum.bas = zaman; }
        if (kartDurum.bas != null && !kartParca.classList.contains('is-active')) kartDurum.bas = null;   // Taktım/İleri: anında otur
        kartDurum.gorun = gorun;
        var t = kartDurum.dondur != null ? kartDurum.dondur : (kartDurum.bas == null ? Infinity : zaman - kartDurum.bas);
        var p = kartDurum.p = kartPoz(t, kartDurum.olcu = kartOlcu());
        kartDurum.y = gorun ? p.y : 0; kartDurum.evre = gorun ? p.evre : 'yok';
        kart.visible = gorun && p.gorun;
        hedefIsik.visible = gorun && p.hedef > 0.01; hedefIsik.material.opacity = 0.9 * p.hedef;
        bosIsik.visible = gorun && p.bos > 0.01; bosIsik.material.opacity = 0.9 * p.bos;
        halkalar.forEach(function (h) {
          h.g.visible = p.halka > 0.01; h.g.scale.setScalar(p.halkaOlcek);
          h.dolgu.opacity = 0.22 * p.halka; h.cember.opacity = p.halka;
        });
      }
      if (!kartDurum.m || !(kartParca && kartParca.style.transform)) kartDurum.m = svgMatris(svg, img);
      var m = kartDurum.m;
      kart.matrix.copy(matris4(m)); kart.matrix.elements[13] = KART_Y + kartDurum.y; kart.matrixWorldNeedsUpdate = true;
      return m;
    }

    function fisGuncelle(km, zaman) {
      if (!km) return;
      // Kart tezgahta değilken fiş, kablo ve veri topları da yok (2B'de .is-kartsiz ile aynı). Takmanın hedef
      // evresinde (kart henüz gelmedi) de kartla birlikte gizli: kart.visible'a bağlı.
      var kartVar = kart.visible;
      fis.visible = kartVar;
      if (laptopFis) laptopFis.visible = kartVar;
      if (kablo) kablo.visible = kartVar;
      if (!kartVar) { veri.forEach(function (v) { v.visible = false; }); fis.userData.fisUc = null; return; }
      var takili = !svg.classList.contains('is-unplugged');
      /* Soket ağzı: BoardSVG.KONUM.usb.agiz (kart yereli, dışarı yönü yerel -y). Nokta ağzın 2 birim içinden alınır;
         fiş oradan FIS_PAY kadar dışarı oturur (takılı: gövdenin ön yüzü ağızda; çekik: metalin ucu 23.75 birim dışarıda). */
      var A = BoardSVG.KONUM.usb.agiz;
      var agiz = new DOMPoint(A[0], A[1] + 2).matrixTransform(km), ic = new DOMPoint(A[0], A[1] + 22).matrixTransform(km);
      var dis = new THREE.Vector3((agiz.x - ic.x), 0, (agiz.y - ic.y)).normalize();
      // Soketin merkezi kartta 3.25 birim yüksekte; fiş modelinin merkezi kendi tabanının 6 birim üstünde.
      var ucAgiz = nokta(agiz.x, agiz.y, KART_Y + 0.0325 - 0.06), ucTakili = ucAgiz.clone().addScaledVector(dis, FIS_PAY.takili);
      var hedefUc = takili ? ucTakili.clone() : ucAgiz.addScaledVector(dis, FIS_PAY.cekik);
      var fu = fis.userData;
      if (!fu.uc) { fu.uc = hedefUc.clone(); }
      fu.uc.lerp(hedefUc, 0.12);
      fis.position.copy(fu.uc); fis.position.y += kartDurum.y;   // kart inerken fiş ona takılı iner
      fis.rotation.set(0, Math.atan2(dis.z, -dis.x) , 0);
      // Test kancası: gövde ön yüzü (yerel x = 0) merkezinin ağız merkezine uzaklığı (SVG birimi; takılı ve oturmuşken ≈ 0).
      fis.updateMatrixWorld(); var ag = new DOMPoint(A[0], A[1]).matrixTransform(km);
      fu.fisUc = fis.localToWorld(new THREE.Vector3(0, 0.06, 0)).distanceTo(nokta(ag.x, ag.y, KART_Y + kartDurum.y + 0.0325)) / S;
      // Kablo: laptopun sağ yanındaki fişten çıkar, masaya iner, kartın fişinin arkasına girer.
      // Kablonun ucu: fişin boyun ucundan FIS_ARKA (dikiş görünmesin diye 2 birim içi) ve boyun EKSENİNDEN
      // (fiş merkezi tabanın 6 birim üstünde): eski 0.62 / taban yüksekliği kabloyu boynun altına taşırıyordu.
      var arka = fis.position.clone().addScaledVector(dis, FIS_ARKA); arka.y += 0.06;
      // Fiş takılı konumdan ne kadar çekildi: 0 takılı, 1 tam çekik (kayarken arada).
      var cekme = THREE.MathUtils.clamp(fu.uc.clone().sub(ucTakili).dot(dis) / (FIS_PAY.cekik - FIS_PAY.takili), 0, 1);
      var durum = takili + '|' + arka.x.toFixed(3) + arka.y.toFixed(3) + arka.z.toFixed(3) + '|' + cekme.toFixed(3);
      if (durum !== kabloDurum) {
        kabloDurum = durum;
        if (kablo) { sahne.remove(kablo); kablo.geometry.dispose(); }
        /* Laptop fişinden çıkış payı 0.035 (eskiden 0.12): çıkış yönü breadboard'un sol ön köşesine bakıyor; 0.12'de
           kablo köşenin içinden geçiyordu (oturmuşken de; 2026-10-19 örneklemesi: 26/200 nokta gövdede). Kurallar:
           kablo hiçbir parçanın içinden geçmesin. 0.035'te borunun yüzeyi de (r 0.021) köşenin dışında. */
        var cik = kabloBas.clone().addScaledVector(kabloYon, 0.035);
        /* Ara noktalar (T5 incelemesi I-2, 2026-10-21). Eskiden ikisi de ÇEKİK fişin arkasından alınıyordu: fiş laptopa
           doğru 0.58 çekilince orta nokta laptopun sağ arka köşesinin içine düşüyor, kablo gövdenin içinden geçiyordu
           (0.60'ta 200 noktadan ≈ 60'ı). Şimdi:
           - orta: TAKILI fişe göre (eskisiyle aynı yer), fiş çekildikçe (cekme 0 → 1) takılı fişin masadaki noktasına
             kayar: kablo laptopun köşesini hep dışından dolanır.
           - masa noktası: GERÇEK fişin 0.28 arkasında kalır. İncelemenin önerisi gibi o da takılı fişte kalsaydı çekik
             fiş üstüne geldiğinde kablo fişin gövdesinin içinden yukarı kıvrılıyordu (fiş ≈ 0.45 dışarıdan itibaren),
             0.20–0.30 arasında da masanın altına iniyordu.
           Takılıyken (cekme 0) noktalar eskisiyle aynı. Test: test-sahne3b.mjs, "her 3B karesinde kablo laptopa ve fişe
           girmiyor" (takılı, çekilirken, geri takılırken). */
        var arkaTakili = ucTakili.clone().addScaledVector(dis, FIS_ARKA);
        var orta = cik.clone().lerp(arkaTakili, 0.5);
        orta.z += 0.22;
        /* orta da kartla az kalkar (0.1·y; T5-D incelemesi, görsel M-4, 2026-10-21): yalnız masa noktası kalkarken fiş
           çekik ve kart havadayken eğri ortadan önce masanın altına sarkıyordu (t 450'de merkez çizgisi 0.048 altta).
           Oturmuşken y 0: eğri eskisiyle birebir aynı. Test: test-sahne3b.mjs "fiş çekikken kart inerken". */
        orta.lerp(arkaTakili.clone().addScaledVector(dis, 0.28), cekme).setY(MASA_Y + 0.022 + 0.1 * kartDurum.y);
        /* Masadaki ara nokta (arka + dis·0.28) kartla kalkar (0.4·y): kart havadayken kablo masadan fişe dik bir
           çizgiyle kıvrılmasın. Oturmuşken y 0: bu nokta eskisiyle birebir aynı. */
        kablo = tup([kabloBas, cik.setY(kabloBas.y - 0.012), orta,
                     arka.clone().addScaledVector(dis, 0.28).setY(MASA_Y + 0.04 + 0.4 * kartDurum.y), arka.clone().addScaledVector(dis, 0.06), arka], KABLO_R, kabloMat);
        kablo.receiveShadow = true;
        kabloEgri = kablo.userData.egri;
        sahne.add(kablo);
      }
      veri.forEach(function (v, i) {
        v.visible = takili && !!kabloEgri && kartDurum.evre === 'bitti';   // takma sürerken veri akmaz
        if (v.visible) v.position.copy(kabloEgri.getPointAt(dongu(1 - (zaman / 1900 + i / 3))));
      });
    }

    function parcaGuncelle(zaman, canli) {
      parcaAdlari.forEach(function (ad) {
        var el = svg.querySelector('#wd-part-' + ad);
        var p = parca[ad];
        var gorun = !!el && !el.classList.contains('is-ghost') && getComputedStyle(el).display !== 'none';
        if (gorun && !p) {
          var o = /^led/.test(ad) ? ledKur(ad) : /^(resistor|direnc)/.test(ad) ? direncKur(ad) : ad === 'modul' ? modulKur() : ad === 'buton' ? butonKur() :
            MODEL_PARCALAR[ad] ? MODEL_PARCALAR[ad](el) : JST_KABLOLAR[ad] ? jstKabloKur(el, ad) : KENAR_TELLER[ad] ? kenarTelKur(el, ad) : jumperKur(el, ad);
          if (!o) return;
          p = parca[ad] = { o: o, bas: zaman };
          sahne.add(o);
        }
        if (!p) return;
        p.o.visible = gorun;
        if (!gorun) { if (p.o.userData.isik) p.o.userData.isik.intensity = 0; p.bas = null; return; }
        if (p.bas == null) p.bas = zaman;
        var t = Math.min(1, (zaman - p.bas) / 520), u = p.o.userData;
        if (u.tur === 'jumper') {
          u.tup.geometry.setDrawRange(0, Math.floor(u.toplam * yumusak(Math.min(1, (zaman - p.bas) / 650)) / 3) * 3);
          var akim = canli && t >= 1;
          u.elektron.forEach(function (e, i) {
            e.visible = akim;
            if (akim) e.position.copy(u.egri.getPointAt(dongu(zaman / 1600 + i / 2)));
          });
        } else if (u.tur === 'jst') {
          // JST kablosu: jumper gibi kart ucundan çizilir (650 ms); kol ucundaki fiş çizim bitince. Akış yok (2B'de I2C'de yok).
          var cz = yumusak(Math.min(1, (zaman - p.bas) / 650));
          u.tupler.forEach(function (tp, i) { tp.geometry.setDrawRange(0, Math.floor(u.toplam[i] * cz / 3) * 3); });
          u.fisler[1].visible = cz >= 1;
        } else if (u.tur === 'kenar') {
          // Kenar telleri (7.1): klemens ucundan çizilir (650 ms), kuyruk çizim bitince; sonra vida yarım tur (Sıktım; bir kez, 400 ms).
          var ck = yumusak(Math.min(1, (zaman - p.bas) / 650)), vt = yumusak(Math.max(0, Math.min(1, (zaman - p.bas - 650) / 400)));
          u.teller.forEach(function (tl) {
            tl.tup.geometry.setDrawRange(0, Math.floor(tl.toplam * ck / 3) * 3);
            tl.kuyruk.visible = ck >= 1;
            if (tl.vida) tl.vida.n.quaternion.copy(tl.vida.q0).premultiply(new THREE.Quaternion().setFromAxisAngle(YUKARI, Math.PI * vt));
          });
        } else {
          var dus = (1 - yay(t)) * 0.9;            // yukarıdan düşer, deliğe oturur, sekme
          p.o.position.y = u.tur === 'kumanda' || u.tur === 'surucu' ? Math.max(0, dus) : dus;   // kumanda ve M20 masaya konur: masanın içine sekmez
        }
        if (u.tur === 'kumanda' && u.halka) halkaGuncelle(u.halka, el.classList.contains('is-kol-itik'));
        if (u.tur === 'buton' && u.kapak) {
          u.kapak.position.y = u.kapakY - (el.classList.contains('is-basili') ? 0.05 : 0);
        }
        if (u.tur === 'led') {
          var glow = el.querySelector('.wd-led-glow'), bulb = el.querySelector('.wd-led-bulb');
          var g, r;
          if (el.classList.contains('wd-led-sira')) {
            /* LED sırası (1.5+): durum doğrudan .is-yanik sınıfından, renk değişkenlerden. Parlama
               katmanı Hareket açıkken ~1 sn yumuşuyordu; 3B LED bir adım geriden geliyordu
               (Ders 3.1'de buton basılıyken sönük, bırakınca yanık görünüyordu). */
            var yanik = el.classList.contains('is-yanik'), cs = getComputedStyle(el);
            /* Ders 6.2+: desenin parlaklığı (wiring-diagram.js desenYak: .is-parlak, --parlak = parlak/255): ışıma 2B'deki gibi
               --parlak kadar (wiring-diagram.css: .is-yanik.is-parlak .wd-led-glow opacity); yoksa bugünkü ikili (3.1 ve öncesi). */
            var parlak = el.classList.contains('is-parlak') ? parseFloat(el.style.getPropertyValue('--parlak')) : NaN;
            g = yanik ? (isFinite(parlak) ? Math.max(0, Math.min(1, parlak)) : 1) : 0;
            r = renk(cs.getPropertyValue(yanik ? '--sira-yanik' : '--sira-kapali').trim() ||
                     (bulb ? getComputedStyle(bulb).fill : ''), '#FF3B26');
          } else {
            g = glow ? parseFloat(getComputedStyle(glow).opacity) || 0 : 0;
            r = renk(bulb ? getComputedStyle(bulb).fill : '', '#FF3B26');
          }
          u.mat.color.copy(r).multiplyScalar(0.55 + 0.45 * g);   // sönük LED koyu kırmızı, yanınca açılır
          u.mat.emissive = u.mat.emissive || new THREE.Color();
          u.mat.emissive.copy(r); u.mat.emissiveIntensity = 0.06 + g * 2.2;
          u.isik.color.copy(r); u.isik.intensity = g * 2.4;
          // Gökkuşağı RGB LED: renk SVG'de hue-rotate süzgeciyle dönüyor, burada tonu kaydır.
          if (document.documentElement.hasAttribute('data-led-rgb') && ad === 'led') {
            u.mat.color.offsetHSL(((zaman / 3000) % 1), 0, 0); u.mat.emissive.copy(u.mat.color); u.isik.color.copy(u.mat.color);
          }
        }
      });
    }

    function kare(zaman) {
      if (!calisiyor) return;
      rafId = requestAnimationFrame(kare);
      if (!gorunur || document.hidden || !svg.isConnected) return;
      /* En çok 30 kare/sn (sürüklerken 60): sahne çoğu an durgun, 60'ta çizmek okul
         dizüstülerinde fanı ve pili yoruyordu. Hareketler zamana bağlı, akıcılık bozulmaz. */
      if (!hareket.surukle && zaman - sonCizim < 30) return;
      sonCizim = zaman;
      // İlk karenin zaman damgası kurulumdan biraz geride kalabiliyor: negatif olmasın.
      var z = Math.max(0, zaman - basla);
      var canli = svg.classList.contains('is-live') || svg.classList.contains('is-live1');
      var km = kartGuncelle(z);
      fisGuncelle(km, z);
      parcaGuncelle(z, canli);
      // Adım işareti (6.x): 2B'nin .wd-ring.is-on'u; yükseklik ilk görünür olduğu karede altındaki yüzeyden.
      isaretler.forEach(function (h) {
        var on = (h.sinif || h.daire).classList.contains('is-on');
        if (on && h.zemin === null) { h.zemin = zeminBul(h); h.mesh.position.y = h.zemin + 0.003; }
        halkaGuncelle(h, on);
      });
      yuz.material.opacity = svg.classList.contains('is-xray') ? 0.35 : 1;
      M.breadboard.traverse(function (n) {
        if (n.isMesh) { n.material.transparent = true; n.material.opacity = svg.classList.contains('is-xray') ? 0.35 : 1; }
      });
      var ms = document.documentElement.getAttribute('data-masa') || '';
      if (ms !== masaSon) {
        masaSon = ms;
        sahne.fog.color.set(MASA_RENK[ms] || 0xF6EFE4);   // ufuk: masanın ortalama rengi
        if (!masaDokuUygula(ms || 'varsayilan')) { masaMat.map = null; masaMat.emissiveMap = null; masaMat.color.set(MASA_RENK[ms] || 0xF6EFE4); masaMat.needsUpdate = true; }
      }
      if (z - sonEkran > 120) { sonEkran = z; ekranCiz(ekranTuval, z); ekranDoku.needsUpdate = true; }
      if (sabitKirli) { sabitKirli = false; sabitKadrajHesapla(); }   // ilk kare ve boyut değişimi (6.x): poz çizimden önce
      kameraYerlestir();
      renderer.render(sahne, kamera);
      cipGuncelle();   // 7.1: kenar çipleri bu karenin kamerasıyla (render kameranın matrisini günceller)
    }
    /* Ön kurulum (6.x): glb modelli parçalar ve JST kabloları sahne kurulurken GİZLİ kurulur; aşağıdaki renderer.compile onları da
       derler, baskı dokusu şimdi yüklenir: Koydum / Taktım karesinde shader derlemesi, doku yüklemesi ve geometri kurulumu olmaz
       (LED ışıkları ve takma işaretleri kalıbı). Görünürlük yine her karede SVG'den (parcaGuncelle). Önce modeller: kablonun kol
       ucu modelin düğümünden okunur. 1.x'te ikisi de boş (hiçbir şey kurulmaz). */
    [MODEL_PARCALAR, JST_KABLOLAR, KENAR_TELLER].forEach(function (tur) {
      parcaAdlari.forEach(function (ad) {
        if (!tur[ad] || parca[ad]) return;
        var el = svg.querySelector('#wd-part-' + ad);
        var o = el && (tur === MODEL_PARCALAR ? MODEL_PARCALAR[ad](el) : tur === JST_KABLOLAR ? jstKabloKur(el, ad) : kenarTelKur(el, ad));
        if (!o) return;
        o.visible = false; sahne.add(o); parca[ad] = { o: o, bas: null };
      });
    });
    MODEL_PARCA_ADLARI.forEach(function (ad) {
      var b = parca[ad] && parca[ad].o.userData.model.baski;
      if (b && renderer.initTexture) renderer.initTexture(b.material.map);
    });
    /* Görünmez işaretlerin (takma ışıkları, halkalar, iğneler) shader'ı ilk göründükleri karede derlenmesin:
       r149'da compile görünmez nesnelerin malzemelerini de derler (traverse). Takma ilk 600 ms'de takılmasın. */
    renderer.compile(sahne, kamera);
    rafId = requestAnimationFrame(kare);

    function yoket() {
      calisiyor = false; cancelAnimationFrame(rafId);
      svg.removeEventListener('wd-tak', takOlayi);
      if (io) io.disconnect(); if (ro) ro.disconnect();
      svg.classList.remove('s3b-gizli'); stage.classList.remove('s3b-acik', 's3b-hareketli');
      tuval.remove(); dugme.remove(); ipucu.remove(); cipler.forEach(function (c) { c.el.remove(); }); renderer.dispose();
      kurulu = null;
    }
    /* Kartın ekrandaki kutusu (NDC, {x0, x1, y0, y1}): Box3 köşelerinin kamerayla izdüşümü. Kadraj testi için. */
    function kartEkran() {
      kart.updateMatrixWorld(true);
      var k = new THREE.Box3().setFromObject(kart), r = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      if (k.isEmpty()) return null;
      kamera.updateMatrixWorld();
      [k.min.x, k.max.x].forEach(function (x) { [k.min.y, k.max.y].forEach(function (y) { [k.min.z, k.max.z].forEach(function (z) {
        var v = new THREE.Vector3(x, y, z).project(kamera);
        r.x0 = Math.min(r.x0, v.x); r.x1 = Math.max(r.x1, v.x); r.y0 = Math.min(r.y0, v.y); r.y1 = Math.max(r.y1, v.y);
      }); }); });
      Object.keys(r).forEach(function (a) { r[a] = +r[a].toFixed(3); });
      return r;
    }
    var yuvarla = function (v) { return +(+v).toFixed(3); };
    /* pcb AĞININ üst yüz köşeleri (plan, SVG birimi; kendi yerel kutusundan, dünya matrisiyle): kumanda kolu ve M20. */
    function pcbKoseleri(pcb) {
      if (!pcb) return null;
      var k = new THREE.Box3(), b = new THREE.Box3(), ters = new THREE.Matrix4().copy(pcb.matrixWorld).invert();
      pcb.traverse(function (n) { if (n.isMesh) { if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
        k.union(b.copy(n.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(ters, n.matrixWorld))); } });
      return [[k.min.x, k.min.z], [k.max.x, k.min.z], [k.max.x, k.max.z], [k.min.x, k.max.z]].map(function (c) {
        var w = new THREE.Vector3(c[0], k.max.y, c[1]).applyMatrix4(pcb.matrixWorld); return [w.x / S, w.z / S];
      });
    }
    return { stage: stage, svg: svg, yoket: yoket, renderer: renderer, hareket: hareket,
      kart: function () {
        var p = kartDurum.p || POZ_YOK;
        return { gorun: kart.visible, y: +(KART_Y + kartDurum.y).toFixed(3), fis: fis.visible, evre: kartDurum.evre, igne: igneSay,
          hedef: yuvarla(p.hedef), bos: yuvarla(p.bos), halka: yuvarla(p.halka), olcu: kartDurum.olcu,
          fisUc: fis.userData.fisUc == null ? null : +fis.userData.fisUc.toFixed(2), fisOlcu: fisOlcu, ekran: kartEkran() };
      },
      // Test ve ekran görüntüsü kancası: takmayı t ms'de dondurur (null: saate geri döner).
      kartDondur: function (t) { kartDurum.dondur = t == null ? null : +t; },
      // Test ve ekran görüntüsü kancası: USB kablosu eğrisinden n nokta, düz [x, y, z, …] (4 hane).
      // Robot (7.1): ilk argüman dizgeyse kenar telinin girişi ('BO+', 'VM' …): o telin tüp eğrisinden n nokta (bugünkü USB yolu aynı).
      kabloNoktalari: function (n, m) {
        var e = kabloEgri, a = [];
        if (typeof n === 'string') {
          e = null;
          KENAR_TEL_ADLARI.forEach(function (ad) { if (parca[ad]) parca[ad].o.userData.teller.forEach(function (t) { if (t.giris === n) e = t.egri; }); });
          n = m || 200;
        }
        if (!e) return [];
        e.getSpacedPoints(Math.max(1, n - 1)).forEach(function (v) { a.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); });
        return a;
      },
      /* Robot (7.1) çapaları (dünya [x, y, z]): surucu/<çapa> ve surucu/vida_* (M20 dinlenme pozunda), her kenar teli için dupont-<giriş>
         (pimin klemens ağzına girdiği yer), dupont-arka-<giriş> (gövdenin arka ucu = tüpün başı), kenar-<giriş> (2B'nin kenar ucu =
         tüpün sonu), kuyruk-<giriş> (kuyruğun ucu). */
      capalar: function () {
        var o = {}, w = function (v) { return [+v.x.toFixed(5), +v.y.toFixed(5), +v.z.toFixed(5)]; }, sp = parca.surucu;
        if (sp) dinlenmede(sp.o, function () {
          var sm = sp.o.userData.model;
          Object.keys(sm.capa).forEach(function (a) { if (sm.capa[a]) o['surucu/' + a] = w(sm.capa[a].getWorldPosition(new THREE.Vector3())); });
          Object.keys(sm.vidalar).forEach(function (a) { o['surucu/' + a] = w(sm.vidalar[a].n.getWorldPosition(new THREE.Vector3())); });
        });
        KENAR_TEL_ADLARI.forEach(function (ad) {
          if (parca[ad]) parca[ad].o.userData.teller.forEach(function (t) {
            o['dupont-' + t.giris] = w(t.pim); o['dupont-arka-' + t.giris] = w(t.bas); o['kenar-' + t.giris] = w(t.kenar);
            o['kuyruk-' + t.giris] = w(t.kenar.clone().addScaledVector(t.yon, t.boy));
          });
        });
        return o;
      },
      // M20: düğümler (dünya, dinlenme pozunda), pcb AĞININ üst yüz köşeleri (plan), PCB rengi, baskı var mı, kenar tellerinin rengi.
      surucuBilgi: function () {
        var p = parca.surucu; if (!p) return null;
        var sm = p.o.userData.model;
        return dinlenmede(p.o, function () {
          var d = function (n) { return n ? n.getWorldPosition(new THREE.Vector3()).toArray() : null; }, dugum = {}, renkler = {}, teller = [];
          Object.keys(sm.capa).forEach(function (a) { dugum[a] = d(sm.capa[a]); });
          Object.keys(sm.vidalar).forEach(function (a) { dugum[a] = d(sm.vidalar[a].n); });
          sm.o.traverse(function (n) { if (n.isMesh && n.material.name === 'pcb') renkler.pcb = hex(n.material.color); });
          KENAR_TEL_ADLARI.forEach(function (ad) {
            var q = parca[ad]; if (q) q.o.userData.teller.forEach(function (t) { teller.push({ giris: t.giris, renk: hex(t.tup.material.color), r: t.r, gorunur: q.o.visible }); });
          });
          return { gorunur: p.o.visible, kok: sm.o.matrixWorld.elements.slice(), dugum: dugum, pcbKoseler: pcbKoseleri(sm.o.getObjectByName('pcb')),
            renk: renkler, baski: !!sm.baski, teller: teller };
        });
      },
      // 3B'de görünen parçalar (ad listesi; testin "görünürlük aynası").
      gorunenler: function () { return parcaAdlari.filter(function (ad) { return !!parca[ad] && parca[ad].o.visible; }); },
      /* Test kancası (I-2, 2026-10-21): kablonun geçtiği yerdeki parçaların TERS dünya matrisleri (three sütun sırası,
         16 sayı), fişin kendi yerelindeki kutusu (glb Box3, SVG birimi: x = 0 gövdenin ön yüzü, metal +x), kablo
         yarıçapı ve masa yüksekliği. Test kablo noktalarını laptopun glb yereline (blender/laptop.py: X = x·0.01,
         Y = z·0.01, Z = y·0.01) ve fişin yereline çevirip "kablo hiçbir parçanın içinden geçmesin" kuralını sayar.
         Görev F (2026-10-22): veri topunun yarıçapı (veriR, topun kendi geometrisinden) ve görünen topların son karedeki
         ekran yeri (veri: NDC [x, y], gizli top null). Test topun kablonun dışına taşıp göründüğünü render pikselinden sayar. */
      /* ---- Ders 6.x test kancaları (düz sayılar ve adlar; hiçbiri sahnenin kendi hesap listesini, ör. kameranın sığdırdığı
         noktaları, dışa açmaz: testler kendisi toplar; çürütücü I-5). Dünya birimi; plan SVG birimi = dünya / 0,01. ---- */
      // Kumanda kolu: düğümler (dünya), kol_pivot'un dönüşü, glb'nin pcb AĞININ üst yüz köşeleri (plan), baskı düzlemi, "itik" halkası.
      modulBilgi: function () {
        var p = parca.kumanda; if (!p) return null;
        var km = p.o.userData.model, o = km.o, d = function (n) { return n ? n.getWorldPosition(new THREE.Vector3()).toArray() : null; };
        p.o.updateMatrixWorld(true);
        var dugum = { kol_pivot: d(km.pivot) };
        Object.keys(km.capa).forEach(function (a) { dugum[a] = d(km.capa[a]); });
        var eksen = {};
        ['i2c_alt', 'i2c_ust'].forEach(function (a) { var n = km.capa[a]; eksen[a] = n ? new THREE.Vector3(1, 0, 0).transformDirection(n.matrixWorld).toArray() : null; });
        var pk = pcbKoseleri(o.getObjectByName('pcb'));
        var bs = km.baski, mm = WiringDiagram.KUMANDA.OLCU.mm, baski = null;
        if (bs) {
          var pos = bs.geometry.attributes.position, uv = bs.geometry.attributes.uv, kos = [], uvs = [];
          bs.updateMatrix();
          for (var i = 0; i < pos.count; i++) {
            var v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(bs.matrix);   // kök (PCB yereli) çerçevesi
            kos.push([v.x / S / mm, v.z / S / mm]); uvs.push([uv.getX(i), uv.getY(i)]);
          }
          baski = { koseler: kos, uv: uvs, flipY: bs.material.map.flipY, yukseklik: bs.position.y };
        }
        var h = km.halka, renkler = {};
        o.traverse(function (n) { if (n.isMesh && /^(pcb|kol)$/.test(n.material.name)) renkler[n.material.name] = hex(n.material.color); });
        var q = km.pivot.quaternion;
        // Şapka (kol) ağının köşeleri (dünya; düz dizi x, y, z): test k'nin kadraj silüeti (torna: kutu köşesi cisimde değil).
        var kol = o.getObjectByName('kol'), kolNoktalari = null;
        if (kol && kol.isMesh) {
          var kp = kol.geometry.attributes.position, kw = new THREE.Vector3(); kolNoktalari = [];
          for (var j = 0; j < kp.count; j++) { kw.fromBufferAttribute(kp, j).applyMatrix4(kol.matrixWorld); kolNoktalari.push(+kw.x.toFixed(5), +kw.y.toFixed(5), +kw.z.toFixed(5)); }
        }
        return { gorunur: p.o.visible, kok: o.matrixWorld.elements.slice(), dugum: dugum, eksen: eksen, kolPivotQ: [q.x, q.y, q.z, q.w],
          pcbKoseler: pk, baski: baski, renk: renkler, kolNoktalari: kolNoktalari,
          halka: h ? { gorunur: h.mesh.visible && p.o.visible, x: h.x, y: h.y, r: h.r0 * h.mesh.scale.x, yukseklik: h.mesh.getWorldPosition(new THREE.Vector3()).y,
            renk: hex(h.mesh.material.color), opak: h.mesh.material.opacity } : null };
      },
      // JST kablosu: dört tel × n (dünya; OLCU.tel sırasıyla; renk tüp malzemesinden) ve merkez çizgi.
      // ad (Ders 7.1: 'kablo-i2c-surucu') verilmezse bugünkü gibi ilk JST kablosu; fisler: her fişin ucu ve ağzının ortası (dünya).
      jstNoktalari: function (n, ad) {
        ad = ad || JST_KABLO_ADLARI.filter(function (a) { return parca[a]; })[0];
        var u = ad && parca[ad] && parca[ad].o.userData;
        if (!u) return null;
        var duz = function (e) { var a = []; e.getSpacedPoints(Math.max(1, n - 1)).forEach(function (v) { a.push(+v.x.toFixed(5), +v.y.toFixed(5), +v.z.toFixed(5)); }); return a; };
        var ay = M.jst.getObjectByName('jst_agiz').position.y;
        return { teller: u.teller.map(function (t) { return { ad: t.ad, ofs: t.ofs, r: t.r, renk: hex(t.tup.material.color), n: duz(t.egri) }; }), merkez: duz(u.merkez),
          fisler: u.fisler.map(function (f) { f.updateMatrixWorld(true); return { uc: f.userData.uc, agiz: f.localToWorld(new THREE.Vector3(0, ay, 0)).toArray() }; }) };
      },
      /* Engeller: AD'LI dünya kutuları ([x0, y0, z0, x1, y1, z1]): kart/<ağ>, kart/baslik-<i>, kumanda/<ağ>, breadboard, laptop/<ağ>,
         LED/direnç/buton, usb-fis; bağlanılan soketler; her JST fişi için ağız, giriş yönü (yerel +x), Y ölçeği, arka yüz ve
         içerideki / dışarıdaki kısmın yönlü kutusu (8 köşe; köşe i: x biti 1, y biti 2, z biti 4); tüp eğrileri (jumper'lar, USB
         kablosu, I2C telleri; 200 nokta) ve yarıçapları; laptopun kablo çıkışı; kartın glb kökünün dünya matrisi. */
      engeller: function () {
        sahne.updateMatrixWorld(true);
        var k = {}, dizi = function (b) { return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]; };
        agKutulari(M.kart, 'kart/', k);
        baslikBloklari.forEach(function (b, i) { k['kart/baslik-' + i] = new THREE.Box3().setFromObject(b); });
        MODEL_PARCA_ADLARI.forEach(function (ad) { if (parca[ad]) agKutulari(parca[ad].o.userData.model.o, ad + '/', k); });
        Object.keys(k).forEach(function (a) { if (/_baski$/.test(a)) delete k[a]; });
        k.breadboard = new THREE.Box3().setFromObject(M.breadboard);
        agKutulari(M.laptop, 'laptop/', k);
        parcaAdlari.forEach(function (ad) {
          var p = parca[ad]; if (p && p.o.visible && /^(led|direnc|resistor|buton|modul)/.test(ad)) k[ad] = new THREE.Box3().setFromObject(p.o);
        });
        if (fis.visible) k['usb-fis'] = new THREE.Box3().setFromObject(fis);
        var out = {}; Object.keys(k).forEach(function (a) { out[a] = dizi(k[a]); });
        var soket = function (o) { var n = o && o.getObjectByName('jst'); return n ? dizi(new THREE.Box3().setFromObject(n)) : null; };
        var fisler = [], tupler = [];
        /* Fişin içerideki (yerel x >= 0: sokette) ve dışarıdaki (x <= 0, kulak dahil) kısmı AĞ AĞ (gövde ve kulak kutu biçimli):
           tek Box3'ü ağız düzleminde bölmek kulağın enini sokete taşırdı (kulak yalnız arka uçta, dışarıda). */
        var ic = new THREE.Box3(), dis = new THREE.Box3();
        if (M.jst) M.jst.traverse(function (n) {
          if (!n.isMesh) return;
          var b = yerelKutu(M.jst, n);
          if (b.max.x > 0) ic.union(new THREE.Box3(new THREE.Vector3(Math.max(0, b.min.x), b.min.y, b.min.z), b.max.clone()));
          if (b.min.x < 0) dis.union(new THREE.Box3(b.min.clone(), new THREE.Vector3(Math.min(0, b.max.x), b.max.y, b.max.z)));
        });
        JST_KABLO_ADLARI.forEach(function (ad) {
          var p = parca[ad]; if (!p) return;
          var u = p.o.userData, fk2 = u.kutu, ay = M.jst.getObjectByName('jst_agiz').position.y;
          u.fisler.forEach(function (f) {
            f.updateMatrixWorld(true);
            var kose8 = function (b) { return kutuKoseleri(b).map(function (v) { return v.applyMatrix4(f.matrixWorld).toArray(); }); };
            fisler.push({ uc: f.userData.uc, olcekY: f.scale.y, agiz: f.localToWorld(new THREE.Vector3(0, ay, 0)).toArray(),
              giris: new THREE.Vector3(1, 0, 0).transformDirection(f.matrixWorld).toArray(), arka: f.localToWorld(new THREE.Vector3(fk2.min.x, ay, 0)).toArray(),
              ic: kose8(ic), dis: kose8(dis), kutu: dizi(new THREE.Box3().setFromObject(f)) });
          });
          var on = ad === 'kablo-i2c' ? 'i2c' : ad.replace(/^kablo-/, '');   // 6.x: i2c/<tel>; 7.1: i2c-surucu/<tel>
          u.teller.forEach(function (t) { tupler.push({ ad: on + '/' + t.ad, r: t.r, n: t.egri.getSpacedPoints(199).reduce(function (a, v) { a.push(v.x, v.y, v.z); return a; }, []) }); });
        });
        // Ders 7.1 kenar telleri (görünenler): tüp + kuyruk tek kırık çizgi (tel/<giriş>).
        KENAR_TEL_ADLARI.forEach(function (ad) {
          var p = parca[ad]; if (!p || !p.o.visible) return;
          p.o.userData.teller.forEach(function (t) {
            var n = t.egri.getSpacedPoints(199).reduce(function (a, v) { a.push(v.x, v.y, v.z); return a; }, []);
            for (var i = 1; i <= 50; i++) { var q = t.kenar.clone().addScaledVector(t.yon, t.boy * i / 50); n.push(q.x, q.y, q.z); }
            tupler.push({ ad: 'tel/' + t.giris, r: t.r, n: n });
          });
        });
        parcaAdlari.forEach(function (ad) {
          var p = parca[ad]; if (!p || !p.o.visible || p.o.userData.tur !== 'jumper') return;
          tupler.push({ ad: 'jumper/' + ad, r: p.o.userData.tup.geometry.parameters.radius,
            n: p.o.userData.egri.getSpacedPoints(199).reduce(function (a, v) { a.push(v.x, v.y, v.z); return a; }, []) });
        });
        if (kabloEgri && kablo && kablo.visible) tupler.push({ ad: 'usb', r: KABLO_R, n: kabloEgri.getSpacedPoints(199).reduce(function (a, v) { a.push(v.x, v.y, v.z); return a; }, []) });
        return { kutular: out, soketler: { kart: soket(M.kart), kumanda: parca.kumanda ? soket(parca.kumanda.o.userData.model.o) : null,
            surucu: parca.surucu ? soket(parca.surucu.o.userData.model.o) : null },
          fisler: fisler, tupler: tupler, noktalar: { kabloCikis: kabloBas.toArray() }, kartMatris: M.kart.matrixWorld.elements.slice() };
      },
      // Adım işaretleri (2B halkalarının 3B aynası): kimlik, görünürlük, merkez ve o anki yarıçap (SVG birimi), yükseklik, zemin, renk.
      isaretBilgi: function () {
        return isaretler.map(function (h) {
          return { id: h.id || h.daire.id, gorunur: h.mesh.visible, x: h.x, y: h.y, r: h.r0 * h.mesh.scale.x, yukseklik: h.mesh.position.y, zemin: h.zemin,
            renk: hex(h.mesh.material.color), opak: h.mesh.material.opacity };
        });
      },
      kameraBilgi: function () {
        return { konum: kamera.position.toArray(), hedef: odak.hedef.toArray(), fov: kamera.fov, en: kamera.userData.en, boy: kamera.userData.boy, sabit: SABIT_KADRAJ,
          sis: [sahne.fog.near, sahne.fog.far], kesit: [kamera.near, kamera.far] };
      },
      laptopEkran: function () { var L = ekranKoseleri(); return L ? L.map(function (v) { return v.toArray(); }) : null; },
      // Görünür ağların üçgen ve çizim sayısı (sahne ağacından; kameradan ve ayıklamadan bağımsız; çizim aralığı ve örnek sayısıyla).
      sahneSay: function () {
        var u = 0, c = 0;
        sahne.traverseVisible(function (n) {
          if (!n.isMesh) return;
          var g = n.geometry, say = g.index ? g.index.count : g.attributes.position.count;
          if (g.drawRange && isFinite(g.drawRange.count)) say = Math.min(say, g.drawRange.count);
          u += Math.floor(say / 3) * (n.isInstancedMesh ? n.count : 1); c++;
        });
        return { ucgen: u, cizim: c };
      },
      ledBilgi: function () {
        var o = {};
        parcaAdlari.forEach(function (ad) { var p = parca[ad]; if (p && p.o.userData.tur === 'led') o[ad] = { yogunluk: +p.o.userData.mat.emissiveIntensity.toFixed(4) }; });
        return o;
      },
      kabloCevre: function () {
        var ters = function (o) {
          o.updateMatrixWorld(true);
          return o.matrixWorld.clone().invert().elements.map(function (v) { return +v.toFixed(6); });
        };
        return { laptop: ters(M.laptop), fis: ters(fis), r: KABLO_R, masaY: MASA_Y,
          fisKutu: [fk.min.x, fk.min.y, fk.min.z, fk.max.x, fk.max.y, fk.max.z].map(function (v) { return +(v / S).toFixed(2); }),
          veriR: veri[0].geometry.parameters.radius,
          veri: veri.map(function (v) {
            if (!v.visible) return null;
            var e = v.position.clone().project(kamera);
            return [+e.x.toFixed(4), +e.y.toFixed(4)];
          }) };
      } };
  }

  /* Sahne sonradan çiziliyor (WiringDiagram.mount); #wd-svg gelince kur. */
  function izle() {
    var bul = function () { var st = document.getElementById('wd-stage'); if (st) kur(st); };
    bul();
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var svg = document.getElementById('wd-svg');
        if (svg && (!kurulu || kurulu.svg !== svg)) bul();
      }).observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', izle); else izle();

  /* Yenilerken eski SVG devre görünmesin (kart-sahne3b.js ile aynı): 3B yüklenene
     kadar SVG gizli, yerinde breadboard'un Blender render'ı; kurulamazsa SVG'ye düş. */
  function bekleBitti() { document.documentElement.classList.remove('s3b-bekle'); }
  if (window.Hareket && Hareket.aktif && webglVar()) {
    document.documentElement.classList.add('s3b-bekle');
    setTimeout(bekleBitti, 8000);
  }

  /* bilgi(): son karede çizilen üçgen/çağrı sayısı (test için: tuval boş mu). */
  return { kur: kur, get kurulu() { return !!kurulu; },
    // Test ve ekran görüntüsü kancası: kart takmasını t ms'de dondur (null: saate dön). Playwright'a nesne gitmesin: null döner.
    kartDondur: function (t) { if (kurulu) kurulu.kartDondur(t); return null; },
    // Test ve ekran görüntüsü kancası: USB kablosunun eğrisinden n nokta, düz dizi (kablo tahtanın içinden geçmesin).
    kabloNoktalari: function (n, m) { return kurulu ? kurulu.kabloNoktalari(n, m) : []; },
    // Test kancası: kablonun çevresindeki parçaların (laptop, kartın fişi) ters dünya matrisleri + kablo yarıçapı
    // + veri toplarının yarıçapı ve ekrandaki yeri.
    kabloCevre: function () { return kurulu ? kurulu.kabloCevre() : null; },
    // Ders 6.x test kancaları (düz sayılar ve adlar; ayrıntı sahneKur'un dönüşünde).
    modulBilgi: function () { return kurulu ? kurulu.modulBilgi() : null; },
    jstNoktalari: function (n, ad) { return kurulu ? kurulu.jstNoktalari(n || 200, ad) : null; },
    // Robot (Ders 7.1) test kancaları: çapalar (dünya), M20, 3B'de görünen parçalar.
    capalar: function () { return kurulu ? kurulu.capalar() : null; },
    surucuBilgi: function () { return kurulu ? kurulu.surucuBilgi() : null; },
    gorunenler: function () { return kurulu ? kurulu.gorunenler() : []; },
    engeller: function () { return kurulu ? kurulu.engeller() : null; },
    isaretBilgi: function () { return kurulu ? kurulu.isaretBilgi() : []; },
    bilgi: function () {
      return kurulu ? { ucgen: kurulu.renderer.info.render.triangles, cagri: kurulu.renderer.info.render.calls,
        kare: kurulu.renderer.info.render.frame,   // çizilen kare sayacı (test: "en çok N karede")
        hareket: kurulu.hareket.acik, yon: +kurulu.hareket.yon.toFixed(3), egim: +kurulu.hareket.egim.toFixed(3),
        kart: kurulu.kart ? kurulu.kart() : null,
        // 6.x: kamera (konum, hedef, fov, tuvalin CSS boyu, sabit kadraj mı), laptop ekranının dört köşesi, görünür ağların üçgen /
        // çizim sayısı (sahne ağacından), LED ışımaları, GPU belleği (geometri, doku).
        kamera: kurulu.kameraBilgi(), laptopEkran: kurulu.laptopEkran(), sahne: kurulu.sahneSay(), led: kurulu.ledBilgi(),
        ekran: ekranCizilen,   // laptop ekranına son çizilen: 'ide' | 'zemin' (görüntü yok/yüklenmedi) | null (I13)
        program: kurulu.renderer.info.programs ? kurulu.renderer.info.programs.length : null,   // derlenmiş shader programı sayısı (test s)
        bellek: { geometri: kurulu.renderer.info.memory.geometries, doku: kurulu.renderer.info.memory.textures } } : null;
    } };
})();
