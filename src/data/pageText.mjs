// The website's own text, page by page: which pieces editors can change in Studio (Pages tab),
// and the original wording. The database keeps only what editors have changed, so the
// wording here is used for everything else.
//
// kind: 'line'  one line of plain text
//       'items' one entry per line
//       'text'  paragraphs, with simple formatting (see renderText in src/lib/pages.mjs)
// optional: may be left empty, which hides it. {count} becomes the number of reviews.
// Renaming a page key or field name loses the saved edits for it.

const line = (name, label, original, more) => ({ name, label, kind: 'line', original, ...more });
const items = (name, label, original, more) => ({ name, label, kind: 'items', original, ...more });
const text = (name, label, original, more) => ({ name, label, kind: 'text', original, ...more });
const optional = { optional: true };

export const PAGES = [
  { key: 'home', label: 'Home', path: '/', fields: [
    line('heading', 'Main heading', 'Neonatal care, firmly based on the best available evidence.'),
    text('intro', 'Introduction', 'The International Society for Evidence-Based Neonatology (EBNEO) shortens the path from research to the bedside, improving survival, reducing morbidity, and promoting lifelong health for newborn infants. EBNEO is a registered non-profit in Sweden.'),
    line('people', 'Number of board members and editors', '20+'),
    line('countries', 'Number of countries', '10+'),
    line('latest', 'Line under “Latest commentaries”', 'The most recent evidence appraisals published on this site.', optional),
  ] },
  { key: 'about', label: 'About', path: '/about/', fields: [
    line('heading', 'Main heading', 'About EBNEO'),
    text('intro', 'Introduction', "The International Society for Evidence-Based Neonatology shares one vision: that all neonatal care should be firmly built on the best available evidence, with the shortest possible path from research to the newborn's bedside."),
    text('mission', 'Our mission', `EBNEO was founded in 2015 with a vision that neonatal care should be firmly based on the best available evidence. That vision centres on a short passage from research-based knowledge to implementation at the bedside, a process known as translation, thereby improving survival, decreasing morbidity, and promoting long-lasting health for newborn infants.

The society brings together neonatologists and researchers across more than ten countries to appraise the literature, discuss what it means for practice, and make that knowledge easy for clinicians everywhere to find and act on.`),
    line('worksLine', 'Line under “How EBNEO works”', 'From a new study to a bedside-ready summary.', optional),
    line('worksHeading', 'How EBNEO works: heading', 'Monthly evidence commentaries'),
    text('works', 'How EBNEO works: text', `In collaboration with and supported by [Acta Paediatrica](https://onlinelibrary.wiley.com/journal/16512227), EBNEO publishes monthly, concise, user-friendly, peer-reviewed summaries of the best original articles on the clinical care of neonates.

Each summary pairs a structured abstract of the primary literature with a brief commentary on the study's clinical implications. The commentary appears in Acta Paediatrica, and the structured abstract is published here, where {count}+ now form a searchable archive.`),
    line('nextHeading', 'Where to go next: heading', 'Where to go next'),
    text('next', 'Where to go next: text', 'Read the archive, take part in the monthly vote, or contribute a commentary of your own.'),
    line('societyLine', 'Line under “The society”', 'Governance and registration.', optional),
    text('society', 'The society', 'EBNEO is a registered non-profit organisation in Sweden. Its organisation and fiscal number is **802493-2538**. The society is led by an international Executive Board and was established by its founding chairs in 2015.'),
  ] },
  { key: 'team', label: 'Team', path: '/team/', note: 'The people themselves are in the People tab.', fields: [
    line('heading', 'Main heading', 'Our team'),
    text('intro', 'Introduction', "EBNEO is led by an international Executive Board of neonatologists and researchers, and was established by its founding chairs in 2015. The people below guide the society's evidence mission across more than ten countries."),
  ] },
  { key: 'reviews', label: 'Reviews', path: '/reviews/', note: 'The reviews themselves are in the Commentaries tab.', fields: [
    line('heading', 'Main heading', 'Reviews & Commentaries'),
    text('intro', 'Introduction', 'Structured critical appraisals of recent, high-impact neonatal trials. Search and filter {count} commentaries.'),
  ] },
  { key: 'articles', label: 'Articles', path: '/articles/', note: 'The articles themselves are in the Articles tab.', fields: [
    line('heading', 'Main heading', 'Monthly Articles'),
    text('intro', 'Introduction', 'The neonatal research articles EBNEO has selected each month, kept here for finding evidence and preparing journal clubs.'),
    text('empty', 'Shown while the list is empty', 'The first monthly list will appear here soon.'),
  ] },
  { key: 'vote', label: 'Vote', path: '/vote/', note: 'The studies and dates are in the Votes tab.', fields: [
    line('heading', 'Main heading', 'Cast Your Vote'),
    text('intro', 'Introduction', 'The EBNEO community selects the neonatal research that matters most.'),
    text('closed', 'Shown when no vote is open', 'Each month the community reviews standout neonatal publications and votes for the study with the greatest potential to change practice.'),
    text('year', 'Article of the Year box', 'Monthly winners advance to the annual ballot, where members choose the single most impactful neonatal study of the year.'),
  ] },
  { key: 'impact', label: 'Article of the Year', path: '/impact/', fields: [
    line('heading', 'Main heading', 'Article of the Year'),
    line('subheading', 'Line under the heading', 'The EBNEO Impact Article of the Year (IAOTY).', optional),
    text('intro', 'Introduction', `The **Impact Article of the Year (IAOTY)** celebrates research that shapes neonatal practice and sparks global discussion. From the monthly [Impact Article of the Month](/vote/), EBNEO editors select the most impactful articles of the year, and the neonatal community votes, first a Round of 8, then a final head-to-head, to decide the winner. The award reflects both scientific excellence and the priorities of clinicians worldwide, true to EBNEO’s mission of making evidence-based neonatology accessible and impactful.`),
    text('note', 'Small note', 'Each year’s ballots are closed and shown here for the record. The live monthly vote is on the [Vote](/vote/) page.', optional),
    text('archive', 'Results by year', `## 2025

### Finalists

- [Faix et al. Whole-Body Hypothermia for Neonatal Encephalopathy in Preterm Infants 33 to 35 Weeks’ Gestation: A Randomized Clinical Trial](https://jamanetwork.com/journals/jamapediatrics/fullarticle/2830701)
- [Laughon et al. Expectant Management vs Medication for Patent Ductus Arteriosus in Preterm Infants: The PDA Randomized Clinical Trial](https://jamanetwork.com/journals/jama/article-abstract/2842696)

### Round of 8

- [Ambalavanan et al. Early Intratracheal Budesonide to Reduce Bronchopulmonary Dysplasia in Extremely Preterm Infants: The Budesonide in Babies (BiB) Randomized Clinical Trial](https://jamanetwork.com/journals/jama/fullarticle/2839355)
- [Blank et al. Face mask versus nasal mask device use for initial resuscitation in extremely and very preterm infants (FONDUE): an open-label, single-centre, randomised, controlled trial](https://www.thelancet.com/journals/lanchi/article/PIIS2352-4642(25)00193-2/abstract)
- [Carlo et al. Extended Caffeine for Apnea in Moderately Preterm Infants: The MoCHA Randomized Clinical Trial](https://jamanetwork.com/journals/jama/fullarticle/2833418)
- [Eichenwald et al. Intermittent hypoxia and caffeine in infants born preterm: the ICAF Randomized Clinical Trial](https://fn.bmj.com/content/early/2025/11/24/archdischild-2025-329230)
- [Faix et al. Whole-Body Hypothermia for Neonatal Encephalopathy in Preterm Infants 33 to 35 Weeks’ Gestation](https://jamanetwork.com/journals/jamapediatrics/fullarticle/2830701)
- [Laughon et al. Expectant Management vs Medication for Patent Ductus Arteriosus in Preterm Infants: The PDA Randomized Clinical Trial](https://jamanetwork.com/journals/jama/article-abstract/2842696)
- [Oei et al. Targeted Oxygen for Initial Resuscitation of Preterm Infants: The TORPIDO 30/60 Randomized Clinical Trial](https://jamanetwork.com/journals/jama/article-abstract/2842699)
- [Ojha et al. Full exclusively enteral fluids from day 1 versus gradual feeding in preterm infants (FEED1): an open-label, parallel-group, multicentre, randomised, superiority trial](https://www.thelancet.com/journals/lanchi/article/PIIS2352-4642(25)00271-8/fulltext)

## 2024

### Finalists

- [Drysdale et al. Nirsevimab for Prevention of Hospitalizations Due to RSV in Infants (NEJM)](https://www.nejm.org/doi/full/10.1056/NEJMoa2309189)
- [Fairchild et al. Ventilatory Assistance Before Umbilical Cord Clamping in Extremely Preterm Infants: A Randomized Clinical Trial (JAMA Network Open)](https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2818953)

### Round of 8

- [Blakely et al. Effect of Early vs Late Inguinal Hernia Repair on Serious Adverse Event Rates in Preterm Infants (JAMA)](https://jamanetwork.com/journals/jama/fullarticle/2816629)
- [Drysdale et al. Nirsevimab for Prevention of Hospitalizations Due to RSV in Infants (NEJM)](https://www.nejm.org/doi/full/10.1056/NEJMoa2309189)
- [Eaton et al. STAT trial: stoma or intestinal anastomosis for necrotizing enterocolitis (Pediatric Surgery International)](https://link.springer.com/article/10.1007/s00383-024-05853-3)
- [Fairchild et al. Ventilatory Assistance Before Umbilical Cord Clamping in Extremely Preterm Infants (JAMA Network Open)](https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2818953)
- [Geraghty et al. Video versus Direct Laryngoscopy for Urgent Intubation of Newborn Infants (NEJM)](https://www.nejm.org/doi/full/10.1056/NEJMoa2402785)
- [Gupta et al. Trial of Selective Early Treatment of Patent Ductus Arteriosus with Ibuprofen (NEJM)](https://www.nejm.org/doi/full/10.1056/NEJMoa2305582)
- [Manley et al. Intratracheal Budesonide Mixed With Surfactant for Extremely Preterm Infants: The PLUSS Randomized Clinical Trial (JAMA)](https://jamanetwork.com/journals/jama/fullarticle/2826118)
- [Valentine et al. A cluster randomized trial of xylitol chewing gum for prevention of preterm birth: The PPaX trial (Med)](https://www.cell.com/med/fulltext/S2666-6340(24)00414-8)

## 2023 **Winner**

**Kidman et al.** [Higher versus lower nasal continuous positive airway pressure for extubation of extremely preterm infants in Australia (ÉCLAT): a multicentre, randomised, superiority trial](https://www.thelancet.com/journals/lanchi/article/PIIS2352-4642(23)00235-3/abstract), Lancet Child & Adolescent Health 2023; 7(12):844–851.

### Nominees

- [Hansen et al. Cerebral Oximetry Monitoring in Extremely Preterm Infants (NEJM 2023)](https://www.nejm.org/doi/full/10.1056/NEJMoa2207554)
- [Kampmann et al. Bivalent Prefusion F Vaccine in Pregnancy to Prevent RSV Illness in Infants (NEJM 2023)](https://www.nejm.org/doi/full/10.1056/NEJMoa2216480)
- [Katheria et al. Umbilical Cord Milking Versus Delayed Cord Clamping in Infants 28 to 32 Weeks (Pediatrics 2023)](https://publications.aap.org/pediatrics/article/152/6/e2023063113/194720/Umbilical-Cord-Milking-Versus-Delayed-Cord)
- [Kidman et al. ÉCLAT (Lancet Child & Adolescent Health 2023)](https://www.thelancet.com/journals/lanchi/article/PIIS2352-4642(23)00235-3/abstract)
- [Marshall et al. NeoCLEAR: infant position and timing of stylet removal to improve lumbar puncture success (Lancet Child & Adolescent Health 2023)](https://www.thelancet.com/journals/lanchi/article/PIIS2352-4642(22)00343-1/fulltext)
- [Moore et al. Two-year outcomes following a randomised platelet transfusion trial in preterm infants (ADC F&N 2023)](https://fn.bmj.com/content/108/5/452)
- [Salas et al. Early Human Milk Fortification in Infants Born Extremely Preterm (Pediatrics 2023)](https://publications.aap.org/pediatrics/article/152/3/e2023061603/193280/Early-Human-Milk-Fortification-in-Infants-Born)
- [Young et al. Eat, Sleep, Console Approach or Usual Care for Neonatal Opioid Withdrawal (NEJM 2023)](https://www.nejm.org/doi/full/10.1056/NEJMoa2214470)

## 2022 **Winner**

[2022 Article of the Year (PDF)](/documents/EBNEO.AOTY_1_03_24.pdf)

### Nominees

- [Bloomfield et al. Early Amino Acids in Extremely Preterm Infants and Neurodisability at 2 Years (NEJM 2022)](https://www.nejm.org/doi/full/10.1056/NEJMoa2204886)
- [Hammitt et al. Nirsevimab for Prevention of RSV in Healthy Late-Preterm and Term Infants (NEJM 2022)](https://www.nejm.org/doi/full/10.1056/NEJMoa2110275)
- [Hodgson et al. Nasal High-Flow Therapy during Neonatal Endotracheal Intubation (NEJM 2022)](https://www.nejm.org/doi/full/10.1056/NEJMoa2116735)
- [Hundscheid et al. Expectant Management or Early Ibuprofen for Patent Ductus Arteriosus (NEJM 2023)](https://www.nejm.org/doi/full/10.1056/NEJMoa2207418)
- [Gallup et al. Randomized trial of surfactant therapy via laryngeal mask airway versus brief tracheal intubation in neonates born preterm (J Pediatr 2023)](https://www.sciencedirect.com/science/article/abs/pii/S0022347622008915)
- [Watterberg et al. Hydrocortisone to Improve Survival without Bronchopulmonary Dysplasia (NEJM 2022)](https://www.nejm.org/doi/full/10.1056/NEJMoa2114897)
- [WHO ACTION Collaborators. Antenatal dexamethasone for late preterm birth (eClinicalMedicine 2022)](https://www.thelancet.com/journals/eclinm/article/PIIS2589-5370(22)00015-3/fulltext)
- [Wu et al. Trial of Erythropoietin for Hypoxic–Ischemic Encephalopathy in Newborns (NEJM 2022)](https://www.nejm.org/doi/full/10.1056/NEJMoa2119660)

## 2021 **Winner**

[2021 Article of the Year (PDF)](/documents/EBNEO.AOTY21.12.15.pdf)`, { help: 'Start each year with a heading, for example “## 2026”. Bold text in a year heading, like “## 2026 **Winner**”, becomes a coloured label.' }),
  ] },
  { key: 'authors', label: 'For authors', path: '/authors/', fields: [
    line('heading', 'Main heading', 'For Authors'),
    line('subheading', 'Line under the heading', 'Contribute a commentary and help clinicians act on new evidence.', optional),
    line('boxHeading', 'Box heading', 'Write an EBNEO Commentary'),
    text('body', 'Box text', `Commentaries follow a concise, structured format: the clinical question, a summary of the study, a critical appraisal of its methods and validity, and the implications for neonatal practice. New and trainee authors are welcome and paired with an editor.

1. Email Clyde Wright to confirm the article hasn't already been claimed.
2. Submit the structured review through the Acta Paediatrica manuscript system.
3. Section-editor review, then peer review.
4. On acceptance, the structured abstract is published here; the full commentary carries its DOI.`),
  ] },
  { key: 'author-instructions', label: 'Author instructions', path: '/author-instructions/', fields: [
    line('heading', 'Main heading', 'Author Instructions'),
    text('body', 'Instructions', `## EBNEO background

Members of the International Society for Evidence-based Neonatology share a vision that all neonatal care should be firmly built on the best available evidence. The vision includes as short a passage from research-based knowledge to implementation in neonatal care (translation), thereby improving survival, decreasing morbidities, and promoting long-lasting health for newborn infants.

The overall goals are:

- to provide an international forum to communicate and support evidence-based medicine for neonatal care in a global context;
- to provide an interactive forum for the critical evaluation of the literature;
- to provide neonatal care-givers with the best available knowledge by increasing the dissemination of evidence-based neonatology;
- to facilitate research projects on diagnostic procedures and interventions for important clinical outcomes.

## EBNEO commentaries

In keeping with our goals, in collaboration with and supported by [Acta Paediatrica](http://onlinelibrary.wiley.com/journal/10.1111/(ISSN)1651-2227), EBNEO publishes monthly, concise, user-friendly, and peer-reviewed summaries of the best original articles related to the clinical care of neonates. These summaries provide readers with a structured abstract of the primary literature, along with a brief commentary focusing on the clinical implications of the study reviewed. The commentary is published in Acta Paediatrica, while the structured abstract is available here on EBNEO.org.

EBNEO welcomes submissions of summaries of relevant clinical articles formatted as described below. The submission should include a cover letter with a brief description of why the article was chosen, as well as a list of authors and their contributions. Submissions follow the standardized format presented below and are reviewed by the section editor and sent for peer review.

## Contact EBNEO before submission

To be certain that a commentary on a specific research paper has not already been submitted, please email [Clyde Wright](mailto:clydejwright@mac.com) and confirm that a commentary would be considered before you start writing.

## How to submit

All submissions are processed through the electronic manuscript system at [Acta Paediatrica](https://wiley.atyponrex.com/journal/apa).

Please note that the electronic submission process includes some required steps that are not applicable to our workflow. For example, your submission will be halted unless you enter a “running title” and an “abstract”. Where suitable, please type *not applicable.*

## Title page

The document that you upload needs to include a title page with:

- names, titles, and affiliations of authors;
- name and contact information for the corresponding author;
- funding (if any);
- conflicts of interest (if any).

[Download the MS Word template](/documents/template.dot)

## Review format

EBNEO reviews follow a specific format with the headings below: a structured abstract followed by the author’s commentary. The commentary is limited to **500 words and 9 references**. Please note that only the commentary may include references.

The full review is published on this website (ebneo.org); the commentary is also published in Acta Paediatrica with its own citable DOI.

**References.** Number the references consecutively in the order in which they are first mentioned in the text. Identify references by Arabic numerals (in parentheses). Observe the punctuation carefully. When there are more than six authors, list the first six and add “et al.” Examples:

- *Kühl C, Andersen GE, Hertel J, Mölsted-Pedersen L. Metabolic events in infants of diabetic mothers during the first 24 hours after birth. Acta Paediatr 1982; 71:19-25.*
- *Stevenson DK, Fanaroff AA, Maisels MJ, Young BW, Wong RJ, Vreman HJ, et al. Prediction of hyperbilirubinemia in near-term and term infants. Pediatrics 2001; 108:31–9.*

## Review headings

Structure the write-up using the following headings:

### Title of write-up

### Manuscript citation

Please use this format: *Manley BJ, Owen LS, Doyle LW, Andersen CC, Cartwright DW, Pritchard MA, Donath SM, Davis PG. High-Flow Nasal Cannulae in Very Preterm Infants after Extubation. N Engl J Med 2013; 369:1425-33. PMID 24106935.*

### Reviewed by

Name · Title · Institution · Email

### Type of investigation

Choose one: prevention, treatment, diagnosis, prognosis, etiology, quality improvement or continuing medical education, economics of healthcare or interventions, clinical prediction guides, differential diagnosis, or systematic review.

### Question

The question asked in the study, please state in the form of PICOT if appropriate (especially for an RCT).

### Methods

- Design
- Allocation (see the [ACP glossary](https://acpjc.acponline.org/shared/glossary.htm))
- Blinding (see the ACP glossary)
- Follow-up period
- Setting
- Patients, also include inclusion/exclusion criteria
- Intervention
- Outcomes
- Primary outcome
- Secondary outcomes
- Analysis and sample size
- Patient follow-up: % included in analysis

### Main results

Consider including demographics and details of interest to the reader. Main results may be presented as a table.

### Conclusion

### Commentary

Limited to 500 words.

### References

Only for the Commentary section and limited to 9. Number them consecutively in the order first mentioned; identify by Arabic numerals in parentheses; when there are more than six authors, list the first six and add “et al.”

[Download the MS Word template](/documents/template.dot)`),
  ] },
  { key: 'contact', label: 'Contact', path: '/contact/', note: 'Messages sent with the form do not appear in Studio.', fields: [
    line('heading', 'Main heading', 'Contact'),
    line('subheading', 'Line under the heading', "Questions, partnerships, or press, we'd love to hear from you.", optional),
    line('boxHeading', 'Box heading', 'Stay connected'),
    text('society', 'Text above the social links', 'EBNEO is a registered non-profit organisation in Sweden.\nOrg. number: **802493-2538**'),
    text('newsletter', 'Text below the social links', 'Subscribe to the newsletter for new commentaries and voting announcements.', optional),
  ] },
  { key: 'shared', label: 'Shared text', path: '/', note: 'This text appears on more than one page.', fields: [
    line('badge', 'Label above the heading (Home, About, Team)', 'International Society · Founded 2015', optional),
    line('goalsHeading', 'Goals: heading (Home, About)', 'Our monthly goals'),
    items('goals', 'Goals (Home, About)', `Provide an international forum to communicate and support evidence-based medicine for neonatal care in a global context.
Provide an interactive forum for the critical evaluation of the literature.
Give neonatal care-givers the best available knowledge by widening the dissemination of evidence-based neonatology.
Facilitate research on diagnostic procedures and interventions for important clinical outcomes.`),
    text('footer', 'Bottom of every page: about EBNEO', "The International Society for Evidence-Based Neonatology, shortening the path from research to the newborn's bedside."),
    text('society', 'Bottom of every page: the society', 'Registered non-profit in Sweden.\nOrg. number 802493-2538.'),
    line('tagline', 'Bottom of every page: last line', 'Neonatal care, firmly based on the best available evidence.', optional),
  ] },
];
