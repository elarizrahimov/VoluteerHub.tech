import { useEffect, useState } from 'react'
import OrganizationLogo from './OrganizationLogo.jsx'

export default function OpportunityCover({ item, className = '', showFallbackLogo = true }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [item.coverImage])
  const hasCover = item.coverImage && !failed
  const organization = { name: item.organization, initials: item.organizationInitials, logo_url: item.logoUrl || item.organizationLogo }
  const kind = item.category === 'Tədbirlər' ? 'event' : item.category === 'Təcrübə' ? 'intern' : item.category === 'Layihələr' ? 'project' : 'volunteer'
  return <div className={`cover ${className} cover-${kind} ${hasCover ? 'cover-has-image' : 'cover-missing'}`}>
    {hasCover && <img src={item.coverImage} alt={`${item.title} üçün vizual`} loading="lazy" width="1800" height="1104" onError={() => setFailed(true)} />}
    {(hasCover || showFallbackLogo) && <OrganizationLogo organization={organization} size={hasCover ? 'corner' : 'cover'} />}
  </div>
}
