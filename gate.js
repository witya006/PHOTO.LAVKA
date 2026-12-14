(() => {
  const tg=window.Telegram?.WebApp, endpoint='https://photolavka-access.h9ztd6k9hf.workers.dev';
  const byId=id=>document.getElementById(id);
  const panel=byId('access'), title=byId('access-title'), text=byId('access-hint');
  const link=byId('access-link'), retry=byId('access-retry');
  const bot='https://t.me/photolavka_app_bot?startapp';
  let running, loaded=false, lastCheck=0, permitted=false;
  document.documentElement.classList.toggle('dark',tg?.colorScheme==='dark');
  try { tg?.ready(); tg?.expand(); } catch {}
  function show(heading,hint,url='',label='',canRetry=false) {
    permitted=false;
    byId('modal').close();
    panel.hidden=false;
    title.textContent=heading;
    text.textContent=hint;
    link.hidden=!url;
    link.href=url||bot;
    link.textContent=label;
    retry.hidden=!canRetry;
    for (const el of document.body.children) if (el!==panel) el.inert=true;
  }
  link.onclick=e=>{
    if(tg?.initData && tg.openTelegramLink) {
      try {tg.openTelegramLink(link.href);e.preventDefault()} catch {}
    }
  };
  const reopen=()=>show('Войдите через Telegram','Откройте мастерскую из своего аккаунта. Пароль и код из SMS не нужны.',bot,'Открыть в Telegram');
  const failed=()=>show('Не удалось проверить подписку','Проверьте интернет и повторите попытку. Ваши проекты остаются на устройстве.','','',true);
  function start(editor) {
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(new Blob([editor],{type:'text/javascript'}));
      const script=document.createElement('script');
      script.onload=()=>{URL.revokeObjectURL(url);resolve()};
      script.onerror=()=>{URL.revokeObjectURL(url);reject(Error('load'))};
      script.src=url;document.head.appendChild(script);
    });
  }
  async function check() {
    if(!tg?.initData) {reopen();return false}
    if(!permitted) show('Проверяем подписку','Подтверждаем ваш аккаунт в Telegram…');
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
    try {
      const res=await fetch(endpoint+(loaded?'/check':'/open'),{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'text/plain'},body:tg.initData,signal:abort.signal
      });
      if(res.status===401) {
        show('Откройте мастерскую заново','Закройте это окно и снова запустите приложение в Telegram. Так мы подтвердим ваш аккаунт.',bot,'Открыть в Telegram');
        return false;
      }
      const data=await res.json();
      if(res.status===403) {
        if(data.blocked) show('Доступ закрыт','Обратитесь к администратору канала PHOTO.LAVKA.','','',true);
        else if(/^https:\/\/t\.me\/\+[a-zA-Z0-9_-]+$/.test(data.invite))
          show('Мастерская для подписчиков','Подпишитесь на канал «Приложение Photo.Lavka», затем вернитесь сюда. Если вы отправили заявку, дождитесь её одобрения.',data.invite,'Перейти в канал',true);
        else failed();
        return false;
      }
      if(!res.ok || data.allowed!==true) throw Error();
      if(!loaded){
        if(typeof data.editor!=='string'||!data.editor.length) throw Error();
        await start(data.editor);loaded=true;
      }
      lastCheck=Date.now();permitted=true;
      panel.hidden=true;
      for (const el of document.body.children) el.inert=false;
      return true;
    } catch {failed();return false}
    finally {clearTimeout(timer)}
  }
  function verify(){
    if(!running)running=check().finally(()=>{running=null});
    return running;
  }
  retry.onclick=verify;
  window.lavkaVerify=verify;
  function resume(){
    if (tg?.initData && (!permitted || Date.now()-lastCheck>10000)) verify();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume()});
  window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
  tg?.onEvent?.('activated',resume);
  setInterval(()=>{if(!document.hidden&&permitted&&Date.now()-lastCheck>=240000)verify()},30000);
  verify();
})();
