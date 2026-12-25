export function cloneSavedData(value){return JSON.parse(JSON.stringify(value))}
export function readSavedState(storage,key){
  const raw=storage.getItem(key);
  if(!raw)return null;
  const state=JSON.parse(raw);
  if(!state||!Array.isArray(state.history)||!Array.isArray(state.exercises)||!Array.isArray(state.plans)||!state.drafts||typeof state.drafts!=='object')throw Error('Invalid saved workout data');
  return state;
}
export function persistSavedState(storage,key,state,{pending=true,revision=crypto.randomUUID()}={}){
  const sync={...state._sync,version:1,namespace:key,revision,pending};
  // One atomic localStorage write stores the results and the pending cloud revision.
  // Only update the in-memory metadata after that write succeeds.
  storage.setItem(key,JSON.stringify({...state,_sync:sync}));
  state._sync=sync;
  return state;
}
export function acknowledgeSavedState(storage,key,state,revision){
  if(state._sync?.namespace!==key||state._sync?.revision!==revision)return false;
  persistSavedState(storage,key,state,{pending:false,revision});return true;
}
export function cloudSavedState(state){
  const snapshot=cloneSavedData(state);
  snapshot._sync={...snapshot._sync,pending:false};
  return snapshot;
}
export function sameSavedContent(a,b){
  if(!a||!b)return a===b;
  const comparable=state=>{
    const copy=cloneSavedData(state),closed=copy._sync?.closedSessions||{};
    delete copy._sync;
    return JSON.stringify([copy,Object.entries(closed).sort(([a],[b])=>a.localeCompare(b))]);
  };
  return comparable(a)===comparable(b);
}
export function reconcileSavedStates(local,remote){
  if(!local&&!remote)return {state:null,pending:false};
  const preferLocal=!!local&&(!remote||local._sync?.pending===true);
  const primary=preferLocal?local:remote||local,secondary=preferLocal?remote:local;
  const state=cloneSavedData(primary),history=new Map();
  const historyKey=entry=>entry.id||entry.sessionId||JSON.stringify([entry.date,entry.name,entry.exercises]);
  // Completed history is append-only in this app: retain completions from both copies.
  for(const entry of remote?.history||[])history.set(historyKey(entry),cloneSavedData(entry));
  for(const entry of local?.history||[])if(preferLocal||!history.has(historyKey(entry)))history.set(historyKey(entry),cloneSavedData(entry));
  state.history=[...history.values()];
  const known=new Set(state.exercises.map(ex=>ex.id));
  for(const ex of secondary?.exercises||[])if(!known.has(ex.id)){state.exercises.push(cloneSavedData(ex));known.add(ex.id)}
  const closed={...remote?._sync?.closedSessions,...local?._sync?.closedSessions};
  for(const entry of state.history){const id=entry.sessionId||entry.id;if(id)closed[id]='finished'}
  state._sync={...state._sync,closedSessions:closed};
  const session=state.activeSession;
  if(session&&Object.hasOwn(closed,session.id)){
    // A confirmed completion/discard must not be resurrected by a stale server snapshot.
    delete state.activeSession;
    delete state.drafts[(session.date||'')+'-'+session.id];
  }
  const pending=local?._sync?.pending===true||!remote||!sameSavedContent(state,remote);
  return {state,pending};
}
export function createSaveQueue({isCurrent,getState,write,acknowledge,onStatus}){
  let running=null;
  function flush(){
    if(running)return running;
    running=Promise.resolve().then(async()=>{
      while(isCurrent()&&getState()._sync?.pending){
        const snapshot=cloudSavedState(getState()),revision=snapshot._sync.revision;
        onStatus('saving');await write(snapshot);
        if(!isCurrent())return false;
        // An older request may finish after the user has entered more data or finished.
        // Acknowledge only the exact revision that the server accepted.
        if(getState()._sync?.revision===revision)acknowledge(revision);
      }
      if(isCurrent())onStatus('synced');
      return true;
    }).catch(error=>{if(isCurrent())onStatus('pending',error);return false}).finally(()=>{running=null});
    return running;
  }
  return {flush};
}
