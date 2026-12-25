// Visual entitlement is read from the receipts ledger, never from invoice_closed.
let starInfo=null,starLock=false,starSlug='',starRows=[],starPage=0;
const starState={paid:'Оплачено',refunded:'Возврат выполнен',refunding:'Проверить возврат',review:'Нужна проверка'};
const starError={OFF:'Покупка отключена или цена изменилась.',JOIN:'Сначала войдите в сезон.',CLOSED:'Продажи завершены.',RATE:'Подождите минуту.',OWNED:'Покупка уже есть. Обновите статус.',AUTH:'Заново откройте приложение через Telegram.',OTHER:'У бота уже есть другой webhook. Он не изменён.',BOT:'Токен другого бота.',HOOK:'Получение платежей пока не настроено.',CONFIG:'Проверьте секреты функции.'};
async function starReq(action,args={}){
 const res=await fetch(baseURL+'stars',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,action,...args}),signal:AbortSignal.timeout(22000)}),j=await res.json();
 if(!res.ok||j.error)throw Error(starError[j.error]||'Нет подтверждения от сервера. Проверьте историю перед повтором.');return j
}
async function starSync(){const d=await starReq('status');starInfo=d;if(active()&&$('extras').querySelector('.banner'))$('extras').innerHTML=deck(data);document.body.classList.toggle('aurora',!!d.owned);return d}
function receipt(r){return `<small>${new Date(r.received).toLocaleString('ru-RU')} · ${r.sku==='test'?'Тест':r.sku==='aurora'?'Аврора':r.sku==='pass01'?'Premium Gift Pass':'Проверка'} · ${Number(r.amount)} ★ · ${starState[r.state]||'—'}</small>`}
function starPanel(d){const test=d.sku==='test',frame=d.sku==='aurora';
 const product=test?'<h3>Тест владельца</h3><p>Это настоящее списание 1 ★ без награды. Для проверки интерфейса используйте примерку в Gift Pass.</p>'+button('Открыть счёт · 1 ★','starBuy',false,'wide'):frame?'<h3>Рамка «Аврора»</h3><p>Сияние вокруг аватара до конца сезона 01. Без игровых преимуществ.</p>'+(d.owned?'Активна':d.sale&&active()?button('Оплатить · '+d.price+' ★','starBuy',false,'primary'):'Недоступна'):'';
 panel('Telegram Stars',(active()?button(d.premium?'Premium активен · открыть':'Premium Gift Pass · условия','premium',false,'sun wide'):'')+(product?'<section>'+product+'</section>':'')+'<h3>Мои платежи</h3>'+(d.mine.map(receipt).join('')||'<p>Платежей пока нет</p>')+button('Обновить статус','stars',false,'wide')+'<p>Если Stars списались, не платите повторно. Помощь и возврат: /paysupport в @GiftDefenceBot. После возврата оформление отключается.</p>'+(d.owner?buttons([['История и возвраты','starList:0'],['Настроить webhook','starConnect']]):''))}
async function starAction(a,b){if(starLock)return;starLock=true;
 try{
 if(a==='stars')return starPanel(await starSync());
 if(a==='starConnect'){if(!data.admin||!confirm('Подключить сообщения и платежи @GiftDefenceBot к GiftDrop? Продолжайте только если у бота нет другого обработчика, включая polling.'))return;
 const d=await starReq('connect');return notice(d.connected?'Telegram подтвердил адрес webhook. Проверьте /paysupport в боте.':'Подключение не подтверждено.')}
 if(a==='starBuy'){
 const d=starInfo;if(!d?.sku||b&&b!==d.sku||!b&&d.sku==='pass01')return notice('Обновите условия покупки.');if(starSlug)return notice('Счёт уже открыт. Проверьте историю.');const {url}=await starReq('invoice',{sku:d.sku,price:d.price});const u=new URL(url);if(u.origin!=='https://t.me'||!/^\/(?:\$|invoice\/)[\w-]+$/.test(u.pathname))throw Error('Неверный счёт');starSlug=u.pathname.replace(/^\/(?:\$|invoice\/)/,'');
 if(!post('web_app_open_invoice',{slug:starSlug})){starSlug='';return notice('Откройте приложение в свежей версии Telegram.');}notice('После оплаты проверьте статус. Пока сервер не подтвердил платёж, не платите повторно.');return}
 if(a==='starRefund'){
 const r=starRows[Number(b)];if(!r||!data.admin||!confirm(`Вернуть ${r.amount} ★ пользователю ${r.buyer}?\n${r.charge}\nЕсли статус неясен, сначала сверьте операции в Telegram.`))return;
 await starReq('refund',{charge:r.charge,buyer:r.buyer});await starSync();b=starPage;a='starList'}
 if(a==='starList'){starPage=Number(b)||0;starRows=(await starReq('history',{page:starPage})).list;
 panel('Платежи · '+(starPage+1),starRows.map((r,i)=>`<section><b>ID ${escapeText(r.buyer)}</b>${receipt(r)}<small>${escapeText(r.charge)}</small>`+(r.state==='refunded'?'':button('Вернуть '+r.amount+' ★','starRefund:'+i,false,'wide'))+'</section>').join('')+(!starRows.length?'<p>Нет операций.</p>':'')+button('Назад',starPage?'starList:'+(starPage-1):'stars')+button('Далее','starList:'+(starPage+1),starRows.length<20))}
 }catch(e){notice(Object.values(starError).includes(e.message)?e.message:'Сервер не подтвердил операцию. Обновите статус перед повтором. Если было списание — /paysupport.')}finally{starLock=false}}
async function starClosed(e){if(!starSlug||e?.slug!==starSlug)return;starSlug='';if(e.status==='cancelled')return notice('Оплата отменена.');const old=starInfo?.mine?.[0]?.received;for(const delay of [0,1300,2800]){if(delay)await new Promise(r=>setTimeout(r,delay));try{const d=await starSync();if(d.premium&&active()&&$('sheet').open&&$('title').textContent==='Premium Gift Pass'){passScreen(data.profile,level(data.profile));return notice('Premium активен. Выберите стиль на золотой дорожке.')}if(d.mine[0]?.received!==old){if($('sheet').open&&$('title').textContent==='Telegram Stars')starPanel(d);return notice(starState[d.mine[0]?.state]||'Обновите статус.')}}catch{}}notice('Подтверждения пока нет. Обновите статус, не оплачивайте повторно.')}
