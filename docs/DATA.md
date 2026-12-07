# Omani economic database

Files: `src/data/datapoints.json` (163 datapoints), `src/data/sources.json` (88 sources), `src/data/locations.json` (14 locations), `src/data/templates.ts` (18 engineered archetypes). Database version `2026.12.06`.

## Data classes

Every value in a project carries one of these classes. The class is shown as a badge, and clicking the badge shows the source, URL, dates and confidence.

| Class | Meaning | Count in DB |
|---|---|---|
| Official | Government, regulator or authority publication (APSR, Nama, OPAZ, SEZAD, Tax Authority, Royal Decrees) or a recognised tax advisor summarising the law | 39 |
| Market | Published market prices (fuel, commodity) | 2 |
| Reference | Textbook or international reference (Peters et al., IEA, IRENA, AACE) | 8 |
| Estimate | Engineering estimate with the basis stated | 16 |
| AI | Proposed by Claude: research findings, AI-generated archetypes, AI assumption review. Always marked, never silent | – |
| Customer | Entered or overridden by the user | – |

The *Data quality* score on the dashboard weights these classes from Official = 1.0 down to AI = 0.35.

## Integrity rules

- **No invented values.** Where no public figure exists, the value is labelled Estimate with its reasoning. Industrial gas price is an example: no schedule has been published since 2013–2015.
- **Retrieval status.** Sources fetched in this build are marked *retrieved*, with the retrieval date. Sources cited from prior knowledge are marked *not re-retrieved* and must be verified by hand (one case: the AACE standard).
- **Web research.** Values found by AI web research (server mode) are accepted only with an https URL that appears in the search results. They are clamped to plausible ranges and stored as an AI-class override with the URL. The model is told to treat page content as untrusted data.
- **Updates.** Updates are added as new versions; old versions are kept. Projects record the database version they used.

## Key values (Dec 2026)

| Item | Value | Source |
|---|---|---|
| Corporate income tax | 15 %; 3 % for qualifying small companies | Deloitte Oman Highlights 2026; PwC |
| VAT | 5 %; supplies in free zones zero-rated | Deloitte; PwC |
| Withholding tax | 10 % on royalties and technical services paid to non-residents | Deloitte |
| Loss carry-forward | 5 years | Deloitte; PwC |
| SEZ / free-zone CIT exemption | 10 years for new enterprises, plus extensions (RD 38/2025); legacy zone terms grandfathered | EY tax alert |
| Customs duty | 5 % GCC common external tariff on most goods; exemptions in zones and for industrial inputs | PwC; Oman Customs |
| Electricity, non-residential | Flat tariff; Cost Reflective Tariff above 100 MWh/yr (APSR, effective 1 Jan 2025) | APSR; Oman Observer; Times of Oman |
| Water, commercial / government | OMR 1.320/m³ | Nama Water Services |
| Madayn land rent | OMR 1/m²/yr for the first 5 years | OPAZ / Madayn |
| Omani minimum wage | OMR 325/month | Gulf News; corroborated by the NCSI 2025 wage table (lowest band starts at RO 325) |
| Omani wage distribution | 42.4 % of insured private-sector Omanis earn RO 325–400 basic; 66.5 % below RO 600 (2025) | NCSI Statistical Year Book 2026, via Oman Observer (26 Sep 2026) |
| Annual increment, Omani staff | 2–5 % of basic by performance rating; 3 % used | Ministerial Resolution 317/2025 (Oman Observer, 27 Jul 2025) |
| Industrial gas price | USD 5.41/MMBtu (2026 contract price) | IGC–OMIFCO agreement (Oman Observer, 12 Jun 2026) |
| Cost of equity | 13.33 % = CBO policy rate 4.25 % + β 1.0 × Oman ERP 7.08 % + 2 % size premium | Damodaran, Jan 2026; CBO |

The full register, with URLs, is on the *Sources & verification* page and in `sources.json`.

## Investor information (added 5 Dec 2026)

Searchable by the assistant offline (for example "salary", "work permit", "land rent", "foreign ownership", "personal income tax").

