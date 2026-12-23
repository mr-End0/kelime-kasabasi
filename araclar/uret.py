"""İçeriği tek dosyada toplar: python uret.py <study-content.json> <feedback-notes.json>"""
import json, re, sys
from pathlib import Path
K = Path(__file__).parent
course, notes = (json.load(open(p, encoding='utf-8')) for p in sys.argv[1:3])
TR = {'appearance': 'Dış görünüş', 'personality': 'Kişilik', 'routines': 'Günlük yaşam', 'questions': 'Soru ve cevap', 'transfer': 'Son görev'}
topics, words = [], []
for p in course['paths']:
    main = []
    for q in p['items']:
        if q.get('type') == 'vocab': continue
        n = notes.get(q['id'], {})
        it = {'id': q['id'], 'q': q['q'], 'a': q['a'], 'hint': q['hint'], 'opts': q['opts']}
        if q.get('type') == 'build': it['build'] = q['parts']
        if q.get('listen'): it['say'] = q['listen']
        if n.get('options'): it['why'] = n['options']
        main.append(it)
    topics.append({'id': p['id'], 'title': p['title'], 'tr': TR[p['id']], 'intro': p['intro'], 'ex': p['example'], 'main': main})
for w in course['words']:
    words.append({'en': w['en'], 'tr': w['tr'], 'say': w.get('say', ''), 'ex': w['example'], 't': w['topic']})
cur = None
for line in (K / 'adalar.txt').read_text(encoding='utf-8').splitlines():
    c = line[1:].split('|')
    if line[0] == '@':
        cur = {'id': c[0], 'title': c[1], 'tr': c[2], 'intro': c[3], 'ex': c[4], 'main': [], 'new': 1}; topics.append(cur)
    elif line[0] in '?~':
        q = c[0]; it = {'id': f"{cur['id']}-{len(cur['main'])+1}"}
        if line[0] == '~': it['say'], q = q.split('¶')
        it |= {'q': q, 'a': c[1], 'opts': c[1:5], 'hint': c[5]}; cur['main'].append(it)
    elif line[0] == '=':
        parts = [x for x in c[1:] if x[0] != '+']
        cur['main'].append({'id': f"{cur['id']}-{len(cur['main'])+1}", 'q': 'Cümleyi kur: ' + c[0], 'a': ' '.join(parts),
                            'build': parts, 'opts': [x.lstrip('+') for x in c[1:]], 'hint': 'Büyük harfle başlayan parçadan başla.'})
    else:
        en, tr, say, ex = line.split('|'); words.append({'en': en, 'tr': tr, 'say': say, 'ex': ex, 't': cur['id']})
bank, lv, sk = [], '', ''
for line in (K / 'banka.txt').read_text(encoding='utf-8').splitlines():
    if line[0] == '#': lv, sk = line[1:].split(); n = 0; continue
    n += 1; c = line.split('|'); it = {'id': f'{lv}-{sk}-{n}', 'lv': lv, 'sk': sk}; q = c[0]
    if '¶' in q:
        text, q = q.split('¶'); it['say' if sk == 'listening' else 'text'] = text.strip()
    it['q'] = q
    if sk == 'writing': it['accept'] = c[1].split('/'); it['a'] = it['accept'][0]; it['hint'] = c[2]
    else: it['a'] = c[1]; it['opts'] = c[1:5]; it['hint'] = c[5]
    bank.append(it)
stories = []
for line in (K / 'hikaye.txt').read_text(encoding='utf-8').splitlines():
    c = line[1:].split('|')
    if line[0] == '*': stories.append({'title': c[0], 'tr': c[1], 'open': c[2], 'pages': []})
    elif line[0] == '%': stories[-1]['pages'].append({'title': c[0], 'text': c[1], 'tasks': []})
    elif line[0] == '?': stories[-1]['pages'][-1]['tasks'].append({'q': c[0], 'a': c[1], 'opts': c[1:-1], 'hint': c[-1]})
    else: stories[-1]['pages'][-1]['tasks'].append({'q': c[0], 'a': c[1].split('/')[0], 'accept': c[1].split('/'), 'hint': c[2]})
# Denetim
assert len({w['en'] for w in words}) == len(words), 'tekrar eden kelime'
for q in bank + [m for t in topics for m in t['main']] + [k for s in stories for p in s['pages'] for k in p['tasks']]:
    if 'opts' in q and 'build' not in q:
        assert q['a'] in q['opts'] and len(set(q['opts'])) == len(q['opts']) >= 3, q
    if 'build' in q: assert ' '.join(q['build']) == q['a'] and set(q['build']) <= set(q['opts']), q
from collections import Counter
assert set(Counter((q['lv'], q['sk']) for q in bank).values()) == {6}
assert all(len(p['tasks']) == 3 for s in stories for p in s['pages'])
out = {'topics': topics, 'words': words, 'bank': bank, 'stories': stories}
(K.parent / 'web' / 'content.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(topics), 'ada', len(words), 'kelime', len(bank), 'banka', len(stories), 'hikâye')
