// Visual entitlement is read from the receipts ledger, never from invoice_closed.
let starInfo=null,starLock=false,starSlug='',starRows=[],starPage=0;
const starState={paid:'Оплачено',refunded:'Возврат выполнен',refunding:'Проверить возврат',review:'Нужна проверка'};
const starError={PRICE:'Проверьте количество и сумму.',MEMBER:'Сначала подтвердите подписку на канал.',OFF:'Покупка отключена или цена изменилась.',JOIN:'Сначала войдите в сезон.',CLOSED:'Продажи завершены.',RATE:'Подождите минуту.',OWNED:'Покупка уже есть. Обновите статус.',AUTH:'Заново откройте приложение через Telegram.',OTHER:'У бота уже есть другой webhook. Он не изменён.',BOT:'Токен другого бота.',HOOK:'Получение платежей пока не настроено.',CONFIG:'Проверьте секреты функции.'};
async function starReq(action,args={}){
 const res=await fetch(baseURL+'stars',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,action,...args}),signal:AbortSignal.timeout(22000)}),j=await res.json();
 if(!res.ok||j.error)throw Error(starError[j.error]||'Нет подтверждения от сервера. Проверьте историю перед повтором.');return j
}
async function starSync(){const d=await starReq('status');starInfo=d;if(active()&&$('extras').querySelector('.banner'))$('extras').innerHTML=deck(data);document.body.classList.toggle('aurora',!!d.owned);return d}
function receipt(r){return `<small>${new Date(r.received).toLocaleString('ru-RU')} · ${r.sku==='tickets'?'Билеты × '+Number(r.amount)/25:r.sku==='test'?'Тест':r.sku==='aurora'?'Аврора':r.sku==='pass01'?'Premium Gift Pass':'Проверка'} · ${Number(r.amount)} ★ · ${starState[r.state]||'—'}</small>`}
function starPanel(d){const test=d.sku==='test',frame=d.sku==='aurora';
 const product=test?'<h3>Тест владельца</h3><p>Это настоящее списание 1 ★ без награды. Для проверки интерфейса используйте примерку в Gift Pass.</p>'+button('Открыть счёт · 1 ★','starBuy',false,'wide'):frame?'<h3>Рамка «Аврора»</h3><p>Сияние вокруг аватара до конца сезона 01. Без игровых преимуществ.</p>'+(d.owned?'Активна':d.sale&&active()?button('Оплатить · '+d.price+' ★','starBuy',false,'primary'):'Недоступна'):'';
 panel('Telegram Stars',(active()?button(d.premium?'Premium активен · открыть':'Premium Gift Pass · условия','premium',false,'sun wide'):'')+(product?'<section>'+product+'</section>':'')+'<h3>Мои платежи</h3>'+(d.mine.map(receipt).join('')||'<p>Платежей пока нет</p>')+button('Обновить статус','stars',false,'wide')+'<p>Если Stars списались, не платите повторно. Помощь и возврат: /paysupport в @GiftDefenceBot. Возврат отключает купленное оформление или аннулирует купленные билеты до закрытия приёма.</p>'+(d.owner?buttons([['История и возвраты','starList:0'],['Настроить webhook','starConnect']]):''))}
