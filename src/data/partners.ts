export interface SocialPartner {
  id: string
  name: string
  logo: string
  width: number
  height: number
}

export const socialPartners: readonly SocialPartner[] = [
  { id: 'av-guu', name: 'Ассоциация выпускников ГУУ', logo: 'av-guu.svg', width: 203, height: 178 },
  { id: 'sber', name: 'Сбер', logo: 'web/sber.svg', width: 203, height: 55 },
  { id: 'mnogomama', name: 'МногоМама', logo: 'web/mnogomama.png', width: 157, height: 203 },
  {
    id: 'moscow-education',
    name: 'Департамент образования и науки города Москвы',
    logo: 'web/moscow-education.png',
    width: 203,
    height: 57,
  },
  { id: 'fortuna', name: 'Фортуна', logo: 'web/fortuna.png', width: 203, height: 193 },
  {
    id: 'bf-ig',
    name: 'Благотворительный фонд «Инопланетный гость»',
    logo: 'web/bf-ig.png',
    width: 145,
    height: 203,
  },
  { id: 'dtk', name: 'Дом тверских карел', logo: 'web/dtk.png', width: 163, height: 163 },
]
