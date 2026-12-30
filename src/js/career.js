const CONTACT_EMAIL = 'info@vemaro.de';

/**
 * Copy helper using Clipboard API with a DOM fallback for older browsers.
 */
async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.top = '-9999px';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(helper);
  if (!ok) {
    throw new Error('copy-failed');
  }
}

/**
 * Builds a pre-filled German mailto link using applicant voice ("du").
 */
function buildApplicationMailto(job) {
  const title = typeof job.title === 'string' && job.title.trim() ? job.title.trim() : 'Offene Stelle';
  const id = typeof job.id === 'string' && job.id.trim() ? job.id.trim() : '';
  const subject = `Bewerbung als ${title} – Vemaro`;
  const lines = [
    'Hallo Vemaro-Team,',
    '',
    id
      ? `hiermit bewerbe ich mich auf die Stelle „${title}“ (${id}).`
      : `hiermit bewerbe ich mich auf die Stelle „${title}“.`,
    '',
    'Meinen Lebenslauf findest du im Anhang.',
    '',
    'Kurz zu mir:',
    '- Name: ',
    '- Telefon: ',
    '- Mögliche Einsatztage / Verfügbarkeit: ',
    '- Gewünschte Beschäftigungsart (Minijob / Teilzeit / Werkstudent / Vollzeit): ',
    '',
    'Ich freue mich auf eure Rückmeldung.',
    '',
    'Viele Grüße',
  ];

  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function createChevronIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('job-chevron');

  const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  polyline.setAttribute('points', '6 9 12 15 18 9');
  svg.appendChild(polyline);
  return svg;
}

function createListSection(headingText, items) {
  if (!Array.isArray(items)) {
    return null;
  }
  const cleanItems = items
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());

  if (cleanItems.length === 0) {
    return null;
  }

  const section = createEl('div', 'job-detail-group');
  const heading = createEl('h4', 'job-detail-heading', headingText);
  const list = createEl('ul', 'job-detail-list');
  cleanItems.forEach((item) => {
    list.appendChild(createEl('li', '', item));
  });
  section.append(heading, list);
  return section;
}

function wireCopyButtons(root, feedbackEl) {
  let resetTimer = null;

  root.querySelectorAll('[data-copy-email]').forEach((btn) => {
    if (btn.dataset.copyBound === 'true') {
      return;
    }
    btn.dataset.copyBound = 'true';
    const originalLabel = btn.textContent.trim();

    btn.addEventListener('click', async () => {
      const email = btn.dataset.copyEmail || CONTACT_EMAIL;
      try {
        await copyText(email);
        btn.textContent = 'E-Mail kopiert';
        if (feedbackEl) {
          feedbackEl.textContent = `Adresse ${email} wurde in die Zwischenablage kopiert.`;
        }
      } catch {
        if (feedbackEl) {
          feedbackEl.textContent = `Kopieren nicht möglich. Bitte nutze direkt ${email}.`;
        }
      }

      if (resetTimer) {
        window.clearTimeout(resetTimer);
      }
      resetTimer = window.setTimeout(() => {
        btn.textContent = originalLabel;
      }, 2800);
    });
  });
}

