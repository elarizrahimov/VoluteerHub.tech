-- Nümayiş elanları. Mövcud qeydlər saxlanılır.
begin;
insert into public.organizations(name,initials) values
 ('Nümunə Gənclər Təşkilatı','NG'),
 ('Nümunə Ekoloji Təşəbbüs','NE'),
 ('Nümunə Texnologiya Mərkəzi','NT')
on conflict(name) do nothing;

insert into public.programs(slug,title,organization_id,description,full_description,category,opportunity_type,deadline,status,is_demo)
select s.slug,s.title,o.id,s.description,s.description,s.category,s.category,s.deadline::date,'active',true
from (values
 ('numune-gencler-gorusu','Nümunə gənclər görüşü','Nümunə Gənclər Təşkilatı','Tədbir','Gənclərin tanış olması üçün nümunə görüş.','2027-01-31'),
 ('numune-eko-gorus','Nümunə ekoloji görüş','Nümunə Ekoloji Təşəbbüs','Tədbir','Ekoloji mövzular üzrə nümunə görüş.','2027-02-07'),
 ('numune-gencler-layihesi','Nümunə gənclər layihəsi','Nümunə Gənclər Təşkilatı','Layihə','Gənclər üçün nümunə layihə fəaliyyəti.','2027-02-15'),
 ('numune-eko-layihesi','Nümunə ekoloji layihə','Nümunə Ekoloji Təşəbbüs','Layihə','Ekoloji mövzuda nümunə layihə.','2027-02-22'),
 ('numune-texnologiya-tecrube','Nümunə texnologiya təcrübəsi','Nümunə Texnologiya Mərkəzi','Təcrübə','Texnologiya mövzusunda nümunə təcrübə proqramı.','2027-03-01'),
 ('numune-digital-tecrube','Nümunə rəqəmsal təcrübə','Nümunə Texnologiya Mərkəzi','Təcrübə','Rəqəmsal bacarıqlar üzrə nümunə proqram.','2027-03-15')
) as s(slug,title,org,category,description,deadline)
join public.organizations o on o.name=s.org
on conflict(slug) do nothing;
commit;
