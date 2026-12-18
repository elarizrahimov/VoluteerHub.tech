import { Link } from 'react-router-dom'
import { Award, BookOpen, Check, HeartHandshake, Medal, Trophy, Code2 } from 'lucide-react'
import { FOUNDER, PROJECT } from '../config/founder.js'
import FounderSocials from './FounderSocials.jsx'

const portraits = import.meta.glob('../assets/images/founder.{jpg,jpeg,png,webp}', { eager: true, import: 'default' })
const portrait = Object.values(portraits)[0] || FOUNDER.photo
const experienceIcons = [HeartHandshake, Trophy, Trophy, Medal, HeartHandshake, HeartHandshake, Award, Award]

function Portrait() {
  return <div className="founder-portrait">{portrait ? <img src={portrait} alt={FOUNDER.name}/> : <span aria-label={FOUNDER.name}>{FOUNDER.name.split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('')}</span>}</div>
}

export function FounderPreview() {
  if (!FOUNDER.bioShort) return null
  return <section className="section founder-preview-section"><div className="container"><div className="founder-preview"><Portrait/><div><h2>Qurucu haqqında</h2><h3>{FOUNDER.name}</h3>{FOUNDER.role && <span className="founder-role">{FOUNDER.role}</span>}<p>{FOUNDER.bioShort}</p><FounderSocials/></div><Link className="btn btn-outline" to="/haqqimizda#qurucu">Daha ətraflı</Link></div></div></section>
}

export function FounderFooter() {
  if (!FOUNDER.name) return null
  return <div className="founder-footer"><p>{FOUNDER.role}: {FOUNDER.name}</p><FounderSocials/></div>
}

export default function FounderSection() {
  const education = [FOUNDER.school, FOUNDER.faculty, FOUNDER.major].filter(Boolean)
  const technologies = FOUNDER.technologies.filter(Boolean)
  const experience = FOUNDER.experience.filter(Boolean)
  const goals = PROJECT.goals.filter(Boolean)
  return <section className="section founder-section" id="qurucu"><span className="kicker">QURUCU VƏ LAYİHƏ</span><h2>Layihənin arxasında</h2>
    <div className="founder-hero"><div className="founder-hero-inner"><Portrait/><div className="founder-copy"><h3>{FOUNDER.name}</h3>{FOUNDER.role && <span className="founder-role">{FOUNDER.role}</span>}{(FOUNDER.school || FOUNDER.faculty) && <p className="founder-school">{[FOUNDER.school, FOUNDER.faculty].filter(Boolean).join(' · ')}</p>}{FOUNDER.bio && <p>{FOUNDER.bio}</p>}<FounderSocials/></div></div></div>
    <div className="founder-grid">
      {!!education.length && <article className="founder-card"><BookOpen/><h3>Təhsil</h3>{education.map(value => <p key={value}>{value}</p>)}</article>}
      {!!technologies.length && <article className="founder-card"><Code2/><h3>Layihədə istifadə olunan texnologiyalar</h3><div className="founder-chips">{technologies.map(value => <span key={value}>{value}</span>)}</div></article>}
      {!!experience.length && <article className="founder-card"><h3>Təcrübə və iştirak</h3><ul className="founder-timeline">{experience.map((value, index) => { const Icon = experienceIcons[index] || Award; return <li key={value}><Icon size={18}/><span>{value}</span></li> })}</ul></article>}
    </div>
    {(PROJECT.title || PROJECT.text || goals.length > 0) && <article className="founder-card founder-project">{PROJECT.title && <h3>{PROJECT.title}</h3>}{PROJECT.text && <p>{PROJECT.text}</p>}{!!goals.length && <ul>{goals.map(goal => <li key={goal}><Check size={18}/>{goal}</li>)}</ul>}</article>}
  </section>
}
