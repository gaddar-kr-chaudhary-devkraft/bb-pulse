# Mounjaro® (tirzepatide) - Market Intelligence KIQs and Taxonomy

* **Document Title:** Mounjaro® (tirzepatide) - Market Intelligence Key Intelligence Questions, Entity Taxonomy and Triage Rules
* **Manufacturer:** Eli Lilly and Company (Indianapolis, IN, USA)
* **Brand Scope:** Tirzepatide US franchise — Mounjaro® (type 2 diabetes) and Zepbound® (chronic weight management, OSA)
* **Document Code:** MJ-US-KIQ-FY27-V1.0
* **Version:** 1.0
* **Date:** 2026-11-23
* **Market:** United States
* **Status:** Active Reference
* **Basis:** Built from public sources (FDA labeling, peer-reviewed publications, Eli Lilly SEC filings and press releases, government and trade-press reporting) available as of 2026-11-23. Items tagged [Illustrative] are modeled for planning or demonstration and are not Lilly-disclosed.

## Purpose / How to use this document

This document tells the Brand Brain, and the people and agents that query it, how to judge incoming third-party research, news and field insight about the US tirzepatide franchise. It contains the questions the franchise needs answered (KIQs), the dictionary of entities and aliases needed to recognize what a piece of information is about, the rules for ranking and routing it, and a dated snapshot of what is already known, so that new information can be classed as new, already known, consistent, or contradictory.

Where this document and a source document differ, the source document owns the fact. Depth lives in: Mounjaro\_Prescribing\_Information\_and\_Safety\_Summary.docx (label), Mounjaro\_Clinical\_Evidence\_Compendium.docx (trials), Mounjaro\_Market\_Access\_Pricing\_and\_Policy.docx (pricing, payers, Medicare), Mounjaro\_Competitive\_Landscape\_and\_Strategic\_Positioning.docx (competitors), Mounjaro\_Lifecycle\_Pipeline\_and\_Medical\_Affairs.docx (lifecycle, congresses), Mounjaro\_RegionalDocs\_US\_Market\_and\_Guardrails.docx (promotional guardrails).

## 1. Purpose: Triage Workflow

### 1.1 Five-step workflow for any incoming item

1. **Identify entities.** Match every product, molecule, trial, company, payer, regulator, program and condition in the item to Section 3 (use aliases; note disambiguation traps).
2. **Map to KIQs.** Assign one or more KIQ-## from Section 2.
3. **Check against the baseline.** Compare each factual claim with the Section 8 snapshot and the Section 5.3 known-error list. Assign a verdict.
4. **Tier and grade.** Assign a relevance tier (Section 4) and a source grade (Section 6).
5. **Route.** Apply Section 5 rules for owner and urgency. Any adverse event goes to pharmacovigilance regardless of tier.

### 1.2 Verdict labels

| **Verdict** | **Meaning** | **Handling** |
| --- | --- | --- |
| KNOWN-CONSISTENT | Matches the baseline value, date and estimand | Cite the source document; no action |
| NEW | Not in the corpus (new date, new data point, new entity) | Tier it; route; queue for wiki update |
| UPDATE | Same fact with a newer value or status than the baseline | Flag baseline as superseded; route to the fact's owner |
| CONTRADICTORY | Conflicts with the baseline (different number, date, status or estimand) | Output CONFLICT: with both statements and sources; do not silently pick one; check Section 5.3 first, since many conflicts are known mis-statements |
| UNVERIFIABLE | Single weak source, no primary, or mis-attributed | Quote as "reported by <source>; not independently confirmed"; grade D or E |
| OUT OF SCOPE | Not about the US tirzepatide franchise or its competitive and access context | Log only |

## 2. Key Intelligence Questions (KIQs)

Decision owners: Brand, Medical, Access (market access and pricing), CI (competitive intelligence), PV (pharmacovigilance), Legal/Reg (legal and regulatory review), Supply, Insights.

### 2.1 Market and demand

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-01 | How fast is US incretin demand growing, and by segment (obesity vs T2D)? | Forecast, capacity, resource allocation | Lilly call TRx growth (obesity +82% and total +32% YoY in Q3 2026; T2D +8%), IQVIA TRx, KFF poll |
| KIQ-02 | What is the Lilly vs Novo share, on which definition, and who claims it? | Positioning statements; CI baselines | "6 of 10 total, >7 of 10 injectable" (Lilly; US obesity segment, Q3 2026 call); Novo oral NBRx ~80%; any new "x%" figure |
| KIQ-03 | How many US adults use GLP-1s and why? | Targeting, disease-awareness | KFF poll (Nov 2025: 18% ever, 12% current), prevalence updates |
| KIQ-04 | Is the T2D vs obesity mix of Mounjaro and Zepbound use shifting? | Brand-level messaging; off-label risk | Third-party claims of Mounjaro used for weight loss; Rx audits |
| KIQ-05 | How is persistence evolving and why do people stop? | Support programs, medical messaging | Prime, Truveta, Reuters persistence data; discontinuation reasons |

### 2.2 Pricing and access

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-06 | What are current list, self-pay and savings-card prices, and what changed? | Pricing, self-pay tiers, savings terms | LillyDirect price pages, TrumpRx listing, Novo price cuts |
| KIQ-07 | How are PBMs and plan sponsors treating Zepbound, Mounjaro and competitors? | Contracting, field access plans | Caremark, Express Scripts/Evernorth, Optum Rx template changes |
| KIQ-08 | Is employer coverage of GLP-1s for weight loss expanding or contracting? | Employer outreach (Lilly Employer Connect) | KFF, Mercer, WTW, Business Group on Health, SHRM surveys |
| KIQ-09 | What is the Medicare GLP-1 Bridge/BALANCE status and which products are in it? | Medicare strategy, field aids | CMS notices, KFF briefs, Bridge uptake statements |
| KIQ-10 | What is Medicaid coverage doing (states, BALANCE)? | State access plans | KFF count (13 states for obesity as of Jan 2026), state budget actions |
| KIQ-11 | What do health-economic assessments say about price and value? | Value story | ICER, budget impact, employer cost studies |

### 2.3 Policy

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-12 | What do government pricing agreements (MFN, TrumpRx) change for tirzepatide? | Pricing, communications | White House, CMS and Lilly statements |
| KIQ-13 | How does IRA negotiation affect semaglutide now and tirzepatide later? | Long-range forecast | CMS MFP lists, selection announcements |
| KIQ-14 | Are tariffs, Section 232 or MFN actions changing the commercial environment? | Supply and pricing scenarios | Tariff notices; Lilly 10-Q language |
| KIQ-15 | What is FDA doing on promotion (DTC) and enforcement? | Creative review, MLR rules | FDA untitled/warning letters; OPDP statements |
| KIQ-16 | What is changing in label requirements (class safety communications)? | PI/ISI updates | FDA Drug Safety Communications; label supplements |

