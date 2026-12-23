"""Kelime Kasabası sunucusu. Yalnızca Python 3.10+ standart kitaplığı ve SQLite kullanır.

Yerelde:        python3 app.py            (http://127.0.0.1:8000)
PythonAnywhere: WSGI dosyasında `from app import application`
"""
import datetime as dt, hashlib, hmac, json, math, mimetypes, os, random, re, secrets, sqlite3, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
DB = os.environ.get('KASABA_DB', str(ROOT / 'kasaba.db'))
SECURE = os.environ.get('KASABA_HTTP') != '1'  # Yerel http denemesinde güvenli çerez kapatılır
rnd = random.SystemRandom()
C = json.loads((WEB / 'content.json').read_text('utf-8'))
WORDS = C['words']
PUBLIC = json.dumps({k: v for k, v in C.items() if k != 'stories'}, ensure_ascii=False).encode()
ITEMS = [dict(zip(('id', 'name', 'slot', 'style', 'a', 'b', 'rar'), l.split('|')))
         for l in re.search(r'const ITEMS = `(.*?)`', (WEB / 'art.js').read_text('utf-8'), re.S)[1].split('\n')]
MODES = {'words': 60, 'sentences': 90, 'listening': 60, 'typing': 75, 'sorting': 45, 'detective': 60}
ODDS = [[('efsanevi', 95), ('ozel', 5)], [('destansi', 69), ('efsanevi', 30), ('ozel', 1)], [('destansi', 100)]]
LIMIT, GOAL, N, SESSION = 6, 100, 2 ** 14, 60 * 86400
BOTS = [('Bot Ada', 5200), ('Bot Mert', 4100), ('Bot Zeynep', 2900), ('Bot Kaan', 1700), ('Bot Elif', 800)]

SCHEMA = '''
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, user TEXT UNIQUE COLLATE NOCASE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, pw TEXT NOT NULL, code TEXT NOT NULL, state TEXT, ver INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries(k TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tries_k ON tries(k, at);
CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL, week TEXT NOT NULL, qid TEXT, src TEXT, sk TEXT, q TEXT, a TEXT, ex TEXT, ok INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS logs_u ON logs(uid, id);
CREATE INDEX IF NOT EXISTS logs_w ON logs(uid, week, ok);
CREATE TABLE IF NOT EXISTS classes(code TEXT PRIMARY KEY, name TEXT NOT NULL, owner INTEGER REFERENCES users(id) ON DELETE CASCADE, bots INTEGER NOT NULL DEFAULT 0, made TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS members(code TEXT NOT NULL REFERENCES classes(code) ON DELETE CASCADE, uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, alias TEXT NOT NULL COLLATE NOCASE, PRIMARY KEY(code, uid), UNIQUE(code, alias));
CREATE TABLE IF NOT EXISTS turns(id TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL REFERENCES classes(code) ON DELETE CASCADE, mode TEXT NOT NULL, day TEXT NOT NULL, week TEXT NOT NULL, at INTEGER NOT NULL, ends INTEGER NOT NULL, paused INTEGER, score INTEGER NOT NULL DEFAULT 0, combo INTEGER NOT NULL DEFAULT 0, correct INTEGER NOT NULL DEFAULT 0, tried INTEGER NOT NULL DEFAULT 0, miss TEXT NOT NULL DEFAULT '[]', cur TEXT, state TEXT NOT NULL DEFAULT 'open');
CREATE INDEX IF NOT EXISTS turns_c ON turns(code, week, state);
CREATE INDEX IF NOT EXISTS turns_u ON turns(uid, day);
CREATE TABLE IF NOT EXISTS story(code TEXT NOT NULL REFERENCES classes(code) ON DELETE CASCADE, week TEXT NOT NULL, page INTEGER NOT NULL, task INTEGER NOT NULL, uid INTEGER NOT NULL, PRIMARY KEY(code, week, page, task));
CREATE TABLE IF NOT EXISTS rewards(code TEXT NOT NULL REFERENCES classes(code) ON DELETE CASCADE, week TEXT NOT NULL, rank INTEGER NOT NULL, uid INTEGER, alias TEXT, score INTEGER, item TEXT, PRIMARY KEY(code, week, rank));
'''


class Err(Exception):
    def __init__(self, msg, status=400):
        super().__init__(msg)
        self.status = status


def connect():
    db = sqlite3.connect(DB, timeout=15, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db


with connect() as _db:
    _db.executescript(SCHEMA)
_db.close()

ms = lambda: int(time.time() * 1000)
day = lambda at=None: (dt.datetime.fromtimestamp((ms() if at is None else at) / 1000, dt.timezone.utc) + dt.timedelta(hours=3)).date().isoformat()
plus = lambda d, n: (dt.date.fromisoformat(d) + dt.timedelta(days=n)).isoformat()


def week(d=None):
    d = d or day()
    return plus(d, -dt.date.fromisoformat(d).weekday())


def start_ms(d):  # İstanbul gününün başlangıcı
    return int(dt.datetime.fromisoformat(d + 'T00:00:00+03:00').timestamp() * 1000)


def norm(s):
    s = re.sub(r"[’‘`´]", "'", str(s).lower())
    return re.sub(r'\s+', ' ', re.sub(r'[.,!?;:“”"]', '', s)).strip()


def text(v, lo, hi, msg):
    v = re.sub(r'[\x00-\x1f\x7f]', '', v if isinstance(v, str) else '').strip()
    if not lo <= len(v) <= hi:
        raise Err(msg)
    return v


def num(v, default=0):
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) else default


