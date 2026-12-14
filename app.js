'use strict';
icons.List=[['path',{d:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2'}]];
const $=s=>document.querySelector(s),main=$('#main'),topbar=$('#top'),modal=$('#modal');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[k].map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'}
const btn=(a,t,i='',cls='')=>'<button class="'+cls+'" data-act="'+esc(a)+'">'+(i?icon(i):'')+esc(t)+'</button>';
const ib=(a,t,i)=>'<button class="icon" data-act="'+esc(a)+'" aria-label="'+esc(t)+'" title="'+esc(t)+'">'+icon(i)+'</button>';
const field=(label,key,value,type='text',extra='')=>'<label>'+label+'<input data-key="'+key+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const num=(label,key,v,min,max,step=.1)=>field(label,key,v,'number','inputmode="'+(step===1?'numeric':'decimal')+'" min="'+min+'" max="'+max+'" step="'+step+'"');
const select=(label,key,value,opts)=>'<label>'+label+'<select data-key="'+key+'">'+Object.entries(opts).map(([k,v])=>'<option value="'+esc(k)+'" '+(String(value)===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
const tick=(label,key,v)=>'<label class="tick"><input type="checkbox" data-key="'+key+'" '+(v?'checked':'')+'>'+label+'</label>';
const two=(...v)=>'<div class="two">'+v.join('')+'</div>';
const panel=(title,body)=>'<details><summary>'+title+'</summary><div class="stack">'+body+'</div></details>';
let db,p=null,tab='new',page=0,onSheet=false,hit=null,busy=false,fonts=[],urls=[],toastTimer,drawId=0,version=0,month=0,offline=false;
const miniApp=window.LavkaTelegram;
const useDark=()=>miniApp?miniApp.dark():localStorage.dark==='1';
const cache=new Map(),points=new Map();
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;toastTimer=setTimeout(()=>$('#toast').textContent='',2900)}
function dialog(title,body){modal.innerHTML='<div class="between"><h2>'+esc(title)+'</h2>'+ib('close','Закрыть','X')+'</div><div class="stack">'+body+'</div>';if(!modal.open)modal.showModal()}
function fail(e){busy=false;dialog('Не получилось','<p>'+esc(e.name==='QuotaExceededError'?'Не хватает места в браузере. Скачайте резервную копию проекта.':e.message||String(e))+'</p>'+btn('close','Понятно','','primary'))}
function connect(){return new Promise((ok,no)=>{const r=indexedDB.open('photolavka-mobile',1);r.onupgradeneeded=()=>['projects','list','templates','fonts'].forEach(n=>r.result.createObjectStore(n,{keyPath:'id'}));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function read(table,id){return new Promise((ok,no)=>{const s=db.transaction(table).objectStore(table),r=id?s.get(id):s.getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
function write(ops){return new Promise((ok,no)=>{const t=db.transaction([...new Set(ops.map(v=>v[0]))],'readwrite');t.oncomplete=ok;t.onabort=()=>no(t.error||Error('Не удалось сохранить проект.'));for(const [table,obj,del] of ops)t.objectStore(table)[del?'delete':'put'](obj)})}
let pending=Promise.resolve(),saveTimer;
function save(){
 clearTimeout(saveTimer);if(!p)return pending;
 const n=++version;p.time=Date.now();
 const status=$('#saved');if(status)status.textContent='Сохраняю…';
 const {id,name,k,time}=p;
 pending=write([['projects',p],['list',{id,name,k,time,count:p.photos.length,thumb:p.photos[0]?.thumb||''}]]).then(()=>{if(n===version&&status)status.textContent=miniApp?'Сохранено на устройстве':'Сохранено в браузере'}).catch(e=>{if(status)status.textContent='Не сохранено';throw e});
 pending.catch(fail);return pending;
}
function later(){clearTimeout(saveTimer);saveTimer=setTimeout(save,300)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&p)save()});
function theme(){
 const dark=useDark(),color=Number(localStorage.color)||0;
 document.documentElement.classList.toggle('dark',dark);miniApp?.theme(dark);
 document.documentElement.style.setProperty('--accent',['#d63874','#27252a','#277497','#367559','#65636b','#865238'][color]);
 document.querySelector('meta[name=theme-color]').content=dark?'#1d1921':'#fff9fc';
}
const formats={
 photo:['Фотопечать','10 × 15 см и другие размеры','beach,coast'],
 polar:['Polaroid','Классическая белая рамка','flower,cat'],
 mini:['Instax','Mini, Square и Wide','tulip,hug,woman'],
 collage:['Коллаж','Несколько фото в одной сетке','van,city,mountain,hike'],
 strip:['Фотолента','Серия кадров в полоску','kid,dog,tulip,coast,beach,sand'],
 sticker:['Стикеры','Наклейки 2,5 × 2,5 см','flower,cat,sea,dog,tulip,kid,beach,hike,van'],
 flag:['Флажки','Для праздничной гирлянды','tulip,kid,flower'],
 game:['Игровые карточки','Лицевая сторона и оборот','hike,mountain'],
 calendar:['Календарь','На год или по месяцам','lake'],
 visit:['Визитки','Фото, имя и контакты','hug'],
 four:['4 Polaroid','Четыре на листе 10 × 15 см','sun,italy,beach,couple'],
 custom:['Свой макет','Свободные размеры и рамки','sea,sand']
};
const logo='<span class="logomark"><svg viewBox="0 0 46 46" aria-hidden="true"><rect x="11" y="6" width="31" height="36" rx="6" fill="currentColor" opacity=".34" transform="rotate(13 27 24)"/><g transform="rotate(-11 21 22)"><rect x="4" y="4" width="33" height="38" rx="6" fill="currentColor"/><rect x="8" y="8" width="25" height="25" rx="3" fill="white"/><path d="M20.5 28C6 19 17 11 20.5 16C25 11 35 19 20.5 28" fill="currentColor"/></g></svg></span><span>photo<b>.</b>lavka</span>';
function header(){
 const dark=useDark();
 document.body.classList.toggle('editing',!!p);
 topbar.innerHTML=p?
 '<div class="row">'+ib('home','К проектам','ArrowLeft')+'<button class="brand" data-act="tab:new">'+logo+'</button></div><button class="ghost grow ell" data-act="rename"><span class="ell">'+esc(p.name)+'</span>'+icon('Pencil')+'</button><div class="row">'+ib('options','Меню проекта','Ellipsis')+btn('export','Печать','Printer','primary')+'</div>':
 '<button class="brand" data-act="tab:new">'+logo+'</button><nav aria-label="Разделы">'+['new','projects','templates'].map((t,i)=>btn('tab:'+t,['Мастерская','Мои проекты','Мои макеты'][i],['LayoutGrid','FolderOpen','Layers'][i],tab===t?'active':'')).join('')+'</nav><div class="row tools">'+ib('theme',dark?'Светлая тема':'Тёмная тема',dark?'Sun':'Moon')+ib('settings','Настройки','Settings')+'</div>';
}
const pictureTag=name=>'<img alt="" draggable="false" src="./art/'+name+'.jpg">';
const hero='<section class="banner"><div class="intro"><h1>Место для тёплых<br><em>воспоминаний</em></h1><p>Создавайте фотокарточки, коллажи и календари для печати.</p><div class="row">'+btn('upload','Загрузить фото','Upload','primary')+btn('restore','Открыть проект','FolderOpen')+'</div></div>'+
'<div class="memories" aria-hidden="true">'+['beach','friends','dog'].map(n=>'<div class="snap">'+pictureTag(n)+'</div>').join('')+
'<svg viewBox="0 0 600 320" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M48 95Q25 86 13 83M66 74L49 50M91 67L91 45" stroke="#f280a6" stroke-width="5"/><path d="M498 74C453 34 497 14 506 47C540 10 565 56 498 74Z" stroke="#eb6592" stroke-width="5"/><g stroke="#fff" stroke-width="4"><path d="M536 232Q535 258 516 260Q537 263 538 285Q541 264 557 260Q539 257 536 232ZM564 215L565 232M557 223L572 223M24 176L28 193M18 187L35 182"/></g><path d="M-21 260C41 280 100 213 77 207S40 279 150 280" stroke="#eb6592" stroke-width="3.5" stroke-dasharray="7 9"/></svg></div></section>';
function showcase(k){
 const [name,hint,src]=formats[k];
 let pics=src.split(',').map(n=>'<span>'+pictureTag(n)+'</span>').join('');
 if(k==='strip')pics='<div>'+src.split(',').slice(0,3).map(pictureTag).join('')+'</div><div>'+src.split(',').slice(3).map(pictureTag).join('')+'</div>';
 return '<button class="tile" data-act="new:'+k+'"><span class="plate '+k+'"><span class="mock">'+pics+'</span></span><span class="tilecopy"><span>'+name+'<small>'+hint+'</small></span>'+icon('ChevronRight')+'</span></button>';
}
function viewMode(mode){
 localStorage.viewMode=mode;
 const list=mode==='list';$('#library').classList.toggle('listView',list);
 for(const btn of document.querySelectorAll('.viewSwitch button'))btn.setAttribute('aria-pressed',String(btn.dataset.act==='view:'+mode));
}
async function home(){
 if(p)await save();p=null;drawId++;cache.clear();points.clear();header();
 main.innerHTML=(tab==='new'?hero:'')+'<section class="collection"><div class="between"><h2>'+(tab==='new'?'Выберите формат':tab==='projects'?'Мои проекты':'Мои макеты')+'</h2>'+(tab==='new'?'<div class="viewSwitch">'+ib('view:grid','Плитки','LayoutGrid')+ib('view:list','Список','List')+'</div>':btn('tab:new','Создать проект','Plus','primary'))+'</div><div id="library"></div></section>';
 const lib=$('#library');
 if(tab==='new'){lib.innerHTML='<div class="tiles">'+Object.keys(formats).map(showcase).join('')+'</div>';viewMode(localStorage.viewMode==='list'?'list':'grid')}
 else{
  const list=(await read(tab==='projects'?'list':'templates')).sort((a,b)=>b.time-a.time);
  if(!lib.isConnected)return;
  lib.className='stack savedList';lib.innerHTML=(list.length?list.map(v=>'<div class="card row"><button class="ghost grow" data-act="open:'+esc(v.id)+'">'+(v.thumb?'<img width="58" height="58" style="object-fit:cover;border-radius:10px" src="'+esc(v.thumb)+'">':icon(kinds[v.k][2]))+'<span class="grow ell" style="text-align:left">'+esc(v.name)+'<br><small>'+esc(kinds[v.k][0])+' · '+new Date(v.time).toLocaleDateString('ru')+'</small></span></button>'+ib('delete:'+esc(v.id),'Удалить','Trash2')+'</div>').join(''):'<div class="empty">'+icon('BookOpen')+'<h3>Здесь появятся ваши '+(tab==='projects'?'проекты':'макеты')+'</h3><p>'+(tab==='projects'?'Проекты сохраняются автоматически в этом браузере.':'В редакторе нажмите «Сохранить макет», чтобы использовать оформление снова.')+'</p>'+btn('tab:new','В мастерскую','','primary')+'</div>')+(tab==='projects'?btn('restore','Открыть проект из файла .plm','FolderOpen'):'');
 }
 main.insertAdjacentHTML('beforeend','<footer><span>photo.lavka</span><small>Фото и проекты хранятся на этом устройстве</small></footer>');window.scrollTo(0,0);
}
function makeProject(id){
 if(id!=='four')return defaults(id);
 return {...defaults('polar'),w:45,h:54.6,edge:3,bottom:11.6,paper:'100x150',margin:5,space:0,ty:.894,size:3,name:'4 Polaroid'};
}
function start(v,fresh=true){
 hit=null;points.clear();
 p=v;if(fresh)p.id=uid();p.idx=clamp(p.idx||0,0,Math.max(0,p.photos.length-1));page=month=0;onSheet=false;cache.clear();editor();save();window.scrollTo(0,0);
}
function current(){return p.side?p.back:p.photos[p.idx]}
function currentItem(){return p.k==='calendar'&&p.monthly?items(p)[month]:items(p).find(a=>a.ids.includes(p.idx))||items(p)[0]}
function editor(){
 header();main.innerHTML='<div class="editGrid"><section class="left"><div class="between"><small id="saved">На этом устройстве</small><small id="dims"></small></div><div class="stage"><canvas id="view" aria-label="Предпросмотр"></canvas><button class="primary emptyAdd" data-act="add">Выбрать фото</button></div><div id="nav" class="nav"></div><div class="tabs" style="margin:3px 0">'+btn('card','Изделие')+btn('sheet','Лист печати')+'</div><div id="strip"></div><div class="actions">'+btn('add','Добавить фото','Plus','primary grow')+ib('rotate','Повернуть снимок','RotateCw')+ib('remove','Убрать выбранное фото','Trash2')+'</div><p class="hint" style="margin-top:9px" id="gesture"></p></section><section class="inspector"><h2>Оформление</h2><div id="controls"></div></section></div>';
 bindTouch();controls();strip();redraw();
}
function strip(){
 $('#strip').innerHTML=p.side?'<p style="margin:12px 0">Общий оборот для всех карточек</p>':'<div class="thumbs">'+p.photos.map((v,i)=>'<button aria-label="Фото '+(i+1)+'" data-act="photo:'+i+'" class="'+(i===p.idx?'selected':'')+'"><img src="'+esc(v.thumb)+'" alt=""><b>'+(i+1)+'</b></button>').join('')+'</div>';
 const sel=$('.thumbs .selected');if(sel)sel.parentElement.scrollLeft=sel.offsetLeft-sel.parentElement.offsetLeft-120;
 $('.actions [data-act=add]').innerHTML=icon('Plus')+(p.side?'Выбрать оборот':'Добавить фото');
 for(const a of ['remove','rotate'])$('[data-act='+a+']').disabled=!current();
}

function controls(){
 const open=[...document.querySelectorAll('details[open] summary')].map(e=>e.textContent),q=current(),k=p.k;
 let format=(p.turned?'<p>Отпечаток повёрнут. Ниже размеры до поворота.</p>':'')+two(num('Ширина, мм','w',p.w,10,420),num('Высота, мм','h',p.h,10,420))+btn('swap','Поменять стороны','RefreshCw');
 if(k==='photo'||k==='calendar'||k==='collage')format=select('Формат изделия','preset',p.w+'x'+p.h,{custom:'Свой размер',...papers})+format;
 if(k==='mini')format=select('Вариант Instax','preset',p.w+'x'+p.h,{custom:'Свой размер','54x86':'Mini','72x86':'Square','108x86':'Wide'})+format;
 let extra='';
 if(['collage','strip'].includes(k))extra=panel('Расположение снимков',two(num('Столбцы','cols',p.cols,1,6,1),num('Ряды','rows',p.rows,1,8,1))+num('Промежуток, мм','gap',p.gap,0,20)+'<p>Снимки идут по порядку. Чтобы переместить выбранное фото, нажмите стрелку.</p>'+two(btn('prevPhoto','Раньше','ArrowLeft'),btn('nextPhoto','Позже','ChevronRight')));
 if(k==='flag')extra=panel('Форма флажка',select('Нижний край','shape',p.shape,{tail:'С вырезом',point:'С остриём'})+num('Глубина, мм','notch',p.notch,0,300));
 if(k==='game')extra='<div class="tabs">'+btn('front','Лицо','',!p.side?'on':'')+btn('back','Оборот','',p.side?'on':'')+'</div>'+panel('Двусторонняя печать',tick('Добавить листы с оборотами','duplex',p.duplex)+'<p>Загрузите общую рубашку на вкладке «Оборот». На обороте порядок карточек отражён слева направо. Переворачивайте лист по вертикальному краю. Сначала проверьте одну пару листов.</p>');
 if(k==='calendar')extra=panel('Календарная сетка',num('Год','year',p.year,1900,2200,1)+tick('12 отдельных месяцев','monthly',p.monthly)+field('Непрозрачность подложки, %','opacity',p.opacity,'range','min="0" max="100"')+'<p>Для разных месяцев добавьте снимки по порядку. Если их меньше двенадцати, они повторятся.</p>');
 let photo=q?panel('Кадрирование'+(p.side?'':' и копии'),tick('Вписать снимок целиком','q.fit',q.fit)+field('Масштаб','q.zoom',q.zoom,'range','min="1" max="6" step=".01"')+btn('reset','Сбросить кадрирование','RefreshCw')+(!p.side&&grid(p)===1&&!p.monthly?num('Копий этого снимка','q.copies',q.copies,1,200,1):'')):'';
 let text=panel('Текст и шрифт','<label>Надпись на изделии<textarea data-key="text" rows="2" maxlength="400" placeholder="Напишите пару слов">'+esc(p.text)+'</textarea></label>'+select('Шрифт','font',p.font,Object.fromEntries(['Arial','Georgia','Times New Roman','Courier New',...fonts.map(f=>f.id)].map(k=>[k,fonts.find(f=>f.id===k)?.name||k])))+btn('font','Загрузить свой шрифт','Type')+two(num('Размер, мм','size',p.size,1,60),field('Цвет текста','ink',p.ink,'color'))+'<p>Перетащите надпись на самом изделии.</p>'+btn('centerText','Вернуть надпись в центр'));
 $('#controls').innerHTML=extra+photo+panel('Размер изделия',format)+panel('Рамка и фон',two(num('Рамка, мм','edge',p.edge,0,100),num('Снизу, мм','bottom',p.bottom,0,150))+two(field('Фон','bg',p.bg,'color'),num('Радиус углов, мм','radius',p.radius,0,100))+btn('noFrame','Убрать рамку'))+(!p.side?text:'')+
 panel('Бумага и раскладка',select('Лист для печати','paper',p.paper,{exact:'По размеру изделия',...papers})+(p.paper!=='exact'?tick('Альбомный лист','wide',p.wide)+two(num('Поля, мм','margin',p.margin,0,60),num('Зазор, мм','space',p.space,0,40)):'')+tick('Тонкий контур для вырезания','cuts',p.cuts)+'<p id="layoutInfo"></p>'+btn('sheet','Показать лист','Grid2x2'))+
 '<div class="actions" style="margin-top:14px">'+btn('template','Сохранить макет','Save','grow')+btn('export','Печать','Printer','primary grow')+'</div>';
 document.querySelectorAll('details').forEach(e=>e.open=open.includes(e.querySelector('summary').textContent));
}
async function decode(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('Браузер не смог прочитать снимок. Попробуйте JPEG, PNG или WebP.'));im.src=url});return im}finally{URL.revokeObjectURL(url)}
}
async function photo(blob){
 // Copy picker files into app-owned blobs before storing them in IndexedDB.
 blob=new Blob([await blob.arrayBuffer()],{type:blob.type});
 const im=await decode(blob),c=document.createElement('canvas'),s=Math.min(1,112/Math.max(im.width,im.height));
 c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 const q={id:uid(),blob,w:im.width,h:im.height,thumb:c.toDataURL('image/jpeg',.82),copies:1,turn:0,zoom:1,x:0,y:0,fit:false};c.width=c.height=1;return q;
}
async function image(q,full=false){
 let key=q.id+(full?'F':'P');
 if(cache.has(key))return cache.get(key);
 const im=await decode(q.blob);let result=im;
 if(!full&&Math.max(im.width,im.height)>1800){
  result=document.createElement('canvas');const s=1800/Math.max(im.width,im.height);result.width=Math.max(1,Math.round(im.width*s));result.height=Math.max(1,Math.round(im.height*s));result.getContext('2d').drawImage(im,0,0,result.width,result.height);
 }
 if(cache.size>=(full?2:6))cache.delete(cache.keys().next().value);cache.set(key,result);return result;
}
let drawing=false,again=false;
async function redraw(){
 const id=++drawId;if(drawing){again=true;return}drawing=true;
 try{
  const v=$('#view');if(!p||!v)return;
  let l=null,err='';try{l=layout(p)}catch(e){err=e.message}
  $('#layoutInfo').textContent=l?l.w+' × '+l.h+' мм · до '+l.cap+' на листе · страниц '+l.pages:err;
  if(!l&&onSheet){onSheet=false;toast(err)}
  const w=onSheet?l.w:printW(p),h=onSheet?l.h:printH(p);
  page=clamp(page,0,(l?.pages||1)-1);const total=onSheet?l.pages:p.monthly?12:0;
  $('#dims').textContent=w+' × '+h+' мм';
  $('#nav').hidden=total<2;$('#nav').innerHTML=ib('prev','Назад','ChevronLeft')+'<small>'+(onSheet?((l.duplex?(page%2?'Оборот':'Лицо'):'Лист')+' '+(page+1)+' из '+total):months[month])+'</small>'+ib('next','Вперёд','ChevronRight');
  for(const a of ['card','sheet'])$('[data-act='+a+']').classList.toggle('on',(a==='sheet')===onSheet);
  $('.emptyAdd').hidden=onSheet||!!current()||!!p.text;
  $('#gesture').textContent=onSheet?'Так выглядит лист для печати. Для правок вернитесь к изделию.':'Двигайте снимок и надпись прямо на макете. Масштаб меняйте колёсиком или двумя пальцами.';
  const scale=Math.min(Math.max(100,v.parentElement.clientWidth-28)/w,(innerWidth>=900?Math.min(665,Math.max(310,innerHeight-415)):Math.min(460,Math.max(230,innerHeight*.38)))/h);
  const buffer=document.createElement('canvas'),c=surface(buffer,w,h,scale*Math.min(3,devicePixelRatio||1));
  let next=null;
  try{
   if(onSheet)await sheet(c,p,l,page,image);else next=await card(c,p,currentItem(),p.side,true,image);
   if(id!==drawId)return;
   v.width=buffer.width;v.height=buffer.height;v.style.width=w*scale+'px';v.style.height=h*scale+'px';v.getContext('2d').drawImage(buffer,0,0);hit=next;
  }finally{buffer.width=buffer.height=1}
 }catch(e){if(id===drawId){hit=null;toast(e.message)}}finally{drawing=false;if(again){again=false;redraw()}}
}
function bindTouch(){
 const v=$('#view');points.clear();let drag=null;
 const pos=e=>{const r=v.getBoundingClientRect();let u=(e.clientX-r.left)/r.width,vv=(e.clientY-r.top)/r.height;return p.turned?{x:vv*p.w,y:(1-u)*p.h}:{x:u*p.w,y:vv*p.h}};
 const mid=()=>{let [a,b=a]=points.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
 v.addEventListener('wheel',e=>{
  if(!hit||onSheet||busy||e.ctrlKey)return;
  const a=pos(e),slot=hit.hit.find(({b})=>a.x>=b.x&&a.x<=b.x+b.w&&a.y>=b.y&&a.y<=b.y+b.h);
  if(!slot?.q)return;
  e.preventDefault();const {q,b}=slot,old=frame(q,b);
  if(!p.side&&p.idx!==p.photos.indexOf(q)){p.idx=p.photos.indexOf(q);strip();controls()}
  q.zoom=clamp(q.zoom*Math.exp(-e.deltaY*(e.deltaMode ? .04 : .0018)),1,6);
  const g=frame(q,b);
  q.x=g.dx?clamp((a.x+(old.x-a.x)*g.s/old.s-b.x-b.w/2)/g.dx,-1,1):0;
  q.y=g.dy?clamp((a.y+(old.y-a.y)*g.s/old.s-b.y-b.h/2)/g.dy,-1,1):0;
  const slider=$('[data-key="q.zoom"]');if(slider)slider.value=q.zoom;
  redraw();later();
 },{passive:false});
 v.onpointerdown=e=>{
  if(!hit||onSheet||busy)return;
  let a=pos(e);v.setPointerCapture(e.pointerId);points.set(e.pointerId,a);
  if(points.size>1)return;
  const t=hit.text,pad=12*p.w/v.clientWidth;
  if(t&&Math.abs(a.x-t.x)<t.w/2+pad&&Math.abs(a.y-t.y)<t.h/2+pad){drag='text';return}
  drag=hit.hit.find(({b})=>a.x>=b.x&&a.x<=b.x+b.w&&a.y>=b.y&&a.y<=b.y+b.h);
  if(!drag?.q){drag=null;if(!current())$(p.side?'#backImage':'#photos').click();return}
  if(!p.side&&p.idx!==p.photos.indexOf(drag.q)){p.idx=p.photos.indexOf(drag.q);strip();controls()}
 };
 v.onpointermove=e=>{
  if(!points.has(e.pointerId)||!drag)return;
  let a=mid();points.set(e.pointerId,pos(e));let b=mid();
  if(drag==='text'){p.tx=clamp(p.tx+(b.x-a.x)/p.w,.02,.98);p.ty=clamp(p.ty+(b.y-a.y)/p.h,.02,.98)}
  else{
   let q=drag.q,f=frame(q,drag.b);
   if(a.d>0&&b.d>0)q.zoom=clamp(q.zoom*b.d/a.d,1,6);
   let g=frame(q,drag.b),cx=drag.b.x+drag.b.w/2,cy=drag.b.y+drag.b.h/2;
   q.x=g.dx?clamp((b.x+(f.x-a.x)*g.s/f.s-cx)/g.dx,-1,1):0;
   q.y=g.dy?clamp((b.y+(f.y-a.y)*g.s/f.s-cy)/g.dy,-1,1):0;
   const slider=$('[data-key="q.zoom"]');if(slider)slider.value=q.zoom;
  }redraw();later();
 };
 v.onpointerup=v.onpointercancel=v.onlostpointercapture=e=>{if(points.delete(e.pointerId)&&!points.size){drag=null;save()}};
}

function releaseFiles(){for(const url of urls)URL.revokeObjectURL(url);urls=[];ready=null}
let ready=null;
function deliver(blob,name,info){
 releaseFiles();ready=new File([blob],name,{type:blob.type});const url=URL.createObjectURL(ready);urls.push(url);
 let share=false;try{share=!!navigator.canShare?.({files:[ready]})}catch{}
 dialog('Готово!','<p>'+esc(info)+'</p>'+(miniApp&&blob.type.startsWith('image/')?'<img alt="Готовый лист" src="'+url+'" style="max-width:100%;max-height:38vh;margin:auto"><p>Для сохранения можно также удерживать изображение.</p>':'')+(share?btn('share','Поделиться или напечатать','Share','primary'):'')+
 '<a class="download" href="'+url+'" download="'+esc(name)+'">'+icon('Download')+'Скачать файл</a>'+
 (blob.type==='application/pdf'||blob.type.startsWith('image/')?'<a class="download" href="'+url+'" target="_blank" rel="noopener">Открыть для просмотра</a><p>Откройте файл и выберите команду печати. На iPhone используйте «Поделиться» → «Напечатать». Для точного размера используйте масштаб 100 % без подгонки.</p>':'')+btn('close','Закрыть'));
}
function wait(title){busy=true;modal.innerHTML='<div class="stack"><h2>'+esc(title)+'</h2><p id="progress">Готовлю файлы…</p></div>';if(!modal.open)modal.showModal()}
modal.oncancel=e=>{if(busy)e.preventDefault()};
modal.addEventListener('close',()=>{if(!modal.open)releaseFiles()});
async function exportFile(kind){
 const l=layout(p);slots(p);
 if(!p.photos.length&&!p.text&&p.k!=='calendar')throw Error('Сначала добавьте фотографии или текст.');
 if(l.duplex&&!p.back)throw Error('Добавьте рисунок на вкладке «Оборот» или отключите двустороннюю печать.');
 const all=kind==='pdf',dpi=l.w*l.h*(300/25.4)**2>15500000?Math.floor(25.4*Math.sqrt(15500000/l.w/l.h)):300;
 wait('Подготовка к печати');cache.clear();
 const c=document.createElement('canvas'),result=[];let bytes=0;
 try{
  for(let n=0;n<(all?l.pages:1);n++){
   $('#progress').textContent='Лист '+(n+1)+' из '+(all?l.pages:1);
   const ctx=surface(c,l.w,l.h,dpi/25.4);await sheet(ctx,p,l,all?n:page,q=>image(q,true));
   const b=await asBlob(c,kind==='png'?'image/png':'image/jpeg');
   const blob=kind==='png'?b:jpegDpi(new Uint8Array(await b.arrayBuffer()),dpi);
   bytes+=blob.size;if(bytes>120000000)throw Error('Большой проект. Сохраните листы отдельно, чтобы хватило памяти устройства.');
   result.push({blob,width:c.width,height:c.height});
  }
  const file=all?pdf(result,l.w,l.h):result[0].blob;
  deliver(file,'PHOTO.LAVKA-'+(all?'print':page+1)+'.'+kind,l.w+' × '+l.h+' мм · '+dpi+' dpi · '+(all?'Страниц '+l.pages:'Лист '+(page+1))+'.'+(kind==='png'?' Для точного размера при печати лучше выбрать PDF.':''));
 }finally{busy=false;c.width=c.height=1;cache.clear()}
}
function backup(){
 let blobs=[];
 function ref(q){if(!q)return null;const offset=blobs.reduce((n,b)=>n+b.size,0);blobs.push(q.blob);return {...q,thumb:undefined,blob:undefined,offset,length:q.blob.size,type:q.blob.type}}
 const f=fonts.find(f=>f.id===p.font);
 const head=new TextEncoder().encode(JSON.stringify({...p,photos:p.photos.map(ref),back:ref(p.back),face:ref(f)}));
 const prefix=new Uint32Array([0x314d4c50,head.length]);
 deliver(new Blob([prefix,head,...blobs],{type:'application/octet-stream'}),'PHOTO.LAVKA-'+p.id.slice(0,6)+'.plm','Копия содержит фотографии и настройки. Чтобы продолжить работу, выберите «Открыть проект» на главной странице.');
}
function clean(o){
 if(!Object.hasOwn(kinds,o.k)||!Array.isArray(o.photos)||o.photos.length>250)throw Error('Неизвестный вид проекта.');
 let v=defaults(o.k);
 for(const k of Object.keys(v)){
  if(typeof v[k]==='boolean'&&typeof o[k]==='boolean')v[k]=o[k];
  if(typeof v[k]==='string'&&typeof o[k]==='string')v[k]=o[k].slice(0,400);
  if(typeof v[k]==='number'&&Number.isFinite(o[k]))v[k]=clamp(o[k],0,2200);
 }
 for(const k of ['w','h'])v[k]=clamp(v[k],10,420);
 for(const k of ['rows','cols'])v[k]=clamp(Math.round(v[k]),1,8);
 if(v.k!=='photo')v.turned=false;
 if(!Object.hasOwn(papers,v.paper))v.paper='exact';
 if(!['Arial','Georgia','Times New Roman','Courier New'].includes(v.font))v.font='Arial';
 return v;
}
async function restore(file){
 const [magic,n]=new Uint32Array(await file.slice(0,8).arrayBuffer());
 if(magic!==0x314d4c50||n>5000000)throw Error('Выберите файл .plm с сайта или из мобильной PHOTO.LAVKA.');
 const o=JSON.parse(await file.slice(8,8+n).text()),v=clean(o);
 const bytes=q=>{const a=8+n+q.offset,b=a+q.length;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<8+n||b<=a||b>file.size)throw Error('Копия повреждена.');return file.slice(a,b,q.type)};
 async function load(q){let a=await photo(bytes(q));for(const k of ['x','y','zoom','turn','copies'])if(Number.isFinite(q[k]))a[k]=q[k];a.fit=!!q.fit;a.copies=clamp(Math.round(a.copies),1,200);a.zoom=clamp(a.zoom,1,6);a.turn=Math.abs(Math.round(a.turn))%4;return a}
 for(const q of o.photos)v.photos.push(await load(q));
 if(o.back)v.back=await load(o.back);
 if(o.face)v.font=await addFont(bytes(o.face),String(o.face.name));
 return v;
}
async function useFont(f){const face=new FontFace(f.id,await f.blob.arrayBuffer());await face.load();document.fonts.add(face);fonts.push(f)}
async function addFont(blob,name){blob=new Blob([await blob.arrayBuffer()],{type:blob.type});const f={id:'font'+uid(),name,blob};await useFont(f);await write([['fonts',f]]);return f.id}
function nameDialog(template){
 dialog(template?'Сохранить макет':'Название проекта',field('Название','title',p.name,'text','maxlength="80"')+(template?'<p>Сохранятся размеры, оформление, надпись и общий оборот. В новый проект вы добавите свои снимки.</p>':'')+btn(template?'saveTemplate':'saveName','Сохранить','Check','primary'));
}
async function action(a,id){
 switch(a){
 case 'close':modal.close();return;
 case 'theme':localStorage.dark=useDark()?'0':'1';theme();header();return;
 case 'settings':dialog('Настройки',select('Цвет кнопок','color',localStorage.color||0,['Розовый','Чёрный','Голубой','Зелёный','Серый','Коричневый'])+btn('theme','Сменить светлую или тёмную тему','Moon')+
 (miniApp?'<h3>Мастерская в Telegram</h3><p>Фотографии и проекты хранятся на этом устройстве в Telegram. Для переноса откройте «…» → «Скачать копию проекта». На другом устройстве нажмите «Открыть проект» и выберите файл .plm.</p><p>Для печати сохраните PDF. Если доступна кнопка «Поделиться», через неё можно сохранить копию в «Файлы».</p>':'<h3>Хранение проектов</h3><p>Фото, проекты, шрифты и макеты хранятся в этом браузере. Перед очисткой данных или сменой устройства откройте проект и выберите «…» → «Скачать копию проекта». Открыть файл .plm можно в мастерской.</p><h3>На телефоне</h3><p>В Safari нажмите «Поделиться» → «На экран Домой». '+(offline?'Сайт доступен без сети.':location.protocol==='https:'?'Для первого запуска необходимо подключение к интернету.':'В домашней сети оставьте компьютер включённым.')+'</p>')+btn('font','Добавить шрифт','Type')+'<small>Своих шрифтов '+fonts.length+' · <a target="_blank" rel="noopener" href="./licenses.txt">Об оформлении</a></small>');return;
 case 'tab':tab=id;return home();
 case 'home':tab='projects';return home();
 case 'new':start(makeProject(id));return;
 case 'view':viewMode(id);return;
 case 'upload':$('#photos').click();return;
 case 'choose':{
  const files=chosen;chosen=[];modal.close();start(makeProject(id));
  return handleFiles('photos',files);
 }
 case 'open':{let v=await read(tab,id);if(!v)throw Error('Запись не найдена.');return start(v,tab==='templates')}
 case 'delete':dialog('Удалить '+(tab==='projects'?'проект':'макет')+'?','<p>Запись исчезнет с этого устройства. Исходные фотографии в медиатеке сохранятся.</p>'+btn('erase:'+id,'Удалить','Trash2','danger')+btn('close','Отмена'));return;
 case 'erase':await write(tab==='projects'?[['projects',id,true],['list',id,true]]:[['templates',id,true]]);modal.close();return home();
 case 'options':dialog('Проект',btn('rename','Переименовать','Pencil')+btn('template','Сохранить макет','Save')+btn('clone','Создать копию проекта','Copy')+btn('backup','Скачать копию проекта','Archive')+btn('settings','Настройки','Settings'));return;
 case 'clone':await save();modal.close();return start({...p,name:p.name+' · копия'});
 case 'rename':return nameDialog(false);
 case 'template':return nameDialog(true);
 case 'saveName':case 'saveTemplate':{
  const name=$('[data-key=title]').value.trim();if(!name)return;
  if(a==='saveName'){p.name=name;header();await save()}else await write([['templates',{...p,id:uid(),time:Date.now(),name,photos:[],idx:0,side:false}]]);
  modal.close();toast('Сохранено');return;
 }
 case 'restore':$('#restore').click();return;
 case 'backup':return backup();
 case 'font':$('#fontFile').click();return;
 case 'add':$(p.side?'#backImage':'#photos').click();return;
 case 'export':{
  const l=layout(p);page=clamp(page,0,l.pages-1);
  dialog('Печать и экспорт','<p>'+l.w+' × '+l.h+' мм · страниц '+l.pages+'. Для печати используйте PDF. Снимки берутся из оригиналов.</p>'+btn('file:pdf','PDF · все страницы','FileDown','primary')+btn('file:jpg','JPEG · лист '+(page+1),'Image')+btn('file:png','PNG · лист '+(page+1),'Image')+(l.pages>1?btn('showPage','Выбрать лист в предпросмотре','Layers'):'')+'<p>Проверьте размер бумаги и поля в настройках принтера. Для печати откройте PDF и выберите масштаб 100 %.</p>');return;
 }
 case 'file':return exportFile(id);
 case 'share':if(ready)await navigator.share({files:[ready]});return;
 case 'showPage':modal.close();onSheet=true;break;
 case 'sheet':layout(p);onSheet=true;window.scrollTo(0,0);break;
 case 'card':onSheet=false;break;
 case 'front':case 'back':p.side=a==='back';onSheet=false;break;
 case 'photo':p.idx=Number(id);if(p.monthly)month=p.idx%12;onSheet=false;break;
 case 'prev':case 'next':{const d=a==='next'?1:-1;if(onSheet){let n=layout(p).pages;page=(page+d+n)%n}else{month=(month+d+12)%12;p.idx=p.photos.length?month%p.photos.length:0}break}
 case 'remove':dialog('Убрать снимок?','<p>Он исчезнет только из этого проекта.</p>'+btn('drop','Убрать','Trash2','danger')+btn('close','Отмена'));return;
 case 'drop':modal.close();if(p.side)p.back=null;else p.photos.splice(p.idx,1);p.idx=clamp(p.idx,0,Math.max(0,p.photos.length-1));cache.clear();break;
 case 'rotate':current().turn=(current().turn+1)%4;onSheet=false;break;
 case 'reset':Object.assign(current(),{zoom:1,x:0,y:0,turn:0});break;
 case 'noFrame':p.edge=p.bottom=0;break;
 case 'centerText':p.tx=p.ty=.5;onSheet=false;break;
 case 'swap':
  if(p.k==='photo'){dialog('Повернуть лист',btn('turnKeep','Сохранить кадр с поворотом','RotateCw','primary')+btn('turnCrop','Оставить фото и изменить кадр','Crop')+'<p>Первый вариант повернёт готовый отпечаток целиком. Во втором можно заново выбрать кадр пальцами.</p>');return}
  [p.w,p.h]=[p.h,p.w];break;
 case 'turnKeep':modal.close();p.turned=!p.turned;break;
 case 'turnCrop':modal.close();if(!p.turned)[p.w,p.h]=[p.h,p.w];p.turned=false;break;
 case 'prevPhoto':case 'nextPhoto':{const i=p.idx+(a==='prevPhoto'?-1:1);if(!p.photos[i])return;[p.photos[p.idx],p.photos[i]]=[p.photos[i],p.photos[p.idx]];p.idx=i;break}
 default:return;
 }
 strip();controls();redraw();save();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||busy)return;action(...b.dataset.act.split(':')).catch(e=>{if(e.name!=='AbortError')fail(e)})});
document.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.key;if(!k||busy)return;
 if(k==='color'){localStorage.color=el.value;theme();return}
 if(!p||k==='title')return;
 let v=el.value;
 if(el.type==='number'||el.type==='range'){if(!el.validity.valid||!v)return;v=Number(v)}
 if(el.type==='checkbox')v=el.checked;
 if(k==='preset'){if(v==='custom')return;p.turned=false;[p.w,p.h]=v.split('x').map(Number)}
 else if(k.startsWith('q.')){let q=current();if(!q)return;q[k.slice(2)]=v;if(k==='q.fit')Object.assign(q,{zoom:1,x:0,y:0})}
 else{if(k==='edge'&&p.bottom===p.edge)p.bottom=v;p[k]=v}
 if(['preset','paper','monthly','q.fit'].includes(k))controls();
 if(k==='edge')$('[data-key=bottom]').value=p.bottom;
 if(k==='text')onSheet=false;
 redraw();later();
});
document.addEventListener('change',e=>{
 const el=e.target;if(el.type==='number'&&(!el.value||!el.validity.valid)){controls();toast('Проверьте допустимый размер или количество.')}
 if(el.type==='number'&&['w','h'].includes(el.dataset.key)&&$('[data-key=preset]'))$('[data-key=preset]').value='custom';
});
let chosen=[];
modal.addEventListener('close',()=>{if(!modal.open)chosen=[]});
document.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return;
 e.preventDefault();if(!busy&&!modal.open)document.body.classList.add('dragging');
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')});
document.addEventListener('drop',e=>{
 e.preventDefault();document.body.classList.remove('dragging');
 if(busy||modal.open)return;
 const files=Array.from(e.dataTransfer.files);if(!files.length)return;
 handleFiles(files.length===1&&/\.plm$/i.test(files[0].name)?'restore':p?.side?'backImage':'photos',files).catch(fail);
});
for(const id of ['photos','backImage','fontFile','restore'])$('#'+id).onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
 await handleFiles(id,files).catch(fail);
};
async function handleFiles(id,files){
 if(busy||!files.length)return;
 if(!p&&id==='photos'){
  chosen=files;
  dialog('Выберите формат','<p>Выбрано фото — '+files.length+'</p><div class="picker">'+Object.keys(formats).map(k=>btn('choose:'+k,formats[k][0],k==='four'?'Grid2x2':kinds[k][2])).join('')+'</div>');
  return;
 }
 wait('Открываю файлы');
 try{
  if(id==='restore'){const restored=await restore(files[0]);if(p)await save();start(restored);modal.close();return}
  if(id==='fontFile'){let font=await addFont(files[0],files[0].name);if(p){p.font=font;controls();redraw();save()}modal.close();toast('Шрифт добавлен');return}
  const first=p.photos.length;let errors=0;
  if(id==='photos'&&p.photos.length+files.length>250)throw Error('Для одного проекта выберите до 250 снимков. Большую партию разделите на несколько проектов.');
  for(let i=0;i<files.length;i++){
   $('#progress').textContent='Снимок '+(i+1)+' из '+files.length;
   try{const q=await photo(files[i]);if(id==='backImage')p.back=q;else p.photos.push(q)}catch{errors++}
  }
  if(p.photos.length>first)p.idx=first;
  onSheet=p.k==='polar'&&p.paper==='100x150'&&p.w===45&&p.h===54.6;strip();controls();redraw();await save();modal.close();
  if(errors)dialog('Часть фото не открылась','<p>Не удалось прочитать снимков: '+errors+'. Попробуйте сохранить их как JPEG или PNG.</p>'+btn('close','Понятно'));
 }catch(e){fail(e)}finally{busy=false}
};
window.addEventListener('resize',()=>{if(p)redraw()});
(async()=>{
 theme();miniApp?.init();db=await connect();
 for(const f of await read('fonts'))try{await useFont(f)}catch{}
 await home();
 if(!miniApp&&window.isSecureContext&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>offline=true).catch(()=>{});
 }
})().catch(fail);