### 2.4 Competitor

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-17 | What is the regulatory status and timing of CagriSema? | Response playbook | FDA action, Novo statements (decision expected Q4 2026; no action found as of 2026-11-23) |
| KIQ-18 | How are Wegovy (2.4 mg, HD, pill) and Ozempic performing, and at what price? | Share defense, pricing | Novo quarterly results, NBRx claims, cash prices |
| KIQ-19 | How do Foundayo and other Lilly assets (retatrutide, EloraTZP) change the franchise? | Portfolio messaging | Lilly releases; Foundayo Rx data; retatrutide submission |
| KIQ-20 | Which pipeline assets (MariTide, Metsera/Pfizer, survodutide, CT-388, aleniglipron, VK2735, KAI-9531) read out or advance? | CI watch-list | Phase 3 starts; toplines; M&A |
| KIQ-21 | Is any competitor claiming superiority or non-inferiority versus tirzepatide? | Medical rebuttal; MLR | Head-to-head toplines (e.g., REDEFINE 4 outcome), company PR |
| KIQ-22 | What do generics (SGLT2i, DPP-4i, liraglutide) and weekly basal insulins do to T2D step edits? | PA/step-edit strategy | Generic launches; payer communications |
| KIQ-23 | What is Novo's corporate trajectory? | CI scenarios | Guidance changes, restructuring, M&A |
| KIQ-24 | What new entrants or M&A reshape obesity? | CI watch-list | Acquisitions (Metsera), licensing deals |

### 2.5 Clinical and scientific

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-25 | Are there new tirzepatide efficacy data (SURPASS, SURMOUNT, SUMMIT, SURMOUNT-MMO)? | Medical plan, claims | Publications, congress abstracts, toplines |
| KIQ-26 | Do new data support or contradict label claims (estimand, timepoint, dose)? | Claims review | Cross-trial tables, meta-analyses |
| KIQ-27 | Are there new outcomes data (CV, kidney, liver, HF, OSA)? | Lifecycle strategy | SURMOUNT-MMO status; kidney subgroup analyses |
| KIQ-28 | What do guidelines say (ADA, ACC, AASM, AACE, others)? | Medical messaging | New standards of care, statements |
| KIQ-29 | What does real-world evidence show, and is it observational? | Medical information | Truveta, claims studies; competitor-funded analyses |
| KIQ-30 | Is there new evidence on weight regain, maintenance or dose de-escalation? | Medical, patient support | SURMOUNT-4, SURMOUNT-MAINTAIN, ADA Rec 8.19 |

### 2.6 Safety

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-31 | Is there any new safety signal for tirzepatide? | PV, label | Case reports, registry, regulator communication |
| KIQ-32 | Are class-wide GLP-1 safety communications emerging? | Label watch | FDA DSCs (e.g., 2026-01-13 suicidal ideation removal) |
| KIQ-33 | Are competitor safety signals relevant (dysesthesia, hepatic)? | CI, Medical | Wegovy HD dysesthesia; retatrutide dysesthesia reports |
| KIQ-34 | Are there reports of harm from compounded or counterfeit tirzepatide? | Brand safety messaging; PV | FDA adverse event reports, Lilly letters |

### 2.7 Supply, compounding and illicit market

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-35 | Is any tirzepatide presentation in shortage? | Supply messaging | FDA shortage list (resolved 2024-10-02) |
| KIQ-36 | What is happening to compounding legality and enforcement? | Legal, Brand | FDA letters, court rulings, state laws |
| KIQ-37 | Which telehealth firms and channels sell compounded versus brand product? | Partner selection, enforcement | Lilly suits; Hims & Hers agreement |
| KIQ-38 | What counterfeit or "research-use" (including retatrutide) activity is reported? | Safety messaging | Lilly statements; FDA alerts |

### 2.8 Customer (HCP and patient)

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-39 | Who prescribes (PCP, NP/PA, endocrinology, obesity medicine, cardiology, sleep)? | HCP segmentation | IQVIA specialty mix; ABOM counts |
| KIQ-40 | What do HCPs find hard (PA burden, supply, cost, titration)? | Support design | Vendor HCP surveys (grade by method) |
| KIQ-41 | What do patients think and experience (cost, side effects, stigma)? | Patient resources | KFF polls; social listening |
| KIQ-42 | How do OSA and sleep clinicians view tirzepatide? | Sleep medicine plan | AASM statements, SLEEP congress |
| KIQ-43 | How are people with T2D and CV risk responding to the Mounjaro CV indication? | Brand plan | Prescriber research after 2026-08-27 |

### 2.9 Channel and DTC

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-44 | What are Lilly and competitors spending and saying on TV and digital? | Media plan | iSpot, MediaRadar, EDO (grade by method) |
| KIQ-45 | How is LillyDirect (self-pay, telehealth, pharmacy) performing? | Channel plan | "More than a third of new prescriptions of Zepbound" (Lilly, Dec 2025) |
| KIQ-46 | How are retail and telehealth partners (Walmart, Hims & Hers, TrumpRx.gov) changing access? | Partner strategy | PR releases, partner announcements |
| KIQ-47 | Are comparative ads challenged (Novo vs Lilly)? | Creative claims | Court rulings on comparative advertising |

### 2.10 Corporate and Lilly

| **ID** | **Question** | **Decision informed (why it matters)** | **Example signals** |
| --- | --- | --- | --- |
| KIQ-48 | What do Lilly's results and guidance imply for tirzepatide? | Plan calibration | Q3 2026: revenue $24,397M; guidance $91B to $92B |
| KIQ-49 | What manufacturing and capacity commitments exist? | Supply messaging | Lilly site announcements |
| KIQ-50 | What are Lilly's legal exposures (patents, antitrust, false advertising)? | Legal | Strive Pharmacy antitrust suit (W.D. Tex., around Jan 2026; status unverified) |
| KIQ-51 | What other Lilly pipeline or portfolio news affects the franchise? | Lifecycle | Retatrutide filing, EloraTZP phase 3, ONSWIK, Taltz combinations |

## 3. Entity Dictionary and Synonyms

Alias matching rule: match case-insensitively. A colloquial or generic alias identifies a *possible* entity; confirm with context. Items in **Trap** notes are common sources of wrong inferences.

### 3.1 Lilly products, molecule and codes

| **Entity** | **Type** | **Synonyms / aliases / code names** | **Notes** |
| --- | --- | --- | --- |
| Mounjaro® | Brand (US, T2D) | Mounjaro, MJ, "Mounjaro pen", "Mounjaro KwikPen"; pronunciation "mown-JAHR-OH" | NDA 215866. T2D and T2D CV risk reduction; pediatric ≥10 years. **Trap:** "Mounjaro for weight loss" is off-label; mounjaro.lilly.com states "Mounjaro is not a weight loss drug." |
| Zepbound® | Brand (US, obesity/OSA) | Zepbound, ZB, "Zepbound vial", "Zepbound KwikPen" | NDA 217806. Chronic weight management and moderate-to-severe OSA in adults with obesity. No CV, HFpEF, MASH, CKD or pediatric indication |
| tirzepatide | Molecule (INN) | TZP, "tirz", LY3298176, GIP/GLP-1 RA, "dual agonist" | One molecule under two brands. Trials say "tirzepatide". **Trap:** compounded or "research-use" tirzepatide is not Lilly product; Lilly says it is the only lawful supplier of FDA-approved tirzepatide |
| Foundayo™ | Lilly oral GLP-1 RA (brand) | orforglipron | Approved 2026-04-01; chronic weight management; NDA 220934; US T2D status not confirmed |
| Retatrutide | Lilly investigational | "reta", GIP/GLP-1/glucagon triple agonist, TRIUMPH program | Not approved; black-market "reta" is unapproved product; US submission guided Q1 2027 |
| EloraTZP; eloralintide | Lilly investigational | eloralintide + tirzepatide; amylin agonist | EloraTZP phase 3 to start Q4 2026 |
| Trulicity® | Lilly brand | dulaglutide | SURPASS-CVOT comparator; IRA-selected Jan 2026 (effective 2028) |

