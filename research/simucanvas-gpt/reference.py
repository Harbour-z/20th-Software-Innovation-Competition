"""Reproduce the numeric OSTEP fixtures with a reviewed local paging-policy.py.
Usage: python reference.py /path/to/vm-beyondphys-policy/paging-policy.py > reference.json
Only use a trusted, reviewed file. No download, upload, or change to the supplied file.
"""
import sys
import json
import re
import subprocess
import ast
from pathlib import Path

tests = []
for label, pages in {
    "OSTEP Fig.22.2": [0,1,2,0,1,3,0,3,1,2,1],
    "Belady": [1,2,3,4,1,2,5,1,2,3,4,5],
    "Fork": [1,2,3,1,4,2,5,1,2,3,4,5],
    "Hits": [8,8,8,8],
    "Two digits": [12,13,15,12,16,13,17],
    "Short": [0,1]
}.items():
    for n in (2,3,4,5):
        for policy in ("FIFO","LRU"):
            output = subprocess.check_output([sys.executable, "-I", str(Path(sys.argv[1]).resolve()),
                "-C", str(n), "-p", policy, "-a", ",".join(map(str,pages)), "-c"], text=True, timeout=5)
            found = re.findall(r'Access: (\d+)\s+(HIT|MISS).*?->\s*(\[.*?\]).*?Replaced:(\d+|-).*?Misses:(\d+)', output)
            assert [int(s[0]) for s in found] == pages
            expected = [[status == 'HIT',None if victim=='-' else int(victim),ast.literal_eval(q),int(misses)]
                        for _,status,q,victim,misses in found]
            tests.append(dict(label=label,pages=pages,capacity=n,policy=policy,expected=expected))
print(json.dumps(dict(source="https://github.com/remzi-arpacidusseau/ostep-homework/blob/master/vm-beyondphys-policy/paging-policy.py",
   blob="4f8eca5f0df51470e8a6fde4f4f86a598b80cedb",tests=tests),separators=(',',':')))
