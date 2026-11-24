import {test} from 'node:test';
import assert from 'node:assert/strict';
import {automaticOffer,manualOffer,calculateOffer,ISSUERS} from '../src/offers.js';
const data={name:'Ana Šimić',institution:'PAR',email:'ana@example.com',plan:'standard',billing:{payingAs:'person',institution:'PAR',address:'Test 1',city:'Rijeka',country:'Hrvatska',vat:''}};
test('early/regular boundary uses Zagreb midnight and confirmed issuer/tax',()=>{
 const early=automaticOffer('guestRegistrations',data,null,Date.parse('2027-02-01T22:59:59Z'));
 const late=automaticOffer('guestRegistrations',data,null,Date.parse('2027-02-01T23:00:00Z'));
 assert.equal(early.totalCents,25000);assert.equal(late.totalCents,31250);assert.deepEqual(early.issuer,ISSUERS.guests);
});
test('percentage applies before VAT; full waiver is zero; other registration claim does not apply',()=>{
 for(const [percent,total] of [[20,20000],[50,12500],[100,0]])assert.equal(automaticOffer('guestRegistrations',data,{target:'guestRegistrations',percent,code:'CODE'},0).totalCents,total);
 assert.equal(automaticOffer('guestRegistrations',data,{target:'submissions',percent:100},0).percent,0);
 assert.throws(()=>automaticOffer('guestRegistrations',{...data,plan:'par'},null));
});
test('authors use package totals, no additional VAT, company billing and required PAR code',()=>{
 const author={authors:'Ana, Ivan',registration:{...data.billing,payingAs:'company',registrationType:'two',contactEmail:data.email}};
 const o=automaticOffer('submissions',author,null,0);assert.equal(o.totalCents,42000);assert.equal(o.taxCents,0);assert.equal(o.customer.name,'PAR');assert.deepEqual(o.issuer,ISSUERS.authors);
 assert.throws(()=>automaticOffer('submissions',{...author,registration:{...author.registration,registrationType:'par'}},null,0));
});
test('manual multi-item arithmetic uses integer cents and rejects invalid amounts',()=>{
 const items=[{description:'Kotizacija',quantity:2,unitCents:18000},{description:'Večera',quantity:2,unitCents:6000}];
 assert.equal(manualOffer({target:'guestRegistrations',items,percent:0,validDays:15}).totalCents,60000);
 assert.equal(calculateOffer([{description:'X',quantity:1,unitCents:101}],50,25).totalCents,63);
 for(const unitCents of [-1,1.1,Infinity,NaN])assert.throws(()=>calculateOffer([{description:'X',quantity:1,unitCents}],0,25));
 assert.throws(()=>calculateOffer(items,101,25));
});
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {offerPdf} from '../src/offer-pdf.js';
import {PDFDocument} from 'pdf-lib';
test('long multi-page offers and full waivers produce PDFs with embedded Croatian text',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async path=>new Response(await readFile(path));
 try{
  await mkdir('tests/generated',{recursive:true});
  const o={...manualOffer({target:'guestRegistrations',customer:{name:'Željka Šimić',address:'Ulica testiranja 1',city:'51000 Rijeka',country:'Hrvatska',vat:'',contact:'Željka Šimić',email:'demo@example.com'},items:Array.from({length:8},(_,i)=>({description:(`Stavka ${i+1} – međunarodna konferencija i istraživanje. `).repeat(4),quantity:2,unitCents:12345})),percent:20,validDays:15,note:'Napomena za provjeru prijeloma.\n'.repeat(40)}),sequence:123,createdAt:{seconds:1795525200},status:'issued'};
  const long=await offerPdf(o);await writeFile('tests/generated/offer-long.pdf',long);assert.ok((await PDFDocument.load(long)).getPageCount()>1);
  const free={...o,...calculateOffer(o.items,100,25),percent:100,items:o.items.slice(0,1),note:''};Object.assign(free,calculateOffer(free.items,100,25));const bytes=await offerPdf(free);await writeFile('tests/generated/offer-free.pdf',bytes);assert.ok(bytes.length>10000);
 }finally{globalThis.fetch=old;}
});
