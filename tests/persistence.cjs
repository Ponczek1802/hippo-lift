const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const clone=value=>JSON.parse(JSON.stringify(value));
const tick=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
const initial=()=>({exerciseCatalogVersion:1,exerciseTraitDefaultsVersion:1,exercises:[{id:'squat',name:'Przysiad',group:'Nogi'}],plans:[{id:'a',name:'Plan',exercises:['squat']}],history:[],drafts:{}});
const active=()=>{const state=initial();state.activeSession={id:'session-1',date:'2026-10-25',name:'Trening',exercises:['squat'],exerciseTraits:{squat:{perSide:false,steps:false}}};state.drafts['2026-10-25-session-1']={squat:[{weight:8,reps:8,done:true}]};return state};
const finished=()=>{const state=initial();state.history=[{id:'session-1',sessionId:'session-1',date:'2026-10-25',name:'Trening',exercises:[{id:'squat',name:'Przysiad',sets:[{weight:8,reps:8,done:true}]}]}];return state};
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}}
function boot({cache=new Map(),remote=initial(),cloud=true,holdRead=false,holdWrites=false,failStorage=false}={}){
  const nodes=new Map(),events=new Map(),timers=new Map(),lists=new Map(),writes=[],reads=[];let timerId=0,authCallback;
  const storage={getItem:key=>cache.get(key)||null,setItem:(key,value)=>{if(storage.fail)throw Error('Storage unavailable');cache.set(key,value)},fail:failStorage};
  const node=selector=>{if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){}},addEventListener(){},showModal(){},close(){}});return nodes.get(selector)};
  const database={getFirestore:()=>({}),doc:(_,collection,id)=>collection+'/'+id};
  database.getDoc=database.getDocFromServer=ref=>{const task=deferred(),snapshot=clone(remote);reads.push({ref,...task,snapshot});if(!holdRead)task.resolve({exists:()=>snapshot!==null,data:()=>({data:snapshot}),metadata:{fromCache:false}});return task.promise};
  database.setDoc=(ref,payload)=>{const task=deferred(),entry={ref,payload:clone(payload),...task};writes.push(entry);if(!holdWrites){remote=clone(payload.data);task.resolve()}return task.promise};
  const auth={getAuth:()=>({currentUser:null}),onAuthStateChanged:(_,callback)=>{authCallback=callback},signOut:async()=>authCallback(null)};
  const modules={app:{initializeApp:()=>({})},auth,db:database};
  const context={document:{body:{dataset:{}},visibilityState:'visible',querySelector:node,querySelectorAll:selector=>lists.get(selector)||[],addEventListener:(name,fn)=>events.set(name,fn)},localStorage:storage,window:{firebaseConfig:cloud?{}:null,scrollTo(){},addEventListener:(name,fn)=>events.set(name,fn)},navigator:{onLine:true},crypto:require('node:crypto').webcrypto,console,Intl,Date,setTimeout:fn=>{const id=++timerId;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),mockFirebase:modules};
  vm.createContext(context);
  for(const name of ['persistence.js','exercise-traits.js','exercise-catalog.js']){
    if(fs.existsSync('dist/'+name))vm.runInContext(fs.readFileSync('dist/'+name,'utf8').replaceAll('export ',''),context);
  }
  let source=fs.readFileSync('dist/app.js','utf8').replace(/^import .*;\r?\n/gm,'');
  for(const [name,part]of [['firebase-app','app'],['firebase-auth','auth'],['firebase-firestore','db']])source=source.replace(`import('https://www.gstatic.com/firebasejs/12.18.0/${name}.js')`,`Promise.resolve(mockFirebase.${part})`);
  vm.runInContext(source,context);
  return {run:code=>vm.runInContext(code,context),state:()=>JSON.parse(vm.runInContext('JSON.stringify(data)',context)),cache,storage,node,events,timers,lists,writes,reads,context,auth:async user=>{await tick();assert(authCallback,'Firebase auth callback was registered');return authCallback(user)}};
}
async function main(){
  let scenarios=0;
  const user={uid:'test-user',email:'person@example.com'},accountKey='sb-user-test-user';
  const accountCache=state=>new Map([[accountKey,JSON.stringify(state)]]);
  const snapshot=(state,fromCache=false)=>({exists:()=>state!==null,data:()=>({data:clone(state)}),metadata:{fromCache}});
  // Reopen after finishing locally while the server still has the old active session.
  const cache=new Map([['sb-user-test-user',JSON.stringify(finished())]]);
  const app=boot({cache,remote:active(),holdWrites:true});
  await app.auth({uid:'test-user',email:'person@example.com'});await tick();
  assert.equal(app.state().history.length,1,'A newer completed workout must survive a stale cloud copy');
  assert.equal(app.state().activeSession,undefined,'A completed workout must not return as active');
  scenarios++;

  // Every keystroke is durable before the 400ms cloud debounce runs.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();
    const input={dataset:{ex:'squat',row:'0',field:'weight'},value:'12,5',closest:()=>null,setCustomValidity(){},checkValidity:()=>true,setAttribute(){}};
    app.lists.set('[data-field]',[input]);app.run('bindSessionFields()');input.oninput();
    const stored=JSON.parse(app.cache.get(accountKey));
    assert.equal(stored.drafts['2026-10-25-session-1'].squat[0].weight,12.5);assert.equal(stored._sync.pending,true);
    assert.equal(app.writes.length,0,'Cloud debounce has not run yet');
    const reopened=boot({cache:app.cache,remote:active(),holdWrites:true});await reopened.auth(user);await tick();
    assert.equal(reopened.state().drafts['2026-10-25-session-1'].squat[0].weight,12.5);
    assert.equal(reopened.state().activeSession.id,'session-1');scenarios++;
  }
  // Finish, close immediately before Firebase acknowledgement, then reopen.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();
    assert.equal(app.run('var closing=currentPlan();finish(closing)'),true);
    const stored=JSON.parse(app.cache.get(accountKey));assert.equal(stored.history.length,1);assert.equal(stored.activeSession,undefined);assert.equal(stored._sync.pending,true);
    app.run('finish(closing)');assert.equal(app.state().history.length,1,'Double click must not duplicate history');
    const reopened=boot({cache:app.cache,remote:active(),holdWrites:true});await reopened.auth(user);await tick();
    assert.equal(reopened.state().history.length,1);assert.equal(reopened.state().activeSession,undefined);
    assert.equal(reopened.writes[0].payload.data.activeSession,undefined);
    reopened.writes[0].resolve();await tick();assert.equal(reopened.state()._sync.pending,false);
    reopened.run("navigate('training')");assert(reopened.node('#content').innerHTML.includes('Zacznij swój trening'));
    reopened.run('beginSession(data.plans[0])');assert.notEqual(reopened.state().activeSession.id,'session-1');
    assert.equal(reopened.run('draft(currentPlan()).squat[0].weight'),'');assert.equal(reopened.run('draft(currentPlan()).squat[0].reps'),'');scenarios++;
  }
  // Older queued autosave cannot acknowledge or overwrite a later completion.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();app.run('save()');await tick();
    assert.equal(app.writes.length,1);assert(app.writes[0].payload.data.activeSession);
    app.run('draft(currentPlan()).squat[0].reps=12;finish(currentPlan())');
    assert.equal(app.writes.length,1);assert.equal(app.state()._sync.pending,true);
    app.writes[0].resolve();await tick();
    assert.equal(app.writes.length,2);assert.equal(app.writes[1].payload.data.activeSession,undefined);
    assert.equal(app.writes[1].payload.data.history[0].exercises[0].sets[0].reps,12);
    assert.equal(app.state()._sync.pending,true,'Old acknowledgement must not mark the new revision synchronized');
    app.writes[1].resolve();await tick();assert.equal(app.state()._sync.pending,false);scenarios++;
  }
  // A failed cloud save keeps local history and retries after reconnecting.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();app.run('finish(currentPlan())');await tick();
    app.writes[0].reject(Error('Connection interrupted'));await tick();
    assert.equal(app.state().history.length,1);assert.equal(app.state()._sync.pending,true);assert(app.node('#save-state').textContent.includes('oczekuje'));
    app.events.get('online')();app.events.get('online')();await tick();assert.equal(app.writes.length,2,'Reconnect events must share one write');
    app.writes[1].resolve();await tick();assert.equal(app.state()._sync.pending,false);assert.equal(app.state().history.length,1);scenarios++;
  }
  // Finishing while the initial server read is still loading uses current local results.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdRead:true,holdWrites:true});const loading=app.auth(user);await tick();
    assert.equal(app.run('accountLoading'),false);app.run('finish(currentPlan())');assert.equal(app.state().history.length,1);
    assert.equal(app.writes.length,0);app.reads[0].resolve(snapshot(active()));await loading;await tick();
    assert.equal(app.state().history.length,1);assert.equal(app.state().activeSession,undefined);assert.equal(app.writes[0].payload.data.history.length,1);scenarios++;
  }
  // Late account A reads cannot replace account B or write A's data to B.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdRead:true,holdWrites:true});const loading=app.auth(user);await tick();
    app.reads[0].reject(Error('No server connection'));await loading;await tick();
    assert.equal(app.run('accountLoading'),false);assert.equal(app.run('finish(currentPlan())'),true);
    assert.equal(app.state().history.length,1);assert.equal(app.writes.length,0);assert.equal(app.state()._sync.pending,true);
    const reconnect=app.events.get('online')();await tick();app.reads[1].resolve(snapshot(active()));await reconnect;await tick();
    assert.equal(app.writes[0].payload.data.history.length,1);assert.equal(app.writes[0].payload.data.activeSession,undefined);
    const reopened=boot({cache:app.cache,remote:active(),holdWrites:true});await reopened.auth(user);await tick();
    assert.equal(reopened.state().history.length,1);assert.equal(reopened.state().activeSession,undefined);scenarios++;
  }
  // Late account A reads cannot replace account B or write A's data to B.
  {
    const second=finished();second.history[0].id=second.history[0].sessionId='session-b';
    const app=boot({cache:new Map([[accountKey,JSON.stringify(active())],['sb-user-user-b',JSON.stringify(second)]]),holdRead:true,holdWrites:true});
    const loadingA=app.auth(user);await tick();const loadingB=app.auth({uid:'user-b',email:'second@example.com'});await tick();
    app.reads[0].resolve(snapshot(active()));await loadingA;await tick();assert.equal(app.run('key'),'sb-user-user-b');assert.equal(app.state().history[0].id,'session-b');
    app.reads[1].resolve(snapshot(second));await loadingB;await tick();
    assert(app.writes.every(write=>write.ref==='users/user-b'&&write.payload.data.history.every(entry=>entry.id==='session-b')));scenarios++;
  }
  // No optimistic success or draft deletion when local storage is full.
  {
    const app=boot({cloud:false,cache:new Map([['sb-local-v1',JSON.stringify(active())]])});const before=app.cache.get('sb-local-v1');app.storage.fail=true;
    assert.equal(app.run('finish(currentPlan())'),false);assert.equal(app.state().history.length,0);assert.equal(app.state().activeSession.id,'session-1');
    assert.equal(app.state().drafts['2026-10-25-session-1'].squat[0].reps,8);assert.equal(app.cache.get('sb-local-v1'),before);
    assert(app.node('#session-save-error').textContent.includes('nie został zapisany'));scenarios++;
  }
  // Partial rows are preserved, visibly rejected and opened for correction.
  {
    const partial=active();partial.drafts['2026-10-25-session-1'].squat.push({weight:10,reps:'',done:false});partial.activeSession.ui={collapsedExercises:{squat:true}};
    const app=boot({cloud:false,cache:new Map([['sb-local-v1',JSON.stringify(partial)]])});
    assert.equal(app.run('finish(currentPlan())'),false);assert.equal(app.state().history.length,0);
    assert.equal(app.state().activeSession.ui.collapsedExercises.squat,false);assert.equal(app.state().activeSession.ui.currentSetIndex,1);
    assert.equal(app.state().drafts['2026-10-25-session-1'].squat[1].weight,10);assert(app.node('#session-save-error').textContent.includes('nie został zapisany'));
    const reopened=boot({cloud:false,cache:app.cache});assert.equal(reopened.state().drafts['2026-10-25-session-1'].squat[1].weight,10);scenarios++;
  }
  // Valid entered fields are saved even if an old done marker was false; empty rows are ignored.
  {
    const state=active();state.drafts['2026-10-25-session-1'].squat[0].done=false;state.drafts['2026-10-25-session-1'].squat.push({weight:'',reps:'',done:false});
    const app=boot({cloud:false,cache:new Map([['sb-local-v1',JSON.stringify(state)]])});assert.equal(app.run('finish(currentPlan())'),true);
    assert.equal(app.state().history[0].exercises[0].sets.length,1);assert.equal(app.state().activeSession,undefined);scenarios++;
  }
  // If acknowledgement cannot be persisted, keep the already durable completion pending.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();app.run('finish(currentPlan())');await tick();
    app.storage.fail=true;app.writes[0].resolve();await tick();
    assert.equal(app.state()._sync.pending,true);assert.equal(JSON.parse(app.cache.get(accountKey)).history.length,1);assert.equal(app.state().activeSession,undefined);scenarios++;
  }
  // Cached Firestore snapshots cannot replace the device's completed result.
  {
    const app=boot({cache:accountCache(finished()),holdRead:true,holdWrites:true});const loading=app.auth(user);await tick();
    app.reads[0].resolve(snapshot(active(),true));await loading;await tick();
    assert.equal(app.state().history.length,1);assert.equal(app.state().activeSession,undefined);assert.equal(app.writes.length,0);scenarios++;
  }
  // An uncached account stays protected until identity and server state are restored.
  {
    const app=boot({holdRead:true});assert.equal(app.run('accountLoading'),true);app.run("navigate('training')");assert(app.node('#content').innerHTML.includes('Przywracanie zapisanych danych'));
    const loading=app.auth(user);await tick();assert.equal(app.run('accountLoading'),true);assert.equal(app.state().activeSession,undefined);
    app.reads[0].resolve(snapshot(initial()));await loading;await tick();assert.equal(app.run('accountLoading'),false);scenarios++;
  }
  // Discarding intentionally also closes the session against stale cloud resurrection.
  {
    const app=boot({cache:accountCache(active()),remote:active(),holdWrites:true});await app.auth(user);await tick();assert.equal(app.run('discardSession(currentPlan())'),true);
    const reopened=boot({cache:app.cache,remote:active(),holdWrites:true});await reopened.auth(user);await tick();
    assert.equal(reopened.state().activeSession,undefined);assert.equal(reopened.state().history.length,0);scenarios++;
  }
  console.log('PASS: '+scenarios+' persistence scenarios: stale cloud, immediate input, close/reopen, queued writes, failures/retry, account races, quota, validation, duplicate finish, cache and discard');
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1});
module.exports={boot,tick,initial,active,finished,deferred};
