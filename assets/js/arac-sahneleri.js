/* ÜRETİLİR: blender/arac-sahne.py (R-4 aşama 4g); elle yazılmaz. Girdi: blender/arac-sahne-tanim.json + araç GLB. */
window.AracSahneleri = window.AracSahneleri || {};
window.AracSahneleri["arac"] = {
 "adimlar": [
  {
   "ad": "guc",
   "checkpoint": "Güç",
   "chip": "Güç",
   "dugme": "Çıkardım",
   "gizle": [
    "guc-kablosu-takili",
    "usb-masa",
    "govde-kutu",
    "motor-kablo-kutu"
   ],
   "hint": "Güç",
   "part": [
    "govde-masa",
    "motor-kablo-masa",
    "guc-kablosu-masa"
   ],
   "ring": "fis-masa",
   "usb": false,
   "yakin": null
  },
  {
   "ad": "devre-sok",
   "checkpoint": "Eski devre",
   "chip": "Eski devre",
   "dugme": "Çıkardım",
   "gizle": [
    "devre71"
   ],
   "hint": "Eski devre",
   "part": [],
   "ring": "devre",
   "yakin": "devre"
  },
  {
   "ad": "kart-yeni",
   "checkpoint": "Kart",
   "chip": "Kart",
   "dugme": "Taktım",
   "gizle": [
    "kart-eski",
    "i2c1-masa"
   ],
   "hint": "Kart",
   "part": [
    "kart-yeni",
    "i2c1-yeni"
   ],
   "ring": "kart-sutun",
   "yakin": "kart-sutun"
  },
  {
   "ad": "bb-tabla",
   "checkpoint": "Breadboard",
   "chip": "Breadboard",
   "dugme": "Koydum",
   "gizle": [
    "bb-masa",
    "kart-yeni",
    "surucu-masa",
    "i2c1-yeni",
    "motor-kablo-masa",
    "guc-kablosu-masa"
   ],
   "hint": "Breadboard",
   "part": [
    "bb-arac",
    "kart-arac",
    "surucu-gevsek",
    "i2c1-ara",
    "motor-kablo-ara",
    "guc-kablosu-ara"
   ],
   "ring": "tabla",
   "yakin": null
  },
  {
   "ad": "surucu-v5",
   "checkpoint": "Motor sürücü",
   "chip": "Motor sürücü",
   "dugme": "Taktım",
   "gizle": [
    "surucu-gevsek",
    "i2c1-ara",
    "motor-kablo-ara",
    "guc-kablosu-ara"
   ],
   "hint": "Motor sürücü",
   "part": [
    "surucu-v5",
    "i2c1-arac",
    "motor-kablo-v5",
    "guc-kablosu-v5"
   ],
   "ring": "v5-a",
   "yakin": "v5-a"
  },
  {
   "ad": "kol",
   "checkpoint": "Kumanda kolu",
   "chip": "Kumanda kolu",
   "dugme": "Taktım",
   "gizle": [
    "kol-masa"
   ],
   "hint": "Kumanda kolu",
   "part": [
    "kol-v5",
    "i2c2-arac"
   ],
   "ring": "v5-b",
   "yakin": "kol-kablo"
  },
  {
   "ad": "powerbank",
   "checkpoint": "Powerbank",
   "chip": "Powerbank",
   "dugme": "Koydum",
   "gizle": [
    "powerbank-masa"
   ],
   "hint": "Powerbank",
   "part": [
    "powerbank-kafes",
    "mandallar"
   ],
   "ring": "kafes",
   "yakin": "mandal"
  },
  {
   "ad": "motor-kablo",
   "checkpoint": "Motor kabloları",
   "chip": "Motor kabloları",
   "dugme": "Koydum",
   "gizle": [
    "motor-kablo-v5"
   ],
   "hint": "Motor kabloları",
   "part": [
    "motor-kablo-arac"
   ],
   "ring": "motor-kablo",
   "yakin": null
  },
  {
   "ad": "guc-kablosu",
   "checkpoint": "Güç kablosu",
   "chip": "Güç kablosu",
   "dugme": "Koydum",
   "gizle": [
    "guc-kablosu-v5"
   ],
   "hint": "Güç kablosu",
   "part": [
    "guc-kablosu-arac"
   ],
   "ring": "vm",
   "yakin": "vm"
  },
  {
   "ad": "guc-82",
   "checkpoint": "Güç",
   "chip": "Güç",
   "dugme": "Çıkardım",
   "gizle": [],
   "hint": "Güç",
   "part": [],
   "ring": "usb-arac",
   "usb": false,
   "yakin": "usb-arac"
  },
  {
   "ad": "kutu-82",
   "checkpoint": "Kutu",
   "chip": "Kutu",
   "dugme": "Koydum",
   "gizle": [],
   "hint": "Kutu",
   "part": [],
   "ring": "kutu",
   "yakin": "kutu"
  },
  {
   "ad": "guc-91",
   "checkpoint": "Güç",
   "chip": "Güç",
   "dugme": "Çıkardım",
   "gizle": [],
   "hint": "Güç",
   "part": [],
   "ring": "guc-fisi",
   "usb": false,
   "yakin": "guc-fisi"
  },
  {
   "ad": "kart-kablo-91",
   "checkpoint": "Kart kablosu",
   "chip": "Kart kablosu",
   "dugme": "Çıkardım",
   "gizle": [
    "kart-kablo-kartta"
   ],
   "hint": "Kart kablosu",
   "part": [
    "kart-kablo-bosta"
   ],
   "ring": "kart-typec",
   "yakin": "kart-typec"
  },
  {
   "ad": "kutu",
   "checkpoint": "Kutu",
   "chip": "Kutu",
   "dugme": "Koydum",
   "gizle": [
    "govde-masa",
    "bb-arac",
    "kart-arac",
    "surucu-v5",
    "i2c1-arac",
    "kol-v5",
    "i2c2-arac",
    "powerbank-kafes",
    "mandallar",
    "motor-kablo-arac",
    "guc-kablosu-arac",
    "kart-kablo-bosta"
   ],
   "hint": "Kutu",
   "part": [
    "arac-kutuda"
   ],
   "ring": "kutu",
   "yakin": "kutu"
  }
 ],
 "cipYerleri": {
  "kol": {
   "arac-kutuda": [
    0.4663,
    0.0388
   ],
   "kol-v5": [
    0.6768,
    0.2204
   ]
  }
 },
 "durumlar": {
  "arac81": [
   "arac-kutuda"
  ],
  "masa71": [
   "govde-kutu",
   "bb-masa",
   "devre71",
   "kart-eski",
   "surucu-masa",
   "i2c1-masa",
   "motor-kablo-kutu",
   "guc-kablosu-takili",
   "kol-masa",
   "powerbank-masa",
   "usb-masa"
  ],
  "tam-kart-kablo": [
   "govde-masa",
   "bb-arac",
   "kart-arac",
   "surucu-v5",
   "i2c1-arac",
   "kol-v5",
   "i2c2-arac",
   "powerbank-kafes",
   "mandallar",
   "motor-kablo-arac",
   "guc-kablosu-arac",
   "kart-kablo-kartta"
  ]
 },
 "goruntu": [
  1280,
  880
 ],
 "halkalar": {
  "devre": [
   0.2574,
   0.6072,
   0.0592
  ],
  "fis-masa": [
   0.4117,
   0.6261,
   0.0459
  ],
  "guc-fisi": [
   0.5793,
   0.5858,
   0.0371
  ],
  "kafes": [
   0.5916,
   0.5181,
   0.1383
  ],
  "kart-sutun": [
   0.3396,
   0.5271,
   0.0357
  ],
  "kart-typec": [
   0.6185,
   0.3605,
   0.0323
  ],
  "kutu": [
   0.4296,
   0.3135,
   0.1881
  ],
  "motor-kablo": [
   0.6475,
   0.3107,
   0.0769
  ],
  "tabla": [
   0.584,
   0.4129,
   0.1504
  ],
  "usb-arac": [
   0.4022,
   0.1527,
   0.0319
  ],
  "v5-a": [
   0.6453,
   0.3381,
   0.0858
  ],
  "v5-b": [
   0.6719,
   0.3076,
   0.0822
  ],
  "vm": [
   0.6577,
   0.3588,
   0.0351
  ]
 },
 "katmanlar": {
  "bb-masa": "assets/img/arac/arac/bb-masa.webp",
  "powerbank-masa": "assets/img/arac/arac/powerbank-masa.webp",
  "i2c1-masa": "assets/img/arac/arac/i2c1-masa.webp",
  "usb-masa": "assets/img/arac/arac/usb-masa.webp",
  "guc-kablosu-takili": "assets/img/arac/arac/guc-kablosu-takili.webp",
  "kart-eski": "assets/img/arac/arac/kart-eski.webp",
  "surucu-masa": "assets/img/arac/arac/surucu-masa.webp",
  "devre71": "assets/img/arac/arac/devre71.webp",
  "kol-masa": "assets/img/arac/arac/kol-masa.webp",
  "kart-kablo-kartta": "assets/img/arac/arac/kart-kablo-kartta.webp",
  "govde-kutu": "assets/img/arac/arac/govde-kutu.webp",
  "motor-kablo-kutu": "assets/img/arac/arac/motor-kablo-kutu.webp",
  "guc-kablosu-masa": "assets/img/arac/arac/guc-kablosu-masa.webp",
  "govde-masa": "assets/img/arac/arac/govde-masa.webp",
  "motor-kablo-masa": "assets/img/arac/arac/motor-kablo-masa.webp",
  "i2c1-yeni": "assets/img/arac/arac/i2c1-yeni.webp",
  "kart-yeni": "assets/img/arac/arac/kart-yeni.webp",
  "bb-arac": "assets/img/arac/arac/bb-arac.webp",
  "motor-kablo-ara": "assets/img/arac/arac/motor-kablo-ara.webp",
  "kart-arac": "assets/img/arac/arac/kart-arac.webp",
  "i2c1-ara": "assets/img/arac/arac/i2c1-ara.webp",
  "guc-kablosu-ara": "assets/img/arac/arac/guc-kablosu-ara.webp",
  "surucu-gevsek": "assets/img/arac/arac/surucu-gevsek.webp",
  "motor-kablo-v5": "assets/img/arac/arac/motor-kablo-v5.webp",
  "surucu-v5": "assets/img/arac/arac/surucu-v5.webp",
  "guc-kablosu-v5": "assets/img/arac/arac/guc-kablosu-v5.webp",
  "i2c1-arac": "assets/img/arac/arac/i2c1-arac.webp",
  "i2c2-arac": "assets/img/arac/arac/i2c2-arac.webp",
  "kol-v5": "assets/img/arac/arac/kol-v5.webp",
  "mandallar": "assets/img/arac/arac/mandallar.webp",
  "powerbank-kafes": "assets/img/arac/arac/powerbank-kafes.webp",
  "motor-kablo-arac": "assets/img/arac/arac/motor-kablo-arac.webp",
  "guc-kablosu-arac": "assets/img/arac/arac/guc-kablosu-arac.webp",
  "kart-kablo-bosta": "assets/img/arac/arac/kart-kablo-bosta.webp",
  "arac-kutuda": "assets/img/arac/arac/arac-kutuda.webp",
  "usb": "assets/img/arac/arac/usb.webp"
 },
 "taban": "assets/img/arac/arac/taban.webp",
 "yakinlar": {
  "devre": [
   0.1965,
   0.5185,
   0.1219,
   0.1773
  ],
  "guc-fisi": [
   0.5236,
   0.5048,
   0.1114,
   0.162
  ],
  "kart-sutun": [
   0.2908,
   0.4562,
   0.0975,
   0.1418
  ],
  "kart-typec": [
   0.5736,
   0.2952,
   0.0897,
   0.1305
  ],
  "kol-kablo": [
   0.6387,
   0.2348,
   0.1327,
   0.193
  ],
  "kutu": [
   0.2516,
   0.0,
   0.3535,
   0.5142
  ],
  "mandal": [
   0.4539,
   0.4592,
   0.1836,
   0.267
  ],
  "usb-arac": [
   0.3543,
   0.0831,
   0.0957,
   0.1392
  ],
  "v5-a": [
   0.5766,
   0.2382,
   0.1373,
   0.1997
  ],
  "vm": [
   0.6174,
   0.3001,
   0.0807,
   0.1173
  ]
 }
};
