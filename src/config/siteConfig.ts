/**
 * STAR famQ — Єдиний конфігураційний файл порталу.
 *
 * Редагуйте тут:
 * - посилання на соцмережі (замініть плейсхолдери на реальні посилання);
 * - статистику на головній сторінці;
 * - склад та ієрархію сім'ї (без реальних персональних контактів);
 * - правила, вимоги та кодекс поведінки;
 * - розклад зборів та галерею;
 * - необов'язковий endpoint статистики сервера (API).
 *
 * ВАЖЛИВО ПРО DISCORD WEBHOOK:
 * Не вписуйте секретні посилання вебхуків прямо у фронтенд-код!
 * Налаштуйте змінні оточення на сервері (у панелі Secrets):
 *   - DISCORD_WEBHOOK_URL        (заявки в сім'ю)
 *   - DISCORD_MEDIA_WEBHOOK_URL  (авто-анонси стрімів)
 *   - DISCORD_DEVLOG_WEBHOOK_URL (оновлення сайту)
 */

import galleryConvoyImg from '../assets/images/star_gallery_convoy_1798466355263.jpg';
import gallerySkylineImg from '../assets/images/star_gallery_skyline_1798466354590.jpg';
import galleryPenthouseImg from '../assets/images/star_gallery_penthouse_1798466355091.jpg';

export const STAR_LOGO_SRC =
  '/assets/aistudio/________________________________STAR_FAMQ_1b7d28c3.png';

export const SITE_CONFIG = {
  brandName: 'STAR famQ',
  tagline: 'Сімейний портал GTA 5 RolePlay',
  serverLabel: 'UA 01 · GTA 5 RP',
  manifestoTitle: 'Тиша до виїзду. Точність у дії.',
  manifestoText:
    'STAR famQ — закрита ігрова сім’я для тих, хто цінує дисципліну, взаємну повагу та спільну гру без зайвого шуму. Ми тримаємо стрій на івентах, розвиваємо бізнеси й підтримуємо кожного учасника від першого дня.',
  heroSubtitle:
    'Спільні виїзди, капт-склад, внутрішня економіка та щоденний онлайн. Подавай заявку — розгляд через адміністрацію сім’ї.',
  footerNote: 'Усі права захищено. Незалежна ігрова спільнота GTA 5 RolePlay.',
} as const;

export const DISCORD_WEBHOOK_CONFIG = {
  /** Серверні маршрути, які безпечно передають запити у Discord Webhook з process.env */
  applicationEndpoint: '/api/discord-notify',
  mediaStatusEndpoint: '/api/tracked-streamers/status',
  envVars: {
    applications: 'DISCORD_WEBHOOK_URL',
    mediaStreams: 'DISCORD_MEDIA_WEBHOOK_URL',
  },
} as const;

/**
 * Посилання на соцмережі — замініть плейсхолдери на ваші актуальні посилання.
 * Не зберігайте тут приватні контакти чи токени.
 */
export interface SocialLinkItem {
  id: 'discord' | 'telegram' | 'youtube' | 'tiktok' | 'twitch';
  label: string;
  handle: string;
  url: string;
  isPlaceholder: boolean;
}

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    id: 'discord',
    label: 'Discord',
    handle: 'discord.gg/your-invite',
    url: 'https://discord.gg/856dAdPJ',
    isPlaceholder: false,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    handle: '@star_famq_placeholder',
    url: '#telegram-placeholder',
    isPlaceholder: true,
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@star_famq_placeholder',
    url: '#youtube-placeholder',
    isPlaceholder: true,
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@star_famq_placeholder',
    url: '#tiktok-placeholder',
    isPlaceholder: true,
  },
  {
    id: 'twitch',
    label: 'Twitch',
    handle: 'twitch.tv/star_famq_placeholder',
    url: '#twitch-placeholder',
    isPlaceholder: true,
  },
];

export interface HeroMetric {
  id: string;
  label: string;
  value: string;
  context: string;
}

/**
 * Ключові показники на головній сторінці.
 * Оновлюйте ці значення відповідно до актуального стану сім'ї.
 */
export const HERO_METRICS: HeroMetric[] = [
  {
    id: 'members',
    label: 'Учасників у строю',
    value: '40+',
    context: 'Оновіть у siteConfig.ts',
  },
  {
    id: 'activity',
    label: 'Щоденна активність',
    value: '18:00–00:00',
    context: 'Основний прайм-тайм (Київ)',
  },
  {
    id: 'wins',
    label: 'Перемог на івентах',
    value: '120+',
    context: 'За останні сезони (плейсхолдер)',
  },
  {
    id: 'directions',
    label: 'Напрямків гри',
    value: '02',
    context: 'Крайм (VS/Капти) · Квести (Farm)',
  },
];