### 3.2 Devices, presentations and storage terms

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| Single-dose pen | Device | autoinjector, "pen", SDP | 2.5, 5, 7.5, 10, 12.5, 15 mg per 0.5 mL; **Zepbound single-dose pens and vials are not in the Medicare GLP-1 Bridge** |
| Vials | Presentation | single-dose vial; multi-dose vial ("multiple-dose single-patient use vial") | Zepbound self-pay vials launched 2024-08-27; multi-dose vial approvals 2026-01-07 |
| KwikPen | Device | "multi-dose pen", "Zepbound KwikPen", "Mounjaro KwikPen" | FDA approved 2026-01-20; Zepbound KwikPen LillyDirect availability announced 2026-02-23; never share between patients |

### 3.3 Trials and studies

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| SURPASS-1 to SURPASS-6 | Mounjaro T2D phase 3 | SURPASS-1 (placebo), -2 (semaglutide 1 mg), -3 (degludec), -4 (glargine), -5 (add-on to glargine), -6 (lispro) | PI numbers are treatment-regimen estimand (US PI) |
| SURPASS-CVOT | CV outcomes | NCT04255433; Nicholls NEJM 2025 | Basis of 2026-08-27 CV indication |
| SURPASS-PEDS | Pediatric T2D | NCT05260021; Hannon Lancet 2025 | Basis of 2025-12-19 pediatric approval |
| SURMOUNT-1 to -5 | Zepbound obesity phase 3 | -1 (Study 1), -2 (T2D), -3 (lead-in), -4 (withdrawal), -5 (vs semaglutide 2.4 mg) | PI Study mapping: Study n = SURMOUNT-n |
| SURMOUNT-OSA | OSA | PI Studies 5 (no PAP) and 6 (PAP); N=469 |  |
| SURMOUNT-MAINTAIN | Maintenance | Lancet 2026 | Not in PI |
| SURMOUNT-ADOLESCENTS | Adolescent obesity | JAMA online 2026-11-15 | No US indication |
| SURMOUNT-MMO | Obesity morbidity/mortality | NCT05556512 | Active, not recruiting; N=15,374; est. primary completion October 2027 |
| SUMMIT | HFpEF with obesity | NEJM 2025 (Packer) | No US HFpEF indication |
| Competitor trials | Reference | STEP 1, STEP UP, SELECT, ESSENCE, SUSTAIN-6, FLOW, SOUL, OASIS 4, REDEFINE 1/2/4/11, ATTAIN-1/-2, ACHIEVE-1/-3, TRIUMPH-1 to -4, SYNCHRONIZE-1/-2/-CVOT, VESPER-3/-4, MARITIME, ZUPREME-1/-2, ACCESS/ACCESS II, VANQUISH, KaiNETIC | Detail in Mounjaro\_Competitive\_Landscape\_and\_Strategic\_Positioning.docx |

### 3.4 Lilly programs and channels

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| LillyDirect® | Direct-to-patient platform | LillyDirect Pharmacy, Self Pay Pharmacy Solutions | Launched 2024-01-04; independent telehealth plus third-party pharmacy delivery |
| Lilly Employer Connect | Employer platform | — | 15+ independent program administrators (Q1 2026) |
| Mounjaro Savings Program / Card | Savings | "Mounjaro Savings Card", $25 card | Commercially insured only; government beneficiaries excluded |
| Zepbound Savings Card | Savings | "Zepbound Savings" | Expires 2026-12-31; government-insured excluded |

### 3.5 Competitors and competitor assets

| **Entity** | **Type** | **Synonyms / aliases / code names** | **Notes** |
| --- | --- | --- | --- |
| Novo Nordisk | Company | Novo, NVO | CEO Maziar Mike Doustdar (Aug 2025) |
| Ozempic® | Novo brand (T2D) | semaglutide SC weekly; "Ozempic" colloquially means any GLP-1 | **Trap:** "Ozempic" in lay press often means Wegovy or any GLP-1 |
| Rybelsus® | Novo oral (T2D) | oral semaglutide; SNAC |  |
| Wegovy® | Novo brand (obesity) | semaglutide 2.4 mg | SELECT CV and MASH labels |
| Wegovy HD | Novo | semaglutide 7.2 mg | Approved 2026-03-19 (CNPV) |
| Wegovy® pill | Novo oral | oral semaglutide 25 mg; "Wegovy tablets" | Approved 2025-12-22 |
| CagriSema | Novo | cagrilintide/semaglutide; cagrilintide 2.4 mg + semaglutide 2.4 mg | NDA 2025-12-18 |
| Awiqli | Novo weekly basal insulin | insulin icodec(-abae) | Approved 2026-03-26 (adults with T2D) |
| MariTide | Amgen | maridebart cafraglutide | Monthly; MARITIME phase 3 |
| PF-08653944 | Pfizer | formerly MET-097i; "PF'3944" | VESPER program |
| Survodutide | BI/Zealand | — | SYNCHRONIZE program |
| CT-388; CT-996 | Roche | CT-388 (ex-Carmot) | CT-996 oral, phase 2 |
| Petrelintide | Roche/Zealand | — | ZUPREME-1/-2 |
| Aleniglipron | Structure Therapeutics | GSBR-1290 | ACCESS/ACCESS II |
| VK2735 | Viking Therapeutics | — | VENTURE, VANQUISH |
| KAI-9531 | Kailera/Hengrui | ribupatide; HRS9531 | KaiNETIC |

### 3.6 Payers, PBMs, employers and health systems

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| CVS Caremark | PBM | CVS Health, Caremark | Excluded Zepbound 2025-07-01; Zepbound returns as additional preferred option 2026-10-01 |

### 3.7 Regulators, government and programs

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| FDA | Regulator | CDER, OPDP, Drugs@FDA | Action date = approval-letter e-signature |
| CNPV | FDA program | Commissioner's National Priority Voucher | Wegovy HD (4th approval), Foundayo (first NME) |
| CMS / CMMI | Regulator/payer | Centers for Medicare & Medicaid Services; Innovation Center |  |
| Medicare GLP-1 Bridge | Program | "the Bridge" | 2026-07-01 to 2027-12-31; $50 copay |
| BALANCE Model | CMMI model | — | Medicaid rolling launch; Part D delayed |
| TrumpRx.gov | Government portal | TrumpRx | Launched 2026-02-05 |
| MFN | Policy | most-favored-nation; "Trump deal" | 2025-11-06 agreements; $245 per month |
| IRA | Law | Inflation Reduction Act; Medicare negotiation; MFP; IPAY | Semaglutide IPAY 2027; tirzepatide first eligible Feb 2030 (IPAY 2032) analysis |

### 3.8 Conditions, endpoints and abbreviations

| **Entity** | **Type** | **Synonyms / aliases** | **Notes** |
| --- | --- | --- | --- |
| Type 2 diabetes | Condition | T2D, T2DM | Use "people with type 2 diabetes" |
| Obesity | Condition | adiposity-based chronic disease (ABCD), "clinical obesity" | Use "people with obesity" |
| OSA | Condition | obstructive sleep apnea; AHI |  |
| HFpEF | Condition | heart failure with preserved ejection fraction | SUMMIT; no US indication |
| MASH | Condition | metabolic dysfunction-associated steatohepatitis (formerly NASH); MASLD | No tirzepatide indication |
| CKD | Condition | chronic kidney disease | Ozempic FLOW label; Mounjaro none |
| HbA1c | Lab | A1C (consumer term) |  |
| Estimands | Statistics | treatment-regimen, efficacy (Lilly); treatment-policy, trial product (Novo); TRE, EE | Never mix |
| TRx, NBRx | Metrics | total/new-to-brand prescriptions | Definitions differ by vendor |

