const LEAD_SOURCES = ['Instagram', 'Google', 'Friend or family', 'Other'];
const LEAD_TAB = 'Lead Count';
const RESPONSE_HEADER_ROW = 8;
const RESPONSE_HEADERS = ['Received at', 'Source', 'Response ID'];

function setupLeadCount() {
  const book = leadWorkbook_();
  if (book.getSheetByName(LEAD_TAB)) {
    leadTab_(book);
    return;
  }

  const sheet = book.insertSheet(LEAD_TAB);
  sheet.getRange('A1:B6').setValues([
    ['Source', 'Lead count'],
    ...LEAD_SOURCES.map((source, index) =>
      [source, '=COUNTIF(B9:B,A' + (index + 2) + ')']),
    ['Total', '=SUM(B2:B5)'],
  ]);
  sheet.getRange(RESPONSE_HEADER_ROW, 1, 1, 3).setValues([RESPONSE_HEADERS]);
  sheet.getRangeList(['A1:B1', 'A8:C8'])
    .setBackground('#17352c').setFontColor('#fffdf7').setFontWeight('bold');
  sheet.getRange('A6:B6').setBackground('#edf2bc').setFontWeight('bold');
  sheet.getRange('A9:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.setColumnWidths(1, 2, 160).setColumnWidth(3, 280);
  sheet.setFrozenRows(1);
}

function doPost(event) {
  const raw = event?.postData?.contents;
  if (typeof raw !== 'string' || raw.length > 160) return leadReply_(false);

  let input;
  try {
    input = JSON.parse(raw);
  } catch (_) {
    return leadReply_(false);
  }
  if (!input || Object.keys(input).length !== 2 ||
      !LEAD_SOURCES.includes(input.source) ||
      typeof input.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(input.id)) {
    return leadReply_(false);
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return leadReply_(false);
  try {
    const sheet = leadTab_(leadWorkbook_());
    const rows = sheet.getLastRow() - RESPONSE_HEADER_ROW;
    if (rows && sheet.getRange(RESPONSE_HEADER_ROW + 1, 3, rows, 1)
      .createTextFinder(input.id).matchEntireCell(true).findNext()) {
      return leadReply_(true);
    }
    sheet.appendRow([new Date(), input.source, input.id]);
    SpreadsheetApp.flush();
    return leadReply_(true);
  } catch (_) {
    return leadReply_(false);
  } finally {
    lock.releaseLock();
  }
}

function leadWorkbook_() {
  const id = PropertiesService.getScriptProperties().getProperty('LEAD_COUNT_SPREADSHEET_ID');
  if (!id) throw Error('Lead Count workbook is not configured.');
  return SpreadsheetApp.openById(id);
}

function leadTab_(book) {
  const sheet = book.getSheetByName(LEAD_TAB);
  if (!sheet || sheet.getRange(RESPONSE_HEADER_ROW, 1, 1, 3).getValues()[0]
    .some((value, index) => value !== RESPONSE_HEADERS[index])) {
    throw Error('Lead Count tab is not initialized.');
  }
  return sheet;
}

function leadReply_(ok) {
  return ContentService.createTextOutput(JSON.stringify({ ok }))
    .setMimeType(ContentService.MimeType.JSON);
}
