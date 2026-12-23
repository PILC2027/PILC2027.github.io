import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {mkdir,readFile} from 'node:fs/promises';
import path from 'node:path';
let bundle;
test.beforeAll(async()=>{const r=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'esm',plugins:[{name:'test-api',setup(b){b.onResolve({filter:/^\.\/api\.js$/},()=>({path:path.resolve('tests/mock-api.js')}));}}]});bundle=r.outputFiles[0].text;await mkdir('tests/generated',{recursive:true});});
async function open(page,scenario='signedout',hash=''){if(!hash&&['signedout','pending'].includes(scenario))hash='#login';await page.route('**/assets/app.js',r=>r.fulfill({contentType:'text/javascript',body:bundle}));await page.goto('/?test='+scenario+hash);await expect(page.locator('.boot')).toHaveCount(0);}
async function publishEditor(page,kind='session'){await page.locator('#'+kind+'-form button[type=submit]').click();await page.locator('[data-action=publish-'+kind+']').click();await expect(page.locator('[data-action=publish-'+kind+']')).toHaveCount(0);}
test('sign in, registration, reset, language and colour theme',async({page})=>{
 await open(page);await expect(page.getByRole('heading',{name:'Log in to PILC 2027'})).toBeVisible();
 await page.locator('[data-action=theme]').click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.getByLabel('Switch to Croatian').click();await expect(page.getByRole('heading',{name:'Prijava na PILC 2027'})).toBeVisible();
 await page.getByLabel('Switch to English').click();await page.getByRole('button',{name:'Forgot password?'}).click();await page.getByLabel('Email address').fill('test@example.com');await page.getByRole('button',{name:'Send reset link'}).click();await expect(page.getByRole('status')).toContainText('reset link');
 await page.getByRole('button',{name:'Create an account',exact:true}).click();await page.getByLabel('First name').fill('Željka');await page.getByLabel('Last name').fill('Šimić');await page.getByLabel('Affiliation / organisation').fill('PAR');await page.getByLabel('Email address').fill('test@example.com');await page.getByLabel('Password',{exact:true}).fill('Example123!');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Create account',exact:true}).click();await expect(page.getByRole('heading',{name:'You’re on the list.'})).toBeVisible();
});
test('invalid credentials give an actionable error',async({page})=>{await open(page);await page.getByLabel('Email address').fill('test@example.com');await page.getByLabel('Password',{exact:true}).fill('incorrect');await page.locator('button[type=submit]').click();await expect(page.getByRole('alert')).toContainText('incorrect');});
test('pending registration cannot enter the portal or admin',async({page})=>{await open(page,'pending','#admin');await expect(page.getByRole('heading',{name:'You’re on the list.'})).toBeVisible();await expect(page.locator('#navigation a[href="#admin"]')).toHaveCount(0);await expect(page.locator('#navigation a[href="#my-programme"]')).toHaveCount(0);});
test('profile changes update badge, certificate is locked, PDF handles Croatian names',async({page})=>{
 await open(page,'guest','#profile');await page.getByLabel('First name').fill('Đurđica');await page.getByRole('button',{name:'Save changes'}).click();await expect(page.locator('.badge-body h2')).toContainText('Đurđica');await expect(page.getByRole('button',{name:'Download certificate',exact:true})).toBeDisabled();
 let event,file;await expect(page.locator('[data-action=demo-certificate]')).toHaveCount(0);
 event=page.waitForEvent('download');await page.getByRole('button',{name:'Download badge'}).click();file=await event;await file.saveAs('tests/generated/badge.pdf');await page.screenshot({path:'tests/generated/profile-desktop.png',fullPage:true,animations:'disabled'});
 await page.goto('/?test=guest#admin');await expect(page.getByRole('heading',{name:'Administrator access required'})).toBeVisible();
});
test('presenter can submit a PDF link and update metadata',async({page})=>{await open(page,'presenter','#papers');await fillRegistration(page);await page.getByLabel('Paper title').fill('Leadership research');await page.getByLabel('Abstract').fill(('Research into future leadership. '+ 'research '.repeat(210)).trim());await page.getByLabel('Optional link to your manuscript').fill('https://example.com/paper.pdf');await page.getByRole('button',{name:'Submit paper',exact:true}).click();await expect(page.getByRole('button',{name:'Resubmit paper'})).toBeVisible();});
test('admin approves users and can add, edit and delete programme and presenters',async({page})=>{
 await open(page,'admin','#admin');await page.getByRole('button',{name:'Approve',exact:true}).click();await expect(page.locator('tr').filter({hasText:'Ana Horvat'}).locator('.pill')).toHaveText('Approved');await expect(page.locator('tr').filter({hasText:'Ana Horvat'}).locator('select')).toHaveValue('presenter');
 await page.locator('[data-admin-tab=programme]').click();await page.getByLabel('Title · English').fill('New session');await page.getByLabel('Title · Croatian').fill('Nova sesija');await page.getByLabel('Format (EN / HR)').fill('Panel');await page.getByLabel(/^Start/).fill('09:00');await page.getByLabel(/^End/).fill('10:00');await page.getByLabel('Room (EN / HR)').fill('A');await publishEditor(page);await expect(page.locator('.admin-item h3').filter({hasText:'New session'})).toHaveCount(1);await page.locator('.admin-item').filter({hasText:'New session'}).getByRole('button',{name:'Edit',exact:true}).click();await page.getByLabel('Title · English').fill('Edited session');await publishEditor(page);await expect(page.locator('.admin-item h3').filter({hasText:'Edited session'})).toHaveCount(1);page.on('dialog',d=>d.accept());await page.locator('.admin-item').filter({hasText:'Edited session'}).locator('[data-action=delete-session]').click();await expect(page.locator('.admin-item').filter({hasText:'Edited session'})).toContainText('Hidden');
 await page.locator('[data-admin-tab=presenters]').click();await page.getByLabel('Full name').fill('Demo Presenter');await page.getByLabel('Role / topic · English').fill('Leadership');await page.getByLabel('Role / topic · Croatian').fill('Liderstvo');await page.getByLabel('Biography · English').fill('A demo biography.');await page.getByLabel('Biography · Croatian').fill('Ogledna biografija.');await publishEditor(page,'presenter');await expect(page.locator('.admin-item h3')).toHaveText('Demo Presenter');await page.getByRole('button',{name:'Edit',exact:true}).click();await page.getByLabel('Full name').fill('Updated Presenter');await publishEditor(page,'presenter');await expect(page.locator('.admin-item h3')).toHaveText('Updated Presenter');await page.getByRole('button',{name:'Delete',exact:true}).click();await expect(page.locator('.admin-item')).toHaveCount(0);
});
test('responsive pages fit desktop and mobile in both languages and themes',async({page})=>{
 await open(page,'admin');
 for(const width of [1440,390]){await page.setViewportSize({width,height:900});for(const route of ['home','programme','academy','my-programme','profile','about','contact','papers','admin']){await page.goto('/?test=admin#'+route);await expect(page.locator('.loading-line')).toHaveCount(0);await expect(page.locator('.boot')).toHaveCount(0);const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);expect(overflow,`${route} ${width}`).toBe(false);if(['home','profile','admin'].includes(route))await page.screenshot({path:`tests/generated/${route}-${width}.png`,fullPage:true,animations:'disabled'});}await page.locator('[data-action=theme]').click();await page.getByLabel('Switch to Croatian').click();await page.goto('/?test=admin#home');await page.screenshot({path:`tests/generated/home-dark-hr-${width}.png`,fullPage:true,animations:'disabled'});await page.locator('[data-action=theme]').click();await page.getByLabel('Switch to English').click();}
 await page.goto('/?test=admin');await page.getByLabel('Open navigation').click();await expect(page.locator('#navigation')).toBeVisible();
});
test('production login page loads with actual Firebase SDK',async({page})=>{const errors=[];page.on('pageerror',err=>errors.push(err.message));await page.goto('/#login');await expect(page.getByRole('heading',{name:'Log in to PILC 2027'})).toBeVisible();await page.screenshot({path:'tests/generated/login-desktop.png',fullPage:true,animations:'disabled'});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tests/generated/login-mobile.png',fullPage:true,animations:'disabled'});expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);});
test('admin can preview and save a GitHub Pages PDF template without Storage',async({page})=>{await open(page,'admin','#admin');await page.locator('[data-admin-tab=certificates]').click();await expect(page.locator('input[type=file]')).toHaveCount(0);await expect(page.getByLabel('Template path on this site')).toHaveValue('assets/documents/certificate-demo.pdf');const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Preview with my name'}).click();const preview=await pending;await preview.saveAs('tests/generated/static-template-preview.pdf');await page.getByLabel('Publish certificates after the conference').check();await page.getByRole('button',{name:'Save settings'}).click();await expect(page.getByRole('status')).toContainText('settings saved');await page.getByLabel('Template path on this site').fill('assets/documents/missing.pdf');await page.getByRole('button',{name:'Save settings'}).click();await expect(page.getByRole('alert')).toContainText('PDF not found');});
test('five-day programme supports unscheduled academy edits and calendar placeholders',async({page})=>{
 await open(page,'admin','#academy');
 await expect(page.locator('[data-day]')).toHaveCount(5);
 await expect(page.locator('[data-day="16"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.session').first()).toContainText('Arrival and registration');
 const link=page.locator('.session').first().getByRole('link');
 expect(new URL(await link.getAttribute('href')).searchParams.get('dates')).toBe('20270316/20270317');
 await page.locator('.session').first().getByRole('button',{name:'Edit session'}).click();
 await page.getByLabel('Title · English').fill('Updated academy registration');
 await publishEditor(page);
 await expect(page.getByRole('status')).toContainText(/published|saved/i);
});

async function fillRegistration(page){
 if(await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).count())await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).click();
 if(!await page.locator('#paper-form').count())await page.locator('.fee-card').first().getByRole('button',{name:'Select'}).click();
 await page.getByLabel('Billing address').fill('Test 1');
 await page.getByLabel('City',{exact:true}).fill('Rijeka');
 await page.getByLabel('Countries').fill('Croatia');
 await page.getByLabel('First author phone').fill('+385 51 123456');
 await page.getByLabel('Paying as').selectOption('person');await page.getByLabel('JEL codes').fill('M12, O15');
 await page.getByLabel('Keywords').fill('Leadership, Education, People');
 await page.locator('[name=termsAccepted]').check();
}
test('PAR fee request validates abstract and keywords, saves abstract-only registration',async({page})=>{
 await open(page,'presenter','#papers');await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).click();await page.getByRole('article').filter({hasText:'PAR students and lecturers'}).getByRole('button',{name:'Select'}).click();
 await expect(page.getByLabel('Registration type')).toHaveValue('par');await page.getByLabel(/^Discount code/).fill('P100ABC');
 await fillRegistration(page);await page.getByLabel(/^Discount code/).fill('P100ABC');await page.getByLabel('Paper title').fill('Leadership');
 await page.getByLabel('Abstract').fill('word '.repeat(401));
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('200–250 words');
 await page.getByLabel('Abstract').fill(('A valid research abstract. '+ 'research '.repeat(210)).trim());
 await page.getByLabel('Keywords').fill('a,b,c,d,e,f,g');
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('3–6 keywords');
 await page.getByLabel('Keywords').fill('Leadership, Education, People');
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await expect(page.getByRole('button',{name:'Resubmit paper'})).toBeVisible();
 await expect(page.locator('#paper-registration')).toContainText('Awaiting organiser verification');
 await expect(page.getByLabel('Billing address')).toHaveValue('Test 1');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'tests/generated/papers-mobile.png',fullPage:true});
});
test('admin sees billing data and can approve the PAR waiver separately',async({page})=>{
 await open(page,'admin','#papers');await fillRegistration(page);
 await page.getByLabel('Registration type').selectOption('par');await page.getByLabel(/^Discount code/).fill('P100ABC');
 await page.getByLabel('Paper title').fill('Admin research');
 await page.getByLabel('Abstract').fill(('Research abstract. '+ 'research '.repeat(210)).trim());
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await expect(page.getByRole('button',{name:'Resubmit paper'})).toBeVisible();
 await page.locator('nav a[href="#admin"]').click();
 await page.locator('[data-admin-tab=papers]').click();
 await page.getByText('Registration & billing details',{exact:true}).click();
 await expect(page.locator('.registration-details')).toContainText('Test 1');
 await page.locator('[data-fee-review]').selectOption('approved');
 await expect(page.locator('[data-fee-review]')).toHaveValue('approved');
 await expect(page.locator('[data-review]')).toHaveValue('submitted');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download all submissions · PDF'}).click();const report=await pending;await report.saveAs('tests/generated/submissions-report.pdf');
});