## 4. Signal Taxonomy and Relevance Tiers

### 4.1 Tiers

| **Tier** | **Criteria** | **Examples** | **Action** |
| --- | --- | --- | --- |
| **Tier 1 (act now)** | Affects patient safety, label accuracy, promotional compliance, price, access or a major competitive event within 90 days | Any adverse event or new safety signal; FDA action or letter involving tirzepatide or a competitor (CagriSema decision); competitor head-to-head claim versus tirzepatide; price change by Novo or Lilly; CMS Bridge/BALANCE change; PBM template change; compounding court ruling; counterfeit or contamination report; claim that Mounjaro is for weight loss | Same-day triage; named owner; written response |
| **Tier 2 (monitor)** | Likely to matter within 12 months or changes assumptions | Phase 3 readout or start (MariTide, Pfizer, survodutide); guideline update; employer survey; new RWE; share claims; congress presentations; IRA developments; generic launches | Weekly digest; update baselines |
| **Tier 3 (background)** | Context, historical or low-confidence | Epidemiology updates, trend pieces, early-phase assets, ex-US events, restatement of known facts | Log; cite known fact |

### 4.2 Tier modifiers

* Raise one tier when: Lilly or a regulator is the originator; a number conflicts with the baseline; the claim names tirzepatide, Mounjaro or Zepbound in a comparison.
* Lower one tier when: the source is grade D or E, the information is ex-US only, or the claim restates a known fact.
* Never lower an item that mentions an adverse event.

## 5. Triage Rules

### 5.1 Routing rules (if-then)

| **Rule** | **If the item…** | **Then** | **KIQ** | **Owner** | **Urgency** |
| --- | --- | --- | --- | --- | --- |
| T-01 | Mentions any adverse event, injury, death, overdose or product complaint involving tirzepatide, Mounjaro or Zepbound | Route to pharmacovigilance with source, date and reporter details; do not assess causality; do not edit or correct the account | KIQ-31, 34 | PV | Same day (standard AE reporting timelines apply) |
| T-02 | Reports harm from compounded, counterfeit or "research-use" tirzepatide or retatrutide | PV and Legal/Reg; tag as non-Lilly product | KIQ-34, 38 | PV, Legal/Reg, Brand | Same day |
| T-03 | Reports an FDA action (approval, CRL, letter, safety communication) | Verify against FDA source; compare action date with Section 8; apply the two-date rule (action date vs announcement) | KIQ-15, 16, 17 | Legal/Reg, Medical | 24 hours |
| T-04 | Says Mounjaro is approved or used for weight loss, or recommends it for cosmetic weight loss | Mark CONTRADICTORY: Mounjaro is not indicated for chronic weight management in the US; if from a Lilly-affiliated channel escalate as compliance | KIQ-04 | Legal/Reg, Brand | 24 hours |
| T-05 | Reports a CagriSema FDA decision | Verify with FDA/Novo; open competitor response playbook | KIQ-17 | CI, Brand, Access | Same day |
| T-06 | States a head-to-head result versus tirzepatide | Check design, estimand, timepoint, sponsor and dose; compare with SURMOUNT-5/SURPASS-2/REDEFINE 4 baselines; flag cross-trial comparisons | KIQ-21, 26 | Medical, CI | 24 hours |
| T-07 | Presents a cross-trial comparison as if it were head-to-head | Flag "cross-trial; not head-to-head"; do not accept as superiority evidence | KIQ-21 | Medical | 3 days |
| T-08 | Gives an efficacy number without estimand, timepoint or dose | Mark incomplete; request source; do not compare | KIQ-26 | Medical | 3 days |
| T-09 | Gives a Lilly or Novo market-share number | Record claimant, date, metric (TRx vs NBRx; total vs injectable; oral vs injectable); check Section 8.5; never merge definitions | KIQ-02 | CI | 3 days |
| T-10 | Gives a Zepbound or Mounjaro price (list, WAC, self-pay, card) | Compare with Section 8.4; if different, check date and presentation (vial, KwikPen, single-dose pen) | KIQ-06 | Access | 24 hours |
| T-11 | Announces a Novo or Lilly price change or new cash price | Tier 1; record effective date | KIQ-06, 18 | Access, Brand | 24 hours |
| T-12 | Reports PBM, formulary or template change | Record PBM, effective date, scope (commercial template, plan-sponsor customizable) | KIQ-07 | Access | 24 hours |
| T-13 | Reports Medicare Bridge, BALANCE, Part D, or Medicaid change | Compare with Section 8.4 and 5.3 (Bridge dates; BALANCE Part D status; product coverage) | KIQ-09, 10 | Access | 24 hours |
| T-14 | Reports IRA or MFN news | Compare with Section 8.4 (semaglutide MFP $274; $245 agreement; tirzepatide timing) | KIQ-12, 13 | Access, CI | 3 days |
| T-15 | Reports a trial readout for a competitor or a Lilly pipeline asset | Check Section 8.5; record estimand, population, timepoint; mark investigational | KIQ-20, 19 | CI, Medical | 3 days |
| T-16 | Reports tirzepatide data from SURMOUNT-MMO, SURPASS-CVOT subanalysis, SUMMIT, or a label gap area | Check Section 8.2; non-label data is scientific exchange only | KIQ-25, 27 | Medical | 3 days |
| T-17 | Reports FDA action, court action or Lilly lawsuit about compounding or telehealth | Record docket or letter ID, date, parties | KIQ-36, 37 | Legal/Reg, Brand | 24 hours |
| T-18 | Mentions Hims & Hers, Ro, WeightWatchers, Noom or other telehealth firms | Check whether branded or compounded; record Lilly or Novo agreement status per Section 8.5 | KIQ-37, 46 | Brand, Legal/Reg | 3 days |
| T-19 | Reports vendor research (HCP or patient survey, social listening) | Grade per Section 6; extract sample size, method, field dates; use as directional only if grade D | KIQ-40, 41 | Insights | 7 days |
| T-20 | Reports FDA or DOJ promotion enforcement involving Lilly or a competitor | Compare with Section 8.5 (three letters 2025-09-09); route to Legal/Reg | KIQ-15 | Legal/Reg | 24 hours |
| T-21 | Reports a Lilly financial result or guidance | Compare with Section 8.3; $M figures per SEC; do not re-sum components | KIQ-48 | Brand, CI | 3 days |
| T-22 | Mentions HFpEF, MASH, CKD, pediatric obesity, T1D or other non-label tirzepatide use | Mark as non-label (scientific exchange); route claims to Legal/Reg if promotional | KIQ-27 | Medical, Legal/Reg | 3 days |
| T-23 | Reports supply, shortage or availability issues for tirzepatide | Compare with FDA shortage resolution (2024-10-02); if new, escalate | KIQ-35 | Supply, Brand | Same day |
| T-24 | Reports a class-level safety communication on GLP-1 RAs | Check whether it applies to tirzepatide labels; compare with Section 8.1 (2026-01-13 DSC) | KIQ-32 | Medical, PV, Legal/Reg | 24 hours |
| T-25 | Contains a statement marked "conf L" or on the do-not-use list | Treat as UNVERIFIABLE; hedge: "reported by <source>; not independently confirmed" | any | CI | 3 days |
| T-26 | Contradicts a baseline fact but source grade is A or B | Output CONFLICT:; ask the owning document's owner to re-verify; the baseline may be stale | any | Document owner | 24 hours |