# ---------- Hesap ----------
def make_hash(pw):
    salt = secrets.token_bytes(16)
    return salt.hex() + ':' + hashlib.scrypt(pw.encode(), salt=salt, n=N, r=8, p=1).hex()


def check_hash(pw, stored):
    salt, h = stored.split(':')
    return hmac.compare_digest(hashlib.scrypt(str(pw).encode(), salt=bytes.fromhex(salt), n=N, r=8, p=1).hex(), h)


DUMMY = make_hash(secrets.token_hex(8))
new_code = lambda: '-'.join(''.join(rnd.choice('23456789ABCDEFGHJKLMNPQRSTUVWXYZ') for _ in range(5)) for _ in range(4))
clean_code = lambda s: re.sub(r'[^A-Z0-9]', '', str(s or '').upper())
token_id = lambda t: hashlib.sha256(t.encode()).hexdigest()


def limit(db, key, most, secs):
    now = int(time.time())
    db.execute('DELETE FROM tries WHERE at<?', (now - 86400,))
    if db.execute('SELECT COUNT(*) FROM tries WHERE k=? AND at>?', (key, now - secs)).fetchone()[0] >= most:
        raise Err('Çok fazla deneme oldu. Biraz sonra yeniden dene.', 429)
    db.execute('INSERT INTO tries VALUES(?,?)', (key, now))


def session(rq, uid):
    t = secrets.token_urlsafe(32)
    rq.db.execute('DELETE FROM sessions WHERE until<?', (int(time.time()),))
    rq.db.execute('INSERT INTO sessions VALUES(?,?,?)', (token_id(t), uid, int(time.time()) + SESSION))
    rq.cookie = f'kasaba={t}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION}' + ('; Secure' if SECURE else '')


def register(rq, b):
    limit(rq.db, 'reg:' + rq.ip, 40, 3600)
    user = text(b.get('user'), 3, 24, 'Kullanıcı adı 3 ile 24 karakter arasında olsun.')
    if not re.fullmatch(r'[A-Za-z0-9_.ğüşöçıİĞÜŞÖÇ-]+', user):
        raise Err('Kullanıcı adında yalnızca harf, rakam, nokta, tire ve alt çizgi kullan.')
    name = text(b.get('name'), 2, 20, 'Görünen adın 2 ile 20 karakter arasında olsun.')
    pw = new_pw(b.get('password'))
    role = 'teacher' if b.get('role') == 'teacher' else 'student'
    if rq.db.execute('SELECT 1 FROM users WHERE user=?', (user,)).fetchone():
        raise Err('Bu kullanıcı adı alınmış.')
    code = new_code()
    cur = rq.db.execute('INSERT INTO users(user,name,role,pw,code,made) VALUES(?,?,?,?,?,?)', (user, name, role, make_hash(pw), make_hash(clean_code(code)), ms()))
    session(rq, cur.lastrowid)
    return {'code': code}


def new_pw(v):
    if not isinstance(v, str) or not 8 <= len(v) <= 80:
        raise Err('Şifre en az 8 karakter olsun.')
    return v


def login(rq, b):
    name = str(b.get('user') or '')[:24]
    limit(rq.db, 'log:' + rq.ip, 60, 900)
    limit(rq.db, 'log:' + name.lower(), 12, 900)
    u = rq.db.execute('SELECT * FROM users WHERE user=?', (name,)).fetchone()
    if not check_hash(b.get('password') or '', u['pw'] if u else DUMMY) or not u:
        raise Err('Kullanıcı adı ya da şifre yanlış.', 401)
    rq.db.execute('DELETE FROM tries WHERE k=?', ('log:' + name.lower(),))
    session(rq, u['id'])
    return {}


def recover(rq, b):
    name = str(b.get('user') or '')[:24]
    limit(rq.db, 'rec:' + rq.ip, 20, 3600)
    limit(rq.db, 'rec:' + name.lower(), 6, 3600)
    pw = new_pw(b.get('password'))
    u = rq.db.execute('SELECT * FROM users WHERE user=?', (name,)).fetchone()
    if not check_hash(clean_code(b.get('code')), u['code'] if u else DUMMY) or not u:
        raise Err('Kullanıcı adı ya da kurtarma kodu yanlış.', 401)
    code = new_code()
    rq.db.execute('UPDATE users SET pw=?, code=? WHERE id=?', (make_hash(pw), make_hash(clean_code(code)), u['id']))
    rq.db.execute('DELETE FROM sessions WHERE uid=?', (u['id'],))
    session(rq, u['id'])
    return {'code': code}


