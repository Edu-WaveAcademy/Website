# Eduwave subject search baseline

## Google snapshot on 28 December 2026

The live site was serving revision `1ee4e0f`. I searched Google Web on desktop with English and India parameters and personalization disabled in the request. Google reported Bengaluru, Karnataka as the search location. I counted organic result cards on the first page and excluded the AI Overview, related searches, and duplicate links inside cards. Eduwave did not appear on the first page for the nine queries below. Results can vary by location, device, and time.

| Query | Eduwave landing page | Examples from the leading results |
| --- | --- | --- |
| science class 10 sample papers | `/sample-papers/class-10/science/` | CBSE Academic's 2026–27 paper, SelfStudys, CBSE Academic's 2025–26 paper, CBSE's question paper index, Vedantu |
| class 10 maths standard sample papers | `/sample-papers/class-10/mathematics/` | CBSE Academic, cbse.online, SelfStudys, CBSE, Save My Exams |
| class 10 social science sample papers | `/sample-papers/class-10/social-science/` | CBSE Academic, SelfStudys, cbse.online, Karnataka's education board |
| class 10 english language and literature sample papers | `/sample-papers/class-10/english/` | CBSE Academic, SelfStudys, CBSE, cbse.online |
| class 10 english communicative sample papers | `/sample-papers/class-10/english-communication/` | CBSE Academic, CBSE, Save My Exams |
| class 10 hindi a sample papers | `/sample-papers/class-10/hindi/` | CBSE Academic, SelfStudys, CBSE, cbse.online, AskAide |
| class 10 hindi b sample papers | `/sample-papers/class-10/hindi-b/` | CBSE Academic, CBSE, SelfStudys, Competishun |
| class 12 business studies sample papers | `/sample-papers/class-12/business-studies/` | CBSE Academic, SUPERCOP, SelfStudys |
| class 12 english core sample papers | `/sample-papers/class-12/english/` | CBSE Academic, SelfStudys, CBSE, SUPERCOP |

## Findings and changes

- Search Console read the sitemap successfully and discovered 12 URLs. The Science URL was **Discovered – currently not indexed**, with no last crawl shown. Google’s separate live test reported that the URL was available and could be indexed. The site-wide Page indexing report was still processing. Only Science was individually inspected.
- The Science results surfaced official papers by year and subject, a separate marking scheme on CBSE’s index, and resources with solutions, exam duration, marks, or section breakdowns. The other subject results showed similar intent, especially exact course variants and solutions. [CBSE Class 10 index](https://cbseacademic.nic.in/SQP_CLASSX_2026-27.html) · [CBSE Class 12 index](https://cbseacademic.nic.in/SQP_CLASSXII_2026-27.html) · [SelfStudys Science](https://www.selfstudys.com/books/cbse-sample-paper/english/10th/science/25090) · [Vedantu Science](https://www.vedantu.com/previous-year-question-paper/cbse-science-question-paper-class-10)
- Eduwave already had solutions inside **all 18 public PDFs**. The old landing pages described them only as free papers. The local update surfaces solutions in titles and descriptions, adds the verified question count, time, marks and coverage, and gives the starting PDF page for each solution section. For Science, Paper 1 starts solutions on PDF page 10 and Paper 2 on PDF page 11. Both papers have 39 questions, 80 marks and a 3-hour limit.
- The official CBSE references sit separately from Eduwave’s downloads so a reader can find the board’s own benchmark and marking schemes. Verify the reference year and recheck counts and solution page numbers whenever the linked source PDFs change.

## Follow-up

Check Search Console coverage and repeat the same Google queries when the pages become visible. Record the date, location, device, organic position or first-page absence, and any relevant Search Console impressions and clicks. Review the top three to five actual results when a page is below position five. Use verified differences that help students prepare, such as complete solutions, clearer paper format, or relevant practice resources. Publication and indexing status need separate evidence before attributing a ranking change to the updated content.

## Live release on 28 December 2026

- GitHub Pages published revision `58e1a9c73c20e6b5bc09e62801c455dd52795480` after the source, browser, release, and container checks passed. [Deployment run](https://github.com/Edu-WaveAcademy/Website/actions/runs/52212880440)
- All nine public subject pages matched the tested package byte for byte, including titles, descriptions, paper format and solution locations. The Science page showed 39 questions and solution sections starting on PDF pages 10 and 11.
- Release smoke checked all published checksums. All 18 PDF hashes matched the approved originals. The live SEO audit checked 12 HTML pages and 18 PDF links with zero findings.
- The daily device-only ranking check remains active on the existing schedule. This release verifies what the site serves. Google indexing and ranking are measured separately at follow-up.
