import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {offerNumber,money,issuerBankName} from './offers.js';

// PDFs are rendered from the saved snapshot, never from today's prices/profile.
export async function offerPdf(o){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const load=async path=>{const r=await fetch(path);if(!r.ok)throw Error('asset');return r.arrayBuffer();};
 const font=await pdf.embedFont(await load('assets/Montserrat-Regular.ttf'),{subset:true});
 const logo=await pdf.embedPng(await load('assets/pilc-logo.png'));
 const navy=rgb(.04,.17,.35),gray=rgb(.35,.40,.48),line=rgb(.83,.87,.92),gold=rgb(.96,.65,.14);
 const date=new Date(o.createdAt?.toMillis?.()??o.createdAt?.seconds*1000),until=new Date(date.getTime()+o.validDays*86400000);
 const fmt=d=>d.toLocaleDateString('hr-HR',{timeZone:'Europe/Zagreb'});
 let page,y;
 const text=(s,x,top,size=9,color=navy)=>page.drawText(String(s),{x,y:842-top-size,font,size,color});
 function lines(s,width,size=9){const result=[];for(const paragraph of String(s).split('\n')){let row='';for(const word of paragraph.split(/\s+/)){let chunks=[''];for(const c of word){if(font.widthOfTextAtSize(chunks.at(-1)+c,size)>width)chunks.push('');chunks[chunks.length-1]+=c;}for(const part of chunks){const next=row?row+' '+part:part;if(font.widthOfTextAtSize(next,size)>width&&row){result.push(row);row=part;}else row=next;}}result.push(row);}return result;}
 const block=(s,x,top,width,size=9)=>{const rows=lines(s,width,size);rows.forEach((v,i)=>text(v,x,top+i*(size+5),size));return top+rows.length*(size+5);};
 function newPage(){page=pdf.addPage([595,842]);page.drawImage(logo,{x:40,y:775,width:155,height:54});text('PONUDA / PROFORMA',365,33,13);text(offerNumber(o),365,54,11);page.drawLine({start:{x:40,y:765},end:{x:555,y:765},color:gold,thickness:2});y=91;}
 const ensure=h=>{if(y+h>770)newPage();};
 newPage();
 const issuerEnd=block(`${o.issuer.name}\n${o.issuer.address}\nOIB: ${o.issuer.oib}\n${o.issuer.email}`,40,y,285,9);
 block(`Datum izdavanja: ${fmt(date)}\nVrijedi do: ${fmt(until)}\nMjesto izdavanja: Rijeka\nStatus: ${{issued:'Izdana',paid:'Plaćena',cancelled:'Stornirana'}[o.status]}`,365,y,190,9);
 y=Math.max(issuerEnd,y+62)+20;
 text('NARUČITELJ / PLATITELJ',50,y,8,gray);text('PREDMET PONUDE',320,y,8,gray);y+=22;
 const customerEnd=block(`${o.customer.name}\n${o.customer.address}\n${o.customer.city}, ${o.customer.country}\nOIB / VAT ID: ${o.customer.vat||'—'}\nKontakt: ${o.customer.contact}\n${o.customer.email}`,50,y,235,9);
 const subjectEnd=block('PILC 2027\nPAR International Leadership Conference\nWhere Leaders Meet Future Leaders\n18.–20. ožujka 2027. · Rijeka / Opatija',320,y,225,9);
 y=Math.max(customerEnd,subjectEnd)+26;
 const tableHead=()=>{text('OPIS USLUGE / PAKETA',40,y,8,gray);text('KOL.',332,y,8,gray);text('JED. CIJENA',375,y,8,gray);text('IZNOS',493,y,8,gray);y+=23;};
 ensure(60);tableHead();
 o.items.forEach((item,i)=>{const rows=lines(`${i+1}. ${item.description}`,275,9),height=rows.length*14+22;if(y+height>755){newPage();tableHead();}block(`${i+1}. ${item.description}`,40,y,275,9);text(item.quantity,337,y);text(money(item.unitCents),375,y);text(money(item.quantity*item.unitCents),478,y);y+=height;page.drawLine({start:{x:40,y:842-y+10},end:{x:555,y:842-y+10},color:line,thickness:.6});});
 ensure(160);y+=12;
 for(const [label,value] of [['Ukupno prije popusta',o.baseCents],[`Odobreni popust (${o.percent}%)`,-o.discountCents],['Iznos nakon popusta',o.netCents],[o.taxRate?'PDV (25%)':'Dodatni PDV',o.taxCents]]){text(label,300,y,9,gray);text(money(value),475,y,9);y+=21;}
 text(o.totalCents===0?'BEZ NAKNADE':'ZA UPLATU',300,y,12);text(money(o.totalCents),465,y,12);y+=33;
 const bank=issuerBankName(o.issuer);
 const payment=[`Primatelj: ${o.issuer.name}`,o.issuer.address,bank&&`Naziv banke: ${bank}`,
   `SWIFT/BIC: ${o.issuer.bic}`,`IBAN: ${o.issuer.iban}`,`Opis plaćanja: ${offerNumber(o)}`].filter(Boolean).join('\n');
 const notes=[o.taxRate?'Kotizacija za goste: na iznos nakon popusta obračunat je PDV od 25%.':'Kotizacija za autore: iskazana cijena je konačna, bez dodatnog obračuna PDV-a.',o.promoCode?`Iskorišteni kod popusta: ${o.promoCode}`:'',o.totalCents===0?'Odobreno je potpuno oslobođenje od kotizacije. Uplata nije potrebna.':`Uvjeti plaćanja: uplata po ponudi do ${fmt(until)}`,payment,o.note,'Ova ponuda nije račun niti potvrda o uplati. Za pitanja i ispravke: '+o.issuer.email];
 for(const note of notes.filter(Boolean)){
   const rows=lines(note,515,9);
   if(note===payment)ensure(rows.length*14);
   for(const row of rows){ensure(14);text(row,40,y,9);y+=14;}
   y+=12;
 }
 const pages=pdf.getPages();pages.forEach((p,i)=>{p.drawLine({start:{x:40,y:49},end:{x:555,y:49},color:line,thickness:.6});p.drawText('PILC 2027 · Organizacijski odbor · Elektronički izrađena ponuda',{x:40,y:33,size:7,font,color:gray});p.drawText(`${i+1} / ${pages.length}`,{x:525,y:33,size:7,font,color:gray});});
 return pdf.save();
}