def password(rq, b):
    limit(rq.db, f'pw:{rq.me["id"]}', 10, 900)
    if not check_hash(b.get('old') or '', rq.me['pw']):
        raise Err('Eski şifren yanlış.')
    rq.db.execute('UPDATE users SET pw=? WHERE id=?', (make_hash(new_pw(b.get('new'))), rq.me['id']))
    rq.db.execute('DELETE FROM sessions WHERE uid=? AND token<>?', (rq.me['id'], token_id(rq.token)))
    return {}


def code(rq, b):
    limit(rq.db, f'pw:{rq.me["id"]}', 10, 900)
    if not check_hash(b.get('password') or '', rq.me['pw']):
        raise Err('Şifren yanlış.')
    c = new_code()
    rq.db.execute('UPDATE users SET code=? WHERE id=?', (make_hash(clean_code(c)), rq.me['id']))
    return {'code': c}


def logout(rq, b):
    if rq.token:
        rq.db.execute('DELETE FROM sessions WHERE token=?', (token_id(rq.token),))
    rq.cookie = 'kasaba=; Path=/; HttpOnly; Max-Age=0'
    return {}


def boot(rq, b):
    u = rq.me
    if not u:
        return {'user': None, 'state': None, 'classes': []}
    cl = rq.db.execute('SELECT c.code,c.name,c.owner=? own,(SELECT COUNT(*) FROM members m WHERE m.code=c.code) n FROM classes c WHERE c.owner=? OR EXISTS(SELECT 1 FROM members m WHERE m.code=c.code AND m.uid=?) ORDER BY c.made,c.code', (u['id'],) * 3).fetchall()
    return {'user': {'id': u['id'], 'name': u['name'], 'role': u['role']}, 'state': json.loads(u['state']) if u['state'] else None, 'ver': u['ver'],
            'classes': [{'code': c['code'], 'name': c['name'], 'own': bool(c['own']), 'n': c['n']} for c in cl]}


def save(rq, b):
    st = b.get('state')
    raw = json.dumps(st, ensure_ascii=False)
    if not isinstance(st, dict) or len(raw) > 200_000:
        raise Err('Kayıt geçersiz.')
    cur = rq.db.execute('UPDATE users SET state=?, ver=ver+1 WHERE id=? AND ver=?', (raw, rq.me['id'], b.get('ver')))
    if not cur.rowcount:
        raise Err('Bu hesapla başka bir yerde daha yeni bir ilerleme var.', 409)
    return {'ver': b['ver'] + 1}


def log(rq, b):
    now, items = ms(), b.get('items')
    if not isinstance(items, list) or len(items) > 300:
        raise Err('Kayıt geçersiz.')
    for x in items:
        if not isinstance(x, dict):
            continue
        at = int(min(now, max(now - 7 * 86400_000, num(x.get('at'), now))))
        s = lambda k, n: str(x.get(k) if x.get(k) is not None else '')[:n]
        rq.db.execute('INSERT INTO logs(uid,at,week,qid,src,sk,q,a,ex,ok) VALUES(?,?,?,?,?,?,?,?,?,?)', (rq.me['id'], at, week(day(at)), s('id', 80), s('src', 16), s('sk', 16), s('q', 300), s('a', 200), s('ex', 200), int(bool(x.get('ok')))))
    rq.db.execute('DELETE FROM logs WHERE uid=? AND id<(SELECT MIN(id) FROM (SELECT id FROM logs WHERE uid=? ORDER BY id DESC LIMIT 3000))', (rq.me['id'],) * 2)
    return {}


def history(rq, b):
    off = max(0, int(num(b.get('offset'))))
    r = rq.db.execute('SELECT at,sk,q,a,ex,ok FROM logs WHERE uid=? ORDER BY id DESC LIMIT 21 OFFSET ?', (rq.me['id'], off)).fetchall()
    return {'items': [{**dict(x), 'ok': bool(x['ok'])} for x in r[:20]], 'more': len(r) > 20}


# ---------- Sınıf ----------
def cls(rq, b, own=False):
    c = rq.db.execute('SELECT * FROM classes WHERE code=?', (clean_code(b.get('code')),)).fetchone()
    mine = c and c['owner'] == rq.me['id']
    if own and not mine:
        raise Err('Bu sınıfın öğretmeni değilsin.', 403)
    if not c or not mine and not rq.db.execute('SELECT 1 FROM members WHERE code=? AND uid=?', (c['code'], rq.me['id'])).fetchone():
        raise Err('Bu sınıfa erişimin yok.', 404)
    return c


