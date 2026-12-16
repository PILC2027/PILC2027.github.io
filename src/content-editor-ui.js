import {CONTENT_SECTIONS,contentValues} from './site-content.js';

function previewCard(section,values,lang,{e}){
  const text=key=>e(values[key+lang]);
  const title=text('title');
  let body;
  switch(section){
    case 'hero':
      body=`<div class="content-hero-preview">
        <h3>${text('title')} <em class="${lang==='Hr'?'hero-title-line':''}">${text('accent')}</em></h3>
        <p>${text('themes')}</p><p>${text('description')}</p>
        <span class="content-button-preview">${text('button')} →</span>
      </div>`;
      break;
    case 'contact':
      body=`<h3>${title}</h3><strong>${text('team')}</strong><p>${e(values.email)}<br>${e(values.phone)}</p>
        <hr><strong>${text('organization')}</strong><p>${e(values.address)}<br>${text('city')}</p>`;
      break;
    case 'about':
      body=`<h3>${title}</h3><strong>${text('lead')}</strong><p>${text('body')}</p><p>${text('programme')}</p>`;
      break;
    case 'home':
      body=`<h3>${title}</h3><p>${text('body')}</p><h3>${text('closingTitle')}</h3>`;
      break;
    case 'announcement':
      body=`${title?`<h3>${title}</h3>`:''}<p>${text('body')||'—'}</p>`;
      break;
  }
  return `<article lang="${lang.toLowerCase()}"><span class="eyebrow">${lang==='Hr'?'Hrvatski':'English'}</span>${body}</article>`;
}

function previousVersions(history,{t,e,btn}){
  if(!Array.isArray(history))return '';
  return `<section id="content-history" class="panel editor-history">
    <h3>${t('Previous versions','Prethodne verzije')}</h3>
    <p class="editor-hint">${t('Load a previous version, review it and publish to restore it.','Učitajte prethodnu verziju, pregledajte je i objavite za vraćanje sadržaja.')}</p>
    ${history.length?history.map(h=>{
      const time=h.changedAt?.toDate?.()||(h.changedAt?.seconds?new Date(h.changedAt.seconds*1000):null);
      return `<article class="editor-history-row"><div>
        <strong>${t('Version','Verzija')} ${h.revision-1}</strong>
        ${time?`<small>${t('Replaced on','Zamijenjeno')} ${e(time.toLocaleString(t('en-GB','hr-HR'),{timeZone:'Europe/Zagreb'}))}</small>`:''}
        </div>${btn(t('Load version','Učitaj verziju'),'restore-content','secondary','',`data-history-id="${e(h.id)}"`)}
      </article>`;
    }).join(''):`<p class="muted">${t('No changes have been published yet.','Još nema objavljenih izmjena.')}</p>`}
  </section>`;
}

export function contentEditor({section,values,preview,history,revision},ctx){
  const {t,e,field,btn}=ctx,definition=CONTENT_SECTIONS[section],data=contentValues(section,values);
  const title=e(t(definition.titleEn,definition.titleHr));
  const fields=definition.fields.map(f=>{
    const label=e(t(f.label,f.labelHr));
    if(f.type==='checkbox')return `<label class="check-label full"><input type="checkbox" name="${f.key}" ${data[f.key]?'checked':''}><span>${label}</span></label>`;
    return field(label,f.key,data[f.key],{max:f.max,optional:!f.required,full:!/(En|Hr)$/.test(f.key),
      textarea:f.max>300||f.key.startsWith('title'),rows:f.max>600?4:2,type:f.type||'text'});
  }).join('');
  const form=`<form id="content-form" class="panel editor-card" tabindex="-1">
    <div class="editor-card-heading">
      <span class="editor-step">${t('Editing version','Uređivanje verzije')} ${revision}</span>
      <h2>${title}</h2><p class="muted">${t('Enter plain text. The layout and images stay in place.','Unesite običan tekst. Raspored i slike ostaju zadani.')}</p>
    </div>
    <div class="content-editor-fields form-grid">${fields}</div>
    <p class="form-message" role="alert"></p>
    <div class="editor-actions">
      ${btn(t('Reload published version','Učitaj objavljenu verziju'),'reload-content','secondary','')}
      <button type="submit" class="btn primary">${t('Review changes','Pregled izmjena')}</button>
    </div>
  </form>`;
  const review=preview?`<section class="panel editor-card" id="content-preview" tabindex="-1">
    <div class="editor-card-heading">
      <span class="editor-step">${t('Review','Pregled')}</span><h2>${title}</h2>
      <p class="muted">${t('These changes are not published yet.','Ove izmjene još nisu objavljene.')}</p>
    </div>
    <div class="editor-preview-content">
      <div class="editor-language-grid">${['Hr','En'].map(lang=>previewCard(section,preview,lang,ctx)).join('')}</div>
      ${section==='announcement'?`<p class="notice">${preview.enabled?t('This notice will appear on the homepage.','Obavijest će biti vidljiva na početnoj.'):t('This notice will only be visible to administrators.','Obavijest će biti vidljiva samo administratorima.')}</p>`:''}
    </div>
    <div class="editor-actions">
      ${btn(t('Back to editing','Natrag na uređivanje'),'back-content-preview','secondary','')}
      ${btn(t('Publish changes','Objavi izmjene'),'publish-content','gold','check')}
    </div>
  </section>`:'';
  return `<section class="editor-workspace">
    <div class="editor-workspace-heading"><div>
      <span class="eyebrow">PILC 2027</span><h2>${t('Site content','Sadržaj stranice')}</h2>
      <p class="muted">${t('Review both languages before publishing. Each section has its own version history.','Prije objave pregledajte oba jezika. Svaki odjeljak ima svoju povijest izmjena.')}</p>
    </div></div>
    <div class="content-editor-layout">
      <aside class="panel content-section-menu">
        <h3>${t('Choose a section','Odaberite odjeljak')}</h3>
        ${Object.entries(CONTENT_SECTIONS).map(([id,d])=>`<button type="button" data-action="content-section" data-section="${id}" class="${section===id?'selected':''}" aria-pressed="${section===id}">${e(t(d.titleEn,d.titleHr))}<span aria-hidden="true">→</span></button>`).join('')}
        <p class="editor-hint">${t('Payment details, offers and official submission instructions are managed separately.','Podaci za uplatu, ponude i službene upute za predaju radova uređuju se zasebno.')}</p>
      </aside>
      <div class="editor-main">
        ${preview?review:form}
        <div class="content-history-toolbar">${btn(t('Previous versions','Prethodne verzije'),'content-history','secondary','clock')}</div>
        ${previousVersions(history,ctx)}
      </div>
    </div>
  </section>`;
}
