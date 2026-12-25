export interface SocialNetwork {
  id: string
  name: string
  icon: string
  href?: string
}

export interface ContactDetails {
  phone: string
  phoneHref: string
  email: string
  address: string
  hours: string
  socialNetworks: readonly SocialNetwork[]
}

export const contacts: ContactDetails = {
  phone: '+7 (966) 977-58-66',
  phoneHref: 'tel:+79669775866',
  email: 'guu.os@yandex.ru',
  address: 'г. Москва, пр-кт Рязанский, д. 99, стр. 1, каб. А-117',
  hours: 'ПН-ЧТ с 10:00 до 19:00, ПТ с 10:00 до 17:45',
  socialNetworks: [
    { id: 'vk', name: 'ВКонтакте', icon: '/icons/social/vk.svg' },
    { id: 'max', name: 'MAX', icon: '/icons/social/max.svg' },
    { id: 'telegram', name: 'Telegram', icon: '/icons/social/telegram.svg' },
  ],
}