def class_create(rq, b):
    if rq.me['role'] != 'teacher':
        raise Err('Sınıfı öğretmen açar.', 403)
    name = text(b.get('name'), 2, 40, 'Sınıf adı 2 ile 40 karakter arasında olsun.')
    if rq.db.execute('SELECT COUNT(*) FROM classes WHERE owner=?', (rq.me['id'],)).fetchone()[0] >= 30:
        raise Err('En fazla 30 sınıf açabilirsin.')
    c = clean_code(new_code())[:10]
    rq.db.execute('INSERT INTO classes VALUES(?,?,?,0,?)', (c, name, rq.me['id'], day()))
    return {'code': c}


def class_join(rq, b):
    limit(rq.db, f'join:{rq.me["id"]}', 20, 900)
    alias, c = text(b.get('alias'), 2, 18, 'Takma adın 2 ile 18 karakter arasında olsun.'), clean_code(b.get('code'))
    if c == 'KASABA':  # Kişiye özel antrenman sınıfı
        c = f'KASABA{rq.me["id"]}'
        rq.db.execute('INSERT OR IGNORE INTO classes VALUES(?,?,NULL,1,?)', (c, 'Antrenman Sınıfı', plus(week(), -7)))
    k = rq.db.execute('SELECT * FROM classes WHERE code=?', (c,)).fetchone()
    if not k or k['bots'] and c != f'KASABA{rq.me["id"]}':
        raise Err('Bu kodla bir sınıf bulunamadı.', 404)
    try:
        rq.db.execute('INSERT INTO members VALUES(?,?,?) ON CONFLICT(code,uid) DO UPDATE SET alias=excluded.alias', (c, rq.me['id'], alias))
    except sqlite3.IntegrityError:
        raise Err('Bu takma ad sınıfta kullanılıyor.')
    return {'code': c}


def class_leave(rq, b):
    rq.db.execute('DELETE FROM members WHERE code=? AND uid=?', (cls(rq, b)['code'], rq.me['id']))
    return {}


def frac(s):
    return int.from_bytes(hashlib.sha256(s.encode()).digest()[:4], 'big') / 2 ** 32


def bot_score(i, w):
    full = BOTS[i][1] * (.7 + frac(w + str(i)) * .7)
    part = 1 if w < week() else (dt.date.fromisoformat(day()) - dt.date.fromisoformat(w)).days / 7 + .1
    return round(full * min(1, part) / 10) * 10


def expire(db, code_):
    db.execute("UPDATE turns SET state='done' WHERE code=? AND state='open' AND paused IS NULL AND ends<=?", (code_, ms()))


def board(db, c, w=None):
    q = "SELECT t.uid,m.alias,SUM(t.score) score,MAX(t.at) at FROM turns t JOIN members m ON m.code=t.code AND m.uid=t.uid WHERE t.code=? AND t.state='done'" + (' AND t.week=?' if w else '') + ' GROUP BY t.uid'
    rows = [{**dict(r), 'bot': False} for r in db.execute(q, (c['code'], w) if w else (c['code'],))]
    if c['bots']:
        weeks, x = [], week(c['made'])
        while x <= week():
            weeks.append(x)
            x = plus(x, 7)
        rows += [{'uid': None, 'alias': n, 'score': sum(bot_score(i, k) for k in ([w] if w else weeks)), 'at': i, 'bot': True} for i, (n, _) in enumerate(BOTS)]
    return sorted((r for r in rows if r['score'] > 0), key=lambda r: (-r['score'], r['at']))


def settle(db, c):
    expire(db, c['code'])
    w, done = week(c['made']), {r[0] for r in db.execute('SELECT DISTINCT week FROM rewards WHERE code=?', (c['code'],))}
    while w < week():
        if w not in done:
            db.execute('INSERT OR IGNORE INTO rewards VALUES(?,?,0,NULL,NULL,NULL,NULL)', (c['code'], w))
            for i, r in enumerate(board(db, c, w)[:3]):
                rar = rnd.choices(*zip(*ODDS[i]))[0]
                db.execute('INSERT OR IGNORE INTO rewards VALUES(?,?,?,?,?,?,?)', (c['code'], w, i + 1, r['uid'], r['alias'], r['score'], rnd.choice([x['id'] for x in ITEMS if x['rar'] == rar])))
        w = plus(w, 7)


