export interface DocumentLink {
  id: string
  title: string
  href?: string
}

export const documents: readonly DocumentLink[] = [
  { id: 'glossary', title: 'Глоссарий Программы (для всех)' },
  {
    id: 'student-businesschain',
    title: 'Инструкция по созданию проекта на платформе BusinessChain (для студентов)',
  },
  {
    id: 'mentor-businesschain',
    title: 'Инструкция по работе с проектами на платформе BusinessChain (для кураторов)',
  },
  { id: 'mentor-guide', title: 'Руководство для кураторов проектов' },
]

export const legalDocuments: Record<'privacy' | 'consent' | 'mailings', DocumentLink> = {
  privacy: { id: 'privacy', title: 'Политика конфиденциальности' },
  consent: { id: 'consent', title: 'Согласие на обработку персональных данных' },
  mailings: { id: 'mailings', title: 'Согласие на получение информационных и рекламных рассылок' },
}

export const footerDocuments: readonly DocumentLink[] = [
  { id: 'university', title: 'Сведения об образовательной организации' },
  ...Object.values(legalDocuments),
]

export const footerAttribution: DocumentLink = {
  id: 'site-development',
  title: 'Разработка сайта',
}
