# 下載配樂用的樂器錄音（全部 CC0）。只抓清單裡的
import re, subprocess, os, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor as T
S = __import__('os').path.abspath(__file__ + '/../../../.work'); G = S + '/mus/git/'; R = S + '/mus/raw/'
W = {
 'freepats/spanish-classical-guitar': {'gtr': r'^samples/.*\.flac$'},
 'sgossner/VCSL': {
  'pno': r'^Chordophones/Zithers/Grand Piano, Steinway B/Sus/.*_vl[23]_',
  'upr': r'^Chordophones/Zithers/Upright Piano, Knight/Sustains/.*',
  'tranh': r'^Chordophones/Zithers/Dan Tranh/(Normal|Vibrato|Tremolo|Gliss)/.*',
  'harp': r'^Chordophones/Composite Chordophones/Folk Harp/.*',
  'harm': r'^Aerophones/Free Aerophones/Harmonica-Hohner-(Super64/Sustains/(Normal|Vib)|Special20-C/Sustains/(Soft|Vib))/.*',
  'rect': r'^Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/(SusVib|Sustain)/.*',
  'recs': r'^Aerophones/Edge-blown Aerophones/Baroque Soprano Recorder/(Sustain|Staccato)/.*',
  'reca': r'^Aerophones/Edge-blown Aerophones/Baroque Alto Recorder/(SusVib|Staccato)/.*',
  'oca': r'^Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/.*',
  'sax': r'^Aerophones/Reed Aerophones/Tenor Saxophone/(Vibrato/|Non-Vibrato/.*vl2).*',
  'vib': r'^Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/.*', 'mar': r'^Idiophones/Struck Idiophones/Marimba/.*_(soft|med)_.*',
  'glk': r'^Idiophones/Struck Idiophones/Glockenspiel/glock_(soft|medium).*', 'chm': r'^Idiophones/Struck Idiophones/Hand Chimes/.*',
  'shk': r'^Idiophones/Struck Idiophones/Shaker, Small/.*', 'caj': r'^Idiophones/Struck Idiophones/Cajon/.*', 'wbk': r'^Idiophones/Struck Idiophones/Woodblock/.*',
  'clv': r'^Idiophones/Struck Idiophones/Claves/.*', 'tri': r'^Idiophones/Struck Idiophones/Triangles/[^/]*$', 'tmb': r'^Idiophones/Struck Idiophones/Tambourine 1/.*',
  'fcy': r'^Idiophones/Struck Idiophones/Finger Cymbals/.*', 'bon': r'^Membranophones/Struck Membranophones/Bongos/.*', 'gng': r'^Idiophones/Struck Idiophones/Gong 1/.*',
  'cym': r'^Idiophones/Struck Idiophones/(Clash Cymbals 1|Suspended Cymbal 1)/.*', 'bdr': r'^Membranophones/Struck Membranophones/Bass Drum (1|2)/.*', 'cab': r'^Idiophones/Struck Idiophones/Cabasa/.*'},
 'sfzinstruments/karoryfer.meatbass': {'bass': r'^Samples/pizz/.*_vl[123]_rr[1234]\.wav$'},
 'sfzinstruments/karoryfer.black-and-green-guitars': {'jgt': r'^Samples/black/ord/twang_.*_(mf|p)_rr[12]\.wav$'},
 'sfzinstruments/virtuosity_drums': {'kit': r'^Samples/(oh|room)/(kick/.*snoff|snareoff/.*(crossstick|center|stickshot)|hh/.*(closed|34|half|pedal|foot|chick)|ride/.*ride_ride|flatride/.*ride_ride|crash/.*vl1).*|^Samples/kickmic/kick/.*snoff.*'},
 'sgossner/VSCO-2-CE': {'cla': r'^Woodwinds/Clarinet/.*', 'flu': r'^Woodwinds/Flute/(susvib|stac)/.*', 'obo': r'^Woodwinds/Oboe/.*', 'pizz': r'^Strings/(Violin Section|Viola Section|Cello Section)/pizz/.*', 'cng': r'^Percussion/(Conga|Quinto).*', 'vcl': r'^Strings/Solo Cello/.*'}}
J = []
for repo, m in W.items():
    if repo.endswith('VSCO-2-CE'): names = open(S + '/sfx/git/vsco.txt', encoding='utf8').read().split('\n'); sha = 'master'
    else:
        d = G + repo.replace('/', '_'); names = open(d + '.names', encoding='utf8').read().split('\n'); sha = subprocess.check_output(['git', '-C', d, 'rev-parse', 'HEAD'], text=True).strip()
    for k, rx in m.items():
        L = [n for n in names if re.search(rx, n) and re.search(r'\.(wav|flac)$', n, re.I)]; print(k, len(L), end=' | ')
        for n in L: J.append((k, repo, sha, n))
print('\n共', len(J)); only = set(sys.argv[1].split(',')) if len(sys.argv) > 1 else None
def g(j):
    k, repo, sha, n = j
    if only and k not in only: return 0
    o = R + k + '/' + n.split('/')[-2].replace(' ', '_').replace(',', '') + '__' + n.split('/')[-1].replace(' ', '_'); os.makedirs(os.path.dirname(o), exist_ok=True)
    if os.path.exists(o) and os.path.getsize(o) > 500: return 1
    for t in range(3):
        r = subprocess.run(['curl', '-sS', '-f', '-m', '60', '-o', o, f'https://raw.githubusercontent.com/{repo}/{sha}/' + urllib.parse.quote(n)], capture_output=True, text=True)
        if r.returncode == 0: return 1
    print('NO', n, r.stderr[:100]); return 0
with T(16) as e: r = list(e.map(g, J))
print('完成', sum(r))
