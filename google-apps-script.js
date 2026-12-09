/**
 * ══════════════════════════════════════════════════════════════
 *  LAHI × CBSE  —  Google Apps Script CMS API
 *  Published as a Web App: Execute As Me, Access: Anyone
 * ══════════════════════════════════════════════════════════════
 *
 *  GOOGLE SHEET STRUCTURE:
 *  ─────────────────────────────────────────────────────────────
 *  Sheet 1: "FAQ"
 *    Columns: Category | Question | Answer | Status
 *    Example row: Policy | Is Skill Education mandatory? | Yes, as per NEP... | Active
 *
 *  Sheet 2: "Webinars"
 *    Columns: Title | Description | RecordingLink | Thumbnail | Status
 *    Example row: From Policy to Practice | Practical discussion... | https://zoom... | | Active
 *
 *  Sheet 3: "Brochures"
 *    Columns: Title | Description | FileURL | Type | Icon | Status
 *    Example row: School Programme | Overview of school programme | https://... | PDF | 📄 | Active
 *  ─────────────────────────────────────────────────────────────
 *
 *  HOW TO DEPLOY:
 *  1. Open your Google Sheet → Extensions → Apps Script
 *  2. Delete any existing code and paste this entire file into Code.gs
 *  3. Click Deploy → New Deployment → Type: Web App
 *  4. Execute As: Me
 *  5. Who has access: Anyone
 *  6. Click Deploy → Authorize → Copy the Web App URL
 *  7. Paste that URL into script.js as the value of CMS_API_URL
 *
 *  IMPORTANT: Every time you edit this script, go to
 *  Deploy → Manage Deployments → Edit → New Version → Deploy
 *  to push your changes live.
 *
 *  TESTING: Open the Web App URL directly in your browser.
 *  You should see JSON like: {"faq":[...],"webinars":[...],"brochures":[...]}
 *
 *  FUTURE: EXCEL-BASED WORKFLOW
 *  ─────────────────────────────────────────────────────────────
 *  If you prefer managing content in Excel (.xlsx):
 *  1. Maintain faq.xlsx with columns: Category | Question | Answer | Priority | Status
 *  2. Run converter: Node.js (xlsx library) or Python (openpyxl) → outputs faq-data.json
 *  3. Upload faq-data.json alongside index.html — website auto-fetches on load
 *  ─────────────────────────────────────────────────────────────
 */

const SPREADSHEET_ID = '1pcs2ENtw97VxsnrFN3Rae_ffY9telOEivDoPW1kKCPc';

/**
 * Handles GET requests.
 * Supports both plain JSON and JSONP (pass ?callback=fnName for cross-origin browser calls).
 *
 * Plain JSON:  fetch the URL directly (works from same domain or non-Workspace deployments)
 * JSONP:       website appends ?callback=__gasCallback_123 — Apps Script wraps response in
 *              that function call, bypassing browser CORS restrictions for Workspace domains.
 */
