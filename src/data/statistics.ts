export interface Statistic {
  value: string
  label: string
  icon: string
  accent?: boolean
  decoration?: boolean
}

export const statistics: readonly Statistic[] = [
  { value: '590', label: 'вузов', icon: 'universities' },
  { value: '6 016', label: 'соцпартнеров', icon: 'partners', decoration: true },
  { value: '192', label: 'колледжа', icon: 'colleges' },
  { value: '599 970', label: 'обучающихся', icon: 'students', decoration: true, accent: true },
  { value: '1 616', label: 'школ', icon: 'schools' },
  { value: '9 334', label: 'наставника', icon: 'mentors', decoration: true },
]