function buildJobCard(job, index, copyFeedbackEl) {
  const safeSlug = String(job.id || `stelle-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-');
  const panelId = `job-panel-${safeSlug}-${index}`;
  const title = typeof job.title === 'string' && job.title.trim() ? job.title.trim() : 'Offene Stelle';

  const article = createEl('article', 'job-card');
  if (job.id) {
    article.dataset.jobId = String(job.id);
  }

  const heading = createEl('h3', 'job-card-heading');
  const trigger = createEl('button', 'job-trigger');
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', panelId);

  const headerText = createEl('span', 'job-trigger-content');
  headerText.appendChild(createEl('span', 'job-title', title));

  const metaParts = [];
  if (typeof job.location === 'string' && job.location.trim()) {
    metaParts.push(job.location.trim());
  }
  if (typeof job.workdays === 'string' && job.workdays.trim()) {
    metaParts.push(job.workdays.trim());
  }
  if (typeof job.startDate === 'string' && job.startDate.trim()) {
    metaParts.push(`Start: ${job.startDate.trim()}`);
  }
  if (metaParts.length > 0) {
    headerText.appendChild(createEl('span', 'job-meta', metaParts.join(' · ')));
  }

  if (Array.isArray(job.employmentTypes) && job.employmentTypes.length > 0) {
    const badges = createEl('span', 'job-badges');
    job.employmentTypes
      .filter((t) => typeof t === 'string' && t.trim())
      .forEach((type) => {
        badges.appendChild(createEl('span', 'job-badge', type.trim()));
      });
    if (badges.childElementCount > 0) {
      headerText.appendChild(badges);
    }
  }

  trigger.append(headerText, createChevronIcon());
  heading.appendChild(trigger);

  const panel = createEl('div', 'job-panel');
  panel.id = panelId;
  panel.hidden = true;

  if (typeof job.description === 'string' && job.description.trim()) {
    panel.appendChild(createEl('p', 'job-description', job.description.trim()));
  }

  const detailsGrid = createEl('div', 'job-details-grid');
  const tasksEl = createListSection('Deine Aufgaben', job.tasks);
  const reqEl = createListSection('Das bringst du mit', job.requirements);
  const benefitsEl = createListSection('Das bieten wir dir', job.benefits);

  [tasksEl, reqEl, benefitsEl].forEach((section) => {
    if (section) {
      detailsGrid.appendChild(section);
    }
  });
  if (detailsGrid.childElementCount > 0) {
    panel.appendChild(detailsGrid);
  }

  const applyBox = createEl('div', 'job-apply-bar');
  const applyHint = createEl('p', 'job-apply-hint');
  applyHint.append(
    document.createTextNode('Bewirb dich direkt per E-Mail an '),
    (() => {
      const mailLink = createEl('a', 'text-link', CONTACT_EMAIL);
      mailLink.href = `mailto:${CONTACT_EMAIL}`;
      return mailLink;
    })(),
    document.createTextNode(' und hänge deinen Lebenslauf an.')
  );

  const actions = createEl('div', 'job-apply-actions');
  const mailtoBtn = createEl('a', 'btn btn-primary', 'Per E-Mail bewerben');
  mailtoBtn.href = buildApplicationMailto(job);

  const copyBtn = createEl('button', 'btn btn-secondary', 'E-Mail kopieren');
  copyBtn.type = 'button';
  copyBtn.dataset.copyEmail = CONTACT_EMAIL;

  actions.append(mailtoBtn, copyBtn);
  applyBox.append(applyHint, actions);
  panel.appendChild(applyBox);

  trigger.addEventListener('click', () => {
    const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
    const nextState = !isExpanded;
    trigger.setAttribute('aria-expanded', String(nextState));
    panel.hidden = !nextState;
    article.classList.toggle('is-open', nextState);
  });

  article.append(heading, panel);
  wireCopyButtons(article, copyFeedbackEl);
  return article;
}

/**
 * Career page controller: email copy interaction and XSS-safe jobs.php feed.
 */
export function initCareerPage() {
  const copyFeedbackEl = document.getElementById('copyEmailFeedback');
  const jobsStatusEl = document.getElementById('jobsStatus');
  const jobsListEl = document.getElementById('jobsList');

  wireCopyButtons(document, copyFeedbackEl);

  if (!jobsListEl) {
    return;
  }

  const setStatus = (message, state = 'info') => {
    if (!jobsStatusEl) {
      return;
    }
    jobsStatusEl.textContent = message;
    jobsStatusEl.dataset.state = state;
  };

  const renderFallbackContact = (headingText, bodyText) => {
    jobsListEl.replaceChildren();
    const box = createEl('div', 'jobs-empty');
    box.appendChild(createEl('h3', '', headingText));
    box.appendChild(createEl('p', '', bodyText));

    const actions = createEl('div', 'jobs-empty-actions');
    const mailLink = createEl('a', 'btn btn-primary', 'E-Mail an info@vemaro.de');
    mailLink.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Initiativbewerbung – Vemaro')}`;

    const phoneLink = createEl('a', 'btn btn-secondary', 'Anrufen: 0152 18410723');
    phoneLink.href = 'tel:+4915218410723';

    actions.append(mailLink, phoneLink);
    box.appendChild(actions);
    jobsListEl.appendChild(box);
  };

  const loadJobs = async () => {
    setStatus('Stellenangebote werden geladen…', 'loading');

    try {
      const response = await fetch('jobs.php', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const jobs = await response.json();
      if (!Array.isArray(jobs)) {
        throw new Error('Invalid jobs payload');
      }

      jobsListEl.replaceChildren();

      if (jobs.length === 0) {
        setStatus('Aktuell sind keine Stellen ausgeschrieben.', 'empty');
        renderFallbackContact(
          'Gerade keine konkrete Stelle ausgeschrieben',
          'Du kannst dich trotzdem jederzeit initiativ per E-Mail mit deinem Lebenslauf bei uns melden.'
        );
        return;
      }

      const countLabel =
        jobs.length === 1
          ? '1 offene Stelle in Bremen und Umgebung'
          : `${jobs.length} offene Stellen in Bremen und Umgebung`;
      setStatus(countLabel, 'ready');

      const fragment = document.createDocumentFragment();
      jobs.forEach((job, index) => {
        if (job && typeof job === 'object') {
          fragment.appendChild(buildJobCard(job, index, copyFeedbackEl));
        }
      });
      jobsListEl.appendChild(fragment);
    } catch {
      setStatus('Die Stellenangebote konnten gerade nicht geladen werden.', 'error');
      renderFallbackContact(
        'Stellenangebote momentan nicht erreichbar',
        'Du erreichst uns für Bewerbungen und Rückfragen jederzeit direkt per E-Mail an info@vemaro.de oder telefonisch unter 0152 18410723.'
      );
    }
  };

  loadJobs();
}
