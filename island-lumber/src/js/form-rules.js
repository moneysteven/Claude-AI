// Quote-request validation as pure functions (tested in tests/form-rules.test.js).

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/pjpeg'];
const FILE_EXT = /\.(pdf|jpe?g)$/i;

/**
 * @param {object} v  { name, company, phone, email, handoff, site_address, needed_by, materials, file }
 *                    file is { name, type, size } or null
 * @param {string} today  'YYYY-MM-DD' in New York
 * @returns {Record<string, string>} field name -> message (empty object when valid)
 */
export function validateQuote(v, today) {
  const errors = {};
  const text = (s) => String(s ?? '').trim();

  if (text(v.name).length < 2) errors.name = 'Enter your name.';

  const digits = text(v.phone).replace(/\D/g, '');
  if (!digits) errors.phone = 'Enter a phone number.';
  else if (digits.length < 10 || digits.length > 15) errors.phone = 'Enter a phone number with area code.';

  if (!text(v.email)) errors.email = 'Enter an email address.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text(v.email))) errors.email = 'Enter an email address like name@example.com.';

  if (!['Delivery', 'Pickup'].includes(v.handoff)) errors.handoff = 'Choose delivery or pickup.';
  if (v.handoff === 'Delivery' && text(v.site_address).length < 4) errors.site_address = 'Add the job-site address for delivery.';

  if (text(v.needed_by) && today && text(v.needed_by) < today) errors.needed_by = 'Choose today or a later date.';

  const file = v.file && v.file.size ? v.file : null;
  if (!text(v.materials) && !file) errors.materials = 'List the materials, or attach your list.';

  if (file) {
    if (!FILE_TYPES.includes(file.type) && !FILE_EXT.test(file.name || '')) errors.file = 'Attach a PDF or JPG file.';
    else if (file.size > MAX_FILE_BYTES) errors.file = 'That file is over 10 MB. Attach a smaller one, or email it to the lumber desk.';
  }
  return errors;
}

/** Plain-text email body for the mailto fallback. */
export function quoteEmail(v) {
  const lines = [
    `Name: ${v.name || ''}`,
    `Company: ${v.company || ''}`,
    `Phone: ${v.phone || ''}`,
    `Email: ${v.email || ''}`,
    `Delivery or pickup: ${v.handoff || ''}`,
    `Job-site address: ${v.site_address || ''}`,
    `Needed by: ${v.needed_by || ''}`,
    '',
    'Materials:',
    v.materials || '',
  ];
  if (v.file && v.file.name) lines.push('', `(Attachment to add: ${v.file.name})`);
  const who = [v.name, v.company].filter(Boolean).join(', ');
  return { subject: `Quote request${who ? `: ${who}` : ''}`, body: lines.join('\n') };
}