### 5.2 Disambiguation rules

* This corpus covers the US only. A statement about Mounjaro or Zepbound must be confirmed as a US statement before it is compared with the baseline.
* "Ozempic" and "GLP-1" in lay media often mean semaglutide broadly; do not equate with Ozempic (T2D brand).
* "Tirzepatide" without a brand may be Mounjaro, Zepbound, compounded or counterfeit product; require brand or source.
* "Zepbound is approved for X" must be checked against K-006: only chronic weight management and moderate-to-severe OSA with obesity.
* "Lilly share" must be tied to a metric and claimant. "Most prescribed" is a company claim.
* "Foundayo" and "orforglipron" are the same product; US T2D status for orforglipron is not confirmed as of 2026-11-23 (reported by trackers as under review; not independently confirmed).

### 5.3 Known-error list (statements that circulate but are wrong or superseded)

| **Circulating statement** | **Correct statement** | **Basis** |
| --- | --- | --- |
| "FDA approved the Mounjaro CV indication on 2026-08-28" | FDA approved on 2026-08-27 (NDA 215866/S-044); Lilly announced the approval on 2026-08-28 | FDA letter [R4] |
| "Mounjaro's CV indication is for people with established CVD" | Indication = K-004 verbatim ("at high risk for these events"); SURPASS-CVOT enrolled adults with T2D and established CV disease | PI [R1] |
| "Mounjaro >50% new-patient starts" (as US) | The statement refers to Japan; do not use for the US | Lilly Q3 2026 call [R12] |
| "BALANCE Medicare Part D begins 2027-01-01" | On 2026-04-21 CMS said the BALANCE Model will not launch in Part D on 2027-01-01; no new Part D start date announced as of 2026-11-23 | KFF [R19] |
| "Medicare GLP-1 Bridge ends 2026-12-31" | Began 2026-07-01 and runs through 2027-12-31 | CMS [R17] |
| "Zepbound vials cost $399/$549" (as current) | Those were 2024-08-27 prices; from 2025-12-01: $299 (2.5 mg), $399 (5 mg), $449 (7.5-15 mg) | CNBC [R13] |
| "Zepbound KwikPen is $499/$699" | $499 (7.5 mg) and $699 (10, 12.5, 15 mg) are regular prices outside the $449 offer | Lilly savings page [R14] |
| "Zepbound list price $1,059.87" (as current) | That was the launch price (Nov 2023; conf M); roughly $1,086 per month (CNBC, 2025-12-01) | [R13] |
| "SURPASS-CVOT MACE 12.2% vs 13.1% (PI)" | The US PI states 12.1% vs 13.0% (13,299 randomized); 12.2% vs 13.1% is the NEJM publication (mITT 13,165) | [R1][R45] |
| "SURPASS-CVOT all-cause death 8.6% vs 10.2%" | PI: 8.5% vs 10.1% (HR 0.84; 95% CI 0.75, 0.94); not controlled for family-wise type I error | [R1] |
| "Tirzepatide has an HFpEF indication" | Neither brand has one; Lilly withdrew its US application around May 2025 (reported by ConscienHealth) | [R41] |
| "Lilly received no FDA promotional letters" | FDA sent Lilly three letters on 2025-09-09 | [R26] |
| "6 of 10 incretin prescriptions are Lilly in T2D" | The "6 out of 10 total" sentence follows the US obesity segment; T2D: "more than 60% share of market" | [R12] |
| "Zepbound is covered in Medicare Part D for weight loss" | Part D excludes "agents when used for anorexia, weight loss, or weight gain"; Bridge covers only Zepbound KwikPen (not single-dose pens or vials); OSA uses regular Part D | [R17][R18][R43] |
| "Mounjaro is covered by the Medicare GLP-1 Bridge" | Not covered: Zepbound single-dose pens/vials, Mounjaro, Ozempic | CMS [R18] |
| "Zepbound's 2.5 mg is a maintenance dose" | "The 2.5 mg dosage is for treatment initiation and is not approved as a maintenance dosage." Mounjaro 2.5 mg can be used for ongoing glycemic control since 2026-08-27 (S-045) | PI [R1][R2] |
| "Foundayo approved on a date other than 2026-04-01" or "Foundayo $281M year-to-date" | FDA approved 2026-04-01. Use only the quarterly figures: Q2 2026 $98M; Q3 2026 $184M. A "$281M year-to-date" figure circulates; it is not used (no nine-month total is canonical) | [R38][R7] |

## 6. Source Reliability Grading (A–E)

### 6.1 Grades

| **Grade** | **Definition** | **Examples** | **Use** |
| --- | --- | --- | --- |
| **A** | Primary, verifiable, official | FDA labels and letters, ClinicalTrials.gov, SEC filings, CMS/CDC pages, peer-reviewed publications | Establish or overturn baseline facts |
| **B** | Primary-derived, reputable secondary | Company press releases and calls (third-party transcript), KFF, ICER, major trade press (Fierce Pharma, AJMC, HCPLive, Healio), society statements | Use with attribution; company claims stay claims |
| **C** | Reputable secondary or vendor, method known | IQVIA, Prime, Truveta, iSpot, MediaRadar, analyst notes, congress abstracts | Directional; cite vendor and scope |
| **D** | Unverified secondary | Blogs, trackers, aggregator sites, social media, single-source claims | Record as "reported by <source>; not independently confirmed" |
| **E** | Unreliable or mis-attributed | Promotional sites, anonymous posts, AI-generated summaries, sources with known conflicts | Do not use; log |

### 6.2 Vendor and survey research flags

* Sample size and composition: HCP surveys below about 100 respondents are directional; patient panels with self-reported diagnoses are not clinical evidence.
* Field dates and recency: pre-2026-04 items may predate Foundayo, Wegovy HD, Bridge and the CV indication.
* Sponsor: company-funded or competitor-funded work (for example STEER, Novo-funded) is flagged; note estimands.
* Metric definitions: TRx vs NBRx; total vs injectable; US vs global; units vs revenue.
* Media metrics: iSpot national TV spend ($160.1M, 2025) vs eMarketer-shared iSpot ($284M; different scope) vs MediaRadar ($131M Jan–Sep 2025): never merge.
* Observational vs randomized: RWE, target-trial emulations and TriNetX analyses are observational; preprint or abstract status must be recorded.

## 7. Watch-List for 2027 (Dated Catalysts)