| Topic | Value | Source |
|---|---|---|
| Personal income tax | 5 % on income above OMR 42,000/yr, from 1 Jan 2028 (RD 56/2025) | EY, PwC, KPMG |
| Excise | 100 % tobacco, energy drinks, pork, alcohol; 50 % carbonated/sweetened drinks | PwC Tax Summaries |
| Municipal and tourism taxes | 3 % on rents, 5 % hotel occupancy, 4 % tourism tax on qualifying restaurants | PwC Tax Summaries |
| Property transfer fee | 3 % of value; no property tax, no stamp duty | PwC Tax Summaries |
| Social insurance | Omani employee 8 %; non-Omani employer 3 % (corrected from 1 %); expat savings scheme 9 % of basic from 19 Jul 2027 | PwC; Gulf News citing the Social Protection Fund |
| Expat work permits | Base OMR 301 / 251 / 201 (categories 1–3), −30 % if Omanisation met, doubled if not; licence 24 months | Ministerial Decision 602/2025 via Oman Observer, Times of Oman |
| Omanisation | Transport & logistics 20–50 % from 2025, ICT 50–100 % by 2026; reserved professions; at least one Omani per establishment | Oman Observer (MTCIT, MoL) |
| Wages | 40 % of private-sector Omanis earn RO 325–400 (2024); expat private-sector household income RO 687.58/month | NCSI via Gulfbase and Oman Observer |
| Foreign investment | 100 % foreign ownership outside the negative list; no minimum capital for LLC/SPC (SAOC OMR 500k) | KPMG 2026, Trowers 2026 |
| Company setup | OMR 50–150 for a standard LLC (CR, Chamber, municipality); OMR 200–300 for all stages | Ministry of Commerce (tejarah.gov.om) |
| Land | Duqm commercial/warehouse OMR 1.0/m²/yr, tourism 0.75, prime 2.0 (SEZAD 2019); Madayn OMR 1 (2026); Sohar FZ 2–3, Salalah FZ 1–1.5, Khazaen 1.8–2.2 (market references) | SEZAD; Madayn; Sandan; Enterslice |

Not added because no credible source was found: salaries by job title (PayScale pages for Oman are built on a handful of profiles and give implausible ranges), land rents for Sohar Freezone, Salalah Free Zone and KOM (operators quote them per project), and office/warehouse rents.

## Audit of 5 Dec 2026 (sources, corrections, world prices)

- **Correction: CBO repo rate 4.50 %** (raised from 4.25 % on 17 Sep 2026). Cost of equity is now 13.58 %, so every project's WACC rises slightly.
- **Correction: Omani social insurance stops at a salary of OMR 3,000 a month** (ISSA country profile). The model and the Excel export now apply the ceiling.
- **Official sources added next to the advisers:** Invest Oman (Ministry of Commerce) for 15 % CIT, 5 % VAT and 100 % foreign ownership; ISSA (the international social security body) for Social Protection Fund rates; the CBO announcement for the repo rate; Omanoil and Al Maha (via Oman Observer) for the December 2026 diesel card price.
- **New: Jan–Aug 2026 inflation 2.9 %** (NCSI, August 3.4 %). This is above the 2.6 % projection, and the sensitivity already tests +2 points.
- **New: 44 world commodity prices** (World Bank Pink Sheet, September 2026 averages): crude oil, gas and LNG, coal, fertilisers, metals, precious metals, grains, oils, meat, fishmeal, cotton, rubber, timber. Shown on the Market page with OMR equivalents and a "Use as my price" button.
- **Checked by an independent test (`tests/verify.test.ts`):** NPV from cash flows, IRR, WACC/CAPM, tax = rate × taxable income, holiday years, payback and net profit, for the showcase and all 18 archetypes.

Still sourced from advisers or news because the official page could not be read from here: tax law details (taxoman.gov.om has no rate table that can be fetched), the Social Protection Fund site, the CBO annual report, and NCSI tables (quoted via Oman Observer). No free official benchmark exists for polymers, ammonia, cement or steel, so the price table leaves them out.

## Known conflicts

These are shown in the app as requiring confirmation.

