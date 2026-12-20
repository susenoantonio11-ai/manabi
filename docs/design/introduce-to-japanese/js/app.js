// MANABI class dashboard concept interactions.
// Replace demo role and drawer data with the existing authenticated application state.
const roadmap = document.getElementById('roadmapPanel');
const workspace = document.querySelector('.workspace');
const hideRoadmap = document.getElementById('hideRoadmap');
const showRoadmap = document.getElementById('showRoadmap');

hideRoadmap.addEventListener('click', () => {
  roadmap.classList.add('hidden');
  workspace.classList.add('roadmap-hidden');
  showRoadmap.hidden = false;
});
showRoadmap.addEventListener('click', () => {
  roadmap.classList.remove('hidden');
  workspace.classList.remove('roadmap-hidden');
  showRoadmap.hidden = true;
});

document.querySelectorAll('.tab').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(panel => panel.classList.add('hidden'));
    button.classList.add('active');
    document.getElementById(`tab-${button.dataset.tab}`).classList.remove('hidden');
  });
});

// Demo role guard. In production, read roles from the authenticated server session
// and enforce permissions on backend endpoints as well.
const currentUserRole = 'student'; // Change only for local UI preview: teacher | admin | official
const canAddMaterial = ['teacher', 'admin', 'official'].includes(currentUserRole);
document.querySelectorAll('.role-only').forEach(el => el.hidden = !canAddMaterial);

const drawer = document.getElementById('drawer');
const backdrop = document.getElementById('drawerBackdrop');
const drawerTitle = document.getElementById('drawerTitle');
const drawerBody = document.getElementById('drawerBody');
const drawerContent = {
  participants: ['Peserta kelas', 'Daftar siswa, pengajar, dan administrator kelas akan ditampilkan di sini.'],
  chat: ['Chat · MANABI Sensei', 'Gunakan ikon dan integrasi resmi MANABI Sensei dari asset project. Hubungkan panel ini ke layanan chat yang sudah tersedia.'],
  materials: ['Materi kelas', 'Daftar PDF, slide, audio, video, dan bacaan yang telah dipublikasikan.'],
  assignments: ['Tugas kelas', 'Daftar tugas, tenggat, pengumpulan, status, nilai, dan umpan balik.']
};
document.querySelectorAll('.tool').forEach(button => {
  button.addEventListener('click', () => {
    const item = drawerContent[button.dataset.tool];
    drawerTitle.textContent = item[0];
    drawerBody.innerHTML = `<p>${item[1]}</p>`;
    drawer.classList.add('open');
    backdrop.classList.add('open');
  });
});
function closeDrawer(){drawer.classList.remove('open');backdrop.classList.remove('open');}
document.getElementById('closeDrawer').addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);

// Back navigation: use browser history when possible; otherwise return to Course overview.
document.getElementById('backButton').addEventListener('click', () => {
  if (window.history.length > 1) window.history.back();
  else window.location.href = '../course/index.html';
});

// Stroke-order player integration point.
// MUST be wired to the existing Kanji video component/API in the real project.
// This visual prototype intentionally does not fake a video with a static animation.
document.getElementById('playStroke').addEventListener('click', () => {
  alert('Integrasikan tombol ini dengan komponen video stroke-order Kanji yang sudah ada di project MANABI.');
});
document.getElementById('replayStroke').addEventListener('click', () => {
  alert('Fungsi replay harus memanggil replay pada video stroke-order yang terintegrasi.');
});
