import { LINES } from '../game/bots';
const lang = new URLSearchParams(location.search).get('l');
const EN = ["I find this person very suspicious.","Why so quiet? Are you hiding something?","Your words don't add up.","I'm watching this one. Acting strange.","I know who I'm voting for.","No rush, let's hear everyone first.","Last night gave me a lot to think about.","I'm remembering who said what.","If we get it wrong, the mafia wins. Think carefully.","I'm not mafia, I'm sure of that.","Accusing me is easy, but where's your proof?","I have a serious reason. Vote against them!"];
const RU = ["Этот человек мне очень подозрителен.","Почему молчите? Что-то скрываете?","Ваши слова не сходятся.","Я слежу за этим игроком. Ведёт себя странно.","Я уже знаю, за кого проголосую.","Не будем спешить, выслушаем всех.","Прошлая ночь заставила меня задуматься.","Я запоминаю, кто что сказал.","Ошибёмся — победит мафия. Думайте.","Я не мафия, это точно.","Обвинить легко, но где доказательства?","У меня веские основания. Голосуйте против!"];
// [o'zbekcha, inglizcha, ruscha]
const D: [string, string, string][] = [
  ...LINES.map((x, i): [string, string, string] => [x, EN[i], RU[i]]),
  ["Tunda bir o'yinchini yo'q qiling. Kunduzi shubhani boshqalarga buring.", 'Eliminate one player at night. By day, shift suspicion.', 'Ночью уберите игрока. Днём отводите подозрения.'],
  ["Kuzating, mantiq bilan fikrlang va kunduzgi ovozda mafiyani toping.", 'Watch, reason, and vote out the mafia.', 'Наблюдайте, думайте и найдите мафию голосованием.'],
  ["Har tunda bir o'yinchini tekshiring: u mafiyami yoki yo'q.", 'Each night check whether a player is mafia.', 'Каждую ночь проверяйте, мафия ли игрок.'],
  ["Har tunda bir o'yinchini (o'zingizni ham) qutqaring. Ketma-ket ikki marta bittani emas.", 'Each night save a player (even yourself), never the same twice in a row.', 'Каждую ночь спасайте игрока (и себя), но не одного дважды подряд.'],
  ['Siz o\'yindan chiqdingiz. Endi kuzatuvchisiz.', 'You are out. You are now a spectator.', 'Вы выбыли и теперь наблюдаете.'],
  ['KARTAM tugmasi bilan rolingizni ko\'ring va «Tayyorman»ni bosing.', 'Check your role with MY CARD, then press Ready.', 'Посмотрите роль кнопкой «Карта» и нажмите «Готов».'],
  ['Atrofga qarang, tinglang. O\'yinchini bosib shubha bildirishingiz mumkin.', 'Look and listen. Tap a player to accuse.', 'Смотрите и слушайте. Нажмите на игрока, чтобы обвинить.'],
  ['Ovozingiz qabul qilindi. Boshqalarni kutamiz.', 'Vote accepted. Waiting for others.', 'Голос принят. Ждём остальных.'],
  ['Shubhali o\'yinchini tanlang va tasdiqlang.', 'Pick a suspect and confirm.', 'Выберите подозреваемого и подтвердите.'],
  ['Shahar uxlamoqda. Tong otishini kuting.', 'The town sleeps. Wait for morning.', 'Город спит. Ждите утра.'],
  ['Tanlov qabul qilindi. Tong otishini kuting.', 'Choice accepted. Wait for morning.', 'Выбор принят. Ждите утра.'],
  ['Qurbonni tanlang.', 'Choose a victim.', 'Выберите жертву.'], ['Kimni qutqarasiz?', 'Whom will you save?', 'Кого спасёте?'], ['Kimni tekshirasiz?', 'Whom will you check?', 'Кого проверите?'],
  ['Natijani ko\'ring va davom eting.', 'See the result and continue.', 'Посмотрите итог и продолжайте.'],
  ['Tunda hujum bo\'ldi, lekin doktor qurbonni qutqarib qoldi.', 'There was an attack, but the doctor saved the victim.', 'Было нападение, но доктор спас жертву.'],
  ['Hech kim o\'yindan chiqmadi.', 'Nobody left the game.', 'Никто не выбыл.'],
  ['Tunda faqat mafiya gaplasha oladi.', 'Only the mafia can talk at night.', 'Ночью говорит только мафия.'], ['O\'yindan chiqqanlar gapira olmaydi.', 'Eliminated players cannot talk.', 'Выбывшие не говорят.'],
  ['Mikrofon yoqildi. Xonadagilar sizni eshitadi.', 'Microphone on. The room can hear you.', 'Микрофон включён. Вас слышат.'],
  ['Siz allaqachon ovoz bergansiz.', 'You have already voted.', 'Вы уже голосовали.'], ['Ovoz berish bosqichi hali boshlanmadi.', 'Voting has not started.', 'Голосование ещё не началось.'],
  ['Telefonni gorizontal holatga buring', 'Turn your phone sideways', 'Поверните телефон горизонтально'], ['Vertikal davom etish', 'Stay vertical', 'Остаться вертикально'],
  ['Vaqt va rol sozlamalari keyingi o\'yindan kuchga kiradi.', 'Time and role settings apply next game.', 'Настройки времени и ролей — со следующей игры.'],
  ['Chiqqanning roli ochilsin', 'Reveal eliminated roles', 'Показывать роль выбывших'], ['Sizning maxfiy rolingiz', 'Your secret role', 'Ваша тайная роль'],
  ['Xona tayyorlanmoqda', 'Preparing the room', 'Готовим комнату'], ['Shahar g\'alaba qozondi', 'The town wins', 'Город победил'], ['Mafiya g\'alaba qozondi', 'The mafia wins', 'Мафия победила'],
  ['Siz yutdingiz!', 'You won!', 'Вы победили!'], ['Siz yutqazdingiz.', 'You lost.', 'Вы проиграли.'], ['O\'yinni tugatish', 'End game', 'Завершить игру'], ['Yangi o\'yin', 'New game', 'Новая игра'],
  ['O\'tkazib yuborish', 'Skip', 'Пропустить'], ['o\'tkazib yubordi', 'skipped', 'пропустил'], ['O\'yinchini tanlang', 'Pick a player', 'Выберите игрока'], ['Bekor qilish', 'Cancel', 'Отмена'], ['Davom etish', 'Continue', 'Далее'],
  ['Rollar taqsimoti', 'Dealing roles', 'Раздача ролей'], ['Kunduzgi muhokama', 'Day discussion', 'Дневное обсуждение'], ['Ovoz natijasi', 'Vote result', 'Итог голосования'], ['O\'yin yakuni', 'Game over', 'Конец игры'],
  ['OVOZGA O\'TISH', 'TO VOTE', 'К ГОЛОСАМ'], ['OVOZ BERISH', 'VOTE', 'ГОЛОС'], ['Ovoz berish', 'Voting', 'Голосование'], ['TAYYORMAN', 'READY', 'ГОТОВ'], ['KARTAM', 'MY CARD', 'КАРТА'], ['HARAKAT', 'ACTION', 'ДЕЙСТВИЕ'], ['SHUBHA', 'ACCUSE', 'ОБВИНИТЬ'],
  ['MIKROFON', 'MIC', 'МИКРОФОН'], ['KUTILMOQDA', 'WAIT', 'ЖДИТЕ'], ['BLOKLANGAN', 'BLOCKED', 'ЗАКРЫТ'], ['YOQIQ', 'ON', 'ВКЛ'], ['Yashirish', 'Hide', 'Скрыть'],
  ['O\'yinchilar', 'Players', 'Игроки'], ['Sozlamalar', 'Settings', 'Настройки'], ['Bosqich', 'Phase', 'Этап'], ['Grafika', 'Graphics', 'Графика'], ['Mafiya soni', 'Mafia count', 'Число мафии'], ['Sherigingiz', 'Your partner', 'Ваш напарник'],
  ['Tekshiruv', 'Check', 'Проверка'], ['mafia emas.', 'not mafia.', 'не мафия.'], ['Tong otdi', 'Morning', 'Утро'], ['ovoz berdi', 'voted', 'проголосовал'],
  ['Tinch aholi', 'Civilian', 'Мирный житель'], ['Komissar', 'Detective', 'Комиссар'], ['Doktor', 'Doctor', 'Доктор'],
];
const W: [string, string, string][] = [['Xona', 'Room', 'Комната'], ['Tirik', 'Alive', 'Живые'], ['tirik', 'alive', 'жив'], ['chiqdi', 'out', 'выбыл'], ['Tun', 'Night', 'Ночь'], ['Tong', 'Morning', 'Утро'], ['Onlayn', 'Online', 'Онлайн'], ['Past', 'Low', 'Низкая'], ['O\'rta', 'Medium', 'Средняя'], ['Yuqori', 'High', 'Высокая'], ['Avto', 'Auto', 'Авто'], ['Tayyor', 'Ready', 'Готово'], ['toza', 'clean', 'чист']];
const R: [RegExp, string, string][] = [
  [/Tunda (.+?) halok bo'ldi\./, '$1 was killed in the night.', 'Ночью убит: $1.'], [/Shahar qarori bilan (.+?) o'yindan chiqdi\./, 'The town voted out $1.', 'Город изгнал: $1.'], [/ U — (.+) edi\./, ' Role: $1.', ' Роль: $1.'],
  [/\((.+) haqida\)/, '(about $1)', '(про: $1)'], [/(\d+)-raund/, 'round $1', 'раунд $1'], [/Siz (.+)ga shubha bildirdingiz\..*/, 'You accused $1.', 'Вы обвинили: $1.'],
  [/(.+)ga ovoz beraman/, 'Vote for $1', 'Голосую: $1'], [/(.+)dan shubhalanaman/, 'Accuse $1', 'Обвиняю: $1'], [/(.+)ni yo'q qilish/, 'Eliminate $1', 'Убрать: $1'], [/(.+)ni qutqarish/, 'Save $1', 'Спасти: $1'], [/(.+)ni tekshirish/, 'Check $1', 'Проверить: $1'],
];
export function translate() {
  const n = lang === 'en' ? 1 : lang === 'ru' ? 2 : 0;
  if (!n) return;
  const one = (s: string) => {
    const w = W.find((x) => x[0] === s.trim());
    if (w) return s.replace(w[0], w[n]);
    for (const r of R) s = s.replace(r[0], r[n]);
    for (const d of D) if (s.includes(d[0])) s = s.split(d[0]).join(d[n]);
    return s;
  };
  const walk = () => {
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = it.nextNode(); t; t = it.nextNode()) {
      // o'yinchi ismlari va chat tarjima qilinmaydi
      if (t.parentElement?.closest('.chat, script, style')) continue;
      const next = one(t.nodeValue ?? '');
      if (next !== t.nodeValue) t.nodeValue = next;
    }
  };
  new MutationObserver(walk).observe(document.body, { childList: true, subtree: true, characterData: true });
  walk();
}
