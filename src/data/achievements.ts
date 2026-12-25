export interface Achievement {
  id: string
  title?: string
  description: string
  palette: 'purple' | 'light-purple' | 'orange' | 'gray' | 'light'
  icon?: { file: string; width: number; height: number }
  ornament?: { file: string; width: number; height: number }
}

export const achievementsIntro =
  'Реализация программы в университете осуществляется с\u00a0сентября 2023 года. За это время университет продемонстрировал свои высокие достижения в\u00a0социально значимых проектах и получил признание на\u00a0федеральном уровне.'

export const achievements: readonly Achievement[] = [
  {
    id: 'verified-tasks',
    title: '1 место',
    description: 'по верификации социальных задач в 1 квартале 2025 года',
    palette: 'purple',
    ornament: { file: 'purple-ring.svg', width: 341, height: 170 },
  },
  {
    id: 'best-practices-award',
    title: '2 место',
    description:
      'в номинации «Лучшие практики реализации программы «Обучение служением» в рамках Всероссийского конкурса лучших практик организации общественной и добровольческой деятельности',
    palette: 'light-purple',
  },
  {
    id: 'moscow-best-practices',
    description:
      'вошёл в сборник лучших практик реализации программы «Обучение служением» в вузах города Москвы',
    palette: 'orange',
    icon: { file: 'medal.svg', width: 18, height: 33 },
    ornament: { file: 'orange-ring.svg', width: 373, height: 225 },
  },
  {
    id: 'projects-delivered',
    title: '> 200 проектов*',
    description: 'реализовано более 1 400* обучающимися университета',
    palette: 'light',
  },
  {
    id: 'people-reached',
    title: '> 15 000 благополучателей*',
    description: 'охвачено при реализации социальных проектов обучающимися университета',
    palette: 'gray',
    ornament: { file: 'gray-ring.svg', width: 314, height: 225 },
  },
  {
    id: 'rosmolodezh-grant',
    description:
      'на поддержку и развитие программы в университете в 2025 году был выигран грант от Росмолодежь',
    palette: 'light',
    icon: { file: 'growth.svg', width: 27, height: 28 },
  },
]
