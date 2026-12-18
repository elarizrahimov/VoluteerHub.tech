const rules = [
  ['length','Minimum 8 simvol', value => value.length >= 8],
  ['lower','Bir kiçik hərf', value => /[a-zəğıöüçş]/.test(value)],
  ['upper','Bir böyük hərf', value => /[A-ZƏĞIİÖÜÇŞ]/.test(value)],
  ['number','Bir rəqəm', value => /\d/.test(value)],
  ['special','Bir xüsusi simvol (!@#$%^&*)', value => /[!@#$%^&*]/.test(value)],
]
export const isStrongPassword = value => rules.every(([, , test]) => test(value))
export default function PasswordStrength({ value = '' }) {
  if (!value) return <ul className="password-rules">{rules.map(([id,label])=><li key={id}>{label}</li>)}</ul>
  const score = rules.filter(([, , test]) => test(value)).length
  const name = score < 3 ? 'Zəif' : score < 5 ? 'Orta' : 'Güclü'
  return <div className="password-strength" aria-live="polite"><div className="password-meter" data-score={score}><span style={{width:`${score*20}%`}}/></div><span>Şifrə gücü: <b>{name}</b></span><ul className="password-rules">{rules.map(([id,label,test])=><li className={test(value)?'passed':''} key={id}>{test(value)?'✓':'•'} {label}</li>)}</ul></div>
}
