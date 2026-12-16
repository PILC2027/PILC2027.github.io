const bilingual=(key,en,hr,labelEn,labelHr,max=2000,required=true)=>[
  {key:key+'Hr',label:labelEn+' · Croatian',labelHr:labelHr+' · hrvatski',value:hr,max,required},
  {key:key+'En',label:labelEn+' · English',labelHr:labelHr+' · engleski',value:en,max,required}
];

export const CONTENT_SECTIONS={
  hero:{titleEn:'Homepage banner',titleHr:'Banner na početnoj',fields:[
    ...bilingual('title','Where leaders\nmeet','Gdje lideri\nsusreću','Main title','Glavni naslov',120),
    ...bilingual('accent','future leaders.','buduće lidere.','Highlighted part of title','Istaknuti dio naslova',100),
    ...bilingual('themes','Talent / Technology / Sustainability / Impact','Talent / Tehnologija / Održivost / Utjecaj','Themes','Teme',240),
    ...bilingual('description','Where ideas meet, connections grow and perspectives shift. Be part of the conversation.','Mjesto ideja, povezivanja i novih perspektiva. Budite dio razgovora.','Short description','Kratki opis',600),
    ...bilingual('button','Explore the programme','Istražite program','Button label','Tekst gumba',60)
  ]},
  home:{titleEn:'Homepage introduction',titleHr:'Uvod na početnoj',fields:[
    ...bilingual('title','A meeting of\nideas & people.','Susret\nideja i ljudi.','Introduction title','Naslov uvoda',160),
    ...bilingual('body','PILC brings the academic community, professionals and future leaders together. Explore the conference programme.','PILC okuplja akademsku zajednicu, profesionalce i buduće lidere. Istražite program konferencije.','Introduction','Uvodni tekst',2000),
    ...bilingual('closingTitle','Your next conversation starts here.','Vaš sljedeći razgovor počinje ovdje.','Closing banner title','Naslov završnog bannera',160)
  ]},
  about:{titleEn:'About the conference',titleHr:'O konferenciji',fields:[
    ...bilingual('title','Knowledge meets experience.','Znanje susreće iskustvo.','Page title','Naslov stranice',160),
    ...bilingual('lead','A meeting place for the academic community, professionals and the next generation of leaders.','Mjesto susreta akademske zajednice, profesionalaca i nove generacije lidera.','Lead paragraph','Istaknuti uvod',1000),
    ...bilingual('body','PAR International Leadership Conference connects theoretical knowledge with professional skills. Organised by PAR University of Applied Sciences alongside international partners, PILC brings scientific research and practical leadership development into one programme.','PAR International Leadership Conference povezuje teorijska znanja i profesionalne vještine. U organizaciji Veleučilišta PAR i međunarodnih partnera, PILC spaja znanstvena istraživanja i praktičan razvoj liderskih vještina.','Introduction','Uvodni tekst',3000),
    ...bilingual('programme','The conference explores leadership and management in the economy, education, sport and tourism. Its scientific programme offers space to present research, while the professional programme encourages learning, dialogue and new connections.','Konferencija istražuje liderstvo i menadžment u gospodarstvu, obrazovanju, sportu i turizmu. Znanstveni program pruža prostor za predstavljanje istraživanja, a stručni program potiče učenje, dijalog i nova povezivanja.','Programme introduction','Uvod o programu',3000)
  ]},
  contact:{titleEn:'Contact details',titleHr:'Kontaktni podaci',fields:[
    ...bilingual('title','Get in touch.','Javite nam se.','Page title','Naslov stranice',160),
    ...bilingual('team','PILC Organising Committee','Organizacijski odbor PILC-a.','Contact team','Naziv odbora',160),
    ...bilingual('organization','PAR University of Applied Sciences','Veleučilište PAR','Organisation','Organizacija',200),
    {key:'email',label:'Contact email',labelHr:'Kontaktni e-mail',value:'conference@par.hr',max:254,required:true,type:'email'},
    {key:'phone',label:'Phone number',labelHr:'Telefon',value:'+385 51 327 037',max:40,required:true,type:'tel'},
    {key:'address',label:'Street address',labelHr:'Ulica i kućni broj',value:'Trg Riječke rezolucije 4',max:250,required:true},
    ...bilingual('city','51000 Rijeka, Croatia','51000 Rijeka, Hrvatska','City and country','Grad i država',200)
  ]},
  announcement:{titleEn:'Homepage notice',titleHr:'Obavijest na početnoj',fields:[
    {key:'enabled',label:'Show this notice on the homepage',labelHr:'Prikaži obavijest na početnoj',value:false,type:'checkbox'},
    ...bilingual('title','','','Notice title','Naslov obavijesti',160,false),
    ...bilingual('body','','','Notice text','Tekst obavijesti',1500,false)
  ]}
};

export function contentValues(section,values={}){
  const definition=CONTENT_SECTIONS[section];
  if(!definition)throw new Error('Unknown content section');
  return Object.fromEntries(definition.fields.map(f=>[f.key,f.type==='checkbox'?(typeof values[f.key]==='boolean'?values[f.key]:f.value):(typeof values[f.key]==='string'?values[f.key].trim():f.value)]));
}

export function validateContent(section,values){
  for(const f of CONTENT_SECTIONS[section].fields){
    if(f.type==='checkbox'){if(typeof values[f.key]!=='boolean')return 'invalid';continue;}
    if(typeof values[f.key]!=='string'||values[f.key].length>f.max||(f.required&&!values[f.key].trim()))return 'required';
  }
  if(section==='contact'){
    if(!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(values.email))return 'email';
    if(!/^[+0-9 ()-]{5,40}$/.test(values.phone)||!/[0-9]/.test(values.phone))return 'phone';
  }
  if(section==='announcement'&&values.enabled&&(!values.bodyEn.trim()||!values.bodyHr.trim()))return 'notice';
  return '';
}