def story_of(w):
    return C['stories'][(dt.date.fromisoformat(w).toordinal() // 7) % len(C['stories'])]


def story(rq, c):
    w, pages, opened = week(), [], True
    s, done = story_of(w), {(r['page'], r['task']): r['uid'] for r in rq.db.execute('SELECT * FROM story WHERE code=? AND week=?', (c['code'], w))}
    for i, p in enumerate(s['pages']):
        n = sum((i, j) in done for j in range(3))
        state = 'done' if n == 3 else 'active' if opened else 'locked'
        opened = opened and n == 3
        pages.append({'title': p['title'], 'state': state, 'n': n, 'text': '' if state == 'locked' else p['text'], 'tasks': [
            {'q': t['q'], 'opts': sorted(t['opts'], key=lambda o: frac(o + w)) if t.get('opts') else None, 'hint': t['hint'],
             'by': '' if (i, j) not in done else 'me' if done[i, j] == rq.me['id'] else 'class'} for j, t in enumerate(p['tasks'])] if state == 'active' else []})
    return {'title': s['title'], 'tr': s['tr'], 'open': s['open'], 'week': w, 'pages': pages, 'mine': sum(u == rq.me['id'] for u in done.values()), 'who': len(set(done.values()))}


def goal(rq, c):
    r = rq.db.execute('SELECT m.uid,COUNT(DISTINCT l.qid) n FROM members m JOIN logs l ON l.uid=m.uid AND l.week=? AND l.ok=1 WHERE m.code=? GROUP BY m.uid', (week(), c['code'])).fetchall()
    return {'n': sum(x['n'] for x in r), 'target': GOAL, 'who': len(r), 'mine': next((x['n'] for x in r if x['uid'] == rq.me['id']), 0)}


def class_view(rq, b):
    c, w = cls(rq, b), week()
    settle(rq.db, c)
    turn = lambda t: {k: t[k] for k in ('mode', 'score', 'correct', 'tried', 'at')}
    mine = [dict(t) for t in rq.db.execute("SELECT * FROM turns WHERE code=? AND uid=? AND state='done' ORDER BY at", (c['code'], rq.me['id']))]
    rec = {}
    for m in MODES:
        l = [t for t in mine if t['mode'] == m]
        best = max((t for t in l if t['tried']), key=lambda t: (t['correct'] / t['tried'], t['tried']), default=None)
        rec[m] = {'best': best and turn(best), 'recent': [turn(t) for t in l[-3:][::-1]]}
    row = lambda r: {'alias': r['alias'], 'score': r['score'], 'me': r['uid'] == rq.me['id'], 'bot': r['bot']}
    wins = {}
    for r in rq.db.execute('SELECT * FROM rewards WHERE code=? AND rank>0 ORDER BY week DESC, rank', (c['code'],)):
        wins.setdefault(r['week'], []).append({'alias': r['alias'], 'score': r['score'], 'rank': r['rank'], 'item': r['item'], 'me': r['uid'] == rq.me['id']})
    a = rq.db.execute('SELECT alias FROM members WHERE code=? AND uid=?', (c['code'], rq.me['id'])).fetchone()
    total = lambda k: sum(t['score'] for t in mine if t['week'] == k)
    return {'code': c['code'], 'name': c['name'], 'alias': a and a['alias'], 'ends': start_ms(plus(w, 7)), 'weekStart': w, 'weekly': [row(r) for r in board(rq.db, c, w)], 'overall': [row(r) for r in board(rq.db, c)],
            'winners': [{'week': k, 'rows': v} for k, v in list(wins.items())[:8]], 'rewards': [{'week': k, 'rank': x['rank'], 'item': x['item']} for k, v in wins.items() for x in v if x['me']],
            'activity': {'cur': total(w), 'prev': total(plus(w, -7)), 'recent': [turn(t) for t in mine[-8:][::-1]]}, 'records': rec, 'goal': goal(rq, c), 'story': story(rq, c)}


def story_answer(rq, b):
    c, p, t = cls(rq, b), int(num(b.get('page'), -1)), int(num(b.get('task'), -1))
    limit(rq.db, f'story:{rq.me["id"]}', 60, 600)
    s = story_of(week())
    if not (0 <= p < 3 and 0 <= t < 3) or story(rq, c)['pages'][p]['state'] != 'active':
        raise Err('Bu ipucu artık açık değil.', 409)
    q, a = s['pages'][p]['tasks'][t], b.get('answer')
    ok = any(norm(x) == norm(a) for x in q['accept']) if q.get('accept') else a == q['a']
    if ok:
        rq.db.execute('INSERT OR IGNORE INTO story VALUES(?,?,?,?,?)', (c['code'], week(), p, t, rq.me['id']))
    return {'ok': ok, 'hint': q['hint'], 'story': story(rq, c)}


# ---------- Arena: soru ve puan sunucuda ----------
def others(w, n):
    out = []
    for x in rnd.sample(WORDS, len(WORDS)):
        if all(x['tr'] != y['tr'] and x['en'] != y['en'] for y in [w, *out]):
            out.append(x)
            if len(out) == n:
                return out


def shuffled(l):
    return rnd.sample(l, len(l))


def blank(w):
    i = w['ex'].lower().find(w['en'].lower())
    return None if i < 0 else w['ex'][:i] + '___' + w['ex'][i + len(w['en']):]


def question(mode):
    pick = lambda f=lambda x: True: rnd.choice([x for x in WORDS if f(x)])
    w = pick()
    line = lambda x: f"{x['en']} = {x['tr']}"
    if mode == 'words':
        l = [w, *others(w, 2)]
        r = shuffled(l)
        return {'pub': {'left': [x['en'] for x in l], 'right': [x['tr'] for x in r]}, 'ans': [r.index(x) for x in l], 'show': ' · '.join(map(line, l)), 'en': w['en']}
    if mode == 'sentences':
        w = pick(lambda x: 3 < len(x['ex'].split(' ')) < 9)
        p = w['ex'].split(' ')
        q = shuffled(p)
        while q == p:
            q = shuffled(p)
        return {'pub': {'parts': q, 'tr': line(w)}, 'ans': w['ex'], 'show': w['ex'], 'en': w['en']}
    if mode == 'typing':
        w = pick(lambda x: len(x['en']) < 22 and '?' not in x['en'] and blank(x))
        return {'pub': {'tr': w['tr'], 'ex': blank(w), 'hint': '   '.join(x[0] + ' _' * (len(x) - 1) for x in w['en'].split(' '))}, 'ans': w['en'], 'show': w['en'], 'en': w['en']}
    if mode == 'sorting':
        ts = [t for t in C['topics'] if t['id'] != 'transfer']
        w = pick(lambda x: x['t'] != 'transfer')
        t = next(t for t in ts if t['id'] == w['t'])
        o = shuffled([t, *rnd.sample([x for x in ts if x is not t], 3)])
        return {'pub': {'en': w['en'], 'opts': [x['tr'] for x in o]}, 'ans': o.index(t), 'show': f"{w['en']} → {t['tr']}", 'en': w['en']}
    if mode == 'detective':
        l, k = [w, *others(w, 4)], rnd.randrange(4)
        return {'pub': {'rows': [[x['en'], l[4]['tr'] if i == k else x['tr']] for i, x in enumerate(l[:4])]}, 'ans': k, 'show': line(l[k]), 'en': l[k]['en']}
    o = shuffled([w, *others(w, 3)])
    return {'pub': {'say': w['en'], 'opts': [x['tr'] for x in o]}, 'ans': o.index(w), 'show': line(w), 'en': w['en']}


def pub(t, gave=0):
    done = t['state'] != 'open'
    return {'id': t['id'], 'mode': t['mode'], 'left': 0 if done else max(0, t['ends'] - (t['paused'] or ms())), 'total': MODES[t['mode']] * 1000, 'paused': bool(t['paused']) and not done, 'score': t['score'], 'combo': t['combo'],
            'correct': t['correct'], 'tried': t['tried'], 'q': None if done else json.loads(t['cur'])['pub'], 'done': done, 'miss': json.loads(t['miss']), 'gave': gave}


def get_turn(rq, b):
    get = lambda: rq.db.execute('SELECT * FROM turns WHERE id=? AND uid=?', (str(b.get('id')), rq.me['id'])).fetchone()
    t = get()
    if not t:
        raise Err('Bu tur bulunamadı.', 404)
    expire(rq.db, t['code'])
    return dict(get())


def arena_status(rq, b):
    c = cls(rq, b)['code']
    expire(rq.db, c)
    best = dict(rq.db.execute("SELECT mode,MAX(score) FROM turns WHERE code=? AND uid=? AND state='done' GROUP BY mode", (c, rq.me['id'])).fetchall())
    top = dict(rq.db.execute("SELECT mode,MAX(score) FROM turns WHERE code=? AND day=? AND state='done' GROUP BY mode", (c, day())).fetchall())
    t = rq.db.execute("SELECT * FROM turns WHERE code=? AND uid=? AND state='open'", (c, rq.me['id'])).fetchone()
    return {'left': LIMIT - used(rq), 'limit': LIMIT, 'best': best, 'top': top, 'turn': t and pub(t)}


def used(rq):
    return rq.db.execute('SELECT COUNT(*) FROM turns WHERE uid=? AND day=?', (rq.me['id'], day())).fetchone()[0]


def arena_start(rq, b):
    c, mode = cls(rq, b)['code'], b.get('mode')
    if not isinstance(mode, str) or mode not in MODES:
        raise Err('Oyun bulunamadı.')
    if not rq.db.execute('SELECT 1 FROM members WHERE code=? AND uid=?', (c, rq.me['id'])).fetchone():
        raise Err('Arena öğrenciler içindir.', 403)
    rq.db.execute("UPDATE turns SET state='done' WHERE uid=? AND state='open' AND paused IS NULL AND ends<=?", (rq.me['id'], ms()))
    if rq.db.execute("SELECT 1 FROM turns WHERE uid=? AND state='open'", (rq.me['id'],)).fetchone():
        raise Err('Önce yarım kalan turunu bitir.', 409)
    if used(rq) >= LIMIT:
        raise Err('Bugünkü Arena hakların bitti.')
    i = secrets.token_hex(10)
    rq.db.execute('INSERT INTO turns(id,uid,code,mode,day,week,at,ends,cur) VALUES(?,?,?,?,?,?,?,?,?)', (i, rq.me['id'], c, mode, day(), week(), ms(), ms() + MODES[mode] * 1000 + 800, json.dumps(question(mode), ensure_ascii=False)))
    return {'turn': pub(get_turn(rq, {'id': i}))}


def arena_answer(rq, b):
    t = get_turn(rq, b)
    if t['state'] != 'open':
        return {'turn': pub(t)}
    if t['paused']:
        raise Err('Tur duraklatıldı.')
    q, a = json.loads(t['cur']), b.get('answer')
    ans = q['ans']
    ok = isinstance(a, list) and a == ans if isinstance(ans, list) else (type(a) is int and a == ans) if isinstance(ans, int) else norm(a) == norm(ans)
    miss, gave = json.loads(t['miss']), 100 + 10 * min(3, t['combo']) if ok else 0
    if not ok and q['en'] not in miss:
        miss.append(q['en'])
    rq.db.execute('UPDATE turns SET score=score+?, combo=?, correct=correct+?, tried=tried+1, miss=?, cur=? WHERE id=?', (gave, t['combo'] + 1 if ok else 0, int(ok), json.dumps(miss, ensure_ascii=False), json.dumps(question(t['mode']), ensure_ascii=False), t['id']))
    return {'ok': ok, 'show': q['show'], 'turn': pub(get_turn(rq, b), gave)}


def arena_pause(rq, b):
    get_turn(rq, b)
    rq.db.execute("UPDATE turns SET paused=? WHERE id=? AND state='open' AND paused IS NULL", (ms(), b['id']))
    return {'turn': pub(get_turn(rq, b))}


def arena_resume(rq, b):
    get_turn(rq, b)
    # Duraklatmadan dönünce yeni soru gelir: durup cevabı aramak puan kazandırmaz
    t = get_turn(rq, b)
    if t['paused'] and t['state'] == 'open':
        rq.db.execute('UPDATE turns SET ends=ends+?-paused, paused=NULL, cur=? WHERE id=?', (ms(), json.dumps(question(t['mode']), ensure_ascii=False), t['id']))
    return {'turn': pub(get_turn(rq, b))}


def arena_quit(rq, b):
    get_turn(rq, b)
    rq.db.execute("UPDATE turns SET state='quit' WHERE id=? AND state='open'", (b['id'],))
    return {}


def arena_end(rq, b):
    return {'turn': pub(get_turn(rq, b))}


# ---------- Öğretmen ----------
def teacher_view(rq, b):
    c, w, out = cls(rq, b, True), week(), []
    settle(rq.db, c)
    for m in rq.db.execute('SELECT m.uid,m.alias,u.state FROM members m JOIN users u ON u.id=m.uid WHERE m.code=? ORDER BY m.alias', (c['code'],)).fetchall():
        s = json.loads(m['state'] or '{}')
        acts = {r['sk']: [r['o'], r['n']] for r in rq.db.execute('SELECT sk,SUM(ok) o,COUNT(*) n FROM logs WHERE uid=? GROUP BY sk', (m['uid'],))}
        streak, level, seen = s.get('streak'), s.get('level'), s.get('seen')
        out.append({'id': m['uid'], 'alias': m['alias'], 'acts': acts, 'week': rq.db.execute("SELECT COALESCE(SUM(score),0) FROM turns WHERE code=? AND uid=? AND week=? AND state='done'", (c['code'], m['uid'], w)).fetchone()[0],
                    'last': rq.db.execute('SELECT MAX(at) FROM logs WHERE uid=?', (m['uid'],)).fetchone()[0], 'xp': num(s.get('xp')), 'level': level if level in ('A1', 'A2', 'B1', 'B2') else None,
                    'streak': num(streak.get('n')) if isinstance(streak, dict) else 0, 'words': len(seen) if isinstance(seen, dict) else 0})
    hard = rq.db.execute('SELECT l.q,l.ex,COUNT(*) n FROM logs l JOIN members m ON m.uid=l.uid WHERE m.code=? AND l.ok=0 GROUP BY l.qid ORDER BY n DESC LIMIT 8', (c['code'],)).fetchall()
    return {'code': c['code'], 'name': c['name'], 'students': out, 'goal': goal(rq, c), 'hard': [dict(h) for h in hard], 'story': story(rq, c)}


def teacher_kick(rq, b):
    rq.db.execute('DELETE FROM members WHERE code=? AND uid=?', (cls(rq, b, True)['code'], int(num(b.get('id') if not isinstance(b.get('id'), str) else int(b['id']) if b['id'].isdigit() else 0))))
    return {}


def teacher_rename(rq, b):
    rq.db.execute('UPDATE classes SET name=? WHERE code=?', (text(b.get('name'), 2, 40, 'Sınıf adı 2 ile 40 karakter arasında olsun.'), cls(rq, b, True)['code']))
    return {}


OPEN = {'boot': boot, 'register': register, 'login': login, 'recover': recover, 'logout': logout}
AUTH = {'save': save, 'log': log, 'history': history, 'password': password, 'code': code, 'class/create': class_create, 'class/join': class_join, 'class/leave': class_leave, 'class/view': class_view, 'story/answer': story_answer,
        'arena/status': arena_status, 'arena/start': arena_start, 'arena/answer': arena_answer, 'arena/pause': arena_pause, 'arena/resume': arena_resume, 'arena/quit': arena_quit, 'arena/end': arena_end,
        'teacher/view': teacher_view, 'teacher/kick': teacher_kick, 'teacher/rename': teacher_rename}


class Request:
    cookie = None

    def __init__(self, env, db):
        self.db, self.ip = db, env.get('HTTP_X_REAL_IP') or env.get('REMOTE_ADDR') or '-'
        m = re.search(r'(?:^|;\s*)kasaba=([\w-]+)', env.get('HTTP_COOKIE', ''))
        self.token = m and m[1]
        self.me = self.token and db.execute('SELECT u.* FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token=? AND s.until>?', (token_id(self.token), int(time.time()))).fetchone()


HEAD = [('X-Content-Type-Options', 'nosniff'), ('Referrer-Policy', 'same-origin'), ('X-Frame-Options', 'DENY'),
        ('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")]
STATUS = {200: '200 OK', 304: '304 Not Modified', 400: '400 Bad Request', 401: '401 Unauthorized', 403: '403 Forbidden', 404: '404 Not Found', 405: '405 Method Not Allowed', 409: '409 Conflict', 413: '413 Payload Too Large', 429: '429 Too Many Requests', 500: '500 Internal Server Error'}


def api(env, name):
    if env['REQUEST_METHOD'] != 'POST' or env.get('HTTP_X_KASABA') != '1':
        raise Err('Geçersiz istek.', 405)
    size = int(env.get('CONTENT_LENGTH') or 0)
    if size > 400_000:
        raise Err('İstek çok büyük.', 413)
    try:
        body = json.loads(env['wsgi.input'].read(size) or b'{}')
    except ValueError:
        raise Err('Geçersiz istek.')
    if not isinstance(body, dict):
        raise Err('Geçersiz istek.')
    fn = OPEN.get(name) or AUTH.get(name)
    if not fn:
        raise Err('Bulunamadı.', 404)
    db = connect()
    try:
        db.execute('BEGIN IMMEDIATE')
        rq = Request(env, db)
        if name in AUTH and not rq.me:
            raise Err('Önce giriş yap.', 401)
        try:
            out = fn(rq, body)
        except Err as e:
            if e.status in (401, 429) or name in ('password', 'code', 'class/join', 'story/answer'):
                db.execute('COMMIT')  # Deneme sayacı kalsın
            raise
        db.execute('COMMIT')
        return out, rq.cookie
    finally:
        if db.in_transaction:
            db.execute('ROLLBACK')
        db.close()


def application(env, start):
    path, head = env.get('PATH_INFO', '/'), list(HEAD)
    if path.startswith('/api/'):
        head += [('Cache-Control', 'no-store'), ('Content-Type', 'application/json; charset=utf-8')]
        status = 200
        try:
            out, cookie = api(env, path[5:])
            if cookie:
                head.append(('Set-Cookie', cookie))
        except Err as e:
            out, status = {'error': str(e)}, e.status
        except Exception:
            import traceback
            traceback.print_exc()
            out, status = {'error': 'Sunucuda bir sorun oluştu.'}, 500
        data = json.dumps(out, ensure_ascii=False).encode()
    else:
        name = 'index.html' if path == '/' else path.lstrip('/')
        f = (WEB / name).resolve()
        if not f.is_file() or WEB not in f.parents:
            status, data = 404, 'Sayfa bulunamadı.'.encode()
            head.append(('Content-Type', 'text/plain; charset=utf-8'))
        else:
            data, status = f.read_bytes(), 200
            if name == 'content.json':
                data = PUBLIC  # Hikâye cevapları tarayıcıya gönderilmez
            elif name == 'index.html':
                data = data.replace(b'data-backend="local"', b'data-backend="server"').replace(b'</head>', b'<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/ikon-192.png"><link rel="apple-touch-icon" href="/ikon-192.png"><script src="/qrcode.js" defer></script>\n</head>')
            tag = '"' + hashlib.sha256(data).hexdigest()[:20] + '"'
            kind = {'.webmanifest': 'application/manifest+json', '.js': 'text/javascript', '.woff2': 'font/woff2'}.get(f.suffix) or mimetypes.guess_type(name)[0] or 'application/octet-stream'
            head += [('Content-Type', kind + ('; charset=utf-8' if kind.startswith('text/') or 'json' in kind else '')), ('Cache-Control', 'no-cache'), ('ETag', tag)]
            if env.get('HTTP_IF_NONE_MATCH') == tag:
                status, data = 304, b''
    head.append(('Content-Length', str(len(data))))
    start(STATUS[status], head)
    return [data if env['REQUEST_METHOD'] != 'HEAD' else b'']


if __name__ == '__main__':
    from socketserver import ThreadingMixIn
    from wsgiref.simple_server import WSGIServer, make_server

    class Server(ThreadingMixIn, WSGIServer):
        daemon_threads = True

    SECURE = False
    port = int(os.environ.get('PORT', 8000))
    print(f'Kelime Kasabası: http://127.0.0.1:{port}')
    make_server('127.0.0.1', port, application, Server).serve_forever()
