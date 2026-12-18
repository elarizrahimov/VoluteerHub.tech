import { FOUNDER } from '../config/founder.js'

const socials = [
  { key: 'instagram', name: 'Instagram', path: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm5 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm6-1h.01' },
  { key: 'linkedin', name: 'LinkedIn', path: 'M4 9v11M4 4v.1M9 20V9h4v2c1-2 7-3 7 3v6M2 9h4M2 20h4' },
  { key: 'github', name: 'GitHub', path: 'M9 19c-4 1-4-2-6-3m12 6v-4c0-1-.3-2-1-2 4-.5 7-2 7-7 0-2-1-3-2-4 0-1 0-3-1-4-2 0-4 1-5 2h-2C10 2 8 1 6 1 5 2 5 4 5 5 4 6 3 7 3 9c0 5 3 6.5 7 7-.7.7-1 1.5-1 3v3' },
  { key: 'facebook', name: 'Facebook', path: 'M14 22v-9h3l1-4h-4V7c0-1 1-2 2-2h2V2h-3c-4 0-6 3-6 6v1H6v4h3v9' },
]

export const founderSocials = socials.filter(({ key }) => /^https:\/\//i.test(FOUNDER[key] || ''))

export default function FounderSocials() {
  if (!founderSocials.length) return null
  return <div className="founder-socials">{founderSocials.map(({ key, name, path }) => <a key={key} href={FOUNDER[key]} target="_blank" rel="noopener noreferrer" aria-label={`${FOUNDER.name} — ${name} profili`}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg></a>)}</div>
}
