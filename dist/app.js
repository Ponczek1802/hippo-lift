import { ensureStarterExercises } from './exercise-catalog.js';
import { bindPlanReorder } from './plan-reorder-touch.js';
import { showAuthForm } from './auth-ui.js';
import { openHistoryImport } from './history-import.js';
const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const days=['Poniedziałek','Wtorek','Środa','Czwartek','Piątek','Sobota','Niedziela'];
const uid=()=>crypto.randomUUID(), today=()=>new Date().toLocaleDateString('sv-SE'), initial=()=>({exercises:[{id:'squat',name:'Przysiad ze sztangą',group:'Nogi',weight:40},{id:'bench',name:'Wyciskanie sztangi leżąc',group:'Klatka piersiowa',weight:30},{id:'row',name:'Wiosłowanie hantlem',group:'Plecy',weight:12}],plans:[{id:'a',day:0,name:'Full body · trening A',exercises:['squat','bench','row']},{id:'b',day:2,name:'Full body · trening B',exercises:['row','squat','bench']},{id:'c',day:4,name:'Full body · trening A',exercises:['squat','bench','row']}],history:[],drafts:{}});
let key='sb-local-v1',data;try{data=JSON.parse(localStorage.getItem(key))||initial()}catch{data=initial()}let view=data.activeSession?'training':'home',day=(new Date().getDay()+6)%7,fb=null,user=null,cloudReady=false,syncChain=Promise.resolve();
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('Brak miejsca na zapis. Wyeksportuj dane.');return}if(user&&fb&&cloudReady){const snapshot=JSON.parse(JSON.stringify(data)),ref=fb.doc(fb.db,'users',user.uid);syncChain=syncChain.catch(()=>{}).then(()=>fb.setDoc(ref,{data:snapshot})).then(()=>$('#save-state').textContent='● Zsynchronizowano z kontem').catch(()=>{$('#save-state').textContent='● Zapis lokalny · ponów synchronizację';toast('Nie udało się zsynchronizować. Kopia jest na tym urządzeniu.')})}}
function modal(html){$('#modal-body').innerHTML=html;$('#modal').showModal()}$('#close-modal').onclick=()=>$('#modal').close();$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))$('#modal').close()});
$('#date').textContent=new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
const currentPlan=()=>data.activeSession,volume=h=>h.exercises.reduce((a,e)=>a+e.sets.reduce((s,r)=>s+(setKind(r)==='reps'?Number(r.weight)*Number(r.reps):0),0),0);
function render(){if(ensureStarterExercises(data))save();document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));const total=data.history.reduce((s,h)=>s+volume(h),0);$('#stats').innerHTML=[['◈',data.history.length,'ukończonych treningów'],['↗',new Intl.NumberFormat('pl-PL').format(total)+' <span style="font-size:12px">kg</span>','łącznej objętości'],['♡',new Set(data.history.map(h=>h.date)).size,'dni dla siebie']].map(([i,n,l])=>`<div class="stat"><span class="icon">${i}</span><div><b>${n}</b><small>${l}</small></div></div>`).join('');document.body.dataset.view=view; if(view==='home')renderHome();if(view==='history')renderHistory();if(view==='training')renderTraining();if(view==='plan')renderPlan();if(view==='exercises')renderLibrary();if(view==='progress')renderProgress()}
document.querySelector('nav').onclick=e=>{const b=e.target.closest('[data-view]');if(b){navigate(b.dataset.view)}};
function week(){const start=new Date();start.setDate(start.getDate()-(start.getDay()+6)%7);return `<div class="week">${days.map((d,i)=>{const dt=new Date(start);dt.setDate(dt.getDate()+i);return `<button class="day ${i===day?'selected':''} ${dt.toLocaleDateString('sv-SE')===today()?'is-today':''}" data-day="${i}" aria-pressed="${i===day}" aria-label="${d}, ${dt.getDate()}: ${data.plans.some(p=>p.day===i)?'trening':'odpoczynek'}"><span class="mobile-weekday" aria-hidden="true">${['Pon','Wt','Śr','Czw','Pt','Sob','Nd'][i]}</span><span>${d.slice(0,3)}.</span><b>${dt.getDate()}</b><small>${data.plans.some(p=>p.day===i)?'Trening':'Odpoczynek'}</small><i style="opacity:${data.plans.some(p=>p.day===i)?1:0}"></i></button>`}).join('')}</div>`}
function emptySet(type='reps',loadMode='weight'){return {type,loadMode,seconds:'',weight:'',reps:'',done:false}}
function validSet(row){if(row.type==='time')return row.seconds!==''&&Number.isInteger(Number(row.seconds))&&Number(row.seconds)>0&&Number(row.seconds)<=86400;return row.weight!==''&&row.reps!==''&&Number.isFinite(Number(row.weight))&&Number(row.weight)>=0&&Number(row.weight)<=2000&&Number.isInteger(Number(row.reps))&&Number(row.reps)>=1&&Number(row.reps)<=1000}
function previousExerciseResult(id){
  let latest=null;
  for(const workout of data.history){
    const exercise=workout.exercises.find(ex=>ex.id===id&&ex.sets?.length);
    if(exercise&&(!latest||String(workout.date)>=String(latest.date)))latest={date:workout.date,sets:exercise.sets};
  }
  return latest;
}
function emptyExerciseSets(id){
  const previous=previousExerciseResult(id);
  return previous?previous.sets.map(row=>emptySet(row.type==='time'?'time':'reps',row.loadMode||'weight')):[emptySet()];
}
function draft(plan){const k=(plan.date||today())+'-'+plan.id;return data.drafts[k]||(data.drafts[k]=Object.fromEntries(plan.exercises.map(id=>[id,emptyExerciseSets(id)])))}
function rememberSessionPosition(id,index){
  const session=currentPlan();
  if(!session?.exercises.includes(id))return;
  session.ui??={};session.ui.currentExerciseId=id;session.ui.currentSetIndex=Math.max(0,index);
}
function sessionExerciseNode(id){return [...document.querySelectorAll('[data-workout-exercise]')].find(article=>article.dataset.workoutExercise===id)}
function sessionPosition(){
  const session=currentPlan();
  if(!session)return null;
  if(session.exercises.includes(session.ui?.currentExerciseId))return session.ui;
  // Older unfinished workouts have no position metadata. Keep every saved value,
  // and use the last nonempty series in exercise order as a starting point.
  const rows=draft(session);
  for(const id of session.exercises.slice().reverse()){
    const index=(rows[id]||[]).findLastIndex(setHasInput);
    if(index>=0)return {currentExerciseId:id,currentSetIndex:index};
  }
  return null;
}
function restoreSessionPosition(scroll=false){
  const session=currentPlan(),position=sessionPosition();
  if(!position?.currentExerciseId)return;
  const article=sessionExerciseNode(position.currentExerciseId);
  if(!article)return;
  const sets=article.querySelectorAll('.mixed-set'),index=Math.min(position.currentSetIndex||0,sets.length-1);
  markCurrentSet(sets[index]?.querySelector('input'));
  article.classList.add('current-exercise');
  if(scroll){
    const target=article.querySelector('.exercise-body').hidden?article:sets[index]||article;
    const reveal=()=>{if(view==='training'&&currentPlan()===session&&target.isConnected)target.scrollIntoView({block:'center',behavior:'instant'})};
    if(window.requestAnimationFrame)window.requestAnimationFrame(reveal);else reveal();
  }
}
function sessionSeriesProgress(rows){return `${rows.filter(row=>row.done&&validSet(row)).length} z ${rows.length} serii`}
function updateSessionProgress(id){
  const article=sessionExerciseNode(id);
  if(article)article.querySelector('.exercise-series-progress').textContent=sessionSeriesProgress(draft(currentPlan())[id]);
}
let seriesSaveTimer;
function renderSession(){
  const p=currentPlan(),d=draft(p);
  $('#content').innerHTML=pageTitle('Twój trening','Wyniki zapisują się automatycznie. Szare liczby w pustych polach to podpowiedzi z ostatniego treningu.','<button class="text-btn danger" id="session-discard">Odrzuć trening</button>')+`<div class="workout"><div class="workout-header"><div><h3>${esc(p.name)}</h3><p>${esc(p.date||today())} · ${p.exercises.length} ćwiczeń</p></div></div><div id="exercise-list"></div><div class="finish workout-finish-actions"><button class="secondary" id="add-to-workout" type="button">＋ Dodaj ćwiczenie</button><button class="primary" id="finish">Zakończ i zapisz trening</button></div></div>`;
  $('#exercise-list').innerHTML=p.exercises.map((id,i)=>{
    const ex=data.exercises.find(e=>e.id===id);d[id]??=emptyExerciseSets(id);
    const alternativeExercises=(p.alternatives?.[id]||[]).map(alt=>data.exercises.find(item=>item.id===alt)).filter(Boolean);
    const collapsed=Boolean(p.ui?.collapsedExercises?.[id]),previous=previousExerciseResult(id);
    return `<article class="exercise session-exercise" data-workout-exercise="${esc(id)}"><div class="exercise-top"><h3 class="exercise-heading"><button class="exercise-toggle" type="button" data-toggle-exercise="${esc(id)}" aria-expanded="${!collapsed}" aria-controls="session-exercise-${i}" aria-label="${collapsed?'Rozwiń':'Zwiń'} ćwiczenie: ${esc(ex.name)}"><span class="exercise-number">${String(i+1).padStart(2,'0')}</span><span class="exercise-heading-text"><span class="exercise-name">${esc(ex.name)}</span><span class="exercise-meta">${esc(ex.group)} · <span class="exercise-series-progress">${sessionSeriesProgress(d[id])}</span></span><span class="current-exercise-label">Ostatnio uzupełniane</span></span><span class="exercise-chevron" aria-hidden="true">⌄</span></button></h3><div class="exercise-tools"><button class="exercise-note-button ${(p.notes?.[id]||p.ratings?.[id])?'has-note':''}" type="button" data-exercise-note="${id}" aria-label="${p.notes?.[id]?'Edytuj':'Dodaj'} notatkę: ${esc(ex.name)}" title="${p.notes?.[id]?'Edytuj notatkę':'Dodaj notatkę'}">✎</button><button class="text-btn danger" data-remove="${id}" aria-label="Usuń ćwiczenie z treningu">×</button></div></div><div class="exercise-body" id="session-exercise-${i}" ${collapsed?'hidden':''}>${alternativeExercises.length?`<details class="workout-alternatives"><summary>Alternatywy <span>${alternativeExercises.length}</span></summary><ul>${alternativeExercises.map(alt=>`<li><b>${esc(alt.name)}</b><small>${exerciseGroup(alt)}</small></li>`).join('')}</ul></details>`:''}${previous?`<p class="previous-workout-hint">Podpowiedzi z ${esc(previous.date)} · ${previous.sets.length} serii</p>`:''}<div class="sets">${d[id].map((row,index)=>setEditor(row,id,index,ex.name)).join('')}</div><div class="series-actions"><button class="text-btn danger" data-delete-set="${id}" ${d[id].length?'':'disabled'}>− Usuń serię</button><button class="text-btn" data-add="${id}">＋ Dodaj serię</button></div></div></article>`;
  }).join('');
  bindSessionFields();
  document.querySelectorAll('[data-toggle-exercise]').forEach(button=>button.onclick=()=>{
    const id=button.dataset.toggleExercise,body=button.closest('.exercise').querySelector('.exercise-body'),collapsed=button.getAttribute('aria-expanded')==='true';
    p.ui??={};p.ui.collapsedExercises??={};p.ui.collapsedExercises[id]=collapsed;
    body.hidden=collapsed;button.setAttribute('aria-expanded',String(!collapsed));
    button.setAttribute('aria-label',`${collapsed?'Rozwiń':'Zwiń'} ćwiczenie: ${data.exercises.find(ex=>ex.id===id).name}`);save();
  });
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const id=b.dataset.add,last=d[id].at(-1);d[id].push(emptySet(last?.type||'reps',last?.loadMode||'weight'));rememberSessionPosition(id,d[id].length-1);save();updateSessionSets(id,b,d[id].length-1)});
  document.querySelectorAll('[data-delete-set]').forEach(b=>b.onclick=()=>{const id=b.dataset.deleteSet;d[id].pop();rememberSessionPosition(id,d[id].length-1);save();updateSessionSets(id,b,d[id].length-1)});
  document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{p.exercises=p.exercises.filter(id=>id!==b.dataset.remove);save();render()});
  document.querySelectorAll('[data-exercise-note]').forEach(button=>button.onclick=()=>editWorkoutNote(p,button.dataset.exerciseNote));
  $('#add-to-workout').onclick=()=>addToWorkout(p);$('#finish').onclick=()=>finish(p);
  restoreSessionPosition(true);
}
function bindSessionFields(){
  const d=draft(currentPlan());
  document.querySelectorAll('[data-field]').forEach(el=>{
    el.onfocus=()=>markCurrentSet(el);
    el.onkeydown=event=>{
      if(event.key!=='Enter')return;
      event.preventDefault();
      const next=el.dataset.field==='weight'?el.closest('.mixed-set')?.querySelector('[data-field="reps"]'):null;
      if(next)next.focus({preventScroll:true});else el.blur();
    };
    el.oninput=()=>{
      const row=d[el.dataset.ex][el.dataset.row];
      const raw=el.value.trim().replace(',','.');
      const number=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
      row[el.dataset.field]=raw===''?'':Number.isFinite(number)?number:el.value;
      if(el.dataset.field==='weight')el.setCustomValidity(raw===''||(Number.isFinite(number)&&number>=0&&number<=2000)?'':'Wpisz ciężar od 0 do 2000 kg, np. 1,25.');
      row.done=validSet(row);
      el.setAttribute('aria-invalid',String(el.value!==''&&!el.checkValidity()));
      rememberSessionPosition(el.dataset.ex,Number(el.dataset.row));markCurrentSet(el);updateSessionProgress(el.dataset.ex);
      // Persist immediately on this device; group rapid typing into one cloud save.
      try{localStorage.setItem(key,JSON.stringify(data))}catch{toast('Nie udało się zapisać danych na urządzeniu.')}
      clearTimeout(seriesSaveTimer);seriesSaveTimer=setTimeout(save,400);
    };
    el.onchange=()=>{if(el.value!==''&&!el.checkValidity())el.reportValidity()};
  });
  document.querySelectorAll('[data-series-type]').forEach(button=>button.onclick=()=>{const id=button.dataset.seriesEx,index=Number(button.dataset.row),row=d[id][index];row.type=button.dataset.seriesType;row.done=validSet(row);rememberSessionPosition(id,index);save();updateSessionSets(id,button,index)});
}
function markCurrentSet(input){
  document.querySelectorAll('.current-exercise,.current-set').forEach(node=>node.classList.remove('current-exercise','current-set'));
  input?.closest('.exercise')?.classList.add('current-exercise');
  input?.closest('.mixed-set')?.classList.add('current-set');
}
function updateSessionSets(id,button,index){
  const article=button.closest('.exercise'),sets=article.querySelector('.sets');
  const top=article.getBoundingClientRect().top;
  sets.innerHTML=draft(currentPlan())[id].map((row,i)=>setEditor(row,id,i,data.exercises.find(ex=>ex.id===id).name)).join('');
  article.querySelector('[data-delete-set]').disabled=!draft(currentPlan())[id].length;
  bindSessionFields();
  markCurrentSet((sets.children[index]||sets.lastElementChild)?.querySelector('input'));
  article.classList.add('current-exercise');updateSessionProgress(id);
  window.scrollBy({top:article.getBoundingClientRect().top-top,behavior:'instant'});
}

