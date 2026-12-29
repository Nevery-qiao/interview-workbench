(() => {
  window.setupHandoutWorkflow = (rootContainer, workflow) => {
    const scope = rootContainer || document;
    const details = scope.querySelector('#handout-workflow');
    const root = details?.querySelector('#hw-explainer');
    const controls = root?.querySelector('#hw-controls');
    if (!root || !controls || controls.children.length) return;

    if (!workflow) return;
    const stages = workflow.stages.map(([caption,note],index)=>[index?String(index):'overview',caption,note]);
    const values = workflow.fields.map((_,index)=>['hw-slot-'+index,index===0?'ai':'question']);
    for (const [id, kind] of values) {
      const slot = root.querySelector('#' + id);
      if (!slot) continue;
      slot.classList.add('hw-slot', 'hw-' + kind);
      const placeholder = document.createElement('span');
      placeholder.className = 'hw-placeholder';
      placeholder.textContent = '等待核对';
      placeholder.hidden = true;
      slot.append(placeholder);
    }

    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', '按步骤查看流程');
    const note = root.querySelector('#hw-note');
    note.setAttribute('aria-live', 'polite');
    note.setAttribute('aria-atomic', 'true');

    const buttons = stages.map(([stage, label, description]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.stage = stage;
      button.setAttribute('aria-controls', 'hw-note hw-layout hw-outputs');
      const number = document.createElement('span');
      number.textContent = stage === 'overview' ? '◎' : stage;
      number.setAttribute('aria-hidden', 'true');
      button.append(number, document.createTextNode(label));
      button.addEventListener('click', () => {
        button.focus({preventScroll:true});
        select(stage, description);
      });
      controls.append(button);
      return button;
    });

    function select(stage, description) {
      root.dataset.stage = stage;
      note.textContent = description;
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.dataset.stage === stage));
      }
      const preparing = stage === '1' || stage === '2';
      for (const [id] of values) {
        const slot = root.querySelector('#' + id);
        if (!slot) continue;
        const placeholder = slot.querySelector('.hw-placeholder');
        placeholder.textContent = stage === '2' ? '正在核对' : '等待核对';
        placeholder.hidden = !preparing;
        for (const value of slot.querySelectorAll('[id^="hw-value-"]')) {
          value.classList.toggle('hw-unfilled', preparing);
          value.setAttribute('aria-hidden', String(preparing));
        }
      }
      const active = {
        '1': ['hw-input'],
        '2': ['hw-generated', 'hw-selected'],
        '3': ['hw-assembly'],
        '4': ['hw-publish'],
      }[stage] || [];
      for (const id of ['hw-input', 'hw-generated', 'hw-selected', 'hw-assembly', 'hw-publish']) {
        root.querySelector('#' + id)?.classList.toggle('hw-active', active.includes(id));
      }
      // The selected stage's full explanation is already above the chart.
      // Keep its caption in the flow and restore the full sentence on the next step.
      for (const [id, index] of [['hw-input',1],['hw-assembly',3],['hw-publish',4]]) {
        const cell = root.querySelector('#' + id);
        if (cell && !cell.children.length)
          cell.textContent = stage === String(index) ? stages[index][1] : stages[index][2];
      }
    }

    controls.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const current = buttons.indexOf(document.activeElement);
      if (current < 0) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (current + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
      buttons[next].click();
    });

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'hw-close';
    close.textContent = '收起流程图';
    close.addEventListener('click', () => {
      if (window.WorkbenchDeepDive?.isOpen?.()) {
        window.WorkbenchDeepDive.close();
        return;
      }
      details.open = false;
      const summary = details.querySelector('summary');
      summary?.focus({ preventScroll: true });
      summary?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    });
    root.append(close);
    select(stages[0][0], stages[0][2]);
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.setupHandoutWorkflow(document);
  });
})();