function doGet(e) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    const faq       = getSheetData(ss, 'FAQ',       ['category', 'question', 'answer', 'status']);
    const webinars  = getSheetData(ss, 'Webinars',  ['title', 'description', 'recordingLink', 'thumbnail', 'status']);
    const brochures = getSheetData(ss, 'Brochures', ['title', 'description', 'fileURL', 'type', 'icon', 'status']);

    const payload = {
      faq:       faq.filter(r => r.status.toLowerCase() === 'active'),
      webinars:  webinars.filter(r => r.status.toLowerCase() === 'active'),
      brochures: brochures.filter(r => r.status.toLowerCase() === 'active'),
      lastUpdated: new Date().toISOString()
    };

    const jsonString = JSON.stringify(payload);

    // JSONP support: if ?callback=fnName is present, wrap JSON in the callback
    const callback = e && e.parameter && e.parameter.callback;
    if (callback) {
      return ContentService
        .createTextOutput(callback + '(' + jsonString + ')')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    // Plain JSON response
    return ContentService
      .createTextOutput(jsonString)
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    const errorPayload = JSON.stringify({ error: err.message, faq: [], webinars: [], brochures: [] });
    const callback = e && e.parameter && e.parameter.callback;
    if (callback) {
      return ContentService
        .createTextOutput(callback + '(' + errorPayload + ')')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService
      .createTextOutput(errorPayload)
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Reads a named sheet and maps each data row to an object.
 * Row 1 is the header row and is always skipped.
 *
 * @param {SpreadsheetApp.Spreadsheet} ss - The spreadsheet instance
 * @param {string} sheetName - Exact name of the sheet tab
 * @param {string[]} keys - Column key names in order (matching column positions)
 * @returns {Object[]} Array of row objects
 */
function getSheetData(ss, sheetName, keys) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    Logger.log('Sheet not found: ' + sheetName);
    return [];
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return []; // Only header row or empty

  const data = sheet.getRange(2, 1, lastRow - 1, keys.length).getValues();

  return data
    .filter(row => row.some(cell => String(cell).trim() !== ''))
    .map(row => {
      const obj = {};
      keys.forEach((key, i) => {
        obj[key] = String(row[i] !== undefined ? row[i] : '').trim();
      });
      return obj;
    });
}

/**
 * Test function — run this manually in Apps Script editor to verify your sheet data.
 * Click Run → testAPI and check the Logs (View → Logs).
 */
function testAPI() {
  const result = doGet({});
  Logger.log(result.getContent());
}

/* ══════════════════════════════════════════════════════════════
 *  CSL READINESS ASSESSMENT — form submissions (POST)
 * ══════════════════════════════════════════════════════════════
 *  The /readiness-assessment/ page POSTs JSON here. Each submission:
 *    1. is appended to the "Readiness Assessment" sheet (created automatically
 *       with a header row on first use), and
 *    2. triggers the confirmation email to the person who filled the form.
 *  Optionally, the team gets a notification email (NOTIFY_EMAIL below).
 *
 *  TO GO LIVE (same deployment, URL does not change):
 *    Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.
 *    The first time, Google will ask you to authorise "Send email as you" —
 *    the confirmation is sent from the account that owns this script.
 *
 *  TEST: run testReadinessSubmission() from the editor; check the sheet and inbox.
 */

// Google Sheet that stores the form responses. Paste the ID of the dedicated responses sheet here
// (the long code in its URL: docs.google.com/spreadsheets/d/<THIS PART>/edit). If left as-is,
// responses go to a "Readiness Assessment" tab in the CMS sheet (SPREADSHEET_ID) instead.
const READINESS_SPREADSHEET_ID = 'PASTE_RESPONSES_SHEET_ID_HERE';
const READINESS_SHEET = 'Readiness Assessment';
const NOTIFY_EMAIL = 'schools@lendahandindia.org'; // set to '' to stop team notifications
const READINESS_COLUMNS = [
  ['submittedAt', 'Submitted At'],
  ['fullName', 'Full Name'],
  ['designation', 'Designation / Role'],
  ['school', 'School Name'],
  ['state', 'State / UT'],
  ['city', 'City'],
  ['phone', 'Phone / WhatsApp'],
  ['email', 'Email'],
  ['whatsappConsent', 'WhatsApp OK'],
  ['dataConsent', 'Data Use Consent'],
  ['board', 'Q1 Board'],
  ['strength', 'Q2 Student Strength'],
  ['batchSize', 'Q3 Students per Session'],
  ['space', 'Q4 Space Available'],
  ['spaceFeatures', 'Q5 Space Features'],
  ['initiatives', 'Q6 Existing Initiatives'],
  ['skillAreas', 'Q7 Skill Areas of Interest'],
  ['budgetStage', 'Q8 Budget Stage'],
  ['heardFrom', 'Heard About Us'],
  ['page', 'Page']
];

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (data.type !== 'readiness-assessment') return jsonOut({ ok: false, error: 'Unknown form' });
    if (data.website) return jsonOut({ ok: true }); // spam trap filled — drop silently
    if (data.dataConsent !== 'Yes') return jsonOut({ ok: false, error: 'Consent not given' });

    const email = String(data.email || '').trim();
    const name = String(data.fullName || '').trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return jsonOut({ ok: false, error: 'Missing name or valid email' });
    }

    saveReadinessRow(data);
    sendReadinessConfirmation(name, email);
    if (NOTIFY_EMAIL) sendReadinessNotification(data);
    return jsonOut({ ok: true });
  } catch (err) {
    Logger.log('doPost error: ' + err);
    return jsonOut({ ok: false, error: String(err) });
  }
}

function saveReadinessRow(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getReadinessSheet();
    const row = READINESS_COLUMNS.map(([key]) => {
      let v = data[key];
      if (key === 'submittedAt') v = new Date();
      if (Array.isArray(v)) v = v.join(', ');
      v = v === undefined || v === null ? '' : v;
      // keep phone numbers as text (no number formatting / scientific notation)
      if (key === 'phone' && v !== '') v = "'" + String(v);
      // never let user text be interpreted as a spreadsheet formula
      if (typeof v === 'string' && /^[=+\-@]/.test(v)) v = "'" + v;
      return v;
    });
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }
}

function readinessSpreadsheetId() {
  return /^PASTE_/.test(READINESS_SPREADSHEET_ID) ? SPREADSHEET_ID : READINESS_SPREADSHEET_ID;
}

/** Returns the responses tab, creating it with a formatted header row if it doesn't exist yet. */
function getReadinessSheet() {
  const ss = SpreadsheetApp.openById(readinessSpreadsheetId());
  const sheet = ss.getSheetByName(READINESS_SHEET) || ss.insertSheet(READINESS_SHEET);
  // (Re)create the heading row if it's missing — e.g. a new tab, or row 1 was deleted by hand.
  const firstCell = sheet.getLastRow() > 0 ? String(sheet.getRange(1, 1).getValue()).trim() : '';
  if (firstCell !== READINESS_COLUMNS[0][1]) {
    if (sheet.getLastRow() > 0) sheet.insertRowBefore(1);  // keep any existing answers below the headings
    const header = sheet.getRange(1, 1, 1, READINESS_COLUMNS.length);
    header.setValues([READINESS_COLUMNS.map(c => c[1])])
      .setFontWeight('bold').setBackground('#894b07').setFontColor('#ffffff').setWrap(true);
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('dd mmm yyyy, hh:mm');  // Submitted At
    sheet.getRange('G:G').setNumberFormat('@');                   // phone numbers as text
    sheet.setColumnWidths(1, READINESS_COLUMNS.length, 180);
  }
  return sheet;
}