const exerciseRatings=[{id:'happy',label:'Zadowolony'},{id:'okay',label:'Średnio'},{id:'sad',label:'Niezadowolony'}];
function ratingHippo(mood){return `<svg viewBox="0 0 100 85" role="presentation" aria-hidden="true"><ellipse cx="25" cy="20" rx="12" ry="14" fill="#9683c5"/><ellipse cx="75" cy="20" rx="12" ry="14" fill="#9683c5"/><ellipse cx="25" cy="20" rx="6" ry="8" fill="#c5b5e3"/><ellipse cx="75" cy="20" rx="6" ry="8" fill="#c5b5e3"/><rect x="15" y="18" width="70" height="58" rx="29" fill="#aa97d4"/><ellipse cx="50" cy="57" rx="39" ry="24" fill="#c5b5e3"/><ellipse cx="34" cy="37" rx="3" ry="4" fill="#362d48"/><ellipse cx="66" cy="37" rx="3" ry="4" fill="#362d48"/><circle cx="25" cy="53" r="3" fill="#9683c5"/><circle cx="75" cy="53" r="3" fill="#9683c5"/><path d="${mood==='happy'?'M39 62 Q50 75 61 62':mood==='sad'?'M39 69 Q50 57 61 69':'M40 66 L60 66'}" fill="none" stroke="#5d487d" stroke-width="3" stroke-linecap="round"/>${mood==='sad'?'<path d="M29 29 L38 32 M62 32 L71 29" fill="none" stroke="#5d487d" stroke-width="2" stroke-linecap="round"/>':''}</svg>`}
function ratingBadge(value){const rating=exerciseRatings.find(item=>item.id===value);return rating?`<span class="hippo-rating-badge rating-${rating.id}" aria-label="Ocena: ${rating.label}">${ratingHippo(rating.id)}<span>${rating.label}</span></span>`:''}

