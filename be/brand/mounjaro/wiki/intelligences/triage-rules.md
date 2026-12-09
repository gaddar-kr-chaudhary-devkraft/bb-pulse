---
title: Triage Rules and Signal Taxonomy
type: intelligence
sources: [Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx]
updated: 2026-11-25
---

# Triage Rules and Signal Taxonomy

## Five-Step Workflow for Any Incoming Item

1. **Identify entities.** Match every product, molecule, trial, company, payer, regulator, program and condition to the [[entity-dictionary]]. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
2. **Map to KIQs.** Assign one or more KIQ-## from [[market-intelligence-kiqs]]. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
3. **Check against the baseline.** Compare each factual claim with the known-facts snapshot and the [[known-errors-and-watch-list]]. Assign a verdict. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
4. **Tier and grade.** Assign a relevance tier and a source grade. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
5. **Route.** Apply routing rules. Any adverse event goes to pharmacovigilance regardless of tier. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

## Verdict Labels

| Verdict | Meaning | Handling |
|---|---|---|
| KNOWN-CONSISTENT | Matches the baseline value, date and estimand | Cite the source document; no action |
| NEW | Not in the corpus | Tier it; route; queue for wiki update |
| UPDATE | Same fact with a newer value or status | Flag baseline as superseded; route to the fact's owner |
| CONTRADICTORY | Conflicts with the baseline | Output CONFLICT: with both statements and sources; do not silently pick one |
| UNVERIFIABLE | Single weak source, no primary, or mis-attributed | Quote as "reported by <source>; not independently confirmed"; grade D or E |
| OUT OF SCOPE | Not about the US tirzepatide franchise or its competitive and access context | Log only |

(source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

## Relevance Tiers

| Tier | Criteria | Examples | Action |
|---|---|---|---|
| **Tier 1 (act now)** | Affects patient safety, label accuracy, promotional compliance, price, access or a major competitive event within 90 days | Any adverse event or new safety signal; FDA action; competitor head-to-head claim vs tirzepatide; price change; CMS Bridge/BALANCE change; PBM template change; compounding court ruling; counterfeit report; claim that Mounjaro is for weight loss | Same-day triage; named owner; written response |
| **Tier 2 (monitor)** | Likely to matter within 12 months or changes assumptions | Phase 3 readout or start; guideline update; employer survey; new RWE; share claims; congress presentations; IRA developments; generic launches | Weekly digest; update baselines |
| **Tier 3 (background)** | Context, historical or low-confidence | Epidemiology updates, trend pieces, early-phase assets, ex-US events, restatement of known facts | Log; cite known fact |

**Tier modifiers:** Raise one tier when Lilly or a regulator is the originator, a number conflicts with the baseline, or the claim names tirzepatide in a comparison. Lower one tier when the source is grade D or E, the information is ex-US only, or the claim restates a known fact. Never lower an item that mentions an adverse event. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

## Key Routing Rules

| Rule | If the Item… | Then | Owner | Urgency |
|---|---|---|---|---|
| T-01 | Mentions any adverse event involving tirzepatide, Mounjaro or Zepbound | Route to pharmacovigilance; do not assess causality | PV | Same day |
| T-02 | Reports harm from compounded, counterfeit or "research-use" tirzepatide or retatrutide | PV and Legal/Reg; tag as non-Lilly product | PV, Legal/Reg, Brand | Same day |
| T-04 | Says Mounjaro is approved or used for weight loss | Mark CONTRADICTORY; if from a Lilly-affiliated channel escalate as compliance | Legal/Reg, Brand | 24 hours |
| T-05 | Reports a CagriSema FDA decision | Verify with FDA/Novo; open competitor response playbook | CI, Brand, Access | Same day |
| T-06 | States a head-to-head result versus tirzepatide | Check design, estimand, timepoint, sponsor and dose | Medical, CI | 24 hours |
| T-07 | Presents a cross-trial comparison as if it were head-to-head | Flag "cross-trial; not head-to-head" | Medical | 3 days |
| T-10 | Gives a Zepbound or Mounjaro price | Compare with baseline; check date and presentation | Access | 24 hours |
| T-12 | Reports PBM, formulary or template change | Record PBM, effective date, scope | Access | 24 hours |
| T-13 | Reports Medicare Bridge, BALANCE, Part D, or Medicaid change | Compare with baseline | Access | 24 hours |
| T-23 | Reports supply, shortage or availability issues for tirzepatide | Compare with FDA shortage resolution (2024-10-02) | Supply, Brand | Same day |

(source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

## Source Reliability Grading (A–E)

| Grade | Definition | Examples |
|---|---|---|
| **A** | Primary, verifiable, official | FDA labels and letters, ClinicalTrials.gov, SEC filings, CMS/CDC pages, peer-reviewed publications |
| **B** | Primary-derived, reputable secondary | Company press releases and calls, KFF, ICER, major trade press (Fierce Pharma, AJMC, HCPLive, Healio), society statements |
| **C** | Reputable secondary or vendor, method known | IQVIA, Prime, Truveta, iSpot, MediaRadar, analyst notes, congress abstracts |
| **D** | Unverified secondary | Blogs, trackers, aggregator sites, social media, single-source claims |
| **E** | Unreliable or mis-attributed | Promotional sites, anonymous posts, AI-generated summaries, sources with known conflicts |

(source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

## Disambiguation Rules

- This corpus covers the US only. Confirm any statement as US before comparing with the baseline. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
- "Ozempic" and "GLP-1" in lay media often mean semaglutide broadly; do not equate with Ozempic (T2D brand). (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
- "Tirzepatide" without a brand may be Mounjaro, Zepbound, compounded or counterfeit product; require brand or source. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)
- "Lilly share" must be tied to a metric and claimant. "Most prescribed" is a company claim. (source: Mounjaro_Market_Intelligence_KIQs_and_Taxonomy.docx)

See also: [[market-intelligence-kiqs]], [[entity-dictionary]], [[known-errors-and-watch-list]]
