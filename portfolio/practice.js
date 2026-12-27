// Google Apps Script. Лист «Заказы» с заголовками ID, Клиент, Выручка, Расход.
// Запустите prepareSummary. Результат записывается только в новый лист.
function buildSummary(rows) {
  const ids = new Set()
  let duplicate = 0, invalid = 0, income = 0, expense = 0
  function amount(cell) {
    const s = String(cell ?? '').replace(/[ \u00a0]/g, '').replace(',', '.')
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null
    return Math.round(Number(s) * 100)
  }
  for (const [raw, client, gross, cost] of rows) {
    const id = String(raw ?? '').trim()
    const a = amount(gross), b = amount(cost)
    if (!id || !String(client ?? '').trim() || a === null || b === null) { invalid++; continue }
    if (ids.has(id)) { duplicate++; continue }
    ids.add(id)
    income += a
    expense += b
  }
  return [['Заказы', ids.size], ['Дубли', duplicate], ['Ошибки', invalid],
    ['Выручка', income / 100], ['Расходы', expense / 100], ['Прибыль', (income - expense) / 100]]
}
function prepareSummary() {
  const book = SpreadsheetApp.getActiveSpreadsheet()
  const src = book.getSheetByName('Заказы')
  if (!src) throw new Error('Создайте лист «Заказы»')
  const rows = src.getDataRange().getValues()
  if (rows.shift().slice(0,4).join('|') !== 'ID|Клиент|Выручка|Расход') throw new Error('Нужны столбцы ID, Клиент, Выручка, Расход')
  const summary = buildSummary(rows)
  const out = book.insertSheet()
  out.getRange(1,1,summary.length,2).setValues(summary)
  out.getRange(4,2,3,1).setNumberFormat('#,##0.00')
  out.autoResizeColumns(1,2)
}

(()=>{
 const q=id=>document.getElementById(id)
 function run(){
 const rows=q('rows28').value.split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split(';'))
 const summary=buildSummary(rows)
 q('report28').textContent=summary.slice(0,3).map(a=>a.join(' ')).join(' · ')+'\nПрибыль '+summary[5][1].toLocaleString('ru-RU')+' ₽'
 }
 function check(){
 const le=q('op28').value==='le',g=Number(q('guess28').value)
 q('num28').textContent=g
 q('code28').textContent='if guess '+(le?'<=':'<')+' 7:\n    print("Больше")\nelif guess > 7:\n    print("Меньше")\nelse:\n    print("Угадал!")'
 q('result28').textContent=g===7&&le?'Больше. Ошибка! Равенство уже попало в первую ветку. Верни знак <.':g<7?'Больше':g>7?'Меньше':'Угадал! Обе проверки ложны, поэтому сработал else.'
 }
 q('rows28').oninput=run;q('guess28').oninput=q('op28').onchange=check;run();check()
})()