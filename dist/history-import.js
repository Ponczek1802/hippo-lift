import { applyExerciseTraits, exerciseDisplayName, exerciseTraitsFields, readExerciseTraits } from './exercise-traits.js';
// CSV parsing and validation are separate from the preview and final write.
export const importName = value => String(value).toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ł','l').replace(/[^a-z0-9]+/g,' ').trim();
export const importHeaders = ['Data','Trening','Ćwiczenie','Seria','Powtórzenia','Ciężar (kg)','Czas (sek.)'];
export const extendedImportHeaders = [...importHeaders,'Tryb ciężaru','Jednostka','Na stronę','Notatka ćwiczenia'];

export function parseHistoryCsv(text, now = new Date().toLocaleDateString('sv-SE')) {
  if(text.length>2_000_000)throw Error('Plik jest za duży. Maksymalny rozmiar to 2 MB.');
  text=text.replace(/^\uFEFF/,'');
  const first=text.split(/\r?\n/,1)[0], delimiter=first.includes(';')?';':',';
  const records=[];let row=[],cell='',quoted=false,closed=false,line=1,start=1;
  for(let i=0;i<=text.length;i++){
    const c=text[i];
    if(quoted){if(c===undefined)throw Error('Niezamknięty cudzysłów w pliku CSV.');if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else{cell+=c;if(c==='\n')line++}continue}
    if(c==='"'){if(cell||closed)throw Error(`Wiersz ${line}: nieprawidłowy cudzysłów.`);quoted=true;continue}
    if(c===delimiter||c==='\n'||c==='\r'||c===undefined){row.push(cell.trim());cell='';closed=false;if(c!==delimiter){if(row.some(Boolean))records.push({cells:row,line:start});row=[];if(c==='\r'&&text[i+1]==='\n')i++;line++;start=line}continue}
    if(closed)throw Error(`Wiersz ${line}: tekst po zamknięciu cudzysłowu.`);cell+=c;
  }
  if(!records.length)throw Error('Plik jest pusty.');
  const headers=records[0].cells.map(importName).join('|');
  const extended=headers===extendedImportHeaders.map(importName).join('|');
  if(!extended&&headers!==importHeaders.map(importName).join('|'))throw Error('Nieprawidłowe nagłówki. Pobierz szablon CSV i zachowaj kolejność kolumn.');
  if(records.length===1)throw Error('Plik zawiera tylko nagłówki. Dodaj swoje serie.');
  if(records.length>10001)throw Error('Maksymalnie 10 000 serii na import.');
  const errors=[],rows=[],seen=new Set();
  const decimal=value=>Number(value.replace(',','.'));
  const number=(value,min,max,integer=false)=>/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)&&decimal(value)>=min&&decimal(value)<=max&&(!integer||Number.isInteger(decimal(value)));
  for(const record of records.slice(1)){
    const c=record.cells,fail=message=>errors.push(`Wiersz ${record.line}: ${message}`);
    const columnCount=extended?extendedImportHeaders.length:importHeaders.length;
    if(c.length!==columnCount){fail(`oczekiwano ${columnCount} kolumn.`);continue}
    const [date,training,name,series,reps,weight,seconds,mode='',unit='',side='',note='']=c;
    const parsed=new Date(date+'T12:00:00Z');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date||date>now)fail('wpisz poprawną datę historyczną RRRR-MM-DD.');
    if(!training||training.length>150||!name||name.length>150)fail('wpisz nazwę treningu i ćwiczenia (do 150 znaków).');
    if(!number(series,1,1000,true))fail('numer serii musi być liczbą całkowitą 1–1000.');
    const timed=seconds!=='';
    if(timed?(!number(seconds,1,86400,true)||reps!==''||weight!==''):(!number(reps,1,1000,true)||!number(weight,0,2000)))fail('uzupełnij powtórzenia i ciężar (0–2000 kg) albo wyłącznie czas (1–86400 sekund).');
    const loadMode=importName(mode),repsUnit=importName(unit),perSide=importName(side);
    if(mode&&!['ciezar','wspomaganie'].includes(loadMode))fail('tryb ciężaru to „ciężar” lub „wspomaganie”.');
    if(unit&&!['powtorzenia','kroki'].includes(repsUnit))fail('jednostka to „powtórzenia” lub „kroki”.');
    if(side&&!['tak','nie'].includes(perSide))fail('w kolumnie „Na stronę” wpisz „tak” lub „nie”.');
    if(timed&&(mode||unit||side))fail('w serii na czas pozostaw tryb ciężaru, jednostkę i stronę puste.');
    if(note.length>1000)fail('notatka ćwiczenia może mieć do 1000 znaków.');
    const key=JSON.stringify([date,importName(training),importName(name),decimal(series)]);
    if(seen.has(key))fail('powtórzony numer serii tego ćwiczenia w tym treningu.');seen.add(key);
    const set=timed?{type:'time',seconds:decimal(seconds),weight:'',reps:'',done:true}:
      {type:'reps',loadMode:loadMode==='wspomaganie'?'assistance':'weight',seconds:'',weight:decimal(weight),reps:decimal(reps),done:true};
    rows.push({date,training,name,series:decimal(series),line:record.line,
      set:extended?applyExerciseTraits(set,{perSide:perSide==='tak',steps:repsUnit==='kroki'}):set,
      ...(note?{note}:{})});
  }
  if(errors.length)throw Error(errors.slice(0,30).join('\n')+(errors.length>30?`\n…oraz ${errors.length-30} kolejnych błędów.`:''));
  return rows;
}

