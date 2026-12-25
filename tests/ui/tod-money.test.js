// «Правда или действие» на деньги: цены и Банка в лобби, уговор с суммами, счётчик банка, штраф за пропуск, замена карточки без штрафа, итоги.
const { boot } = require('../tod-ui.js');
const res = []; const T = (n, c) => res.push((c ? 'PASS ' : 'FAIL ') + n); const errs = [];
const done = (A) => { errs.push(...A.errors); A.close(); };
const JAR = 'https://send.monobank.ua/jar/3NkzTFYRdJ';
const type = async (A, el, v) => { const set = Object.getOwnPropertyDescriptor(A.w.HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new A.w.Event('input', { bubbles: true })); await A.sleep(120); };
const price = (A, t) => A.D.querySelector(`.tod-price input[aria-label^="Цена пропуска: ${t}"]`);
const step = async (A, t, ms = 450) => { await A.sleep(550); await A.press(t, ms); };
const dare = async (A) => { await step(A, 'Действие'); await step(A, 'Легко'); };

(async () => {
  try {
    let A = await boot(); await A.toLobby();
    T('по умолчанию играют на позор: полей с ценой нет', !A.D.querySelector('.tod-price') && A.btn('На позор').getAttribute('aria-pressed') === 'true');
    await A.press('На деньги', 200);
    T('«На деньги»: цены 50 и 100, поле Банки пустое', price(A, 'Правда').value === '50' && price(A, 'Действие').value === '100' && A.D.querySelector('.tod-stake input[type="url"]').value === '');
    const url = () => A.D.querySelector('.tod-stake input[type="url"]');
    for (const bad of ['0', '', '1001', '12.5', 'абв']) {
      await type(A, price(A, 'Правда'), bad); await A.press('Начать игру', 200);
      T(`цена «${bad}» не принимается: причина на экране, уговор не открылся`, /Укажите цену пропуска/.test(A.text()) && !A.text().includes('Уговор перед игрой') && price(A, 'Правда').getAttribute('aria-invalid') === 'true');
    }
    await type(A, price(A, 'Правда'), '30');
    for (const bad of ['https://evil.example/jar/3NkzTFYRdJ', 'javascript:alert(1)', 'https://send.monobank.ua.evil.example/jar/3NkzTFYRdJ']) {
      await type(A, url(), bad); await A.press('Начать игру', 200);
      T(`чужая ссылка вместо Банки не принимается: ${bad.slice(0, 32)}`, /Это не похоже на ссылку Банки monobank/.test(A.text()) && !A.text().includes('Уговор перед игрой'));
    }
    await type(A, url(), JAR); await A.press('Начать игру', 400);
    T('уговор называет цены и предупреждает про 18+ и деньги', A.text().includes('правда — 30 грн, действие — 100 грн') && A.text().includes('ASK ME считает штрафы, но деньги не принимает') && !!A.btn('Нам есть 18, начать'));
    await A.press('Нам есть 18, начать', 600);
    const chip = () => A.D.querySelector('.tod-bank-chip');
    T('игра началась, в шапке банк 0 грн', A.hashNow() === '#/tod/play' && chip() && chip().textContent.includes('0 грн'));

    await step(A, 'Правда');
    T('на кнопке «Пропустить» цена правды', A.btn('Пропустить').textContent.includes('−30 грн') && !A.btn('Заменить'));
    await step(A, 'Пропустить');
    T('пропуск правды: банк 30 грн, ход у того же игрока, видна сумма штрафа', chip().textContent.includes('30 грн') && A.heading() === 'Ход игрока: Макс' && A.D.querySelector('.tod-stage-hint').textContent.includes('−30 грн в банк'));
    await dare(A); const first = A.cardBody();
    T('на карточке действия цена 100 грн и «Заменить»', A.btn('Пропустить').textContent.includes('−100 грн') && !!A.btn('Заменить'));
    await step(A, 'Заменить');
    T('замена: другая карточка, банк и число пропусков не изменились', A.cardBody() !== first && /^Действие/.test(A.cardBody()) && chip().textContent.includes('30 грн') && A.chickens()[0] === '🐔 1');
    await step(A, 'Выполнено'); await dare(A); await step(A, 'Выполнено'); // Макс и Аня выполнили по действию
    await step(A, 'Правда'); await step(A, 'Ответил(а)'); await dare(A);
    await A.sleep(550); await A.tap(chip(), 400);
    T('нажатие на банк показывает, кто сколько должен', A.text().includes('В банке 30 грн') && A.D.querySelectorAll('.tod-debts li').length === 2);
    await A.tap(A.D.querySelector('.viewport-popup-box button[aria-label="Закрыть"], .viewport-popup-box button'), 400);
    await step(A, 'Выполнено'); await step(A, 'Меню'); await A.press('Выйти', 600);
    const sec = () => A.D.querySelector('.tod-bank'); const links = () => [...sec().querySelectorAll('a')];
    T('итоги: банк 30 грн забирает Аня', A.hashNow() === '#/tod/results' && /30 грн/.test(sec().textContent) && sec().textContent.includes('Банк забирает Аня'));
    T('ссылка в Банку только у должника, с его суммой, в новой вкладке без передачи адреса', links().length === 1 && links()[0].href === JAR + '?a=30' && links()[0].rel === 'noopener noreferrer');
    await A.press('Показать QR-код Банки', 300);
    T('QR-код Банки нарисован', !!sec().querySelector('svg'));
    await A.press('Сыграть ещё', 500);
    T('«Сыграть ещё»: цены и Банка сохранились', price(A, 'Правда').value === '30' && url().value === JAR);
    done(A);

    A = await boot(); await A.toLobby(); await A.press('На деньги', 200); await A.startGame();
    await step(A, 'Правда'); await step(A, 'Меню');
    const warn = A.text().includes('Круг не доигран'); await A.press('Выйти', 600);
    T('никто не пропустил: «Банк пуст», ссылок нет', A.text().includes('Банк пуст') && !A.D.querySelector('.tod-bank a'));
    T('выход в начале круга без предупреждения о недоигранном круге', !warn);
    done(A);

    A = await boot({ lang: 'uk' }); await A.press('Правда чи дія', 500); await A.press('На гроші', 200); await A.press('Почати гру', 500);
    T('украинский: лобби и уговор на деньги без русских букв', !/[ыэъё]/i.test(A.D.querySelector('.tod-stake').textContent + A.D.querySelector('.tod-pact').textContent));
    done(A);
  } catch (e) { T('сценарий выполнился без исключений: ' + (e && e.stack), false); }
  console.log(res.join('\n')); console.log('--- captured runtime errors: ' + errs.length); errs.slice(0, 5).forEach(e => console.log(e));
  process.exit(res.some(l => l.startsWith('FAIL')) || errs.length ? 1 : 0);
})();
