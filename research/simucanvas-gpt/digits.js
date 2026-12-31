// Small local template reader. Rectified, dark-on-light single rows of separated 0..9 only.
// This is a preprocessing experiment, not a general document reader.
const Rows=(()=>{
  const W=12,H=16;
  let library;
  function scan(canvas) {
    const w=canvas.width,h=canvas.height;
    if(!w||!h||w*h>6000000)throw Error('图块过大或无内容，请仅框选页号行。');
    const d=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
    const ink=new Uint8Array(w*h),occupied=new Set();
    for(let i=0;i<w*h;i++) {
      if(d[4*i+3]>170&&d[4*i]*.299+d[4*i+1]*.587+d[4*i+2]*.114<145){
        ink[i]=1;occupied.add(i%w);
      }
    }
    let blocks=[];
    for(let i=0;i<w;i++){
      if(!occupied.has(i))continue;
      const left=i;let t=h,b=0;
      while(i<w&&occupied.has(i)){
        for(let j=0;j<h;j++)if(ink[j*w+i]){t=Math.min(t,j);b=Math.max(b,j)}
        i++;
      }
      blocks.push({left,t,w:i-left,h:b-t+1});
    }
    const high=blocks.reduce((a,v)=>Math.max(a,v.h),0);
    if(high<8||blocks.length>96)throw Error('需要清晰的单行数字，字高至少 8 像素。');
    blocks=blocks.filter(b=>b.h>.44*high);
    if(blocks.length>32)throw Error('数字过多，请缩小范围。');
    for(const g of blocks){
      g.bits=new Float32Array(W*H);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        let v=0;
        for(const dy of [.25,.75])for(const dx of [.25,.75])
          v+=ink[(g.t+Math.floor((y+dy)*g.h/H))*w+g.left+Math.floor((x+dx)*g.w/W)];
        g.bits[y*W+x]=v/4;
      }
    }
    return blocks;
  }
  function templates(){
    const list=[],c=document.createElement('canvas');
    c.width=70;c.height=75;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const f of ['Arial','monospace','serif','sans-serif'])
      for(const size of [15,23,42]) for(const weight of [400,700]) for(let i=0;i<10;i++){
        ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
        ctx.font=weight+' '+size+'px '+f;ctx.fillStyle='#111';ctx.fillText(String(i),10,55);
        const block=scan(c)[0];if(block)list.push({...block,label:i});
      }
    return list;
  }
  function recognize(canvas) {
    const glyphs=scan(canvas);
    library??=templates();
    let alerts=[];
    const tokens=glyphs.map((g,index)=>{
      const scores=Array(10).fill(Infinity);
      for(const model of library){
        let s=0;
        for(let i=0;i<W*H;i++)s+=(g.bits[i]-model.bits[i])**2;
        const dist=s/(W*H)+.15*(g.w/g.h-model.w/model.h)**2;
        scores[model.label]=Math.min(scores[model.label],dist);
      }
      const best=Math.min(...scores),num=scores.indexOf(best);
      const prev=glyphs[index-1];
      if(prev&&g.left-prev.left-prev.w<.22*g.h)alerts.push('可能有多位数或粘连');
      if(g.w/g.h>1.05||g.w/g.h<.18||best>.115||scores.sort((a,b)=>a-b)[1]-best<.009){
        alerts.push('第 '+(index+1)+' 个字符不确定');return '?';
      }
      return num;
    });
    return {text:tokens.join(' '),alerts:[...new Set(alerts)]};
  }
  return {recognize};
})();
