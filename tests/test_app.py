"""Çalıştır: python3 -m unittest discover tests"""
import io, json, os, sys, tempfile, unittest
from pathlib import Path

os.environ['KASABA_DB'] = os.path.join(tempfile.mkdtemp(), 't.db')
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import app


class Client:
    def __init__(self):
        self.cookie = ''

    def raw(self, path, method='GET', body=b'', **env):
        got = {}
        def start(s, h):
            got['status'], got['head'] = int(s[:3]), h
        e = {'REQUEST_METHOD': method, 'PATH_INFO': path, 'CONTENT_LENGTH': str(len(body)), 'wsgi.input': io.BytesIO(body), 'HTTP_COOKIE': self.cookie, 'REMOTE_ADDR': '1.1.1.1', **env}
        data = b''.join(app.application(e, start))
        for k, v in got['head']:
            if k == 'Set-Cookie':
                self.cookie = v.split(';')[0]
        return got['status'], data, dict(got['head'])

    def __call__(self, api, want=200, /, **b):
        s, d, _ = self.raw("/api/" + api, "POST", json.dumps(b).encode(), HTTP_X_KASABA='1')
        assert s == want, (api, s, d.decode())
        return json.loads(d)


def user(name, role='student'):
    c = Client()
    c.recovery = c('register', user=name, name=name, password='sifre-12345', role=role)['code']
    return c


def sql(q, *a):
    db = app.connect()
    r = db.execute(q, a).fetchall()
    db.close()
    return r


def ans(tid):
    return json.loads(sql('SELECT cur FROM turns WHERE id=?', tid)[0]['cur'])['ans']


