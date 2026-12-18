import { useEffect, useState } from 'react'

function makeInitials(organization) {
  if (organization?.initials) return organization.initials
  return String(organization?.name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toLocaleUpperCase('az')
}

export default function OrganizationLogo({ organization = {}, size = 'default' }) {
  const logoUrl = organization.logo_url || organization.logoUrl || organization.organizationLogo || ''
  const [failed, setFailed] = useState(false)

  useEffect(() => setFailed(false), [logoUrl])

  return (
    <span className={`organization-logo organization-logo-${size}`}>
      {logoUrl && !failed ? (
        <img
          src={logoUrl}
          alt={`${organization.name || 'Təşkilat'} loqosu`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{makeInitials(organization) || 'VH'}</span>
      )}
    </span>
  )
}
