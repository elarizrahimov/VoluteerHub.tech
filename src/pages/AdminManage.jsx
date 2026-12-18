import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient.js'
import { backendWarning } from '../services/supabaseService.js'
import { deleteOrganization, deleteProgram, saveOrganization, saveProgram, uploadAdminImage } from '../services/adminService.js'
import OrganizationLogo from '../components/OrganizationLogo.jsx'

const emptyProgram = { title:'', slug:'', description:'', full_description:'', objectives:[], responsibilities:[], requirements:[], skills:[], benefits:[], category:'Könüllülük', opportunity_type:'Könüllü', city:'Bakı', location:'', start_date:'', end_date:'', deadline:'', organization_id:'', cover_image_url:'', is_featured:false }
const listFields = [['objectives','Proqramın məqsədləri'],['responsibilities','İştirakçıların vəzifələri'],['requirements','İştirak tələbləri'],['skills','Tələb olunan bacarıqlar'],['benefits','İştirakın üstünlükləri']]

export default function AdminManage() {
  const [organizations,setOrganizations]=useState([]); const [programs,setPrograms]=useState([])
  const [organization,setOrganization]=useState({name:'',initials:'',about:'',logo_url:''}); const [program,setProgram]=useState(emptyProgram)
  const [editingProgram,setEditingProgram]=useState(null); const [coverPreview,setCoverPreview]=useState(''); const [logoPreview,setLogoPreview]=useState('')
  const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const [loading,setLoading]=useState(true)
  async function reload() {
    const [orgs,items]=await Promise.all([supabase.from('organizations').select('id,name,initials,about,logo_url,status,is_trusted,created_at').order('name'),supabase.from('programs').select('*, organizations(name, initials, logo_url)').order('created_at',{ascending:false})])
    const error=orgs.error||items.error
    if(error){backendWarning(error);setMessage('Məlumatları yükləmək alınmadı. Yenidən cəhd edin.');setLoading(false);return}
    setOrganizations(orgs.data||[]);setPrograms(items.data||[]);setLoading(false)
  }
  useEffect(()=>{reload()},[])
  const updateProgram=(key,value)=>setProgram(current=>({...current,[key]:value}))
  async function upload(event,bucket,setValue,setPreview) {
    const file=event.target.files?.[0]; if(!file)return
    setBusy(true);setMessage('');setPreview(URL.createObjectURL(file))
    try { const url=await uploadAdminImage(file,bucket);setValue(url);setPreview(url) }
    catch(error){setMessage(error.message||'Şəkli yükləmək alınmadı.');event.target.value=''}
    finally{setBusy(false)}
  }
  async function submitProgram(event) {
    event.preventDefault();setBusy(true);setMessage('')
    try {
      const clean={...program,...Object.fromEntries(listFields.map(([key])=>[key,(program[key]||[]).map(value=>String(value).trim()).filter(Boolean)]))}
      await saveProgram(clean,editingProgram);setProgram(emptyProgram);setEditingProgram(null);setCoverPreview('');await reload();setMessage('Elan yadda saxlanıldı.')
    } catch(error){setMessage(error.message||'Elanı saxlamaq alınmadı.')} finally{setBusy(false)}
  }
  async function submitOrganization(event) {
    event.preventDefault();setBusy(true);setMessage('')
    try { await saveOrganization(organization,organization.id);setOrganization({name:'',initials:'',about:'',logo_url:''});setLogoPreview('');await reload();setMessage('Təşkilat yadda saxlanıldı.') }
    catch(error){setMessage(error.message||'Təşkilatı saxlamaq alınmadı.')} finally{setBusy(false)}
  }
  async function removeProgram(id){setBusy(true);try{await deleteProgram(id);await reload();setMessage('Elan silindi.')}catch(error){setMessage(error.message||'Elanı silmək alınmadı.')}finally{setBusy(false)}}
  async function removeOrganization(id){setBusy(true);try{await deleteOrganization(id);await reload();setMessage('Təşkilat silindi.')}catch(error){setMessage(error.message||'Təşkilatı silmək alınmadı.')}finally{setBusy(false)}}
  function editProgram(item){const values={...item};delete values.organizations;setEditingProgram(item.id);setProgram({...emptyProgram,...values});setCoverPreview(item.cover_image_url||'')}

  if(loading)return <section className="section"><p role="status">İdarəetmə məlumatları yüklənir...</p></section>
  return <div className="admin-management">
    <section className="section"><h2>{editingProgram?'Elanı redaktə et':'Elan əlavə et'}</h2>
      <form className="admin-form" onSubmit={submitProgram}>
        <div className="form-row"><label className="field-label">Elanın adı<input required value={program.title} onChange={e=>updateProgram('title',e.target.value)}/></label><label className="field-label">Slug<input required value={program.slug} onChange={e=>updateProgram('slug',e.target.value)}/></label></div>
        <label className="field-label">Qısa məlumat<textarea required value={program.description} onChange={e=>updateProgram('description',e.target.value)}/></label>
        <label className="field-label">Proqram haqqında<textarea value={program.full_description||''} onChange={e=>updateProgram('full_description',e.target.value)}/></label>
        {listFields.map(([key,label])=><label className="field-label" key={key}>{label}<textarea rows="4" placeholder="Hər maddəni ayrıca sətirdə yazın" value={(program[key]||[]).join('\n')} onChange={e=>updateProgram(key,e.target.value.split('\n'))}/></label>)}
        <div className="form-row"><label className="field-label">Kateqoriya<select value={program.category} onChange={e=>updateProgram('category',e.target.value)}>{['Könüllülük','Layihələr','Təcrübə','Tədbirlər'].map(value=><option key={value}>{value}</option>)}</select></label><label className="field-label">İmkan növü<input value={program.opportunity_type} onChange={e=>updateProgram('opportunity_type',e.target.value)}/></label></div>
        <div className="form-row"><label className="field-label">Təşkilat<select required value={program.organization_id||''} onChange={e=>updateProgram('organization_id',e.target.value)}><option value="">Təşkilat seçin</option>{organizations.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label className="field-label">Şəhər<input value={program.city} onChange={e=>updateProgram('city',e.target.value)}/></label></div>
        <label className="field-label">Məkan<input value={program.location} onChange={e=>updateProgram('location',e.target.value)}/></label>
        <div className="form-row">{[['start_date','Başlama tarixi'],['end_date','Bitmə tarixi'],['deadline','Son müraciət tarixi']].map(([key,label])=><label className="field-label" key={key}>{label}<input type="date" value={program[key]||''} onChange={e=>updateProgram(key,e.target.value)}/></label>)}</div>
        <label className="field-label">Örtük şəkli — JPG, PNG və ya WEBP; maksimum 5 MB<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,'program-covers',url=>updateProgram('cover_image_url',url),setCoverPreview)}/></label>
        {coverPreview&&<img className="admin-image-preview" src={coverPreview} alt="Elan örtüyünün önbaxışı"/>}
        <label className="checkbox-label"><input type="checkbox" checked={Boolean(program.is_featured)} onChange={e=>updateProgram('is_featured',e.target.checked)}/> Seçilmiş elan</label>
        <div className="admin-form-actions"><button className="btn btn-primary" disabled={busy}>{busy?'Yüklənir...':editingProgram?'Dəyişiklikləri saxla':'Elan əlavə et'}</button>{editingProgram&&<button type="button" className="btn btn-outline" onClick={()=>{setProgram(emptyProgram);setEditingProgram(null);setCoverPreview('')}}>Ləğv et</button>}</div>
      </form>
      <div className="admin-records">{programs.length?programs.map(item=><article className="value-card" key={item.id}><div className="org-line"><OrganizationLogo organization={{name:item.organizations?.name,initials:item.organizations?.initials,logo_url:item.logo_url||item.organizations?.logo_url}} size="inline"/><span>{item.organizations?.name||'Təşkilat'}</span></div><b>{item.title}</b><span>{item.category}</span><div className="admin-form-actions"><button type="button" className="btn btn-outline" onClick={()=>editProgram(item)}>Redaktə</button><button type="button" className="btn btn-outline" onClick={()=>removeProgram(item.id)} disabled={busy}>Sil</button></div></article>):<p>Hələ elan yoxdur.</p>}</div>
    </section>
    <section className="section"><h2>Təşkilatları idarə et</h2><form className="admin-form" onSubmit={submitOrganization}>
      <label className="field-label">Təşkilatın adı<input required value={organization.name} onChange={e=>setOrganization(current=>({...current,name:e.target.value}))}/></label>
      <label className="field-label">Qısa ad<input value={organization.initials} onChange={e=>setOrganization(current=>({...current,initials:e.target.value}))}/></label>
      <label className="field-label">Haqqında<textarea value={organization.about} onChange={e=>setOrganization(current=>({...current,about:e.target.value}))}/></label>
      <label className="field-label">Loqo — JPG, PNG və ya WEBP; maksimum 5 MB<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e,'organization-logos',url=>setOrganization(current=>({...current,logo_url:url})),setLogoPreview)}/></label>
      {logoPreview&&<img className="admin-logo-preview" src={logoPreview} alt="Təşkilat loqosunun önbaxışı"/>}
      <div className="admin-form-actions"><button className="btn btn-primary" disabled={busy}>{organization.id?'Təşkilatı redaktə et':'Təşkilat əlavə et'}</button>{organization.id&&<button type="button" className="btn btn-outline" onClick={()=>{setOrganization({name:'',initials:'',about:'',logo_url:''});setLogoPreview('')}}>Yeni təşkilat</button>}</div>
    </form>
    <div className="admin-records">{organizations.length?organizations.map(item=><article className="value-card" key={item.id}><div className="org-line"><OrganizationLogo organization={item} size="inline"/><b>{item.name}</b></div><div className="admin-form-actions"><button type="button" className="btn btn-outline" onClick={()=>{setOrganization(item);setLogoPreview(item.logo_url||'')}}>Redaktə</button><button type="button" className="btn btn-outline" onClick={()=>removeOrganization(item.id)} disabled={busy}>Sil</button></div></article>):<p>Hələ təşkilat yoxdur.</p>}</div></section>
    {message&&<p className="form-message" role="status">{message}</p>}
  </div>
}
