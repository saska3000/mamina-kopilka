/* Разбор распознанного скриншота банковской истории в список операций.
   words: [{t, x0, y0, x1, y1}] — слова с рамками; W — ширина картинки.
   today: Date; prevDate: 'YYYY-MM-DD' | null — дата из предыдущего скриншота. */
(function (root) {
  var MONTHS = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];
  var MONTH_RE = /(\d{1,2})\s*(январ|феврал|марта?|апрел|ма[яй]|июн|июл|августа?|сентябр|октябр|ноябр|декабр)[а-яё]*/i;

  var CATS = [
    { id: 'food', name: 'Продукты', kind: 'need', color: '#4fae80' },
    { id: 'cafe', name: 'Кафе и доставка еды', kind: 'want', color: '#f0875a' },
    { id: 'market', name: 'Маркетплейсы и одежда', kind: 'want', color: '#a27ad4' },
    { id: 'transport', name: 'Транспорт и такси', kind: 'need', color: '#6a8bd6' },
    { id: 'home', name: 'Дом и ЖКХ', kind: 'need', color: '#c0966a' },
    { id: 'phone', name: 'Связь и интернет', kind: 'need', color: '#45adb9' },
    { id: 'health', name: 'Здоровье и аптека', kind: 'need', color: '#ec6a83' },
    { id: 'beauty', name: 'Красота', kind: 'want', color: '#de85bb' },
    { id: 'fun', name: 'Развлечения и подписки', kind: 'want', color: '#e2a92f' },
    { id: 'transfer', name: 'Переводы людям', kind: 'need', color: '#959bb2' },
    { id: 'cash', name: 'Наличные', kind: 'need', color: '#878c9c' },
    { id: 'save', name: 'Отложено', kind: 'save', color: '#2f9e6f' },
    { id: 'other', name: 'Другое', kind: 'need', color: '#b3abba' },
    { id: 'income', name: 'Поступления', kind: 'income', color: '#2f9e6f' }
  ];

  var RULES = [
    ['save', /копилк|вклад|накопит|сберегат|между своими|на свой сч|инвесткопилк/],
    ['cash', /наличн|банкомат|\batm\b|снятие/],
    ['food', /супермаркет|продукт|пят[её]рочк|магнит|перекр[её]ст|лента|ашан|auchan|дикси|вкусвилл|вкус вилл|spar|спар|о.?кей|metro c|светофор|магнолия|верный|азбука вкуса|globus|глобус|мясн|пекарн|хлеб|овощ|фрукт|рынок|ярче|монетка|самокат|samokat|купер|kuper|сбермаркет|лавка|гастроном|бакале/],
    ['cafe', /ресторан|кафе|кофе|coffee|cofix|шоколадниц|вкусно и точка|kfc|ростикс|rostic|бургер|burger|додо|dodo|пицц|pizza|суши|ролл|теремок|фастфуд|фаст.?фуд|столов|яндекс еда|delivery|деливери|kitchen|бистро|шаурм|блин/],
    ['market', /wildberries|вайлдберриз|\bwb\b|ozon|озон|яндекс маркет|market|aliexpress|алиэкспресс|lamoda|ламода|маркетплейс|одежд|обув|аксессуар|детский мир|спортмастер|gloria|zara|befree|ostin|остин|снежная королева|мегамаркет/],
    ['transport', /такси|taxi|яндекс go|yandex go|яндекс со\b|uber|ситимобил|метрополитен|\bметро\b|транспорт|автобус|тройка|ржд|аэрофлот|авиа|\bазс\b|бензин|лукойл|роснефть|газпромнефть|топлив|парковк|каршеринг|делимобиль|электрич/],
    ['home', /жкх|жку|коммунал|квартплат|электроэнерг|энергосбыт|мосэнерго|водоканал|леруа|leroy|\bоби\b|ikea|икеа|hoff|хофф|для дома|хозтовар|fix ?price|фикс прайс|галамарт|ремонт|управляющ|газ\b/],
    ['phone', /мтс|\bmts\b|билайн|beeline|мегафон|megafon|теле2|tele2|\bt2\b|ростелеком|yota|йота|интернет|мобильн|связь/],
    ['health', /аптек|apteka|ригла|горздрав|36[,.]6|здоров|клиник|стоматолог|медиц|врач|анализ|инвитро|invitro|гемотест|самсон|лекарств/],
    ['beauty', /красот|салон|парикмах|барбер|маникюр|косметик|золотое яблоко|летуаль|л.этуаль|letoile|рив гош|подружка|\bspa\b|\bспа\b/],
    ['fun', /кино|театр|музей|концерт|билет|подписк|кинопоиск|okko|окко|\bivi\b|\bиви\b|яндекс плюс|netflix|spotify|apple\.com|itunes|google play|игр|развлеч|отдых|книг|литрес|litres|цвет|флор|подар/],
    ['transfer', /перевод|сбп|клиенту|по номеру/]
  ];

  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }

  function guessCat(name, hint, sign) {
    if (sign > 0) return 'income';
    var s = norm(name + ' | ' + (hint || ''));
    for (var i = 0; i < RULES.length; i++) if (RULES[i][1].test(s)) return RULES[i][0];
    return 'other';
  }

  function iso(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function parseDateLine(text, today) {
    var s = norm(text).trim();
    if (/^сегодня/.test(s)) return iso(today);
    if (/^вчера/.test(s)) { var y = new Date(today); y.setDate(y.getDate() - 1); return iso(y); }
    var m = s.match(MONTH_RE);
    if (!m) return null;
    var day = +m[1];
    if (day < 1 || day > 31) return null;
    var mon = -1, stem = m[2];
    for (var i = 0; i < MONTHS.length; i++) if (stem.indexOf(MONTHS[i]) === 0) { mon = i; }
    if (mon < 0) return null;
    // Строка-дата короткая: «2 декабря, среда» или «Среда, 2 декабря 2026»
    if (s.replace(m[0], '').replace(/[^а-яa-z]/g, '').length > 14) return null;
    var yr = today.getFullYear();
    var ym = s.match(/(20\d\d)/);
    if (ym) yr = +ym[1];
    else if (mon > today.getMonth()) yr -= 1;
    return iso(new Date(yr, mon, day));
  }

  // «-1 247,50 Р», «+48 500 ©», «—864,20» → {sign, value}
  function parseAmount(text) {
    var s = String(text).replace(/[—–−‒]/g, '-').replace(/[oOоО](?=\d)/g, '0');
    if (/%|:/.test(s)) return null;
    var m = s.match(/([+-]*)\s*(\d{1,3}(?:[  ]\d{3})+|\d+)(?:\s?[,.]\s?(\d{2}))?/);
    if (!m) return null;
    var whole = +m[2].replace(/[  ]/g, '');
    var kop = m[3] ? +m[3] : 0;
    var value = whole + kop / 100;
    if (!(value > 0) || value > 5e6) return null;
    var tail = s.slice(m.index + m[0].length);
    var hasCur = /[₽рpР©®№]|руб/.test(tail) || /₽/.test(s);
    var sign = m[1].indexOf('+') >= 0 ? 1 : -1;
    var sure = hasCur || !!m[3] || m[1].length > 0;
    return { sign: sign, value: Math.round(value * 100) / 100, sure: sure };
  }

  function cleanWord(t) { if (/^[₽№©®]+$/.test(t)) return 'Р'; return String(t).replace(/^[^0-9A-Za-zА-Яа-яЁё+\-—–−"«(]+/, '').replace(/[|_]+$/g, ''); }
  function hasLetters(s, n) { return (String(s).match(/[A-Za-zА-Яа-яЁё]/g) || []).length >= (n || 2); }

  function lines(words) {
    if (!words.length) return [];
    var hs = words.map(function (w) { return w.y1 - w.y0; }).sort(function (a, b) { return a - b; });
    var mh = hs[Math.floor(hs.length / 2)] || 20;
    var sorted = words.slice().sort(function (a, b) { return (a.y0 + a.y1) - (b.y0 + b.y1); });
    var out = [];
    sorted.forEach(function (w) {
      var yc = (w.y0 + w.y1) / 2;
      var L = out.length ? out[out.length - 1] : null;
      if (L && Math.abs(yc - L.yc) < mh * 0.55) { L.ws.push(w); L.yc = (L.yc * (L.ws.length - 1) + yc) / L.ws.length; }
      else out.push({ ws: [w], yc: yc });
    });
    out.forEach(function (L) {
      L.ws.sort(function (a, b) { return a.x0 - b.x0; });
      L.text = L.ws.map(function (w) { return w.t; }).join(' ').replace(/\s+/g, ' ').trim();
      L.x0 = L.ws[0].x0; L.x1 = L.ws[L.ws.length - 1].x1;
      L.h = Math.max.apply(null, L.ws.map(function (w) { return w.y1 - w.y0; }));
    });
    return out;
  }

  var JUNK = /баланс|остаток|доступно|итого|всего|расходы за|доходы за|кешбэк|кэшбэк|бонус|спасибо|история|поиск|фильтр|все операции|платежи|главная|кредитная|дебетовая|выписк/;

  function parse(words, W, today, prevDate) {
    today = today || new Date();
    var ws = words.map(function (w) { return { t: cleanWord(w.t), x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 }; })
      .filter(function (w) { return w.t && /[0-9A-Za-zА-Яа-яЁё]/.test(w.t); })
      // значки-кружки слева распознаются как «Oo», «@» — отбрасываем
      .filter(function (w) { return !(w.t.length <= 3 && !/\d/.test(w.t) && w.x1 < W * 0.15); });
    var split = W * 0.58;
    var left = lines(ws.filter(function (w) { return w.x0 < split; }));
    var rws = ws.filter(function (w) { return w.x0 >= split; });
    var right = lines(rws);

    var marks = [];
    left.forEach(function (L) { var d = parseDateLine(L.text, today); if (d) { L.date = d; marks.push(L); } });

    // где обычно стоит значок ₽ (отдельным «словом» Р, ©, №…)
    var curX = [];
    right.forEach(function (R) { var last = R.ws[R.ws.length - 1]; if (R.ws.length > 1 && !/\d/.test(last.t) && last.t.length <= 3) curX.push(last.x0); });
    curX.sort(function (a, b) { return a - b; });
    var cx = curX.length ? curX[Math.floor(curX.length / 2)] : null;
    var amounts = [];
    right.forEach(function (R) {
      var txt = R.text, last = R.ws[R.ws.length - 1];
      // ₽ прочитан как цифра и прилип к сумме: «3 118 ₽» → «31182»
      // …но только если рядом нет отдельного значка ₽ (иначе рамка числа просто широкая)
      var curNear = rws.some(function (w2) { return w2 !== last && !/\d/.test(w2.t) && w2.t.length <= 3 && w2.x0 > last.x0 && Math.abs((w2.y0 + w2.y1) / 2 - R.yc) < R.h; });
      if (cx !== null && !curNear && /\d$/.test(last.t) && last.x1 > cx + R.h * 0.3) txt = txt.slice(0, -1) + ' ₽';
      var a = parseAmount(txt);
      if (a) { a.yc = R.yc; a.h = R.h; amounts.push(a); }
    });

    var used = {};
    var ops = [];
    amounts.forEach(function (a) {
      var near = left.filter(function (L) {
        return !L.date && hasLetters(L.text, 2) && Math.abs(L.yc - a.yc) < Math.max(a.h, L.h) * 1.9;
      });
      if (!near.length) return;
      var above = near.filter(function (L) { return L.yc <= a.yc + a.h * 0.35; });
      var nameL = above.length ? above[above.length - 1] : near[0];
      if (used[nameL.yc]) return;
      var below = near.filter(function (L) { return L.yc > nameL.yc; });
      var hintL = below.length ? below[0] : null;
      if (JUNK.test(norm(nameL.text))) return;
      if (!a.sure && !hintL) return;
      used[nameL.yc] = 1; if (hintL) used[hintL.yc] = 1;
      var date = prevDate || null;
      marks.forEach(function (M) { if (M.yc < a.yc) date = M.date; });
      var name = nameL.text.replace(/\s+[.…]+$/, '').trim();
      var hint = hintL ? hintL.text : '';
      ops.push({ date: date, name: name, hint: hint, amount: a.value, sign: a.sign, cat: guessCat(name, hint, a.sign) });
    });
    var lastDate = marks.length ? marks[marks.length - 1].date : prevDate;
    return { ops: ops, lastDate: lastDate || null };
  }

  root.BankParse = { parse: parse, guessCat: guessCat, CATS: CATS, parseAmount: parseAmount, parseDateLine: parseDateLine, iso: iso };
})(typeof window !== 'undefined' ? window : globalThis);
