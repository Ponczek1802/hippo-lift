const fs=require('node:fs'),crypto=require('node:crypto');
const raw=fs.readFileSync('vendor/free-exercise-db/exercises.json');const source=JSON.parse(raw),selection=require('./vendor/free-exercise-db/selection.json');
const defaults=require('./vendor/free-exercise-db/exercise-trait-defaults.json');
const perSideSources=new Set(defaults.perSide.map(item=>item.sourceId).filter(Boolean));
const exercises=[];
for(const [group,items]of Object.entries(selection))for(const [sourceId,name]of Object.entries(items)){
 const original=source.find(ex=>ex.id===sourceId);if(!original)throw Error('Unknown source exercise: '+sourceId);
 exercises.push({id:'free-db-'+sourceId,name,group,aliases:[original.name,...(sourceId==='Barbell_Hip_Thrust'?['Hip thrust','Hip trust']:[])],source:'free-exercise-db',sourceId,license:'Unlicense',weight:0,...(perSideSources.has(sourceId)?{traits:{perSide:true,steps:false}}:{})});
}
for(const id of perSideSources)if(!exercises.some(ex=>ex.sourceId===id))throw Error('Trait default references an unselected exercise: '+id);
fs.writeFileSync('dist/exercise-catalog.json',JSON.stringify({version:1,traitDefaultsVersion:defaults.version,source:'https://github.com/yuhonas/free-exercise-db',license:'Unlicense',sourceSha256:crypto.createHash('sha256').update(raw).digest('hex'),exercises},null,2));
fs.writeFileSync('dist/exercise-catalog.js','// Polish starter catalog adapted from Free Exercise DB, Unlicense. See exercise-sources.html.\nexport const starterExercises = '+JSON.stringify(exercises,null,2)+`;\nconst normalize=value=>String(value).toLocaleLowerCase('pl').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replaceAll('ł','l').trim().replace(/\\s+/g,' ');
export const reviewedPerSideExercises = ${JSON.stringify(defaults.perSide,null,2)};
const reviewedSourceIds=new Set(reviewedPerSideExercises.map(item=>item.sourceId).filter(Boolean));
const reviewedNames=new Set(reviewedPerSideExercises.flatMap(item=>item.names).map(normalize));
export function applyReviewedExerciseTraits(state){
 if(state.exerciseTraitDefaultsVersion>=${defaults.version})return false;
 for(const ex of state.exercises){
   const matches=ex.source==='free-exercise-db'&&reviewedSourceIds.has(ex.sourceId)||reviewedNames.has(normalize(ex.name));
   if(!matches||ex.traits?.perSide===true)continue;
   const session=state.activeSession;
   if(session?.exercises?.includes(ex.id)){
     // Freeze the previous interpretation before updating a legacy unfinished workout's library.
     session.exerciseTraits??={};
     session.exerciseTraits[ex.id]??={perSide:ex.traits?.perSide===true,steps:ex.traits?.steps===true};
   }
   ex.traits={...ex.traits,perSide:true};
 }
 state.exerciseTraitDefaultsVersion=${defaults.version};return true;
}
export function ensureStarterExercises(state){
 let changed=false;
 if(!(state.exerciseCatalogVersion>=1)){
 const known=new Set(state.exercises.map(ex=>normalize(ex.name)));
 for(const entry of starterExercises){
   if(state.exercises.some(ex=>ex.id===entry.id||ex.sourceId===entry.sourceId&&ex.source==='free-exercise-db'))continue;
   if([entry.name,...entry.aliases].some(name=>known.has(normalize(name))))continue;
   state.exercises.push({...entry,aliases:[...entry.aliases],...(entry.traits?{traits:{...entry.traits}}:{})});known.add(normalize(entry.name));
 }
 state.exerciseCatalogVersion=1;changed=true;
 }
 return applyReviewedExerciseTraits(state)||changed;
}
`);
fs.copyFileSync('vendor/free-exercise-db/LICENSE.md','dist/free-exercise-db-LICENSE.txt');
console.log('Prepared '+exercises.length+' verified source exercises in '+Object.keys(selection).length+' groups.');
