import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CalendarDays, Check, Clock3, MapPin, ShieldCheck, ExternalLink } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate, getOpportunityById, getStatus } from '../services/opportunityService.js'
import { getApplicationForProgram, submitApplication } from '../services/accountService.js'
import { formatDateRange } from '../utils/formatDate.js'
import OrganizationLogo from '../components/OrganizationLogo.jsx'
import OpportunityCover from '../components/OpportunityCover.jsx'
import { logApplication, logProgramView } from '../services/activityLog.js'

function Detail() {
  const {id}=useParams(); const [item,setItem]=useState(null); const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const {addRecent}=useApp();
  useEffect(()=>{let active=true;setLoading(true);setError('');getOpportunityById(id).then(result=>{if(!active)return;if(!result){setError('Bu elan mövcud deyil və ya silinib.');return}setItem(result);addRecent(result.id);void logProgramView(result.id)}).catch(()=>{if(active)setError('Elanın məlumatlarını yükləmək mümkün olmadı. Yenidən cəhd edin.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[id,addRecent]);
  if(loading)return <main className="container not-found"><p role="status">Elan yüklənir...</p></main>;
  if(error||!item)return <main className="container not-found"><span className="kicker">ELAN MƏLUMATI</span><h1>{error||'Elan tapılmadı.'}</h1><p>Yenidən cəhd edin və ya digər imkanlara baxın.</p><Link className="btn btn-primary" to="/imkanlar">Bütün imkanlara qayıt <ArrowRight size={16}/></Link></main>;
  const status=getStatus(item);
  return <main className="detail-page"><div className="container"><Link className="back-link" to="/imkanlar"><ArrowLeft size={16}/> Bütün imkanlar</Link><div className="detail-banner"><OpportunityCover item={item} className="detail-cover" showFallbackLogo={false}/><div className="detail-banner-shade"/><div className="detail-banner-content"><div className="org-line org-line-light detail-organization"><OrganizationLogo organization={{name:item.organization,initials:item.organizationInitials,logo_url:item.logoUrl||item.organizationLogo}} size="detail"/><span>{item.organization}</span></div><span className="tag tag-white">{item.category}</span><h1>{item.title}</h1><div className="detail-quick"><span><MapPin size={15}/>{item.city} · {item.location}</span><span className={'status status-'+status}>{status==='active'?'Qəbul aktivdir':status==='upcoming'?'Qəbul tezliklə başlayacaq':'Müraciət müddəti bitib'}</span></div></div></div>{item.isDemo&&<p className="demo-note"><span className="demo-badge">Nümunə elan</span> Bu elan nümayiş məqsədlidir və real qəbul elanı deyil.</p>}<div className="detail-layout"><article className="detail-content"><section><span className="kicker">PROQRAM HAQQINDA</span><p className="detail-lead">{item.fullDescription||'Məlumat əlavə olunmayıb.'}</p></section><DetailList title="Proqramın məqsədləri" values={item.objectives}/><DetailList title="İştirakçıların vəzifələri" values={item.responsibilities}/><DetailList title="İştirak tələbləri" values={item.requirements}/><DetailList title="Tələb olunan bacarıqlar" values={item.skills}/><DetailList title="İştirakın üstünlükləri" values={item.benefits}/><section className="org-about"><span className="kicker">TƏŞKİLAT HAQQINDA</span><h2>{item.organization}</h2><p>{item.organizationAbout||'Məlumat əlavə olunmayıb.'}</p></section></article><aside className="apply-card"><span className="kicker">PROQRAM MƏLUMATLARI</span><h3>İştirak detalları</h3><div className="apply-meta"><span><Clock3/>{item.deadline?"Son müraciət tarixi":"Son tarix"}<strong>{item.deadline?formatDate(item.deadline):(item.deadline_note||"Tarix əlavə olunmayıb")}</strong></span><span><CalendarDays/>Proqram müddəti<strong>{item.duration||formatDateRange(item.startDate,item.endDate)}</strong></span><span><MapPin/>Məkan<strong>{item.location||item.city}</strong></span><span><BriefcaseBusiness/>İştirak növü<strong>{item.opportunityType}</strong></span></div><SourceLinks item={item}/><ApplicationButton item={item} status={status}/><p className="apply-note"><ShieldCheck size={15}/> Müraciət yalnız qəbul aktiv olduğu müddətdə mümkündür.</p></aside></div></div></main>
}

function webUrl(value) {
  try { const url=new URL(value); return /^https?:\/\//i.test(value) && ['http:', 'https:'].includes(url.protocol) ? url.href : '' } catch { return '' }
}

function SourceLinks({item}) {
  const official=webUrl(item.official_url), source=webUrl(item.source_url)
  return <div className="program-source">{source&&!item.isDemo&&<p>Məlumat açıq mənbədən götürülüb: <a href={source} target="_blank" rel="noopener noreferrer">{source}</a></p>}{official&&!item.isDemo&&<a className="btn btn-outline apply-button" href={official} target="_blank" rel="noopener noreferrer">Rəsmi saytda müraciət et <ExternalLink size={16}/></a>}</div>
}

function ApplicationButton({item,status}) {
  const {user}=useAuth(); const {notify}=useApp(); const navigate=useNavigate(); const location=useLocation();
  const [applied,setApplied]=useState(false); const [checking,setChecking]=useState(false);
  useEffect(()=>{let active=true;if(!user||!item?.id)return()=>{active=false};setChecking(true);getApplicationForProgram(item.id).then(result=>{if(active)setApplied(Boolean(result))}).catch(error=>{if(active)notify(error.message)}).finally(()=>{if(active)setChecking(false)});return()=>{active=false}},[user,item?.id,notify]);
  const official=webUrl(item.official_url)
  const blocked=status!=='active';
  const label=status==='closed'?'Müraciət müddəti bitib':checking?'Yoxlanılır...':applied?'Siz bu elana artıq müraciət etmisiniz.':status==='upcoming'?'Qəbul tezliklə başlayacaq':'VolunteerHub-da müraciət et';
  const [success,setSuccess]=useState(false)
  async function apply(){if(!user){navigate('/daxil-ol',{state:{from:location.pathname}});return}if(blocked||applied||checking)return;setChecking(true);try{await submitApplication(item.id);void logApplication(item.id);setApplied(true);setSuccess(true)}catch(error){notify(error.message)}finally{setChecking(false)}}
  return <><button className="btn btn-primary apply-button" disabled={blocked||applied||checking} onClick={apply}>{label}{status==='active'&&!applied&&!checking&&<ArrowRight size={16}/>}</button>{success&&<div className="application-feedback" role="status"><p>Müraciətiniz VolunteerHub-da qeyd olundu.</p>{item.organizationClaimed===false&&!item.isDemo&&<><p>Bu təşkilat hələ platformaya qoşulmayıb, müraciətiniz ona avtomatik göndərilmir. Rəsmi qeydiyyatı tamamlamaq üçün rəsmi saytda müraciət edin.</p>{official&&<a className="btn btn-outline" href={official} target="_blank" rel="noopener noreferrer">Rəsmi saytda tamamla <ExternalLink size={16}/></a>}</>}</div>}</>
}

function DetailList({title,values=[]}) {return <section className="detail-list"><span className="kicker">{title.toLocaleUpperCase('az')}</span>{values.length?<ul>{values.map(value=><li key={value}><span><Check size={13}/></span>{value}</li>)}</ul>:<p>Məlumat əlavə olunmayıb.</p>}</section>}

export default Detail;