| **Date / window** | **Event** | **Status as of 2026-11-23** | **KIQ** |
| --- | --- | --- | --- |
| Q4 2026 (by 2026-12-31) | CagriSema FDA decision | Expected Q4 2026; no exact PDUFA date confirmed; no FDA action found | KIQ-17 |
| 2026-12-31 | Zepbound Savings Card (self-pay) expiry; $449 KwikPen offer pricing context | Card "expires 2026-12-31"; renewal not announced | KIQ-06 |
| Q4 2026 | EloraTZP phase 3 start | Planned | KIQ-19 |
| 2027-01-01 | Semaglutide IRA MFP effective ($274 per 30-day supply); BALANCE Medicaid rolling launch window ends | May be superseded by the $245 agreement price per NCPA (conf M) | KIQ-12, 13 |
| Early 2027 | CagriSema US launch (Novo preparing; subject to approval) | Conditional | KIQ-17 |
| Q1 2027 | Retatrutide US submission (Lilly guidance) | Guided 2026-07-23 | KIQ-19 |
| 2027-04-10 to 2027-04-12 | ACC.27 with World Congress of Cardiology, Houston | Scheduled | KIQ-27 |
| H1 2027 | REDEFINE 11 data (Novo; CagriSema 7.2 mg combination); Wegovy pill in 20+ markets (Novo guidance) | Expected (conf M) | KIQ-18, 20 |
| June 2027 | ENDO 2027, Toronto | Scheduled (end date conflicts) | KIQ-25 |
| 2027-06-06 to 2027-06-09 | SLEEP 2027, Denver [R44] | Scheduled | KIQ-42 |
| About mid-2027 | Safiglipron data (Kailera); KAI-9531 higher-dose phase 2b | Expected | KIQ-20 |
| Early Feb 2027 [inferred] | Lilly Q4/FY2026 results | The Q4-25 release was dated 2026-02-04 and the FY2025 10-K 2026-02-12; 2027 date not confirmed | KIQ-48 |
| October 2027 | SURMOUNT-MMO estimated primary completion | Active, not recruiting; no efficacy results | KIQ-27 |
| 2027-12-31 | Medicare GLP-1 Bridge scheduled end | Extended from 2026-12-31 | KIQ-09 |
| Feb 2030 (IPAY 2032) | Earliest IRA selection of tirzepatide (analysis) | Absent a change in law | KIQ-13 |
| 2036 | US tirzepatide compound patent expiry | Lilly 10-K | KIQ-50 |

Congress dates not confirmed in the corpus: ADA 2027 (87th Scientific Sessions), EASD 2026 and 2027, ObesityWeek 2027, AHA 2027. Past: ADA 2026 (2026-06-05 to 2026-06-08), AHA 2026 (2026-11-06 to 2026-11-09), ObesityWeek 2026 (2026-11-14 to 2026-11-17).

## 8. Baseline "Known Facts" Snapshot (as of 2026-11-23)

Use this section to decide whether an incoming fact is new. Numbers are copied from the source documents; estimand and timepoint are stated. Guardrail after any SURPASS weight result: Mounjaro is not indicated for chronic weight management in the US; weight change was a secondary endpoint in SURPASS.

### 8.1 Product, label and regulatory

| **Fact** | **Value** | **Source** |
| --- | --- | --- |
| Legal structure | Mounjaro (NDA 215866) and Zepbound (NDA 217806): one molecule, separate NDAs, labels, NDCs and brands | [R3] |
| Mounjaro indications | Adjunct to diet and exercise to improve glycemic control in adults and pediatric patients 10 years of age and older with type 2 diabetes mellitus; to reduce the risk of major adverse cardiovascular (CV) events (CV death, non-fatal myocardial infarction (MI), or non-fatal stroke) in adults with type 2 diabetes mellitus who are at high risk for these events. No Limitations of Use | [R1] |
| Zepbound indications | With a reduced-calorie diet and increased physical activity: reduce excess body weight and maintain weight reduction long term in adults with obesity or overweight in the presence of at least one weight-related comorbid condition; treat moderate to severe OSA in adults with obesity. Coadministration with other tirzepatide products or any GLP-1 receptor agonist is not recommended | [R2] |
| Not indicated | Zepbound: HFpEF, MASH, CKD outcomes, pediatric. Mounjaro: weight management | [R2] |
| Current PIs | Mounjaro and Zepbound both Revised 8/2026 | [R1][R2] |
| FDA actions | 2022-05-13 Mounjaro T2D; 2023-11-08 Zepbound weight management; 2024-12-20 Zepbound OSA; 2025-12-19 Mounjaro pediatric ≥10 years (S-039); 2026-01-20 KwikPens; 2026-02-25 Zepbound suicidal-ideation W&P removed; 2026-08-26 Zepbound SURPASS-CVOT information, no CV indication; 2026-08-27 Mounjaro CV indication (S-044) and 2.5 mg ongoing-use dosing (S-045) | [R3][R4][R5][R6] |
| Launch/announcement dates | Mounjaro US launch June 2022; Zepbound vials 2024-08-27; KwikPen availability announced 2026-02-23; Mounjaro CV approval announced 2026-08-28 | [R13] |
| Boxed Warning | Risk of thyroid C-cell tumors (rats; unknown in humans); contraindicated with personal or family history of MTC or MEN 2 | [R1][R2] |
| Class safety | FDA Drug Safety Communication 2026-01-13: suicidal behavior and ideation warning removal for Saxenda, Wegovy, Zepbound; Mounjaro never carried it | [R42] |

### 8.2 Efficacy and safety

| **Fact** | **Value** | **Source** |
| --- | --- | --- |
| SURPASS-CVOT (US PI) | 13,299 randomized; median follow-up 210.1 weeks; MACE-3 12.1% vs 13.0%; HR 0.92 (95.3% CI 0.83, 1.01); non-inferior; superiority not established. All-cause death 8.5% vs 10.1% (HR 0.84; 95% CI 0.75, 0.94), not controlled for family-wise type I error | [R1] |
| SURPASS-CVOT (NEJM) | mITT 13,165: 12.2% vs 13.1%; HR 0.92 (95.3% CI 0.83–1.01); AE discontinuation 13.3% vs 10.2% (Lilly topline) | [R45] |
| SURPASS-2 (Week 40; vs semaglutide 1 mg) | HbA1c −2.0%/−2.2%/−2.3% vs −1.9% (5/10/15 mg) (treatment-regimen estimand, US PI) | [R1] |
| SURPASS-PEDS (Week 30; N=99; treatment-regimen estimand, US PI) | HbA1c −2.0% (pooled 5/10 mg) vs −0.2%; difference −1.8% (95% CI −2.4, −1.2) | [R1] |
| SURPASS-SWITCH (Week 40) | HbA1c −1.44% vs −0.67%; ETD −0.77 percentage points (estimand not stated in the source) | [R46] |
| SURMOUNT-1 (Week 72; US PI) | −15.0%/−19.5%/−20.9% (5/10/15 mg) vs −3.1%; per publication (efficacy estimand; conf M) −16.0%/−21.4%/−22.5% vs −2.4% | [R2] |
| SURMOUNT-5 (Week 72; open-label; vs semaglutide 2.4 mg) | −20.2% vs −13.7% (treatment-regimen estimand); 47% greater relative weight loss | [R32] |
| SURMOUNT-OSA (Week 52; N=469; treatment-regimen estimand, US PI) | AHI −25.3 vs −5.3 events/hour (not on PAP); −29.3 vs −5.5 (on PAP) | [R2] |
| SUMMIT (N=731; conf M; no US indication) | CV death or worsening HF HR 0.62 (95% CI 0.41–0.95); KCCQ-CSS difference 6.9 points at 52 weeks (estimand not stated in the source) | [R31] |
| SURMOUNT-ADOLESCENTS (Week 72; no US indication) | BMI −18.5% vs +0.5% (JAMA online 2026-11-15) | [R33] |
| SURMOUNT-MMO | Active, not recruiting; N=15,374; no efficacy results; est. primary completion October 2027 | [R34] |

### 8.3 Lilly financials (SEC)

