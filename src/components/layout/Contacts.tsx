import { Link } from 'react-router'
import { contacts } from '../../data/contacts'
import { footerAttribution, footerDocuments, type DocumentLink } from '../../data/documents'
import styles from './Contacts.module.css'

interface ContactsProps {
  id?: string
  documents?: readonly DocumentLink[]
}

export function Contacts({ id, documents = footerDocuments }: ContactsProps) {
  const { socialNetworks } = contacts
  const missingNetworks = socialNetworks.filter(({ href }) => !href)
  const missingDocuments = documents.some(({ href }) => !href)

  return (
    <footer className={styles.footer} id={id}>
      <section aria-labelledby="footer-contact-title">
        <h2 className={styles.title} id="footer-contact-title">
          или связаться с нами самостоятельно
        </h2>
        <div className={styles.details}>
          <dl className={styles.directMethods}>
            <div>
              <dt className={styles.label}>Телефон</dt>
              <dd>
                <a className={`${styles.directLink} ${styles.phone}`} href={contacts.phoneHref}>
                  {contacts.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt className={styles.label}>Почта</dt>
              <dd>
                <a className={styles.directLink} href={`mailto:${contacts.email}`}>
                  {contacts.email}
                </a>
              </dd>
            </div>
          </dl>
          <div className={styles.additional}>
            <div>
              <p className={styles.label}>Адрес</p>
              <address className={styles.address}>{contacts.address}</address>
            </div>
            <div>
              <h3 className={styles.label}>Мы в соцсетях</h3>
              <ul
                aria-describedby={missingNetworks.length ? 'footer-social-status' : undefined}
                className={styles.socialList}
              >
                {socialNetworks.map(({ id: networkId, name, icon, href }) => {
                  const image = <img alt={name} height="34" loading="lazy" src={icon} width="34" />
                  return <li key={networkId}>{href ? <a href={href}>{image}</a> : image}</li>
                })}
              </ul>
              {missingNetworks.length > 0 && (
                <p className={styles.status} id="footer-social-status">
                  {missingNetworks.length === socialNetworks.length
                    ? 'Ссылки на соцсети недоступны'
                    : `Недоступны ссылки на ${missingNetworks.map(({ name }) => name).join(', ')}`}
                </p>
              )}
            </div>
            <p>График работы: {contacts.hours}</p>
            <Link className={styles.action} to="/predlozhit-zadachu">
              <span aria-hidden="true" className={styles.arrow} />
              Предложить задачу
            </Link>
          </div>
        </div>
      </section>
      <div className={styles.legal}>
        <p className={styles.copyright}>
          © 2026. Государственный университет управления.
          <br />
          Копирование материалов запрещено.
        </p>
        {documents.length > 0 && (
          <div className={styles.documents}>
            <ul
              aria-describedby={missingDocuments ? 'footer-documents-status' : undefined}
              aria-label="Информация об университете и правовые документы"
              className={styles.legalDocuments}
            >
              {documents.map(({ id: documentId, title, href }) => (
                <li key={documentId}>{href ? <a href={href}>{title}</a> : title}</li>
              ))}
            </ul>
            {missingDocuments && (
              <p className={styles.status} id="footer-documents-status">
                Ссылки на документы пока недоступны
              </p>
            )}
          </div>
        )}
        <p className={styles.credit}>
          {footerAttribution.href ? (
            <a href={footerAttribution.href}>{footerAttribution.title}</a>
          ) : (
            <>
              {footerAttribution.title}
              <span className={styles.status}>Ссылка недоступна</span>
            </>
          )}
        </p>
      </div>
    </footer>
  )
}
