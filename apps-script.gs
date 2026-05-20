/**
 * Football + Tennis Trainer — Google Apps Script endpoint
 *
 * Receives logged sets from the web app and appends them as rows to
 * the bound Google Sheet.
 *
 * Setup:
 *  1. Open the Sheet you want logs in.
 *  2. Extensions → Apps Script.
 *  3. Replace the default Code.gs with this file's contents.
 *  4. Save (Ctrl/Cmd-S), then click Deploy → New deployment.
 *     - Type: Web app
 *     - Execute as: Me
 *     - Who has access: Anyone
 *  5. Copy the generated /exec URL → paste it into the app under
 *     Settings → Google Sheet sync.
 *  6. First time you open Settings → Send test row, you'll have to
 *     authorize the script. That's normal — only you can write to your sheet.
 */

const SHEET_NAME = 'Log';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const entries = body.entries || [];

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) {
      sh = ss.insertSheet(SHEET_NAME);
      sh.appendRow([
        'timestamp','date','week','weekLabel','day','slot','exerciseId','exerciseName',
        'setIdx','totalSets','reps','weight','unit','rir','targetRepRange','targetRir','note'
      ]);
      sh.setFrozenRows(1);
    }

    const rows = entries.map(en => ([
      new Date(),
      en.date || '',
      en.week || '',
      en.weekLabel || '',
      en.day || '',
      en.slot || '',
      en.exerciseId || '',
      en.exerciseName || '',
      en.setIdx || '',
      en.totalSets || '',
      en.reps || '',
      en.weight || '',
      en.unit || '',
      en.rir || '',
      en.targetRepRange || '',
      en.targetRir || '',
      en.note || '',
    ]));

    if (rows.length) {
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, written: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService
    .createTextOutput('FT Trainer endpoint live. POST workout data here.')
    .setMimeType(ContentService.MimeType.TEXT);
}
