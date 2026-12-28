const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache=new Map();
const catalog=fs.readFileSync(path.join(root,'dist/exercise-catalog.js'),'utf8').replaceAll('export ','');
const traits=fs.readFileSync(path.join(root,'dist/exercise-traits.js'),'utf8').replaceAll('export ','');
const persistence=fs.readFileSync(path.join(root,'dist/persistence.js'),'utf8').replaceAll('export ','');
const source=fs.readFileSync(path.join(root,'dist/app.js'),'utf8').replace(/^import .*;\r?\n/gm,'');
function boot(){
  const nodes=new Map(),lists=new Map(),scrolls=[];
  function node(selector){
    if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},showModal(){},close(){}});
    return nodes.get(selector);
  }
  const context={document:{body:{dataset:{}},querySelector:node,querySelectorAll:selector=>lists.get(selector)||[]},localStorage:{getItem:key=>cache.get(key),setItem:(key,value)=>cache.set(key,value)},window:{firebaseConfig:null,scrollTo:options=>scrolls.push(options),requestAnimationFrame:callback=>callback()},crypto:require('node:crypto').webcrypto,console,Intl,Date,setTimeout:()=>0,clearTimeout(){}};
  vm.createContext(context);vm.runInContext(persistence,context);vm.runInContext(traits,context);vm.runInContext(catalog,context);vm.runInContext(source,context);
  return {run:code=>vm.runInContext(code,context),node,lists,scrolls};
}
let app=boot();
app.run(`
data.exerciseCatalogVersion=1;
data.history=[
  {date:'2026-10-25',exercises:[{id:'squat',sets:[{weight:42.5,reps:8},{weight:45,reps:6},{type:'time',seconds:30}]}]},
  {date:'2026-10-01',exercises:[{id:'squat',sets:[{weight:10,reps:2}]}]},
  {date:'2026-10-25',exercises:[{id:'row',sets:[{loadMode:'assistance',weight:0,reps:5,perSide:true}]}]}
];
beginSession(data.plans[0]);
`);
const state=()=>JSON.parse(app.run('JSON.stringify(data)'));
let snapshot=state(),session=snapshot.activeSession,draftKey=session.date+'-'+session.id;
assert(session.exercises.every(id=>session.ui.collapsedExercises[id]===true));
assert.deepEqual(JSON.parse(cache.get('sb-local-v1')).activeSession.ui.collapsedExercises,session.ui.collapsedExercises);
assert.equal((app.node('#exercise-list').innerHTML.match(/aria-expanded="false"/g)||[]).length,session.exercises.length);
assert.equal(snapshot.drafts[draftKey].squat.length,3);
assert.equal(snapshot.drafts[draftKey].row[0].loadMode,'assistance');
assert(snapshot.drafts[draftKey].squat.every(row=>row.weight===''&&row.reps===''&&row.seconds===''&&!row.done));
assert.equal(snapshot.drafts[draftKey].squat[2].type,'time');
let markup=app.run(`setEditor(draft(currentPlan()).squat[0],'squat',0,'Przysiad')`);
assert.match(markup,/value="" placeholder="42,5"/);assert.match(markup,/value="" placeholder="8"/);
assert.match(app.run(`setEditor(draft(currentPlan()).squat[1],'squat',1,'Przysiad')`),/placeholder="45"/);
assert.match(app.run(`setEditor(draft(currentPlan()).squat[2],'squat',2,'Przysiad')`),/placeholder="30"/);
assert.match(app.run(`setEditor(draft(currentPlan()).row[0],'row',0,'Wiosłowanie')`),/placeholder="0"/);
assert(!app.run(`setEditor(emptySet('time'),'squat',0,'Przysiad')`).includes('placeholder="42,5"'));
assert.match(app.run(`setEditor(emptySet(),'squat',9,'Przysiad')`),/placeholder="—"/);
app.run('finish(currentPlan())');assert.equal(state().history.length,3);assert(state().activeSession);

