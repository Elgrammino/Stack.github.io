export function watchForUpdates(beforeUpdate=()=>{}) {
  if(!('serviceWorker' in navigator))return;
  let refreshing=false;
  let updateAccepted=false;
  const showUpdate=registration=>{
    if(!registration.waiting||!navigator.serviceWorker.controller||document.getElementById('update-notice'))return;
    const notice=document.createElement('aside');
    notice.id='update-notice';
    notice.className='update-notice';
    notice.setAttribute('role','status');
    notice.innerHTML='<span>Доступно обновление</span><button type="button">Обновить</button>';
    const button=notice.querySelector('button');
    button.addEventListener('click',()=>{
      beforeUpdate();
      updateAccepted=true;
      button.disabled=true;
      button.textContent='Обновляем…';
      registration.waiting?.postMessage({type:'SKIP_WAITING'});
    });
    document.body.append(notice);
  };
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(updateAccepted&&!refreshing){refreshing=true;location.reload()}
  });
  navigator.serviceWorker.register('./sw.js').then(registration=>{
    showUpdate(registration);
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if(worker.state==='installed')showUpdate(registration);
      });
    });
    registration.update().catch(()=>{});
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden)registration.update().catch(()=>{});
    });
  }).catch(()=>{});
}
