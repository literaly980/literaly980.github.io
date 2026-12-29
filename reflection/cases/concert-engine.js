// Reflection. Один и тот же расчёт для браузера и Apps Script.
// В новой Google Таблице запустите concertDemo, задайте время в B2 и повторите запуск.
// Демо работает только с двумя созданными им листами. Внешних запросов и рассылки нет.
function clock54(total) {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}
function stage54(value) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(String(value).trim());
  if (!match || Number(match[1]) > 23) throw Error('Укажите время в формате ЧЧ:ММ.');
  const start = Number(match[1])*60 + Number(match[2]);
  if (start < 17*60) throw Error('Зал открывается для команды в 15:30. Начать можно с 17:00.');
  if (start+75 > 21*60+30) throw Error('Сцена нужна к 21:30. С учётом смены оборудования последнее начало в 20:15.');
  const times = [-90,-30,0,60,75].map(offset => clock54(start+offset));
  const names = ['Саундчек', 'Вход зрителей', 'Концерт «Эхо»', 'Конец концерта', 'Сцена свободна'];
  return {
    id:'E01', start:times[2], minutes:start,
    rows:names.map((name,i)=>[name,times[i]]),
    brief:'14 августа · зал «Орбита» · МСК\n\nКоманда, «Эхо» начинаем в '+times[2]+'. Саундчек в '+times[0]+', зрителей запускаем в '+times[1]+'. Завершаем в '+times[3]+', к '+times[4]+' освобождаем сцену. Следующий артист выходит в 21:30.'
  };
}
function concertDemo() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  const lock=LockService.getDocumentLock();
  lock.waitLock(5000);
  try {
    const inputName='Эхо · вход', outputName='Эхо · план', mark='Reflection / E01 / v1';
    let input=ss.getSheetByName(inputName), output=ss.getSheetByName(outputName);
    if ((input || output) && !(input && output && input.getRange('A1').getValue()===mark &&
        output.getRange('A1').getValue()===mark && input.getRange('A2').getValue()==='E01')) {
      throw Error('Имена заняты другими листами. Откройте новую пустую таблицу.');
    }
    if (!input) {
      input=ss.insertSheet(inputName);
      input.getRange('A1:B2').setNumberFormat('@').setValues([[mark,'Начало, МСК'],['E01','19:30']]);
      input.autoResizeColumns(1,2);
      output=ss.insertSheet(outputName);
      output.getRange('A1').setValue(mark);
      output.setColumnWidth(1,200);
      output.setColumnWidth(2,390);
    }
    const plan=stage54(input.getRange('B2').getDisplayValue());
    const rows=[['Событие','Время, МСК']].concat(plan.rows,[['Сообщение',plan.brief]]);
    const range=output.getRange(2,1,rows.length,2);
    if (JSON.stringify(range.getDisplayValues())===JSON.stringify(rows)) {
      ss.toast('Изменений нет. Дубли не созданы.');
      return;
    }
    range.setNumberFormat('@').setValues(rows).setWrap(true);
    SpreadsheetApp.flush();
    ss.toast('План обновлён. Проверьте лист «Эхо · план».');
  } finally { lock.releaseLock(); }
}