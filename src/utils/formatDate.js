const months = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avqust','sentyabr','oktyabr','noyabr','dekabr']

function parts(value) {
  if (!value) return null
  const match = String(value).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (!match) return null
  const [, year, month, day] = match
  const monthIndex = Number(month) - 1
  if (monthIndex < 0 || monthIndex > 11) return null
  return { year, month: months[monthIndex], day: String(Number(day)) }
}

export function formatDate(value) {
  const date = parts(value)
  return date ? `${date.day} ${date.month} ${date.year}` : 'Tarix əlavə olunmayıb'
}

export function formatDateRange(start, end) {
  const first = parts(start)
  const last = parts(end)
  if (!first) return formatDate(end)
  if (!last) return formatDate(start)
  const left = `${first.day} ${first.month}`
  const right = `${last.day} ${last.month}`
  return `${left} ${first.year === last.year ? '–' : first.year + ' –'} ${right} ${last.year}`
}