function editWorkoutNote(session,exerciseId){
  const exercise=data.exercises.find(ex=>ex.id===exerciseId);
  modal(`<h2>Notatka do ćwiczenia</h2><p>${esc(exercise.name)}</p><form id="exercise-note-form"><fieldset class="exercise-rating-field"><legend>Jak poszło ćwiczenie?</legend><div class="exercise-rating-options">${exerciseRatings.map(rating=>`<label class="hippo-rating-option rating-${rating.id}"><input type="radio" name="rating" value="${rating.id}" ${session.ratings?.[exerciseId]===rating.id?'checked':''}><span>${ratingHippo(rating.id)}<b>${rating.label}</b></span></label>`).join('')}</div><button type="button" class="text-btn clear-exercise-rating" id="clear-exercise-rating">Bez oceny</button></fieldset><label for="exercise-note-text">Twój komentarz<textarea id="exercise-note-text" name="note" rows="5" maxlength="1000" placeholder="np. Ostatnia seria była trudna. Następnym razem spróbuję 2 kg więcej.">${esc(session.notes?.[exerciseId]||'')}</textarea></label><small class="note-help">Notatka dotyczy tego treningu. Znajdziesz ją później w historii i postępach.</small><div class="exercise-edit-actions"><button class="secondary" type="button" id="cancel-exercise-note">Anuluj</button><button class="primary">Zapisz</button></div></form>`);
  $('#clear-exercise-rating').onclick=()=>document.querySelectorAll('#exercise-note-form [name="rating"]').forEach(input=>input.checked=false);
  $('#cancel-exercise-note').onclick=()=>$('#modal').close();
  $('#exercise-note-form').onsubmit=event=>{event.preventDefault();const note=$('#exercise-note-text').value.trim();const rating=new FormData(event.target).get('rating');session.ratings??={};if(exerciseRatings.some(item=>item.id===rating))session.ratings[exerciseId]=rating;else delete session.ratings[exerciseId];session.notes??={};if(note)session.notes[exerciseId]=note;else delete session.notes[exerciseId];save();$('#modal').close();render();toast('Ocena i notatka zapisane.')};
}
function finish(p){
  const rows=draft(p);
  const unfinished=p.exercises.some(id=>(rows[id]||[]).some(r=>setHasInput(r)&&!validSet(r)));
  if(unfinished){toast('Uzupełnij czas lub kilogramy i powtórzenia w rozpoczętych seriach albo usuń niepotrzebną serię.');return}
  const exercises=p.exercises.map(id=>({id,name:data.exercises.find(e=>e.id===id).name,note:p.notes?.[id]||'',rating:p.ratings?.[id]||'',sets:(rows[id]||[]).filter(r=>r.done&&validSet(r)).map(r=>({...r}))})).filter(e=>e.sets.length);
  if(!exercises.length){toast('Uzupełnij przynajmniej jedną serię: czas lub kilogramy i powtórzenia.');return}
  clearTimeout(seriesSaveTimer);
  data.history.push({id:uid(),date:p.date||today(),name:p.name,exercises});
  delete data.drafts[(p.date||today())+'-'+p.id];delete data.activeSession;save();view='history';render();toast('Trening zapisany. Hipcio jest z Ciebie dumny! ♡');
}

