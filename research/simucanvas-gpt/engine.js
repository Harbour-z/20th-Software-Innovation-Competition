// SimuCanvas · paging/v1. Order is eviction priority, never physical frame ID.
const Paging = (() => {
  function read(text) {
    const t = text.trim();
    if (!t || !/^[0-9]{1,2}(?:(?:\s*[,，、;；]\s*|\s+)[0-9]{1,2}){0,31}$/.test(t))
      throw Error('请输入 1–32 个页号，每个为 0–99 的整数，用空格或逗号隔开。');
    return t.split(/[\s,，、;；]+/).map(Number);
  }
  function validate({pages, capacity, policy}) {
    if (!Array.isArray(pages) || !pages.length || pages.length > 32 ||
        !pages.every(x=>Number.isInteger(x) && x>=0 && x<=99) ||
        ![2,3,4,5].includes(capacity) || !['FIFO','LRU'].includes(policy))
      throw Error('参数超出允许范围。');
  }
  function run(spec, intervention=null) {
    validate(spec);
    const {pages,capacity,policy} = spec, q=[], steps=[];
    let misses=0;
    if (intervention && (!Number.isInteger(intervention.at) || intervention.at<1 || intervention.at>pages.length))
      throw Error('没有这一步。');
    for (const [i,page] of pages.entries()) {
      const at=i+1, before=[...q], hit=q.includes(page);
      const forced=intervention?.at===at;
      if (forced && (hit || q.length!==capacity || !q.includes(intervention.victim)))
        throw Error('只能在满帧且缺页时改选一个驻留页。');
      let victim=null;
      if (!hit) {
        misses++;
        if (q.length===capacity) {
          victim=forced?intervention.victim:q[0];
          q.splice(q.indexOf(victim),1);
        }
        q.push(page);
      } else if (policy==='LRU') {
        q.splice(q.indexOf(page),1);
        q.push(page);
      }
      steps.push({at,page,before,hit,victim,after:[...q],misses,forced});
    }
    return steps;
  }
  function compare(left,right) {
    if(left.length!==right.length || left.some((a,i)=>a.page!==right[i].page))
      throw Error('比较必须使用同一页号序列。');
    const first = test=>left.find((a,i)=>test(a,right[i]))?.at ?? null;
    return {order:first((a,b)=>a.after.join()!==b.after.join()),
      victim:first((a,b)=>a.victim!==b.victim),
      outcome:first((a,b)=>a.hit!==b.hit)};
  }
  // Bounded shortest suffix. Use a small alphabet so the page stays responsive.
  function suffix(spec,at) {
    validate(spec);
    if (!Number.isInteger(at)||at<1||at>spec.pages.length) throw Error('请选择已执行的步骤。');
    const prefix=spec.pages.slice(0,at);
    const alphabet=Array.from(new Set([...prefix,0,1,2,3,4,5])).slice(0,6);
    let tried=0;
    function check(s,left) {
      if(left) {
        for (const x of alphabet) {
          const match=check(s.concat(x),left-1);
          if(match) return match;
        }
        return null;
      }
      tried++;
      const candidate={...spec,pages:prefix.concat(s)};
      const last=p=>run({...candidate,policy:p})[candidate.pages.length-1];
      const fifo=last('FIFO'),lru=last('LRU');
      return fifo.hit!==lru.hit?{suffix:s,fifo,lru}:null;
    }
    for(let n=1;n<=Math.min(3,32-at);n++) {
      const match=check([],n);
      if (match) return {...match,alphabet,tried};
    }
    return {suffix:null,alphabet,tried};
  }
  return {read,validate,run,compare,suffix};
})();
if(typeof module!=='undefined' && module.exports)module.exports=Paging;