export function buildImportedWorkouts(rows,mapping,exercises){
  const sessions=new Map(),seriesKeys=new Set();
  for(const row of rows){
    const id=mapping[importName(row.name)],exercise=exercises.find(ex=>ex.id===id);
    if(!exercise)throw Error(`Przypisz ćwiczenie: ${row.name}.`);
    const key=JSON.stringify([row.date,importName(row.training)]);
    if(!sessions.has(key))sessions.set(key,{date:row.date,name:row.training,exercises:[]});
    const workout=sessions.get(key),seriesKey=JSON.stringify([key,id,row.series]);
    if(seriesKeys.has(seriesKey))throw Error(`Wiersz ${row.line}: dwie nazwy przypisano do tego samego ćwiczenia i numeru serii. Popraw numery serii w pliku.`);
    seriesKeys.add(seriesKey);
    let target=workout.exercises.find(ex=>ex.id===id);
    if(!target){target={id,name:exercise.name,sets:[]};workout.exercises.push(target)}
    if(row.note){
      if(target.note&&target.note!==row.note)throw Error(`Wiersz ${row.line}: połącz notatki do tego ćwiczenia w jednej komórce.`);
      target.note=row.note;
    }
    target.sets.push({...row.set,importSeries:row.series});
  }
  for(const workout of sessions.values())for(const exercise of workout.exercises){
    exercise.sets=exercise.sets.sort((a,b)=>a.importSeries-b.importSeries).map(({importSeries,...set})=>set);
    const counted=exercise.sets.filter(set=>set.type!=='time');
    if(counted.length&&counted.every(set=>set.perSide===true))exercise.name=exerciseDisplayName(exercise,{perSide:true});
  }
  return [...sessions.values()];
}