$('#new-workout').onclick=()=>navigate('training');$('#start').onclick=()=>navigate('training');document.querySelector('.brand').onclick=e=>{e.preventDefault();navigate('home')};
const normalizeExerciseName=value=>String(value).toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ł','l').trim();
const bodyGroups=['Barki','Klatka piersiowa','Plecy','Ramiona','Brzuch','Pośladki','Nogi','Łydki','Inne'];
const exerciseCount=count=>count+' '+(count===1?'ćwiczenie':count%10>=2&&count%10<=4&&(count%100<12||count%100>14)?'ćwiczenia':'ćwiczeń');
const exerciseGroup=exercise=>{
  if(bodyGroups.includes(exercise.group)&&exercise.group!=='Inne')return exercise.group;
  const groups=[...new Set(data.exercises.filter(ex=>normalizeExerciseName(ex.name)===normalizeExerciseName(exercise.name)&&bodyGroups.includes(ex.group)&&ex.group!=='Inne').map(ex=>ex.group))];
  return groups.length===1?groups[0]:'Inne';
};
const existingExerciseByName=name=>data.exercises.filter(ex=>normalizeExerciseName(ex.name)===normalizeExerciseName(name)).sort((a,b)=>Number(b.group&&b.group!=='Inne')-Number(a.group&&a.group!=='Inne'))[0];
function groupTiles(selected='Inne'){return `<fieldset class="body-group-field"><legend>Partia ciała</legend><div class="body-group-grid">${bodyGroups.map(group=>`<label class="selection-tile ${group==='Inne'?'other-group':''}"><input type="radio" name="group" value="${esc(group)}" ${group===selected?'checked':''} required><span>${group}</span></label>`).join('')}</div></fieldset>`}
function exerciseFormMarkup(name='',group='Inne',quick=false){return `<label>Nazwa ćwiczenia<input name="name" required maxlength="100" value="${esc(name)}" placeholder="np. Hip thrust" autocomplete="off"></label>${quick?'':groupTiles(group)}`}
function newExercise(plan,suggestedName=''){
  modal(`<h2>Twoje nowe ćwiczenie</h2><form id="exercise-form">${exerciseFormMarkup(suggestedName,'Inne',Boolean(plan))}<button class="primary">${plan?'Dodaj do treningu':'Zapisz ćwiczenie'}</button></form>`);
  $('#exercise-form').onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')).trim();if(!name)return;const ex={id:uid(),name,group:plan?'Inne':form.get('group')||'Inne',weight:0};data.exercises.push(ex);if(plan)plan.exercises.push(ex.id);save();$('#modal').close();render()};
}
function editExercise(exercise,query=''){
  modal(`<h2>Edytuj ćwiczenie</h2><form id="edit-exercise-form">${exerciseFormMarkup(exercise.name,exerciseGroup(exercise))}<p id="edit-exercise-error" class="auth-error" role="alert"></p><div class="exercise-edit-actions"><button class="secondary" type="button" id="cancel-exercise-edit">Anuluj</button><button class="primary">Zapisz zmiany</button></div></form>`);
  $('#cancel-exercise-edit').onclick=()=>$('#modal').close();
  $('#edit-exercise-form').onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')).trim();if(!name){$('#edit-exercise-error').textContent='Wpisz nazwę ćwiczenia.';return}exercise.name=name;exercise.group=form.get('group')||'Inne';save();$('#modal').close();renderLibrary();$('#search').value=normalizeExerciseName(name).includes(normalizeExerciseName(query))?query:'';$('#search').oninput({target:$('#search')});toast('Zmiany w ćwiczeniu zapisane.')};
}
function renderLibrary(){
  $('#content').innerHTML=pageTitle('Biblioteka ćwiczeń','Ćwiczenia według partii ciała, od góry do dołu.','<button class="secondary" id="library-add">＋ Ćwiczenie</button>')+'<input class="search" id="search" type="search" placeholder="Szukaj ćwiczenia…" aria-label="Szukaj ćwiczenia"><p class="search-status">Podstawowe ćwiczenia są już dostępne. Możesz je edytować i dodawać własne. <a href="exercise-sources.html" target="_blank" rel="noopener">Źródło i licencja</a></p><div id="library-group-filter" class="library-group-filter"></div><div id="library"></div>';
  let selected='';
  const list=()=>{
    $('#library-group-filter').innerHTML=['',...bodyGroups].map(group=>`<button class="group-filter ${group===selected?'active':''}" type="button" data-filter-group="${esc(group)}" aria-pressed="${group===selected}">${group||'Wszystkie'}</button>`).join('');
    const query=normalizeExerciseName($('#search').value);let total=0;
    $('#library').innerHTML=bodyGroups.filter(group=>!selected||group===selected).map(group=>{const matches=data.exercises.filter(ex=>exerciseGroup(ex)===group&&normalizeExerciseName(ex.name).includes(query));total+=matches.length;return matches.length?`<section class="library-group"><h3>${group} <small>${matches.length}</small></h3><div class="library">${matches.map(ex=>`<article><h3>${esc(ex.name)}</h3><button class="text-btn" type="button" data-edit-exercise="${ex.id}" aria-label="Edytuj ćwiczenie: ${esc(ex.name)}">Edytuj</button></article>`).join('')}</div></section>`:''}).join('');
    if(!total)$('#library').innerHTML='<p class="empty">Brak ćwiczeń pasujących do wyszukiwania. Dodaj własne ćwiczenie.</p>';
    document.querySelectorAll('[data-filter-group]').forEach(button=>button.onclick=()=>{selected=button.dataset.filterGroup;list()});
    document.querySelectorAll('[data-edit-exercise]').forEach(button=>button.onclick=()=>editExercise(data.exercises.find(ex=>ex.id===button.dataset.editExercise),$('#search').value));
  };
  list();$('#search').oninput=list;$('#library-add').onclick=()=>newExercise(null,$('#search').value.trim());
}
function chooseExercise({excluded=[],onChoose,quick=false}){
  const dialog=$('#exercise-browser'),content=$('#exercise-browser-content');let selectedGroup=null,query='';
  $('#close-exercise-browser').onclick=()=>dialog.close();
  const eligible=()=>data.exercises.filter(ex=>!excluded.includes(ex.id)).filter(ex=>{
    const same=data.exercises.filter(item=>normalizeExerciseName(item.name)===normalizeExerciseName(ex.name));
    const canonical=same.find(item=>item.group&&item.group!=='Inne')||same[0];
    return ex.id===canonical.id;
  });
  const finishChoice=ex=>{dialog.close();onChoose(ex)};
  const draw=()=>{
    content.innerHTML=`<div class="exercise-browser-header"><p class="eyebrow">${selectedGroup?'KROK 2 · WYBIERZ ĆWICZENIE':'KROK 1 · WYBIERZ PARTIĘ CIAŁA'}</p><h2 id="exercise-browser-title">${selectedGroup||'Dodaj ćwiczenie'}</h2>${selectedGroup?'<button class="text-btn" id="browser-back">← Partie ciała</button>':'<p>Wybierz partię ciała lub wyszukaj ćwiczenie z całej biblioteki.</p>'}</div><label for="browser-search" class="exercise-search-label">Szukaj ćwiczenia</label><input id="browser-search" type="search" class="search" placeholder="Wpisz nazwę…" value="${esc(query)}" autocomplete="off"><div id="browser-results"></div><button class="secondary" id="browser-create">＋ Stwórz nowe ćwiczenie</button>`;
    if(selectedGroup)$('#browser-back').onclick=()=>{selectedGroup=null;query='';draw()};
    const results=()=>{
      const q=normalizeExerciseName(query);
      if(!selectedGroup&&!q){$('#browser-results').innerHTML=`<div class="body-group-grid browser-group-grid">${bodyGroups.map(group=>`<button class="body-group-button ${group==='Inne'?'other-group':''}" data-browse-group="${group}"><b>${group}</b><small>${exerciseCount(eligible().filter(ex=>exerciseGroup(ex)===group).length)}</small></button>`).join('')}</div>`;document.querySelectorAll('[data-browse-group]').forEach(button=>button.onclick=()=>{selectedGroup=button.dataset.browseGroup;draw()});return}
      const matches=eligible().filter(ex=>(!selectedGroup||exerciseGroup(ex)===selectedGroup)&&normalizeExerciseName(ex.name).includes(q));
      $('#browser-results').innerHTML=matches.length?`<div class="browser-exercise-list">${matches.map(ex=>`<button class="exercise-result" data-choose-exercise="${ex.id}"><span>${esc(ex.name)}<small>${exerciseGroup(ex)}</small></span><span aria-hidden="true">＋</span></button>`).join('')}</div>`:'<p class="notice">Brak pasujących ćwiczeń. Możesz utworzyć nowe poniżej.</p>';
      document.querySelectorAll('[data-choose-exercise]').forEach(button=>button.onclick=()=>finishChoice(data.exercises.find(ex=>ex.id===button.dataset.chooseExercise)));
    };
    $('#browser-search').oninput=event=>{query=event.target.value;results()};results();
    $('#browser-create').onclick=()=>{
      content.innerHTML=`<button class="text-btn" id="browser-cancel-create">← Wróć do wyboru ćwiczeń</button><h2 id="exercise-browser-title">Nowe ćwiczenie</h2><form id="browser-new-form">${exerciseFormMarkup(query,selectedGroup||'Inne',quick)}<button class="primary">Dodaj ćwiczenie</button></form>`;
      $('#browser-cancel-create').onclick=draw;
      $('#browser-new-form').onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')).trim();if(!name)return;const existing=existingExerciseByName(name);if(existing){if(excluded.some(id=>normalizeExerciseName(data.exercises.find(ex=>ex.id===id)?.name||'')===normalizeExerciseName(name))){toast('To ćwiczenie jest już dodane.');return}finishChoice(existing);return}const ex={id:uid(),name,group:quick?'Inne':form.get('group')||'Inne',weight:0};data.exercises.push(ex);save();finishChoice(ex)};
    };
  };
  draw();dialog.showModal();
}
function addToWorkout(plan){chooseExercise({excluded:plan.exercises,quick:true,onChoose:exercise=>{plan.exercises.push(exercise.id);save();render()}})}
function newWorkout(plan){
  if(!plan?.id)plan=null;
  const selected=[...(plan?.exercises||[])];
  const alternatives=Object.fromEntries(Object.entries(plan?.alternatives||{}).map(([id,items])=>[id,[...items]]));
  modal(`<h2>${plan?'Edytuj plan':'Twój nowy plan'}</h2><p>Nazwij trening, wybierz dzień i dodaj ćwiczenia.</p><form id="workout-form"><label>Nazwa planu<input name="name" required maxlength="80" value="${esc(plan?.name||'')}" placeholder="np. Trening A"></label><fieldset class="weekday-field"><legend>Dzień tygodnia</legend><div class="weekday-tiles">${days.map((name,index)=>`<label class="selection-tile"><input type="radio" name="day" value="${index}" ${plan?.day===index?'checked':''}><span aria-label="${name}" title="${name}">${['Pon','Wt','Śr','Czw','Pt','Sob','Nd'][index]}</span></label>`).join('')}</div><button type="button" class="secondary small-day-button" id="clear-plan-day" aria-pressed="${!Number.isInteger(plan?.day)}">Bez przypisanego dnia</button></fieldset><div class="plan-selected-heading"><b>Ćwiczenia w planie</b><span id="plan-selected-count"></span></div><p class="reorder-hint">Przeciągnij za uchwyt, aby zmienić kolejność. Klawiaturą użyj strzałek ↑ ↓.</p><div id="plan-selected-list"></div><button class="secondary" id="plan-pick-exercise" type="button">＋ Dodaj ćwiczenie</button><p class="auth-error" id="plan-error" role="alert"></p><button class="primary" type="submit">Zapisz plan</button></form>`);
  const list=()=>{
    $('#plan-selected-count').textContent=String(selected.length);
    $('#plan-selected-list').innerHTML=selected.length?selected.map((id,index)=>{const ex=data.exercises.find(item=>item.id===id);return `<div class="plan-selected-row" data-plan-exercise="${id}"><button class="drag-handle" type="button" data-drag-exercise="${id}" aria-label="Przenieś ćwiczenie: ${esc(ex.name)}" aria-pressed="false" title="Przeciągnij, aby zmienić kolejność">⠿</button><span class="exercise-number">${index+1}</span><div><b>${esc(ex.name)}</b><small>${exerciseGroup(ex)}</small><div class="plan-alternatives">${(alternatives[id]||[]).filter(alt=>data.exercises.some(item=>item.id===alt)).map(alt=>`<span class="plan-alternative-chip"><span>${esc(data.exercises.find(item=>item.id===alt).name)}</span><button type="button" data-remove-alternative="${alt}" data-main-exercise="${id}" aria-label="Usuń alternatywę: ${esc(data.exercises.find(item=>item.id===alt).name)}">×</button></span>`).join('')}<button class="text-btn add-alternative" type="button" data-add-alternative="${id}">＋ Alternatywa</button></div></div><button class="text-btn danger" type="button" data-unselect-exercise="${id}" aria-label="Usuń z planu: ${esc(ex.name)}">×</button></div>`}).join(''):'<p class="notice">Dodaj pierwsze ćwiczenie do swojego planu.</p>';
    document.querySelectorAll('[data-add-alternative]').forEach(button=>button.onclick=()=>{const id=button.dataset.addAlternative;chooseExercise({excluded:[id,...(alternatives[id]||[])],onChoose:ex=>{alternatives[id]??=[];alternatives[id].push(ex.id);list()}})});
    document.querySelectorAll('[data-remove-alternative]').forEach(button=>button.onclick=()=>{const id=button.dataset.mainExercise;alternatives[id]=alternatives[id].filter(alt=>alt!==button.dataset.removeAlternative);list()});
    bindPlanReorder($('#plan-selected-list'),ids=>{selected.splice(0,selected.length,...ids);list()});
    document.querySelectorAll('[data-unselect-exercise]').forEach(button=>button.onclick=()=>{selected.splice(selected.indexOf(button.dataset.unselectExercise),1);list()});
  };
  list();
  $('#clear-plan-day').onclick=()=>{document.querySelectorAll('#workout-form [name="day"]').forEach(input=>input.checked=false);$('#clear-plan-day').setAttribute('aria-pressed','true')};
  document.querySelectorAll('#workout-form [name="day"]').forEach(input=>input.onchange=()=>$('#clear-plan-day').setAttribute('aria-pressed','false'));
  $('#plan-pick-exercise').onclick=()=>chooseExercise({excluded:selected,onChoose:ex=>{selected.push(ex.id);$('#plan-error').textContent='';list()}});
  $('#workout-form').onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),name=String(form.get('name')).trim();if(!name||!selected.length){$('#plan-error').textContent='Wpisz nazwę i dodaj przynajmniej jedno ćwiczenie.';return}const values={name,day:form.has('day')?Number(form.get('day')):null,exercises:[...selected],alternatives:Object.fromEntries(selected.map(id=>[id,[...new Set(alternatives[id]||[])].filter(alt=>alt!==id&&data.exercises.some(ex=>ex.id===alt))]).filter(([,items])=>items.length))};if(plan)Object.assign(plan,values);else data.plans.push({id:uid(),...values});save();$('#modal').close();navigate('plan');toast('Plan zapisany.')};
}

