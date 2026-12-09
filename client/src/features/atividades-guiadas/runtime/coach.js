'use strict';
// Feedback describes the path, never how well somebody performed the task.
// Browser prompts are forbidden in the sandbox; keep deletions deliberate in a local dialog.
globalThis.npActivityConfirm = (message) => new Promise(resolve => {
  const dialog = document.createElement('dialog');
  dialog.className = 'np-activity-coach np-confirm';
  dialog.setAttribute('aria-labelledby', 'np-confirm-question');
  const question = document.createElement('p');
  question.id = 'np-confirm-question';
  question.textContent = message;
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancelar';
  const accept = document.createElement('button');
  accept.type = 'button';
  accept.textContent = 'Confirmar';
  cancel.addEventListener('click', () => dialog.close('cancel'));
  accept.addEventListener('click', () => dialog.close('confirm'));
  dialog.addEventListener('close', () => {
    const allowed = dialog.returnValue === 'confirm';
    dialog.remove();
    resolve(allowed);
  }, { once: true });
  dialog.append(question, cancel, accept);
  document.body.append(dialog);
  dialog.showModal();
  cancel.focus();
});
// Sandboxed documents never submit a browser form. A local button runs the
// same validation and gives the existing descriptive recorder a local event.
for (const button of document.querySelectorAll('button[data-np-form-action]')) {
  const form = button.form;
  if (!form) continue;
  const register = () => {
    if (form.reportValidity()) form.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  button.addEventListener('click', register);
}

(() => {
  const coach = document.createElement('aside');
  coach.className = 'np-activity-coach';
  const label = document.createElement('strong');
  label.textContent = '🧭 Rota da aplicadora: Prepare → Apresente → Observe → Revise';
  const detail = document.createElement('span');
  detail.textContent = ' · Não sinalize acertos nem trate os toques como autoria da criança. ';
  const quiet = document.createElement('button');
  quiet.type = 'button';
  quiet.textContent = 'Visual tranquilo';
  quiet.setAttribute('aria-pressed', 'false');
  quiet.addEventListener('click', () => quiet.setAttribute('aria-pressed', String(document.documentElement.classList.toggle('np-quiet'))));
  const progress = document.createElement('p');
  progress.setAttribute('role', 'status');
  coach.append(label, detail, quiet, progress);
  const stations = document.querySelector('#map, #stations, #trail, .station-list, .mission-list, #domains');
  const updateProgress = () => {
    const buttons = [...(stations?.querySelectorAll('button') ?? [])];
    const current = buttons.findIndex(node => ['true', 'step', 'page'].includes(node.getAttribute('aria-current')) || node.getAttribute('aria-pressed') === 'true');
    const message = current < 0 ? '' : `Estação ${current + 1} de ${buttons.length} · posição no roteiro`;
    if (progress.textContent !== message) progress.textContent = message;
  };
  if (stations) new MutationObserver(updateProgress).observe(stations, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] });
  updateProgress();
  document.body.prepend(coach);
  // Keep adult guidance out of the participant surface even on quiet mode.
  const syncSurface = () => {
    const b = document.body;
    const participant = /child|participant|crianca|subject|stage-only/i.test([b.dataset.view, b.dataset.page, b.className].join(' '));
    if (coach.hidden !== participant) coach.hidden = participant;
  };
  new MutationObserver(syncSurface).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-page', 'data-view'] });
  syncSurface();
})();
