# Kelime Kasabası

Piksel art İngilizce öğrenme oyunu. Kasabada yürünür, binalara girilir, sorular canavar savaşına dönüşür.

## Site

Oyunun sunucusuz sürümü `gh-pages` dalından yayınlanır. Bu dal `python3 araclar/site.py HEDEF_KLASOR` ile üretilir. Bu sürümde ilerleme oyuncunun tarayıcısında kalır, sınıflar yalnızca aynı cihazda çalışır.

## Bilgisayarda çalıştırma

Python 3.10 ya da üstü yeterlidir, ek paket gerekmez.

    python3 app.py

Tarayıcıda http://127.0.0.1:8000 adresini aç. Windows'ta komut `py app.py` olabilir.

## PythonAnywhere'e kurma

1. **Files** bölümünde `kelime-kasabasi` klasörü aç, zip içindekileri oraya yükle.
2. **Web** bölümünde yeni bir uygulama oluştur: *Manual configuration*, Python 3.10 ya da üstü.
3. WSGI dosyasının içini şununla değiştir (KULLANICI yerine kendi adın):

       import sys
       sys.path.insert(0, '/home/KULLANICI/kelime-kasabasi')
       from app import application

4. **Reload** düğmesine bas.

Lingo Quest aynı hesapta yayındaysa onun WSGI dosyasını değiştirme. Bu oyun için ayrı bir web uygulaması gerekir.

Bütün hesaplar ve ilerleme `kasaba.db` dosyasındadır. Yedek almak için bu dosyayı kopyala. Başka bir yer için `KASABA_DB` ortam değişkenini kullan.

## Dosyalar

| Dosya | İş |
|---|---|
| `app.py` | Sunucu: hesap, sınıf, Arena puanı, hikâye, öğretmen ekranı |
| `web/art.js` | Bütün piksel çizimler (kodla üretilir) ve 36 süs |
| `web/town.js` | Yürünen kasaba |
| `web/game.js` | Soru üretimi, tekrar planı, seviye testi, savaş sahnesi |
| `web/play.js` | Soru ekranı, mini oyunlar, Arena |
| `web/app.js` | Pencereler, sınıf, dükkân, ayarlar, kasaba turu |
| `web/api.js` | Sunucuya bağlanır, sunucu yoksa cihazda kayıt tutar |
| `web/content.json` | 264 kelime, 168 seviye sorusu, ada görevleri, hikâyeler |
| `araclar/` | İçerik kaynak metinleri ve `content.json` üreticisi |
| `tests/` | Sunucu testleri: `python3 -m unittest discover tests` |

Yazı tipi Jersey (SIL Open Font License), karekod kitaplığı qrcode-generator (MIT).