// Typing must persist both the position and partial input in the immediate local write.
const classes=new Set(),progress={textContent:''},body={hidden:false};let scrollTarget='';
const article={dataset:{workoutExercise:'squat'},classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)},querySelector:selector=>selector==='.exercise-body'?body:progress,querySelectorAll:()=>sets,scrollIntoView(){scrollTarget='exercise'},isConnected:true};
const sets=[0,1,2].map(index=>({classList:{add(){},remove(){}},querySelector:()=>inputs[index],scrollIntoView(){scrollTarget='set-'+index},isConnected:true}));
const inputs=[0,1,2].map(index=>({dataset:{ex:'squat',row:String(index),field:'weight'},value:'',closest:selector=>selector==='.exercise'?article:sets[index],setCustomValidity(){},checkValidity:()=>true,setAttribute(){}}));
// Open one of the initially collapsed exercises before editing it.
body.hidden=true;
const attrs={'aria-expanded':'false'},button={dataset:{toggleExercise:'squat'},closest:()=>article,getAttribute:key=>attrs[key],setAttribute:(key,value)=>attrs[key]=value};
app.lists.set('[data-toggle-exercise]',[button]);app.run('renderSession()');
const beforeOpen=app.run('JSON.stringify(data.drafts)');
button.onclick();assert.equal(body.hidden,false);assert.equal(attrs['aria-expanded'],'true');
assert.equal(JSON.parse(cache.get('sb-local-v1')).activeSession.ui.collapsedExercises.squat,false);
assert.equal(app.run('JSON.stringify(data.drafts)'),beforeOpen);
app.lists.set('[data-workout-exercise]',[article]);app.lists.set('[data-field]',[inputs[1]]);
app.run('bindSessionFields()');inputs[1].value='47,5';inputs[1].oninput();
let saved=JSON.parse(cache.get('sb-local-v1'));
assert.equal(saved.activeSession.ui.currentExerciseId,'squat');assert.equal(saved.activeSession.ui.currentSetIndex,1);
assert.equal(saved.drafts[draftKey].squat[1].weight,47.5);
assert.equal(saved.drafts[draftKey].squat[1].reps,'');assert.equal(saved.drafts[draftKey].squat[1].done,false);
app.run('restoreSessionPosition(true)');assert.equal(scrollTarget,'set-1');assert(classes.has('current-exercise'));
const beforeNavigate=app.scrolls.length;app.run("navigate('training')");assert.equal(app.scrolls.length,beforeNavigate);

// Collapsing affects presentation only and survives a fresh application instance.
app.lists.set('[data-toggle-exercise]',[button]);app.run('renderSession()');
const workoutBefore=app.run('JSON.stringify([data.drafts,data.history,data.plans])');
button.onclick();assert(body.hidden);assert.equal(attrs['aria-expanded'],'false');
assert.equal(app.run('JSON.stringify([data.drafts,data.history,data.plans])'),workoutBefore);
app.run('restoreSessionPosition(true)');assert.equal(scrollTarget,'exercise');
app=boot();assert.equal(app.run('view'),'training');snapshot=state();
assert(snapshot.activeSession.ui.collapsedExercises.squat);assert.equal(snapshot.activeSession.ui.currentSetIndex,1);
assert.equal(snapshot.drafts[draftKey].squat[1].weight,47.5);assert.equal(snapshot.activeSession.id,session.id);

// Legacy workouts keep their date, partial fields, deliberate series counts and notes.
app.run(`data.activeSession.date='2026-10-20';data.activeSession.notes={squat:'Kontroluj tempo'};delete data.activeSession.ui;data.drafts['2026-10-20-'+data.activeSession.id]={squat:[{weight:20,reps:'',done:false}],bench:[],row:[]};save()`);
const legacy=app.run('JSON.stringify(data.drafts)');app=boot();
assert.equal(app.run('JSON.stringify(data.drafts)'),legacy);assert.equal(app.run('sessionPosition().currentExerciseId'),'squat');
assert.equal(state().activeSession.ui,undefined);
assert.equal(state().activeSession.date,'2026-10-20');assert.equal(state().activeSession.notes.squat,'Kontroluj tempo');
assert.equal(app.run('draft(currentPlan()).squat.length'),1);assert.equal(app.run('draft(currentPlan()).bench.length'),0);
assert.equal(app.run(`setEditor(draft(currentPlan()).squat[0],'squat',0,'Przysiad').includes('value="20"')`),true);