class T(unittest.TestCase):
    def setUp(self):
        db = app.connect()
        for t in ('users', 'tries', 'classes'):
            db.execute('DELETE FROM ' + t)
        db.close()

    def test_hesap(self):
        a = user('Ayşe')
        self.assertEqual(a('boot')['user']['name'], 'Ayşe')
        Client()('register', 400, user="Ayşe", name='xx', password='sifre-12345')
        Client()('register', 400, user='kisa', name='xx', password='123')
        b = Client()
        b('login', 401, user='Ayşe', password='yanlis-sifre')
        b('login', user='Ayşe', password='sifre-12345')
        a('password', 400, old='x', new='yeni-sifre-1')
        a('password', old='sifre-12345', new='yeni-sifre-1')
        self.assertIsNone(b('boot')['user'])  # Diğer oturumlar kapanır
        r = Client()
        r('recover', 401, user='Ayşe', code='AAAAA-AAAAA-AAAAA-AAAAA', password='baska-sifre')
        n = r('recover', user='Ayşe', code=a.recovery.lower(), password='baska-sifre')['code']
        self.assertNotEqual(n, a.recovery)
        Client()('recover', 401, user='Ayşe', code=a.recovery, password='baska-sifre')
        self.assertIsNone(a('boot')['user'])
        r('logout')
        self.assertIsNone(r('boot')['user'])
        row = sql('SELECT pw,code FROM users')[0]
        self.assertNotIn('baska', row['pw'] + row['code'])

    def test_deneme_siniri(self):
        user('Can')
        c = Client()
        for _ in range(12):
            c('login', 401, user='Can', password='x' * 9)
        c('login', 429, user='Can', password='sifre-12345')

    def test_istek_korumasi(self):
        c = user('Ela')
        self.assertEqual(c.raw('/api/boot', 'POST', b'{}')[0], 405)
        self.assertEqual(c.raw('/api/boot', 'POST', b'{bozuk', HTTP_X_KASABA='1')[0], 400)
        self.assertEqual(c.raw('/api/boot', 'POST', b'[]', HTTP_X_KASABA='1')[0], 400)
        Client()('save', 401, state={})
        c('yok', 404)
        for p in ('/../app.py', '/%2e%2e/app.py', '/../kasaba.db', '/yok.js'):
            self.assertEqual(c.raw(p)[0], 404, p)
        s, d, h = c.raw('/content.json')
        self.assertNotIn('stories', json.loads(d))
        self.assertEqual(c.raw('/content.json', HTTP_IF_NONE_MATCH=h['ETag'])[0], 304)
        self.assertIn(b'data-backend="server"', c.raw('/')[1])

    def test_kayit_cakismasi(self):
        a = user('Efe')
        self.assertEqual(a('save', state={'xp': 10}, ver=0)['ver'], 1)
        a('save', 409, state={'xp': 5}, ver=0)
        self.assertEqual(a('boot')['state'], {'xp': 10})
        a('save', 400, state=[1], ver=1)
        a('save', 400, state={'x': 'a' * 210000}, ver=1)

    def test_sinif_ve_ogretmen(self):
        t, a, b, o = user('Ogretmen', 'teacher'), user('Ali'), user('Bade'), user('Oteki', 'teacher')
        a('class/create', 403, name='Olmaz')
        code = t('class/create', name='9-A')['code']
        self.assertEqual(len(code), 10)
        a('class/join', code=code.lower(), alias='Kaplan')
        b('class/join', 400, code=code, alias='kaplan')
        b('class/join', code=code, alias='Tilki')
        b('class/join', 404, code='YOKBOYLE12', alias='Tilki')
        Client()('class/view', 401, code=code)
        o('class/view', 404, code=code)
        o('teacher/view', 403, code=code)
        a('teacher/view', 403, code=code)
        a('log', items=[{'id': 'w1', 'q': 'x', 'ex': 'y', 'ok': True, 'sk': 'meanings'}, {'id': 'w1', 'ok': True}, {'id': 'w2', 'q': 'zor', 'ex': 'd', 'ok': False, 'sk': 'meanings'}, 'bozuk'])
        a('save', state={'level': 'B1', 'streak': {'n': 3}, 'seen': {'x': 1}, 'xp': '<b>'}, ver=0)
        v = t('teacher/view', code=code)
        k = next(s for s in v['students'] if s['alias'] == 'Kaplan')
        self.assertEqual((k['level'], k['streak'], k['words'], k['xp'], k['acts']['meanings']), ('B1', 3, 1, 0, [1, 2]))
        self.assertEqual((v['goal']['n'], v['hard'][0]['q']), (1, 'zor'))
        self.assertEqual(len(a('history')['items']), 3)
        t('teacher/rename', code=code, name='9-B')
        t('teacher/kick', code=code, id=k['id'])
        a('class/view', 404, code=code)
        b('class/leave', code=code)
        self.assertEqual(t('teacher/view', code=code)['students'], [])

    def test_hikaye(self):
        t, a, b = user('Hoca', 'teacher'), user('Ali'), user('Bade')
        code = t('class/create', name='9-A')['code']
        a('class/join', code=code, alias='Ali')
        b('class/join', code=code, alias='Bade')
        s = app.story_of(app.week())
        right = lambda p, k: (s['pages'][p]['tasks'][k].get('accept') or [s['pages'][p]['tasks'][k]['a']])[0]
        a('story/answer', 409, code=code, page=1, task=0, answer=right(1, 0))
        self.assertNotIn('"a"', json.dumps(a('class/view', code=code)['story']))
        self.assertFalse(a('story/answer', code=code, page=0, task=0, answer='yanlış')['ok'])
        for i in range(3):
            self.assertTrue((a if i else b)('story/answer', code=code, page=0, task=i, answer=right(0, i))['ok'])
        v = a('class/view', code=code)['story']
        self.assertEqual(([p['state'] for p in v['pages']], v['mine'], v['who']), (['done', 'active', 'locked'], 2, 2))

    def test_arena(self):
        a = user('Ali')
        code = a('class/join', code='KASABA', alias='Ali')['code']
        user('Bade')('class/join', 404, code=code, alias='Bade')
        for n, mode in enumerate(app.MODES):
            t = a('arena/start', code=code, mode=mode)['turn']
            self.assertFalse({'ans', 'show', 'en'} & set(t))
            self.assertFalse({'ans', 'show'} & set(t['q']))
            for i in range(5):
                r = a('arena/answer', id=t['id'], answer=ans(t['id']))
                self.assertTrue(r['ok'], mode)
            self.assertEqual(r['turn']['score'], 100 + 110 + 120 + 130 + 130)
            r = a('arena/answer', id=t['id'], answer='olmaz')
            self.assertEqual((r['ok'], r['turn']['combo'], len(r['turn']['miss'])), (False, 0, 1))
            a('arena/start', 409, code=code, mode=mode)
            db = app.connect(); db.execute('UPDATE turns SET ends=0 WHERE id=?', (t['id'],)); db.close()
            self.assertTrue(a('arena/answer', id=t['id'], answer=1)['turn']['done'])
        a('arena/start', 400, code=code, mode='words')
        v = a('class/view', code=code)
        self.assertEqual(next(r for r in v['weekly'] if r['me'])['score'], 590 * 6)
        self.assertEqual(len(v['winners'][0]['rows']), 3)

    def test_duraklatma(self):
        a, b = user('Ali'), user('Bade')
        code = a('class/join', code='KASABA', alias='Ali')['code']
        t = a('arena/start', code=code, mode='typing')['turn']
        b('arena/answer', 404, id=t['id'], answer='x')
        a('arena/pause', id=t['id'])
        a('arena/answer', 400, id=t['id'], answer='x')
        db = app.connect(); db.execute('UPDATE turns SET ends=ends-900000, paused=paused-900000'); db.close()
        self.assertGreater(a('arena/resume', id=t['id'])['turn']['left'], 60000)
        a('arena/quit', id=t['id'])
        self.assertEqual(a('arena/status', code=code)['left'], 5)
        self.assertFalse(any(r['me'] for r in a('class/view', code=code)['weekly']))

    def test_hafta_odulu(self):
        t, a, b = user('Hoca', 'teacher'), user('Ali'), user('Bade')
        code = t('class/create', name='9-A')['code']
        a('class/join', code=code, alias='Ali')
        b('class/join', code=code, alias='Bade')
        w = app.plus(app.week(), -7)
        db = app.connect()
        db.execute('UPDATE classes SET made=?', (w,))
        for u, s in (('Ali', 300), ('Bade', 500)):
            db.execute("INSERT INTO turns(id,uid,code,mode,day,week,at,ends,score,tried,correct,cur,state) SELECT ?,id,?,'words',?,?,1,1,?,3,3,'{}','done' FROM users WHERE user=?", (u, code, w, w, s, u))
        db.close()
        r = b('class/view', code=code)
        self.assertEqual([(x['alias'], x['rank']) for x in r['winners'][0]['rows']], [('Bade', 1), ('Ali', 2)])
        self.assertEqual(r['rewards'], b('class/view', code=code)['rewards'])
        self.assertEqual(len(r['rewards']), 1)


if __name__ == '__main__':
    unittest.main()
