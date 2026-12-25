export interface TeamMember {
  surname: string
  givenNames: string
  role: string
  image: string
  crop: { width: number; left: number; top: number }
  phone: string
  email: string
  telegram?: string
}

export const team: readonly TeamMember[] = [
  {
    surname: 'Баландина',
    givenNames: 'Вероника Юрьевна',
    role: 'Руководитель',
    image: 'balandina',
    crop: { width: 168.5, left: -36.1, top: -15.1 },
    phone: '+7 (987) 059-80-23',
    email: 'balandina.vy@yandex.ru',
    telegram: 'balandina_vy',
  },
  {
    surname: 'Алейников',
    givenNames: 'Никита Алексеевич',
    role: 'Старший администратор',
    image: 'aleynikov',
    crop: { width: 126.2, left: -9.1, top: -4.4 },
    phone: '+7 (920) 294-88-04',
    email: 'Nikita13aleynikov@yandex.ru',
    telegram: 'nekitosinaaa',
  },
  {
    surname: 'Пушенко',
    givenNames: 'Кристина Станиславовна',
    role: 'Старший администратор',
    image: 'pushenko',
    crop: { width: 115.3, left: -3.6, top: -5.5 },
    phone: '+7 (926) 080-28-68',
    email: 'pushenkins@yandex.ru',
    telegram: 'pushenkins',
  },
  {
    surname: 'Усердная',
    givenNames: 'Мария Ильинична',
    role: 'Старший администратор',
    image: 'userdnaya',
    crop: { width: 138.9, left: -15.3, top: -14.8 },
    phone: '+7 (910) 082-78-62',
    email: 'maria.userdnaya@yandex.ru',
    telegram: 'qwmusz',
  },
  {
    surname: 'Насырова',
    givenNames: 'Алина Викторовна',
    role: 'Администратор',
    image: 'nasyrova',
    crop: { width: 184.4, left: -43.1, top: -5.5 },
    phone: '+7 (926) 762-26-06',
    email: 'alina.nasyrova24@yandex.ru',
    telegram: 'Ovwall',
  },
  {
    surname: 'Попеляев',
    givenNames: 'Илья Александрович',
    role: 'Администратор',
    image: 'popelyaev',
    crop: { width: 159.2, left: -32.1, top: 3 },
    phone: '+7 (982) 345-11-11',
    email: 'popelyaev-ilya-work@mail.ru',
    telegram: 'popelyaevilya',
  },
]
