// Telegram integration is loaded only by tg.html. No bot credentials or photo uploads.
(function(){
 const app=window.Telegram?.WebApp;
 if(!app || (!app.initData && (!app.platform || app.platform==='unknown')))return;
 const root=document.documentElement;
 const can=v=>app.isVersionAtLeast(v);
 function attempt(fn){try{fn()}catch{/* native controls are optional */}}
 const tg=window.LavkaTelegram={
  dark:()=>localStorage.dark===undefined?app.colorScheme==='dark':localStorage.dark==='1',
  theme(dark){
   const header=dark?'#2c2630':'#ffffff',bg=dark?'#1d1921':'#fffbfc';
   attempt(()=>{if(can('6.9'))app.setHeaderColor(header)});
   attempt(()=>{if(can('6.1'))app.setBackgroundColor(bg)});
   attempt(()=>{if(can('7.10'))app.setBottomBarColor(bg)});
  },
  init(){
   const modal=document.querySelector('#modal');
   const back=()=>{
    if(busy)return;
    if(modal.open)modal.close();
    else if(p&&onSheet)action('card').catch(fail);
    else if(p)action('home').catch(fail);
    else if(tab!=='new')action('tab','new').catch(fail);
   };
   const update=()=>{
    const active=!!p||tab!=='new'||modal.open;
    if(can('6.1'))attempt(()=>active?app.BackButton.show():app.BackButton.hide());
    if(can('7.7'))attempt(()=>p?app.disableVerticalSwipes():app.enableVerticalSwipes());
   };
   function safe(){
    for(const dir of ['top','bottom','left','right']){
     const inset=(app.safeAreaInset?.[dir]||0)+(app.contentSafeAreaInset?.[dir]||0);
     root.style.setProperty('--mini-'+dir,inset+'px');
    }
   }
   safe();root.classList.add('mini-app');
   attempt(()=>app.onEvent('safeAreaChanged',safe));
   attempt(()=>app.onEvent('contentSafeAreaChanged',safe));
   attempt(()=>app.onEvent('themeChanged',()=>{theme();header()}));
   attempt(()=>app.onEvent('deactivated',()=>{if(p)save()}));
   attempt(()=>{if(can('6.1'))app.BackButton.onClick(back)});
   attempt(()=>{if(can('7.0'))app.SettingsButton.onClick(()=>{if(!busy&&!modal.open)action('settings').catch(fail)}).show()});
   const changes=new MutationObserver(update);
   changes.observe(modal,{attributes:true,attributeFilter:['open']});
   changes.observe(document.getElementById('main'),{childList:true});
   let previous=false;
   const warning=()=>{
    const active=busy||!!p&&document.getElementById('saved')?.textContent?.includes('Сохраняю');
    if(!!active===previous)return;
    previous=!!active;
    if(can('6.2'))attempt(()=>active?app.enableClosingConfirmation():app.disableClosingConfirmation());
   };
   const watch=new MutationObserver(warning);
   watch.observe(document.getElementById('main'),{childList:true,subtree:true});
   watch.observe(modal,{attributes:true,attributeFilter:['open']});
   update();attempt(()=>app.ready());attempt(()=>app.expand());
  }
 };
})();