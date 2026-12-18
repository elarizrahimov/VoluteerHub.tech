import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function PasswordInput({ label = 'Şifrə', name = 'password', placeholder, value, onChange, autoComplete, required = true, minLength, hint }) {
  const [visible, setVisible] = useState(false)
  return <label className="field-label password-field">{label}<span className="password-control"><input name={name} type={visible ? 'text' : 'password'} placeholder={placeholder} value={value} onChange={onChange} autoComplete={autoComplete} required={required} minLength={minLength}/><button type="button" className="password-toggle" aria-label={visible ? 'Şifrəni gizlət' : 'Şifrəni göstər'} onClick={() => setVisible(current => !current)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span>{hint&&<small>{hint}</small>}</label>
}
