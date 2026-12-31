// Exhaustive, bounded sensitivity experiment. Count forks, not people or unique questions.
const {run,compare}=require('./engine.js');
const total={};
for(const policy of ['FIFO','LRU']){
  const group=total[policy]={traces:0,eligible:0,forks:0,changedOutcome:0,sameTotal:0,masked:0};
  for(let k=0;k<4**7;k++){
    const pages=k.toString(4).padStart(7,'0').split('').map(Number);
    const spec={pages,capacity:3,policy},a=run(spec);
    group.traces++;
    const t=a.find(x=>x.victim!==null);
    if(!t||t.at===pages.length)continue;
    group.eligible++;
    for(const victim of t.before.filter(y=>y!==t.victim)){
      const b=run(spec,{at:t.at,victim}),diff=compare(a,b).outcome!==null;
      const same=a.at(-1).misses===b.at(-1).misses;
      group.forks++;group.changedOutcome+=+diff;group.sameTotal+=+same;
      group.masked+=+(diff&&same);
    }
  }
}
console.log(JSON.stringify(total,null,2));
