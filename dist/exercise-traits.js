export function getExerciseTraits(exercise){
  return {perSide:exercise?.traits?.perSide===true,steps:exercise?.traits?.steps===true};
}
export function readExerciseTraits(form){return {perSide:form.has('trait-per-side'),steps:form.has('trait-steps')}}
export function exerciseDisplayName(exercise,traits=getExerciseTraits(exercise)){
  const name=String(exercise?.name||'Ćwiczenie');
  return traits.perSide&&!/\(strona\)\s*$/i.test(name)?name+' (strona)':name;
}
export function exerciseTraitsFields(traits={}){
  return `<fieldset class="exercise-traits-field"><legend>Cechy ćwiczenia</legend><label class="exercise-trait-option"><input type="checkbox" name="trait-per-side" ${traits.perSide?'checked':''}><span><b>Powtórzenia na stronę</b><small>Wpisujesz ciężar i powtórzenia jednej strony. Statystyki liczą obie strony, czyli ×2. Nazwa otrzyma dopisek (strona).</small></span></label><label class="exercise-trait-option"><input type="checkbox" name="trait-steps" ${traits.steps?'checked':''}><span><b>Kroki</b><small>Pole powtórzeń zmienia się na kroki. Kroki są porównywane osobno od objętości powtórzeń.</small></span></label><p>Cechy dotyczą serii na powtórzenia lub kroki. Serie na czas pozostają bez zmian. Rozpoczęty trening zachowuje cechy z chwili jego rozpoczęcia.</p></fieldset>`;
}
export function applyExerciseTraits(row,traits){
  return {...row,perSide:row.type!=='time'&&traits.perSide===true,repsUnit:row.type!=='time'&&traits.steps===true?'steps':'reps'};
}
export function isStepSet(row){return row.type!=='time'&&row.repsUnit==='steps'}
export function sideMultiplier(row){return row.type!=='time'&&row.perSide===true?2:1}
export function totalSetCount(row){return row.type==='time'?0:Number(row.reps)*sideMultiplier(row)}
export function setVolume(row){
  return row.type==='time'||row.loadMode==='assistance'||isStepSet(row)?0:Number(row.weight)*totalSetCount(row);
}
