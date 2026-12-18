import {currentFee} from './fees.js';

export const ISSUERS = {
  authors: {name:'Veleučilište PAR', oib:'89694105768', iban:'HR5623600001102314249', address:'Trg Riječke rezolucije 4, 51000 Rijeka', bic:'ZABAHR2X', email:'conference@par.hr'},
  guests: {name:'PAR d.o.o.', oib:'50876356002', iban:'HR7023600001101958686', address:'Trg Riječke rezolucije 4, 51000 Rijeka', bic:'ZABAHR2X', email:'conference@par.hr'}
};
// Keep the stored issuer snapshot compatible with existing offers and Firestore rules.
export const issuerBankName = issuer => issuer.bic === 'ZABAHR2X' ? 'Zagrebačka banka d.d.' : '';
export const offerNumber = o => `PON-2027-${String(o.sequence).padStart(5,'0')}`;
export const money = cents => new Intl.NumberFormat('hr-HR',{style:'currency',currency:'EUR'}).format(cents/100);
export function calculateOffer(items, percent, taxRate) {
  if(!Array.isArray(items)||!items.length||items.length>8||!Number.isInteger(percent)||percent<0||percent>100||![0,25].includes(taxRate))throw Error('Invalid offer');
  for(const i of items)if(!i.description?.trim()||i.description.length>250||!Number.isInteger(i.quantity)||i.quantity<1||i.quantity>100||!Number.isInteger(i.unitCents)||i.unitCents<0||i.unitCents>10000000)throw Error('Invalid offer item');
  const baseCents=items.reduce((n,i)=>n+i.quantity*i.unitCents,0), discountCents=Math.round(baseCents*percent/100), netCents=baseCents-discountCents, taxCents=Math.round(netCents*taxRate/100);
  return {baseCents,discountCents,netCents,taxCents,totalCents:netCents+taxCents};
}
export function automaticOffer(target,data,claim,now=Date.now()) {
  const author=target==='submissions', r=author?data.registration:data.billing;
  if(!r)throw Error('Billing details required');
  const plan=author?r.registrationType:data.plan, percent=claim?.target===target?claim.percent:0;
  if(plan==='par'&&percent!==100)throw {code:'promo-par'};
  const fee=currentFee(target,plan==='par'?'one':plan,now), taxRate=author?0:25;
  const items=[{description:author?`PILC 2027 - kotizacija za autore (${plan==='two'?'2':plan==='three'?'3+':'1'})`:'PILC 2027 - kotizacija za gosta',quantity:1,unitCents:fee*100}];
  return {source:'automatic',target,plan,issuer:ISSUERS[author?'authors':'guests'],customer:{name:r.payingAs==='company'?r.institution:(author?data.authors:data.name),address:r.address,city:r.city,country:r.country,vat:r.vat,contact:author?data.authors:data.name,email:author?r.contactEmail:data.email},items,percent,taxRate,promoCode:claim?.target===target?claim.code:'',...calculateOffer(items,percent,taxRate),validDays:15,note:''};
}
export function manualOffer(data) {
  const issuer=ISSUERS[data.target==='submissions'?'authors':'guests'],taxRate=data.target==='submissions'?0:25;
  const offer={source:'manual',target:data.target,plan:'manual',issuer,customer:data.customer,items:data.items,percent:data.percent,taxRate,promoCode:'',...calculateOffer(data.items,data.percent,taxRate),validDays:data.validDays,note:data.note||''};
  if(!Number.isInteger(offer.validDays)||offer.validDays<1||offer.validDays>90)throw Error('Invalid validity');
  return offer;
}
