(() => {
  'use strict';

  document.documentElement.classList.add('js-enhanced');

  const pushTrackingEvent = (eventName, params = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      page_path: window.location.pathname,
      ...params,
    });
  };

  /* ------------------------------------------------------------------
     1. Mobile Navigation Drawer
     ------------------------------------------------------------------ */
  const menuToggle = document.getElementById('mobileMenuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  if (menuToggle && mobileDrawer) {
    const closeDrawer = () => {
      mobileDrawer.classList.remove('is-open');
      menuToggle.setAttribute('aria-expanded', 'false');
    };

    menuToggle.addEventListener('click', () => {
      const expanded = menuToggle.getAttribute('aria-expanded') === 'true';
      menuToggle.setAttribute('aria-expanded', String(!expanded));
      mobileDrawer.classList.toggle('is-open', !expanded);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeDrawer);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mobileDrawer.classList.contains('is-open')) {
        closeDrawer();
        menuToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        mobileDrawer.classList.contains('is-open') &&
        !mobileDrawer.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        closeDrawer();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 820 && mobileDrawer.classList.contains('is-open')) {
        closeDrawer();
      }
    });
  }

  /* ------------------------------------------------------------------
     2. Hero Campaign Preview Tabs
     ------------------------------------------------------------------ */
  const tabButtons = document.querySelectorAll('[data-preview-tab]');
  const tabPanes = document.querySelectorAll('[data-preview-pane]');

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-preview-tab');
      tabButtons.forEach((b) => {
        const active = b === btn;
        b.setAttribute('aria-selected', String(active));
      });
      tabPanes.forEach((pane) => {
        const match = pane.getAttribute('data-preview-pane') === target;
        pane.classList.toggle('is-active', match);
        pane.hidden = !match;
      });
    });
  });

  /* ------------------------------------------------------------------
     3. FAQ Accessible Accordion
     ------------------------------------------------------------------ */
  const faqTriggers = document.querySelectorAll('[data-faq-trigger]');
  faqTriggers.forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.faq-item');
      const panelId = trigger.getAttribute('aria-controls');
      const panel = panelId ? document.getElementById(panelId) : null;
      if (!item || !panel) return;

      const isOpen = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!isOpen));
      item.classList.toggle('is-open', !isOpen);
      panel.hidden = isOpen;
    });
  });

  /* ------------------------------------------------------------------
     4. Service Card Pre-fill into Consultation Form
     ------------------------------------------------------------------ */
  const platformSelect = document.getElementById('advertising_platform');
  const objectiveSelect = document.getElementById('campaign_objective');
  const fullNameInput = document.getElementById('full_name');

  document.querySelectorAll('[data-prefill-platform], [data-prefill-objective]').forEach((el) => {
    el.addEventListener('click', () => {
      const pVal = el.getAttribute('data-prefill-platform');
      const oVal = el.getAttribute('data-prefill-objective');

      if (pVal && platformSelect) {
        platformSelect.value = pVal;
      }
      if (oVal && objectiveSelect) {
        objectiveSelect.value = oVal;
      }

      if (fullNameInput) {
        window.setTimeout(() => {
          fullNameInput.focus({ preventScroll: true });
        }, 450);
      }
    });
  });

  /* ------------------------------------------------------------------
     5. Click Tracking for Main CTAs, Phone & WhatsApp
     ------------------------------------------------------------------ */
  document.querySelectorAll('[data-track="consultation-cta"]').forEach((cta) => {
    cta.addEventListener('click', () => {
      pushTrackingEvent('consultation_cta_click', {
        cta_location: cta.getAttribute('data-cta-location') || 'page',
        cta_text: cta.textContent.trim(),
      });
    });
  });

  document.querySelectorAll('a[href^="tel:"]').forEach((telLink) => {
    telLink.addEventListener('click', () => {
      pushTrackingEvent('phone_click', {
        phone_number: telLink.getAttribute('href').replace('tel:', ''),
      });
    });
  });

  document.querySelectorAll('a[href*="wa.me"]').forEach((waLink) => {
    waLink.addEventListener('click', () => {
      pushTrackingEvent('whatsapp_click', {
        whatsapp_location: waLink.getAttribute('data-cta-location') || 'page',
      });
    });
  });

  /* ------------------------------------------------------------------
     6. Subtle Scroll Reveal Observer
     ------------------------------------------------------------------ */
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealItems.length > 0) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------
     7. Lead Generation Form Validation & Submission
     ------------------------------------------------------------------ */
  const form = document.getElementById('metaAdsLeadForm');
  if (!form) return;

  const loadedAtField = document.getElementById('_form_loaded_at');
  if (loadedAtField) {
    loadedAtField.value = String(Date.now());
  }

  // Capture UTM / GCLID parameters for attribution
  const params = new URLSearchParams(window.location.search);
  const attributionKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  const attributionData = { page_url: window.location.href };
  attributionKeys.forEach((key) => {
    const v = params.get(key);
    if (v) attributionData[key] = v;
  });

  const WHATSAPP_NUMBER = '919899592588';
  const submitBtn = document.getElementById('leadSubmitBtn');
  const submitBtnLabel = document.getElementById('leadSubmitBtnLabel');
  const statusBox = document.getElementById('formStatus');
  let isSubmitting = false;
  let lastLeadSignature = '';
  let lastLeadTimestamp = 0;

  const setFieldError = (fieldName, message) => {
    const input = form.querySelector(`[name="${fieldName}"]`);
    const errorEl = document.getElementById(`error_${fieldName}`);
    if (input) {
      input.classList.toggle('is-invalid', Boolean(message));
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
  };

  const clearAllErrors = () => {
    form.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
      el.setAttribute('aria-invalid', 'false');
    });
    form.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  };

  const showStatus = (type, message, waUrl = '') => {
    if (!statusBox) return;
    statusBox.className = `form-status is-visible form-status--${type}`;
    statusBox.textContent = '';

    const p = document.createElement('p');
    p.style.margin = '0';
    p.textContent = message;
    statusBox.appendChild(p);

    if (waUrl) {
      const actions = document.createElement('div');
      actions.className = 'form-status-actions';
      const link = document.createElement('a');
      link.className = 'btn btn-primary btn-sm';
      link.href = waUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Continue on WhatsApp (+91 9899592588)';
      actions.appendChild(link);
      statusBox.appendChild(actions);
    }
  };

  const buildWhatsAppMessage = (payload) => {
    const lines = [
      'Hello Marketify AI, I would like a Free Meta Ads Consultation.',
      '',
      `Name: ${payload.full_name}`,
      `Business: ${payload.business_name}`,
      `Work Email: ${payload.work_email}`,
      `Phone: ${payload.phone_number}`,
      `Location: ${payload.business_location}`,
      `Website: ${payload.website_url || 'Not provided'}`,
      `Platform: ${payload.advertising_platform}`,
      `Objective: ${payload.campaign_objective}`,
      `Monthly Budget: ${payload.monthly_budget || 'Not specified'}`,
      `Message: ${payload.message || 'No additional notes'}`,
    ];

    const utmParts = ['utm_source', 'utm_campaign', 'utm_term', 'gclid']
      .filter((k) => payload[k])
      .map((k) => `${k}=${payload[k]}`);
    if (utmParts.length > 0) {
      lines.push(`Campaign Ref: ${utmParts.join(', ')}`);
    }

    return lines.join('\n');
  };

  const validateClient = (data) => {
    const errors = {};

    if (!data.full_name || data.full_name.length < 2) {
      errors.full_name = 'Please enter your full name.';
    }
    if (!data.business_name || data.business_name.length < 2) {
      errors.business_name = 'Please enter your business name.';
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!data.work_email || !emailPattern.test(data.work_email)) {
      errors.work_email = 'Please enter a valid work email address.';
    }
    const digits = (data.phone_number || '').replace(/\D+/g, '');
    if (digits.length < 10 || digits.length > 15) {
      errors.phone_number = 'Please enter a valid 10-to-15 digit phone number.';
    }
    if (data.website_url) {
      const candidate = /^https?:\/\//i.test(data.website_url)
        ? data.website_url
        : `https://${data.website_url}`;
      try {
        const parsed = new URL(candidate);
        if (!parsed.hostname.includes('.')) {
          errors.website_url = 'Please enter a valid website URL.';
        }
      } catch {
        errors.website_url = 'Please enter a valid website URL.';
      }
    }
    if (!data.business_location || data.business_location.length < 2) {
      errors.business_location = 'Please enter your business location.';
    }
    if (!data.advertising_platform) {
      errors.advertising_platform = 'Please choose an advertising platform.';
    }
    if (!data.campaign_objective) {
      errors.campaign_objective = 'Please select a campaign objective.';
    }
    if (!data.privacy_consent) {
      errors.privacy_consent = 'Please accept the Privacy Policy and Terms & Conditions.';
    }

    return errors;
  };

  form.querySelectorAll('input, select, textarea').forEach((field) => {
    field.addEventListener('input', () => {
      if (field.name) setFieldError(field.name, '');
    });
    field.addEventListener('change', () => {
      if (field.name) setFieldError(field.name, '');
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearAllErrors();
    if (statusBox) {
      statusBox.className = 'form-status';
      statusBox.textContent = '';
    }

    const formData = new FormData(form);
    const payload = {
      full_name: String(formData.get('full_name') || '').trim(),
      business_name: String(formData.get('business_name') || '').trim(),
      work_email: String(formData.get('work_email') || '').trim(),
      phone_number: String(formData.get('phone_number') || '').trim(),
      website_url: String(formData.get('website_url') || '').trim(),
      business_location: String(formData.get('business_location') || '').trim(),
      advertising_platform: String(formData.get('advertising_platform') || '').trim(),
      campaign_objective: String(formData.get('campaign_objective') || '').trim(),
      monthly_budget: String(formData.get('monthly_budget') || '').trim(),
      message: String(formData.get('message') || '').trim(),
      privacy_consent: formData.get('privacy_consent') ? '1' : '',
      company_website_hp: String(formData.get('company_website_hp') || '').trim(),
      _form_loaded_at: String(formData.get('_form_loaded_at') || ''),
      ...attributionData,
    };

    // Anti-spam honeypot check
    if (payload.company_website_hp !== '') {
      showStatus('error', 'Unable to process submission. Please refresh and try again.');
      return;
    }

    // Minimum dwell-time guard (800ms)
    const loadedAtMs = Number(payload._form_loaded_at || 0);
    if (loadedAtMs > 0 && Date.now() - loadedAtMs < 800) {
      showStatus('error', 'Please review your details for a moment before submitting.');
      return;
    }

    const clientErrors = validateClient(payload);
    const errorKeys = Object.keys(clientErrors);
    if (errorKeys.length > 0) {
      errorKeys.forEach((key) => setFieldError(key, clientErrors[key]));
      showStatus('error', 'Please fill in all required fields correctly before submitting.');
      const firstInvalid = form.querySelector(`[name="${errorKeys[0]}"]`);
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const signature = `${payload.work_email.toLowerCase()}|${payload.phone_number.replace(/\D+/g, '')}|${payload.advertising_platform}|${payload.campaign_objective}`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppMessage(payload))}`;

    // Prevent duplicate conversion events if same details submitted again within 30s
    const isRecentDuplicate =
      signature === lastLeadSignature && Date.now() - lastLeadTimestamp < 30000;

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    if (submitBtnLabel) submitBtnLabel.textContent = 'Opening WhatsApp...';

    if (!isRecentDuplicate) {
      lastLeadSignature = signature;
      lastLeadTimestamp = Date.now();

      pushTrackingEvent('meta_ads_lead_submit', {
        lead_channel: 'whatsapp_form',
        advertising_platform: payload.advertising_platform,
        campaign_objective: payload.campaign_objective,
        monthly_budget: payload.monthly_budget || 'not_specified',
      });

      if (typeof window.fbq === 'function') {
        window.fbq('track', 'Lead', {
          content_name: 'Meta Ads Consultation - Delhi NCR',
          content_category: payload.advertising_platform,
        });
      }
    }

    showStatus(
      'success',
      'Thank you for contacting Marketify AI. Your enquiry details are ready on WhatsApp — please send the pre-filled message in WhatsApp or click the button below if it did not open automatically.',
      waUrl
    );

    const popup = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      // If popup blocked on mobile/strict browsers, user still sees the fallback button above
    }

    form.reset();
    if (loadedAtField) {
      loadedAtField.value = String(Date.now());
    }

    window.setTimeout(() => {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
      if (submitBtnLabel) submitBtnLabel.textContent = 'Get My Free Meta Ads Consultation';
    }, 800);
  });
})();
