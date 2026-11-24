# Ponude PILC 2027 — 24. 11. 2026.

## Objava

1. Firebase Console → Firestore Database → Rules: zamijeniti cijeli sadržaj novim `firestore.rules` i kliknuti Publish. Pravila treba objaviti **prije ZIP-a**.
2. U cPanel File Manageru otvoriti `/home/parconference/public_html`, učitati javni ZIP i raspakirati u tu mapu uz zamjenu datoteka. Ne brisati `.well-known`, poštu, baze ni postavke hostinga.
3. Osvježiti stranicu i prijaviti se kao admin. Nova kartica je **Admin → Ponude**. Provjeriti preuzimanje i podatke ponude nakon prve prijave za kotizaciju.
4. Nakon provjere ukloniti učitani ZIP s hostinga. Izvorni kod i pravila ne učitavati u javnu mapu. ZIP sadrži samo javnu stranicu, ne sadrži bazu ni privatne podatke.

GitHub push sprema kod; ne objavljuje novu verziju na cPanel hosting. Neuspješni FTPS workflow ostaje uklonjen.

## Ponašanje

- Prva predaja prijave gosta ili autora stvara ponudu, zajedno s prijavom i eventualnim korištenjem koda, u jednoj transakciji. Ako spremanje ne uspije, kod se ne troši i broj se ne zauzima.
- Dokument `offers/{target}_{uid}` sprječava duplikate pri ponovnoj predaji rada. Cijena, popust, platitelj i izdavatelj ostaju snimka trenutka izrade. Izmjena teksta rada ne stvara novu ponudu. Promjena financijskih podataka traži adminovu zamjensku ponudu; original se stornira, ne briše.
- Zajednički brojač `settings/offerSequence` daje brojeve `PON-2027-00001` itd. Vrijeme izrade zapisuje baza. Brojevi storniranih ponuda ne koriste se ponovno.
- Sudionik vidi svoje ponude u registraciji i profilu. Admin vidi sve ponude, preuzima PDF i ručno mijenja status izdana/plaćena/stornirana. Označavanje uplate nije povezano s bankom; admin ga radi nakon provjere. Zadnja promjena statusa bilježi tko i kada.
- Ručna ponuda ima platitelja, kontakt, 1–8 stavki, količine, cijene, popust, valjanost 1–90 dana i napomenu. Može se povezati s postojećim računom ili ostati samo u adminovoj evidenciji za vanjskog platitelja.
- PDF se generira iz spremljenih podataka pri preuzimanju. U bazi se čuva snimka ponude, ne dodatna PDF datoteka. PDF sadrži logo, broj, datume, platitelja, stavke, popust, porez, iznos i potvrđene podatke za uplatu; nije račun. Ne koristi ogledni QR kod, pečat ni financijske podatke iz profesorova uzorka.
- Automatske ponude vrijede 15 dana, prema prikazanom rasponu u uzorku; ručno se rok može odabrati. Automatsko slanje e-poštom i kartična naplata nisu uključeni.
- Postojeće prijave nisu retroaktivno izmijenjene. Autor može ponovnom predajom stvoriti prvu ponudu; gost prvo dopunjava podatke za naplatu. Admin također može napraviti ručnu ponudu.

## Potvrđeni obračun

Korisnik je 24. 11. potvrdio da PDF služi kao vizualni primjer i da ostaju ranije potvrđeni izdavatelji, bankovni podaci i cijene.

- Autori: Veleučilište PAR, bez dodatnog PDV-a. Rana kotizacija 290/420/530 EUR, redovna 340/470/580 EUR za 1/2/3+ autora.
- Gosti: PAR d.o.o., rana 200 EUR, redovna 250 EUR, plus 25% PDV nakon popusta.
- Rana prijava zaključno s 1. veljače 2027. (Europe/Zagreb). PAR oslobođenje zahtijeva individualni kod za 100% popusta. Bez koda se besplatna ponuda ne izdaje.
- Provjera koda prikazuje iznos, a kod se troši tek uspješnom predajom. Izračuni su u centima; popust se računa prije PDV-a.

## Provjera

- UI: automatska i ručna ponuda, PDF preuzimanje, promjene statusa, mobitel, tražene tekstualne izmjene i postojeći tokovi.
- Pravila baze: privatnost, zabrana izmjene iznosa i tuđih ponuda, atomsko spremanje s kodovima 20/50/100%, autorske cijene, redni brojevi i ručne ponude.
- Izračuni: granica rane prijave, popusti, oslobođenje, PDV, centi, nevaljani iznosi i višestranični PDF. PDF-ovi su vizualno pregledani s hrvatskim znakovima.