| **Period** | **Mounjaro** | **Zepbound** | **Lilly** | **Source** |
| --- | --- | --- | --- | --- |
| Q3 2026 (reported 2026-10-29) | $10,723M (+65%); US $4,998M (+41%); OUS $5,725M (+93%) | $5,352M (+49%); US $5,267M (+48%); OUS $86M | $24,397M (+39%) | [R7][R8] |
| Q2 2026 | $9,943M (US $4,791M) | $4,928M (US $4,873M) | $22,974M | [R9] |
| Q1 2026 | $8,662M (US $4,232M) | $4,160M (US $4,134M) | $19,799M | [R9] |
| FY2025 | $22,965M (US $13,651M; +99%) | $13,542M (US $13,484M; +175%) | $65,179M (+45%) | [R10] |

* Q3 2026: US realized price −7% (reported), −10% excluding a favorable rebate-estimate adjustment (call). Mounjaro + Zepbound $16,075M = 65.9% of Lilly revenue; US tirzepatide $10,265M [R7]. 2026 guidance (2026-10-29): revenue $91B to $92B (from $85B to $87B); non-GAAP EPS $35.00 to $36.00 [R7]. Foundayo: Q2 2026 $98M; Q3 2026 $184M [R38]. US tirzepatide compound patent to 2036 [R10].

### 8.4 Pricing, access and policy

| **Fact** | **Value** | **Source** |
| --- | --- | --- |
| List prices | Zepbound launch $1,059.87 per month (Nov 2023; conf M); roughly $1,086 per month (CNBC, 2025-12-01); Mounjaro current list: not verified | [R13] |
| Zepbound vial self-pay | 2024-08-27: $399 (2.5 mg), $549 (5 mg) (conf M); Feb 2025: $349 and $499; from 2025-12-01: $299 (2.5 mg), $399 (5 mg), $449 (7.5–15 mg) per month | [R13] |
| Zepbound KwikPen self-pay | From 2026-02-23: $299 (2.5 mg), $399 (5 mg), $449 (7.5, 10, 12.5, 15 mg); $449 applies to the first purchase and refills within 45 days of the previous fill, otherwise $499 (7.5 mg) or $699 (10, 12.5, 15 mg) | [R14] |
| Hims & Hers agreement (2026-11-06) | Zepbound from $299 per month; Foundayo from $149 per month | [R30] |
| Savings programs | Mounjaro: "as little as $25 for up to a 3-month prescription"; "Governmental beneficiaries excluded." Zepbound Savings Card: as little as $25 with coverage; as low as $499 per month without coverage; expires 2026-12-31 | [R14][R15] |
| CVS Caremark | Zepbound removed from standard commercial templates effective 2025-07-01; announced 2026-05-28 Zepbound returns as an additional preferred option effective 2026-10-01; Foundayo block removed effective 2026-06-01 | [R24] |
| White House agreements (2025-11-06) | $245 per month Medicare/Medicaid price; $50 monthly Medicare copay; $149 per month oral starting doses; not applicable to most commercially insured people. TrumpRx.gov launched 2026-02-05 | [R16][R21] |
| Medicare GLP-1 Bridge | Began 2026-07-01, runs through 2027-12-31; $50 monthly copay outside the out-of-pocket cap; no coupons or LIS; PA required. Covered: Foundayo tablets, Wegovy injection, Wegovy HD, Wegovy tablets, Zepbound KwikPen. Not covered: Zepbound single-dose pens/vials, Mounjaro, Ozempic | [R17][R18] |
| BALANCE Model | Announced 2025-12-23; Medicaid rolling launch 2026-05-01 to 2027-01-01; Part D not launching 2027-01-01. Medicaid: 13 states covered GLP-1s for obesity as of Jan 2026, down from 16 in 2025 | [R19][R20] |
| IRA | Semaglutide MFP $274 per 30-day supply from 2027-01-01 (71% below $959). Tirzepatide first eligible Feb 2030 (IPAY 2032), analysis | [R22][R23] |

### 8.5 Share, competitors and policy

* Lilly Q3 2026 call, US obesity: "Approximately 6 out of 10 total prescriptions and more than 7 out of 10 Injectable prescriptions were for a Lilly medicine." US obesity incretin TRx +82% YoY; total US incretin TRx +32%. US T2D: incretin TRx +8%; "more than 60% share of market" [R12]. Zepbound "the most prescribed weight management medication in 2025" is a Lilly claim [R11]. Novo's ~80% of US oral obesity NBRx and Lilly's ~4 in 10 oral starts choosing Foundayo are different metrics; never combine.
* Wegovy pill approved 2025-12-22, $149 per month cash starter dose, OASIS 4 −13.6% at 64 weeks (treatment-policy; conf M) [R35]. Wegovy HD approved 2026-03-19; STEP UP −18.7% vs −15.6% vs −3.9% at 72 weeks (treatment-policy) [R36]. Foundayo approved 2026-04-01; ATTAIN-1 −12.4% at 72 weeks (36 mg; conf M) [R38]. CagriSema NDA 2025-12-18, decision expected Q4 2026, no FDA action found; REDEFINE 4: 23.0% vs 25.5% (efficacy estimand), 20.2% vs 23.6% (treatment-regimen estimand) [R37]. Retatrutide: not approved; US submission guided Q1 2027; TRIUMPH-1 −28.3% at 80 weeks (12 mg) [R39]. Pfizer completed Metsera 2025-11-13 [R40].
* Compounding: shortage resolved 2024-10-02 (reaffirmed 2024-12-19); enforcement discretion ended 2025-02-18 (503A) and 2025-03-19 (503B); Fifth Circuit affirmed FDA (reported around 2026-08-01) [R25]. FDA sent Lilly three letters on 2025-09-09 [R26]. FDA telehealth letters: 30 dated 2026-02-20 and 25 dated 2026-06-16 [R27]. Lilly sued four telehealth firms 2025-04-23 [R28]. Zepbound national TV spend $160.1M across 13 spots in 2025 (iSpot via Fierce Pharma) [R29].

## 9. Glossary

| **Term** | **Meaning** |
| --- | --- |
| Efficacy estimand | Effect if treatment is taken as intended (on-treatment); generally larger |
| MACE-3 | CV death, non-fatal MI, or non-fatal stroke |
| Cross-trial; not head-to-head | Numbers from different trials, not a randomized comparison |
| MFP | IRA maximum fair price (negotiated Medicare price) |
| MFN | Most-favored-nation pricing; the 2025-11-06 agreements |
| CNPV | Commissioner's National Priority Voucher (FDA fast review) |
| Bridge | Medicare GLP-1 Bridge; short-term CMS demonstration outside Part D |
| BALANCE | CMMI model for GLP-1 obesity coverage in Medicaid and Part D |
| [Illustrative] | Modeled, not publicly disclosed |
| [inferred] | Analyst inference from cited facts |

## 10. References

