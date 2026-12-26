import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseHistoryCsv,buildImportedWorkouts,workoutFingerprint,importName,importHeaders,openHistoryImport} from '../dist/history-import.js';
import {setVolume,totalSetCount} from '../dist/exercise-traits.js';
const example=[
  importHeaders.join(';'),
  '2026-10-25;Trening A;Przysiad ze sztangą;1;10;20;',
  '2026-10-25;Trening A;Przysiad ze sztangą;2;8;22,5;',
  '2026-10-25;Trening A;Zwis na drążku;1;;;30',
  ''
].join('\r\n');
const rows=parseHistoryCsv(example);
assert.equal(rows.length,3);assert.equal(rows[1].set.weight,22.5);assert.equal(rows[2].set.seconds,30);
assert.equal(importName('  PRZYSIAD   ze sztangą! '),importName('Przysiad ze sztanga'));
const exercises=[{id:'squat',name:'Przysiad ze sztangą'},{id:'hang',name:'Zwis na drążku'}];
const mapping={[importName(exercises[0].name)]:'squat',[importName(exercises[1].name)]:'hang'};
const workouts=buildImportedWorkouts(rows,mapping,exercises);
assert.equal(workouts.length,1);assert.equal(workouts[0].exercises.length,2);assert.equal(workouts[0].exercises[0].sets.length,2);
assert.equal(workoutFingerprint(workouts[0]),workoutFingerprint({...workouts[0],name:'Inna nazwa',exercises:[...workouts[0].exercises].reverse()}));
const tagged=structuredClone(workouts[0]);tagged.exercises[0].sets[0].perSide=true;
assert.notEqual(workoutFingerprint(workouts[0]),workoutFingerprint(tagged));
tagged.exercises[0].sets[0].perSide=false;tagged.exercises[0].sets[0].repsUnit='steps';
assert.notEqual(workoutFingerprint(workouts[0]),workoutFingerprint(tagged));
tagged.exercises[0].sets[0].repsUnit='reps';
assert.equal(workoutFingerprint(workouts[0]),workoutFingerprint(tagged));
assert.throws(()=>buildImportedWorkouts(rows,{},exercises),/Przypisz/);
for(const [before,after] of [['2026-10-25','2026-02-30'],['2026-10-25','2099-01-01'],['22,5','-1'],['22,5','2001'],[';1;10;20;',';1;1,5;20;'],[';1;;;30',';1;5;;30']])assert.throws(()=>parseHistoryCsv(example.replace(before,after)));
assert.throws(()=>parseHistoryCsv(example+example.split('\r\n')[1]+'\r\n'),/powtórzony/);
assert.throws(()=>parseHistoryCsv(example.replace('Przysiad ze sztangą','"Niezamknięty')),/cudzysł/);
assert.throws(()=>parseHistoryCsv(fs.readFileSync('dist/szablon-importu-treningow.csv','utf8')),/nagłówki/);
const comma='Data,Trening,Ćwiczenie,Seria,Powtórzenia,Ciężar (kg),Czas (sek.)\n2026-10-25,"Trening, A","Ćwiczenie ""A""",1,8,"1,25",\n';
assert.equal(parseHistoryCsv(comma)[0].set.weight,1.25);
const aliases=[...rows,{...rows[0],name:'Przysiad alternatywna nazwa',line:8}];
assert.throws(()=>buildImportedWorkouts(aliases,{...mapping,[importName(aliases.at(-1).name)]:'squat'},exercises),/dwie nazwy/);

const extended=fs.readFileSync('dist/przyklad-importu-treningow.csv','utf8');
const extendedRows=parseHistoryCsv(extended);
const extendedExercises=extendedRows.map(({name},index)=>({id:String(index),name}));
const extendedMapping=Object.fromEntries(extendedExercises.map(({id,name})=>[importName(name),id]));
const [workout]=buildImportedWorkouts(extendedRows,extendedMapping,extendedExercises);
const [squat,hang,assisted,farmer]=workout.exercises;
assert.equal(setVolume(squat.sets[0]),200);
assert.equal(hang.sets[0].seconds,30);
assert.equal(assisted.sets[0].loadMode,'assistance');
assert.equal(assisted.sets[0].weight,15);
assert.equal(setVolume(assisted.sets[0]),0);
assert.equal(farmer.sets[0].repsUnit,'steps');
assert.equal(farmer.sets[0].weight,12.5);
assert.equal(totalSetCount(farmer.sets[0]),80);
assert.equal(setVolume(farmer.sets[0]),0);
assert.equal(farmer.name,'Spacer farmera jednorącz (strona)');
assert.equal(farmer.note,'Równe tempo');
for (const [before,after,error] of [
  ['wspomaganie','guma',/tryb ciężaru/],
  ['kroki','metry',/jednostka/],
  [';tak;',';1;',/Na stronę/],
  [';;;30;;;;',';;;30;;kroki;;',/serii na czas/]
]) assert.throws(()=>parseHistoryCsv(extended.replace(before,after)),error);
const otherNote={...extendedRows.at(-1),series:2,note:'Druga notatka'};
assert.throws(()=>buildImportedWorkouts([...extendedRows,otherNote],extendedMapping,extendedExercises),/połącz notatki/);

// Opening/cancelling the wizard must never write data or add exercises.
const controls=new Map();const node=id=>{if(!controls.has(id))controls.set(id,{innerHTML:'',querySelectorAll:()=>[]});return controls.get(id)};
globalThis.document={querySelector:node};let writes=0,renders=0;
const data={exercises,history:[],plans:[{exercises:['squat']}]},snapshot=JSON.stringify(data);
openHistoryImport({getData:()=>data,save:()=>writes++,render:()=>renders++,toast(){},esc:String,uid:()=>'',groups:['Inne']});
assert.equal(writes,0);assert.equal(JSON.stringify(data),snapshot);node('#import-cancel').onclick();assert.equal(renders,1);assert.equal(writes,0);

let state={...data,exercises:extendedExercises},id=0;
const openExtended=()=>openHistoryImport({
  getData:()=>state,save:next=>{state=next;writes++;return true},render(){},toast(){},
  esc:String,uid:()=>String(++id),groups:['Inne'],
  formatSetResult:set=>set.type==='time'?`${set.seconds} s`:`${set.loadMode}, ${totalSetCount(set)} ${set.repsUnit}`
});
const csvEvent={target:{files:[{size:extended.length,text:async()=>extended}],isConnected:true}};
openExtended();
await node('#history-csv').onchange(csvEvent);
assert.match(node('#content').innerHTML,/weight, 80 steps/);
assert.match(node('#content').innerHTML,/assistance, 8 reps/);
assert.match(node('#content').innerHTML,/Równe tempo/);
assert.match(node('#content').innerHTML,/id="import-confirm" disabled/);
node('#import-confirm').onclick();
assert.equal(writes,0);
node('#import-consent').checked=true;
node('#import-confirm').onclick();
assert.equal(writes,1);
assert.equal(state.history.length,1);
assert.equal(state.history[0].exercises[3].note,farmer.note);
assert.deepEqual(state.plans,data.plans);
openExtended();
await node('#history-csv').onchange(csvEvent);
assert.match(node('#content').innerHTML,/1 identycznych treningów zostanie pominiętych/);
node('#import-confirm').onclick();
assert.equal(writes,1);
console.log('PASS: legacy and extended CSV, units, assistance, per-side results, notes, preview, confirm, retry and cancel');
