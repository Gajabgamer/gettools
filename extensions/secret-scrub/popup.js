const el = (id) => document.getElementById(id);

function scrubText(input, opts) {
  let out = input;
  const counts = {
    keys: 0,
    env: 0,
    jwt: 0,
    email: 0,
    ip: 0,
    phone: 0
  };

  if (opts.jwt) {
    out = out.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, () => {
      counts.jwt += 1;
      return 'Bearer [REDACTED_TOKEN]';
    });
    out = out.replace(
      /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
      () => {
        counts.jwt += 1;
        return '[REDACTED_JWT]';
      }
    );
  }

  if (opts.keys) {
    const keyPatterns = [
      [
        /\b(?:sk|rk)-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
        '[REDACTED_API_KEY]'
      ],
      [
        /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
        '[REDACTED_GITHUB_TOKEN]'
      ],
      [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[REDACTED_GITHUB_TOKEN]'],
      [/\bAIza[0-9A-Za-z_-]{25,}\b/g, '[REDACTED_GOOGLE_KEY]'],
      [/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED_AWS_KEY]'],
      [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED_SLACK_TOKEN]'],
      [/\b(?:pk|sk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g, '[REDACTED_STRIPE_KEY]']
    ];
    for (const [re, label] of keyPatterns) {
      out = out.replace(re, () => {
        counts.keys += 1;
        return label;
      });
    }
  }

  if (opts.env) {
    out = out.replace(
      /^([A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASS|PWD|CREDENTIAL|AUTH|DATABASE_URL|DSN|URI)[A-Z0-9_]*)\s*=\s*(.+)$/gim,
      (_, k, v) => {
        const cleanVal = String(v).trim();
        if (!cleanVal || cleanVal.startsWith('[REDACTED')) return `${k}=${v}`;
        counts.env += 1;
        return `${k}=[REDACTED_ENV]`;
      }
    );
  }

  if (opts.email) {
    out = out.replace(
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      () => {
        counts.email += 1;
        return '[REDACTED_EMAIL]';
      }
    );
  }

  if (opts.ip) {
    out = out.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, (m) => {
      const parts = m.split('.').map(Number);
      if (parts.some((n) => n > 255)) return m;
      if (m === '127.0.0.1' || m === '0.0.0.0') return m;
      counts.ip += 1;
      return '[REDACTED_IP]';
    });
  }

  if (opts.phone) {
    out = out.replace(
      /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}(?!\w)/g,
      () => {
        counts.phone += 1;
        return '[REDACTED_PHONE]';
      }
    );
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { clean: out, total, counts };
}

async function runScrub() {
  const input = el('raw-input').value;
  if (!input.trim()) return;
  const opts = {
    keys: el('chk-keys').checked,
    env: el('chk-env').checked,
    jwt: el('chk-jwt').checked,
    email: el('chk-email').checked,
    ip: el('chk-ip').checked,
    phone: el('chk-phone').checked
  };
  const { clean, total } = scrubText(input, opts);
  el('clean-output').textContent = clean;
  el('out-wrap').classList.remove('hidden');

  const pill = el('status-pill');
  if (total > 0) {
    pill.className = 'pill-ok';
    pill.textContent = `${total} redacted`;
    el('summary-text').textContent = `Masked ${total} sensitive value${
      total === 1 ? '' : 's'
    } & copied.`;
  } else {
    pill.className = 'pill-neutral';
    pill.textContent = 'Clean';
    el('summary-text').textContent = 'No secrets detected (copied).';
  }

  try {
    await navigator.clipboard.writeText(clean);
  } catch {
    // User can copy manually
  }
}

el('btn-scrub').addEventListener('click', () => void runScrub());
el('btn-copy-out').addEventListener('click', async () => {
  await navigator.clipboard.writeText(el('clean-output').textContent);
  el('btn-copy-out').textContent = 'Copied!';
  setTimeout(() => {
    el('btn-copy-out').textContent = 'Copy Again';
  }, 1200);
});
