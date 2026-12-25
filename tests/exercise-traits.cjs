const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const cache=new Map();
function boot(){
  const nodes=new Map();
  const node=selector=>{
    if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},showModal(){},close(){}});
    return nodes.get(selector);
  };
  class FixtureFormData{
    constructor(values){this.values=values}
    get(key){return this.values[key]??null}
    has(key){return Object.hasOwn(this.values,key)&&this.values[key]!==false}
  }
  const context={document:{body:{dataset:{}},querySelector:node,querySelectorAll:()=>[]},localStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)},window:{firebaseConfig:null,scrollTo(){}},crypto:require('node:crypto').webcrypto,FormData:FixtureFormData,console,Intl,Date,setTimeout:()=>0,clearTimeout(){}};
  vm.createContext(context);
  for(const name of ['persistence.js','exercise-traits.js','exercise-catalog.js','app.js'])vm.runInContext(fs.readFileSync('dist/'+name,'utf8').replace(/^import .*;\r?\n/gm,'').replaceAll('export ',''),context);
  return {run:code=>vm.runInContext(code,context),node};
}
let app=boot();
assert.equal(app.run(`exerciseDisplayName({name:'Bułgarski',traits:{perSide:true}})`),'Bułgarski (strona)');
assert.equal(app.run(`exerciseDisplayName({name:'Bułgarski (strona)',traits:{perSide:true}})`),'Bułgarski (strona)');
assert.equal(app.run(`exerciseDisplayName({name:'Bułgarski',traits:{perSide:false}})`),'Bułgarski');
assert.equal(app.run(`setVolume({weight:8,reps:8,perSide:true})`),128);
assert.equal(app.run(`setVolume({weight:8,reps:8})`),64);
assert.equal(app.run(`totalSetCount({weight:8,reps:8,perSide:true})`),16);
assert.equal(app.run(`setVolume({weight:0,reps:12,perSide:true})`),0);
assert.equal(app.run(`totalSetCount({weight:0,reps:12,perSide:true})`),24);
assert.equal(app.run(`setVolume({weight:20,reps:55,repsUnit:'steps'})`),0);
assert.equal(app.run(`totalSetCount({weight:20,reps:55,repsUnit:'steps'})`),55);
assert.equal(app.run(`totalSetCount(applyExerciseTraits({weight:20,reps:55},{perSide:true,steps:true}))`),110);
assert.equal(app.run(`setVolume({weight:20,reps:8,loadMode:'assistance',perSide:true})`),0);
assert.equal(app.run(`totalSetCount(applyExerciseTraits({type:'time',seconds:30},{perSide:true,steps:true}))`),0);
assert.equal(app.run(`applyExerciseTraits({type:'time',seconds:30},{perSide:true}).perSide`),false);