test('registration only opens after plan selection and preserves entered details on back',async({page})=>{
 await open(page,'presenter','#papers');await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).click();await expect(page.locator('#paper-form')).toHaveCount(0);
 await page.locator('.fee-card').nth(1).getByRole('button',{name:'Select'}).click();
 await expect(page.getByLabel('Registration type')).toHaveValue('two');
 await page.getByLabel('Paper title').fill('My draft');
 await page.getByRole('button',{name:'Back to participation plans'}).click();
 await expect(page.locator('#paper-form')).toHaveCount(0);
 await page.locator('.fee-card').nth(2).getByRole('button',{name:'Select'}).click();
 await expect(page.getByLabel('Paper title')).toHaveValue('My draft');
 await expect(page.getByLabel('Registration type')).toHaveValue('three');
});
test('public visitors can browse the site but personal pages require login',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await open(page,'signedout','#home');await expect(page.locator('.home-hero')).toBeVisible();
 await expect(page.locator('nav a')).toHaveText(['Home','Participant Registration','About','Programme','Adriatic Leadership Academy','Contact']);
 await expect(page.locator('.avatar')).toHaveCount(0);
 for(const route of ['about','programme','academy','contact']){await page.locator('nav a[href="#'+route+'"]').click();await expect(page.locator('#auth-form')).toHaveCount(0);}
 await page.locator('nav a[href="#papers"]').click();await expect(page.locator('#auth-form')).toHaveCount(0);await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).click();await expect(page.locator('.fee-card')).toHaveCount(4);await page.locator('.fee-card').first().getByRole('button',{name:'Select'}).click();await expect(page.getByRole('heading',{name:'Create your account'})).toBeVisible();
 await page.goto('/?test=signedout#profile');await expect(page.locator('#auth-form')).toBeVisible();
 expect(errors).toEqual([]);
});
test('participant registration separates guests and authors',async({page})=>{
 await open(page,'presenter','#papers');await expect(page.getByRole('heading',{name:'Participant Registration',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Select standard'}).click();await expect(page.locator('#guest-registration-form')).toContainText('200 EUR');
 await page.getByRole('button',{name:'Select PAR',exact:true}).click();await expect(page.getByLabel(/^Discount code/)).toBeVisible();await page.getByLabel(/^Discount code/).fill('P100ABC');await page.getByLabel('Billing address').fill('Test 1');await page.getByLabel('City and postal code').fill('51000 Rijeka');await page.getByLabel('Country',{exact:true}).fill('Croatia');await page.locator('#guest-registration-form [name=terms]').check();await page.getByRole('button',{name:'Submit guest registration'}).click();await expect(page.getByRole('status')).toContainText('Registration received');
 await page.getByRole('button',{name:'Paper/Author Registration',exact:true}).click();await expect(page.locator('.fee-card')).toHaveCount(4);
});

test('public PILC proceedings show the newest PDF first on home and both registration tabs',async({page})=>{
 await open(page,'signedout','#home');
 const panel=page.locator('section.panel').filter({has:page.getByRole('heading',{name:/Digital PILC proceedings|Zbornici radova PILC/})});
 const links=panel.getByRole('link');
 for(const [lang,width] of [['en',1440],['hr',360]]){
  await page.setViewportSize({width,height:850});
  if(lang==='hr')await page.getByLabel('Switch to Croatian').click();
  for(const view of ['home','guest','authors']){
   if(view==='home')await page.goto('/?test=signedout#home');
   else {
    if(view==='guest')await page.goto('/?test=signedout#papers');
    await page.locator(`[data-action="registration-${view}"]`).click();
   }
   await expect(links).toHaveText(lang==='hr'
     ? ['Otvori zbornik PILC 2026 · PDF','Otvori zbornik PILC 2025 · PDF']
     : ['Open 2026 proceedings · PDF','Open 2025 proceedings · PDF']);
   for(const [idx,id] of [[0,12],[1,11]]){
    await expect(links.nth(idx)).toBeVisible();
    await expect(links.nth(idx)).toHaveAttribute('href',`https://repozitorij.par.hr/object/par:${id}/FILE0`);
    await expect(links.nth(idx)).toHaveAttribute('target','_blank');
   }
   expect(await links.first().evaluate(a=>a.parentElement.scrollWidth<=a.parentElement.clientWidth)).toBe(true);
   if(view==='home')await panel.screenshot({path:`tests/generated/proceedings-${lang}.png`,animations:'disabled'});
  }
 }
});

test('admin generates codes, previews and claims once, sees permanent history',async({page})=>{
 await open(page,'admin','#admin');await page.locator('[data-admin-tab=promos]').click();
 await page.getByLabel('Discount percentage').selectOption('50');await page.getByLabel('Number of codes').fill('2');await page.getByRole('button',{name:'Generate codes',exact:true}).click();
 await expect(page.locator('.promo-code-list')).toBeVisible();const code=(await page.locator('.promo-code-list').innerText()).split(' · ')[0];expect(code).toMatch(/^P50[A-Z]{3}$/);
 await page.locator('nav a[href="#papers"]').click();await page.getByRole('button',{name:'Select standard'}).click();await page.getByLabel(/^Discount code/).fill(code);
 await page.getByRole('button',{name:'Check code',exact:true}).click();await expect(page.locator('.promo-result')).toContainText('200 EUR → 100 EUR');
 await page.getByLabel('Billing address').fill('Test 1');await page.getByLabel('City and postal code').fill('51000 Rijeka');await page.getByLabel('Country',{exact:true}).fill('Croatia');await page.locator('#guest-registration-form [name=terms]').check();await page.getByRole('button',{name:'Submit guest registration'}).click();await expect(page.getByRole('status')).toContainText('Registration received');
 await page.locator('nav a[href="#admin"]').click();await page.locator('[data-admin-tab=promos]').click();const row=page.locator('tr').filter({hasText:code});await expect(row).toContainText('Used');await expect(row).toContainText('test@example.com');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Download codes & history · CSV'}).click();await (await pending).saveAs('tests/generated/promo-history.csv');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'tests/generated/promos-mobile.png',fullPage:true});
 await page.goto('/?test=admin#profile');
});

test('conference has three days, academy has five, saved programme is nested and banner is full width',async({page})=>{
 await open(page,'guest','#programme');await expect(page.locator('[data-day]')).toHaveCount(3);await expect(page.locator('[data-day="18"]')).toHaveAttribute('aria-pressed','true');
 expect(new URL(await page.locator('.button-row').first().getByRole('link',{name:'Google Calendar',exact:true}).getAttribute('href')).searchParams.get('dates')).toBe('20270318/20270321');
 await expect(page.locator('#navigation a[href="#my-programme"]')).toHaveCount(0);await page.locator('.programme-options a[href="#my-programme"]').click();await expect(page.getByRole('heading',{name:'My programme',exact:true})).toBeVisible();
 await page.locator('nav a[href="#academy"]').click();await expect(page.locator('[data-day]')).toHaveCount(5);await page.locator('[data-day="20"]').click();await expect(page.locator('[data-day="20"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('nav a[href="#programme"]').click();await expect(page.locator('[data-day]')).toHaveCount(3);await expect(page.locator('[data-day="18"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('nav a[href="#home"]').click();await expect(page.locator('.hero-copy p')).toHaveText('Where ideas meet, connections grow and perspectives shift. Be part of the conversation.');
 await page.getByLabel('Switch to Croatian').click();await expect(page.locator('.hero-copy p')).toHaveText('Mjesto ideja, povezivanja i novih perspektiva. Budite dio razgovora.');
 for(const width of [1440,390]){await page.setViewportSize({width,height:900});const bounds=await page.locator('.home-hero').boundingBox();expect(bounds.x).toBeCloseTo(0,0);expect(bounds.width).toBeCloseTo(await page.evaluate(()=>document.documentElement.clientWidth),0);}
});


test('paper guidance is public and local in both languages',async({page})=>{
 await open(page,'signedout','#paper-guidelines');
 await expect(page.getByRole('heading',{name:'Author Guidelines'})).toBeVisible();
 await expect(page.locator('main')).toContainText('200–250 words');
 await page.getByLabel('Switch to Croatian').click();
 await expect(page.getByRole('heading',{name:'Upute za autore'})).toBeVisible();
});

test('saved paper summary downloads without a new registration',async({page})=>{
 await open(page,'presenter','#papers');await fillRegistration(page);
 await page.getByLabel('Paper title').fill('Summary check');await page.getByLabel('Abstract').fill(('Research summary. '+ 'research '.repeat(210)).trim());
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download registration summary'}).click();
 const file=await event;const content=await readFile(await file.path(),'utf8');
 expect(content).toContain('Summary check');expect(content).toContain('not payment');
 expect(content).not.toContain('IBAN');
});


test('admin prepares confirmation draft from an existing submission',async({page})=>{
 await open(page,'admin','#papers');await fillRegistration(page);
 await page.getByLabel('Paper title').fill('Admin draft check');await page.getByLabel('Abstract').fill(('Research summary. '+ 'research '.repeat(210)).trim());
 await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await page.evaluate(()=>{location.hash='admin';});
 await page.locator('[data-admin-tab=papers]').click();
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download confirmation email draft'}).click();
 const file=await event;const content=await readFile(await file.path(),'utf8');expect(content).toContain('Admin draft check');
 await expect(page.getByRole('status')).toContainText('No email has been sent');
});


test('published panels and public fees are bilingual and do not gate browsing',async({page})=>{
 await open(page,'signedout','#programme');await expect(page.locator('.panel-topic')).toHaveCount(20);
 await expect(page.locator('.panel-topic').first()).toContainText('From Power to Purpose');
 await page.getByLabel('Switch to Croatian').click();await expect(page.locator('.panel-topic').first()).toContainText('Od moći do svrhe');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'tests/generated/panels-hr-mobile.png',fullPage:true});
 await page.evaluate(()=>{location.hash='papers';});await expect(page.locator('#auth-form')).toHaveCount(0);
 await page.getByRole('button',{name:'Registracija rada/autora',exact:true}).click();await expect(page.locator('.fee-grid')).toContainText('290');await expect(page.locator('.fee-grid')).toContainText('580');
 await page.locator('.fee-card').first().getByRole('button').click();await expect(page.locator('#auth-form')).toBeVisible();
});

test('public payment details use the correct recipient and bank on both registration tabs',async({page})=>{
 await open(page,'signedout','#papers');
 const details=page.locator('.payment-details');
 for(const [language,width] of [['en',1440],['hr',360]]){
  await page.setViewportSize({width,height:900});
  if(language==='hr')await page.getByLabel('Switch to Croatian').click();
  for(const [tab,name,iban] of [['guest','PAR d.o.o.','HR7023600001101958686'],['authors','Veleučilište PAR','HR5623600001102314249']]){
   await page.locator(`[data-action=registration-${tab}]`).click();
   await expect(details.locator('strong')).toHaveText(name);
   await expect(details.locator('dt')).toHaveText([language==='hr'?'Naziv banke':'Bank name','SWIFT/BIC','IBAN']);
   await expect(details.locator('dd')).toHaveText(['Zagrebačka banka d.d.','ZABAHR2X',iban]);
   expect(await details.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   if(tab==='authors')await details.screenshot({path:`tests/generated/payment-${language}.png`,animations:'disabled'});
  }
 }
});
test('automatic offer is available on registration and profile, without duplicate documents',async({page})=>{
 await open(page,'presenter','#papers');await fillRegistration(page);await page.getByLabel('Paper title').fill('Ponuda');await page.getByLabel('Abstract').fill('research '.repeat(210));await page.getByRole('button',{name:'Submit paper',exact:true}).click();
 await expect(page.locator('.offer-card')).toHaveCount(1);await expect(page.locator('.offer-card')).toContainText('290,00');
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download offer PDF'}).click();await (await event).saveAs('tests/generated/offer-automatic.pdf');
 await page.getByRole('button',{name:'Resubmit paper'}).click();await expect(page.locator('.offer-card')).toHaveCount(1);
 await page.goto('/?test=presenter#profile');await expect(page.getByRole('heading',{name:'My offers'})).toBeVisible();
});
test('admin creates multi-item offer, downloads PDF, changes status and mobile fits',async({page})=>{
 await open(page,'admin','#admin');await page.locator('[data-admin-tab=offers]').click();
 await page.getByLabel('Fee / issuer').selectOption('guestRegistrations');await page.getByLabel('Payer / institution').fill('Sveučilište u Zagrebu – Fakultet organizacije i informatike');await page.getByLabel('Billing address').fill('Pavlinska 2');await page.getByLabel('City and postal code').fill('42000 Varaždin');await page.getByLabel('OIB / VAT ID').fill('HR71254896321');await page.getByLabel('Contact person').fill('Željka Šimić');await page.getByLabel('Email',{exact:true}).fill('demo@example.com');
 await page.locator('[name=description0]').fill('Kotizacija za sudjelovanje na konferenciji PILC 2027');await page.locator('[name=quantity0]').fill('2');await page.locator('[name=price0]').fill('180');await page.getByRole('button',{name:'Add item'}).click();await page.locator('[name=description1]').fill('Dodatna usluga – ogledna stavka');await page.locator('[name=quantity1]').fill('2');await page.locator('[name=price1]').fill('60');await page.getByLabel('Discount (%)').fill('20');
 await expect(page.locator('#offer-total')).toContainText('480,00');await page.getByRole('button',{name:'Save offer',exact:true}).click();await expect(page.locator('.offer-card')).toHaveCount(1);await expect(page.locator('.offer-card')).toContainText('480,00');
 const event=page.waitForEvent('download');await page.getByRole('button',{name:'Download offer PDF'}).click();await (await event).saveAs('tests/generated/offer-manual.pdf');
 await page.getByLabel('Offer status',{exact:true}).selectOption('paid');await expect(page.locator('.offer-card')).toContainText('Paid');await page.getByLabel('Offer status',{exact:true}).selectOption('cancelled');await expect(page.locator('.offer-card')).toContainText('Cancelled');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'tests/generated/offers-mobile.png',fullPage:true,animations:'disabled'});
});

test('requested Croatian copy is updated while umbrella registration label stays',async({page})=>{
 await open(page,'signedout','#home');await page.getByLabel('Switch to Croatian').click();await expect(page.locator('.presenter-card')).toHaveCount(0);await expect(page.locator('main')).not.toContainText('Demo');await page.locator('nav a[href="#papers"]').click();await page.getByRole('button',{name:'Registracija rada/autora',exact:true}).click();await expect(page.getByRole('heading',{name:'Registracija autora',exact:true})).toBeVisible();await expect(page.locator('main')).toContainText('Predajte znanstveni ili stručni rad na jednu od tema iz programskih cjelina.');await expect(page.locator('nav a[href="#papers"]')).toHaveText('Registracija sudionika');await page.locator('nav a[href="#contact"]').click();await expect(page.getByRole('heading',{name:'Javite nam se.'})).toBeVisible();await expect(page.getByRole('heading',{name:'Organizacijski odbor PILC-a.'})).toBeVisible();
});

test('December timetable matches full home schedule, conference and academy in both languages',async({page})=>{
 await open(page,'signedout','#programme');
 for(const language of ['en','hr']){
  if(language==='hr')await page.getByLabel('Switch to Croatian').click();
  for(const day of ['18','19','20']){
   const records={};
   for(const route of ['programme','academy','home']){
    await page.goto('/?test=signedout#'+route);await page.locator(`[data-day="${day}"]`).click();
    records[route]=await page.locator('.schedule .session').evaluateAll(rows=>rows.map(r=>({time:r.querySelector('.session-time').textContent,title:r.querySelector('h3').textContent})));
   }
   expect(records.academy).toEqual(records.programme);expect(records.home).toEqual(records.programme);
   expect(records.programme[0].time).toBe(day==='20'?'10:0010:15':'10:0010:30');
  }
 }
 await page.goto('/?test=signedout#programme');await page.locator('[data-day="18"]').click();
 const panels=page.locator('.schedule .session').filter({hasText:/I\. LEADERSHIP|II\. TECHNOLOGY|III\. SUSTAINABILITY|IV\. IMPACT|V\. GLOBAL/});await expect(panels).toHaveCount(5);
 expect(await panels.locator('.session-time').allTextContents()).toEqual(['11:0011:35','11:5512:30','14:5015:25','15:4516:20','16:2517:00']);
 const evening=page.locator('.schedule .session').last();await expect(evening).toContainText('20:00');const url=new URL(await evening.getByRole('link',{name:/Google Calendar/}).getAttribute('href'));expect(url.searchParams.get('dates')).toBe('20270318/20270319');expect(url.searchParams.get('details')).toContain('20:00');
 await page.locator('[data-day="20"]').click();expect(await page.locator('.schedule .session-time').allTextContents()).toEqual(['10:0010:15','10:1510:35','10:3511:10','11:1011:30','11:3013:00','12:5013:00']);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'tests/generated/programme-december-mobile.png',fullPage:true,animations:'disabled'});
});

test('programme editor links people, publishes both languages everywhere and restores hidden seed items',async({page})=>{
 test.setTimeout(90000);
 const errors=[];page.on('pageerror',err=>errors.push(err.message));page.on('dialog',d=>d.accept());
 await open(page,'admin','#admin');
 await page.locator('[data-admin-tab=presenters]').click();
 await page.getByLabel('Full name').fill('Ana Horvat');await page.getByLabel('Organisation').fill('Veleučilište PAR');
 await publishEditor(page,'presenter');
 await page.getByLabel('Full name').fill('Marko Marić');await page.getByLabel('Organisation').fill('PAR d.o.o.');
 await publishEditor(page,'presenter');
 await page.locator('[data-admin-tab=programme]').click();
 await page.locator('[data-programme-day="18"]').click();
 const id='programme-20261203-18-03';
 await page.locator(`[data-action=edit-session][data-id="${id}"]`).click();
 await page.getByLabel('Title · Croatian').fill('Liderstvo i suradnja');
 await page.getByLabel('Start',{exact:false}).fill('11:05');await page.getByLabel('End',{exact:false}).fill('11:40');
 await page.getByLabel('Description · Croatian').fill('Razgovor s našim gostima.');await page.getByLabel('Description · English').fill('A discussion with our guests.');
 await page.getByLabel('Room (EN / HR)').fill('Main hall / Glavna dvorana');
 await page.getByLabel('Moderator',{exact:true}).selectOption('presenter-1');
 await page.locator('input[name=presenterIds][value="presenter-0"]').check();
 await page.locator('input[name=speakersTbc]').uncheck();
 await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'tests/generated/programme-editor-desktop.png',fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'tests/generated/programme-editor-mobile.png',fullPage:true,animations:'disabled'});
 await page.locator('#session-form button[type=submit]').click();await expect(page.locator('#programme-preview')).toContainText('Ana Horvat');await expect(page.locator('#programme-preview')).toContainText('Liderstvo i suradnja');
 await page.locator('[data-action=theme]').click();await page.screenshot({path:'tests/generated/programme-preview-dark-mobile.png',fullPage:true,animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('[data-action=publish-session]').click();await expect(page.locator('[data-action=publish-session]')).toHaveCount(0);
 await page.setViewportSize({width:1440,height:1000});await page.locator('[data-action=theme]').click();
 for(const language of ['en','hr']){
  if(language==='hr')await page.getByLabel('Switch to Croatian').click();
  for(const route of ['programme','home','academy']){
   await page.evaluate(r=>{location.hash=r;},route);await page.locator('[data-day="18"]').click();
   const session=page.locator('.schedule .session').filter({has:page.getByRole('heading',{name:language==='hr'?'Liderstvo i suradnja':'I. LEADERSHIP & PEOPLE',exact:true})});
   await expect(session).toHaveCount(1);await expect(session).toContainText('11:05');await expect(session).toContainText('11:40');await expect(session).toContainText('Ana Horvat');await expect(session).toContainText('Marko Marić');await expect(session).toContainText('Veleučilište PAR');await expect(session).not.toContainText('TBC');
   await expect(session).toContainText(language==='hr'?'Razgovor s našim gostima.':'A discussion with our guests.');
  }
 }
 await page.getByLabel('Switch to English').click();await page.evaluate(()=>{location.hash='admin';});await page.locator('[data-admin-tab=programme]').click();
 await page.locator(`[data-action=delete-session][data-id="${id}"]`).click();
 await expect(page.locator('.editor-session-row').filter({has:page.locator(`[data-action=edit-session][data-id="${id}"]`)})).toContainText('Hidden');
 await page.evaluate(()=>{location.hash='programme';});await page.locator('[data-day="18"]').click();await expect(page.locator('.schedule .session h3').filter({hasText:'I. LEADERSHIP & PEOPLE'})).toHaveCount(0);
 await page.evaluate(()=>{location.hash='admin';});await page.locator(`[data-action=session-history][data-id="${id}"]`).click();
 await expect(page.locator('#programme-history .editor-history-row')).toHaveCount(2);
 await page.locator('[data-action=restore-session][data-history-id="2"]').click();await expect(page.locator('#programme-preview')).toContainText('Liderstvo i suradnja');await page.locator('[data-action=publish-session]').click();await expect(page.locator('[data-action=publish-session]')).toHaveCount(0);
 await page.locator('[data-action=logout]').click();await page.evaluate(()=>{location.hash='programme';});await page.locator('[data-day="18"]').click();await expect(page.locator('.schedule .session').filter({hasText:'Ana Horvat'})).toContainText('11:05');await expect(page.locator('[data-action=edit-session]')).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('programme preview validates time, preserves edits, escapes text and blocks stale publishes',async({page})=>{
 await open(page,'admin','#admin');await page.locator('[data-admin-tab=programme]').click();
 const id='programme-20261203-18-03';await page.locator(`[data-action=edit-session][data-id="${id}"]`).click();
 await page.getByLabel('Start',{exact:false}).fill('12:00');await page.getByLabel('End',{exact:false}).fill('11:00');await page.locator('#session-form button[type=submit]').click();await expect(page.locator('#session-form .form-message')).toContainText('End time must be after');
 await page.getByLabel('End',{exact:false}).fill('12:30');await page.getByLabel('Title · Croatian').fill('<img src=x onerror=alert(1)>');
 await page.locator('#session-form button[type=submit]').click();await expect(page.locator('#programme-preview')).toContainText('<img src=x onerror=alert(1)>');await expect(page.locator('#programme-preview img')).toHaveCount(0);
 await page.locator('[data-action=back-session-preview]').click();await expect(page.getByLabel('Title · Croatian')).toHaveValue('<img src=x onerror=alert(1)>');await expect(page.getByLabel('Start',{exact:false})).toHaveValue('12:00');
 await page.evaluate(id=>window.__programmeTest.concurrentEdit(id,{titleEn:'Another administrator’s change'}),id);
 await page.locator('#session-form button[type=submit]').click();await page.locator('[data-action=publish-session]').click();await expect(page.getByRole('status')).toContainText('Another administrator changed');await expect(page.locator('#programme-preview')).toBeVisible();
 await page.evaluate(()=>{location.hash='programme';});await page.locator('[data-day="18"]').click();await expect(page.locator('.schedule')).toContainText('Another administrator’s change');await expect(page.locator('.schedule')).not.toContainText('<img src=x');
});

async function openContentEditor(page){
 await open(page,'admin','#admin');
 await page.locator('[data-admin-tab=content]').click();
 await expect(page.locator('#content-form')).toBeVisible();
}
const goToPage=(page,route)=>page.evaluate(r=>{location.hash=r;},route);
const selectContent=(page,id)=>page.locator(`[data-action=content-section][data-section="${id}"]`).click();
const editContent=(page,name,value)=>page.locator(`#content-form [name="${name}"]`).fill(value);

test('site editor previews, publishes and restores the bilingual banner without exposing a draft',async({page})=>{
 await openContentEditor(page);
 await expect(page.locator('[name=titleHr]')).toHaveValue('Gdje lideri\nsusreću');
 await page.setViewportSize({width:1440,height:975});
 await page.locator('.content-editor-layout').screenshot({path:'tests/generated/content-editor.png',animations:'disabled'});
 await editContent(page,'titleHr','Ljudi koji\npovezuju');
 await editContent(page,'accentHr','generacije.');
 await editContent(page,'titleEn','People who\nconnect');
 await editContent(page,'accentEn','generations.');
 await editContent(page,'buttonEn','See sessions');
 await page.locator('#content-form button[type=submit]').click();
 const preview=page.locator('#content-preview');
 await expect(preview.locator('article[lang=hr] h3')).toHaveText('Ljudi koji povezuju generacije.');
 await expect(preview.locator('article[lang=en] h3')).toHaveText('People who connect generations.');
 await goToPage(page,'home');
 await expect(page.locator('.hero-copy h1')).toHaveText('Where leaders meet future leaders.');
 await goToPage(page,'admin');
 await page.locator('[data-action=back-content-preview]').click();
 await expect(page.locator('[name=titleEn]')).toHaveValue('People who\nconnect');
 await publishEditor(page,'content');
 await goToPage(page,'home');
 await expect(page.locator('.hero-copy h1')).toHaveText('People who connect generations.');
 await expect(page.locator('.hero-copy a')).toHaveText('See sessions');
 await page.getByLabel('Switch to Croatian').click();
 await expect(page.locator('.hero-copy h1')).toHaveText('Ljudi koji povezuju generacije.');
 await goToPage(page,'admin');
 await page.locator('[data-action=content-history]').click();
 await page.locator('#content-history [data-action=restore-content]').click();
 await expect(preview).toContainText('buduće lidere.');
 await page.locator('[data-action=publish-content]').click();
 await goToPage(page,'home');
 await expect(page.locator('.hero-copy h1')).toHaveText('Gdje lideri susreću buduće lidere.');
});

test('site editor publishes introductions and contact links while keeping payment data independent',async({page})=>{
 await openContentEditor(page);
 await selectContent(page,'home');
 await editContent(page,'bodyEn','Welcome to Rijeka!');
 await editContent(page,'closingTitleEn','Meet the community');
 await publishEditor(page,'content');
 await selectContent(page,'about');
 await editContent(page,'titleEn','About our conference');
 await editContent(page,'leadHr','O ovogodišnjoj konferenciji');
 await publishEditor(page,'content');
 await selectContent(page,'contact');
 await editContent(page,'email','office@example.com');
 await editContent(page,'phone','wrong');
 await page.locator('#content-form button[type=submit]').click();
 await expect(page.locator('#content-form .form-message')).toContainText('phone number');
 await editContent(page,'phone','+385 (51) 123-456');
 await editContent(page,'organizationEn','PILC Office');
 await publishEditor(page,'content');
 await page.locator('footer [data-action=logout]').click();
 await goToPage(page,'home');
 await expect(page.locator('.two-column')).toContainText('Welcome to Rijeka!');
 await expect(page.locator('.closing-banner h2')).toHaveText('Meet the community');
 await expect(page.locator('.closing-banner a')).toHaveAttribute('href','mailto:office@example.com');
 await expect(page.locator('footer')).toContainText('PILC Office');
 await goToPage(page,'contact');
 await expect(page.locator('.contact-panel a[href^=tel]')).toHaveAttribute('href','tel:+38551123456');
 await expect(page.locator('.contact-panel a[href^=mailto]')).toHaveText('office@example.com');
 await goToPage(page,'about');
 await expect(page.locator('main h1')).toHaveText('About our conference');
 await page.getByLabel('Switch to Croatian').click();
 await expect(page.locator('.prose .lead').first()).toHaveText('O ovogodišnjoj konferenciji');
 await goToPage(page,'papers');
 await expect(page.locator('main')).toContainText('HR7023600001101958686');
 await page.locator('[data-action=registration-authors]').click();
 await expect(page.locator('main')).toContainText('HR5623600001102314249');
 await goToPage(page,'admin');
 await expect(page.locator('#auth-form')).toBeVisible();
 await expect(page.locator('#content-form')).toHaveCount(0);
});

test('site editor supports mobile review, bilingual notice visibility and safe plain text',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await openContentEditor(page);
 await page.getByLabel('Switch to Croatian').click();
 await expect(page.locator('[data-admin-tab=content]')).toHaveText('Sadržaj stranice');
 await page.locator('[data-action=theme]').click();
 await page.locator('#content-form button[type=submit]').click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.locator('#content-preview').screenshot({path:'tests/generated/content-preview-mobile.png',animations:'disabled'});
 await page.locator('[data-action=back-content-preview]').click();
 page.on('dialog',d=>d.accept());
 await selectContent(page,'announcement');
 await page.locator('#content-form [name=enabled]').check();
 await editContent(page,'bodyHr','Promjena dvorane');
 await page.locator('#content-form button[type=submit]').click();
 await expect(page.locator('.form-message')).toContainText('oba jezika');
 await editContent(page,'bodyEn','Room change');
 await editContent(page,'titleHr','<img src=x onerror=alert(1)>');
 await publishEditor(page,'content');
 await goToPage(page,'home');
 await expect(page.locator('.homepage-notice h2')).toHaveText('<img src=x onerror=alert(1)>');
 await expect(page.locator('.homepage-notice img')).toHaveCount(0);
 await expect(page.locator('.homepage-notice p')).toHaveText('Promjena dvorane');
 await page.getByLabel('Switch to English').click();
 await expect(page.locator('.homepage-notice p')).toHaveText('Room change');
 await goToPage(page,'admin');
 await page.locator('#content-form [name=enabled]').uncheck();
 await publishEditor(page,'content');
 await goToPage(page,'home');
 await expect(page.locator('.home-hero')).toBeVisible();
 await expect(page.locator('.homepage-notice')).toHaveCount(0);
});

test('site editor cannot overwrite another administrator’s newer change',async({page})=>{
 await openContentEditor(page);
 await editContent(page,'titleEn','My unsaved title');
 await page.evaluate(()=>window.__contentTest.concurrentEdit('hero',{titleEn:'Other administrator'}));
 await expect(page.locator('[name=titleEn]')).toHaveValue('My unsaved title');
 await page.locator('#content-form button[type=submit]').click();
 await page.locator('[data-action=publish-content]').click();
 await expect(page.getByRole('status')).toContainText('Another administrator');
 await page.locator('[data-action=back-content-preview]').click();
 page.once('dialog',d=>d.accept());
 await page.locator('[data-action=reload-content]').click();
 await expect(page.locator('[name=titleEn]')).toHaveValue('Other administrator');
 await goToPage(page,'home');
 await expect(page.locator('.hero-copy h1')).toContainText('Other administrator');
 await page.evaluate(()=>window.__contentTest.concurrentEdit('hero',{titleEn:'Live update'}));
 await expect(page.locator('.hero-copy h1')).toContainText('Live update');
});
