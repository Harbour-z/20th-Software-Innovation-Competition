"""Offline OCR comparison. Run with python ocr_test.py --weights /path/to/models
See README for exact model version and dependencies. No screenshots leave this machine.
"""
import argparse
import itertools
import json
import time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
import yaml
import onnxruntime as ort

p = argparse.ArgumentParser()
p.add_argument('--weights',type=Path,required=True)
p.add_argument('--browser',default='/usr/bin/chromium')
args=p.parse_args()
opt=ort.SessionOptions()
opt.intra_op_num_threads=1
opt.log_severity_level=3
model=ort.InferenceSession(str(args.weights/'ocr.onnx'),opt,providers=['CPUExecutionProvider'])
chars=['']+yaml.safe_load((args.weights/'ocr.yml').read_text('utf-8'))['PostProcess']['character_dict']+[' ']

def predict(im):
    w=int(np.ceil(im.width * 48 / im.height))
    data=np.zeros((1,3,48,max(w,320)),dtype=np.float32)
    data[:,:,:,:w]=np.asarray(im.resize((w,48),Image.Resampling.BILINEAR))/127.5-1
    output=model.run(None,{'x':data})[0][0]
    return ''.join(chars[k] for k,_ in itertools.groupby(output.argmax(axis=1)) if k)

# 3 regular cases, 1 held-out two-digit negative control.
seq=['1 2 3 4 1 2 5 1 2 3 4 5','0 9 6 8 0 9 3 4','7 7 1 7 5 9 0 8 6 3','12 13 15 12 16 13 17']
fonts=['dejavu/DejaVuSansMono','dejavu/DejaVuSerif','liberation/LiberationMono-Regular','liberation/LiberationSerif-Italic','liberation/LiberationSans-Regular','liberation/LiberationSans-Bold']
samples=[]
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=args.browser)
    page=browser.new_page(offline=True)
    page.add_script_tag(content=Path(__file__).with_name('digits.js').read_text())
    for family,size,line in itertools.product(fonts,[16,27],seq):
        font=ImageFont.truetype('/usr/share/fonts/truetype/'+family+'.ttf',size)
        x,y,r,b=font.getbbox(line)
        im=Image.new('L',(r-x+10,b-y+10),255)
        ImageDraw.Draw(im).text((5-x,5-y),line,font=font,fill=0)
        # Send raster pixels directly to the offline page.
        v=page.evaluate('''([w,h,d])=>{
          const c=document.createElement('canvas');c.width=w;c.height=h;
          const ctx=c.getContext('2d',{willReadFrequently:true});
          const image=ctx.createImageData(w,h);
          d.forEach((v,i)=>image.data.set([v,v,v,255],i*4));
          ctx.putImageData(image,0,0);
          const t=performance.now();
          try {return {...Rows.recognize(c),ms:performance.now()-t}}
          catch(e){return {text:'', alerts:[e.message],ms:performance.now()-t}}
        }''',[im.width,im.height,list(im.tobytes())])
        t=time.perf_counter()
        pp=predict(im)
        samples.append(dict(family=family,px=size,truth=line,regular=line!=seq[-1],
            pp=pp,pp_ms=round((time.perf_counter()-t)*1000,3),browser=v['text'],
            browser_ms=round(v['ms'],3),alerts=v['alerts']))
    version=browser.version
    browser.close()
print(json.dumps({'browser':version,'samples':samples},ensure_ascii=False,indent=1))
