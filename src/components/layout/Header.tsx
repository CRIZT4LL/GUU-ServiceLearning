import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { contacts } from '../../data/contacts'
import styles from './Header.module.css'

const navigation = [
  { section: 'about', label: 'О программе' },
  { section: 'team', label: 'Команда' },
  { section: 'achievements', label: 'Достижения' },
  { section: 'partners', label: 'Соцпартнеры' },
  { section: 'implementation', label: 'О реализации' },
  { section: 'faq', label: 'Частые вопросы' },
  { section: 'contacts', label: 'Контакты' },
]

const logos = [
  { image: 'minobrnauki', width: 115, name: 'Минобрнауки России' },
  { image: 'service-learning', width: 99, name: 'Обучение служением' },
  { image: 'guu', width: 116, name: 'Государственный университет управления' },
]

const icons = `${import.meta.env.BASE_URL}icons/`

function ContactLinks({ closeMenu }: { closeMenu?: () => void }) {
  return (
    <>
      <a className={styles.utilityLink} href={contacts.phoneHref} onClick={closeMenu}>
        <img src={`${icons}header/phone.svg`} alt="" width="12" height="12" />
        {contacts.phone}
      </a>
      <a className={styles.utilityLink} href={`mailto:${contacts.email}`} onClick={closeMenu}>
        <img src={`${icons}header/mail.svg`} alt="" width="14" height="10" />
        {contacts.email}
      </a>
      <Link to="/predlozhit-zadachu" className={styles.utilityLink} onClick={closeMenu}>
        <img src={`${icons}header/external-arrow.svg`} alt="" width="9" height="9" />
        Предложить задачу
      </Link>
    </>
  )
}

interface HeaderProps {
  standalone?: boolean
}

export function Header({ standalone = false }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const toggleButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      setMenuOpen(false)
      toggleButton.current?.focus()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [menuOpen])

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header
      className={`${styles.header}${standalone ? ` ${styles.standalone}` : ''}`}
      data-menu-open={menuOpen}
    >
      <div className={styles.top}>
        <div className={styles.brands}>
          {logos.map(({ image, width, name }) => (
            <img
              key={image}
              src={`${icons}${standalone ? `header/${image}-color` : image}.svg`}
              width={width}
              height="32"
              alt={name}
            />
          ))}
        </div>
        <div className={styles.desktopContacts}>
          <ContactLinks />
        </div>
        <button
          ref={toggleButton}
          type="button"
          className={styles.toggle}
          aria-controls="primary-navigation"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true" />
        </button>
      </div>

      <nav id="primary-navigation" className={styles.navigation} aria-label="Основная навигация">
        <ul className={styles.navigationList}>
          {navigation.map(({ section, label }) => (
            <li key={section}>
              <Link
                to={standalone && section === 'contacts' ? '#contacts' : `/#${section}`}
                onClick={closeMenu}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className={styles.mobileContacts}>
          <ContactLinks closeMenu={closeMenu} />
        </div>
      </nav>
    </header>
  )
}
