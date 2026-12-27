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
  10: 'Find free Class 10 sample paper PDFs for Mathematics, Science, Social Science, English and Hindi. Choose your subject and practise with two printable papers.',
  12: 'Download free Class 12 English Core and Business Studies sample paper PDFs. Each subject has two printable papers for exam practice.',
};

function homepageClassLinks() {
  const links = [...publicGrades()].map(grade =>
    `<li><a href="${classPath(grade)}">Browse all Class ${grade} subjects</a></li>`);
  return `<ul class="paper-subject-links">
              ${links.join('\n              ')}
            </ul>`;
}

function renderPage({ title, description, route, crumbs, content, stylesheet }) {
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
    <script type="application/ld+json">${JSON.stringify(breadcrumb).replaceAll('<', '\\u003c')}</script>
  </head>
  <body class="practice-site">
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <header class="practice-header" id="top">
      <a class="practice-brand" href="/" aria-label="Eduwave Academy home">
        <span class="practice-brand-mark" aria-hidden="true">e</span>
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
      <p><a href="mailto:studywitheduwaveacademy@gmail.com">Contact the academy</a></p>
      <a href="#top">Back to top <span aria-hidden="true">&uarr;</span></a>
    </footer>
  </body>
</html>
`;
}

function writeSearchPages(out, stylesheet) {
  const subjects = publicSubjects();
  const routes = ['/'];
  const homeCrumb = ['Home', '/'];
  function writePage(page) {
    const folder = path.join(out, page.route.slice(1));
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'index.html'), renderPage({ ...page, stylesheet }));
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
      const paperNumbers = papers.map(paper => paper.number).join(' and ');
      const downloads = papers.map(({ file, number }) =>
        `<a href="/${file}" download>Download Paper ${number} (PDF)</a>`).join('\n        ');
      const tip = practiceTips[`${grade}/${key}`];
      if (!tip) throw new Error(`Missing revision guidance for Class ${grade} ${name}`);
      writePage({
        title: `Class ${grade} ${name} Sample Papers`,
        description: `Download Class ${grade} ${name} sample papers ${paperNumbers} as free printable PDFs. Use them to practise before your exams.`,
        route, crumbs: [homeCrumb, gradeCrumb, [name, route]],
        content: `<h2>Free PDF downloads</h2>
      <div class="worksheet-results">
        ${downloads}
      </div>
      <h2>How to use these papers</h2>
      <p>${escapeHtml(tip)}</p>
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
