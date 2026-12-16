// English lines for the step 4c screens (Wednesday 16 December 2026):
// signed permission slips, sharing set-up codes, XLSX import, report PDF.
// Merged into EN in strings.en.ts, so t() and the i18n tests treat them the same.
export const STEP4C_EN = {
  // Signing a permission slip
  'sign.title': 'Sign',
  'sign.chose': 'You chose: {answer}. Sign below to send it.',
  'sign.choseYes': 'Yes, {name} may go',
  'sign.choseNo': 'No, {name} may not go',
  'sign.howTo': 'Sign with your finger or mouse in the box.',
  'sign.typedCounts': 'If you cannot draw (for example with a keyboard or screen reader), leave the box empty: your typed full name then counts as your signature.',
  'sign.pad': 'Signature box. Drawing is optional: your typed full name counts as your signature.',
  'sign.clear': 'Clear signature',
  'sign.full': 'The box is full. Clear it to start again.',
  'sign.name': 'Your full name',
  'sign.declare': 'I am the parent or guardian of {child}.',
  'sign.submit': 'Sign and send',
  'sign.cancel': 'Cancel',
  'sign.needName': 'Type your full name.',
  'sign.needDeclare': 'Tick the box to say you are the parent or guardian.',
  'sign.signedBy': 'Signed by {name}, {date}, {time}',
  'sign.typedOnly': 'Signed with the typed name (no drawing)',
  'sign.drawnBy': 'Signature of {name}',
  'sign.change': 'To change the answer, choose Yes or No again and sign again, by {date}.',
  'sign.locked': 'The answer-by date has passed. To change the answer, speak to the teacher.',
  'sign.account': 'Account: {name}',
  // Excel files in the people import
  'import.fromXlsx': 'Read from {name} (the first sheet).',
  'import.xlsxFormula': 'This file has a formula (in cell {cell}). Formulas are not read. In Excel, copy the cells and paste them as values only, or save the sheet as CSV, then try again.',
  'import.xlsxTooBig': 'This Excel file is too big to be a list of people (2 MB at most, unpacked 20 MB at most). Save just the list as CSV and try again.',
  'import.xlsxNotRead': 'This file could not be read as an Excel (.xlsx) file. Save it as CSV, or copy the cells and paste them below.',
  'import.undone': 'Nothing was added: one account could not be made, so every account from this file was taken back. Try again in a minute.',
  'import.childrenOf': 'Children: {numbers}',
  // Term report as a PDF
  'pdf.demo': 'Demo data - not real',
  'pdf.downloaded': 'Downloaded by {name}, {date}, {time}. ScholarHelm JA.',
  'rep.download': 'Download PDF',
  'rep.downloadHelp': 'You are asked to confirm it is you first. Each download is recorded.',
  'rep.downloaded': 'The report is saved as a PDF.',
  'rep.downloadNotDone': 'Not downloaded',
} as const;
