const fs = require('node:fs');
const path = require('node:path');
const { publicSubjects } = require('../src/features/worksheets/catalog.cjs');

const origin = 'https://eduwaveacademy.in';
const academy = 'Eduwave Academy';
const classPath = grade => `/sample-papers/class-${grade}/`;
const subjectPath = ({ grade, key }) => `${classPath(grade)}${key}/`;
const publicGrades = () => new Set(publicSubjects().map(({ grade }) => grade));
const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const practiceTips = {
  '10/english': 'For reading questions, underline the words in the passage that support your answer. For literature responses, connect each point to a particular moment or line in the text.',
  '10/english-communication': 'When you revise a writing response, check who will read it, why you are writing, and whether the tone and format fit the task.',
  '10/hindi': 'For comprehension answers, find the relevant sentence in the passage first, then explain its meaning in your own words. Reread longer answers for spelling and sentence structure.',
  '10/hindi-b': 'For a short writing task, jot down the main points, choose the appropriate register, and check that you answered each part of the prompt.',
  '10/mathematics': 'Write the formula or reasoning before substituting values. When checking your work, note whether each mark lost came from a concept gap, a calculation error, or a missing step.',
  '10/science': 'Use units in numerical answers and label diagrams clearly. For an explanation, state the observation first, then use the relevant principle to explain it.',
  '10/social-science': 'Turn each long-answer question into a short outline. Use a distinct fact or example for each point and check that your answer matches the command word.',
  '12/business-studies': 'For a case study, name the business concept and point to the case detail that supports your choice. Use separate points when the question asks for multiple reasons.',
  '12/english': 'For a reading question, support your inference with a detail from the passage. For a writing task, leave time to check the format, tone, and coverage of the prompt.',
};

const classDescriptions = {
  10: 'Find free Class 10 sample papers with solutions for Mathematics, Science, Social Science, English and Hindi. Each subject has two printable PDFs.',
  12: 'Download free Class 12 English Core and Business Studies sample papers with solutions. Each subject has two printable PDFs.',
};

// Counts and PDF page numbers were checked against the public files in samples/.
const paperDetails = {
  '10/english': { questions: 11, solutionStarts: { 1: 11, 2: 12 }, coverage: 'Reading skills, grammar and creative writing, and literature' },
  '10/english-communication': { questions: 12, solutionStarts: { 1: 8, 4: 8 }, coverage: 'Reading skills, writing skills, grammar, and literature' },
  '10/hindi': { questions: 15, solutionStarts: { 1: 7, 2: 7 }, coverage: 'Unseen passages, grammar, textbook and Kritika questions, and creative writing' },
  '10/hindi-b': { questions: 16, solutionStarts: { 1: 7, 2: 7 }, coverage: 'Unseen passages, grammar, textbook and supplementary reader questions, and creative writing' },
  '10/mathematics': { questions: 38, solutionStarts: { 1: 9, 2: 8 }, coverage: 'Multiple-choice, assertion and reason, written, and case-study questions' },
  '10/science': { questions: 39, solutionStarts: { 1: 10, 2: 11 }, coverage: 'Biology, Chemistry, and Physics, each in its own section' },
  '10/social-science': { questions: 38, solutionStarts: { 1: 9, 2: 8 }, coverage: 'History, Geography, Political Science, and Economics, including map questions' },
  '12/business-studies': { questions: 34, solutionStarts: { 1: 8, 2: 6 }, coverage: 'Management and business finance, with case-based and written questions' },
  '12/english': { questions: 13, solutionStarts: { 1: 12, 2: 11 }, coverage: 'Reading skills, creative writing, and literature' },
};

const cbseReferences = {
  10: 'https://cbseacademic.nic.in/SQP_CLASSX_2026-27.html',
  12: 'https://cbseacademic.nic.in/SQP_CLASSXII_2026-27.html',
};

function homepageClassLinks() {
  const links = [...publicGrades()].map(grade =>
    `<li><a href="${classPath(grade)}">Browse all Class ${grade} subjects</a></li>`);
  return `<ul class="paper-subject-links">
              ${links.join('\n              ')}
            </ul>`;
}

