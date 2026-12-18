// [stage metres, elapsed ms, km/h, throttle %, brake %, steering, gear, rpm].
// Windows use game time, not sample counts. Steering is normalized game input, not wheel degrees.
function inspectInputs(points) {
  const found = [];
  const pct = n => Math.round(n) + '%';
  const angle = p => Math.abs(p[5]);
  let furthest = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    furthest = Math.max(furthest, p[0]);
    if (p[0] < furthest - .2 || p[0] < 20 || p[2] < 18 || p[6] < 1) continue;
    let maxBrake = p[4], maxStep = 0, minBrake = p[4], minAngle = angle(p);
    for (let j = i+1; j < points.length; j++) {
      const q = points[j], prev = points[j-1], dt = q[1]-prev[1], ms = q[1]-p[1];
      const dx = q[0]-prev[0];
      if (ms > 1050 || dt <= 0 || dt > 160 || dx < -.15 || dx > 3 + .1*dt ||
          q[6] < 1 || q[2] < 12 || p[5]*q[5] < -.015) break;
      maxBrake = Math.max(maxBrake, q[4]);
      minBrake = Math.min(minBrake, q[4]);
      minAngle = Math.min(minAngle,angle(q));
      maxStep = Math.max(maxStep,prev[4]-q[4]);
      if (ms < 140 || j-i < 2 || q[0]-p[0] < .65) continue;
      const t = (ms/1000).toFixed(2)+' 秒内';
      const turning = '转向输入从 '+pct(angle(p)*100)+' 增至 '+pct(angle(q)*100);
      const braking = '刹车从 '+pct(p[4])+' 降到 '+pct(q[4]);
      const add = (type, title, evidence, drill, score) => {
        found.push({type,title,evidence,drill,score,m:p[0],to:q[0],ms:p[1],until:q[1]});
      };
      if (ms <= 300 && p[4]>=50 && q[4]<=12 && p[4]-q[4]>=45 && maxBrake<=p[4]+5 &&
          angle(q)>=.22 && angle(q)-angle(p)>=.12 && p[2]>=35)
        add('release','转入时松刹很快',t+'，'+braking+'，'+turning+'。',
            '如果车头一松刹就往外走，下一趟把主要减速稍微提前，最后一点刹车随打方向逐渐松开。', 3+(p[4]-q[4])/100);
      if (ms>=250 && minBrake>=45 && minAngle>=.3 && p[2]>35 && p[4]-q[4]<18)
        add('overlap','较重刹车和大转向重叠','连续 '+(ms/1000).toFixed(2)+' 秒，刹车至少 '+pct(minBrake)+'，转向输入至少 '+pct(minAngle*100)+'。',
            '如果这时打方向却转不进去，试着把重刹留在直线，转入时逐步松刹。', 3+ms/1000);
      if (ms<=320 && angle(p)<.2 && angle(q)>=.5 && angle(q)-angle(p)>=.38 && minBrake>=15 && p[2]>35)
        add('steer','带刹转向很急',t+'，'+turning+'，刹车仍有 '+pct(q[4])+'。',
            '若车身左右摆，先把入弯速度降一点，再用一次连续转向代替猛打。',3+angle(q)-angle(p));
      if (ms<=450 && minAngle>=.42 && p[3]<=15 && q[3]>=45 && q[3]-p[3]>=35 && angle(q)>=angle(p)-.13)
        add('power','大幅转向时快速加油',t+'，油门从 '+pct(p[3])+' 升到 '+pct(q[3])+'，转向输入一直在 '+Math.floor(minAngle*100)+'% 以上。',
            '先保持轻油，方向开始回正再逐步深踩。比较出弯后的速度和修正方向的次数。',3+minAngle+(q[3]-p[3])/150);
      if (ms>=500 && p[4]>=48 && maxBrake<=p[4]+6 && maxStep<25 && q[4]<=14 &&
          minBrake>=q[4]-5 && angle(q)-angle(p)>=.18 && angle(q)>=.28 && p[2]-q[2]>6)
        add('blend','值得保留的渐松动作',t+'，'+braking+'，'+turning+'。',
            '这段已经有循迹刹车的动作。下趟保留这个松刹节奏，看看能否同样顺畅地转入。',1+angle(q)-angle(p));
    }
  }
  // Keep one clear example of each motion per corner, without double-counting overlapping windows.
  const unique=[];
  for(const e of found.sort((x,y)=>y.score-x.score)){
    if(!unique.some(v=>v.type===e.type&&Math.abs(v.m-e.m)<25))unique.push(e);
  }
  // An intentional taper can include a short period of heavy pedal overlap.
  return unique.filter(e=>e.type!=='overlap'||!unique.some(v=>v.type==='blend' &&
    v.ms<=e.ms && v.until>=e.until && e.until-e.ms<500));
}

function coachingNotes(run,others,limit,reference=null,segments=[]) {
  const events=r=>r.inputEvents??=inspectInputs(r.Points);
  const covers=(r,m,to)=>r.front.at(-1)[0]>=to && !r.bad.some(([l,h])=>h>=m&&l<=to);
  const peers=others.filter(r=>r.Started<run.Started && r.Car===run.Car && r.Track===run.Track &&
    Math.abs(r.Length-run.Length)<3 && Math.abs(r.Origin-run.Origin)<5)
    .sort((x,y)=>y.Started.localeCompare(x.Started)).slice(0,5);
  const choices=[];
  for(const e of events(run)){
    if(e.to>limit||!covers(run,Math.max(0,e.m-5),e.to+3))continue;
    const nearby=peers.filter(r=>covers(r,Math.max(0,e.m-15),e.to+15));
    const repeat=nearby.filter(r=>events(r).some(v=>v.type===e.type&&Math.abs(v.m-e.m)<=15)).length;
    const rank=e.score+Math.min(repeat,3)*.6;
    choices.push({...e,repeat,available:nearby.length,rank});
  }
  choices.sort((x,y)=>y.rank-x.rank);
  const picked=[];
  for(const positive of [false,true]){
    for(const e of choices){
      if((e.type==='blend')!==positive || picked.length>=(positive?3:2) ||
          picked.some(v=>v.type===e.type||Math.abs(v.m-e.m)<18))continue;
      picked.push(e);
    }
  }
  if(reference && picked.length<3){
    for(const e of events(reference)){
      const row=segments.find(r=>r.x<=e.m&&e.to<=r.x+100);
      if(!row||row.bad||row.d>=-.2||e.type==='blend'||e.to>limit||
          events(run).some(v=>v.type===e.type&&Math.abs(v.m-e.m)<18)||
          picked.some(v=>Math.abs(v.m-e.m)<18))continue;
      picked.push({...e,type:'change',title:'对照参考趟 · '+e.title,
        evidence:'参考趟在 '+e.evidence+'本趟在附近没有出现同样的动作。',
        drill:'本趟 '+row.x+'–'+(row.x+100)+' 米快了 '+(-row.d).toFixed(2)+' 秒。保留本趟的节奏再跑一次，看差距能否稳定复现。',repeat:0});
      break;
    }
  }
  return picked;
}
if(typeof module!=='undefined')module.exports={inspectInputs,coachingNotes};
