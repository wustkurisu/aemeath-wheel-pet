const test = require('node:test');
const assert = require('node:assert/strict');
const {inspectInputs,coachingNotes} = require('../CoachInputs.js');
const sample = (i,brake,turn,gas=0) => [100+i,i*50,60-i,gas,brake,turn,2,4200];
const make = (length,fn)=>Array.from({length},(_,i)=>fn(i));
const keys = pts=>inspectInputs(pts).map(e=>e.type);
test('sustained release takes priority over brief overlap',()=>{
 const inputs=make(21,i=>sample(i,70-3.5*i,.25+i*.015));
 assert.deepEqual(keys(inputs),['blend']);
});
test('heavy overlap, quick release and steering ramp are distinct',()=>{
 assert(keys(make(10,i=>sample(i,68,.38))).includes('overlap'));
 assert(keys(make(6,i=>sample(i,70-14*i,.09+i*.06))).includes('release'));
 assert(keys(make(6,i=>sample(i,28,.1+i*.1))).includes('steer'));
});
test('no instant jump across a gap, reverse or straight acceleration',()=>{
 const inputs=make(7,i=>sample(i,0,-.71,i*9));
 assert.deepEqual(keys(inputs),['power']);
 assert.deepEqual(keys(inputs.map(p=>p.map((x,k)=>k===5?0:x))),[]);
 assert.deepEqual(keys(inputs.map(p=>p.map((x,k)=>k===6?-1:x))),[]);
 assert.deepEqual(keys(inputs.map((p,i)=>p.map((x,k)=>k===1&&i>=3?x+900:x))),[]);
});
test('prior occurrences require matching model, stage and coverage',()=>{
 const pts=make(60,i=>sample(i,0,.72,i<23?0:54));
 const r={Car:'Test',Track:'Stage',Origin:5,Length:500,Started:'02',Points:pts,front:pts,bad:[]};
 const earlier={...r,Started:'01'};
 const peers=[earlier,{...earlier,Car:'other'},{...earlier,Track:'different'},{...earlier,bad:[[120,140]]}];
 const [event]=coachingNotes(r,peers,150);
 assert.equal(event.repeat,1);assert.equal(event.available,1);
 assert.deepEqual(coachingNotes(r,peers,115),[]);
});
