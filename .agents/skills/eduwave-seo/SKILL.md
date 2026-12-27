---
name: eduwave-seo
description: Audit and improve Eduwave Academy's public search visibility. Use for Eduwave SEO, GEO, sitemaps, indexing, sample-paper landing pages, structured data, or organic search traffic.
---

# Eduwave SEO

This Codex adaptation of [geo-seo-claude](https://github.com/zubair-trabzada/geo-seo-claude) covers technical SEO, content, structured data, and crawler access. Use Codex shell and web tools. The upstream installer, slash commands, Claude agents, and weighted GEO score are specific to the upstream workflow.

1. Establish the live baseline with `python .agents/skills/eduwave-seo/scripts/audit.py --url https://eduwaveacademy.in`. The audit uses read-only GET requests, capped sitemap sampling, and Python's standard library.
2. Inspect the public homepage, the worksheet catalog and its build output. Review whether students can find and use the answer they came for without running JavaScript. Check the class, subject, paper number and download against the public catalog. Keep guardian data, protected material and service endpoints outside public pages.
3. Prioritize crawlable links, distinct canonical pages, useful copy and working PDFs. Check structured data against visible page content. Review crawler policy separately from indexing and AI citations. [Google Search Central](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) and [OpenAI's crawler documentation](https://developers.openai.com/api/docs/bots) describe the search and training controls.
4. Run `npm run build` and `python .agents/skills/eduwave-seo/scripts/audit.py --dist dist`. Review the findings and run the project's release and browser checks. Repeat the audit against production after an authorized release.
5. When Search Console data is available, record clicks, impressions, click-through rate and indexed pages. Compare equivalent date windows and track class and subject pages separately. File checks show technical readiness. Search Console and approved analytics provide evidence of indexing and visits.
