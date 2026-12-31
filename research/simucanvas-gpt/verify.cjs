'use strict';
const assert=require('node:assert/strict');
const {run,read,compare,suffix}=require('./engine.js');
const fs=require('node:fs');
let cases=0, transitions=0, interventions=0, prefixes=0;
// Independent timestamps, avoiding the simulator's ordered-queue update logic.
function reference(spec,branch=null) {
  const stamps=new Map();
  let faults=0;
  return spec.pages.map((p,i)=>{
    const hit=stamps.has(p);
    let victim=null;
    if (!hit) {
      faults++;
      if (stamps.size===spec.capacity) {
        victim=(branch?.at===i+1)?branch.victim:
          [...stamps].reduce((best,t)=>best[1]<t[1]?best:t)[0];
        stamps.delete(victim);
      }
    }
    if(!hit||spec.policy==='LRU') stamps.set(p,i);
    return [Number(hit),victim,faults,[...stamps].sort((a,b)=>a[1]-b[1]).map(t=>t[0])];
  });
}
const normalize=trace=>trace.map(t=>[+t.hit,t.victim,t.misses,t.after]);
function walk(pages){
  if(pages.length){
    for(const capacity of [2,3,4]){
      const results={};
      for(const policy of ['FIFO','LRU']){
        const spec={policy,capacity,pages};
        const trace=results[policy]=run(spec);
        assert.deepEqual(normalize(trace),reference(spec)); cases++;transitions+=pages.length;
        const t=trace.find(s=>s.victim!==null);
        if(t&&pages.length<=6)for(const victim of t.before){
          const branch={at:t.at,victim}, second=run(spec,branch);
          assert.deepEqual(normalize(second),reference(spec,branch));
          assert.deepEqual(trace.slice(0,t.at-1),second.slice(0,t.at-1));interventions++;
        }
      }
      if(pages.length<=4 && capacity<4){
        const spec={capacity,policy:'FIFO',pages};
        const r=suffix(spec,pages.length);
        if(r.suffix){
          const q=pages.concat(r.suffix),a=reference({...spec,pages:q}),b=reference({...spec,pages:q,policy:'LRU'});
          assert.notEqual(a.at(-1)[0],b.at(-1)[0]);
        }
        prefixes++;
      }
    }
  }
  if(pages.length<7)for(let i=0;i<4;i++)walk(pages.concat(i));
}
walk([]);
assert.deepEqual(read('0, 2，4  10'),[0,2,4,10]);
for(const bad of ['1,,2','1.2','-1','', '1 2 ?','0x5','01234','1 '.repeat(33)])assert.throws(()=>read(bad));
const demo={pages:read('1 2 3 1 4 2 5 1 2 3 4 5'),capacity:3,policy:'FIFO'};
assert.equal(compare(run(demo),run(demo,{at:5,victim:2})).outcome,6);
assert.throws(()=>run(demo,{at:4,victim:1}));
assert.throws(()=>run({...demo,policy:'CLOCK'}));
assert.throws(()=>run({...demo,capacity:0}));
const belady=[1,2,3,4,1,2,5,1,2,3,4,5];
assert.deepEqual([3,4].map(capacity=>run({...demo,capacity,pages:belady}).at(-1).misses),[9,10]);
console.log(JSON.stringify({cases,transitions,interventions,prefixes}));
if (process.argv.includes('--fixture')){
  const samples=JSON.parse(fs.readFileSync(__dirname+'/reference.json','utf8'));
  for(const test of samples.tests){
    const trace=run(test);
    assert.deepEqual(trace.map(t=>[t.hit,t.victim,t.after,t.misses]),test.expected);
  }
  console.log('OSTEP matches',samples.tests.length,samples.tests.reduce((n,t)=>n+t.pages.length,0));
}
