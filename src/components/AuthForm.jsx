import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import PasswordInput from './PasswordInput.jsx'
import PasswordStrength, { isStrongPassword } from './PasswordStrength.jsx'

export default function AuthForm({ signup = false }) {
  const { signIn, signUp, ready } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [terms, setTerms] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [waitUntil, setWaitUntil] = useState(0)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000)))
    update()
    const timer = window.setInterval(update, 250)
    return () => window.clearInterval(timer)
  }, [waitUntil])
  async function submit(event) {
    event.preventDefault()
    if (seconds > 0) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    if (signup && !isStrongPassword(password)) { setMessage('Şifrə 8 simvol, kiçik və böyük hərf, rəqəm və !@#$%^&* simvollarından birini saxlamalıdır.'); return }
    if (signup && password !== confirm) { setMessage('Şifrələr eyni deyil.'); return }
    if (signup && !terms) { setMessage('Davam etmək üçün məxfilik siyasəti ilə razılaş.'); return }
    setBusy(true); setMessage('')
    try {
      if (signup) {
        const result = await signUp({ email, password, fullName: [form.get('firstName'), form.get('lastName')].filter(Boolean).join(' '), phone: form.get('phone'), privacyAccepted: terms, termsAccepted: terms })
        setMessage(result.session ? 'Qeydiyyat tamamlandı. E-poçtunu təsdiqlə.' : 'E-poçtunu təsdiqlə, sonra hesabına daxil ol.')
      } else {
        await signIn(email, password); setAttempts(0); setWaitUntil(0)
        navigate(location.state?.from || '/kabinet', { replace: true })
      }
    } catch (error) {
      if (!signup) {
        const failed = attempts + 1; setAttempts(failed)
        if (failed >= 5) { setAttempts(0); setWaitUntil(Date.now() + 60000); setMessage('Çox sayda uğursuz giriş cəhdi. Zəhmət olmasa 60 saniyə gözləyin.') }
        else setMessage(error.message || 'E-poçt və ya şifrə yanlışdır')
      } else setMessage(error.message || 'Sorğu zamanı xəta baş verdi.')
    } finally { setBusy(false) }
  }
  return <main className="auth-page"><div className="auth-visual"><div className="auth-art"><span className="kicker">GƏLƏCƏYİNƏ İNVESTİSİYA ET</span><h2>Yeni yol<br/>bir addımla<br/><i>başlayır.</i></h2><p>Öyrən, paylaş, imkanlarını genişləndir.</p><div className="auth-star">✳</div></div></div><div className="auth-form-wrap"><div className="auth-form"><Link className="back-link" to="/"><ArrowLeft size={16}/> Ana səhifə</Link><span className="kicker">{signup?'İLK ADDIMINI AT':'YENİDƏN XOŞ GƏLMİSƏN'}</span><h1>{signup?'Hesab yarat':'Daxil ol'}</h1><p>{signup?'Gənclər üçün imkanları kəşf etməyə başla.':'Davam etmək üçün məlumatlarını daxil et.'}</p><form onSubmit={submit}>{signup&&<div className="form-row"><label className="field-label">Ad<input name="firstName" required placeholder="Adın"/></label><label className="field-label">Soyad<input name="lastName" placeholder="Soyadın"/></label></div>}{signup&&<label className="field-label">Telefon<input name="phone" placeholder="+994 00 000 00 00"/></label>}<label className="field-label">E-poçt<input name="email" required type="email" autoComplete="email" placeholder="ad@example.com"/></label><PasswordInput label="Şifrə" placeholder={signup?'Güclü şifrə yarat':'Şifrən'} autoComplete={signup?'new-password':'current-password'} value={password} onChange={event=>setPassword(event.target.value)} minLength={signup?8:undefined}/>{!signup&&<p className="forgot-password"><Link to="/sifre-berpa">Şifrəni unutdun?</Link></p>}{signup&&<PasswordStrength value={password}/ >}{signup&&<><PasswordInput label="Şifrənin təkrarı" name="confirm" placeholder="Şifrəni yenidən yaz" autoComplete="new-password" value={confirm} onChange={event=>setConfirm(event.target.value)}/>{confirm&&<p className={password===confirm?'password-match':'password-mismatch'}>{password===confirm?<><Check size={15}/> Şifrələr eynidir.</>:'Şifrələr eyni deyil.'}</p>}<label className="checkbox-label"><input type="checkbox" name="terms" checked={terms} onChange={event=>setTerms(event.target.checked)}/> <span><Link to="/mexfilik">Məxfilik siyasəti</Link> və <Link to="/istifade-sertleri">istifadə şərtləri</Link> ilə razıyam.</span></label></>}{message&&<div className="form-message" role="status">{message}</div>}{seconds>0&&<p role="status">Yenidən cəhdə {seconds} saniyə qalıb.</p>}<button className="btn btn-primary auth-submit" disabled={busy||seconds>0||(signup&&(!isStrongPassword(password)||password!==confirm||!terms))}>{busy?'Gözlə...':signup?'Qeydiyyatdan keç':'Daxil ol'} <ArrowRight size={16}/></button></form><div className="auth-switch">{signup?'Artıq hesabın var?':'Hesabın yoxdur?'} <Link to={signup?'/daxil-ol':'/qeydiyyat'}>{signup?'Daxil ol':'Qeydiyyatdan keç'}</Link></div><div className="auth-demo"><ShieldCheck size={15}/> {ready?'Təhlükəsiz Supabase bağlantısı':'Supabase qurulmayıb; demo elanları işləyir.'}</div></div></div></main>
}
