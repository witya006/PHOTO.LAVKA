'use strict';
const kinds={
 photo:['Фотопечать','10 × 15 и свой размер','Image',100,150,0,0],
 polar:['Polaroid','Классическая рамка','Camera',89,108,6,23],
 mini:['Instax','Мини-карточки','GalleryVertical',54,86,4,16],
 collage:['Коллаж','Несколько кадров','LayoutGrid',100,150,2,2],
 strip:['Фотолента','Серия снимков','Film',50,150,3,9],
 sticker:['Стикеры','Наклейки 2,5 × 2,5 см','Sticker',25,25,0,0],
 flag:['Флажки','Для гирлянд','Flag',80,120,0,0],
 game:['Карточки для игр','Лицо и оборот','WalletCards',63,88,0,0],
 calendar:['Календарь','Год или 12 месяцев','CalendarDays',210,297,0,0],
 visit:['Визитки','Фото и контакты','IdCard',90,50,0,0],
 custom:['Макеты','Свои пропорции','Layers',70,100,0,0]
};
const papers={'90x130':'9 × 13 см','150x200':'15 × 20 см','100x150':'10 × 15 см','130x180':'13 × 18 см','148x210':'A5','210x297':'A4','297x420':'A3'};
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function defaults(k){
 const [name,,,w,h,edge,bottom]=kinds[k];
 return {k,name,w,h,turned:false,edge,bottom,bg:'#ffffff',ink:'#46293b',font:'Arial',size:k==='visit'?4:5,
 text:'',tx:.5,ty:k==='visit'?.5:bottom>=8?1-bottom/h/2:.84,
 radius:0,notch:20,shape:'tail',cols:k==='strip'?1:2,rows:k==='strip'?3:2,gap:2,
 paper:['photo','calendar','collage'].includes(k)?'exact':'210x297',wide:false,margin:0,space:2,cuts:!['photo','calendar','collage'].includes(k),
 year:new Date().getFullYear(),monthly:false,opacity:88,duplex:k==='game',photos:[],back:null,idx:0,side:false};
}
function grid(p){return ['collage','strip'].includes(p.k)?p.cols*p.rows:1}
function items(p){
 let a=[];
 if(p.k==='calendar'&&p.monthly)return Array.from({length:12},(_,i)=>({ids:[p.photos.length?i%p.photos.length:-1],month:i}));
 if(grid(p)>1){for(let i=0;i<p.photos.length;i+=grid(p))a.push({ids:p.photos.slice(i,i+grid(p)).map((_,j)=>i+j)});}
 else p.photos.forEach((v,i)=>{for(let n=0;n<v.copies;n++)a.push({ids:[i]})});
 return a.length?a:[{ids:[]}];
}
const printW=p=>p.turned?p.h:p.w,printH=p=>p.turned?p.w:p.h;
function layout(p){
 if(p.turned)p={...p,w:p.h,h:p.w,turned:false};
 let [w,h]=p.paper==='exact'?[p.w,p.h]:p.paper.split('x').map(Number);
 if(p.wide&&p.paper!=='exact')[w,h]=[h,w];
 const m=p.paper==='exact'?0:p.margin,g=p.space;
 const nx=Math.floor((w-2*m+g+1e-6)/(p.w+g)),ny=Math.floor((h-2*m+g+1e-6)/(p.h+g));
 if(nx<1||ny<1)throw Error('Изделие не помещается. Выберите лист побольше, поверните его или уменьшите поля.');
 const a=items(p),cap=nx*ny,duplex=p.k==='game'&&p.duplex;
 return {w,h,nx,ny,g,a,cap,duplex,pages:Math.ceil(a.length/cap)*(duplex?2:1),x:(w-nx*p.w-(nx-1)*g)/2,y:(h-ny*p.h-(ny-1)*g)/2};
}
function slots(p){
 const many=['collage','strip'].includes(p.k),cols=many?p.cols:1,rows=many?p.rows:1;
 const w=(p.w-2*p.edge-(cols-1)*p.gap)/cols,h=(p.h-p.edge-p.bottom-(rows-1)*p.gap)/rows;
 if(w<1||h<1)throw Error('Уменьшите рамку или промежутки между снимками.');
 return Array.from({length:cols*rows},(_,i)=>({x:p.edge+(i%cols)*(w+p.gap),y:p.edge+Math.floor(i/cols)*(h+p.gap),w,h}));
}
function shape(c,p){
 const w=p.w,h=p.h,r=Math.min(p.radius,w/2,h/2);c.beginPath();
 if(p.k==='flag'){
  const n=Math.min(p.notch,h);
  c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,p.shape==='tail'?h:h-n);c.lineTo(w/2,p.shape==='tail'?h-n:h);c.lineTo(0,p.shape==='tail'?h:h-n);
 }else{c.moveTo(r,0);c.arcTo(w,0,w,h,r);c.arcTo(w,h,0,h,r);c.arcTo(0,h,0,0,r);c.arcTo(0,0,w,0,r)}
 c.closePath();
}
function frame(q,b){
 const odd=q.turn%2,w=odd?q.h:q.w,h=odd?q.w:q.h;
 const s=(q.fit?Math.min:Math.max)(b.w/w,b.h/h)*q.zoom;
 const dx=Math.abs(w*s-b.w)/2,dy=Math.abs(h*s-b.h)/2;
 return {s,dx,dy,x:b.x+b.w/2+q.x*dx,y:b.y+b.h/2+q.y*dy};
}
function picture(c,q,b,img){
 const f=frame(q,b);c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();c.translate(f.x,f.y);c.rotate(q.turn*Math.PI/2);
 c.drawImage(img,-q.w*f.s/2,-q.h*f.s/2,q.w*f.s,q.h*f.s);c.restore();
}
const months='Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ');
function calendar(c,p,month){
 const single=p.monthly,n=single?1:3,rows=single?1:4,w=p.w*.94/n,h=p.h*.52/rows,x=p.w*.03,y=p.h*.46;
 c.save();c.globalAlpha=p.opacity/100;c.fillStyle=p.bg;c.fillRect(0,y-p.h*.075,p.w,p.h*.615);c.restore();
 c.fillStyle=p.ink;c.textAlign='center';c.textBaseline='middle';
 const font=(size,bold=false)=>c.font=(bold?'bold ':'')+size+'px "'+p.font+'",sans-serif';
 font(p.h*.038,true);c.fillText(String(p.year),p.w/2,y-p.h*.035);
 for(let j=0;j<(single?1:12);j++){
  const m=single?month:j,xx=x+(j%n)*w,yy=y+Math.floor(j/n)*h,d=Math.min(h/9,w/11);
  font(d*1.17,true);c.fillText(months[m],xx+w/2,yy+h*.09,w*.92);
  const first=(new Date(p.year,m,1).getDay()+6)%7,days=new Date(p.year,m+1,0).getDate();
  for(let i=0;i<7+first+days;i++){
   if(i>=7&&i<7+first)continue;
   font(d*.83,i<7);c.fillStyle=i%7>4?'#c23669':p.ink;
   c.fillText(i<7?['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]:String(i-6-first),xx+(i%7+.5)*w/7,yy+h*(.22+Math.floor(i/7)*.115));
  }c.fillStyle=p.ink;
 }
}
function caption(c,p){
 if(!p.text)return null;
 const lines=p.text.split('\n'),x=p.tx*p.w,y=p.ty*p.h,lh=p.size*1.23;
 c.fillStyle=p.ink;c.font=p.size+'px "'+p.font+'",sans-serif';c.textAlign='center';c.textBaseline='middle';
 let w=0;lines.forEach((line,i)=>{w=Math.max(w,c.measureText(line).width);c.fillText(line,x,y+(i-(lines.length-1)/2)*lh,p.w*.96)});
 return {x,y,w:Math.min(w,p.w*.96),h:lh*lines.length};
}
function placeholder(c,b){
 c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();c.translate(b.x,b.y);c.scale(b.w,b.h);
 let g=c.createLinearGradient(0,0,.7,1);g.addColorStop(0,'#ffe7ce');g.addColorStop(1,'#e69ec4');c.fillStyle=g;c.fillRect(0,0,1,1);
 c.fillStyle='#fff3cc';c.beginPath();c.ellipse(.72,.3,.11,.11*b.w/b.h,0,0,7);c.fill();
 for(const [color,y] of [['#c884a4',.59],['#895778',.8]]){c.fillStyle=color;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(.35,y-.42,.55,y+.35,1,y-.14);c.lineTo(1,1);c.lineTo(0,1);c.fill()}
 c.restore();
}
async function card(c,p,item,back,preview,get){
 c.save();if(p.turned){c.translate(p.h,0);c.rotate(Math.PI/2)}shape(c,p);c.clip();c.fillStyle=p.bg;c.fillRect(0,0,p.w,p.h);
 let boxes=back?[{x:0,y:0,w:p.w,h:p.h}]:slots(p),hit=[];
 for(let i=0;i<boxes.length;i++){
  const q=back?p.back:p.photos[item.ids[i]],b=boxes[i];
  if(q)picture(c,q,b,await get(q));else if(preview&&!p.photos.length&&!p.text)placeholder(c,b);
  hit.push({q,b});
 }
 if(p.k==='calendar')calendar(c,p,item.month||0);
 const text=back?null:caption(c,p);c.restore();
 return {hit,text};
}
async function sheet(c,p,l,page,get){
 let back=l.duplex&&page%2===1,first=Math.floor(page/(l.duplex?2:1))*l.cap;
 for(let i=0;i<l.cap&&first+i<l.a.length;i++){
  let x=l.x+i%l.nx*(printW(p)+l.g),y=l.y+Math.floor(i/l.nx)*(printH(p)+l.g);
  if(back)x=l.w-x-p.w;
  c.save();c.translate(x,y);await card(c,p,l.a[first+i],back,false,get);
  if(p.cuts){if(p.turned){c.translate(p.h,0);c.rotate(Math.PI/2)}shape(c,p);c.strokeStyle='#999';c.lineWidth=.12;c.stroke()}
  c.restore();
 }
}
function surface(canvas,w,h,scale){
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext('2d',{alpha:false});if(!c)throw Error('Недостаточно памяти. Закройте другие вкладки и повторите.');
 c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.scale(canvas.width/w,canvas.height/h);c.imageSmoothingQuality='high';return c;
}
function asBlob(c,type='image/jpeg',quality=.97){return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Не удалось создать изображение. Попробуйте меньший лист.')),type,quality))}
function jpegDpi(bytes,dpi){
 const jfif=new Uint8Array([255,224,0,16,74,70,73,70,0,1,1,1,dpi>>8,dpi&255,dpi>>8,dpi&255,0,0]);
 const skip=bytes[2]===255&&bytes[3]===224&&bytes[6]===74?4+bytes[4]*256+bytes[5]:2;
 return new Blob([bytes.slice(0,2),jfif,bytes.slice(skip)],{type:'image/jpeg'});
}
// Each sheet is one full-resolution JPEG. PDF page dimensions are in points.
function pdf(pages,w,h){
 const out=[],pos=[0];let length=0;
 function add(v){if(typeof v==='string')v=new TextEncoder().encode(v);out.push(v);length+=v.size??v.length}
 function obj(n,s){pos[n]=length;add(n+' 0 obj\n'+s+'\nendobj\n')}
 add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 const W=(w*72/25.4).toFixed(5),H=(h*72/25.4).toFixed(5);
 pages.forEach(({blob,width,height},i)=>{
  let n=3+i*3,cmd='q '+W+' 0 0 '+H+' 0 0 cm /Im Do Q\n';
  obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Im '+(n+2)+' 0 R >> >> /Contents '+(n+1)+' 0 R >>');
  obj(n+1,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'endstream');
  pos[n+2]=length;add((n+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Width '+width+' /Height '+height+' /Length '+blob.size+' >>\nstream\n');add(blob);add('\nendstream\nendobj\n');
 });
 const start=length;add('xref\n0 '+pos.length+'\n0000000000 65535 f \n');
 pos.slice(1).forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'));
 add('trailer\n<< /Size '+pos.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(out,{type:'application/pdf'});
}