function renderPage({ title, description, route, crumbs, content, stylesheet, contactScript }) {
  const canonical = origin + route;
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, href], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: origin + href,
    })),
  };
  const crumbLinks = crumbs.map(([name, href]) => href === route
    ? `<li aria-current="page">${escapeHtml(name)}</li>`
    : `<li><a href="${href}">${escapeHtml(name)}</a></li>`).join('\n          ');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#17352c">
    <title>${escapeHtml(title)} | ${academy}</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${academy}">
    <meta property="og:title" content="${escapeHtml(title)} | ${academy}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${canonical}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@600;700;800&amp;family=Source+Sans+3:wght@400;500;600;700;800&amp;display=swap">
    <link rel="stylesheet" href="/${stylesheet}">
    <script src="/${contactScript}" defer></script>
    <script type="application/ld+json">${JSON.stringify(breadcrumb).replaceAll('<', '\\u003c')}</script>
  </head>
  <body class="practice-site">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <header class="practice-header" id="top">
      <a class="practice-brand" href="/" aria-label="Eduwave Academy home">
        <img class="practice-brand-mark" src="/favicon.svg" alt="" width="42" height="42">
        <span><strong>eduwave</strong><small>academy</small></span>
      </a>
      <nav class="practice-nav" aria-label="Main navigation">
        <a href="/#abacus">Abacus</a>
        <a href="/#learning">Learning</a>
        <a href="/#worksheets">Worksheets</a>
      </nav>
    </header>
    <main id="main-content" class="activity-library sample-paper-page">
      <nav aria-label="Breadcrumb">
        <ol class="paper-subject-links">
          ${crumbLinks}
        </ol>
      </nav>
      <h1>${escapeHtml(title)}</h1>
      <p class="worksheet-intro">${escapeHtml(description)}</p>
      ${content}
    </main>
    <footer class="practice-footer">
      <p class="practice-footer-links">
        <a href="mailto:studywitheduwaveacademy@gmail.com" data-contact-academy>Contact the academy</a>
        <a href="https://www.instagram.com/eduwave_academy/">@eduwave_academy on Instagram</a>
      </p>
      <a href="#top">Back to top <span aria-hidden="true">&uarr;</span></a>
    </footer>
  </body>
</html>
`;
}

function writeSearchPages(out, stylesheet, contactScript) {
  const subjects = publicSubjects();
  const routes = ['/'];
  const homeCrumb = ['Home', '/'];
  function writePage(page) {
    const folder = path.join(out, page.route.slice(1));
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'index.html'), renderPage({ ...page, stylesheet, contactScript }));
    routes.push(page.route);
  }

  for (const grade of publicGrades()) {
    const gradeSubjects = subjects.filter(subject => subject.grade === grade);
    const gradeRoute = classPath(grade);
    const gradeCrumb = [`Class ${grade} sample papers`, gradeRoute];
    const subjectLinks = gradeSubjects.map(subject =>
      `<li><a href="${subjectPath(subject)}">${escapeHtml(subject.name)}</a></li>`).join('\n        ');
    const otherGrade = grade === '10' ? '12' : '10';
    writePage({
      title: `Class ${grade} Sample Papers`, description: classDescriptions[grade],
      route: gradeRoute, crumbs: [homeCrumb, gradeCrumb],
      content: `<h2>Choose a subject</h2>
      <ul class="paper-subject-links">
        ${subjectLinks}
      </ul>
      <p><a href="${classPath(otherGrade)}">Class ${otherGrade} sample papers</a></p>`,
    });

    for (const subject of gradeSubjects) {
      const { key, name, papers } = subject;
      const route = subjectPath(subject);
      const subjectKey = `${grade}/${key}`;
      const tip = practiceTips[subjectKey];
      const details = paperDetails[subjectKey];
      if (!tip || !details) throw new Error(`Missing paper information for Class ${grade} ${name}`);
      const downloads = papers.map(({ file, number }) => {
        const solutionStart = details.solutionStarts[number];
        if (!solutionStart) throw new Error(`Missing solutions page for ${file}`);
        return `<div class="sample-paper-download">
          <a href="/${file}" download>Download Paper ${number} (PDF)</a>
          <small>Solution section from PDF page ${solutionStart}</small>
        </div>`;
      }).join('\n        ');
      writePage({
        title: `Class ${grade} ${name} Sample Papers with Solutions`,
        description: `Download two free Class ${grade} ${name} sample paper PDFs with solutions. Each paper has ${details.questions} questions for a 3-hour practice exam.`,
        route, crumbs: [homeCrumb, gradeCrumb, [name, route]],
        content: `<h2>Free PDF downloads</h2>
      <div class="worksheet-results">
        ${downloads}
      </div>
      <h2>Paper format</h2>
      <p>Each paper has ${details.questions} questions and is worth 80 marks. Allow 3 hours.</p>
      <p>${escapeHtml(details.coverage)}.</p>
      <h2>How to practise</h2>
      <p>Try the questions first, then use the solutions in the same PDF to check your work.</p>
      <p>${escapeHtml(tip)}</p>
      <p>For the board’s own benchmark paper, see the <a href="${cbseReferences[grade]}">official CBSE Class ${grade} sample papers and marking schemes</a>.</p>
      <p><a href="${gradeRoute}">Browse all Class ${grade} subjects</a></p>`,
      });
    }
  }

  const urls = routes.map(route => `  <url><loc>${origin}${route}</loc></url>`).join('\n');
  fs.writeFileSync(path.join(out, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nDisallow:\n\nSitemap: ${origin}/sitemap.xml\n`);
}

module.exports = { homepageClassLinks, writeSearchPages };