async function starAction(a,b){if(starLock)return;starLock=true;
 try{
 if(a==='starTickets')return await ticketPicker();
 if(a==='starTicketPay')return await ticketInvoice();
 if(a==='starTicketCheck')return await ticketCheck();
 if(a==='stars')return starPanel(await starSync());
 if(a==='starConnect'){if(!data.admin||!confirm('Подключить сообщения и платежи @GiftDefenceBot к GiftDrop? Продолжайте только если у бота нет другого обработчика, включая polling.'))return;
 const d=await starReq('connect');return notice(d.connected?'Telegram подтвердил адрес webhook. Проверьте /paysupport в боте.':'Подключение не подтверждено.')}
 if(a==='starBuy'){
 if(ticketPending)return ticketCheck();const d=starInfo;if(!d?.sku||b&&b!==d.sku||!b&&d.sku==='pass01')return notice('Обновите условия покупки.');if(ticketPending)return ticketCheck();if(starSlug)return notice('Счёт уже открыт. Проверьте историю.');const {url}=await starReq('invoice',{sku:d.sku,price:d.price});const u=new URL(url);if(u.origin!=='https://t.me'||!/^\/(?:\$|invoice\/)[\w-]+$/.test(u.pathname))throw Error('Неверный счёт');starSlug=u.pathname.replace(/^\/(?:\$|invoice\/)/,'');
 if(!post('web_app_open_invoice',{slug:starSlug})){starSlug='';return notice('Откройте приложение в свежей версии Telegram.');}notice('После оплаты проверьте статус. Пока сервер не подтвердил платёж, не платите повторно.');return}
 if(a==='starRefund'){
 const r=starRows[Number(b)];if(!r||!data.admin||!confirm(`Вернуть ${r.amount} ★ пользователю ${r.buyer}?\n${r.charge}\nЕсли статус неясен, сначала сверьте операции в Telegram.`))return;
 await starReq('refund',{charge:r.charge,buyer:r.buyer});await starSync();b=starPage;a='starList'}
 if(a==='starList'){starPage=Number(b)||0;starRows=(await starReq('history',{page:starPage})).list;
 panel('Платежи · '+(starPage+1),starRows.map((r,i)=>`<section><b>ID ${escapeText(r.buyer)}</b>${receipt(r)}<small>${escapeText(r.charge)}</small>`+(r.state==='refunded'?'':button('Вернуть '+r.amount+' ★','starRefund:'+i,false,'wide'))+'</section>').join('')+(!starRows.length?'<p>Нет операций.</p>':'')+button('Назад',starPage?'starList:'+(starPage-1):'stars')+button('Далее','starList:'+(starPage+1),starRows.length<20))}
 }catch(e){notice(Object.values(starError).includes(e.message)?e.message:'Сервер не подтвердил операцию. Обновите статус перед повтором. Если было списание — /paysupport.')}finally{starLock=false}}
async function starClosed(e){if(!starSlug||e?.slug!==starSlug)return;starSlug='';if(ticketPending){if(e.status==='cancelled'||e.status==='failed'){ticketPending='';return notice(e.status==='failed'?'Оплата не прошла. Если Stars списаны, проверьте историю.':'Оплата отменена.')}ticketCheck().catch(()=>notice('Проверьте статус покупки. Не платите повторно.'));return}if(e.status==='cancelled')return notice('Оплата отменена.');const old=starInfo?.mine?.[0]?.received;for(const delay of [0,1300,2800]){if(delay)await new Promise(r=>setTimeout(r,delay));try{const d=await starSync();if(d.premium&&active()&&$('sheet').open&&$('title').textContent==='Premium Gift Pass'){passScreen(data.profile,level(data.profile));return notice('Premium активен. Выберите стиль на золотой дорожке.')}if(d.mine[0]?.received!==old){if($('sheet').open&&$('title').textContent==='Telegram Stars')starPanel(d);return notice(starState[d.mine[0]?.state]||'Обновите статус.')}}catch{}}notice('Подтверждения пока нет. Обновите статус, не оплачивайте повторно.')}

