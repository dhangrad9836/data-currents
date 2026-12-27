/* Data Currents — mini course progress and quizzes (local to this browser) */
(() => {
  const STORAGE_KEY = 'dc-course-progress-v1';
  const lessonEls = [...document.querySelectorAll('[data-lesson-complete]')];
  if (!lessonEls.length && !document.querySelector('[data-course-progress]')) return;

  const readDone = () => {
    try {
      const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
    } catch {
      return [];
    }
  };
  let done = [...new Set(readDone())];

  const writeDone = () => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(done)); } catch { /* storage can be blocked */ }
  };

  const TOTAL = document.querySelectorAll('[data-progress-lesson]').length || 6;

  const updateLanding = () => {
    const card = document.querySelector('[data-course-progress]');
    if (!card) return;
    const count = done.length;
    const percent = Math.round((count / Math.max(1, TOTAL)) * 100);
    const ring = card.querySelector('[data-ring-bar]');
    if (ring) {
      const radius = Number(ring.getAttribute('r')) || 52;
      const circumference = 2 * Math.PI * radius;
      ring.setAttribute('stroke-dasharray', circumference.toFixed(1));
      ring.setAttribute('stroke-dashoffset', (circumference * (1 - percent / 100)).toFixed(1));
    }
    const set = (selector, value) => { const el = card.querySelector(selector); if (el) el.textContent = value; };
    set('[data-progress-count]', `${count} of ${TOTAL}`);
    set('[data-progress-percent]', `${percent}%`);
    const title = card.querySelector('[data-progress-title]');
    const copy = card.querySelector('[data-progress-copy]');
    const complete = card.querySelector('[data-progress-complete]');
    if (count >= TOTAL) {
      if (title) title.textContent = 'Course complete. Go show it.';
      if (copy) copy.textContent = 'You finished all six lessons. Open Lesson 06 to polish the README, then practice your three-minute walkthrough out loud.';
      if (complete) complete.hidden = false;
    } else if (count > 0) {
      if (title) title.textContent = `${count} down. Keep the thread.`;
      if (copy) copy.textContent = 'Nice start. Pick up the next unfinished lesson; the exercise and quiz will be waiting there.';
      if (complete) complete.hidden = true;
    } else {
      if (title) title.textContent = 'Ready when you are.';
      if (copy) copy.textContent = 'Work through the lessons in order. Each one ends with a small move and a quiz, and your progress is saved on this device.';
      if (complete) complete.hidden = true;
    }
    card.querySelectorAll('[data-progress-lesson]').forEach((row) => {
      row.classList.toggle('is-done', done.includes(row.dataset.progressLesson));
    });
    document.querySelectorAll('[data-lesson-row]').forEach((row) => {
      const slug = row.dataset.lessonRow;
      const isDone = done.includes(slug);
      row.classList.toggle('is-done', isDone);
      const state = row.querySelector('[data-lesson-state]');
      if (state) state.innerHTML = isDone ? '&#10003; Completed' : 'Start &rarr;';
    });
  };

  const updateLessonChrome = (currentSlug) => {
    const count = done.length;
    const percent = Math.round((count / Math.max(1, TOTAL)) * 100);
    const miniPercent = document.querySelector('[data-lesson-mini-percent]');
    const miniBar = document.querySelector('[data-lesson-mini-bar]');
    const miniNote = document.querySelector('[data-lesson-mini-note]');
    if (miniPercent) miniPercent.textContent = `${percent}%`;
    if (miniBar) miniBar.style.width = `${percent}%`;
    if (miniNote) {
      miniNote.textContent = done.includes(currentSlug)
        ? 'Lesson complete. Move on when you are ready, or reset progress from the course page.'
        : 'Finish the lesson to mark it complete. Progress is saved in this browser.';
    }
    document.querySelectorAll('[data-lesson-dot]').forEach((dot) => {
      dot.classList.toggle('is-done', done.includes(dot.dataset.lessonDot));
    });
    document.querySelectorAll('[data-lesson-nav]').forEach((link) => {
      link.classList.toggle('is-done', done.includes(link.dataset.lessonNav));
    });
    const button = document.querySelector('[data-lesson-complete]');
    if (button && currentSlug) {
      const isDone = done.includes(currentSlug);
      button.setAttribute('aria-pressed', String(isDone));
      const label = button.querySelector('span');
      if (label) label.textContent = isDone ? 'Lesson complete' : 'Mark lesson complete';
      const title = document.querySelector('[data-complete-title]');
      const copy = document.querySelector('[data-complete-copy]');
      if (title) title.textContent = isDone ? 'Nice. This lesson is marked complete.' : 'Mark it complete and keep moving.';
      if (copy) copy.textContent = isDone
        ? (done.length >= TOTAL ? 'That is all six lessons. Go back to the course page to see your finished checklist.' : 'Progress is saved in this browser. The next lesson is ready when you are.')
        : 'Progress is stored only in this browser. No account, no email, no tracking.';
    }
  };

  updateLanding();

  if (lessonEls.length) {
    const slug = lessonEls[0].dataset.lessonComplete;
    updateLessonChrome(slug);
    lessonEls.forEach((button) => {
      button.addEventListener('click', () => {
        if (done.includes(slug)) done = done.filter((item) => item !== slug);
        else done = [...new Set([...done, slug])];
        writeDone();
        updateLessonChrome(slug);
      });
    });

    // Quiz
    const quiz = document.querySelector('[data-quiz]');
    if (quiz) {
      const fieldsets = [...quiz.querySelectorAll('[data-quiz-q]')];
      const checkButton = quiz.querySelector('[data-quiz-check]');
      const scoreEl = quiz.querySelector('[data-quiz-score]');
      checkButton?.addEventListener('click', () => {
        let score = 0;
        let unanswered = 0;
        fieldsets.forEach((fieldset) => {
          const correct = Number(fieldset.dataset.answer);
          const options = [...fieldset.querySelectorAll('.quiz-option')];
          const inputs = [...fieldset.querySelectorAll('input[type="radio"]')];
          const pickedInput = inputs.find((input) => input.checked);
          fieldset.classList.remove('is-correct', 'is-wrong');
          options.forEach((option) => option.classList.remove('is-correct', 'is-wrong', 'is-picked'));
          if (!pickedInput) {
            unanswered += 1;
            fieldset.classList.add('is-wrong');
            options[correct]?.classList.add('is-correct');
          } else {
            const picked = Number(pickedInput.value);
            if (picked === correct) {
              score += 1;
              fieldset.classList.add('is-correct');
              options[picked]?.classList.add('is-correct');
            } else {
              fieldset.classList.add('is-wrong');
              options[correct]?.classList.add('is-correct');
              options[picked]?.classList.add('is-picked');
            }
          }
          const explain = fieldset.querySelector('[data-quiz-explain]');
          if (explain) explain.hidden = false;
        });
        if (scoreEl) {
          scoreEl.textContent = score === 3
            ? '3 of 3. Sharp. Mark the lesson complete below.'
            : `You got ${score} of 3${unanswered ? ` (${unanswered} unanswered)` : ''}. Read the explanations, then try again or move on.`;
        }
      });
    }
  }

  // Reset from the course page
  document.querySelectorAll('[data-course-reset]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!window.confirm('Reset your course progress on this device? This cannot be undone.')) return;
      done = [];
      writeDone();
      updateLanding();
    });
  });
})();