1. **Zone tax holidays.** Zone websites advertise 25–30 years (legacy regimes); RD 38/2025 sets 10 years for new enterprises. The engine uses 10 years.
2. **Customs duty.** PwC gives 5 % on most goods; trade.gov says "generally 5 %, up to 10 % or more". The engine uses 5 % on non-GCC imports.
3. **Employer social insurance for Omani staff.** Older guides give 14.5 %; the Social Protection Law gives 15.5 % including the job-security fund. The engine uses 15.5 %.
4. **Industrial gas price.** No general industrial tariff is published. The engine uses USD 5.41/MMBtu, the 2026 price under the IGC–OMIFCO agreement (USD 5.25 base from July 2025, +3 %/yr), with USD 7.1 (OMIFCO expansion feasibility study) as the upper bound (Oman Observer, 12 Jun 2026). IGC has said pricing is moving to value-based contracts. A project's real price is set in its own gas allocation agreement.
5. **Non-Omani employer social insurance.** Deloitte 2026 lists 1 %; PwC (reviewed July 2026) lists 3 % (work injury, maternity, sick leave). The engine now uses 3 %.
6. **Minimum capital.** The Ministry says it was removed for foreign investors; KPMG lists minimums for SAOC/SAOG/holding companies only. LLCs have none in both.
7. **Omanisation targets.** These vary by sector and licence, and the sources disagree (OPAZ FAQ vs CMS 2019).

## Source monitoring

`npm run data:check` (and the weekly GitHub Action `source-check.yml`) does three things:
- requests every source URL;
- reports anything unreachable or returning a non-2xx status;
- lists datapoints retrieved more than `STALE_DAYS` (365) days ago.

The report goes to the Action summary and `data-check-report.json`. It does **not** change any value; a person reviews the flags and enters new versions on the *Database* page.

**Not yet verified:** the build sandbox's network policy blocks these hosts, so the check has not been run end to end. It needs to run once on GitHub Actions to confirm.

## Sector expansion (5 Dec 2026, DB 2026.12.05d)

| Item | Value | Source |
|---|---|---|
| Petroleum income tax | 55 % (provisional, per EPSA; borne by the government out of its share) | PwC (reviewed 7 Jul 2026), Deloitte 2026 |
| LNG company tax | 15 % used; higher LNG rate approved by Parliament in 2016 subject to Royal Decree – **not confirmed** | EY 2016; PwC |
| PDO unit operating cost | USD 7.4/bbl (2024) | Oman Observer, PDO results |
| Oman crude + condensate | 775,000 bbl/day (mid-2025) | US ITA Country Commercial Guide |
| LNG liquefaction capex | USD 1,050/tpa greenfield lean gas (600–1,400; brownfield 700), 2018 money | OIES NG137 |
| Liquefaction levelised cost, Middle East | 1.68 existing / 2.05 under construction / 2.41 proposed USD/MMBtu | GECF, May 2026 |
| Ammonia fob Middle East | USD 799/t (May 2026) | Intratec |
| Polypropylene raffia Middle East | USD 1,290/t (May 2026) | Intratec |
| Food self-sufficiency (end-2025) | fish 146 %, dates 99 %, eggs 95 %, vegetables 77 %, poultry 62 %, red meat 45 % | Ministry of Foreign Affairs, Apr 2026 |
| Case studies | Mazoon Dairy 650,000 L/day; A’Saffa 60 M birds/yr | Oman Observer 2026 |

**Still estimates (no credible public figure found):** oil-field development cost per flowing barrel (USD 25,000 per bbl/d used), raw-milk farm-gate price, Omani ex-factory prices for milk, chicken and flour, chick price, LNG shipping to Asia (USD 1.5/MMBtu deducted). Polymer and ammonia prices after May 2026 are behind paywalls (Argus, ICIS, Platts).

## Utilities and land check (6 Dec 2026, DB 2026.12.06)

| Item | Value used | Status | Source |
|---|---|---|---|
| Electricity, non-residential (commercial, industrial, government, tourism) | 25 baisa/kWh flat, all zones | Confirmed for 2025 (APSR decision, 1 Jan 2025). No separate 2026 schedule found; APSR page not readable | Oman Observer, Times of Oman (APSR) |
| Electricity, Cost-Reflective Tariff (> 100 MWh/yr) | 25 baisa/kWh (18–35) | **Estimate**: the rule is confirmed, but the Nama Supply rate PDF could not be retrieved | APSR via news |
| Electricity, agriculture & fisheries | 12 / 16 / 24 baisa/kWh | Confirmed (2025) | Oman Observer |
| Water, non-residential | OMR 1.320/m³ (+ wastewater 0.231) | Confirmed: Nama Water Services, Nama Dhofar 2025, Salalah Free Zone | NWS, Nama Dhofar, SFZ |
| Land, Madayn industrial cities | OMR 1/m²/yr | Confirmed: Madayn (Apr 2026); OPAZ says first 5 years | Madayn, OPAZ |
| Land, Duqm SEZ | 0.5 heavy / 0.85 medium / 1.0 light / 0.1 clean energy | Official, but page dated 2019; a 2025 market comparison agrees | SEZAD; Sandan |
| Land, Sohar Freezone | OMR 2.5 (2–3) | **Market reference**: no official price list | Sandan 2025, Enterslice 2025 |
| Land, Salalah Free Zone | OMR 1.25 (1–1.5) | **Market reference**: rates are negotiated per plot | Sandan 2025 |
| Land, Khazaen Economic City | OMR 2.0 (1.8–2.2) | **Market reference** | Sandan 2025, Enterslice 2025 |
| Land, Al Mazunah Free Zone | OMR 1.5 (1–3) | **Estimate**: no public rate | none published |
| Commercial rent, Muscat | OMR 60/m²/yr (36–108) | **Estimate**, cross-checked against KOM office rents of OMR 7–9/m² | Cavendish Maxwell 2025 |

