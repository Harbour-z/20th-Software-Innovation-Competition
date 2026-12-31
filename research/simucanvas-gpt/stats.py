"""Summary for ocr-results.json. Numeric string equality ignores whitespace only where stated."""
import json,statistics,sys
from pathlib import Path
d=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else 'ocr-results.json').read_text())
print('Chromium',d['browser'])
for yes in (True,False):
    a=[r for r in d['samples'] if r['regular']==yes]
    print('single digit',yes,'n',len(a))
    for key in ('pp','browser'):
        print(key, 'exact tokens',sum(x[key].split()==x['truth'].split() for x in a),
          'ignoring spaces',sum(''.join(x[key].split())==x['truth'].replace(' ','') for x in a),
          'median ms',round(statistics.median(x[key+'_ms'] for x in a),3))
    print('alerts',sum(bool(x['alerts']) for x in a))
