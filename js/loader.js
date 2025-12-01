// js/loader.js
// Muestra una ventana de carga hasta que la BD y la app estén listas.
(function(){
  function getEl(id){ return document.getElementById(id); }

  function setMessage(msg){ const m = getEl('appLoaderMessage'); if(m) m.textContent = msg; }
  function setProgress(p){ const bar = getEl('appLoaderBar'); if(bar) bar.style.width = (Math.min(100, Math.max(0, p)) + '%'); }

  // Mostrar por defecto (el elemento ya está en el DOM). Si no, crearlo.
  let loader = getEl('appLoader');
  if(!loader){
    loader = document.createElement('div');
    loader.id = 'appLoader';
    loader.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.95);z-index:9999;';
    loader.innerHTML = '<div style="text-align:center;max-width:320px;padding:18px;border-radius:8px;background:rgba(255,255,255,0.98);box-shadow:0 6px 30px rgba(0,0,0,0.12);"><div style="font-size:28px;font-weight:700;color:#0b5cff;margin-bottom:8px">SGE</div><div id="appLoaderMessage" style="color:#444;margin-bottom:12px">Iniciando sistema, espere...</div><div style="height:6px;background:#eee;border-radius:999px;overflow:hidden;"><div id="appLoaderBar" style="width:40%;height:6px;background:#0b5cff;transition:width 600ms ease;"></div></div><div style="margin-top:10px;font-size:12px;color:#666">Si la carga tarda más de lo esperado revisa la consola.</div></div>';
    document.body.appendChild(loader);
  }

  // Exponer control desde otras partes
  window.showAppLoader = function(show, message){
    const el = getEl('appLoader');
    if(!el) return;
    el.style.display = show ? 'flex' : 'none';
    if(message) setMessage(message);
  };

  // Animación progresiva simple durante espera
  let prog = 40;
  let progInterval = setInterval(()=>{ prog = Math.min(95, prog + Math.random()*8); setProgress(prog); }, 700);

  // Esperar a DOMContentLoaded para garantizar que otros scripts hayan ejecutado listeners
  function waitDOMContent(){
    return new Promise(resolve => {
      if(document.readyState === 'complete' || document.readyState === 'interactive') return resolve();
      window.addEventListener('DOMContentLoaded', ()=> resolve(), { once: true });
    });
  }

  (async ()=>{
    try{
      await waitDOMContent();
      setMessage('Inicializando base de datos...');

      if(window.databaseReadyPromise){
        await window.databaseReadyPromise;
      } else {
        // Si no existe la promesa, esperar al evento databaseReady por compatibilidad
        await new Promise(res => {
          const t = setTimeout(res, 4000); // fallback timeout
          document.addEventListener('databaseReady', ()=>{ clearTimeout(t); res(); }, { once: true });
        });
      }

      setMessage('Cargando módulos de interfaz...');
      // dar un pequeño margen para carga de UI y re-render
      await new Promise(r => setTimeout(r, 350));

      // Ensayar que no haya errores críticos antes de ocultar
      setProgress(100);
      clearInterval(progInterval);

      // Ocultar overlay suave
      const el = getEl('appLoader');
      if(el){
        el.style.transition = 'opacity 280ms ease';
        el.style.opacity = '0';
        setTimeout(()=>{ el.style.display = 'none'; try{ el.remove(); }catch(e){} }, 320);
      }

      console.log('Loader: la aplicación está lista.');
    }catch(err){
      console.error('Loader: error esperando inicialización:', err);
      setMessage('Error iniciando la aplicación. Revisa la consola.');
      clearInterval(progInterval);
    }
  })();
})();