// Equal dates use the latest appended session; creating hint rows never edits history.
app.run(`data.history.push({date:'2026-10-25',exercises:[{id:'squat',sets:[{weight:50,reps:4}]}]})`);
assert.equal(app.run("previousExerciseResult('squat').sets[0].weight"),50);
const history=app.run('JSON.stringify(data.history)');app.run("emptyExerciseSets('squat')[0].weight=999");
assert.equal(app.run('JSON.stringify(data.history)'),history);
console.log('PASS: per-series hints, zero/decimal/time/assistance, blank new sets, empty guard, immediate persistence, collapsed state, scroll restoration, reload and legacy workouts');


// Session history is a read-only reference, independent of input placeholders.
app.run(`
data.history=[
  {date:'2026-10-01',name:'Old workout',exercises:[{id:'squat',sets:[{weight:99,reps:9}],note:'Very old'}]},
  {date:'2026-10-25',name:'Same date earlier',exercises:[{id:'squat',sets:[{weight:11,reps:2}],note:'<test> previous note'}]},
  {date:'2026-10-27',name:'Other exercise',exercises:[{id:'row',sets:[{weight:200,reps:5}],note:'Other note'}]},
  {date:'2026-10-25',name:'Same date latest',exercises:[{id:'squat',sets:[{weight:0,reps:12},{weight:42.5,reps:8,loadMode:'assistance',perSide:true},{type:'time',seconds:35},{weight:2.375,reps:24,repsUnit:'steps'}]}]},
  {date:'2026-10-15',name:'Third workout',exercises:[{id:'squat',sets:[{weight:30,reps:7}]}]}
];
`);
const historySnapshot=app.run('JSON.stringify(data.history)');
const recap=app.run("exerciseHistoryPanel('squat')");
assert.match(recap,/2026-10-25/);
assert.match(recap,/0 kg × 12 powt\./);
assert.match(recap,/42,5 kg wspomagania × 8 powt\. \/ stronę/);
assert.match(recap,/35 sek\./);
assert.match(recap,/2,375 kg × 24 krok\./);
assert.match(recap,/&lt;test&gt; previous note/);
assert(!recap.includes('<test>'));
assert(!recap.includes('Other note'));
assert(!recap.includes('Very old'));
assert.match(app.run("exerciseHistoryPanel('bench')"),/Brak wcześniejszych wyników/);
assert.equal(app.run('JSON.stringify(data.history)'),historySnapshot);
app.run('renderSession()');
assert(app.node('#exercise-list').innerHTML.includes(recap));
assert.match(recap,/<details class="exercise-timeline">/);
assert(recap.indexOf('Same date latest')<recap.indexOf('Same date earlier'));
assert(recap.indexOf('Same date earlier')<recap.indexOf('Third workout'));
assert.match(recap,/11 kg × 2 powt\./);
assert.match(recap,/30 kg × 7 powt\./);
const filled=app.run("setEditor({weight:55,reps:6},'squat',0,'Przysiad')");
assert.match(filled,/value="55"/);
assert(!filled.includes('series-previous'));
assert(!filled.includes('Poprzednio'));
const emptyEditor=app.run("setEditor(emptySet(),'squat',0,'Przysiad')");
assert.match(emptyEditor,/value="" placeholder="0"/);
assert.match(emptyEditor,/value="" placeholder="12"/);
assert(!emptyEditor.includes('series-previous'));
assert(!recap.includes('<details class="exercise-timeline" open'));
assert.match(recap,/class="history-exercise-note timeline-note"/);
console.log('PASS: read-only session exercise history, chronological order, decimal / zero / mixed sets, escaped notes, empty state');