$('#account').onclick=showAccount;
function showAccount(){if(user){modal(`<h2>Twoje konto</h2><p>${esc(user.email)}</p><p class="notice">Twoje treningi są zapisywane na koncie Firebase.</p><button class="secondary" id="logout">Wyloguj</button>`);$('#logout').onclick=()=>fb.signOut(fb.auth).then(()=>$('#modal').close());return}if(!fb){modal('<h2>Twój trening, Twoje konto</h2><p>Na razie korzystasz z wersji lokalnej. Treningi zapisują się w tej przeglądarce.</p><p class="notice">Logowanie będzie dostępne po podłączeniu Firebase. Instrukcja znajduje się w pliku FIREBASE.md w projekcie. Hasła nie są zbierane w trybie lokalnym.</p>');return}showAuthForm({ modal, firebase: fb, onSuccess: () => { $('#modal').close(); toast('Miło Cię widzieć w Hippo Lift! ♡'); } });}

const destinations = [
  ['training','◈','Trening','Wybierz plan lub ćwicz spontanicznie.'],
  ['plan','▦','Plany treningowe','Ułóż trening dopasowany do siebie.'],
  ['exercises','⌁','Dodaj własne ćwiczenia','Buduj swoją bibliotekę ćwiczeń.'],
  ['history','◷','Historia treningów','Wróć do swoich wykonanych serii.'],
  ['progress','↗','Postępy','Zobacz, jak rośnie Twoja siła.']
];
function navigate(next){view=next;render();if(next!=='training'||!sessionPosition())window.scrollTo?.({top:0,behavior:'smooth'})}
function pageTitle(title,description,action=''){return `<div class="section-title"><div><h2>${title}</h2><p>${description}</p></div>${action}</div>`}
function renderHome(){
  $('#content').innerHTML=pageTitle('Twój tydzień','Znajdź swój rytm. Miejsce na odpoczynek też jest w planie.','<button class="text-btn" id="edit-plan">Edytuj plany ↗</button>')+week()+`<p class="mobile-week-legend"><span></span> Zaplanowany trening</p><div id="day-summary" class="day-summary"></div>`+pageTitle('Co dziś robimy?','Wszystko, czego potrzebujesz do swojego treningu.')+`<div class="destination-grid">${destinations.map(([v,i,t,d])=>`<button class="destination-card" data-go="${v}"><span class="destination-icon">${i}</span><h3>${t}</h3><p>${d}</p><span class="destination-arrow">↗</span></button>`).join('')}</div>`;
  $('#edit-plan').onclick=()=>navigate('plan');
  const summary=()=>{const plans=data.plans.filter(p=>p.day===day);$('#day-summary').innerHTML=`<div><b>${days[day]}</b><p>${plans.length?plans.map(p=>esc(p.name)).join(' · '):'Dzień na odpoczynek. Możesz też zrobić trening spontaniczny.'}</p></div><button class="text-btn" id="day-training">Przejdź do treningu →</button>`;$('#day-training').onclick=()=>navigate('training')};
  document.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{day=Number(b.dataset.day);renderHome()});
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));summary();
}
function beginSession(plan){
  if(data.activeSession){navigate('training');toast('Masz już rozpoczęty trening. Dokończ go lub odrzuć.');return}
  data.activeSession={id:uid(),date:today(),name:plan?.name||'Trening spontaniczny',exercises:[...(plan?.exercises||[])],sourcePlanId:plan?.id||null,alternatives:JSON.parse(JSON.stringify(plan?.alternatives||{}))};
  draft(data.activeSession);save();navigate('training');
}
function renderTraining(){
  if(data.activeSession){renderSession();$('#session-discard').onclick=()=>{modal('<h2>Odrzucić rozpoczęty trening?</h2><p>Usuniemy tylko bieżące, niezapisane serie. Plan i historia pozostaną.</p><button class="primary" id="discard-confirm">Odrzuć trening</button>');$('#discard-confirm').onclick=()=>{delete data.drafts[data.activeSession.date+'-'+data.activeSession.id];delete data.activeSession;save();$('#modal').close();render()}};return}
  const availablePlans=data.plans.filter(p=>p.exercises.length);
  $('#content').innerHTML=pageTitle('Zacznij swój trening','Masz plan czy dziś idziesz za energią? Wybierz swoją drogę.')+`<div class="training-options"><article class="workout choice-note"><h3>Trening według planu</h3><p>Wybierz zapisany plan. Ciężar i powtórzenia wpiszesz podczas treningu.</p>${availablePlans.length?`<form id="start-plan-form" class="plan-choice-form"><label for="training-plan">Wybierz plan<select id="training-plan" name="plan" required>${availablePlans.map(p=>`<option value="${p.id}">${esc(p.name)} · ${Number.isInteger(p.day)?days[p.day]:'Bez przypisanego dnia'}</option>`).join('')}</select></label><button class="primary" type="submit">Rozpocznij z planem ↗</button></form>`:'<p class="notice">Nie masz jeszcze planu z ćwiczeniami. Stwórz go w sekcji „Twoje plany” poniżej.</p>'}</article><article class="spontaneous-card"><span class="pill">TWÓJ RYTM</span><h2>Trening na spontanie</h2><p>Zacznij od pustej listy i dodawaj ćwiczenia na bieżąco.</p><button class="primary" id="spontaneous">Rozpocznij bez planu ↗</button></article></div>`+pageTitle('Twoje plany','Wybierz plan na dzisiejszy trening.','<button class="secondary" id="create-plan">＋ Stwórz plan</button>')+`<div class="plan-grid">${data.plans.map(p=>`<article class="plan-card"><div><small>${Number.isInteger(p.day)?days[p.day]:'Bez przypisanego dnia'}</small><h3>${esc(p.name)}</h3><small>${p.exercises.length} ćwiczeń</small></div><button class="secondary" data-begin="${p.id}" ${p.exercises.length?'':'disabled'}>Rozpocznij →</button></article>`).join('')||'<div class="workout empty">Nie masz jeszcze planu. Możesz zacząć spontanicznie lub stworzyć pierwszy plan.</div>'}</div>`;
  $('#spontaneous').onclick=()=>beginSession();$('#create-plan').onclick=newWorkout;
  if(availablePlans.length)$('#start-plan-form').onsubmit=e=>{e.preventDefault();const selected=data.plans.find(p=>p.id===$('#training-plan').value);if(selected?.exercises.length)beginSession(selected)};
  document.querySelectorAll('[data-begin]').forEach(b=>b.onclick=()=>beginSession(data.plans.find(p=>p.id===b.dataset.begin)));
}
function renderPlan(){
  $('#content').innerHTML=pageTitle('Plany treningowe','Twoje szablony treningów. Edytuj je i wracaj do nich, kiedy chcesz.','<button class="secondary" id="plan-add">＋ Dodaj plan</button>')+`<div class="plan-grid">${data.plans.map(p=>`<article class="plan-card"><div><small>${Number.isInteger(p.day)?days[p.day]:'Bez przypisanego dnia'}</small><h3>${esc(p.name)}</h3><p class="plan-exercises">${p.exercises.map(id=>esc(data.exercises.find(e=>e.id===id)?.name||'Ćwiczenie')).join(' · ')||'Brak ćwiczeń — edytuj plan, aby je dodać.'}</p></div><div class="plan-actions"><button class="text-btn" data-edit="${p.id}">Edytuj</button><button class="text-btn danger" data-delete="${p.id}">Usuń</button></div></article>`).join('')||'<div class="workout empty"><h3>Twój pierwszy plan czeka</h3><p>Dodaj nazwę, wybierz ćwiczenia i zapisz swój trening.</p></div>'}</div>`;
  $('#plan-add').onclick=()=>newWorkout();document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>newWorkout(data.plans.find(p=>p.id===b.dataset.edit)));
  document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{modal('<h2>Usunąć plan?</h2><p>Historia i rozpoczęty trening zostaną zachowane.</p><button class="primary" id="confirm-delete">Usuń plan</button>');$('#confirm-delete').onclick=()=>{data.plans=data.plans.filter(p=>p.id!==b.dataset.delete);save();$('#modal').close();render()}});
}
let progressExerciseFilter='';
const historyExerciseKey=exercise=>exercise.id||'name:'+normalizeExerciseName(exercise.name);
function filteredHistory(history,filter=''){
  return history.map((entry,index)=>({...entry,historyIndex:index,exercises:entry.exercises.filter(ex=>!filter||historyExerciseKey(ex)===filter)})).filter(entry=>entry.exercises.length).sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.historyIndex-a.historyIndex);
}
function renderHistory(){
  const number=value=>Number(value).toLocaleString('pl-PL');
  const dateLabel=value=>{const parsed=new Date(value+'T12:00:00');return Number.isNaN(parsed.getTime())?value:new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',year:'numeric'}).format(parsed)};
  $('#content').innerHTML=pageTitle('Historia treningów','Twoje wykonane treningi i zapisane serie.','<button class="text-btn" id="history-import">Importuj treningi ↑</button><button class="text-btn" id="export">Pobierz dane ↓</button>')+`<div class="workout-history-list">${data.history.length?filteredHistory(data.history).map(h=>`<article class="history workout-history"><div class="history-heading"><div><time datetime="${esc(h.date)}">${esc(dateLabel(h.date))}</time><h3>${esc(h.name)}</h3></div><span class="history-complete">Ukończony</span></div><dl class="history-metrics"><div><dt>Ćwiczenia</dt><dd>${h.exercises.length}</dd></div><div><dt>Serie</dt><dd>${h.exercises.reduce((s,e)=>s+e.sets.length,0)}</dd></div><div><dt>Objętość <span title="Suma ciężaru × powtórzenia ze wszystkich serii">(kg)</span></dt><dd>${number(volume(h))}</dd></div></dl><details class="history-details"><summary><span class="history-show-label">Pokaż szczegóły treningu</span><span class="history-hide-label">Zwiń szczegóły</span><span class="history-chevron" aria-hidden="true">⌄</span></summary><div class="history-exercises">${h.exercises.map((e,index)=>`<section class="history-exercise"><div class="history-exercise-heading"><span class="exercise-number">${String(index+1).padStart(2,'0')}</span><h4>${esc(e.name)}</h4></div><table class="history-sets"><caption class="visually-hidden">Serie: ${esc(e.name)}</caption><thead><tr><th scope="col">Seria</th><th scope="col">Rodzaj</th><th scope="col">Wynik</th></tr></thead><tbody>${e.sets.map((row,i)=>`<tr><th scope="row">${i+1}</th><td>${setKind(row)==='time'?'Czas':setKind(row)==='assistance'?'Wspomaganie':'Powtórzenia'}</td><td>${setResult(row)}</td></tr>`).join('')}</tbody></table>${e.note||e.rating?`<div class="history-exercise-note">${ratingBadge(e.rating)}${e.note?`<b>Notatka</b><p>${esc(e.note)}</p>`:''}</div>`:''}<button type="button" class="text-btn history-progress-link" data-progress-exercise="${esc(historyExerciseKey(e))}">Zobacz postępy →</button></section>`).join('')}</div></details></article>`).join(''):'<div class="workout empty"><h3>Zapisz swój pierwszy trening</h3><p>Po zakończeniu treningu znajdziesz tutaj jego szczegóły.</p><button class="secondary" id="history-start">Przejdź do treningu →</button></div>'}</div>`;
  $('#history-import').onclick=()=>openHistoryImport({getData:()=>data,save:next=>{try{localStorage.setItem(key,JSON.stringify(next))}catch{return false}data=next;save();return true},render,toast,esc,uid,groups:bodyGroups});
  if($('#history-start'))$('#history-start').onclick=()=>navigate('training');$('#export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='hippo-lift-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  document.querySelectorAll('[data-progress-exercise]').forEach(button=>button.onclick=()=>{progressExerciseFilter=button.dataset.progressExercise;navigate('progress')});
}
function progressComparison(entries,name){
  const count=Math.max(1,...entries.map(entry=>entry.exercises.reduce((sum,ex)=>sum+ex.sets.length,0)));
  const number=value=>Number(value).toLocaleString('pl-PL');
  const date=value=>{const parsed=new Date(value+'T12:00:00');return Number.isNaN(parsed.getTime())?value:new Intl.DateTimeFormat('pl-PL',{day:'2-digit',month:'2-digit',year:'numeric'}).format(parsed)};
  return `<section class="progress-comparison"><div class="comparison-heading"><div class="comparison-title-row"><span class="comparison-title-icon" aria-hidden="true">↗</span><div><span class="comparison-eyebrow">TWOJE POSTĘPY</span><h3>${esc(name)}</h3></div><span class="comparison-count">${entries.length} ${entries.length===1?'trening':entries.length%10>=2&&entries.length%10<=4&&(entries.length%100<12||entries.length%100>14)?'treningi':'treningów'}</span></div><p>W komórkach: <b>kg × powtórzenia</b> lub <b>czas w sekundach</b>. Wspomaganie jest opisane osobno. Najnowszy trening na górze.</p></div><p class="comparison-scroll-hint">Przesuń tabelę w bok, aby zobaczyć dalsze serie →</p><div class="comparison-scroll" role="region" aria-label="Porównanie serii: ${esc(name)}" tabindex="0"><table class="comparison-table"><caption class="visually-hidden">${esc(name)} — porównanie wszystkich serii według dat treningów, od najnowszego. Ciężar w kilogramach i liczba powtórzeń.</caption><thead><tr><th scope="col">Trening</th>${Array.from({length:count},(_,i)=>`<th scope="col">Seria ${i+1}</th>`).join('')}<th scope="col" class="comparison-note-heading">Ocena i notatka</th></tr></thead><tbody>${entries.map((entry,index)=>{const sets=entry.exercises.flatMap(ex=>ex.sets);return `<tr class="${index===0?'latest-comparison':''}"><th scope="row"><time datetime="${esc(entry.date)}">${esc(date(entry.date))}</time>${index===0?'<span class="comparison-latest">Najnowszy</span>':''}<small title="${esc(entry.name)}">${esc(entry.name)}</small></th>${Array.from({length:count},(_,i)=>{const set=sets[i];return set?`<td><span class="comparison-set mixed-result">${setResult(set)}</span></td>`:'<td class="comparison-missing"><span aria-label="Brak serii">—</span></td>'}).join('')}<td class="comparison-note">${entry.exercises.map(ex=>ratingBadge(ex.rating)).join('')}${entry.exercises.some(ex=>ex.note)?esc(entry.exercises.map(ex=>ex.note||'').filter(Boolean).join('\n')):entry.exercises.some(ex=>ex.rating)?'':'<span class="note-empty">—</span>'}</td></tr>`}).join('')}</tbody></table></div></section>`;
}

function exerciseChartPoints(entries){return entries.slice(0,12).reverse().map(entry=>({date:entry.date,name:entry.name,weight:Math.max(0,...entry.exercises.flatMap(ex=>ex.sets.map(set=>Number(set.weight)))),volume:volume(entry),sets:entry.exercises.reduce((sum,ex)=>sum+ex.sets.length,0),reps:entry.exercises.reduce((sum,ex)=>sum+ex.sets.reduce((total,set)=>total+Number(set.reps),0),0)}))}
function loadProgressCharts(entries,name){
  if(!entries.length)return '';
  const points=exerciseChartPoints(entries),number=value=>Number(value).toLocaleString('pl-PL',{maximumFractionDigits:1});
  const shortDate=value=>{const date=new Date(value+'T12:00:00');return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat('pl-PL',{day:'2-digit',month:'2-digit'}).format(date)};
  const chart=(metric,title,description)=>{
    const values=points.map(point=>point[metric]),first=values[0],last=values.at(-1),delta=last-first;
    const direction=points.length<2?'neutral':delta>0?'up':delta<0?'down':'neutral';
    const label=points.length<2?'Pierwszy zapis — czekamy na kolejny trening':`${delta>0?'↑':delta<0?'↓':'→'} ${delta>0?'+':''}${number(delta)} kg · ${delta===0?'bez zmiany':'ostatni vs pierwszy na wykresie'}`;
    const ceiling=Math.max(1,Math.ceil(Math.max(...values)*1.15/(metric==='weight'?5:50))*(metric==='weight'?5:50));
    const left=48,right=338,top=20,bottom=160;
    const x=index=>points.length===1?(left+right)/2:left+index*(right-left)/(points.length-1),y=value=>bottom-(value/ceiling)*(bottom-top);
    const line=points.map((point,index)=>`${x(index)},${y(point[metric])}`).join(' ');
    const ticks=[0,.5,1].map(ratio=>{const value=ceiling*ratio,position=y(value);return `<line x1="${left}" x2="${right}" y1="${position}" y2="${position}" class="chart-grid"/><text x="${left-8}" y="${position+4}" text-anchor="end" class="chart-axis">${number(value)}</text>`}).join('');
    const marks=points.map((point,index)=>{const label=`${point.date} · ${point.name}: ${number(point[metric])} kg`;return metric==='volume'?`<rect x="${x(index)-Math.min(12,95/points.length)}" y="${y(point[metric])}" width="${Math.min(24,190/points.length)}" height="${Math.max(1,bottom-y(point[metric]))}" rx="4" class="chart-bar"><title>${esc(label)}</title></rect>`:`<circle cx="${x(index)}" cy="${y(point[metric])}" r="4" class="chart-dot"><title>${esc(label)}</title></circle>`}).join('');
    const dates=[...new Set([0,Math.floor((points.length-1)/2),points.length-1])].map(index=>`<text x="${x(index)}" y="185" text-anchor="middle" class="chart-axis">${esc(shortDate(points[index].date))}</text>`).join('');
    return `<article class="progress-chart-card"><div class="chart-title"><h3>${title}</h3><span>kg</span></div><p class="chart-description">${description}</p><div class="chart-trend trend-${direction}">${label}</div><svg class="progress-chart" viewBox="0 0 360 200" role="img" aria-label="${esc(title)}: ${esc(name)}. ${esc(label)}. Dokładne dane w tabeli poniżej.">${ticks}${metric==='weight'?`<polygon points="${x(0)},${bottom} ${line} ${x(points.length-1)},${bottom}" class="chart-area"/><polyline points="${line}" class="chart-line"/>`:''}${marks}${dates}<text x="${left}" y="10" class="chart-axis">kg</text></svg><div class="chart-endpoints"><span>Pierwszy: <b>${number(first)} kg</b></span><span>Ostatni: <b>${number(last)} kg</b></span></div></article>`;
  };
  return `<section class="exercise-charts"><div class="section-title"><div><h2>Jak zmieniają się wyniki?</h2><p>${esc(name)} · ${entries.length>12?'Ostatnie 12 treningów':'Wszystkie zapisane treningi'} · od najstarszego do najnowszego.</p></div></div>${points.length<2?'<p class="notice">Masz jeden zapis. Po kolejnym treningu wykres pokaże zmianę wyników.</p>':''}<div class="progress-chart-grid">${chart('weight','Największy ciężar','Najcięższa zapisana seria w danym treningu.')}${chart('volume','Łączna objętość','Suma ciężaru × powtórzenia ze wszystkich serii ćwiczenia.')}</div><p class="chart-context">Większy ciężar przy podobnej liczbie powtórzeń może wskazywać na progres. Objętość może rosnąć także przez większą liczbę serii lub powtórzeń. Porównuj wykresy z tabelą serii i swoimi notatkami — lżejszy trening nie musi oznaczać spadku formy. Przy ćwiczeniach bez dodatkowego ciężaru obserwuj przede wszystkim powtórzenia w tabeli.</p><details class="chart-data"><summary>Dokładne wyniki wykresów</summary><div class="chart-data-scroll"><table><caption class="visually-hidden">Dane wykresów: ${esc(name)}</caption><thead><tr><th>Data</th><th>Ciężar maks.</th><th>Objętość</th><th>Serie</th><th>Powtórzenia łącznie</th></tr></thead><tbody>${points.map(point=>`<tr><th scope="row">${esc(point.date)}<small>${esc(point.name)}</small></th><td>${number(point.weight)} kg</td><td>${number(point.volume)} kg</td><td>${point.sets}</td><td>${point.reps}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}

function setKind(row){return row.type==='time'?'time':row.loadMode==='assistance'?'assistance':'reps'}
function setResult(row){const n=value=>Number(value).toLocaleString('pl-PL');return setKind(row)==='time'?`<strong>${n(row.seconds)}</strong> sek.`:`<strong>${n(row.weight)}</strong> kg${setKind(row)==='assistance'?' wspomagania':''} × <strong>${n(row.reps)}</strong> powt.`}
function setHasInput(row){return setKind(row)==='time'?row.seconds!==''&&row.seconds!=null:row.weight!==''||row.reps!==''}
function setEditor(row,id,index,name){
  const timed=setKind(row)==='time',previous=previousExerciseResult(id)?.sets[index];
  const hint=field=>previous&&setKind(previous)===setKind(row)&&previous[field]!==''&&previous[field]!=null&&Number.isFinite(Number(previous[field]))?Number(previous[field]).toLocaleString('pl-PL',{useGrouping:false,maximumFractionDigits:10}):'—';
  return `<div class="mixed-set"><div class="mixed-set-top"><span>Seria ${index+1}</span><div class="series-type-switch" role="group" aria-label="Typ serii ${index+1}: ${esc(name)}"><button type="button" data-series-type="reps" data-series-ex="${id}" data-row="${index}" aria-pressed="${!timed}">Powtórzenia</button><button type="button" data-series-type="time" data-series-ex="${id}" data-row="${index}" aria-pressed="${timed}">Czas</button></div></div><div class="mixed-fields ${timed?'timed':''}">${timed?`<label>Czas (sek.)<input type="number" inputmode="numeric" min="1" max="86400" step="1" value="${esc(row.seconds??'')}" placeholder="${hint('seconds')}" data-ex="${id}" data-row="${index}" data-field="seconds" enterkeyhint="done" autocomplete="off" aria-label="Czas serii ${index+1}: ${esc(name)}"></label>`:`<label>${row.loadMode==='assistance'?'Wspomaganie (kg)':'Ciężar (kg)'}<input type="text" inputmode="decimal" value="${esc(row.weight)}" placeholder="${hint('weight')}" data-ex="${id}" data-row="${index}" data-field="weight" enterkeyhint="done" autocomplete="off" aria-label="${row.loadMode==='assistance'?'Wspomaganie':'Ciężar'} serii ${index+1}: ${esc(name)}"></label><label>Powtórzenia<input type="number" inputmode="numeric" min="1" max="1000" step="1" value="${esc(row.reps)}" placeholder="${hint('reps')}" data-ex="${id}" data-row="${index}" data-field="reps" enterkeyhint="done" autocomplete="off" aria-label="Powtórzenia serii ${index+1}: ${esc(name)}"></label>`}</div></div>`;
}
function mixedMetricChart(entries,name,title,unit,extract,lowerBetter=false){
 const points=entries.slice(0,12).reverse().map(entry=>({date:entry.date,value:extract(entry.exercises.flatMap(ex=>ex.sets))})).filter(point=>point.value!==null);
 if(!points.length)return '';
 const max=Math.max(1,...points.map(point=>point.value))*1.15,n=value=>Number(value).toLocaleString('pl-PL',{maximumFractionDigits:1}),x=i=>points.length===1?190:48+i*280/(points.length-1),y=value=>155-value/max*125;
 const delta=points.at(-1).value-points[0].value,improved=lowerBetter?delta<0:delta>0;
 return `<article class="progress-chart-card"><h3>${title}</h3><p class="chart-description">${esc(name)} · ${lowerBetter?'mniej wspomagania = mniej pomocy maszyny':'porównuj serie o podobnym sposobie wykonania'}</p><span class="chart-trend ${delta===0?'':improved?'trend-up':'trend-down'}">${points.length<2?'Pierwszy zapis':`${delta>0?'+':''}${n(delta)} ${unit} · ostatni vs pierwszy`}</span><svg viewBox="0 0 360 190" class="progress-chart" role="img" aria-label="${esc(title)}. Dokładne wyniki poniżej.">${[0,.5,1].map(f=>`<line x1="48" x2="328" y1="${y(max*f)}" y2="${y(max*f)}" class="chart-grid"/><text x="40" y="${y(max*f)+4}" text-anchor="end" class="chart-axis">${n(max*f)}</text>`).join('')}<polyline points="${points.map((point,i)=>`${x(i)},${y(point.value)}`).join(' ')}" class="chart-line"/>${points.map((point,i)=>`<circle cx="${x(i)}" cy="${y(point.value)}" r="4" class="chart-dot"><title>${point.date}: ${n(point.value)} ${unit}</title></circle>`).join('')}<text x="48" y="181" class="chart-axis">${points[0].date}</text><text x="328" y="181" text-anchor="end" class="chart-axis">${points.at(-1).date}</text></svg><details class="chart-data"><summary>Wyniki (${unit})</summary>${points.map(point=>`<div class="volume-row"><span>${point.date}</span><b>${n(point.value)} ${unit}</b></div>`).join('')}</details></article>`;
}
function progressCharts(entries,name){
 const modeEntries=mode=>entries.map(entry=>({...entry,exercises:entry.exercises.map(ex=>({...ex,sets:ex.sets.filter(row=>setKind(row)===mode)})).filter(ex=>ex.sets.length)})).filter(entry=>entry.exercises.length);
 const weights=modeEntries('reps'),times=modeEntries('time'),assisted=modeEntries('assistance');
 return (weights.length?loadProgressCharts(weights,name):'')+((times.length||assisted.length)?`<section class="exercise-charts"><div class="section-title"><div><h2>Czas i wspomaganie</h2><p>Ostatnie 12 wykonań danego typu. Sekundy i wspomaganie są porównywane oddzielnie.</p></div></div><div class="progress-chart-grid">${times.length?mixedMetricChart(times,name,'Najdłuższy zwis / seria','sek.',sets=>Math.max(...sets.map(row=>Number(row.seconds)) ))+mixedMetricChart(times,name,'Łączny czas','sek.',sets=>sets.reduce((sum,row)=>sum+Number(row.seconds),0)):''}${assisted.length?mixedMetricChart(assisted,name,'Najmniejsze wspomaganie','kg',sets=>Math.min(...sets.map(row=>Number(row.weight))),true)+mixedMetricChart(assisted,name,'Powtórzenia ze wspomaganiem','powt.',sets=>sets.reduce((sum,row)=>sum+Number(row.reps),0)):''}</div><p class="chart-context">Mniejsze wspomaganie oznacza mniej pomocy, ale porównuj je z liczbą powtórzeń. Więcej czasu lub powtórzeń nie zawsze oznacza większą siłę. Nie sumujemy sekund ani kilogramów wspomagania z objętością obciążenia.</p></section>`:'');
}

function renderProgress(){
  const options=new Map();data.history.forEach(h=>h.exercises.forEach(ex=>options.set(historyExerciseKey(ex),data.exercises.find(item=>item.id===ex.id)?.name||ex.name)));
  if(!options.has(progressExerciseFilter))progressExerciseFilter=options.keys().next().value||'';
  const number=value=>Number(value).toLocaleString('pl-PL');
  const dateLabel=value=>{const date=new Date(value+'T12:00:00');return Number.isNaN(date.getTime())?value:new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'long',year:'numeric'}).format(date)};
  const selectedName=options.get(progressExerciseFilter),entries=progressExerciseFilter?filteredHistory(data.history,progressExerciseFilter):[];
  const maxWeight=entry=>Math.max(0,...entry.exercises.flatMap(ex=>ex.sets.map(row=>Number(row.weight))));
  const best=entries.length?Math.max(...entries.map(maxWeight)):0;
  $('#content').innerHTML=pageTitle('Postępy','Wybierz ćwiczenie i porównaj serie z kolejnych treningów.')+(options.size?`<div class="history-filter"><label for="progress-search">Szukaj ćwiczenia w swojej historii</label><input class="search" type="search" id="progress-search" placeholder="Wpisz nazwę ćwiczenia…" autocomplete="off"><label for="progress-exercise">Ćwiczenie</label><select id="progress-exercise">${[...options.entries()].sort((a,b)=>a[1].localeCompare(b[1],'pl')).map(([id,name])=>`<option value="${esc(id)}" ${id===progressExerciseFilter?'selected':''}>${esc(name)}</option>`).join('')}</select><p id="progress-filter-status" role="status">Wyniki od najnowszego treningu. Wszystkie dane dotyczą tylko wybranego ćwiczenia.</p></div>${progressComparison(entries,selectedName)}${progressCharts(entries,selectedName)}`:'<div class="workout empty"><h3>Twój pierwszy trening to początek postępów</h3><p>Po zapisaniu treningu wybierzesz tutaj ćwiczenie i zobaczysz wszystkie jego serie.</p><button class="secondary" id="progress-start">Rozpocznij trening →</button></div>');
  if($('#progress-start'))$('#progress-start').onclick=()=>navigate('training');
  if($('#progress-exercise')){
    $('#progress-exercise').onchange=event=>{if(event.target.value){progressExerciseFilter=event.target.value;renderProgress()}};
    $('#progress-search').oninput=event=>{const query=normalizeExerciseName(event.target.value),matching=[...options.entries()].filter(([,name])=>normalizeExerciseName(name).includes(query)).sort((a,b)=>a[1].localeCompare(b[1],'pl'));if(matching.length===1&&matching[0][0]!==progressExerciseFilter){progressExerciseFilter=matching[0][0];renderProgress();$('#progress-search').value=event.target.value;$('#progress-search').focus();return}$('#progress-exercise').innerHTML=(matching.some(([id])=>id===progressExerciseFilter)?'':'<option value="">Wybierz ćwiczenie…</option>')+matching.map(([id,name])=>`<option value="${esc(id)}" ${id===progressExerciseFilter?'selected':''}>${esc(name)}</option>`).join('')||'<option value="">Brak wyników</option>';$('#progress-exercise').disabled=!matching.length;$('#progress-filter-status').textContent=matching.length?'Wybierz ćwiczenie z listy, aby wyświetlić jego serie.':'Brak wyników. Wyświetlone poniżej dane nadal dotyczą: '+selectedName};
  }
}