let ticketPending='';
function ticketBar(){return starInfo?.ticketsEnabled?button(`<svg aria-hidden="true" viewBox="0 0 28 28" stroke-width="1.7"><path d="M4 5h20a2 2 0 0 1 2 2v4a3 3 0 0 0 0 6v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a3 3 0 0 0 0-6V7a2 2 0 0 1 2-2Z"/><path d="M18 5v18" stroke-dasharray="3 2"/><path d="m10.5 9 1.4 3 3 .5-2.2 2.2.5 3.2-2.7-1.6-2.7 1.6.5-3.2-2.2-2.2 3-.5Z" fill="#ffb644" stroke-width="1"/></svg><span>Купить билеты</span><b>25 ★ / шт. ›</b>`,'starTickets',false,'sun tdBuy'):''}
async function ticketPicker(){
 if(ticketPending)return ticketCheck();
 const d=await starSync();if(!active()||!d.ticketsEnabled||!d.sale)return notice('Покупка билетов закрыта.');
 if(!d.ticketSale||checked!==true)return panel('Купить билеты','<p>Подпишитесь на @giftdefence, затем вернитесь на главную и нажмите «Обновить» для проверки подписки.</p>'+channel+button('На главную','home',false,'wide'));
 panel('Купить билеты',`<div class="tdCard"><div class="line"><b>Билеты · Сезон 01</b><small>25 ★ / шт.</small></div><div class="tdQty"><button id="tdLess" aria-label="Минус один">−</button><input id="tdN" value="1" autocomplete="off" inputmode="numeric" aria-label="Количество от 1 до 100"><button id="tdMore" aria-label="Плюс один">+</button></div><div class="tdPacks">${[1,5,10,25,50,100].map(n=>`<button data-qty="${n}">${n}</button>`).join('')}</div><p class="line">Итого <b class="tdSum" id="tdTotal"></b></p><small>Выберите количество или введите от 1 до 100.</small></div><p>Участвовать можно бесплатно. Каждый билет даёт дополнительный шанс, но не гарантирует выигрыш. Нужна подтверждённая подписка на @giftdefence до конца сезона.</p>`+button('Открыть счёт','starTicketPay',false,'sun wide')+button('История платежей','stars',false,'wide')+'<p>Оплата разовая. Номера появятся в профиле после подтверждения. При возврате до закрытия приёма купленные билеты аннулируются. Помощь: /paysupport.</p>');
 const field=$('tdN'),pay=document.querySelector('[data-a="starTicketPay"]'),packs=[...document.querySelectorAll('[data-qty]')];
 function recalc(){const n=ticketQty();pay.disabled=!n;$('tdLess').disabled=n<=1;$('tdMore').disabled=n>=100;text('tdTotal',n?(n*25).toLocaleString('ru-RU')+' ★':'—');pay.textContent=n?'Открыть счёт · '+$('tdTotal').textContent:'Введите число от 1 до 100';for(const el of packs)el.setAttribute('aria-pressed',String(+el.dataset.qty===n))}
 function set(n){field.value=n;recalc()}
 field.oninput=recalc;field.onfocus=()=>field.select();$('tdLess').onclick=()=>set(ticketQty()-1);$('tdMore').onclick=()=>set(ticketQty()+1);for(const el of packs)el.onclick=()=>set(el.dataset.qty);recalc()
}
function ticketQty(){const v=$('tdN')?.value||'';return /^(?:[1-9]\d?|100)$/.test(v)?Number(v):0}
async function ticketInvoice(){
 if(ticketPending)return ticketCheck();if(starSlug)return notice('Счёт уже открыт.');const qty=ticketQty();if(!qty||!active())return;
 const field=$('tdN');const {url,id}=await starReq('invoice',{sku:'tickets',qty,price:qty*25});
 if(!$('sheet').open||field!==$('tdN')||ticketQty()!==qty)return notice('Количество изменилось. Проверьте сумму.');
 const u=new URL(url);if(!id||u.origin!=='https://t.me'||!/^\/(?:\$|invoice\/)[\w-]+$/.test(u.pathname))throw Error('URL');
 starSlug=u.pathname.replace(/^\/(?:\$|invoice\/)/,'');ticketPending=id;
 if(!post('web_app_open_invoice',{slug:starSlug})){starSlug=ticketPending='';return notice('Обновите Telegram.')}notice('Подтвердите сумму в Telegram.')
}
async function ticketCheck(){const id=ticketPending;if(!id)return;
 panel('Проверка покупки','<p>Ждём подтверждения от сервера. Не платите повторно.</p>'+button('Проверить оплату','starTicketCheck',false,'wide')+button('История платежей','stars',false,'wide'));
 for(const delay of [0,1200,2600]){if(delay)await new Promise(r=>setTimeout(r,delay));if(ticketPending!==id)return;const d=await starReq('ticketStatus',{id});if(ticketPending!==id)return;if(d.state==='pending')continue;
 ticketPending='';starSlug='';await api();if(!$('sheet').open||$('title').textContent!=='Проверка покупки')return;
 if(d.state==='paid')return panel('Билеты начислены',`<p>Куплено: ${Number(d.qty)} · ${Number(d.qty)*25} ★</p>`+button('Мои билеты','tickets:0',false,'sun wide')+button('Готово','close',false,'wide'));
 return panel('Статус покупки',`<p>${starState[d.state]||'Уточните статус'}. Помощь: /paysupport. Не платите повторно.</p>`+button('История платежей','stars',false,'wide'))}
 notice('Подтверждения пока нет. Если Stars списаны, напишите /paysupport.')}