export type RosterRoleKey = 'all' | 'leader' | 'deputy' | 'senior' | 'capt' | 'member';

export interface RosterRoleMeta {
  key: RosterRoleKey;
  label: string;
  rankOrder: number;
}

export const ROSTER_ROLES: RosterRoleMeta[] = [
  { key: 'all', label: 'Усі', rankOrder: 0 },
  { key: 'leader', label: 'Лідери', rankOrder: 1 },
  { key: 'deputy', label: 'Заступники', rankOrder: 2 },
  { key: 'senior', label: 'Старший склад', rankOrder: 3 },
  { key: 'capt', label: 'Капт-склад', rankOrder: 4 },
  { key: 'member', label: 'Учасники', rankOrder: 5 },
];

export interface RosterMember {
  id: string;
  nickname: string;
  role: Exclude<RosterRoleKey, 'all'>;
  roleTitle: string;
  staticId: string;
  direction: 'Crime' | 'Farm' | 'Crime · Farm';
  joined: string;
  note: string;
  discordPlaceholder: string;
}

/**
 * Склад та ієрархія сім'ї (охайні плейсхолдери без реальних контактів).
 * Замініть на актуальні ігрові ніки та Static ID.
 */
export const ROSTER_MEMBERS: RosterMember[] = [
  {
    id: 'm-01',
    nickname: 'Leader_Slot_01',
    role: 'leader',
    roleTitle: 'Засновник / Лідер',
    staticId: 'ID #0001',
    direction: 'Crime · Farm',
    joined: 'З дня заснування',
    note: 'Загальне керівництво сім’єю, стратегія сезону та дипломатія.',
    discordPlaceholder: '@leader_placeholder',
  },
  {
    id: 'm-02',
    nickname: 'Deputy_Slot_01',
    role: 'deputy',
    roleTitle: 'Заступник лідера',
    staticId: 'ID #0002',
    direction: 'Crime',
    joined: 'Сезон 01',
    note: 'Координація каптів, ВС-виїздів та тренувань бойового складу.',
    discordPlaceholder: '@deputy_crime_placeholder',
  },
  {
    id: 'm-03',
    nickname: 'Deputy_Slot_02',
    role: 'deputy',
    roleTitle: 'Заступник лідера',
    staticId: 'ID #0003',
    direction: 'Farm',
    joined: 'Сезон 01',
    note: 'Контроль квестів, економіки, автопарку та прийому новачків.',
    discordPlaceholder: '@deputy_farm_placeholder',
  },
  {
    id: 'm-04',
    nickname: 'Senior_Slot_01',
    role: 'senior',
    roleTitle: 'Старший склад · Рекрутинг',
    staticId: 'ID #0010',
    direction: 'Crime · Farm',
    joined: 'Сезон 02',
    note: 'Розгляд анкет, адаптація нових учасників та проведення інструктажів.',
    discordPlaceholder: '@recruiter_placeholder',
  },
  {
    id: 'm-05',
    nickname: 'Senior_Slot_02',
    role: 'senior',
    roleTitle: 'Старший склад · Логістика',
    staticId: 'ID #0011',
    direction: 'Farm',
    joined: 'Сезон 02',
    note: 'Розподіл завдань, контроль складів та облік сімейного бюджету.',
    discordPlaceholder: '@logistics_placeholder',
  },
  {
    id: 'm-06',
    nickname: 'Capt_Slot_01',
    role: 'capt',
    roleTitle: 'Командир ланки · Капт',
    staticId: 'ID #0021',
    direction: 'Crime',
    joined: 'Сезон 02',
    note: 'Тактика, розвідка позицій та ведення голосової координації.',
    discordPlaceholder: '@capt_lead_placeholder',
  },
  {
    id: 'm-07',
    nickname: 'Capt_Slot_02',
    role: 'capt',
    roleTitle: 'Стрілець · Капт-склад',
    staticId: 'ID #0022',
    direction: 'Crime',
    joined: 'Сезон 03',
    note: 'Висока явка на вечірні збори, стабільний аім та дисципліна.',
    discordPlaceholder: '@capt_02_placeholder',
  },
  {
    id: 'm-08',
    nickname: 'Member_Slot_01',
    role: 'member',
    roleTitle: 'Основний склад',
    staticId: 'ID #0045',
    direction: 'Farm',
    joined: 'Сезон 03',
    note: 'Активне виконання сімейних квестів та підтримка онлайн-складу.',
    discordPlaceholder: '@member_01_placeholder',
  },
  {
    id: 'm-09',
    nickname: 'Member_Slot_02',
    role: 'member',
    roleTitle: 'Основний склад',
    staticId: 'ID #0048',
    direction: 'Crime · Farm',
    joined: 'Сезон 03',
    note: 'Участь у спільних івентах, патрулях та розвитку сім’ї.',
    discordPlaceholder: '@member_02_placeholder',
  },
];