render();
async function initFirebase(){if(!window.firebaseConfig)return;try{const [app,auth,db]=await Promise.all([import('https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js'),import('https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js')]);const instance=app.initializeApp(window.firebaseConfig);fb={...auth,...db,auth:auth.getAuth(instance),db:db.getFirestore(instance)};auth.onAuthStateChanged(fb.auth,async u=>{user=u;cloudReady=false;key=u?'sb-user-'+u.uid:'sb-local-v1';if(u){$('#save-state').textContent='● Wczytywanie konta…';try{const snapshot=await db.getDoc(db.doc(fb.db,'users',u.uid));data=snapshot.exists()?snapshot.data().data:initial();cloudReady=true;save();$('#account-state').textContent=u.email;$('#save-state').textContent='● Zsynchronizowano z kontem'}catch{data=JSON.parse(localStorage.getItem(key)||'null')||initial();$('#save-state').textContent='● Brak synchronizacji';toast('Nie można wczytać konta. Sprawdź reguły Firestore i połączenie.')}}else{data=JSON.parse(localStorage.getItem(key)||'null')||initial();$('#account-state').textContent='Zaloguj się';$('#save-state').textContent='● Zapis na tym urządzeniu'}if(data.activeSession&&view==='home')view='training';render()})}catch{toast('Nie udało się połączyć z Firebase. Działa zapis lokalny.')}}initFirebase();