// Every creation/editing flow saves the same traits, without storing a suffix in the base name.
app.run('newExercise(null)');
assert(app.node('#modal-body').innerHTML.includes('trait-per-side'));
app.node('#exercise-form').onsubmit({preventDefault(){},target:{name:'Bułgarski',group:'Nogi','trait-per-side':'on'}});
app.run(`var sideExercise=data.exercises.at(-1);editExercise(sideExercise)`);
assert(app.node('#modal-body').innerHTML.includes('name="trait-per-side" checked'));
app.node('#edit-exercise-form').onsubmit({preventDefault(){},target:{name:'Bułgarski',group:'Nogi','trait-per-side':'on'}});
assert.equal(app.run('sideExercise.name'),'Bułgarski');
assert.equal(app.run('sideExercise.traits.perSide'),true);
app.run(`chooseExercise({onChoose:exercise=>{globalThis.chosen=exercise}})`);
app.node('#browser-create').onclick();
app.node('#browser-new-form').onsubmit({preventDefault(){},target:{name:'Farmer walk',group:'Inne','trait-steps':'on'}});
assert.equal(app.run('chosen.traits.steps'),true);
app.run(`var walkExercise=chosen;
data.history=[{date:'2026-10-01',name:'Stary trening',exercises:[{id:sideExercise.id,name:sideExercise.name,sets:[{weight:8,reps:8,done:true}]}]}];
var historicalCopy=JSON.stringify(data.history);
beginSession({id:'traits-plan',name:'Trening cech',exercises:[sideExercise.id,walkExercise.id]});`);
assert.equal(app.run(`volume(data.history[0])`),64);
assert(app.run(`setEditor(draft(currentPlan())[sideExercise.id][0],sideExercise.id,0,sideExercise.name)`).includes('Powtórzenia na stronę'));
assert(app.run(`setEditor(draft(currentPlan())[walkExercise.id][0],walkExercise.id,0,walkExercise.name)`).includes('Kroki serii 1: Farmer walk'));
// Old reps cannot be suggested as per-side reps or as steps.
assert(!app.run(`setEditor(draft(currentPlan())[sideExercise.id][0],sideExercise.id,0,sideExercise.name)`).includes('placeholder="8"'));
app.run(`Object.assign(draft(currentPlan())[sideExercise.id][0],{weight:8,reps:8,done:true});
Object.assign(draft(currentPlan())[walkExercise.id][0],{weight:20,reps:55,done:true});
sideExercise.traits.perSide=false;walkExercise.traits.steps=false;save();`);
// Reload midway: partial/current values, current traits and collapsed state survive.
app=boot();
assert.equal(app.run(`activeExerciseTraits(data.activeSession.exercises[0]).perSide`),true);
assert.equal(app.run(`activeExerciseTraits(data.activeSession.exercises[1]).steps`),true);
app.run(`var savedSideId=data.activeSession.exercises[0],savedWalkId=data.activeSession.exercises[1];finish(currentPlan());var result=data.history.at(-1)`);
assert.equal(app.run('volume(result)'),128);
assert.equal(app.run('workoutSteps(result)'),55);
assert.equal(app.run('result.exercises[0].name'),'Bułgarski (strona)');
assert.equal(app.run('result.exercises[0].sets[0].reps'),8);
assert.equal(app.run('result.exercises[0].sets[0].weight'),8);
assert.equal(app.run('result.exercises[0].sets[0].perSide'),true);
assert.equal(app.run('result.exercises[1].sets[0].repsUnit'),'steps');
assert(app.run('setResult(result.exercises[0].sets[0])').includes('16 powt. łącznie'));
assert(app.run('setResult(result.exercises[1].sets[0])').includes('krok.'));
assert.equal(app.run(`exerciseChartPoints(filteredHistory([result],savedSideId))[0].reps`),16);
assert.equal(app.run(`exerciseChartPoints(filteredHistory([result],savedSideId))[0].weight`),8);
const stepCharts=app.run(`progressCharts(filteredHistory([result],savedWalkId),'Farmer walk')`);
assert(stepCharts.includes('Łączna liczba kroków'));assert(!stepCharts.includes('Łączna objętość'));assert(!stepCharts.includes('NaN'));
const oldVolume=app.run('volume(data.history[0])');
app.run(`data.exercises.find(ex=>ex.id===savedSideId).traits={perSide:true,steps:true};renderLibrary()`);
assert.equal(app.run('volume(data.history[0])'),oldVolume);assert.equal(app.run('volume(data.history.at(-1))'),128);
// A later session uses the edited traits but a finished session keeps its own interpretation.
app.run(`beginSession({id:'next',name:'Nowe cechy',exercises:[savedSideId]})`);
assert.equal(app.run('activeExerciseTraits(savedSideId).steps'),true);
assert.equal(app.run('volume(data.history.at(-1))'),128);
console.log('PASS: exercise trait forms, ×2 volume/reps, step charts, time/assistance, compatible hints, active-session persistence and stable history');