export interface EntryRequirement {
  id: string;
  title: string;
  description: string;
}

export const ENTRY_REQUIREMENTS: EntryRequirement[] = [
  {
    id: 'req-age',
    title: 'Адекватність та зрілість',
    description: 'Вміння спокійно тримати діалог, приймати рішення команди та не створювати конфліктів.',
  },
  {
    id: 'req-voice',
    title: 'Голосовий зв’язок у Discord',
    description: 'Робочий мікрофон та обов’язкова присутність у голосовому каналі під час зборів та івентів.',
  },
  {
    id: 'req-rp',
    title: 'Знання базових правил RP',
    description: 'Розуміння регламенту сервера GTA 5 RP та відсутність грубих порушень у минулому.',
  },
  {
    id: 'req-active',
    title: 'Стабільна залученість',
    description: 'Попередження у випадку неактиву понад 3 дні; чесна участь у квестах або капт-складі.',
  },
];

export interface RuleItem {
  id: string;
  category: 'Загальні' | 'Капти та івенти' | 'Економіка та транспорт' | 'Комунікація';
  title: string;
  summary: string;
  details: string[];
}

export const RULES_CATEGORIES: Array<'Усі' | RuleItem['category']> = [
  'Усі',
  'Загальні',
  'Капти та івенти',
  'Економіка та транспорт',
  'Комунікація',
];

export const RULES_LIST: RuleItem[] = [
  {
    id: 'rule-01',
    category: 'Загальні',
    title: '01. Повага всередині сім’ї',
    summary: 'Будь-які особисті суперечки вирішуються спокійно або через старший склад.',
    details: [
      'Заборонені образи, перехід на особистості та токсична поведінка в чатах або голосових каналах.',
      'Скарги на побратимів передаються виключно заступнику або лідеру з доказами, без публічних розбірок.',
      'Дотримання ієрархії та повага до рішень командирів на виїздах є обов’язковими.',
    ],
  },
  {
    id: 'rule-02',
    category: 'Загальні',
    title: '02. Репутація та дотримання правил сервера',
    summary: 'Кожен учасник представляє STAR famQ перед іншими сім’ями та адміністрацією.',
    details: [
      'Заборонено використання будь-яких сторонніх програм, чітів або багів гри.',
      'Заборонено провокувати безпричинний DM/DB або порушувати правила RP під сімейним тегом.',
      'Серйозні порушення регламенту сервера ведуть до негайного виключення без права відновлення.',
    ],
  },
  {
    id: 'rule-03',
    category: 'Капти та івенти',
    title: '03. Дисципліна під час каптів і війн сімей',
    summary: 'Слухаємо кол-аут командира ланки та тримаємо позиції до фінального сигналу.',
    details: [
      'Явка на оголошений збір — за 10 хвилин до початку івенту з готовим спорядженням.',
      'Під час бою в голосовому каналі говориться лише коротка і точна інформація (координати, кількість, стан).',
      'Заборонено самовільно залишати точку або ігнорувати команду на відхід чи перегрупування.',
    ],
  },
  {
    id: 'rule-04',
    category: 'Капти та івенти',
    title: '04. Розподіл трофеїв та запис відкатів',
    summary: 'Чесний облік ресурсів та обов’язковий запис спорних моментів.',
    details: [
      'Учасники капт-складу повинні мати можливість записати відкат (VOD/кліп) останніх хвилин івенту.',
      'Здобич та нагороди з сімейних виїздів здаються на спільний склад або діляться за рішенням старшого складу.',
    ],
  },
  {
    id: 'rule-05',
    category: 'Економіка та транспорт',
    title: '05. Користування сімейним автопарком',
    summary: 'Машини повертаються заправленими та відремонтованими.',
    details: [
      'Після завершення виїзду кожен зобов’язаний заправити та полагодити взятий транспорт.',
      'Заборонено залишати авто у воді, посеред траси або в заборонених зонах сервера.',
      'Особисті речі не залишайте у багажниках спільного транспорту.',
    ],
  },
  {
    id: 'rule-06',
    category: 'Економіка та транспорт',
    title: '06. Сімейні квести та фінансова прозорість',
    summary: 'Будь-який внесок у розвиток сім’ї фіксується старшим складом.',
    details: [
      'Самовільний злив складу, ресурсів або казни суворо заборонено.',
      'Учасники напрямку Farm отримують чіткий графік завдань та прозорі виплати за виконану роботу.',
    ],
  },
  {
    id: 'rule-07',
    category: 'Комунікація',
    title: '07. Оформлення нікнеймів та інформування про неактив',
    summary: 'Своєчасний зв’язок допомагає тримати сильний онлайн.',
    details: [
      'Нікнейм у Discord має збігатися з ігровим нікнеймом або містити його в дужках.',
      'Якщо планується відсутність понад 3 дні — залиште коротке повідомлення у відповідному каналі.',
      'Внутрішні тактики, координати складів та скріншоти зборів заборонено передавати стороннім.',
    ],
  },
];

