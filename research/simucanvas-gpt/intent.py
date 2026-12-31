"""Synthetic routing probe. python intent.py --weights ./models > intent-results.json"""
import argparse
import json
import re
from pathlib import Path
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

p=argparse.ArgumentParser()
p.add_argument('--weights',type=Path,required=True)
folder=p.parse_args().weights
options=ort.SessionOptions()
options.intra_op_num_threads=1
options.log_severity_level=3
session=ort.InferenceSession(str(folder/'bge.onnx'),options,providers=['CPUExecutionProvider'])
tok=Tokenizer.from_file(str(folder/'bge.json'))

def embed(text):
    ids=np.array([tok.encode(text).ids],dtype=np.int64)
    vec=session.run(None,dict(input_ids=ids,attention_mask=np.ones_like(ids),token_type_ids=np.zeros_like(ids)))[0][0,0]
    return vec/np.linalg.norm(vec)

prototypes={
    'FIFO':'先进先出 FIFO，内存满时淘汰最早装入的页，访问命中时不改变排队顺序。',
    'LRU':'最近最久未使用 LRU，内存满时淘汰距离上次访问时间最久的页，命中更新访问时间。',
}
examples={
    'FIFO':['按 FIFO 画出缺页过程','用先进先出处理该页号串','最先搬进内存的那一页先出去','命中不插队，新来的放队尾，满了从头丢一个','谁在里面待的时间最长，就请谁离开','只看调入时刻，选择最小的那项'],
    'LRU':['LRU 有几次缺页','用最近最久未使用置换算法推一遍','留下近来碰过的页，赶走最久没碰过的','哪页上一次被用到的时刻最靠前就换哪页','每次读到就移到队尾，挤满就删队首','按最后访问时间升序排列，换掉第一项'],
    'ASK':['内存有 3 帧，序列为 1 2 3 1 4，请算缺页次数','比较 FIFO 和 LRU 的结果','用访问次数最少的那一页做牺牲页','牺牲下一次访问离现在最远的页','按 FIFO 处理，每次命中还得移到队尾','先不要按 LRU 算','使用时钟页面置换，访问位为一','用上一页讲的方案算一遍']
}
vectors=np.array([embed(t)for t in prototypes.values()])
rows=[]
for target,group in examples.items():
    for text in group:
        hits=[k for k,s in [('FIFO',r'FIFO|先进先出'),('LRU',r'LRU|最近最久未使用')] if re.search(s,text)]
        literal=hits[0] if len(hits)==1 else 'ASK'
        scores=vectors@embed(text)
        dense=list(prototypes)[int(np.argmax(scores))]
        rows.append(dict(text=text,target=target,literal=literal,dense=dense,cosine=[round(float(x),5) for x in scores]))
print(json.dumps(dict(prototypes=prototypes,cases=rows),ensure_ascii=False,indent=1))