export function workoutFingerprint(workout){
  return JSON.stringify([workout.date,workout.exercises.map(ex=>[ex.id,ex.sets.map(s=>s.type==='time'?['time',Number(s.seconds)]:[s.loadMode||'weight',Number(s.weight),Number(s.reps),s.repsUnit||'reps',s.perSide===true])]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
}

export function openHistoryImport({getData,save,render,toast,esc,uid,groups,formatSetResult}){
  const owner=getData(), staged=[],mapping=Object.create(null);let rows=null,committed=false,busy=false;
  const content=document.querySelector('#content');
  const all=()=>[...getData().exercises,...staged];
  const names=()=>[...new Map(rows.map(row=>[importName(row.name),row.name])).entries()];
  const suggestions=name=>{
    const key=importName(name),words=key.split(' ');
    return all().map(ex=>{const other=importName(ex.name);return {ex,score:other===key?100:words.filter(w=>w.length>2&&other.includes(w)).length*10+(other.includes(key)||key.includes(other)?5:0)}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.ex);
  };
  function shell(body){content.innerHTML=`<div class="section-title"><div><h2>Import historycznych treningów</h2><p>Plik → przypisanie ćwiczeń → podgląd → zatwierdzenie</p></div></div><section class="workout import-panel">${body}</section>`}
  function upload(){
    shell(`<p>Jeden wiersz to jedna seria. Ten sam dzień i nazwa treningu tworzą jedną sesję.</p><p><a href="/szablon-importu-treningow.csv" download>Pobierz pusty szablon CSV</a> · <a href="/przyklad-importu-treningow.csv" download>Pobierz przykład</a></p><p>Podaj datę w formacie RRRR-MM-DD. Wpisz ciężar i powtórzenia lub kroki albo sam czas w sekundach. Użyj przecinka lub kropki dziesiętnej. Zapisz CSV w UTF-8 ze średnikiem lub przecinkiem jako separatorem.</p><p>Domyślnie serie liczą powtórzenia łącznie. W rozszerzonym szablonie możesz wpisać „wspomaganie”, „kroki” lub „tak” w kolumnie „Na stronę”. Dla serii na stronę podaj ciężar i wynik jednej strony. Notatkę do ćwiczenia wystarczy wpisać przy jednej serii.</p><label>Wybierz plik CSV<input type="file" id="history-csv" accept=".csv,text/csv"></label><p id="import-error" role="alert" class="import-error"></p><button class="secondary" id="import-cancel">Anuluj</button>`);
    document.querySelector('#import-cancel').onclick=render;
    document.querySelector('#history-csv').onchange=async event=>{
      const file=event.target.files[0];if(!file)return;
      const field=event.target;field.disabled=true;
      try{if(file.size>2_000_000)throw Error('Maksymalny rozmiar pliku to 2 MB.');const parsed=parseHistoryCsv(await file.text());if(getData()!==owner||!field.isConnected)return;rows=parsed;for(const [key] of names()){const matches=all().filter(ex=>importName(ex.name)===key);if(matches.length===1)mapping[key]=matches[0].id}preview()}
      catch(error){if(field.isConnected){document.querySelector('#import-error').textContent=error.message;field.disabled=false;field.value=''}}
    };
  }
  function preview(){
    if(getData()!==owner){toast('Konto lub dane zmieniły się. Wczytaj plik ponownie.');render();return}
    const missing=names().filter(([key])=>!all().some(ex=>ex.id===mapping[key]));
    let workouts=[],error='';try{workouts=buildImportedWorkouts(rows,mapping,all())}catch(e){error=e.message}
    const existing=new Set(getData().history.map(workoutFingerprint)),seen=new Set();
    const duplicates=workouts.map(w=>{const fp=workoutFingerprint(w),duplicate=existing.has(fp)||seen.has(fp);seen.add(fp);return duplicate});
    const conflicts=workouts.map((w,i)=>!duplicates[i]&&getData().history.some(h=>h.date===w.date));
    shell(`<h3>1. Przypisz nazwy do ćwiczeń</h3><p>Dokładne, jednoznaczne nazwy są przypisane automatycznie. Przy podobnych nazwach wybierz właściwe ćwiczenie. Sprawdź także sprzęt i wariant ruchu.</p><div class="import-mappings">${names().map(([key,name],i)=>`<article class="import-mapping ${mapping[key]?'':'import-unresolved'}"><label for="import-map-${i}"><b>${esc(name)}</b> ${mapping[key]?'':'— wymaga przypisania'}</label><select id="import-map-${i}" data-import-map="${i}"><option value="">Wybierz ćwiczenie z bazy…</option>${all().slice().sort((a,b)=>a.name.localeCompare(b.name,'pl')).map(ex=>`<option value="${esc(ex.id)}" ${mapping[key]===ex.id?'selected':''}>${esc(ex.name)} (${esc(ex.group||'Inne')})</option>`).join('')}</select><div class="import-suggestions">${suggestions(name).map(ex=>`<button type="button" class="text-btn" data-import-suggest="${i}" data-exercise-id="${esc(ex.id)}">${esc(ex.name)}</button>`).join('')}</div><button class="text-btn" data-import-new="${i}">Nie ma go w bazie — dodaj nowe ćwiczenie</button></article>`).join('')}</div><h3>2. Sprawdź treningi</h3><p>${rows.length} serii · ${workouts.length} treningów do sprawdzenia · ${duplicates.filter(Boolean).length} identycznych treningów zostanie pominiętych.</p>${error?`<p class="import-error" role="alert">${esc(error)}</p>`:''}${workouts.map((w,i)=>`<article class="import-workout"><h4>${esc(w.date)} · ${esc(w.name)}</h4>${duplicates[i]?'<p>Identyczny trening już istnieje lub powtarza się w pliku — zostanie pominięty.</p>':`${conflicts[i]?`<label class="import-warning"><input type="checkbox" data-import-conflict="${i}"> Tego dnia jest już trening w historii. Potwierdzam, że to osobna sesja.</label>`:''}${w.exercises.map(ex=>`<p><b>${esc(ex.name)}</b>: ${ex.sets.map((s,n)=>`${n+1}. ${formatSetResult(s)}`).join(' · ')}${ex.note?`<br>${esc(ex.note)}`:''}</p>`).join('')}`}</article>`).join('')}<label class="import-consent"><input type="checkbox" id="import-consent" ${missing.length||error?'disabled':''}> Sprawdziłam/em przypisania ćwiczeń i wyniki. Zatwierdzam dodanie tych treningów do historii.</label><p id="import-submit-error" class="import-error" role="alert"></p><div class="import-actions"><button class="secondary" id="import-cancel">Anuluj bez zapisu</button><button class="primary" id="import-confirm" disabled>Zatwierdź import (${duplicates.filter(d=>!d).length} treningów)</button></div>`);
    document.querySelector('#import-cancel').onclick=render;
    content.querySelectorAll('[data-import-map]').forEach(select=>select.onchange=()=>{mapping[names()[Number(select.dataset.importMap)][0]]=select.value;preview()});
    content.querySelectorAll('[data-import-suggest]').forEach(button=>button.onclick=()=>{mapping[names()[Number(button.dataset.importSuggest)][0]]=button.dataset.exerciseId;preview()});
    content.querySelectorAll('[data-import-new]').forEach(button=>button.onclick=()=>newExercise(names()[Number(button.dataset.importNew)]));
    const confirm=document.querySelector('#import-confirm'),consent=document.querySelector('#import-consent');
    const ready=()=>!missing.length&&!error&&duplicates.some(d=>!d)&&consent.checked&&[...content.querySelectorAll('[data-import-conflict]')].every(box=>box.checked);
    content.querySelectorAll('#import-consent,[data-import-conflict]').forEach(box=>box.onchange=()=>confirm.disabled=!ready());
    confirm.onclick=()=>{
      if(busy||committed||!ready())return;
      if(getData()!==owner){toast('Dane zmieniły się. Rozpocznij import ponownie.');render();return}
      busy=true;confirm.disabled=true;
      try{
        const built=buildImportedWorkouts(rows,mapping,all()),fingerprints=new Set(owner.history.map(workoutFingerprint));
        const batchId=uid(),added=[];
        for(const w of built){const fingerprint=workoutFingerprint(w);if(fingerprints.has(fingerprint))continue;fingerprints.add(fingerprint);added.push({...w,id:uid(),importBatchId:batchId})}
        if(!added.length)throw Error('Wszystkie treningi są już w historii.');
        const used=new Set(added.flatMap(w=>w.exercises.map(ex=>ex.id))),newExercises=staged.filter(ex=>used.has(ex.id));
        // Recheck against the live library immediately before the single final write.
        for(const ex of newExercises)if(owner.exercises.some(other=>importName(other.name)===importName(ex.name)))throw Error(`Ćwiczenie ${ex.name} już istnieje. Przypisz je ponownie z bazy.`);
        const next={...owner,exercises:[...owner.exercises,...newExercises],history:[...owner.history,...added]};
        if(!save(next))throw Error('Nie udało się zapisać importu. Dane nie zostały dodane.');
        committed=true;render();toast(`Zaimportowano ${added.length} treningów.`);
      }catch(e){document.querySelector('#import-submit-error').textContent=e.message;busy=false;confirm.disabled=!ready()}
    };
  }
  function newExercise([key,name]){
    const sets=rows.filter(row=>importName(row.name)===key&&row.set.type!=='time').map(row=>row.set);
    const traits={
      perSide:sets.length>0&&sets.every(set=>set.perSide===true),
      steps:sets.length>0&&sets.every(set=>set.repsUnit==='steps')
    };
    shell(`<h3>Nowe ćwiczenie do importu</h3><p>Najpierw sprawdź podobne ćwiczenia w podglądzie. Nowe ćwiczenie zostanie zapisane dopiero po zatwierdzeniu całego importu.</p><form id="import-new-form"><label>Nazwa<input name="name" required maxlength="150" value="${esc(name)}"></label><label>Grupa mięśniowa<select name="group">${groups.map(group=>`<option ${group==='Inne'?'selected':''}>${esc(group)}</option>`).join('')}</select></label>${exerciseTraitsFields(traits)}<p id="import-new-error" class="import-error" role="alert"></p><label><input type="checkbox" required> Sprawdziłam/em bazę i potwierdzam, że to inne ćwiczenie.</label><button class="primary">Dodaj do podglądu importu</button><button class="secondary" type="button" id="import-back">Wróć do przypisania</button></form>`);
    document.querySelector('#import-back').onclick=preview;
    document.querySelector('#import-new-form').onsubmit=event=>{event.preventDefault();const form=new FormData(event.target),newName=String(form.get('name')).trim();if(!newName)return;const existing=all().filter(ex=>importName(ex.name)===importName(newName));if(existing.length){document.querySelector('#import-new-error').textContent='Ćwiczenie o tej nazwie już istnieje. Wróć i wybierz je z bazy.';return}const ex={id:uid(),name:newName,group:form.get('group')||'Inne',weight:0,traits:readExerciseTraits(form)};staged.push(ex);mapping[key]=ex.id;preview()};
  }
  upload();
}
