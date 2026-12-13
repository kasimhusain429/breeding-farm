/**
 * Verified content for «Орлиное плато».
 * Every fact below is taken from the estate's current website (ksk-orlinoe.ru):
 * home, /about, /kon, /home, /aktual, /otdyh, /seminars, /contact.
 * Do not add claims here that are not on the source site.
 */

export const brand = {
  name: "Орлиное плато",
  nameUpper: "ОРЛИНОЕ ПЛАТО",
  kind: "Племенное конное хозяйство",
  founded: "2019",
} as const;

export const contacts = {
  phoneDisplay: "8 (958) 202-12-31",
  phoneHref: "tel:+79582021231",
  email: "info.orlinoe.plato@yandex.ru",
  address: "Краснодарский край, Горячеключевской район, с. Безымянное, урочище Орлова Щель",
  addressShort: "г. Горячий Ключ, с. Безымянное, урочище Орлова Щель",
  routeHref: "https://yandex.ru/maps/org/orlinoye_gnezdo/129368249145/?ll=39.243299%2C44.613463&z=9",
  telegram: "https://t.me/orlinoe_gnezdo_gk",
  vk: "https://vk.com/orlinoe_gnezdo_gk",
} as const;

export const hero = {
  eyebrow: "Племенное конное хозяйство",
  region: "Предгорья Кавказа",
  // Source (home): «место, где природа и коневодство существуют в гармонии»
  lead: "Где природа и коневодство существуют в гармонии",
  // Source (home hero copy)
  description:
    "Мы открываем территорию хозяйства для гостей, чтобы познакомить их с миром коневодства, красотой природы и атмосферой спокойного загородного отдыха.",
  location: "Урочище Орлова Щель · 18 км от Горячего Ключа",
} as const;

/** Figures from /about */
export const facts = [
  { value: "2019", label: "год основания" },
  { value: "56", label: "лошадей в хозяйстве" },
  { value: "188", unit: "км", label: "конных маршрутов" },
] as const;

/** Source (home) — used verbatim in the scroll prologue */
export const prologue =
  "«Орлиное плато» — действующее племенное коневодческое хозяйство, расположенное среди лесов в предгорьях Кавказа. Здесь ежедневно проводится работа по содержанию, выращиванию и разведению лошадей.";

/** Source (/about) — invitation copy used in the visit panel */
export const visit = {
  title: "Запланировать визит",
  text: "Мы приглашаем гостей познакомиться с хозяйством во время экскурсионных программ. Можно приехать на несколько часов, узнать больше о племенной работе и спортивном коневодстве, увидеть лошадей и территорию хозяйства или выбрать программу на целый день.",
  note: "Ждём вас круглый год.",
} as const;

export type NavItem = {
  label: string;
  caption: string;
  image: string;
};

/** Navigation for the full site (Phase 2). Captions summarise the source pages. */
export const nav: NavItem[] = [
  {
    label: "О хозяйстве",
    caption: "Племенная работа с 2019 года",
    image: "/media/frame-estate.webp",
  },
  {
    label: "Наши лошади",
    caption: "Вестфальская, голштинская, латвийская теплокровная",
    image: "/media/frame-stream.webp",
  },
  {
    label: "Конный спорт",
    caption: "Конкур · тренировки и соревнования",
    image: "/media/frame-arena.webp",
  },
  {
    label: "Конные прогулки",
    caption: "188 км лесных маршрутов",
    image: "/media/frame-groom.webp",
  },
  {
    label: "Домики животноводов",
    caption: "Размещение участников программ",
    image: "/media/frame-cottage.webp",
  },
  {
    label: "Мероприятия",
    caption: "Свадьбы, корпоративы, семейные праздники",
    image: "/media/frame-event.webp",
  },
  {
    label: "Семинары",
    caption: "Разведение, содержание, ветеринария",
    image: "/media/frame-meadow.webp",
  },
];

/** Photographs shown in the opening sequence, in order. */
export const loaderFrames = [
  "/media/frame-estate.webp",
  "/media/frame-stable.webp",
  "/media/frame-meadow.webp",
  "/media/frame-stream.webp",
];