/**
 * ONE-TIME SETUP — run from the editor after pasting READINESS_SPREADSHEET_ID.
 * Creates and formats the "Readiness Assessment" tab, then logs the sheet's link.
 */
function setupReadinessSheet() {
  const sheet = getReadinessSheet();
  const ss = sheet.getParent();
  const blank = ss.getSheets().find(s => s.getName() !== READINESS_SHEET && s.getLastRow() === 0 && /^(Sheet1|Sheet 1)$/.test(s.getName()));
  if (blank) ss.deleteSheet(blank);  // remove the empty default tab of a new spreadsheet
  Logger.log('Responses will be saved to "' + READINESS_SHEET + '" in: ' + ss.getUrl());
}

/** Builds the confirmation email (shared by the real send and the preview). */
function buildReadinessConfirmation(name) {
  const points = [
    'Infrastructure suitability for setting up a Composite Skill Lab.',
    'Potential student capacity and lab utilisation.',
    'Opportunities to integrate existing facilities and initiatives.',
    'Key considerations for CSL planning and budgeting.'
  ];
  const subject = 'We have received your CSL Readiness Assessment';
  const body =
    'Dear ' + name + ',\n\n' +
    'Thank you for completing the Composite Skill Lab (CSL) Readiness Assessment.\n\n' +
    'We have successfully received your responses. Our team will review the information shared and get back to you within 24 working hours with initial observations covering:\n' +
    points.map(p => '• ' + p).join('\n') + '\n\n' +
    'We appreciate your time and look forward to connecting with you.\n\n' +
    'Regards,\nTeam Lend A Hand India';
  const htmlBody =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1a1209;max-width:560px">' +
    '<p>Dear ' + escapeHtml(name) + ',</p>' +
    '<p>Thank you for completing the Composite Skill Lab (CSL) Readiness Assessment.</p>' +
    '<p>We have successfully received your responses. Our team will review the information shared and get back to you within <strong>24 working hours</strong> with initial observations covering:</p>' +
    '<ul>' + points.map(p => '<li>' + p + '</li>').join('') + '</ul>' +
    '<p>We appreciate your time and look forward to connecting with you.</p>' +
    '<p>Regards,<br>Team Lend A Hand India</p></div>';
  return { subject: subject, body: body, htmlBody: htmlBody };
}

function sendReadinessConfirmation(name, email) {
  const mail = buildReadinessConfirmation(name);
  MailApp.sendEmail({
    to: email,
    subject: mail.subject,
    body: mail.body,
    htmlBody: mail.htmlBody,
    name: 'Team Lend A Hand India',
    replyTo: 'schools@lendahandindia.org'
  });
}

function sendReadinessNotification(data) {
  const lines = READINESS_COLUMNS
    .filter(([key]) => key !== 'submittedAt')
    .map(([key, label]) => label + ': ' + (Array.isArray(data[key]) ? data[key].join(', ') : (data[key] || '—')));
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'New CSL Readiness Assessment — ' + (data.school || data.fullName || 'school'),
    body: lines.join('\n'),
    replyTo: String(data.email || '')
  });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * PREVIEW ONLY — run from the editor to receive the confirmation email yourself.
 * Sends just the applicant email to your own address: no sheet row, no team notification.
 * Works before deploying (but Google will ask for "send email" permission the first time).
 */
function previewReadinessEmail() {
  const me = Session.getActiveUser().getEmail();
  sendReadinessConfirmation('Test Principal', me);
  Logger.log('Preview confirmation email sent to ' + me);
}

/** Full test — adds a sheet row AND sends both emails (confirmation to you + team notification). */
function testReadinessSubmission() {
  const sample = {
    type: 'readiness-assessment', fullName: 'Test Principal', designation: 'Principal',
    school: 'Test School', state: 'Maharashtra', city: 'Pune', phone: '9800000000',
    email: Session.getActiveUser().getEmail(), whatsappConsent: 'Yes', board: 'CBSE',
    strength: '500–1,000', batchSize: '31–40', space: 'One room of approximately 400 sq. ft.',
    spaceFeatures: ['It is on the ground floor'], initiatives: ['Computer/IT Lab'],
    skillAreas: ['Electrical', 'Food processing'], dataConsent: 'Yes',
    budgetStage: 'Preparing a budget proposal for approval',
    heardFrom: 'Google Search', page: 'test'
  };
  const res = doPost({ postData: { contents: JSON.stringify(sample) } });
  Logger.log(res.getContent());
}
