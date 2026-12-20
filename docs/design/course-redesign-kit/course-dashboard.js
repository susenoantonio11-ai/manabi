/* Small UI interactions only. Connect course links to the existing application routes. */
document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('.manabi-course');
  if (!root) return;
  const grid = root.querySelector('[data-course-grid]');
  const viewButtons = root.querySelectorAll('[data-view]');
  viewButtons.forEach((button) => button.addEventListener('click', () => {
    const listMode = button.dataset.view === 'list';
    grid.classList.toggle('is-list', listMode);
    viewButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));
  root.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    root.querySelectorAll('[data-filter]').forEach((item) => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));
});
