export const medicalDecisionLabels = {
  pass: 'Fit',
  fail: 'Unfit',
  retest: 'Temporary unfit',
};

const decisionAliases = new Map([
  ['fit', 'pass'],
  ['unfit', 'fail'],
  ['temporary unfit', 'retest'],
  ['temporary_unfit', 'retest'],
]);

export const getMedicalDecisionCode = (value) => {
  const decision = String(value || '').trim().toLowerCase();
  return decisionAliases.get(decision) ?? decision;
};