* R1. Mounjaro® (tirzepatide) US Prescribing Information, Revised 8/2026. https://uspl.lilly.com/mounjaro/mounjaro.html
* R2. Zepbound® (tirzepatide) US Prescribing Information, Revised 8/2026. https://uspl.lilly.com/zepbound/zepbound.html
* R3. FDA Drugs@FDA, Zepbound NDA 217806 and Mounjaro NDA 215866. https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=217806 ; https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=215866
* R4. FDA approval letter, Mounjaro S-044 and S-045. https://www.accessdata.fda.gov/drugsatfda\_docs/appletter/2026/215866Orig1s044,215866Orig1s045ltr.pdf
* R5. FDA approval letter, Mounjaro S-039 (pediatric). https://www.accessdata.fda.gov/drugsatfda\_docs/appletter/2025/215866Orig1s039ltr.pdf
* R6. FDA approval letter, Zepbound KwikPen S-002. https://www.accessdata.fda.gov/drugsatfda\_docs/appletter/2026/217806Orig1s002ltr.pdf
* R7. Eli Lilly Q3 2026 sales and earnings release. https://www.sec.gov/Archives/edgar/data/59478/000005947826000104/q326lillysalesandearningsp.htm
* R8. Eli Lilly Form 10-Q, quarter ended 2026-09-30. https://www.sec.gov/Archives/edgar/data/59478/000005947826000108/lly-20260930.htm
* R9. Eli Lilly Form 10-Q, quarter ended 2026-06-30. https://www.sec.gov/Archives/edgar/data/59478/000005947826000081/lly-20260630.htm
* R10. Eli Lilly Form 10-K FY2025. https://www.sec.gov/Archives/edgar/data/59478/000005947826000013/lly-20251231.htm
* R11. Eli Lilly Q1 2026 release (Zepbound "most prescribed" claim). https://www.sec.gov/Archives/edgar/data/59478/000005947826000043/q126lillysalesandearningsp.htm
* R12. Eli Lilly Q3 2026 earnings call transcript (third-party). https://singjupost.com/eli-lilly-lly-q3-2026-earnings-call-transcript/
* R13. CNBC, Lilly Zepbound vial prices (2025-12-01). https://www.cnbc.com/2025/12/01/eli-lilly-prices-zepbound-weight-loss-drug-vials.html ; https://investor.lilly.com/news-releases/news-release-details/lilly-releases-zepboundr-tirzepatide-single-dose-vials-expanding
* R14. Zepbound savings page (live 2026-11-23). https://zepbound.lilly.com/savings
* R15. Mounjaro brand site (live 2026-11-23). https://mounjaro.lilly.com/
* R16. Healthcare Dive, Lilly and Novo pricing agreements (2025-11-06). https://www.healthcaredive.com/news/lilly-novo-trump-obesity-drug-pricing-deal-zepbound-wegovy/804937/
* R17. CMS, Medicare GLP-1 Bridge. https://www.cms.gov/medicare/coverage/prescription-drug-coverage/medicare-glp-1-bridge
* R18. CMS, GLP-1 Bridge prior authorization form. https://www.cms.gov/files/document/glp-1-bridge.pdf
* R19. KFF, What to know about the BALANCE Model. https://www.kff.org/medicare/issue-brief/what-to-know-about-the-balance-model-for-glp-1s-in-medicare-and-medicaid/
* R20. CMS, BALANCE Model announcement. https://www.cms.gov/newsroom/press-releases/cms-launches-voluntary-model-expand-access-life-changing-medicines-promote-healthier-living
* R21. White House, TrumpRx.gov launch (2026-02-05). https://www.whitehouse.gov/releases/2026/02/president-trump-launches-trumprx-gov/
* R22. KFF, negotiated drug prices for Medicare. https://www.kff.org/quick-take/understanding-the-trump-administrations-negotiated-drug-prices-for-medicare/
* R23. CMS, IPAY 2027 negotiated prices (2025-11-25). https://www.cms.gov/newsroom/press-releases/cms-delivers-savings-seniors-15-major-drugs-cancer-chronic-disease
* R24. Managed Healthcare Executive, CVS Caremark and Zepbound/Foundayo. https://www.managedhealthcareexecutive.com/view/cvs-caremark-to-put-zepbound-back-on-formulary-and-add-foundayo
* R25. FDA, tirzepatide and semaglutide shortage and compounding. https://www.fda.gov/media/185577/download
* R26. FDA warning letters to Lilly (2025-09-09). https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/eli-lilly-and-company-716462-09092025 ; https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/eli-lilly-and-company-716485-09092025
* R27. Fierce Pharma, FDA letters to 30 compounders. https://www.fiercepharma.com/pharma/fda-ramps-crackdown-glp-1-drug-compounders-fresh-batch-30-warning-letters
* R28. STAT, Lilly sues telehealth firms (2025-04-23). https://www.statnews.com/pharmalot/2025/04/23/eli-lilly-sues-telehealth-firms-over-corporate-practive-medicine-glp1-prescriptions/
* R29. Fierce Pharma, 2025 TV ad spending. https://www.fiercepharma.com/marketing/abbvies-skyrizi-takes-full-year-tv-ad-spending-crown-yet-again-jjs-tremfya-hot-pursuit
* R30. Lilly and Hims & Hers (PR Newswire, 2026-11-06). https://www.prnewswire.com/news-releases/lilly-and-hims--hers-expand-access-to-fda-approved-lilly-medicines-302931979.html
* R31. Packer M et al. https://doi.org/10.1056/NEJMoa2410027
* R32. Aronne LJ et al. https://doi.org/10.1056/NEJMoa2416394
* R33. SURMOUNT-ADOLESCENTS summary (2 Minute Medicine. https://www.2minutemedicine.com/in-a-phase-3-trial-tirzepatide-reduced-bmi-versus-placebo-in-adolescents-with-obesity-and-obesity-related-complications/
* R34. ClinicalTrials.gov NCT05556512 (SURMOUNT-MMO). https://clinicaltrials.gov/api/v2/studies/NCT05556512
* R35. Fierce Pharma, Wegovy pill approval. https://www.fiercepharma.com/pharma/novo-nordisk-wins-fda-approval-wegovy-pill-introducing-first-oral-glp-1-option-obesity
* R36. FDA, Wegovy HD under the National Priority Voucher program. https://www.fda.gov/news-events/press-announcements/fda-approves-fourth-product-under-national-priority-voucher-program-higher-dose-semaglutide
* R37. HCPLive, CagriSema REDEFINE 4. https://hcplive.com/view/cagrisema-demonstrates-weight-loss-fails-to-achieve-primary-endpoint-compared-to-tirzepatide
* R38. Lilly, FDA approves Foundayo (orforglipron). https://investor.lilly.com/news-releases/news-release-details/fda-approves-lillys-foundayotm-orforglipron-only-glp-1-pill
* R39. AJMC, retatrutide TRIUMPH-1. https://www.ajmc.com/view/retatrutide-achieves-up-to-30-3-average-weight-loss-in-phase-3-triumph-1-trial
* R40. Pfizer, completion of the Metsera acquisition. https://www.pfizer.com/news/press-release/press-release-detail/pfizer-completes-acquisition-metsera
* R41. ConscienHealth, Lilly withdraws tirzepatide HFpEF application. https://conscienhealth.org/2025/05/03/lilly-withdraws-tirzepatide-application-to-fda-for-heart-failure/
* R42. FDA Drug Safety Communication (2026-01-13). https://www.fda.gov/drugs/drug-safety-communications/fda-requests-removal-suicidal-behavior-and-ideation-warning-glucagon-peptide-1-receptor-agonist-glp
* R43. Social Security Act 1860D-2 (Part D exclusion). https://www.ssa.gov/OP\_Home/ssact/title18/1860D-02.htm
* R44. Congress listings: ACC.27. https://world-heart-federation.org/world-congress-of-cardiology/world-congress-of-cardiology-2027/ ; SLEEP 2027 https://aasm.org/event/sleep-2027/ ; ENDO 2027 https://endo2027.endocrine.org
* R45. ACC journal scan, SURPASS-CVOT (Nicholls, NEJM 2025). https://www.acc.org/latest-in-cardiology/journal-scans/2026/01/07/14/20/surpass-cvot
* R46. HCPLive, SURPASS-SWITCH. https://www.hcplive.com/view/switching-tirzepatide-greater-benefit-escalating-dulaglutide-t2d-obesity