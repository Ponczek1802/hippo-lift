export function bindPlanReorder(container, onOrder) {
  const handles=container.querySelectorAll('[data-drag-exercise]');
  handles.forEach(handle=>{
    handle.onkeydown=event=>{
      if(!['ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();const rows=[...container.querySelectorAll('[data-plan-exercise]')],index=rows.indexOf(handle.closest('[data-plan-exercise]')),next=index+(event.key==='ArrowUp'?-1:1);
      if(next<0||next>=rows.length)return;
      const ids=rows.map(row=>row.dataset.planExercise);[ids[index],ids[next]]=[ids[next],ids[index]];onOrder(ids);container.querySelector(`[data-drag-exercise="${handle.dataset.dragExercise}"]`)?.focus();
    };
    handle.onpointerdown=event=>{
      if(event.button!==0)return;
      event.preventDefault();const row=handle.closest('[data-plan-exercise]'),original=[...container.children].map(el=>el.dataset.planExercise),dialog=container.closest('dialog');let y=event.clientY,moved=false,frame;
      handle.setPointerCapture(event.pointerId);row.classList.add('dragging');handle.setAttribute('aria-pressed','true');
      const move=()=>{
        const target=document.elementFromPoint(row.getBoundingClientRect().left+row.offsetWidth/2,y)?.closest('[data-plan-exercise]');
        if(target&&target!==row&&target.parentElement===container){const rect=target.getBoundingClientRect();container.insertBefore(row,y<rect.top+rect.height/2?target:target.nextSibling);moved=true}
        if(dialog){const rect=dialog.getBoundingClientRect();if(y>rect.bottom-70)dialog.scrollTop+=9;else if(y<rect.top+70)dialog.scrollTop-=9}
        frame=requestAnimationFrame(move);
      };
      frame=requestAnimationFrame(move);
      handle.onpointermove=e=>{y=e.clientY};
      const finish=cancel=>{
        cancelAnimationFrame(frame);row.classList.remove('dragging');handle.setAttribute('aria-pressed','false');handle.onpointermove=null;handle.onpointerup=null;handle.onpointercancel=null;
        if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);
        if(cancel)onOrder(original);else if(moved)onOrder([...container.children].map(el=>el.dataset.planExercise));
      };
      handle.onpointerup=()=>finish(false);handle.onpointercancel=()=>finish(true);
    };
  });
}
