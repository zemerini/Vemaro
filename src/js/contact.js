const ALLOWED_SERVICES = new Set([
  'kassenkraefte',
  'warenverraeumung',
  'lagerhelfer',
  'reinigungskraefte',
  'sonstiges',
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Contact inquiry form: CSRF bootstrap, query preselection, accessible
 * inline validation, async submission with native non-JS fallback intact.
 */
export function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) {
    return;
  }

  const csrfInput = document.getElementById('contactCsrfToken');
  const tsInput = document.getElementById('contactFormTs');
  const feedbackEl = document.getElementById('contactFeedback');
  const submitBtn = form.querySelector('button[type="submit"]');
  const defaultBtnLabel = submitBtn ? submitBtn.textContent.trim() : 'Anfrage absenden';

  const fields = {
    name: document.getElementById('contactName'),
    email: document.getElementById('contactEmail'),
    phone: document.getElementById('contactPhone'),
    service: document.getElementById('contactService'),
    message: document.getElementById('contactMessage'),
    privacyConsent: document.getElementById('privacyConsent'),
  };

  let isSubmitting = false;
  let isDirty = false;
  const touched = new Set();

  const updateTimestamp = () => {
    if (tsInput) {
      tsInput.value = String(Math.floor(Date.now() / 1000));
    }
  };

  const preselectServiceFromUrl = () => {
    const params = new URLSearchParams(window.location.search);
    const serviceParam = params.get('service');
    if (serviceParam && ALLOWED_SERVICES.has(serviceParam) && fields.service) {
      fields.service.value = serviceParam;
    }

    if (params.get('status') === 'error') {
      setFeedback(
        'Ihre Anfrage konnte leider nicht gesendet werden. Bitte prüfen Sie Ihre Angaben oder kontaktieren Sie uns direkt unter info@vemaro.de bzw. 0152 18410723.',
        'error'
      );
    }
  };

  const fetchCsrfToken = async () => {
    if (!csrfInput) {
      return '';
    }
    try {
      const response = await fetch('handler/csrf-token.php?form=contact', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) {
        return '';
      }
      const data = await response.json();
      if (data && typeof data.token === 'string' && data.token.length > 0) {
        csrfInput.value = data.token;
        return data.token;
      }
    } catch {
      // If offline or blocked, user still gets a clear error message on submit.
    }
    return '';
  };

  const setFeedback = (message, type = 'info') => {
    if (!feedbackEl) {
      return;
    }
    feedbackEl.textContent = message;
    feedbackEl.dataset.state = message ? type : '';
    feedbackEl.hidden = !message;
  };

  const getErrorElement = (fieldKey) => {
    return document.getElementById(`${fieldKey}-error`);
  };

  const setFieldError = (fieldKey, errorMessage) => {
    const input = fields[fieldKey];
    const errorEl = getErrorElement(fieldKey);
    if (!input) {
      return;
    }

    const describedByIds = new Set(
      (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
    );

    if (errorMessage) {
      input.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = errorMessage;
        errorEl.hidden = false;
        describedByIds.add(errorEl.id);
      }
    } else {
      input.removeAttribute('aria-invalid');
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
        describedByIds.delete(errorEl.id);
      }
    }

    if (describedByIds.size > 0) {
      input.setAttribute('aria-describedby', Array.from(describedByIds).join(' '));
    } else {
      input.removeAttribute('aria-describedby');
    }
  };

  const validateField = (fieldKey) => {
    const input = fields[fieldKey];
    if (!input) {
      return '';
    }

    const value = typeof input.value === 'string' ? input.value.trim() : '';

    switch (fieldKey) {
      case 'name':
        if (!value) return 'Bitte geben Sie Ihren Namen an.';
        if (value.length < 2) return 'Bitte geben Sie mindestens 2 Zeichen für Ihren Namen an.';
        if (value.length > 120) return 'Bitte kürzen Sie den Namen auf maximal 120 Zeichen.';
        return '';
      case 'email':
        if (!value) return 'Bitte geben Sie Ihre E-Mail-Adresse an.';
        if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
          return 'Bitte geben Sie eine gültige E-Mail-Adresse an (z.\u00a0B. name@unternehmen.de).';
        }
        return '';
      case 'phone':
        if (value.length > 40) {
          return 'Bitte geben Sie maximal 40 Zeichen für die Telefonnummer an.';
        }
        return '';
      case 'service':
        if (value && !ALLOWED_SERVICES.has(value)) {
          return 'Bitte wählen Sie eine gültige Leistung aus der Liste.';
        }
        return '';
      case 'message':
        if (!value) return 'Bitte schildern Sie kurz Ihren Bedarf.';
        if (value.length < 10) return 'Bitte beschreiben Sie Ihr Anliegen in mindestens 10 Zeichen.';
        if (value.length > 5000) {
          return 'Ihre Nachricht darf maximal 5.000 Zeichen lang sein.';
        }
        return '';
      case 'privacyConsent':
        if (!input.checked) {
          return 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben gemäß Datenschutzerklärung zu.';
        }
        return '';
      default:
        return '';
    }
  };

  const validateAll = () => {
    let firstInvalidField = null;
    let hasError = false;

    Object.keys(fields).forEach((key) => {
      touched.add(key);
      const errorMessage = validateField(key);
      setFieldError(key, errorMessage);
      if (errorMessage && !hasError) {
        hasError = true;
        firstInvalidField = fields[key];
      }
    });

    if (firstInvalidField && typeof firstInvalidField.focus === 'function') {
      firstInvalidField.focus();
    }

    return !hasError;
  };

  const setLoadingState = (loading) => {
    isSubmitting = loading;
    if (!submitBtn) {
      return;
    }
    submitBtn.disabled = loading;
    submitBtn.setAttribute('aria-busy', loading ? 'true' : 'false');
    submitBtn.textContent = loading ? 'Anfrage wird gesendet…' : defaultBtnLabel;
  };

  Object.entries(fields).forEach(([key, input]) => {
    if (!input) {
      return;
    }
    const eventName = input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(eventName, () => {
      isDirty = true;
      if (touched.has(key)) {
        setFieldError(key, validateField(key));
      }
    });
    input.addEventListener('blur', () => {
      touched.add(key);
      setFieldError(key, validateField(key));
    });
  });

  window.addEventListener('beforeunload', (event) => {
    if (isDirty && !isSubmitting) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setFeedback('');

    if (!validateAll()) {
      setFeedback('Bitte prüfen Sie die markierten Felder und versuchen Sie es erneut.', 'error');
      return;
    }

    setLoadingState(true);

    if (csrfInput && !csrfInput.value) {
      await fetchCsrfToken();
    }

    if (tsInput && !tsInput.value) {
      updateTimestamp();
    }

    try {
      const formData = new FormData(form);
      const response = await fetch(form.getAttribute('action') || 'handler/process-contact.php', {
        method: 'POST',
        body: formData,
        headers: {
          Accept: 'application/json',
        },
        credentials: 'same-origin',
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (response.ok && payload && payload.success) {
        isDirty = false;
        window.location.assign('danke.html?type=kontakt');
        return;
      }

      if (payload && payload.errors && typeof payload.errors === 'object') {
        let firstErrorField = null;
        Object.entries(payload.errors).forEach(([key, msg]) => {
          if (key in fields && typeof msg === 'string') {
            setFieldError(key, msg);
            if (!firstErrorField) {
              firstErrorField = fields[key];
            }
          }
        });
        firstErrorField?.focus?.();
      }

      const errorMessage =
        (payload && typeof payload.message === 'string' && payload.message.trim()) ||
        'Ihre Anfrage konnte leider nicht übermittelt werden. Bitte versuchen Sie es erneut oder schreiben Sie direkt an info@vemaro.de.';

      setFeedback(errorMessage, 'error');
      await fetchCsrfToken();
    } catch {
      setFeedback(
        'Es besteht derzeit keine Verbindung zum Server. Bitte versuchen Sie es später erneut oder kontaktieren Sie uns direkt unter info@vemaro.de bzw. 0152 18410723.',
        'error'
      );
      await fetchCsrfToken();
    } finally {
      setLoadingState(false);
    }
  });

  preselectServiceFromUrl();
  updateTimestamp();
  fetchCsrfToken();
}
