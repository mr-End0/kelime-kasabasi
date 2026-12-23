"""GitHub Pages için sunucusuz siteyi hazırlar: python3 araclar/site.py HEDEF_KLASOR"""
import shutil, sys
from pathlib import Path

web, out = Path(__file__).resolve().parent.parent / 'web', Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
for f in web.iterdir():
    if f.name not in ('sw.js', 'qrcode.js'):  # Yalnızca sunucu sürümü kullanır
        shutil.copy(f, out / f.name)
page = (web / 'index.html').read_text('utf-8')
extra = '''<meta name="description" content="Piksel kasabada yürü, İngilizce sorularını çöz, canavarları yen. Ücretsiz ve üyeliksiz.">
<meta property="og:title" content="Kelime Kasabası">
<meta property="og:description" content="Piksel kasabada yürü, İngilizce sorularını çöz, canavarları yen.">
<link rel="icon" href="ikon-192.png">
<link rel="apple-touch-icon" href="ikon-192.png">
<link rel="manifest" href="manifest.webmanifest">
</head>'''
assert page.count('</head>') == 1
(out / 'index.html').write_text(page.replace('</head>', extra), 'utf-8')
(out / '.nojekyll').write_text('')
