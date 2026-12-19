import {dateKey,shiftDate,validateTask,parseImport,mergeTasks,status,filterTasks,stats,workload,planWeek,buildPrompt,sampleTasks,STORAGE_KEY,LABELS} from './core.js';
const $=id=>document.getElementById(id);
let tasks=[], filter='all', editing=null, timer;
function notify(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),3500)}
function save(next){if(next.length>10000){notify('Лимит: 10 000 заданий.');return false}try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next));tasks=next;render();return true}catch{notify('Не удалось сохранить данные. Проверьте доступ к хранилищу.');return false}}
try{const raw=localStorage.getItem(STORAGE_KEY);if(raw===null){tasks=sampleTasks();localStorage.setItem(STORAGE_KEY,JSON.stringify(tasks))}else{const read=JSON.parse(raw);if(!Array.isArray(read))throw Error();tasks=read.map(t=>({...validateTask(t),id:typeof t.id==='string'?t.id:crypto.randomUUID()}))}}catch{tasks=[];notify('Не удалось прочитать локальные данные. Исходная копия не изменена.')}
const el=(tag,cls,content)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;return e};
function formatted(date,opts={day:'numeric',month:'short'}){return new Date(date+'T12:00:00').toLocaleDateString('ru-RU',opts)}
function duration(m){return m>=60?Math.floor(m/60)+' ч'+(m%60?' '+m%60+' мин':''):m+' мин'}
function render(){
 const today=dateKey(),s=stats(tasks,today);
 $('today-label').textContent=formatted(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 $('stats').replaceChildren(...[
 ['Активные задачи',s.active,'▤','purple','Требуют внимания'],
 ['Просрочено',s.overdue,'!','red','Срок уже прошёл'],
 ['Нагрузка, 7 дней',duration(s.week),'◷','blue','По дедлайнам'],
 ['Выполнено',s.percent+'%','✓','green',s.done+' из '+s.total+' заданий']
 ].map(([label,value,ico,color,desc])=>{const box=el('div','stat');const row=el('div','stat-label',label);row.append(el('span','stat-icon '+color,ico));box.append(row,el('strong','',value),el('small','',desc));return box}));
 const visible=filterTasks(tasks,filter,$('search').value,today);$('task-count').textContent=visible.length+' из '+tasks.length+' заданий';
 $('task-list').replaceChildren(...visible.map(t=>{
   const row=el('div','task '+(t.done?'done':'')),check=el('input','check');check.type='checkbox';check.checked=t.done;check.setAttribute('aria-label',(t.done?'Возобновить ':'Выполнить ')+t.title);check.addEventListener('change',()=>{if(!save(tasks.map(x=>x.id===t.id?{...x,done:check.checked}:x)))check.checked=t.done});
   const info=el('div');info.append(el('div','task-title',t.title));const meta=el('div','task-meta');const st=status(t,today);meta.append(el('span','',t.subject),el('span',st,(st==='overdue'?'Просрочено: ':st==='today'?'Сегодня: ':'')+formatted(t.due)),el('span','',duration(t.minutes)));info.append(meta);
   const end=el('div','task-end');end.append(el('span','tag '+t.priority,LABELS[t.priority]));
   const edit=el('button','icon-btn','✎');edit.title='Редактировать';edit.setAttribute('aria-label','Редактировать '+t.title);edit.onclick=()=>openDialog(t);
   const del=el('button','icon-btn','×');del.title='Удалить';del.setAttribute('aria-label','Удалить '+t.title);del.onclick=()=>{if(confirm('Удалить «'+t.title+'»?'))save(tasks.filter(x=>x.id!==t.id))};end.append(edit,del);row.append(check,info,end);return row;
 }));
 if(!visible.length)$('task-list').append(el('div','empty','Заданий не найдено. Добавьте новое или измените фильтр.'));
 const days=workload(tasks,today),max=Math.max(60,...days.map(x=>x.minutes));$('workload').replaceChildren(...days.map(d=>{const col=el('div','chart-col'),bg=el('div','bar-bg'),bar=el('div','bar');bar.style.height=(d.minutes/max*100)+'%';bg.append(bar);col.append(el('div','bar-value',d.minutes),bg,el('div','day',formatted(d.date,{weekday:'short'})));return col}));
 if(!$('week').classList.contains('hidden'))renderPlan();
 $('workload-note').textContent='Всего: '+duration(s.week)+' • '+days.filter(x=>x.minutes>0).length+' дней с заданиями';
}
function view(id){if(id==='week')renderPlan();document.querySelectorAll('.view').forEach(x=>x.classList.toggle('hidden',x.id!==id));document.querySelectorAll('.nav').forEach(x=>x.classList.toggle('active',x.dataset.view===id));window.scrollTo(0,0)}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>view(b.dataset.view));$('go-ai').onclick=()=>view('ai');document.querySelector('.brand').onclick=e=>{e.preventDefault();view('dashboard')};
$('filters').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;filter=b.dataset.filter;$('filters').querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b));render()});$('search').addEventListener('input',render);
function openDialog(t){editing=t?.id??null;$('dialog-title').textContent=t?'Редактировать задание':'Новое задание';$('title').value=t?.title??'';$('subject').value=t?.subject??'';$('due').value=t?.due??dateKey();$('minutes').value=t?.minutes??45;$('priority').value=t?.priority??'medium';$('form-message').textContent='';$('task-dialog').showModal()}
$('add-task').onclick=()=>openDialog();$('close-dialog').onclick=$('cancel').onclick=()=>$('task-dialog').close();
$('task-form').onsubmit=e=>{e.preventDefault();try{const old=tasks.find(t=>t.id===editing),task=validateTask({title:$('title').value,subject:$('subject').value,due:$('due').value,minutes:Number($('minutes').value),priority:$('priority').value,done:old?.done??false});const next=editing?tasks.map(t=>t.id===editing?{...task,id:editing}:t):[...tasks,{...task,id:crypto.randomUUID()}];if(save(next)){$('task-dialog').close();notify('Задание сохранено')}}catch(err){$('form-message').textContent=err.message}};
function message(id,text,ok=false){$(id).textContent=text;$(id).classList.toggle('ok',ok)}
$('make-prompt').onclick=()=>{const brief=$('brief').value.trim();if(!brief){message('ai-message','Сначала введите исходные задания.');return}$('prompt').value=buildPrompt(brief);message('ai-message','Промпт готов. Скопируйте его в ChatGPT.',true)};
$('copy-prompt').onclick=async()=>{if(!$('prompt').value)return notify('Сначала сформируйте промпт');try{await navigator.clipboard.writeText($('prompt').value);notify('Промпт скопирован')}catch{$('prompt').select();notify('Выделен текст — скопируйте вручную')}};
$('example-json').onclick=()=>{$('json').value=JSON.stringify({tasks:[{title:'Подготовить тезисы реферата',subject:'История',due:shiftDate(dateKey(),3),priority:'medium',minutes:60}]},null,2)};
function importText(raw,id,max=100){try{const result=mergeTasks(tasks,parseImport(raw,max));if(save(result.tasks))message(id,'Добавлено: '+result.added+'. Совпадения пропущены.',true)}catch(err){message(id,err.message)}}
$('import-ai').onclick=()=>importText($('json').value,'ai-message');
$('export').onclick=()=>{const {total}=stats(tasks);if(!total){message('data-message','Нет заданий для экспорта.');return}const blob=new Blob([JSON.stringify({tasks:tasks.map(({id,...t})=>t)},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='studyflow-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('data-message','Файл подготовлен.',true)};
$('import-file').onclick=async()=>{const f=$('file').files[0];if(!f)return message('data-message','Выберите файл.');if(f.size>1000000)return message('data-message','Размер файла не более 1 МБ.');try{importText(await f.text(),'data-message',10000)}catch{message('data-message','Не удалось прочитать файл.')}};
$('demo').onclick=()=>{const r=mergeTasks(tasks,sampleTasks());if(save(r.tasks))message('data-message','Добавлено: '+r.added,true)};
$('clear').onclick=()=>{if(confirm('Удалить все задания?')){if(save([]))message('data-message','Список очищен.',true)}};
function renderPlan(){
  try{
    const cap=Number($('capacity').value),p=planWeek(tasks,cap);
    $('plan-summary').textContent='Запланировано '+duration(p.scheduled)+' из '+duration(p.scheduled+p.unplaced.reduce((a,t)=>a+t.minutes,0))+' до ближайших дедлайнов';
    $('week-days').replaceChildren(...p.days.map(d=>{
      const card=el('div','panel day-plan');card.append(el('h2','',formatted(d.date,{weekday:'long',day:'numeric',month:'short'})),el('p','',duration(d.minutes)+' / '+duration(cap)));
      const track=el('div','plan-track'),bar=el('div','plan-bar');bar.style.width=(100*d.minutes/cap)+'%';track.append(bar);card.append(track);
      for(const item of d.items){const row=el('div','plan-item');row.append(el('span','',item.title),el('strong','',duration(item.minutes)));card.append(row)}
      if(!d.items.length)card.append(el('p','free-day','Свободно'));return card;
    }));
    const alert=$('plan-alert');alert.replaceChildren(el('h2','','Что требует внимания'));
    for(const item of p.unplaced)alert.append(el('p','warning','Не помещается до '+formatted(item.due)+': '+item.title+' — '+duration(item.minutes)));
    for(const item of p.overdue)alert.append(el('p','warning','Просрочено: '+item.title+' — '+formatted(item.due)));
    if(!p.unplaced.length&&!p.overdue.length)alert.append(el('p','ok','Все ближайшие задания помещаются в план.'));
  }catch(e){$('plan-summary').textContent=e.message;$('week-days').replaceChildren();$('plan-alert').replaceChildren();}
}
$('replan').onclick=renderPlan;
render();
