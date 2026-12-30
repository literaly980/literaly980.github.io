'use strict';
const fields={
 sku:'Артикул|код товара|код|sku|vendor code|id|артикул продавца|номенклатурный номер',
 price:'Цена|price|цена продажи|стоимость|цена за штуку|розничная цена|цена руб|розница|цена за единицу|цена $|цена €|цена rub|цена usd|цена eur|price usd|price eur|цена руб шт',
 name:'Название|наименование|товар|наименование товара|название товара|title|name|product',
 stock:'Остаток|количество|остатки|кол во|количество шт|qty|stock|quantity',
 cost:'Себестоимость|закупка|закупочная цена|цена закупки|cost',
 old:'Старая цена|цена до скидки|цена без скидки|old price|oldprice',
 cur:'Валюта|currency|код валюты',ean:'Штрихкод|штрих код|ean|barcode|gtin|ean13|ean 13',
 link:'Ссылка|url|ссылка на товар|адрес товара|link',pic:'Фото|изображение|ссылка на фото|image|picture',
 unit:'Ед изм|единица измерения|единица|unit|ед',pack:'Упаковка шт|штук в упаковке|кратность|pack',
 min:'Мин партия|минимальная партия|минимальный заказ|moq',reserve:'Резерв|в резерве|reserved',
 weight:'Вес кг|масса кг|вес г|weight',gross:'Вес брутто кг|масса брутто кг|gross kg',
 length:'Длина см|длина мм|length',width:'Ширина см|ширина мм|width',height:'Высота см|высота мм|height',
 brand:'Бренд|марка|brand',category:'Категория|группа|category',start:'Начало акции|дата начала акции|sale start',
 end:'Конец акции|дата окончания акции|sale end',vat:'НДС %|ставка ндс|ват %|vat rate',
 lead:'Срок поставки дней|срок поставки дн|lead time',discount:'Скидка %|скидка|discount',
};
const clean=s=>String(s??'').trim().toLowerCase().replace(/ё/g,'е').replace(/[.,()_₽/–\-]+/g,' ').replace(/\s+/g,' ').trim();
function detect(h){
 const cols=h.map(clean),m={};
 for(let [key,names] of Object.entries(fields)){
  let aliases=names.split('|').map(clean),idx=cols.findIndex(c=>aliases.includes(c));
  if(idx>=0)m[key]=idx;
 }
 return m
}
function amount(v){
 let s=String(v??'').trim().replace(/\s*(?:₽|руб\.?|р\.|RUB|USD|EUR|\$|€|%)$/i,'').trim();
 if(!/^[+-]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(s))return NaN;
 let n=Number(s.replace(/\s/g,'').replace(',','.'));return Math.abs(n)<=1e12?n:NaN
}
function moment(v){
 let t=v.trim().match(/^(?:(\d{4})-(\d{2})-(\d{2})|(\d{2})[./](\d{2})[./](\d{4}))$/);
 if(!t)return NaN;
 let y=+(t[1]||t[6]),m=+(t[2]||t[5]),d=+(t[3]||t[4]),a=Date.UTC(y,m-1,d),b=new Date(a);
 return b.getUTCMonth()===m-1&&b.getUTCDate()===d?a:NaN
}
const codeDigits=s=>s.replace(/[\s-]/g,'');
const codeShape=s=>/^(?:\d{8}|\d{12,14})$/.test(codeDigits(s));
function badCode(s){
 let seq=codeDigits(s).split('').reverse();
 return codeShape(s)&&seq.reduce((sum,c,i)=>sum+Number(c)*(i%2?3:1),0)%10!==0
}
function validWeb(s){
 try{const u=new URL(s);return /^https?:\/\//i.test(s)&&!!u.hostname&&!/\s/.test(s)&&!u.username&&!u.password}catch{return false}
}
function currency(s){
 let c=String(s||'').trim().toUpperCase();
 return ({'₽':'RUB','РУБ':'RUB','РУБ.':'RUB','Р.':'RUB','RUR':'RUB','€':'EUR','$':'USD'})[c]||c
}
const moneyCode=v=>currency((String(v).match(/(?:₽|руб\.?|р\.|RUB|USD|EUR|\$|€)\s*$/i)||[''])[0]);
const rules=[];
function rule(id,field,title,tip,test,example,level='check'){
 rules.push({id,field,title,tip,test,example,level})
}
const stop='stop';
rule('missing','sku','Нет артикула','Заполните ключ. Строка исключена из сравнения.',r=>!r.sku.trim(),{sku:''},stop);
rule('dup','sku','Артикул повторяется','Уточните вариант товара или объедините позиции. Не выбираем первую строку за вас.',(r,x)=>x.rep>1,{_rep:2},stop);
rule('space','sku','Пробел по краю артикула','Уберите внешние пробелы перед импортом.',r=>r.sku!==r.sku.trim(),{sku:' A'});
rule('invisible','sku','Невидимый символ в артикуле','Перепечатайте код без скрытых знаков.',r=>/[\u200b-\u200f\ufeff\u2060]/.test(r.sku),{sku:'A\u200b'},stop);
rule('alphabet','sku','Смешаны кириллица и латиница','Сверьте похожие буквы А, В, С и О с источником.',r=>/[а-яё]/i.test(r.sku)&&/[a-z]/i.test(r.sku),{sku:'AА1'});
rule('sci','sku','Код похож на экспоненту','Импортируйте колонку как текст, проверьте исходные цифры.',r=>/^\d+([,.]\d+)?e[+-]\d+$/i.test(r.sku.trim()),{sku:'2E+15'},stop);
rule('longcode','sku','Длинный цифровой артикул','Excel может округлить код длиннее 15 цифр. Храните его как текст.',r=>/^\d{16,}$/.test(r.sku.trim()),{sku:'1234567890123456'});
rule('codesplit','sku','В коде перенос строки','Проверьте, не попали ли два артикула в одну ячейку.',r=>/[\n\r\t]/.test(r.sku),{sku:'1\n2'},stop);
rule('placeholder','sku','Вместо кода заглушка','Запросите постоянный идентификатор.',r=>/^(-+|нет|n\/a|null|н\/д)$/i.test(r.sku.trim()),{sku:'N/A'},stop);
rule('formula','sku','Формула в ключе или цене','Скопируйте вычисленные значения. Формулы здесь не запускаются.',r=>[r.sku,r.price].some(s=>/^\s*=/.test(s)),{price:'=A1'},stop);
rule('blank','price','Цена не заполнена','Получите цену у поставщика. Пропуск не равен нулю.',r=>!r.price.trim(),{price:''},stop);
rule('number','price','Цена не распознана','Оставьте одно число, например 1 299,90.',r=>!!r.price.trim()&&(!Number.isFinite(amount(r.price))||/%/.test(r.price)),{price:'от 150'},stop);
rule('zero','price','Нулевая цена','Проверьте подарок или пропуск цены.',r=>amount(r.price)===0,{price:'0'},stop);
rule('negative','price','Отрицательная цена','Отделите возвраты от прайса.',r=>amount(r.price)<0,{price:'-3'},stop);
rule('precision','price','Цена точнее сотых','Согласуйте правило округления до сравнения.',r=>/[.,]\d{3,}/.test(r.price),{price:'10.555'},stop);
rule('codeMissing','cur','Валюта пропущена','Укажите код валюты для этой строки.',r=>!r.cur.trim()&&!moneyCode(r.price),{cur:''},stop);
rule('codeFormat','cur','Нестандартный код валюты','Уточните трёхбуквенный код или знак ₽, $ или €.',r=>!!r.cur.trim()&&!/^[A-Z]{3}$/.test(currency(r.cur)),{cur:'доллар'},stop);
rule('codeConflict','cur','Разная валюта в цене и столбце','Исправьте обозначение, пересчёта курса здесь нет.',r=>!!r.cur.trim()&&!!moneyCode(r.price)&&moneyCode(r.price)!==currency(r.cur),{price:'15 €',cur:'RUB'},stop);
rule('nameless','name','Пустое название','Добавьте имя товара, чтобы его можно было найти.',r=>!r.name.trim(),{name:''});
rule('html','name','Разметка в названии','Выгрузите текст без HTML-тегов.',r=>/<\/?[a-z][^>]*>/i.test(r.name),{name:'<b>Чай</b>'});
rule('copy','name','Название совпадает с кодом','Добавьте тип и вариант товара.',r=>!!r.name.trim()&&clean(r.name)===clean(r.sku),{name:'AA-1'});
rule('nameBreak','name','Перенос в названии','Замените перевод строки пробелом для однострочного импорта.',r=>/[\r\n]/.test(r.name),{name:'Кофе\n100 г'});
rule('emptybrand','brand','Бренд пропущен','Проверьте требования витрины к бренду.',r=>!r.brand.trim(),{brand:''});
rule('emptycategory','category','Пропущена категория','Укажите раздел каталога.',r=>!r.category.trim(),{category:''});
rule('emptyunit','unit','Нет единицы измерения','Уточните, за что указана цена.',r=>!r.unit.trim(),{unit:''},stop);
rule('stockformat','stock','Остаток не задан числом','Для статуса наличия используйте отдельный столбец.',r=>!Number.isFinite(amount(r.stock)),{stock:'есть'});
rule('stockminus','stock','Отрицательный остаток','Проверьте списания склада.',r=>amount(r.stock)<0,{stock:'-1'});
rule('fraction','stock','Дробное количество в штуках','Сверьте единицу измерения или округление.',r=>/^(шт|штука|pcs)$/.test(clean(r.unit))&&amount(r.stock)%1>0,{unit:'шт',stock:'1,5'});
rule('reserve','reserve','Некорректный резерв','Укажите неотрицательное количество в резерве.',r=>!(amount(r.reserve)>=0),{reserve:'-3'});
rule('over','reserve','Резерв больше остатка','Сопоставьте склад и уже принятые заказы.',r=>amount(r.reserve)>amount(r.stock),{reserve:'9',stock:'4'});
rule('pack','pack','Некорректная кратность упаковки','Укажите целое количество от одной штуки.',r=>!(amount(r.pack)>0&&Number.isInteger(amount(r.pack))),{pack:'0'});
rule('min','min','Некорректный минимум заказа','Проверьте размер минимальной партии.',r=>!(amount(r.min)>0),{min:'-1'});
rule('multiple','min','Партия не кратна упаковке','Проверьте возможность продажи неполной упаковки.',r=>amount(r.pack)>1&&Number.isInteger(amount(r.pack))&&amount(r.min)%amount(r.pack)>0,{min:'5',pack:'4'});
rule('enough','min','Остаток меньше минимальной партии','Уточните возможность отгрузки или предзаказа.',r=>amount(r.stock)>0&&amount(r.stock)<amount(r.min),{stock:'2',min:'3'});
rule('cost','cost','Неверная себестоимость','Укажите затраты в валюте продажи.',r=>!(amount(r.cost)>=0),{cost:'?'});
rule('loss','cost','Продажа ниже себестоимости','Проверьте цену и условия распродажи.',r=>amount(r.price)>0&&amount(r.cost)>amount(r.price),{cost:'201'});
rule('noMargin','cost','Цена равна себестоимости','Проверьте, за счёт чего покрываются расходы.',r=>amount(r.price)>0&&amount(r.cost)===amount(r.price),{cost:'100'});
rule('old','old','Неверная цена до скидки','Уберите пустую акцию или проверьте исходную цену.',r=>!!r.old.trim()&&!(amount(r.old)>0),{old:'-2'});
rule('fake','old','Старая цена ниже текущей','Проверьте направление скидки и порядок колонок.',r=>amount(r.old)>0&&amount(r.old)<amount(r.price),{old:'50'});
rule('disc','discount','Процент скидки вне диапазона','Укажите значение от 0 до 100.',r=>!!r.discount.trim()&&!(amount(r.discount)>=0&&amount(r.discount)<=100),{discount:'102%'});
rule('discountValue','discount','Скидка не сходится с ценой','Сверьте процент от старой цены. Допуск 0,5 процентного пункта.',r=>amount(r.old)>0&&Math.abs(100*(1-amount(r.price)/amount(r.old))-amount(r.discount))>.500001,{old:'200',discount:'45'});
rule('discountBase','discount','Нет базы скидки','Для проверки акции добавьте цену до скидки.',r=>amount(r.discount)>0&&!String(r.old||'').trim(),{discount:'25',old:''});
rule('vat','vat','Неясная ставка НДС','Проверьте формат процента или укажите «Без НДС».',r=>!/^без ндс$/i.test(r.vat.trim())&&!(amount(r.vat)>=0&&amount(r.vat)<=100),{vat:'110%'});
rule('start','start','Не распознано начало акции','Запишите дату текстом в формате ДД.ММ.ГГГГ или ГГГГ-ММ-ДД.',r=>!!r.start.trim()&&!Number.isFinite(moment(r.start)),{start:'31.02.2026'});
rule('end','end','Не распознан конец акции','Уточните дату окончания, например 31.01.2027.',r=>!!r.end.trim()&&!Number.isFinite(moment(r.end)),{end:'2027-13-01'});
rule('reverse','end','Конец акции раньше начала','Сверьте даты и год акции.',r=>r.start&&moment(r.start)>moment(r.end),{start:'2027-05-10',end:'2027-05-09'});
rule('delivery','lead','Неверный срок поставки','Проверьте количество дней или перенесите интервал в текст.',r=>!(amount(r.lead)>=0),{lead:'-1'});
rule('noean','ean','Штрихкод пропущен','Заполните код, если он нужен для продажи.',r=>!r.ean.trim(),{ean:''});
rule('eanShape','ean','Необычный формат GTIN','Для GTIN нужны 8, 12, 13 или 14 цифр. Проверьте ведущие нули.',r=>!!r.ean.trim()&&!codeShape(r.ean),{ean:'12345'});
rule('eanSum','ean','Контрольная цифра GTIN не сходится','Сверьте штрихкод с упаковкой.',r=>badCode(r.ean),{ean:'4006381333932'});
rule('shared','ean','Один штрихкод у разных артикулов','Проверьте соответствие варианта и кода.',(r,x)=>x.shared,{_shared:true,ean:'4006381333931'});
rule('link','link','Некорректный адрес товара','Укажите полный адрес http или https без пробелов и данных входа.',r=>!validWeb(r.link),{link:'javascript:void(0)'});
rule('pic','pic','Нет корректного адреса фото','Проверьте URL главного фото. Загрузки по адресу не происходит.',r=>!validWeb(r.pic),{pic:'фото.png'});
rule('tracking','link','Метки рекламы в адресе','Проверьте, нужен ли UTM или идентификатор клика в прайсе.',r=>/[?&](utm_\w+|gclid|yclid)=/i.test(r.link),{link:'https://example.org/?utm_source=ref'});
rule('weight','weight','Неверный вес','Укажите положительный вес в единицах заголовка.',r=>!(amount(r.weight)>0),{weight:'0'});
rule('gross','gross','Брутто меньше нетто','Проверьте вес упаковки и единицы измерения.',(r,x)=>x.kg&&amount(r.gross)<amount(r.weight),{weight:'2',gross:'1',_kg:true});
for(let [k,title,tip] of [['length','длина','длину'],['width','ширина','ширину'],['height','высота','высоту']]){
 rule(k,k,'Не указана положительная '+title,'Проверьте '+tip+' упаковки для расчёта доставки.',r=>!(amount(r[k])>0),{[k]:'0'})
}