export interface CodeOfConductPoint {
  index: string;
  title: string;
  text: string;
}

export const EVENT_CODE_OF_CONDUCT: CodeOfConductPoint[] = [
  {
    index: '01',
    title: 'Пунктуальність на зборі',
    text: 'Збір у голосовому каналі та загрузка транспорту завершуються за 10 хвилин до старту події.',
  },
  {
    index: '02',
    title: 'Чистий ефір',
    text: 'Один командир веде координацію. Жодних зайвих емоцій, флуду чи стороннього шуму в мікрофон.',
  },
  {
    index: '03',
    title: 'Холодна голова після раунду',
    text: 'Розбір помилок проводиться спокійно після завершення івенту — без взаємних звинувачень.',
  },
  {
    index: '04',
    title: 'Фіксація моментів',
    text: 'Тримайте увімкнений повтор (shadowplay / replay) для прозорості спірних епізодів.',
  },
];

export interface ScheduleSlot {
  id: string;
  day: string;
  time: string;
  title: string;
  direction: string;
  note: string;
}

export const EVENT_SCHEDULE: ScheduleSlot[] = [
  {
    id: 'sch-01',
    day: 'Понеділок — П’ятниця',
    time: '18:30',
    title: 'Сімейні квести та логістика',
    direction: 'Farm',
    note: 'Координований виїзд, розподіл контрактів та перевірка автопарку.',
  },
  {
    id: 'sch-02',
    day: 'Понеділок — Неділя',
    time: '20:00',
    title: 'Вечірній збір основного складу',
    direction: 'Crime · Farm',
    note: 'Перевірка готовності, плани на вечір та участь у серверних подіях.',
  },
  {
    id: 'sch-03',
    day: 'Середа / П’ятниця',
    time: '21:15',
    title: 'Тренування капт-складу',
    direction: 'Crime',
    note: 'Командні зв’язки, позиціонування, стрілецька розминка та розбір тактик.',
  },
  {
    id: 'sch-04',
    day: 'Субота — Неділя',
    time: '19:30',
    title: 'Великі сімейні війни та виїзди',
    direction: 'Crime',
    note: 'Максимальний онлайн, запис відкатів та загальна координація.',
  },
];

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Скріншот' | 'Локація' | 'Конвой';
  caption: string;
  imageSrc: string;
  aspectLabel: string;
}

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-01',
    title: 'Нічний стрій автопарку',
    category: 'Конвой',
    caption: 'Підготовка техніки перед вечірнім виїздом сім’ї (підземний паркінг, монохромна серія).',
    imageSrc: galleryConvoyImg,
    aspectLabel: '16:9',
  },
  {
    id: 'gal-02',
    title: 'Сектор UA 01 опівночі',
    category: 'Локація',
    caption: 'Загальний план міста у вечірній прайм-тайм. Замініть на власні скріншоти з гри.',
    imageSrc: gallerySkylineImg,
    aspectLabel: '16:9',
  },
  {
    id: 'gal-03',
    title: 'Штаб та лаунж сім’ї',
    category: 'Скріншот',
    caption: 'Місце збору старшого складу перед вирішальними подіями тижня.',
    imageSrc: galleryPenthouseImg,
    aspectLabel: '16:9',
  },
];

/**
 * Конфіг для підключення зовнішнього API статистики сервера (опціонально).
 * Якщо залишити endpointUrl порожнім — показується охайний блок очікування інтеграції.
 */
export const SERVER_STATS_API_CONFIG = {
  endpointUrl: '',
  refreshIntervalSec: 60,
  expectedFields: [
    'onlinePlayers (number)',
    'maxPlayers (number)',
    'familyOnline (number)',
    'serverName (string)',
  ],
} as const;

export const SERVER_OPTIONS = ['UA 01', 'UA 02', 'Інший сервер'] as const;
