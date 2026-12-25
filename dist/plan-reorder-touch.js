export function bindPlanReorder(container,onOrder){
  const rows=()=>[...container.querySelectorAll('[data-plan-exercise]')],ids=()=>rows().map(row=>row.dataset.planExercise);
  container.querySelectorAll('[data-drag-exercise]').forEach(handle=>{
    handle.style.touchAction='none';
    handle.onkeydown=event=>{if(!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const order=ids(),i=order.indexOf(handle.dataset.dragExercise),j=i+(event.key==='ArrowUp'?-1:1);if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];onOrder(order);container.querySelector(`[data-drag-exercise="${handle.dataset.dragExercise}"]`)?.focus()};
    const start=(initialY,bind)=>{
      const row=handle.closest('[data-plan-exercise]'),dialog=container.closest('dialog'),original=ids(),rect=row.getBoundingClientRect();let y=initialY,active=false,ghost=null,frame,ended=false,unbind=()=>{};
      const finish=cancel=>{if(ended)return;ended=true;cancelAnimationFrame(frame);unbind();dialog?.removeEventListener('close',onClose);window.removeEventListener('blur',onClose);ghost?.remove();row.classList.remove('dragging');handle.setAttribute('aria-pressed','false');const order=cancel?original:ids();if(order.join('|')!==original.join('|')||cancel&&active)onOrder(order)};
      const onClose=()=>finish(true);
      const move=()=>{
        if(ended)return;
        if(!active&&Math.abs(y-initialY)>=5){active=true;row.classList.add('dragging');handle.setAttribute('aria-pressed','true');ghost=row.cloneNode(true);ghost.classList.remove('dragging');ghost.classList.add('plan-drag-preview');ghost.setAttribute('aria-hidden','true');ghost.inert=true;Object.assign(ghost.style,{width:rect.width+'px',left:rect.left+'px'});(dialog||document.body).appendChild(ghost)}
        if(active){ghost.style.top=(y-(initialY-rect.top))+'px';const before=rows().filter(item=>item!==row).find(item=>{const box=item.getBoundingClientRect();return y<box.top+box.height/2});if(row.nextElementSibling!==(before||null))container.insertBefore(row,before||null);if(dialog){const box=dialog.getBoundingClientRect();if(y<box.top+65)dialog.scrollTop-=Math.min(12,(box.top+65-y)/4);else if(y>box.bottom-65)dialog.scrollTop+=Math.min(12,(y-box.bottom+65)/4)}}
        frame=requestAnimationFrame(move);
      };
      dialog?.addEventListener('close',onClose);window.addEventListener('blur',onClose);unbind=bind(value=>{y=value},finish);frame=requestAnimationFrame(move);
    };
    handle.addEventListener('touchstart',event=>{
      if(event.touches.length!==1)return;event.preventDefault();const touch=event.changedTouches[0];
      start(touch.clientY,(update,finish)=>{
        const move=e=>{const point=[...e.touches].find(item=>item.identifier===touch.identifier);if(point){e.preventDefault();update(point.clientY)}},end=e=>{if([...e.changedTouches].some(item=>item.identifier===touch.identifier))finish(false)},cancel=()=>finish(true);
        document.addEventListener('touchmove',move,{passive:false,capture:true});document.addEventListener('touchend',end,true);document.addEventListener('touchcancel',cancel,true);
        return()=>{document.removeEventListener('touchmove',move,true);document.removeEventListener('touchend',end,true);document.removeEventListener('touchcancel',cancel,true)};
      });
    },{passive:false});
    handle.onpointerdown=event=>{
      if(event.pointerType==='touch'||event.button!==0)return;event.preventDefault();
      start(event.clientY,(update,finish)=>{const move=e=>{if(e.pointerId===event.pointerId)update(e.clientY)},end=e=>{if(e.pointerId===event.pointerId)finish(false)},cancel=()=>finish(true);document.addEventListener('pointermove',move,true);document.addEventListener('pointerup',end,true);document.addEventListener('pointercancel',cancel,true);return()=>{document.removeEventListener('pointermove',move,true);document.removeEventListener('pointerup',end,true);document.removeEventListener('pointercancel',cancel,true)}});
    };
  });
}
