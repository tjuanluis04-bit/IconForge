// Creación de iconos con Gemini. Los iconos creados se guardan y funcionan sin conexión.
const MODEL='gemini-3.8-flash';
const mine=JSON.parse(localStorage.getItem('mios')||'[]');
C.unshift(...mine);
const keep=()=>localStorage.setItem('mios',JSON.stringify(mine));
const slug=v=>v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,40);
const STAR='M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z';
let busy='',retried=false,body='';
const BACKUP='gemini-3.5-flash-lite';
const send=m=>Android.ask(m,localStorage.getItem('key'),body);

// los resultados con más palabras coincidentes van primero
find=v=>{
  const Q=norm(v).split(/\s+/).filter(t=>t.length>2);
  const score=c=>Q.filter(t=>norm(c[0]).split(' ').some(k=>k.startsWith(t)||(t.startsWith(k)&&t.length-k.length<3))).length;
  return C.map(c=>[score(c),c]).filter(a=>a[0]).sort((a,b)=>b[0]-a[0]).map(a=>a[1]);
};
const base=render;
render=()=>{
  base();
  const n=busy||slug(q.value);
  ai.hidden=!n;
  ai.disabled=!!busy;
  ai.innerHTML=ic(STAR)+(busy?'Dibujando…':`Crear “${n.replace(/-/g,' ')}” con IA`);
};

ai.onclick=()=>{
  const key=localStorage.getItem('key');
  if(!key)return cfg.showModal();
  if(!window.Android){msg.textContent='La IA solo funciona en el APK.';return}
  busy=slug(q.value);msg.textContent='';render();
  const prompt=`Diseña un icono vectorial plano, simple y reconocible de: "${busy.replace(/-/g,' ')}". Lienzo de 24x24 con margen de 2. Responde solo JSON: {"shapes":[rutas SVG cerradas, de atrás hacia delante, máximo 8],"details":"ruta con trazos dentro de las formas","outer":"ruta con trazos fuera de las formas"}. Usa solo comandos de ruta SVG y separa con espacios todos los números, incluidas las banderas de arco. Ejemplo para una taza: {"shapes":["M4 9h13v7a5 5 0 0 1 -5 5H9a5 5 0 0 1 -5 -5Z"],"details":"","outer":"M17 11h1a3 3 0 0 1 0 6h-1"}`;
  body=JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json'}});
  retried=false;send(localStorage.getItem('model')||MODEL);
};

function onAI(code,out){
  const name=busy;
  try{
    if(code!=200)throw 0;
    const text=JSON.parse(out).candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text||'').join('');
    const d=JSON.parse(text.replace(/```json|```/g,''));
    // solo se aceptan datos de ruta: nada de etiquetas ni código
    const ok=s=>typeof s=='string'&&/^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+-]*$/.test(s);
    const shapes=(d.shapes||[]).filter(ok),det=d.details||'',outer=d.outer||'';
    if(!ok(det)||!ok(outer)||!(shapes.join('')+outer))throw 0;
    let n=name,i=2;while(C.some(c=>c[0].split(' ')[0]==n))n=name+'-'+i++;
    const c=[n+' '+name.split('-').filter(w=>w.length>2).join(' '),shapes.join('|'),det,outer];
    mine.unshift(c);C.unshift(c);keep();cur=c;
    busy='';if(!find(q.value).includes(c))q.value='';
    msg.textContent='Icono creado y guardado.';
  }catch(e){
    // un segundo intento con un modelo más ligero, salvo que el problema sea la clave
    if(!retried&&![400,401,403].includes(code)){retried=true;msg.textContent='Reintentando con un modelo más ligero…';return send(BACKUP)}
    busy='';
    let why=out;try{why=JSON.parse(out).error.message}catch(x){}
    const E={0:/Timeout/.test(out)?'Gemini tardó demasiado en responder.':'Falló la conexión con Google.',200:'La IA devolvió un dibujo no válido. Inténtalo otra vez.',400:'Google rechazó la petición. Revisa tu clave.',403:'Google rechazó la clave.',404:'Ese modelo no está disponible.',429:'Llegaste al límite gratuito.',503:'Gemini está saturado.'};
    msg.textContent=(E[code]||`Gemini respondió con el error ${code}.`)+(code==200?'':` Detalle: ${String(why).slice(0,140)}`);
  }
  render();
}

const openSheet=grid.onclick;
grid.onclick=e=>{openSheet(e);if(dlg.open&&mine.includes(cur))acts.innerHTML+='<button data-a="del" style="grid-column:1/-1">Borrar icono</button>'};
const action=acts.onclick;
acts.onclick=e=>{
  const t=e.target.closest('button');
  if(!t||t.dataset.a!='del')return action(e);
  mine.splice(mine.indexOf(cur),1);C.splice(C.indexOf(cur),1);keep();cur=C[0];dlg.close();q.value='';render();
};

keyb.innerHTML=ic('M9 12a4 4 0 1 0 0.01 0M12 13l8-8M17 8l3 3')+'Clave IA';
kin.value=localStorage.getItem('key')||'';
mod.value=localStorage.getItem('model')||MODEL;
keyb.onclick=()=>cfg.showModal();
sv.onclick=()=>{localStorage.setItem('key',kin.value.trim());localStorage.setItem('model',mod.value.trim()||MODEL);cfg.close();msg.textContent='Clave guardada.'};
cfg.onclick=e=>{if(e.target==cfg)cfg.close()};
cur=C[0];
render();
