import { CATS, DECK, DISASTERS } from './game';
const l = new URLSearchParams(location.search).get('l');
const n = l === 'en' ? 0 : l === 'ru' ? 1 : -1;
const EN = 'Surgeon;Agronomist;Electrician;Cook;Blogger;Military engineer;Psychologist;Plumber;Chemist;Actor;Vet;Driver|19, female;23, male;31, female;38, male;45, female;52, male;67, male;27, female|Perfectly healthy;Diabetes;Insomnia;Asthma;Poor eyesight;Strong immunity;Dust allergy;Injured leg|Hunting;Radio building;Chess;Gardening;Sewing;Climbing;Guitar;Mushroom picking|Medicine kit;Bag of seeds;Solar panel;Rifle (3 rounds);Water filter;Toolbox;Cat;Crate of books|Darkness;Closed spaces;Insects;Blood;Loneliness;Water;Fire;None|Knows the bunker plan;Ex-prisoner;Speaks three languages;Has hidden canned food;Fake diploma;Can deliver a baby;Sleepwalks;Can repair a generator';
const RU = 'Хирург;Агроном;Электрик;Повар;Блогер;Военный инженер;Психолог;Сантехник;Химик;Актёр;Ветеринар;Водитель|19, женщина;23, мужчина;31, женщина;38, мужчина;45, женщина;52, мужчина;67, мужчина;27, женщина|Полностью здоров;Диабет;Бессонница;Астма;Слабое зрение;Крепкий иммунитет;Аллергия на пыль;Травма ноги|Охота;Радиодело;Шахматы;Садоводство;Шитьё;Альпинизм;Гитара;Сбор грибов|Аптечка;Мешок семян;Солнечная панель;Ружьё (3 патрона);Фильтр для воды;Ящик инструментов;Кошка;Сундук книг|Темнота;Замкнутое пространство;Насекомые;Кровь;Одиночество;Вода;Огонь;Нет|Знает план бункера;Бывший заключённый;Знает три языка;Прячет консервы;Поддельный диплом;Может принять роды;Ходит во сне;Чинит генераторы';
const D = new Map<string, string[]>();
const en = EN.split('|').map((x) => x.split(';')), ru = RU.split('|').map((x) => x.split(';'));
DECK.forEach((d, i) => d.forEach((c, k) => D.set(c, [en[i][k], ru[i][k]])));
['Profession', 'Age and sex', 'Health', 'Hobby', 'Baggage', 'Fear', 'Secret'].forEach((x, i) => D.set(CATS[i], [x, ['Профессия', 'Возраст и пол', 'Здоровье', 'Хобби', 'Багаж', 'Страх', 'Тайна'][i]]));
[['Nuclear war: radiation outside. 2 years underground.', 'Ядерная война: снаружи радиация. 2 года под землёй.'], ['Unknown virus: the air is toxic. 14 months inside.', 'Неизвестный вирус: воздух отравлен. 14 месяцев внутри.'], ['New ice age: −60° outside. Wait 3 years.', 'Новый ледниковый период: −60°. Ждать 3 года.'], ['Asteroid strike: no sun. 18 months of darkness.', 'Удар астероида: солнца нет. 18 месяцев тьмы.']].forEach((x, i) => D.set(DISASTERS[i], x));
`Xona kodi|Room code|Код комнаты
Ochilgan|Revealed|Открыта
Ochish|Reveal|Открыть
18+: faqat kattalar uchun|18+: adults only|18+: только для взрослых
🔞 18+: botda /start bosib yoshingizni tasdiqlang.|🔞 18+: confirm your age with /start in the bot.|🔞 18+: подтвердите возраст командой /start в боте.
Yopiq|Hidden|Скрыта
Ochiq bunker ochish|Create public bunker|Открытый бункер
Yopiq bunker ochish|Create private bunker|Закрытый бункер
Kod bilan kirish|Join by code|Войти по коду
Ochiq xonalarni ko‘rish|Public rooms|Открытые комнаты
Bo‘sh o‘rinlarga botlar o‘tiradi (jami 8)|Bots fill empty seats (8 total)|Свободные места займут боты (всего 8)
Boshlash|Start|Начать
Egasi boshlashini kuting|Waiting for the host|Ждём хозяина
Chiqish|Leave|Выйти
Kasbingizni oching|Reveal your profession|Откройте профессию
Bitta karta oching|Reveal one card|Откройте карту
Bahs: kim bunkerga kerak?|Debate: who is needed?|Спор: кто нужен?
Kim tashqarida qoladi?|Who stays outside?|Кто останется снаружи?
Bunker eshigi yopildi|The bunker is sealed|Бункер закрыт
raund|round|раунд
Joy|Places|Мест
bunkerdan chiqarildi.|was left outside.|остаётся снаружи.
Yashirish|Hide|Скрыть
Ro‘yxat|List|Список
Chiqarish|Vote out|Выгнать
Ovozga o‘tish|To vote|К голосованию
Menyuga|Menu|В меню
Xabar (Enter)|Message (Enter)|Сообщение (Enter)
Mikrofon yoqiq|Mic on|Микрофон вкл
Mikrofon o‘chiq|Mic off|Микрофон выкл
Mikrofonga ruxsat berilmadi|Microphone access denied|Нет доступа к микрофону
Aloqa uzildi. Ilovani qayta oching.|Connection lost. Reopen the app.|Связь потеряна. Откройте заново.
Siz bloklangansiz.|You are banned.|Вы заблокированы.
Xona topilmadi, to‘la yoki o‘yin boshlangan.|Room not found, full or already started.|Комната не найдена, полна или игра идёт.
Qoidalarga rozi bo‘lmagansiz: botda /rules|You declined the rules: /rules in the bot|Вы не приняли правила: /rules в боте
Avval botda /start bosib ro‘yxatdan o‘ting.|Send /start to the bot first.|Сначала отправьте боту /start.`.split('\n').forEach((r) => { const [a, b, c] = r.split('|'); D.set(a, [b, c]); });
export const T = (s: string) => (n < 0 ? s : D.get(s)?.[n] ?? s);