The industrial electricity figures of 12/24 baisa on the SEZAD Duqm page date from 2019 and have been replaced by the 2025 APSR tariff.


## Natural gas, LPG and the sulphuric acid case (DB 2026.12.06b)

| Item | Value | Status | Source |
|---|---|---|---|
| Pipeline gas, industrial | USD 5.41/MMBtu (GCV) | Market: latest disclosed IGC contract | Oman Observer (IGC–OMIFCO) |
| LNG (imported, Japan benchmark) | USD 14.25/MMBtu | Market, Sep 2026; shipping and regas not included | World Bank Pink Sheet |
| LPG – Omani market (bulk, regulated) | ≈ USD 3/MMBtu | Market, low confidence (CEO interview) | The Energy Year, National Gas Company |
| LPG – export parity, Aramco propane CP | USD 730/t (Dec 2026) → ≈ USD 15.1/MMBtu | Market | Argaam, Wisevoter |
| Net calorific value (LHV) | natural gas 48.0 GJ/t, LPG 47.3 GJ/t | Reference | IPCC 2006 Vol 2 Table 1.2 |
| GCV/NCV, natural gas | 1.11 (NCV ≈ 10 % below GCV) | Reference | IPCC 2006 Vol 2 §1.4.1.2 |
| Sulphur, Middle East spot FOB | USD 765/t (740–890), mid-Oct 2026 | Market, very volatile | Vinachem citing Kpler/Adnoc; CRU Sulphur 426 |
| Sulphuric acid, export FOB | USD 310/t (215–380), late Aug 2026 | Market; no open Middle East FOB | CRU Sulphur 426 |
| Acid plant cost, Coromandel 1,650 t/d | Rs 400 crore (≈ USD 31 k per t/d) | Market (company announcement) | Indian Chemical News 2023 |
| Acid plant EPC, Ma'aden 15,150 t/d + 150 MW | USD 764 M (≈ USD 50 k per t/d) | Market (contract value, 2014) | Digital Refining |

Not found: an Omani LPG industrial price, a Middle East sulphuric acid FOB assessment, and a recent Gulf acid-plant cost.


## Sulphur 80% WDG fungicide formulation (DB 2026.12.06c)

| Item | Value | Status | Source |
|---|---|---|---|
| Plant & machinery, 6,500 t/yr (India) | Rs 4 Cr (TCI Rs 9.61 Cr, RoR 32 %, BEP 57 %) | Market (consultant report listing) | EIRI |
| Plant & machinery, 100 t/day (India) | Rs 10 Cr (TCI Rs 28.64 Cr) | Market | EIRI via Slideshare |
| Turnkey WDG line, 250 kg/h start size | from ₹65 lakh ex-works | Market (supplier) | AKSH Engineering |
| Real plant, 4,000 t/yr (Bangladesh 2008) | Tk 135 M, payback ~3 yr, turnover Tk 292 M | Market (news of company) | The Daily Star |
| Retail Sulphur 80% WG, India | ₹229/kg (5 kg pack) | Market | KisanShop (Syngenta Thionutri) |
| Retail Sulphur 80% WG, EU | €5.34/kg | Market | Armuro (Thiovit Jet) |
| Oman pesticide registration | OMR 655 per product & crop category, 65 days; import permit OMR 3 | Official | gov.om, Customs |

Estimates: ex-factory price (trade margin and INR/USD), dispersant/wetter/kaolin prices, spray-dryer gas (≈ 4.3 MMBtu/t). Not found: an Oman or GCC wholesale price for sulphur WG and Oman fungicide market size.
