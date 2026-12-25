const fs=require('node:fs'),crypto=require('node:crypto');
const raw=fs.readFileSync('vendor/free-exercise-db/exercises.json');const source=JSON.parse(raw),selection=require('./vendor/free-exercise-db/selection.json');
const exercises=[];
for(const [group,items]of Object.entries(selection))for(const [sourceId,name]of Object.entries(items)){
 const original=source.find(ex=>ex.id===sourceId);if(!original)throw Error('Unknown source exercise: '+sourceId);
 exercises.push({id:'free-db-'+sourceId,name,group,aliases:[original.name,...(sourceId==='Barbell_Hip_Thrust'?['Hip thrust','Hip trust']:[])],source:'free-exercise-db',sourceId,license:'Unlicense',weight:0});
}
fs.writeFileSync('dist/exercise-catalog.json',JSON.stringify({version:1,source:'https://github.com/yuhonas/free-exercise-db',license:'Unlicense',sourceSha256:crypto.createHash('sha256').update(raw).digest('hex'),exercises},null,2));
fs.writeFileSync('dist/exercise-catalog.js','// Polish starter catalog adapted from Free Exercise DB, Unlicense. See exercise-sources.html.\nexport const starterExercises = '+JSON.stringify(exercises,null,2)+`;\nconst normalize=value=>String(value).toLocaleLowerCase('pl').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replaceAll('ł','l').trim();
export function ensureStarterExercises(state){
 if(state.exerciseCatalogVersion>=1)return false;
 const known=new Set(state.exercises.map(ex=>normalize(ex.name)));
 for(const entry of starterExercises){
   if(state.exercises.some(ex=>ex.id===entry.id||ex.sourceId===entry.sourceId&&ex.source==='free-exercise-db'))continue;
   if([entry.name,...entry.aliases].some(name=>known.has(normalize(name))))continue;
   state.exercises.push({...entry,aliases:[...entry.aliases]});known.add(normalize(entry.name));
 }
 state.exerciseCatalogVersion=1;return true;
}
`);
fs.copyFileSync('vendor/free-exercise-db/LICENSE.md','dist/free-exercise-db-LICENSE.txt');
console.log('Prepared '+exercises.length+' verified source exercises in '+Object.keys(selection).length+' groups.');
