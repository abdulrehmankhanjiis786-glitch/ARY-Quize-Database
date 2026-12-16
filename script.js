/* ============================================================================
   ARY QUIZE BANK — FRONTEND LOGIC
   Talks ONLY to the existing deployed Google Apps Script backend below.
   No Code.gs is created or modified here.
   ============================================================================ */

const API_URL = "https://script.google.com/macros/s/AKfycbwUyx6Cka3OOdUlM8d1fIAG-Y5yrAREbnmdMVu51p57ceEdLQavqApagQjTIzt9s0wZ/exec";

/* ----------------------------------------------------------------------------
   API ACTION MAP
   Every action below exists in the deployed Code.gs and is safe to call.
   Actions marked BACKEND ACTION REQUIRED do NOT exist yet — any UI that would
   need them shows an explanatory notice instead of pretending to work.
---------------------------------------------------------------------------- */
const API_ACTIONS = {
  // Student
  registerStudent: 'registerStudent',
  studentLogin: 'studentLogin',
  studentLogout: 'studentLogout',
  requestPasswordReset: 'requestPasswordReset',
  resendOtp: 'resendOtp',
  verifyOtp: 'verifyOtp',
  completePasswordReset: 'completePasswordReset',
  getStudentProfile: 'getStudentProfile',
  updateStudentProfile: 'updateStudentProfile',
  getQuizzes: 'getQuizzes',
  getQuizQuestions: 'getQuizQuestions',
  submitQuiz: 'submitQuiz',
  getStudentResults: 'getStudentResults',
  getStudentDashboard: 'getStudentDashboard',
  // Admin
  adminLogin: 'adminLogin',
  getStudents: 'getStudents',
  approveStudent: 'approveStudent',
  rejectStudent: 'rejectStudent',
  setStudentStatus: 'setStudentStatus',
  getAllQuizzesAdmin: 'getAllQuizzesAdmin',
  setQuizActive: 'setQuizActive',
  setQuizExpiry: 'setQuizExpiry',
  updateQuizSettings: 'updateQuizSettings',
  getAllResults: 'getAllResults',
  searchStudentResults: 'searchStudentResults',
  getClassAnalytics: 'getClassAnalytics',
  getQuizAnalytics: 'getQuizAnalytics',
  createAnnouncement: 'createAnnouncement',
  updateAnnouncement: 'updateAnnouncement',
  deleteAnnouncement: 'deleteAnnouncement',
  getAnnouncements: 'getAnnouncements',
  // Quiz review workflow (v2)
  reviewQuiz: 'reviewQuiz',
  publishQuiz: 'publishQuiz',
  unpublishQuiz: 'unpublishQuiz',
  requestChanges: 'requestChanges',
  // Contacts (v2)
  getContacts: 'getContacts',
  createContact: 'createContact',
  updateContact: 'updateContact',
  deleteContact: 'deleteContact',
  // Admin management + own profile (v2)
  getAdmins: 'getAdmins',
  createAdmin: 'createAdmin',
  approveAdmin: 'approveAdmin',
  rejectAdmin: 'rejectAdmin',
  setAdminStatus: 'setAdminStatus',
  updateAdminPermissions: 'updateAdminPermissions',
  removeAdmin: 'removeAdmin',
  updateAdminProfile: 'updateAdminProfile',
  // Full results control (v3)
  deleteResult: 'deleteResult',
  deleteQuiz: 'deleteQuiz',
  getLeaderboard: 'getLeaderboard',
  getStudentPerformance: 'getStudentPerformance',
  // Quiz question management (v5)
  createQuiz: 'createQuiz',
  renameQuiz: 'renameQuiz',
  getQuizQuestionsAdmin: 'getQuizQuestionsAdmin',
  updateQuizQuestions: 'updateQuizQuestions',
  // Notifications (v3)
  createNotification: 'createNotification',
  getNotifications: 'getNotifications',
  getAllNotificationsAdmin: 'getAllNotificationsAdmin',
  deleteNotification: 'deleteNotification',
  // Email delivery (v3)
  sendResultEmail: 'sendResultEmail',
  sendReportEmail: 'sendReportEmail',
  // Certificates (v4)
  issueCertificate: 'issueCertificate',
  getStudentCertificates: 'getStudentCertificates',
  getAllCertificatesAdmin: 'getAllCertificatesAdmin',
  deleteCertificate: 'deleteCertificate',
  // Certificates & Achievements — eligibility engine + approval workflow (v6)
  runEligibilityScan: 'runEligibilityScan',
  getCertificateEligibility: 'getCertificateEligibility',
  approveEligibility: 'approveEligibility',
  rejectEligibility: 'rejectEligibility',
  generateCertificatesFromEligibility: 'generateCertificatesFromEligibility',
  verifyCertificate: 'verifyCertificate',
  getSignatures: 'getSignatures',
  saveSignatures: 'saveSignatures',
  // Email Center (v7)
  sendBulkEmail: 'sendBulkEmail',
  previewEmailAudience: 'previewEmailAudience',
  // Content — Gallery, Advertisements, FAQs, Branding (Phase F)
  getGallery: 'getGallery',
  createGalleryItem: 'createGalleryItem',
  updateGalleryItem: 'updateGalleryItem',
  deleteGalleryItem: 'deleteGalleryItem',
  getAdvertisements: 'getAdvertisements',
  createAdvertisement: 'createAdvertisement',
  updateAdvertisement: 'updateAdvertisement',
  deleteAdvertisement: 'deleteAdvertisement',
  getFaqs: 'getFaqs',
  createFaq: 'createFaq',
  updateFaq: 'updateFaq',
  deleteFaq: 'deleteFaq',
  getBranding: 'getBranding',
  updateBranding: 'updateBranding',
  getPlatformStats: 'getPlatformStats',
  getOverallTopPerformers: 'getOverallTopPerformers'
};

/* ----------------------------------------------------------------------------
   CORE API HELPER
   Uses text/plain to avoid a CORS preflight against Apps Script, which only
   reads e.postData.contents as JSON regardless of the declared content type.
---------------------------------------------------------------------------- */
/* Semester view: students browse ONE semester at a time. 'current' (the default, reset on every login/reload)
   or a previous semester number. The choice is sent with every student data request and the SERVER filters
   and authorises it — switching never changes the student's real enrolment. */
var SemView = { value: 'current', studentId: null };
const SEM_VIEW_ACTIONS = new Set(['getQuizzes', 'getStudentResults', 'getStudentDashboard', 'fxMistakes', 'fxMyConsistency', 'fxPeriodLeaderboard']);
function semViewValue() {
  const s = Session.getStudent(); if (!s) return 'current';
  if (SemView.studentId !== s.studentId) { SemView.studentId = s.studentId; SemView.value = 'current'; }
  return SemView.value;
}
async function apiCall(action, params = {}) {
  try {
    if (SEM_VIEW_ACTIONS.has(action) && params && params.studentId && params.semester === undefined) params = Object.assign({}, params, { semester: semViewValue() });
    const handler = FIREBASE_ACTIONS[action];
    if (!handler) {
      return { success: false, message: 'This feature ("' + action + '") has not been migrated to Firebase yet.', data: {} };
    }
    return await handler(params);
  } catch (err) {
    console.error('apiCall error for action "' + action + '":', err);
    return { success: false, message: 'Error: ' + err.message, data: {} };
  }
}

/* ----------------------------------------------------------------------------
   TOASTS
---------------------------------------------------------------------------- */
function toast(message, type = 'default') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast' + (type !== 'default' ? ' toast-' + type : '');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

/* ----------------------------------------------------------------------------
   CONFIRM MODAL
---------------------------------------------------------------------------- */
function confirmModal(title, body) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById('confirmModal');
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalBody').textContent = body;
    backdrop.classList.remove('hidden');
    const okBtn = document.getElementById('confirmModalOk');
    const cancelBtn = document.getElementById('confirmModalCancel');
    function cleanup(result) {
      backdrop.classList.add('hidden');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      resolve(result);
    }
    function onOk() { cleanup(true); }
    function onCancel() { cleanup(false); }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
  });
}

/* ----------------------------------------------------------------------------
   GENERIC MODAL HELPERS
---------------------------------------------------------------------------- */
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

/* ----------------------------------------------------------------------------
   BUTTON LOADING STATE
---------------------------------------------------------------------------- */
function setBtnLoading(btn, loading) {
  if (!btn) return;
  btn.disabled = loading;
  btn.classList.toggle('is-loading', loading);
}

/* ----------------------------------------------------------------------------
   SMALL UTILITIES
---------------------------------------------------------------------------- */
function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const DEFAULT_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#E2E8F0"/><circle cx="32" cy="24" r="12" fill="#94A3B8"/><path d="M10 56c2-14 14-20 22-20s20 6 22 20" fill="#94A3B8"/></svg>`
);
function photoOrDefault(p) { return (p && String(p).trim().length > 0) ? p : DEFAULT_AVATAR; }

function debounce(fn, wait) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
}

// Resizes/compresses an uploaded image client-side before it is stored as a
// base64 string in the Photo column (keeps the Sheet cell small).
function resizeImageFile(file, maxDim = 180, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxDim) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else if (height > maxDim) { width = Math.round(width * (maxDim / height)); height = maxDim; }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function badge(text, cls) { return `<span class="badge badge-${cls}">${escapeHtml(text)}</span>`; }
function statusBadgeClass(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'approved' || s === 'active' || s === 'true') return 'approved';
  if (s === 'pending') return 'pending';
  if (s === 'rejected') return 'rejected';
  if (s === 'deactivated') return 'deactivated';
  if (s === 'inactive' || s === 'false') return 'inactive';
  return 'pending';
}

function fmtPct(n) { const v = Number(n); return isNaN(v) ? '—' : v.toFixed(2) + '%'; }

// Wires a .filter-pill-group container: clicking a button sets the
// container's data-value, toggles the active state, and runs onChange.
function initFilterPillGroup(containerId, onChange) {
  const group = document.getElementById(containerId);
  if (!group || group.dataset.wired) return;
  group.dataset.wired = 'true';
  group.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      group.querySelectorAll('button').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      group.dataset.value = btn.dataset.filterValue || '';
      onChange(group.dataset.value);
    });
  });
}

/* ---------------------------------------------------------------------------
   LIGHTWEIGHT SVG CHARTS — no external library. Used for admin analytics
   and the student history chart view.
--------------------------------------------------------------------------- */
function buildBarChartSVG(title, labels, values, opts) {
  opts = opts || {};
  const max = opts.max || Math.max(10, ...values.map(v => v || 0));
  const w = Math.max(360, labels.length * 70);
  const h = 220, padL = 34, padB = 46, padT = 14, chartH = h - padT - padB;
  const barW = (w - padL - 20) / labels.length * 0.6;
  const step = (w - padL - 20) / labels.length;
  const color = opts.color || 'var(--color-primary)';
  const bars = values.map((v, i) => {
    const bh = Math.max(2, (Math.min(v, max) / max) * chartH);
    const x = padL + i * step + (step - barW) / 2;
    const y = padT + chartH - bh;
    const label = (labels[i] || '').length > 10 ? labels[i].slice(0, 9) + '…' : labels[i];
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${color}"><title>${labels[i]}: ${v}</title></rect>
      <text x="${(x + barW / 2).toFixed(1)}" y="${(padT + chartH + 16).toFixed(1)}" text-anchor="middle">${label}</text>
      <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-weight="700">${opts.format ? opts.format(v) : v}</text>`;
  }).join('');
  const gridLines = [0, 0.5, 1].map(f => {
    const y = padT + chartH * (1 - f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 20}" y2="${y.toFixed(1)}" stroke="var(--color-border)" stroke-width="1"/>`;
  }).join('');
  return `<div class="simple-chart"><p class="simple-chart-title">${escapeHtml(title)}</p>
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="220" preserveAspectRatio="xMinYMid meet">${gridLines}${bars}</svg></div>`;
}

function buildLineChartSVG(title, labels, values, opts) {
  opts = opts || {};
  const max = opts.max || 100;
  const w = Math.max(360, labels.length * 60), h = 200, padL = 34, padB = 34, padT = 14, chartW = w - padL - 20, chartH = h - padT - padB;
  const stepX = labels.length > 1 ? chartW / (labels.length - 1) : 0;
  const points = values.map((v, i) => {
    const x = padL + i * stepX;
    const y = padT + chartH - (Math.min(v, max) / max) * chartH;
    return { x, y, v };
  });
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${path} L${points[points.length - 1].x.toFixed(1)},${(padT + chartH).toFixed(1)} L${padL},${(padT + chartH).toFixed(1)} Z`;
  const dots = points.map((p, i) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="var(--color-gold)"><title>${labels[i]}: ${p.v}%</title></circle>`).join('');
  const gridLines = [0, 0.5, 1].map(f => {
    const y = padT + chartH * (1 - f);
    return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - 20}" y2="${y.toFixed(1)}" stroke="var(--color-border)" stroke-width="1"/>`;
  }).join('');
  return `<div class="simple-chart"><p class="simple-chart-title">${escapeHtml(title)}</p>
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="200" preserveAspectRatio="xMinYMid meet">
      ${gridLines}
      <path d="${areaPath}" fill="var(--color-primary-50)"/>
      <path d="${path}" fill="none" stroke="var(--color-primary)" stroke-width="2.5"/>
      ${dots}
    </svg></div>`;
}

/* ============================================================================
   SESSION MANAGEMENT
   ============================================================================ */
const Session = {
  getStudent() { try { return JSON.parse(localStorage.getItem('aryStudent')); } catch { return null; } },
  setStudent(obj) { localStorage.setItem('aryStudent', JSON.stringify(obj)); },
  clearStudent() { localStorage.removeItem('aryStudent'); },
  getAdmin() { try { return JSON.parse(localStorage.getItem('aryAdmin')); } catch { return null; } },
  setAdmin(obj) { localStorage.setItem('aryAdmin', JSON.stringify(obj)); },
  clearAdmin() { localStorage.removeItem('aryAdmin'); }
};

/* ============================================================================
   ROUTER
   ============================================================================ */
const PUBLIC_SECTIONS = ['home', 'contact', 'gallery', 'faqs', 'student-login', 'student-register', 'admin-login', 'verify'];
const STUDENT_SECTIONS = ['student-dashboard', 'student-quizzes', 'student-attempt', 'student-results', 'student-history', 'student-leaderboard', 'student-notifications', 'student-certificates', 'student-gallery', 'student-faqs', 'student-profile', 'student-contact'];
const ADMIN_SECTIONS = ['admin-dashboard', 'admin-students', 'admin-quizzes', 'admin-review', 'admin-results', 'admin-leaderboard', 'admin-analytics', 'admin-announcements', 'admin-notifications', 'admin-certificates', 'admin-email', 'admin-performance', 'admin-contacts', 'admin-gallery', 'admin-advertisements', 'admin-faqs', 'admin-branding', 'admin-management', 'admin-profile'];

const STUDENT_TITLES = {
  'student-dashboard': 'Dashboard', 'student-quizzes': 'Available Quizzes', 'student-attempt': 'Quiz in Progress',
  'student-results': 'Results', 'student-history': 'Quiz History', 'student-leaderboard': 'Leaderboard',
  'student-notifications': 'Notifications', 'student-certificates': 'Certificates', 'student-gallery': 'Gallery',
  'student-faqs': 'FAQs', 'student-profile': 'Profile', 'student-contact': 'Contact'
};
const ADMIN_TITLES = {
  'admin-dashboard': 'Dashboard', 'admin-students': 'Students', 'admin-quizzes': 'Quizzes', 'admin-review': 'Quiz Review',
  'admin-results': 'Results', 'admin-leaderboard': 'Leaderboard', 'admin-analytics': 'Analytics', 'admin-announcements': 'Announcements',
  'admin-notifications': 'Notifications', 'admin-certificates': 'Certificates', 'admin-email': 'Email Center', 'admin-performance': 'Student Performance',
  'admin-contacts': 'Contacts', 'admin-gallery': 'Gallery', 'admin-advertisements': 'Advertisements',
  'admin-faqs': 'FAQs', 'admin-branding': 'Branding', 'admin-management': 'Admin Management', 'admin-profile': 'My Profile'
};

function hideAll() {
  PUBLIC_SECTIONS.forEach(s => document.getElementById('section-' + s)?.classList.add('hidden'));
  document.getElementById('studentApp').classList.add('hidden');
  document.getElementById('adminApp').classList.add('hidden');
  document.getElementById('publicHeader').classList.remove('hidden');
  document.getElementById('publicFooter').classList.remove('hidden');
}

async function navigate(name) {
  if (PUBLIC_SECTIONS.includes(name)) {
    hideAll();
    document.getElementById('section-' + name).classList.remove('hidden');
    if (name === 'contact') renderPublicContact();
    if (name === 'gallery') renderGallery('galleryGridPublic');
    if (name === 'faqs') renderFaqs('faqListPublic');
    if (name === 'home') renderHomepageWidgets();
    window.scrollTo(0, 0);
    closeMobileNav();
    return;
  }

  if (STUDENT_SECTIONS.includes(name)) {
    const student = Session.getStudent();
    if (!student) { toast('Please log in as a student first.', 'warning'); navigate('student-login'); return; }
    hideAll();
    document.getElementById('publicHeader').classList.add('hidden');
    document.getElementById('publicFooter').classList.add('hidden');
    document.getElementById('studentApp').classList.remove('hidden');
    document.querySelectorAll('#studentSidebar .sidebar-nav a').forEach(a => a.classList.toggle('is-active', a.dataset.nav === name));
    document.getElementById('studentTopbarTitle').textContent = STUDENT_TITLES[name] || '';
    document.querySelectorAll('#studentApp .content-section').forEach(s => s.classList.add('hidden'));
    closeSidebar('studentSidebar');
    const map = {
      'student-dashboard': 'studentSectionDashboard', 'student-quizzes': 'studentSectionQuizzes',
      'student-attempt': 'studentSectionAttempt', 'student-results': 'studentSectionResults',
      'student-history': 'studentSectionHistory', 'student-leaderboard': 'studentSectionLeaderboard',
      'student-notifications': 'studentSectionNotifications', 'student-certificates': 'studentSectionCertificates',
      'student-gallery': 'studentSectionGallery', 'student-faqs': 'studentSectionFaqs',
      'student-profile': 'studentSectionProfile', 'student-contact': 'studentSectionContact', 'student-growth': 'studentSectionGrowth', 'student-semester': 'studentSectionSemester'
    };
    document.getElementById(map[name]).classList.remove('hidden');
    if (name === 'student-dashboard') loadStudentDashboard();
    if (name === 'student-growth') loadStudentGrowth();
    if (name === 'student-semester') loadStudentSemester();
    window.__lastStudentNav = name;
    if (name === 'student-quizzes') loadStudentQuizzes();
    if (name === 'student-results') loadStudentResults();
    if (name === 'student-history') loadStudentHistory();
    if (name === 'student-leaderboard') loadStudentLeaderboard();
    if (name === 'student-notifications') loadStudentNotifications();
    if (name === 'student-certificates') loadStudentCertificates();
    if (name === 'student-gallery') renderGallery('galleryGridStudent');
    if (name === 'student-faqs') renderFaqs('faqListStudent');
    if (name === 'student-profile') loadStudentProfile();
    if (name === 'student-contact') renderContactCards('contactCardsStudent');
    window.scrollTo(0, 0);
    return;
  }

  if (ADMIN_SECTIONS.includes(name)) {
    const admin = Session.getAdmin();
    if (!admin) { toast('Please log in as an admin first.', 'warning'); navigate('admin-login'); return; }
    hideAll();
    document.getElementById('publicHeader').classList.add('hidden');
    document.getElementById('publicFooter').classList.add('hidden');
    document.getElementById('adminApp').classList.remove('hidden');
    document.querySelectorAll('#adminSidebar .sidebar-nav a').forEach(a => a.classList.toggle('is-active', a.dataset.nav === name));
    document.getElementById('adminTopbarTitle').textContent = ADMIN_TITLES[name] || '';
    document.querySelectorAll('#adminApp .content-section').forEach(s => s.classList.add('hidden'));
    closeSidebar('adminSidebar');
    const map = {
      'admin-dashboard': 'adminSectionDashboard', 'admin-students': 'adminSectionStudents',
      'admin-quizzes': 'adminSectionQuizzes', 'admin-review': 'adminSectionReview',
      'admin-results': 'adminSectionResults', 'admin-leaderboard': 'adminSectionLeaderboard',
      'admin-analytics': 'adminSectionAnalytics',
      'admin-announcements': 'adminSectionAnnouncements', 'admin-notifications': 'adminSectionNotifications',
      'admin-certificates': 'adminSectionCertificates', 'admin-email': 'adminSectionEmail',
      'admin-performance': 'adminSectionPerformance', 'admin-contacts': 'adminSectionContacts',
      'admin-gallery': 'adminSectionGallery', 'admin-advertisements': 'adminSectionAdvertisements',
      'admin-faqs': 'adminSectionFaqs', 'admin-branding': 'adminSectionBranding',
      'admin-management': 'adminSectionAdmins', 'admin-profile': 'adminSectionProfile', 'admin-growth': 'adminSectionGrowth'
    };
    document.getElementById(map[name]).classList.remove('hidden');
    if (name === 'admin-dashboard') loadAdminDashboard();
    if (name === 'admin-growth') loadAdminGrowth();
    if (name === 'admin-email') updateEmailAudienceCount();
    if (name === 'admin-students') loadAdminStudents();
    if (name === 'admin-quizzes') loadAdminQuizzes();
    if (name === 'admin-review') loadAdminReview();
    if (name === 'admin-results') loadAdminResults();
    if (name === 'admin-leaderboard') loadAdminLeaderboard();
    if (name === 'admin-analytics') loadAdminAnalytics();
    if (name === 'admin-announcements') loadAdminAnnouncements();
    if (name === 'admin-notifications') loadAdminNotifications();
    if (name === 'admin-certificates') loadCertEligibility('PendingReview');
    if (name === 'admin-contacts') loadAdminContacts();
    if (name === 'admin-gallery') loadAdminGallery();
    if (name === 'admin-advertisements') loadAdminAdvertisements();
    if (name === 'admin-faqs') loadAdminFaqs();
    if (name === 'admin-branding') loadAdminBranding();
    if (name === 'admin-management') loadAdminManagement();
    if (name === 'admin-profile') loadAdminProfile();
    window.scrollTo(0, 0);
    return;
  }
}

function closeMobileNav() { document.getElementById('mobileNavPanel').classList.add('hidden'); }
function closeSidebar(id) { document.getElementById(id).classList.remove('is-open'); }

document.addEventListener('click', (e) => {
  const navEl = e.target.closest('[data-nav]');
  if (navEl) {
    e.preventDefault();
    navigate(navEl.dataset.nav);
    return;
  }
  const scrollEl = e.target.closest('[data-scroll]');
  if (scrollEl) {
    e.preventDefault();
    const targetId = scrollEl.dataset.scroll;
    const filter = scrollEl.dataset.scrollFilter;
    navigate('home').then(() => {
      setTimeout(() => {
        if (filter) {
          const group = document.getElementById('homeTestTypeFilter');
          const btn = group?.querySelector(`button[data-filter-value="${filter}"]`);
          if (btn) btn.click();
        }
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    });
    closeMobileNav();
  }
});

document.getElementById('mobileNavToggle').addEventListener('click', () => {
  document.getElementById('mobileNavPanel').classList.toggle('hidden');
});
document.getElementById('studentSidebarToggle').addEventListener('click', () => {
  document.getElementById('studentSidebar').classList.toggle('is-open');
});
document.getElementById('adminSidebarToggle').addEventListener('click', () => {
  document.getElementById('adminSidebar').classList.toggle('is-open');
});

/* ============================================================================
   PUBLIC / STUDENT: CONTACT (backed by the real getContacts action)
   ============================================================================ */
async function renderContactCards(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getContacts, {});
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const contacts = res.data.contacts || [];
  if (contacts.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No contact details yet</h4></div>`; return; }
  el.innerHTML = contacts.map(c => `
    <div class="contact-card">
      <h4>${escapeHtml(c.Name)}</h4>
      <p>${escapeHtml(c.Role || '')}</p>
      <div class="row-actions">
        ${c.Phone ? `<a class="btn btn-outline btn-sm" href="tel:${escapeHtml(String(c.Phone).replace(/\s/g, ''))}">Call</a>` : ''}
        ${c.WhatsApp ? `<a class="btn btn-success btn-sm" href="https://wa.me/${escapeHtml(String(c.WhatsApp).replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        ${c.Email ? `<a class="btn btn-ghost btn-sm" href="mailto:${escapeHtml(c.Email)}">Email</a>` : ''}
      </div>
    </div>
  `).join('');
}
function renderPublicContact() { renderContactCards('contactCardsPublic'); }

let galleryLightboxList = [];
let galleryLightboxIndex = 0;

function renderGalleryLightboxSlide() {
  const g = galleryLightboxList[galleryLightboxIndex];
  document.getElementById('galleryLightboxImg').src = g.ImageUrl;
  document.getElementById('galleryLightboxTitle').textContent = g.Title || '';
  document.getElementById('galleryLightboxCounter').textContent = (galleryLightboxIndex + 1) + ' / ' + galleryLightboxList.length;
}
function openGalleryLightbox(list, startIndex) {
  galleryLightboxList = list;
  galleryLightboxIndex = startIndex;
  renderGalleryLightboxSlide();
  document.getElementById('galleryLightbox').classList.remove('hidden');
}
document.getElementById('galleryLightboxClose').addEventListener('click', () => document.getElementById('galleryLightbox').classList.add('hidden'));
document.getElementById('galleryLightbox').addEventListener('click', (e) => { if (e.target.id === 'galleryLightbox') e.currentTarget.classList.add('hidden'); });
document.getElementById('galleryLightboxPrev').addEventListener('click', () => {
  galleryLightboxIndex = (galleryLightboxIndex - 1 + galleryLightboxList.length) % galleryLightboxList.length;
  renderGalleryLightboxSlide();
});
document.getElementById('galleryLightboxNext').addEventListener('click', () => {
  galleryLightboxIndex = (galleryLightboxIndex + 1) % galleryLightboxList.length;
  renderGalleryLightboxSlide();
});
document.addEventListener('keydown', (e) => {
  if (document.getElementById('galleryLightbox').classList.contains('hidden')) return;
  if (e.key === 'Escape') document.getElementById('galleryLightbox').classList.add('hidden');
  if (e.key === 'ArrowLeft') document.getElementById('galleryLightboxPrev').click();
  if (e.key === 'ArrowRight') document.getElementById('galleryLightboxNext').click();
});

async function renderGallery(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getGallery, {});
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.gallery || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No photos yet</h4></div>`; return; }
  el.innerHTML = rows.map((g, i) => `
    <div class="gallery-card" data-idx="${i}">
      <img src="${escapeHtml(g.ImageUrl)}" alt="${escapeHtml(g.Title)}">
      <div class="gallery-card-body">
        <h4>${escapeHtml(g.Title)}</h4>
        ${g.Caption ? `<p>${escapeHtml(g.Caption)}</p>` : ''}
        ${g.Category ? `<span class="gallery-card-cat">${escapeHtml(g.Category)}</span>` : ''}
      </div>
    </div>
  `).join('');
  el.querySelectorAll('.gallery-card').forEach(card => {
    card.addEventListener('click', () => openGalleryLightbox(rows, Number(card.dataset.idx)));
  });
}

async function renderFaqs(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getFaqs, {});
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.faqs || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No FAQs yet</h4></div>`; return; }

  const groups = {};
  rows.forEach(f => { const cat = f.Category || 'General'; (groups[cat] = groups[cat] || []).push(f); });

  el.innerHTML = Object.keys(groups).map(cat => `
    ${Object.keys(groups).length > 1 ? `<div class="faq-category-label">${escapeHtml(cat)}</div>` : ''}
    ${groups[cat].map((f, i) => `
      <div class="faq-item">
        <button type="button" class="faq-question" data-faq-toggle>${escapeHtml(f.Question)}</button>
        <div class="faq-answer">${escapeHtml(f.Answer)}</div>
      </div>
    `).join('')}
  `).join('');

  el.querySelectorAll('[data-faq-toggle]').forEach(btn => {
    btn.addEventListener('click', () => btn.closest('.faq-item').classList.toggle('is-open'));
  });
}

let adBarList = [];
let adBarIndex = 0;
let adBarTimer = null;
let adBarDismissed = false;

function renderAdBarSlide() {
  if (adBarList.length === 0) return;
  const a = adBarList[adBarIndex];
  document.getElementById('adBarImg').src = a.ImageUrl;
  document.getElementById('adBarTitle').textContent = a.Title;
  const link = document.getElementById('adBarLink');
  if (a.LinkUrl) { link.href = a.LinkUrl; link.style.pointerEvents = ''; }
  else { link.removeAttribute('href'); link.style.pointerEvents = 'none'; }
  document.querySelectorAll('#adBarDots span').forEach((dot, i) => dot.classList.toggle('is-active', i === adBarIndex));
}

async function initAdBar() {
  const res = await apiCall(API_ACTIONS.getAdvertisements, {});
  if (!res.success || adBarDismissed) return;
  adBarList = res.data.advertisements || [];
  if (adBarList.length === 0) return;

  const dots = document.getElementById('adBarDots');
  dots.innerHTML = adBarList.length > 1 ? adBarList.map(() => '<span></span>').join('') : '';
  document.getElementById('adBarPrevBtn').classList.toggle('hidden', adBarList.length < 2);
  document.getElementById('adBarNextBtn').classList.toggle('hidden', adBarList.length < 2);
  adBarIndex = 0;
  renderAdBarSlide();
  document.getElementById('adBarGlobal').classList.remove('hidden');
  document.body.classList.add('has-ad-bar');

  if (adBarTimer) clearInterval(adBarTimer);
  if (adBarList.length > 1) {
    adBarTimer = setInterval(() => {
      adBarIndex = (adBarIndex + 1) % adBarList.length;
      renderAdBarSlide();
    }, 8000);
  }
}
document.getElementById('adBarCloseBtn').addEventListener('click', () => {
  adBarDismissed = true;
  if (adBarTimer) clearInterval(adBarTimer);
  document.getElementById('adBarGlobal').classList.add('hidden');
  document.body.classList.remove('has-ad-bar');
});
document.getElementById('adBarPrevBtn').addEventListener('click', () => {
  if (adBarList.length < 2) return;
  adBarIndex = (adBarIndex - 1 + adBarList.length) % adBarList.length;
  renderAdBarSlide();
});
document.getElementById('adBarNextBtn').addEventListener('click', () => {
  if (adBarList.length < 2) return;
  adBarIndex = (adBarIndex + 1) % adBarList.length;
  renderAdBarSlide();
});

/* Shows the saved logo in every place the brand mark appears (public header, both sidebars,
   login/registration headers). With no logo it restores the original built-in mark. */
function applyLogoEverywhere(url) {
  const pub = document.getElementById('publicBrandLogo'), mark = document.getElementById('publicBrandMark');
  if (url) { pub.src = url; pub.classList.remove('hidden'); mark.classList.add('hidden'); }
  else { pub.removeAttribute('src'); pub.classList.add('hidden'); mark.classList.remove('hidden'); }
  document.querySelectorAll('.brand-mark').forEach(el => {
    if (el.dataset.orig === undefined) el.dataset.orig = el.innerHTML;
    el.innerHTML = url ? '<img src="' + url + '" alt="Logo" style="width:100%;height:100%;object-fit:contain;border-radius:inherit;background:#fff;padding:3px">' : el.dataset.orig;
  });
}

async function applyBranding() {
  const res = await apiCall(API_ACTIONS.getBranding, {});
  if (!res.success) return;
  const b = res.data.branding || {};
  if (b.SiteName) {
    document.title = b.SiteName + ' — Assessment Platform';
    document.getElementById('publicBrandText').textContent = b.SiteName;
    document.getElementById('footerSiteName').textContent = b.SiteName;
    document.querySelectorAll('.brand-text').forEach(el => { el.textContent = b.SiteName; });
  }
  applyLogoEverywhere(b.LogoUrl || '');
  if (b.FaviconUrl) document.getElementById('faviconLink').setAttribute('href', b.FaviconUrl);
  if (b.PrimaryColor) document.documentElement.style.setProperty('--color-primary', b.PrimaryColor);
  if (b.AccentColor) document.documentElement.style.setProperty('--color-gold', b.AccentColor);

  const socialEl = document.getElementById('footerSocialLinks');
  const socialLinks = [];
  if (b.FacebookUrl) socialLinks.push(`<a href="${escapeHtml(b.FacebookUrl)}" target="_blank" rel="noopener">Facebook</a>`);
  if (b.InstagramUrl) socialLinks.push(`<a href="${escapeHtml(b.InstagramUrl)}" target="_blank" rel="noopener">Instagram</a>`);
  if (b.YoutubeUrl) socialLinks.push(`<a href="${escapeHtml(b.YoutubeUrl)}" target="_blank" rel="noopener">YouTube</a>`);
  if (b.ContactEmail) socialLinks.push(`<a href="mailto:${escapeHtml(b.ContactEmail)}">${escapeHtml(b.ContactEmail)}</a>`);
  socialEl.innerHTML = socialLinks.join('');
}
document.getElementById('footerYear').textContent = new Date().getFullYear();

async function renderHomepageWidgets() {
  // Available tests (with Regular/Mock filter)
  const testsEl = document.getElementById('homeAvailableTests');
  const renderTests = () => {
    const filter = document.getElementById('homeTestTypeFilter').dataset.value || '';
    const list = (homeQuizzesCache || []).filter(q => !filter || q.quizType === filter);
    if (list.length === 0) { testsEl.innerHTML = `<div class="empty-state">No tests available right now — check back soon.</div>`; return; }
    testsEl.innerHTML = list.slice(0, 8).map(q => `
      <div class="home-test-row">
        <div class="home-test-row-main">
          <strong>${escapeHtml(q.quizName)}</strong>
          <span>${q.subject ? escapeHtml(q.subject) + ' • ' : ''}${escapeHtml(q.quizType || 'Regular')} • ${q.questionCount} questions • ${q.durationMinutes} min</span>
        </div>
        <span class="home-test-status">Available Now</span>
      </div>
    `).join('');
  };
  if (!homeQuizzesCache) {
    const res = await apiCall(API_ACTIONS.getQuizzes, {});
    homeQuizzesCache = res.success ? (res.data.quizzes || []) : [];
  }
  renderTests();
  initFilterPillGroup('homeTestTypeFilter', renderTests);

  // Latest announcements (3 most recent)
  const annEl = document.getElementById('homeAnnouncementsList');
  const annRes = await apiCall(API_ACTIONS.getAnnouncements, {});
  const anns = (annRes.success ? annRes.data.announcements || [] : []).slice(-3).reverse();
  annEl.innerHTML = anns.length
    ? anns.map(a => `<div class="announcement-item"><h4>${escapeHtml(a.Title)}</h4><p>${escapeHtml(a.Message)}</p><time>${escapeHtml(a.Date || '')}</time></div>`).join('')
    : `<div class="empty-state">No announcements yet.</div>`;

  // Platform stats
  const statsRes = await apiCall(API_ACTIONS.getPlatformStats, {});
  if (statsRes.success) {
    document.getElementById('bandTotalStudents').textContent = statsRes.data.totalStudents + '+';
    document.getElementById('bandTotalQuizzes').textContent = statsRes.data.totalQuizzes + '+';
    document.getElementById('bandTotalCertificates').textContent = statsRes.data.totalCertificates + '+';
  }

  // Gallery preview (first 6)
  const galRes = await apiCall(API_ACTIONS.getGallery, {});
  const galEl = document.getElementById('homeGalleryPreview');
  const galRows = (galRes.success ? galRes.data.gallery || [] : []).slice(0, 6);
  galEl.innerHTML = galRows.length
    ? galRows.map((g, i) => `<div class="gallery-card" data-idx="${i}"><img src="${escapeHtml(g.ImageUrl)}" alt="${escapeHtml(g.Title)}"><div class="gallery-card-body"><h4>${escapeHtml(g.Title)}</h4></div></div>`).join('')
    : `<div class="empty-state">No photos yet.</div>`;
  galEl.querySelectorAll('.gallery-card').forEach(card => {
    card.addEventListener('click', () => openGalleryLightbox(galRows, Number(card.dataset.idx)));
  });
}
let homeQuizzesCache = null;

/* ============================================================================
   STUDENT: REGISTRATION
   ============================================================================ */
let regPhotoData = '';
document.getElementById('regPhotoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    regPhotoData = await resizeImageFile(file);
    document.getElementById('regPhotoPreview').src = regPhotoData;
  } catch { toast('Could not read that image.', 'error'); }
});
document.getElementById('regPhotoPreview').src = DEFAULT_AVATAR;

document.getElementById('studentRegisterForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('studentRegisterError');
  const okEl = document.getElementById('studentRegisterSuccess');
  errEl.classList.add('hidden'); okEl.classList.add('hidden');

  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const semester = document.getElementById('regSemester').value;
  const className = semester ? ('BSN - Semester ' + semester) : '';
  const pw = document.getElementById('regPassword').value;
  const pw2 = document.getElementById('regConfirmPassword').value;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errEl.textContent = 'Please enter a valid email address.'; errEl.classList.remove('hidden'); return; }
  if (!semester) { errEl.textContent = 'Please select your semester.'; errEl.classList.remove('hidden'); return; }
  if (pw !== pw2) { errEl.textContent = 'Passwords do not match.'; errEl.classList.remove('hidden'); return; }
  if (pw.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; errEl.classList.remove('hidden'); return; }
  if (!regPhotoData) { errEl.textContent = 'Profile Picture Required – Please upload your profile picture to complete your registration.'; errEl.classList.remove('hidden'); return; }

  const btn = document.getElementById('studentRegisterBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.registerStudent, { name, email, password: pw, class: className, photo: regPhotoData });
  setBtnLoading(btn, false);

  if (res.success) {
    okEl.textContent = res.message || 'Registration submitted. Waiting for admin approval.';
    okEl.classList.remove('hidden');
    e.target.reset();
    regPhotoData = '';
    document.getElementById('regPhotoPreview').src = DEFAULT_AVATAR;
    toast('Account created — waiting for approval.', 'success');
  } else {
    errEl.textContent = res.message || 'Registration failed.';
    errEl.classList.remove('hidden');
  }
});

/* ============================================================================
   STUDENT: LOGIN / LOGOUT
   ============================================================================ */
document.getElementById('studentLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('studentLoginError');
  errEl.classList.add('hidden');
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn = document.getElementById('studentLoginBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.studentLogin, { email, password });
  setBtnLoading(btn, false);

  if (res.success) {
    Session.setStudent(res.data);
    toast(`Welcome back, ${res.data.name}.`, 'success');
    e.target.reset();
    applyStudentSessionToUI();
    navigate('student-dashboard');
    requestNotificationPermission();
    startNotificationPolling();
  } else {
    errEl.textContent = res.message || 'Login failed.';
    errEl.classList.remove('hidden');
  }
});

function applyStudentSessionToUI() {
  const s = Session.getStudent();
  if (!s) return;
  document.getElementById('studentSidebarName').textContent = s.name || '—';
  document.getElementById('studentSidebarClass').textContent = s.className || '—';
  document.getElementById('studentSidebarPhoto').src = photoOrDefault(s.photo);
}

document.getElementById('missingPhotoBtn').addEventListener('click', () => navigate('student-profile'));

document.getElementById('studentLogoutBtn').addEventListener('click', async () => {
  const ok = await confirmModal('Log out?', 'You will need to log in again to access your quizzes.');
  if (!ok) return;
  await apiCall(API_ACTIONS.studentLogout, {});
  Session.clearStudent();
  stopNotificationPolling();
  toast('Logged out.', 'default');
  navigate('student-login');
});

/* ============================================================================
   STUDENT: DASHBOARD
   ============================================================================ */
async function loadStudentDashboard() {
  const s = Session.getStudent();
  applyStudentSessionToUI();
  document.getElementById('dashPhoto').src = photoOrDefault(s.photo);
  document.getElementById('dashWelcome').textContent = `Welcome back, ${s.name}`;
  document.getElementById('missingPhotoBanner').classList.toggle('hidden', !!s.photo);

  const grid = document.getElementById('studentStatGrid');
  grid.innerHTML = `<div class="empty-state">Loading your stats…</div>`;
  const res = await apiCall(API_ACTIONS.getStudentDashboard, { studentId: s.studentId });
  if (!res.success) { grid.innerHTML = `<div class="empty-state">${escapeHtml(res.message || 'Could not load dashboard.')}</div>`; return; }
  const d = res.data;
  grid.innerHTML = `
    <div class="stat-card"><div class="stat-label">Quizzes Taken</div><div class="stat-value">${d.quizzesTaken ?? 0}</div></div>
    <div class="stat-card"><div class="stat-label">Average Score</div><div class="stat-value">${fmtPct(d.averagePercentage)}</div></div>
    <div class="stat-card"><div class="stat-label">Available Quizzes</div><div class="stat-value">${d.availableQuizzes ?? 0}</div></div>
    <div class="stat-card"><div class="stat-label">Best Result</div><div class="stat-value">${d.bestResult ? fmtPct(d.bestResult.Percentage) : '—'}</div><div class="stat-sub">${d.bestResult ? escapeHtml(d.bestResult.QuizName) : 'No attempts yet'}</div></div>
  `;

  const recentEl = document.getElementById('dashRecentResults');
  if (!d.recentResults || d.recentResults.length === 0) {
    recentEl.innerHTML = `<div class="empty-state"><h4>No results yet</h4><p>Take a quiz to see it here.</p></div>`;
  } else {
    recentEl.innerHTML = renderResultsTable(d.recentResults);
  }

  const annEl = document.getElementById('dashAnnouncements');
  const annRes = await apiCall(API_ACTIONS.getAnnouncements, {});
  const anns = (annRes.success && annRes.data.announcements) ? annRes.data.announcements : [];
  annEl.innerHTML = anns.length === 0
    ? `<div class="empty-state"><h4>No announcements</h4></div>`
    : anns.map(a => `<div class="announcement-item"><h4>${escapeHtml(a.Title)}</h4><p>${escapeHtml(a.Message)}</p><time>${escapeHtml(a.Date)}</time></div>`).join('');

  loadTopPerformers(s.studentId);
  if (typeof renderStudentCharts === 'function') renderStudentCharts(s.studentId);
  if (typeof fxCheckCelebration === 'function') fxCheckCelebration();
}

async function loadTopPerformers(studentId, listElId = 'topPerformersList') {
  const listEl = document.getElementById(listElId);
  const standingEl = document.getElementById('yourStandingRow');
  listEl.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getOverallTopPerformers, studentId ? { studentId } : {});
  if (!res.success) { listEl.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const d = res.data;
  const medals = ['🥇', '🥈', '🥉'];

  if (!d.top3 || d.top3.length === 0) {
    listEl.innerHTML = `<div class="empty-state"><h4>No overall leaderboard yet</h4><p>Nobody has completed all ${d.totalPublishedQuizzes} published quiz(zes) yet.</p></div>`;
  } else {
    listEl.innerHTML = d.top3.map((t, i) => `
      <div class="top-performer-row ${studentId && t.studentId === studentId ? 'is-you' : ''}">
        <span class="top-performer-rank">${medals[i] || (i + 1)}</span>
        <img class="top-performer-photo" src="${photoOrDefault(t.photo)}" alt="">
        <div class="top-performer-info"><strong>${escapeHtml(t.name)}</strong><span>${t.quizzesAttempted} quizzes attempted</span></div>
        <span class="top-performer-score">${fmtPct(t.averagePercentage)}</span>
      </div>
    `).join('');
  }

  if (d.you) {
    standingEl.classList.remove('hidden');
    if (d.you.quizzesAttempted === 0) {
      standingEl.textContent = `You haven't attempted any quizzes yet — take one to see your standing here.`;
    } else if (d.you.rank === 1) {
      standingEl.textContent = `🎉 You're #1 overall, with an average of ${fmtPct(d.you.averagePercentage)}!`;
    } else if (!d.you.attemptedAll) {
      standingEl.textContent = `Your average so far: ${fmtPct(d.you.averagePercentage)} across ${d.you.quizzesAttempted}/${d.totalPublishedQuizzes} published quizzes. Attempt the rest to qualify for the overall leaderboard.`;
    } else {
      standingEl.textContent = `Your average: ${fmtPct(d.you.averagePercentage)} — ${fmtPct(d.you.gapFromTop)} behind the #1 spot.`;
    }
  } else {
    standingEl.classList.add('hidden');
  }
}

function renderResultsTable(rows) {
  if (!rows || rows.length === 0) return `<div class="empty-state"><h4>No results</h4></div>`;
  return `<table><thead><tr><th>Quiz</th><th>Score</th><th>Percentage</th><th>Date</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${escapeHtml(r.QuizName)}</td><td>${escapeHtml(r.Score)}/${escapeHtml(r.TotalQuestions)}</td><td>${fmtPct(r.Percentage)}</td><td>${escapeHtml(r.Date)} ${escapeHtml(r.Time || '')}</td></tr>`).join('')}
  </tbody></table>`;
}

/* ============================================================================
   STUDENT: AVAILABLE QUIZZES
   ============================================================================ */
let studentQuizzesCache = [];

async function loadStudentQuizzes() {
  const grid = document.getElementById('studentQuizGrid');
  grid.innerHTML = `<div class="empty-state">Loading quizzes…</div>`;
  const res = await apiCall(API_ACTIONS.getQuizzes, { studentId: Session.getStudent().studentId });
  if (!res.success) { grid.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  studentQuizzesCache = res.data.quizzes || [];

  const subjectSelect = document.getElementById('quizFilterSubject');
  const subjects = [...new Set(studentQuizzesCache.map(q => q.subject).filter(Boolean))].sort();
  subjectSelect.innerHTML = `<option value="">All Subjects</option>` + subjects.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');

  renderStudentQuizGrid();
}
function renderStudentQuizGrid() {
  const grid = document.getElementById('studentQuizGrid');
  const subjectFilter = document.getElementById('quizFilterSubject').value;
  const typeFilter = document.getElementById('quizFilterType').dataset.value || '';
  const quizzes = studentQuizzesCache.filter(q =>
    (!subjectFilter || q.subject === subjectFilter) && (!typeFilter || q.quizType === typeFilter)
  );
  if (quizzes.length === 0) { grid.innerHTML = `<div class="empty-state"><h4>No quizzes match this filter</h4></div>`; return; }
  grid.innerHTML = quizzes.map(q => `
    <div class="quiz-card">
      <div class="quiz-card-top">
        <h3>${escapeHtml(q.quizName)}</h3>
        ${badge(q.quizType || 'Regular', q.quizType === 'Mock' ? 'pending' : 'approved')}
      </div>
      <div class="quiz-meta-row">
        ${q.subject ? `<span>📘 ${escapeHtml(q.subject)}</span>` : ''}
        <span>📝 ${q.questionCount} questions</span>
        <span>⏱ ${q.durationMinutes} min</span>
        ${q.expiryDate ? `<span>📅 Expires ${escapeHtml(q.expiryDate)} ${escapeHtml(q.expiryTime || '')}</span>` : ''}
      </div>
      ${q.readOnly ? `<button class="btn btn-outline btn-block" disabled title="Previous semester — read-only">📖 Previous semester · view only</button>` : `<button class="btn btn-primary btn-block start-quiz-btn" data-quiz="${escapeHtml(q.quizName)}">Start Quiz</button>`}
    </div>
  `).join('');

  grid.querySelectorAll('.start-quiz-btn').forEach(btn => {
    btn.addEventListener('click', () => startQuizAttempt(btn.dataset.quiz));
  });
}
document.getElementById('quizFilterSubject').addEventListener('change', renderStudentQuizGrid);
initFilterPillGroup('quizFilterType', renderStudentQuizGrid);
document.getElementById('refreshQuizzesBtn').addEventListener('click', loadStudentQuizzes);

/* ============================================================================
   STUDENT: QUIZ ATTEMPT
   ============================================================================ */
const Attempt = {
  quizName: '', questions: [], answers: {}, review: {}, index: 0,
  durationSeconds: 0, remainingSeconds: 0, timerHandle: null, startedAt: 0,
  submitting: false, submitted: false
};

async function startQuizAttempt(quizName) {
  const s = Session.getStudent();
  if (!s.photo) {
    toast('Please upload your profile picture before attempting a quiz.', 'warning');
    navigate('student-profile');
    return;
  }
  const res = await apiCall(API_ACTIONS.getQuizQuestions, { quizName, studentId: s.studentId });
  if (!res.success) { toast(res.message || 'Could not start this quiz.', 'error'); return; }
  const d = res.data;

  Attempt.quizName = quizName;
  Attempt.questions = d.questions;
  Attempt.answers = {};
  Attempt.review = {};
  Attempt.index = 0;
  Attempt.durationSeconds = (d.durationMinutes || 30) * 60;
  Attempt.remainingSeconds = Attempt.durationSeconds;
  Attempt.startedAt = Date.now();
  Attempt.submitting = false;
  Attempt.submitted = false;
  const submitBtnEl = document.getElementById('attemptSubmitBtn');
  submitBtnEl.disabled = false;
  setBtnLoading(submitBtnEl, false);

  document.getElementById('attemptQuizName').textContent = quizName;
  document.getElementById('attemptStudentInfo').textContent = `${s.name} — ${s.className || ''}`;
  renderPalette();
  renderQuestion();
  startAttemptTimer();

  navigate('student-attempt');
}

function startAttemptTimer() {
  clearInterval(Attempt.timerHandle);
  updateTimerDisplay();
  Attempt.timerHandle = setInterval(() => {
    Attempt.remainingSeconds--;
    updateTimerDisplay();
    if (Attempt.remainingSeconds <= 0) {
      clearInterval(Attempt.timerHandle);
      toast('Time is up — submitting your quiz automatically.', 'warning');
      finishAttempt(true);
    }
  }, 1000);
}
function updateTimerDisplay() {
  const el = document.getElementById('attemptTimer');
  const m = Math.floor(Math.max(Attempt.remainingSeconds, 0) / 60);
  const sec = Math.max(Attempt.remainingSeconds, 0) % 60;
  el.textContent = `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  el.classList.toggle('is-low', Attempt.remainingSeconds <= 60);
}

function renderQuestion() {
  const q = Attempt.questions[Attempt.index];
  document.getElementById('attemptQuestionIndex').textContent = `Question ${Attempt.index + 1} of ${Attempt.questions.length}`;
  document.getElementById('attemptQuestionText').textContent = q.question;
  document.getElementById('attemptProgressBar').style.width = `${Math.round(((Attempt.index + 1) / Attempt.questions.length) * 100)}%`;

  const optsEl = document.getElementById('attemptOptions');
  const selected = Attempt.answers[q.questionIndex];
  optsEl.innerHTML = q.options.map(opt => `
    <div class="attempt-option ${selected === opt.originalKey ? 'is-selected' : ''}" data-key="${opt.originalKey}">
      <span class="opt-letter">${opt.key}</span>
      <span>${escapeHtml(opt.text)}</span>
    </div>
  `).join('');
  optsEl.querySelectorAll('.attempt-option').forEach(el => {
    el.addEventListener('click', () => {
      Attempt.answers[q.questionIndex] = el.dataset.key;
      renderQuestion();
      renderPalette();
    });
  });

  document.getElementById('attemptPrevBtn').disabled = Attempt.index === 0;
  const isLast = Attempt.index === Attempt.questions.length - 1;
  document.getElementById('attemptNextBtn').classList.toggle('hidden', isLast);
  document.getElementById('attemptSubmitBtn').classList.toggle('hidden', !isLast);

  document.getElementById('attemptMarkBtn').textContent = Attempt.review[q.questionIndex] ? 'Unmark Review' : 'Mark for Review';
}

function renderPalette() {
  const el = document.getElementById('questionPalette');
  el.innerHTML = Attempt.questions.map((q, i) => {
    let cls = 'palette-btn';
    if (i === Attempt.index) cls += ' is-current';
    if (Attempt.review[q.questionIndex]) cls += ' is-review';
    else if (Attempt.answers[q.questionIndex]) cls += ' is-answered';
    return `<button type="button" class="${cls}" data-index="${i}">${i + 1}</button>`;
  }).join('');
  el.querySelectorAll('.palette-btn').forEach(btn => {
    btn.addEventListener('click', () => { Attempt.index = Number(btn.dataset.index); renderQuestion(); renderPalette(); });
  });
}

document.getElementById('attemptPrevBtn').addEventListener('click', () => { if (Attempt.index > 0) { Attempt.index--; renderQuestion(); renderPalette(); } });
document.getElementById('attemptNextBtn').addEventListener('click', () => { if (Attempt.index < Attempt.questions.length - 1) { Attempt.index++; renderQuestion(); renderPalette(); } });
document.getElementById('attemptMarkBtn').addEventListener('click', () => {
  const q = Attempt.questions[Attempt.index];
  Attempt.review[q.questionIndex] = !Attempt.review[q.questionIndex];
  renderQuestion(); renderPalette();
});
document.getElementById('attemptSubmitBtn').addEventListener('click', async () => {
  if (Attempt.submitting || Attempt.submitted) return;
  const unanswered = Attempt.questions.filter(q => !Attempt.answers[q.questionIndex]).length;
  const ok = await confirmModal('Submit quiz?', unanswered > 0
    ? `You have ${unanswered} unanswered question(s). Submit anyway?`
    : 'You will not be able to change your answers after submitting.');
  if (ok) finishAttempt(false);
});

async function finishAttempt(auto) {
  // Guard against double-clicks / the auto-submit timer firing at the same
  // moment the student clicks Submit — only one of these can ever proceed.
  if (Attempt.submitting || Attempt.submitted) return;
  Attempt.submitting = true;
  const submitBtn = document.getElementById('attemptSubmitBtn');
  setBtnLoading(submitBtn, true);
  submitBtn.disabled = true;

  clearInterval(Attempt.timerHandle);
  const s = Session.getStudent();
  const answers = Attempt.questions.map(q => ({ questionIndex: q.questionIndex, selected: Attempt.answers[q.questionIndex] || '' }));
  const timeTakenSeconds = Math.max(Math.round((Date.now() - Attempt.startedAt) / 1000), 0);
  const res = await apiCall(API_ACTIONS.submitQuiz, {
    studentId: s.studentId, quizName: Attempt.quizName, answers: JSON.stringify(answers), timeTakenSeconds,
    attemptStartedAt: Attempt.startedAt
  });

  if (!res.success) {
    toast(res.message || 'Could not submit your quiz. Please try again.', 'error');
    Attempt.submitting = false;
    setBtnLoading(submitBtn, false);
    submitBtn.disabled = false;
    return;
  }
  Attempt.submitted = true;

  // Check the freshly-updated leaderboard to see if this attempt landed at #1.
  let isTopScore = false;
  const lbRes = await apiCall(API_ACTIONS.getLeaderboard, { quizName: Attempt.quizName });
  if (lbRes.success) {
    const top = (lbRes.data.leaderboard || [])[0];
    isTopScore = !!top && top.resultId === res.data.resultId;
  }
  lastSubmittedResult = {
    ResultID: res.data.resultId, StudentID: s.studentId, StudentName: res.data.studentName, StudentPhoto: s.photo || '',
    QuizName: res.data.quizName, Subject: res.data.subject || '', Date: res.data.date, Time: res.data.time, TimeTakenSeconds: timeTakenSeconds,
    Score: res.data.score, TotalQuestions: res.data.totalQuestions, Percentage: res.data.percentage,
    CorrectAnswers: res.data.correctAnswers, WrongAnswers: res.data.wrongAnswers, SkippedAnswers: res.data.skippedAnswers,
    AnswerDetails: res.data.answerDetails
  };
  showResultModal(res.data, Attempt.quizName, isTopScore);
}
let lastSubmittedResult = null;
document.getElementById('resultViewReportBtn').addEventListener('click', () => {
  closeModal('resultModal');
  openReportModal(lastSubmittedResult);
});

function showResultModal(d, quizName, isTopScore) {
  document.getElementById('resultQuizName').textContent = quizName;
  document.getElementById('resultScore').textContent = d.score;
  document.getElementById('resultCorrect').textContent = d.correctAnswers;
  document.getElementById('resultWrong').textContent = d.wrongAnswers;
  document.getElementById('resultTotal').textContent = d.totalQuestions;
  document.getElementById('resultPercentage').textContent = fmtPct(d.percentage);
  document.getElementById('resultMeta').textContent = `Result ID: ${d.resultId}`;
  const circumference = 326.7;
  const fillEl = document.getElementById('resultRingFill');
  const offset = circumference - (Math.min(Math.max(d.percentage, 0), 100) / 100) * circumference;
  fillEl.style.strokeDasharray = String(circumference);
  fillEl.style.strokeDashoffset = String(offset);

  const celebrationEl = document.getElementById('resultCelebration');
  celebrationEl.classList.toggle('hidden', !isTopScore);
  if (isTopScore) fireConfetti();

  const stampHost = document.getElementById('resultStamp');
  if (stampHost) stampHost.innerHTML = navyStampSVG(72);

  openModal('resultModal');
}
document.getElementById('resultCloseBtn').addEventListener('click', () => {
  closeModal('resultModal');
  navigate('student-dashboard');
});
document.getElementById('resultScreenshotBtn').addEventListener('click', () => {
  downloadElementAsImage('resultCaptureArea', `${Attempt.quizName || 'quiz-result'}.png`);
});

/* ============================================================================
   SCREENSHOT / CONFETTI HELPERS
   ============================================================================ */
// "Download as image" stands in for a real device screenshot, which no
// website can trigger directly — this captures the given element and saves
// it as a PNG the person can view, keep, or share.
async function downloadElementAsImage(elementId, filename) {
  const el = document.getElementById(elementId);
  if (!el || typeof html2canvas === 'undefined') { toast('Screenshot tool did not load — check your connection.', 'error'); return; }
  try {
    const canvas = await html2canvas(el, { backgroundColor: '#ffffff', scale: 2 });
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } catch (err) {
    toast('Could not generate the image.', 'error');
  }
}
async function elementToImageDataUrl(elementId) {
  const el = document.getElementById(elementId);
  const canvas = await html2canvas(el, { backgroundColor: '#ffffff', scale: 2 });
  return canvas.toDataURL('image/png');
}

function fireConfetti() {
  let canvas = document.getElementById('confettiCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'confettiCanvas';
    document.body.appendChild(canvas);
  }
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');
  const colors = ['#2563EB', '#60A5FA', '#FBBF24', '#34D399', '#F87171'];
  const pieces = Array.from({ length: 120 }, () => ({
    x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.3,
    size: 5 + Math.random() * 6, color: colors[Math.floor(Math.random() * colors.length)],
    speedY: 2 + Math.random() * 3, speedX: -1.5 + Math.random() * 3, rotation: Math.random() * 360, spin: -8 + Math.random() * 16
  }));
  let frame = 0;
  const maxFrames = 150;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(pc => {
      pc.x += pc.speedX; pc.y += pc.speedY; pc.rotation += pc.spin;
      ctx.save();
      ctx.translate(pc.x, pc.y);
      ctx.rotate(pc.rotation * Math.PI / 180);
      ctx.fillStyle = pc.color;
      ctx.fillRect(-pc.size / 2, -pc.size / 2, pc.size, pc.size * 0.6);
      ctx.restore();
    });
    frame++;
    if (frame < maxFrames) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(tick);
}

/* ============================================================================
   STUDENT: RESULTS / HISTORY
   ============================================================================ */
async function loadStudentResults() {
  const s = Session.getStudent();
  const el = document.getElementById('studentResultsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getStudentResults, { studentId: s.studentId });
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  renderResultCards(el, res.data.results);
}
let studentHistoryCache = [];
async function loadStudentHistory() {
  const s = Session.getStudent();
  const el = document.getElementById('studentHistoryTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getStudentResults, { studentId: s.studentId });
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const sorted = (res.data.results || []).slice().sort((a, b) => new Date(b.Date + ' ' + (b.Time || '')) - new Date(a.Date + ' ' + (a.Time || '')));
  studentHistoryCache = sorted;
  renderResultCards(el, sorted);
  renderStudentHistoryChart();
}
function renderStudentHistoryChart() {
  const chronological = studentHistoryCache.slice().reverse();
  document.getElementById('studentHistoryChart').innerHTML = chronological.length
    ? buildLineChartSVG('Score trend over time', chronological.map(r => r.Date), chronological.map(r => Math.round(Number(r.Percentage) * 10) / 10))
    : `<div class="empty-state">No attempts yet.</div>`;
}
document.querySelectorAll('#historyViewToggle button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#historyViewToggle button').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    const isChart = btn.dataset.view === 'chart';
    document.getElementById('studentHistoryChart').classList.toggle('hidden', !isChart);
    document.getElementById('studentHistoryTable').classList.toggle('hidden', isChart);
  });
});

// Each quiz result gets its own card (per the brief) with a Download
// Screenshot button underneath it, powered by html2canvas.
function renderResultCards(container, rows) {
  if (!rows || rows.length === 0) { container.innerHTML = `<div class="empty-state"><h4>No results yet</h4><p>Your quiz attempts will show up here.</p></div>`; return; }
  container.className = 'result-cards';
  resultCache = {};
  rows.forEach(r => { resultCache[r.ResultID] = r; });
  container.innerHTML = rows.map((r, i) => {
    const cardId = `resultCard-${i}-${r.ResultID}`;
    return `
    <div class="result-card" id="${cardId}" style="position:relative;">
      <div class="result-card-stamp">${navyStampSVG(76)}</div>
      <div class="result-card-top">
        <div>
          <h4>${escapeHtml(r.QuizName)}</h4>
          <time>${escapeHtml(r.Date)} · ${escapeHtml(r.Time)}</time>
        </div>
        <div class="result-card-pct">${fmtPct(r.Percentage)}</div>
      </div>
      <div class="result-card-meta">
        <span><strong>${escapeHtml(r.Score)}</strong>/${escapeHtml(r.TotalQuestions)} score</span>
        <span><strong>${escapeHtml(r.CorrectAnswers)}</strong> correct</span>
        <span><strong>${escapeHtml(r.WrongAnswers)}</strong> wrong</span>
        ${!isEmptyVal(r.SkippedAnswers) ? `<span><strong>${escapeHtml(r.SkippedAnswers)}</strong> skipped</span>` : ''}
        ${!isEmptyVal(r.TimeTakenSeconds) ? `<span><strong>${formatDuration(r.TimeTakenSeconds)}</strong> taken</span>` : ''}
      </div>
      <div class="result-card-actions">
        <button class="btn btn-outline btn-sm" data-view-report="${r.ResultID}">View Details</button>
        <button class="btn btn-outline btn-sm" data-screenshot="${cardId}" data-filename="${escapeHtml(r.QuizName)}-result.png">Download Screenshot</button>
      </div>
    </div>`;
  }).join('');

  container.querySelectorAll('[data-screenshot]').forEach(btn => {
    btn.addEventListener('click', () => downloadElementAsImage(btn.dataset.screenshot, btn.dataset.filename));
  });
  container.querySelectorAll('[data-view-report]').forEach(btn => {
    btn.addEventListener('click', () => openReportModal(resultCache[btn.dataset.viewReport]));
  });
}
let resultCache = {};
function isEmptyVal(v) { return v === undefined || v === null || v === ''; }
function formatDuration(totalSeconds) {
  const s = Number(totalSeconds) || 0;
  const m = Math.floor(s / 60), sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

/* ============================================================================
   DETAILED PERFORMANCE REPORT MODAL (question-wise review + PDF/print)
   Shared by student "View Details" and admin's detailed answer-wise report.
   ============================================================================ */
function openReportModal(r) {
  if (!r) { toast('Could not load that result.', 'error'); return; }
  const s = Session.getStudent();
  const studentPhoto = r.StudentPhoto || (s && s.studentId === r.StudentID ? s.photo : '') || '';

  document.getElementById('reportStudentPhoto').src = photoOrDefault(studentPhoto);
  document.getElementById('reportMetaGrid').innerHTML = `
    <div><span>Student</span>${escapeHtml(r.StudentName || '—')}</div>
    <div><span>Quiz</span>${escapeHtml(r.QuizName || '—')}</div>
    <div><span>Subject</span>${escapeHtml(r.Subject || '—')}</div>
    <div><span>Date</span>${escapeHtml(r.Date || '—')} ${escapeHtml(r.Time || '')}</div>
    <div><span>Time Taken</span>${isEmptyVal(r.TimeTakenSeconds) ? '—' : formatDuration(r.TimeTakenSeconds)}</div>
  `;
  document.getElementById('reportStatGrid').innerHTML = `
    <div class="stat-card"><div class="stat-label">Score</div><div class="stat-value">${escapeHtml(r.Score)}/${escapeHtml(r.TotalQuestions)}</div></div>
    <div class="stat-card"><div class="stat-label">Percentage</div><div class="stat-value">${fmtPct(r.Percentage)}</div></div>
    <div class="stat-card"><div class="stat-label">Correct</div><div class="stat-value">${escapeHtml(r.CorrectAnswers ?? 0)}</div></div>
    <div class="stat-card"><div class="stat-label">Incorrect</div><div class="stat-value">${escapeHtml(r.WrongAnswers ?? 0)}</div></div>
    <div class="stat-card"><div class="stat-label">Skipped</div><div class="stat-value">${escapeHtml(r.SkippedAnswers ?? 0)}</div></div>
  `;

  const listEl = document.getElementById('reportQuestionList');
  const details = r.AnswerDetails;
  if (!details || details.length === 0) {
    listEl.innerHTML = `<div class="empty-state"><h4>Question-wise detail not available</h4><p>This attempt was recorded before detailed answer tracking was added.</p></div>`;
  } else {
    listEl.innerHTML = details.map((q, i) => {
      const statusCls = q.status === 'Correct' ? 'is-correct' : q.status === 'Incorrect' ? 'is-incorrect' : 'is-skipped';
      const statusIcon = q.status === 'Correct' ? '✓' : q.status === 'Incorrect' ? '✗' : '–';
      const opts = [['A', q.optionA], ['B', q.optionB], ['C', q.optionC], ['D', q.optionD], ['E', q.optionE]].filter(o => o[1] !== undefined && o[1] !== null && String(o[1]).trim() !== '');
      return `
      <div class="report-question-item ${statusCls}">
        <div class="report-q-head">
          <span>Q${i + 1}. ${escapeHtml(q.question)}</span>
          <span class="report-q-status ${statusCls}">${statusIcon} ${escapeHtml(q.status)}</span>
        </div>
        <div class="report-q-options">
          ${opts.map(([key, text]) => {
            let cls = 'report-q-opt';
            if (key === q.correctAnswer) cls += ' is-correct-answer';
            if (key === q.selected && q.status === 'Incorrect') cls += ' is-wrong-selected';
            return `<div class="${cls}">${key}. ${escapeHtml(text)}${key === q.selected ? ' (Your answer)' : ''}${key === q.correctAnswer ? ' (Correct answer)' : ''}</div>`;
          }).join('')}
        </div>
        ${q.explanation ? `<div class="report-q-explanation"><strong>Why?</strong> ${escapeHtml(q.explanation)}</div>` : ''}
      </div>`;
    }).join('');
  }

  reportModalCurrent = r;
  openModal('reportModal');
}
let reportModalCurrent = null;

document.getElementById('reportCloseBtn').addEventListener('click', () => closeModal('reportModal'));

document.getElementById('reportPrintBtn').addEventListener('click', () => {
  const html = document.getElementById('reportCaptureArea').innerHTML;
  const win = window.open('', '_blank');
  win.document.write(`<html><head><title>Performance Report</title>
    <style>body{font-family:Inter,sans-serif;padding:24px;color:#0F172A;}
    .report-doc-head{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #2563EB;padding-bottom:16px;margin-bottom:16px;}
    .report-doc-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:10px 18px;margin-bottom:18px;font-size:.9rem;}
    .report-doc-meta div span{display:block;color:#5B6B84;font-size:.72rem;text-transform:uppercase;}
    .report-doc-stats{display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;}
    .stat-card{border:1px solid #E3E8F0;border-radius:10px;padding:10px 14px;}
    .stat-label{font-size:.72rem;color:#5B6B84;} .stat-value{font-size:1.3rem;font-weight:700;}
    .report-question-item{border:1px solid #E3E8F0;border-left:4px solid #999;border-radius:8px;padding:10px 14px;margin-bottom:8px;}
    .is-correct{border-left-color:#15803D;} .is-incorrect{border-left-color:#DC2626;} .is-skipped{border-left-color:#8896AB;}
    .report-q-head{display:flex;justify-content:space-between;font-weight:600;margin-bottom:6px;gap:10px;}
    .report-q-opt{padding:4px 8px;background:#F6F8FB;border-radius:6px;margin-bottom:4px;font-size:.85rem;}
    .is-correct-answer{background:#DCFCE7;font-weight:600;} .is-wrong-selected{background:#FEE2E2;text-decoration:line-through;}
    img.avatar-sm{width:36px;height:36px;border-radius:50%;object-fit:cover;}
    </style></head><body>${html}</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
});

document.getElementById('reportDownloadBtn').addEventListener('click', async () => {
  const btn = document.getElementById('reportDownloadBtn');
  setBtnLoading(btn, true);
  try {
    const canvas = await html2canvas(document.getElementById('reportCaptureArea'), { backgroundColor: '#ffffff', scale: 3 });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [canvas.width / 3, canvas.height / 3] });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width / 3, canvas.height / 3);
    const name = reportModalCurrent ? `${reportModalCurrent.StudentName}-${reportModalCurrent.QuizName}-report.pdf` : 'performance-report.pdf';
    pdf.save(name);
  } catch (err) {
    toast('Could not generate the PDF.', 'error');
  } finally {
    setBtnLoading(btn, false);
  }
});

/* ============================================================================
   STUDENT: PROFILE
   ============================================================================ */
let profilePhotoData = '';
async function loadStudentProfile() {
  const s = Session.getStudent();
  document.getElementById('profileName').value = s.name || '';
  document.getElementById('profileEmail').value = s.email || '';
  document.getElementById('profileClass').value = s.className || '';
  document.getElementById('profilePhotoPreview').src = photoOrDefault(s.photo);
  profilePhotoData = s.photo || '';
  document.getElementById('profilePassword').value = '';
  document.getElementById('profileFormMsg').classList.add('hidden');
}
document.getElementById('profilePhotoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    profilePhotoData = await resizeImageFile(file);
    document.getElementById('profilePhotoPreview').src = profilePhotoData;
  } catch { toast('Could not read that image.', 'error'); }
});
document.getElementById('studentProfileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const s = Session.getStudent();
  const btn = document.getElementById('profileSaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    studentId: s.studentId,
    name: document.getElementById('profileName').value.trim(),
    class: document.getElementById('profileClass').value.trim(),
    photo: profilePhotoData
  };
  const pw = document.getElementById('profilePassword').value;
  if (pw) payload.password = pw;

  const res = await apiCall(API_ACTIONS.updateStudentProfile, payload);
  setBtnLoading(btn, false);
  const msg = document.getElementById('profileFormMsg');
  if (res.success) {
    Session.setStudent({ ...s, name: payload.name, photo: payload.photo });
    applyStudentSessionToUI();
    msg.textContent = 'Profile updated.';
    msg.classList.remove('hidden');
    toast('Profile updated.', 'success');
  } else {
    toast(res.message || 'Could not update profile.', 'error');
  }
});

/* ============================================================================
   ADMIN: LOGIN / LOGOUT
   ============================================================================ */
document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('adminLoginError');
  errEl.classList.add('hidden');
  const email = document.getElementById('adminLoginEmail').value.trim();
  const password = document.getElementById('adminLoginPassword').value;
  const btn = document.getElementById('adminLoginBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.adminLogin, { email, password });
  setBtnLoading(btn, false);

  if (res.success) {
    Session.setAdmin({ ...res.data, email, password }); // password cached locally only, to authorize further admin calls; includes photo + permissions from adminLogin
    toast(`Welcome, ${res.data.name}.`, 'success');
    e.target.reset();
    applyAdminSessionToUI();
    navigate('admin-dashboard');
  } else {
    errEl.textContent = res.message || 'Login failed.';
    errEl.classList.remove('hidden');
  }
});

function applyAdminSessionToUI() {
  const a = Session.getAdmin();
  if (!a) return;
  document.getElementById('adminSidebarName').textContent = a.name || '—';
  document.getElementById('adminSidebarRole').textContent = a.role || 'Admin';
  document.getElementById('adminSidebarPhoto').src = photoOrDefault(a.photo);
  document.getElementById('adminTopbarPhoto').src = photoOrDefault(a.photo);
  applyAdminRoleVisibility(a.role, a.permissions);
}

// Super Admins see every section. Regular admins see Dashboard and My Profile
// plus whatever sections are in their comma-separated Permissions string
// (students, quizzes, review, results, analytics, announcements, contacts, admins, content).
function applyAdminRoleVisibility(role, permissionsStr) {
  const isSuperAdmin = String(role || '').toLowerCase().includes('super');
  const perms = String(permissionsStr || '').split(',').map(s => s.trim()).filter(Boolean);
  const sectionToPerm = {
    'admin-students': 'students', 'admin-quizzes': 'quizzes', 'admin-review': 'review',
    'admin-results': 'results', 'admin-leaderboard': 'results', 'admin-analytics': 'analytics',
    'admin-announcements': 'announcements', 'admin-notifications': 'announcements',
    'admin-certificates': 'students', 'admin-email': 'students',
    'admin-contacts': 'contacts', 'admin-management': 'admins',
    'admin-gallery': 'content', 'admin-advertisements': 'content',
    'admin-faqs': 'content', 'admin-branding': 'content'
  };
  document.querySelectorAll('#adminNav a').forEach(a => {
    const name = a.dataset.nav;
    const permKey = sectionToPerm[name];
    const alwaysVisible = !permKey; // dashboard, profile
    const visible = isSuperAdmin || alwaysVisible || perms.includes(permKey);
    a.classList.toggle('hidden', !visible);
  });
}

function adminAuthParams() {
  const a = Session.getAdmin();
  return a ? { adminEmail: a.email, adminPassword: a.password } : {};
}

document.getElementById('adminLogoutBtn').addEventListener('click', async () => {
  const ok = await confirmModal('Log out?', 'You will need to log in again to access the admin panel.');
  if (!ok) return;
  Session.clearAdmin();
  toast('Logged out.', 'default');
  navigate('admin-login');
});

/* ============================================================================
   ADMIN: DASHBOARD
   ============================================================================ */
async function loadAdminDashboard() {
  applyAdminSessionToUI();
  const grid = document.getElementById('adminStatGrid');
  grid.innerHTML = `<div class="empty-state">Loading…</div>`;

  const [studentsRes, quizzesRes, resultsRes] = await Promise.all([
    apiCall(API_ACTIONS.getStudents, adminAuthParams()),
    apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams()),
    apiCall(API_ACTIONS.getAllResults, adminAuthParams())
  ]);

  if (!studentsRes.success || !quizzesRes.success || !resultsRes.success) {
    grid.innerHTML = `<div class="empty-state">${escapeHtml(studentsRes.message || quizzesRes.message || resultsRes.message || 'Could not load dashboard.')}</div>`;
    return;
  }

  const students = studentsRes.data.students || [];
  const quizzes = quizzesRes.data.quizzes || [];
  const results = resultsRes.data.results || [];

  const pending = students.filter(s => s.Status === 'Pending').length;
  const active = students.filter(s => s.Status === 'Approved').length;
  const published = quizzes.filter(q => q.Active === true || String(q.Active).toUpperCase() === 'TRUE').length;

  grid.innerHTML = `
    <div class="stat-card"><div class="stat-label">Total Students</div><div class="stat-value">${students.length}</div></div>
    <div class="stat-card"><div class="stat-label">Pending Students</div><div class="stat-value">${pending}</div></div>
    <div class="stat-card"><div class="stat-label">Active Students</div><div class="stat-value">${active}</div></div>
    <div class="stat-card"><div class="stat-label">Total Quizzes</div><div class="stat-value">${quizzes.length}</div></div>
    <div class="stat-card"><div class="stat-label">Published Quizzes</div><div class="stat-value">${published}</div></div>
    <div class="stat-card"><div class="stat-label">Total Results Logged</div><div class="stat-value">${results.length}</div></div>
  `;

  const recentEl = document.getElementById('adminRecentActivity');
  const recent = results.slice(-8).reverse();
  recentEl.innerHTML = recent.length === 0
    ? `<div class="empty-state"><h4>No activity yet</h4></div>`
    : `<table><thead><tr><th>Student</th><th>Quiz</th><th>Score</th><th>Date</th></tr></thead><tbody>
        ${recent.map(r => `<tr><td>${escapeHtml(r.StudentName)}</td><td>${escapeHtml(r.QuizName)}</td><td>${fmtPct(r.Percentage)}</td><td>${escapeHtml(r.Date)}</td></tr>`).join('')}
      </tbody></table>`;

  const pendingEl = document.getElementById('adminPendingPreview');
  const pendingStudents = students.filter(s => s.Status === 'Pending').slice(0, 8);
  pendingEl.innerHTML = pendingStudents.length === 0
    ? `<div class="empty-state"><h4>No pending approvals</h4></div>`
    : `<table><thead><tr><th>Name</th><th>Class</th></tr></thead><tbody>
        ${pendingStudents.map(s => `<tr><td>${escapeHtml(s.Name)}</td><td>${escapeHtml(s.Class)}</td></tr>`).join('')}
      </tbody></table>`;

  loadTopPerformers(null, 'adminTopPerformersList');
  if (typeof renderAdminCharts === 'function') renderAdminCharts(students, quizzes, results);
}

/* ============================================================================
   ADMIN: STUDENTS
   ============================================================================ */
let allStudentsCache = [];
let studentStatusFilter = 'All';

async function loadAdminStudents() {
  const el = document.getElementById('adminStudentsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getStudents, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  allStudentsCache = res.data.students || [];
  renderStudentsTable();
}

function renderStudentsTable() {
  const el = document.getElementById('adminStudentsTable');
  const query = document.getElementById('studentSearchInput').value.trim().toLowerCase();
  let rows = allStudentsCache;
  if (studentStatusFilter === 'MissingPhoto') rows = rows.filter(s => !s.Photo);
  else if (studentStatusFilter !== 'All') rows = rows.filter(s => s.Status === studentStatusFilter);
  if (query) rows = rows.filter(s => `${s.Name} ${s.Email} ${s.Class}`.toLowerCase().includes(query));

  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No matching students</h4></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Student</th><th>Email</th><th>Class</th><th>Status</th><th>Photo</th><th>Registered</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(s => `
      <tr>
        <td><div class="table-name-cell"><img class="avatar-sm" src="${photoOrDefault(s.Photo)}" alt=""> ${escapeHtml(s.Name)}</div></td>
        <td>${escapeHtml(s.Email)}</td>
        <td>${escapeHtml(s.Class)}</td>
        <td>${badge(s.Status, statusBadgeClass(s.Status))}</td>
        <td>${s.Photo ? badge('Uploaded', 'success') : badge('Missing', 'warning')}</td>
        <td>${escapeHtml(s.RegistrationDate)}</td>
        <td class="row-actions">
          ${s.Status !== 'Approved' ? `<button class="btn btn-success btn-sm" data-action="approve" data-id="${escapeHtml(s.StudentID)}">Approve</button>` : ''}
          ${s.Status !== 'Rejected' ? `<button class="btn btn-danger btn-sm" data-action="reject" data-id="${escapeHtml(s.StudentID)}">Reject</button>` : ''}
          ${s.Status === 'Approved' ? `<button class="btn btn-outline btn-sm" data-action="deactivate" data-id="${escapeHtml(s.StudentID)}">Deactivate</button>` : ''}
          ${s.Status === 'Deactivated' ? `<button class="btn btn-outline btn-sm" data-action="approve" data-id="${escapeHtml(s.StudentID)}">Reactivate</button>` : ''}
          <button class="btn btn-ghost btn-sm" data-action="performance" data-id="${escapeHtml(s.StudentID)}">View Performance</button>
          <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(s.StudentID)}">Edit</button>
        </td>
      </tr>
    `).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action]:not([data-action="performance"]):not([data-action="edit"])').forEach(btn => {
    btn.addEventListener('click', () => handleStudentAction(btn.dataset.action, btn.dataset.id));
  });
  el.querySelectorAll('[data-action="performance"]').forEach(btn => {
    btn.addEventListener('click', () => { navigate('admin-performance'); loadStudentPerformance(btn.dataset.id); });
  });
  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openStudentEditModal(btn.dataset.id));
  });
}

function openStudentEditModal(studentId) {
  const s = allStudentsCache.find(r => r.StudentID === studentId);
  if (!s) return;
  document.getElementById('studentEditId').value = s.StudentID;
  document.getElementById('studentEditName').value = s.Name || '';
  const match = /Semester\s*(\d+)/i.exec(s.Class || '');
  document.getElementById('studentEditSemester').value = match ? match[1] : '';
  openModal('studentEditModal');
}
document.getElementById('studentEditCancelBtn').addEventListener('click', () => closeModal('studentEditModal'));
document.getElementById('studentEditForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const semester = document.getElementById('studentEditSemester').value;
  const btn = document.getElementById('studentEditSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.updateStudentProfile, {
    studentId: document.getElementById('studentEditId').value,
    name: document.getElementById('studentEditName').value.trim(),
    class: semester ? ('BSN - Semester ' + semester) : '',
    ...adminAuthParams()
  });
  setBtnLoading(btn, false);
  if (res.success) { toast('Student updated.', 'success'); closeModal('studentEditModal'); loadAdminStudents(); }
  else toast(res.message || 'Update failed.', 'error');
});

async function handleStudentAction(action, studentId) {
  const labels = { approve: 'approve', reject: 'reject', deactivate: 'deactivate' };
  const ok = await confirmModal(`Confirm ${labels[action]}`, `Are you sure you want to ${labels[action]} this student?`);
  if (!ok) return;

  let res;
  if (action === 'approve') res = await apiCall(API_ACTIONS.approveStudent, { studentId, ...adminAuthParams() });
  else if (action === 'reject') res = await apiCall(API_ACTIONS.rejectStudent, { studentId, ...adminAuthParams() });
  else if (action === 'deactivate') res = await apiCall(API_ACTIONS.setStudentStatus, { studentId, status: 'Deactivated', ...adminAuthParams() });

  if (res.success) { toast(res.message || 'Updated.', 'success'); loadAdminStudents(); }
  else toast(res.message || 'Action failed.', 'error');
}

document.getElementById('studentSearchInput').addEventListener('input', debounce(renderStudentsTable, 200));
document.getElementById('studentStatusFilter').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  document.querySelectorAll('#studentStatusFilter .chip').forEach(c => c.classList.remove('is-active'));
  chip.classList.add('is-active');
  studentStatusFilter = chip.dataset.filter;
  renderStudentsTable();
});

/* ============================================================================
   ADMIN: QUIZZES (+ QUIZ REVIEW re-uses the same table into a different target)
   ============================================================================ */
let adminQuizzesCache = [];
async function loadAdminQuizzes(targetId = 'adminQuizzesTable') {
  const el = document.getElementById(targetId);
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  adminQuizzesCache = res.data.quizzes || [];

  if (targetId === 'adminQuizzesTable') {
    const subjectSelect = document.getElementById('aqFilterSubject');
    const subjects = [...new Set(adminQuizzesCache.map(q => q.Subject).filter(Boolean))].sort();
    subjectSelect.innerHTML = `<option value="">All Subjects</option>` + subjects.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    initFilterPillGroup('aqFilterType', () => renderAdminQuizzesTable(targetId));
    initFilterPillGroup('aqFilterStatus', () => renderAdminQuizzesTable(targetId));
  }
  renderAdminQuizzesTable(targetId);
}
document.getElementById('aqFilterSubject')?.addEventListener('change', () => renderAdminQuizzesTable('adminQuizzesTable'));
document.getElementById('aqFilterSemester')?.addEventListener('change', () => renderAdminQuizzesTable('adminQuizzesTable'));

function renderAdminQuizzesTable(targetId) {
  const el = document.getElementById(targetId);
  let quizzes = adminQuizzesCache;

  if (targetId === 'adminQuizzesTable') {
    const subjectF = document.getElementById('aqFilterSubject').value;
    const semesterF = document.getElementById('aqFilterSemester').value;
    const typeF = document.getElementById('aqFilterType').dataset.value || '';
    const statusF = document.getElementById('aqFilterStatus').dataset.value || '';
    quizzes = quizzes.filter(q => {
      const isActive = q.Active === true || String(q.Active).toUpperCase() === 'TRUE';
      if (subjectF && q.Subject !== subjectF) return false;
      if (semesterF && String(q.Semester) !== semesterF) return false;
      if (typeF && q.QuizType !== typeF) return false;
      if (statusF === 'Published' && !isActive) return false;
      if (statusF === 'Inactive' && isActive) return false;
      return true;
    });
  }

  if (quizzes.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No quizzes match</h4><p>Try a different filter, or add a new sheet tab with Question/OptionA-D/CorrectAnswer columns.</p></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Quiz</th><th>Subject</th><th>Semester</th><th>Status</th><th>Questions</th><th>Duration</th><th>Type</th><th>Expiry</th><th>Actions</th></tr></thead><tbody>
    ${quizzes.map(q => {
      const isActive = q.Active === true || String(q.Active).toUpperCase() === 'TRUE';
      return `<tr>
        <td>${escapeHtml(q.QuizName)}</td>
        <td>${escapeHtml(q.Subject || '—')}</td>
        <td>${q.Semester ? 'Sem ' + escapeHtml(q.Semester) : '—'}</td>
        <td>${badge(isActive ? 'Published' : 'Inactive', isActive ? 'published' : 'inactive')} ${q.expired ? badge('Expired', 'rejected') : ''}</td>
        <td>${q.questionCount}</td>
        <td>${escapeHtml(q.DurationMinutes)} min</td>
        <td>${escapeHtml(q.QuizType)}</td>
        <td>${q.ExpiryDate ? escapeHtml(q.ExpiryDate) + ' ' + escapeHtml(q.ExpiryTime || '') : '—'}</td>
        <td class="row-actions">
          <button class="btn btn-outline btn-sm" data-action="toggle" data-name="${escapeHtml(q.QuizName)}" data-active="${isActive}">${isActive ? 'Unpublish' : 'Publish'}</button>
          <button class="btn btn-ghost btn-sm" data-action="settings" data-name="${escapeHtml(q.QuizName)}">Settings</button>
          <button class="btn btn-ghost btn-sm" data-action="edit-questions" data-name="${escapeHtml(q.QuizName)}">Edit Questions</button>
          <button class="btn btn-danger btn-sm" data-action="delete" data-name="${escapeHtml(q.QuizName)}">Delete</button>
        </td>
      </tr>`;
    }).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="toggle"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const active = btn.dataset.active === 'true';
      const quiz = quizzes.find(q => q.QuizName === btn.dataset.name);

      // Publishing (not unpublishing) and no semester set yet — ask before it goes live.
      if (!active && quiz && isEmptyVal(quiz.Semester)) {
        const semester = prompt(`Which semester is "${btn.dataset.name}" for? Enter a number 1–8:`);
        if (semester === null) return;
        if (!/^[1-8]$/.test(semester.trim())) { toast('Please enter a semester number from 1 to 8.', 'error'); return; }
        const setRes = await apiCall(API_ACTIONS.updateQuizSettings, { quizName: btn.dataset.name, semester: semester.trim(), ...adminAuthParams() });
        if (!setRes.success) { toast(setRes.message || 'Could not save semester.', 'error'); return; }
      }

      const res2 = await apiCall(API_ACTIONS.setQuizActive, { quizName: btn.dataset.name, active: !active, ...adminAuthParams() });
      if (res2.success) { toast(!active ? 'Quiz published.' : 'Quiz unpublished.', 'success'); loadAdminQuizzes(targetId); }
      else toast(res2.message || 'Could not update quiz.', 'error');
    });
  });
  el.querySelectorAll('[data-action="settings"]').forEach(btn => {
    btn.addEventListener('click', () => openQuizSettingsModal(btn.dataset.name, quizzes.find(q => q.QuizName === btn.dataset.name)));
  });
  el.querySelectorAll('[data-action="edit-questions"]').forEach(btn => {
    btn.addEventListener('click', () => openQuestionEditor(btn.dataset.name));
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => handleDeleteQuiz(btn.dataset.name, targetId));
  });
}
document.getElementById('refreshAdminQuizzesBtn').addEventListener('click', () => loadAdminQuizzes());

// Destructive — the admin must type the exact quiz name to confirm, and can
// choose whether to also wipe every logged Result for that quiz.
async function handleDeleteQuiz(quizName, targetId) {
  const typed = prompt(`This permanently deletes the "${quizName}" quiz tab and its settings.\nType the quiz name exactly to confirm:`);
  if (typed !== quizName) { if (typed !== null) toast('Name did not match — nothing deleted.', 'warning'); return; }
  const alsoResults = await confirmModal('Also delete its results?', 'Choose Confirm to also erase every student result logged for this quiz, or Cancel to keep results but delete the quiz.');
  const res = await apiCall(API_ACTIONS.deleteQuiz, { quizName, deleteResults: alsoResults, ...adminAuthParams() });
  if (res.success) { toast('Quiz deleted.', 'success'); loadAdminQuizzes(targetId); }
  else toast(res.message || 'Could not delete quiz.', 'error');
}

function openQuizSettingsModal(quizName, settings) {
  document.getElementById('quizSettingsName').textContent = quizName;
  document.getElementById('quizSubject').value = settings.Subject || '';
  document.getElementById('quizSemester').value = settings.Semester || '';
  document.getElementById('quizDuration').value = settings.DurationMinutes || 30;
  document.getElementById('quizType').value = settings.QuizType || 'Regular';
  document.getElementById('quizAllowMultiple').checked = settings.AllowMultipleAttempts === true || String(settings.AllowMultipleAttempts).toUpperCase() === 'TRUE';
  document.getElementById('quizRandomizeQ').checked = settings.RandomizeQuestions === true || String(settings.RandomizeQuestions).toUpperCase() === 'TRUE';
  document.getElementById('quizRandomizeO').checked = settings.RandomizeOptions === true || String(settings.RandomizeOptions).toUpperCase() === 'TRUE';
  document.getElementById('quizExpiryDate').value = settings.ExpiryDate || '';
  document.getElementById('quizExpiryTime').value = settings.ExpiryTime || '';
  document.getElementById('quizSettingsForm').dataset.quizName = quizName;
  openModal('quizSettingsModal');
}
document.getElementById('quizSettingsCancelBtn').addEventListener('click', () => closeModal('quizSettingsModal'));
document.getElementById('quizSettingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const quizName = e.target.dataset.quizName;
  const btn = document.getElementById('quizSettingsSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.updateQuizSettings, {
    quizName,
    subject: document.getElementById('quizSubject').value.trim(),
    semester: document.getElementById('quizSemester').value,
    durationMinutes: document.getElementById('quizDuration').value,
    quizType: document.getElementById('quizType').value,
    allowMultipleAttempts: document.getElementById('quizAllowMultiple').checked,
    randomizeQuestions: document.getElementById('quizRandomizeQ').checked,
    randomizeOptions: document.getElementById('quizRandomizeO').checked,
    expiryDate: document.getElementById('quizExpiryDate').value,
    expiryTime: document.getElementById('quizExpiryTime').value,
    ...adminAuthParams()
  });
  setBtnLoading(btn, false);
  if (res.success) {
    toast('Quiz settings saved.', 'success');
    closeModal('quizSettingsModal');
    loadAdminQuizzes(); loadAdminQuizzes('adminReviewTable');
  } else toast(res.message || 'Could not save settings.', 'error');
});

/* ============================================================================
   ADMIN: QUIZ QUESTION EDITOR — create a new quiz, or edit/add/delete the
   questions inside an existing one. Also supports pasting bulk rows.
   ============================================================================ */
let qeMode = 'create'; // 'create' | 'edit'
let qeEditingQuizName = '';
let qeRows = []; // [{question, optionA, optionB, optionC, optionD, correctAnswer}]

function qeSetSettingsFields(s) {
  document.getElementById('qeSubject').value = s.Subject || '';
  document.getElementById('qeSemester').value = s.Semester || '';
  document.getElementById('qeQuizType').value = s.QuizType || 'Regular';
  document.getElementById('qeDuration').value = s.DurationMinutes || 30;
  document.getElementById('qeExpiryDate').value = s.ExpiryDate || '';
  document.getElementById('qeExpiryTime').value = s.ExpiryTime || '';
  document.getElementById('qeAllowMultiple').checked = s.AllowMultipleAttempts === true || String(s.AllowMultipleAttempts).toUpperCase() === 'TRUE';
  document.getElementById('qeRandomizeQ').checked = s.RandomizeQuestions === true || String(s.RandomizeQuestions).toUpperCase() === 'TRUE';
  document.getElementById('qeRandomizeO').checked = s.RandomizeOptions === true || String(s.RandomizeOptions).toUpperCase() === 'TRUE';
}

function openQuestionEditor(quizName) {
  const nameInput = document.getElementById('qeQuizName');
  if (quizName) {
    qeMode = 'edit';
    qeEditingQuizName = quizName;
    document.getElementById('questionEditorTitle').textContent = 'Edit Quiz — ' + quizName;
    nameInput.value = quizName;
    qeSetSettingsFields((adminQuizzesCache || []).find(q => q.QuizName === quizName) || {});
    qeRows = [];
    renderQeRows();
    document.getElementById('qeQuestionRows').innerHTML = `<div class="empty-state">Loading questions…</div>`;
    apiCall(API_ACTIONS.getQuizQuestionsAdmin, { quizName, ...adminAuthParams() }).then(res => {
      if (!res.success) { toast(res.message || 'Could not load questions.', 'error'); closeModal('questionEditorModal'); return; }
      qeRows = res.data.questions.length > 0 ? res.data.questions : [blankQeRow()];
      renderQeRows();
    });
  } else {
    qeMode = 'create';
    qeEditingQuizName = '';
    document.getElementById('questionEditorTitle').textContent = 'Create New Quiz';
    nameInput.value = '';
    qeSetSettingsFields({});
    qeRows = [blankQeRow()];
    renderQeRows();
  }
  document.getElementById('qeBulkText').value = '';
  openModal('questionEditorModal');
}
document.getElementById('newQuizBtn').addEventListener('click', () => openQuestionEditor(null));
document.getElementById('questionEditorCancelBtn').addEventListener('click', () => closeModal('questionEditorModal'));

function blankQeRow() { return { question: '', optionA: '', optionB: '', optionC: '', optionD: '', optionE: '', correctAnswer: 'A', explanation: '' }; }

function renderQeRows() {
  const container = document.getElementById('qeQuestionRows');
  container.innerHTML = qeRows.map((q, i) => `
    <div class="qe-row" data-index="${i}">
      ${qeRows.length > 1 ? `<button type="button" class="btn btn-ghost btn-sm qe-remove-btn" data-remove="${i}">✕</button>` : ''}
      <div class="qe-row-head"><strong>Question ${i + 1}</strong></div>
      <textarea rows="2" placeholder="Question text" data-field="question" data-index="${i}">${escapeHtml(q.question)}</textarea>
      <div class="qe-options-grid">
        <label>A <input type="text" placeholder="Option A" data-field="optionA" data-index="${i}" value="${escapeHtml(q.optionA)}"></label>
        <label>B <input type="text" placeholder="Option B" data-field="optionB" data-index="${i}" value="${escapeHtml(q.optionB)}"></label>
        <label>C <input type="text" placeholder="Option C" data-field="optionC" data-index="${i}" value="${escapeHtml(q.optionC)}"></label>
        <label>D <input type="text" placeholder="Option D" data-field="optionD" data-index="${i}" value="${escapeHtml(q.optionD)}"></label>
        <label>E <input type="text" placeholder="Option E (optional)" data-field="optionE" data-index="${i}" value="${escapeHtml(q.optionE || '')}"></label>
      </div>
      <div class="qe-correct-row">
        <span>Correct answer:</span>
        <select data-field="correctAnswer" data-index="${i}">
          ${['A', 'B', 'C', 'D', 'E'].map(l => `<option value="${l}" ${q.correctAnswer === l ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <textarea rows="2" class="qe-explanation" placeholder="Short explanation — why is this the correct answer? (optional, shown to students after they submit)" data-field="explanation" data-index="${i}">${escapeHtml(q.explanation || '')}</textarea>
    </div>
  `).join('');

  container.querySelectorAll('[data-field]').forEach(input => {
    input.addEventListener('input', (e) => {
      qeRows[Number(e.target.dataset.index)][e.target.dataset.field] = e.target.value;
    });
  });
  container.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', () => { qeRows.splice(Number(btn.dataset.remove), 1); renderQeRows(); });
  });
}

document.getElementById('qeAddRowBtn').addEventListener('click', () => {
  qeRows.push(blankQeRow());
  renderQeRows();
  document.getElementById('qeQuestionRows').scrollTop = document.getElementById('qeQuestionRows').scrollHeight;
});

// Parses "Question | OptA | OptB | OptC | OptD | CorrectLetter | Explanation"
// per line (explanation is optional — 6 or 7 fields both work) and appends
// them as new rows — the fast path for uploading many questions at once.
document.getElementById('qeBulkImportBtn').addEventListener('click', () => {
  const raw = document.getElementById('qeBulkText').value;
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) { toast('Paste at least one question line first.', 'warning'); return; }

  let added = 0, skipped = 0;
  const parsed = [];
  lines.forEach(line => {
    const parts = line.split('|').map(s => s.trim());
    const isLetter = v => v !== undefined && /^[A-Ea-e]$/.test(v);
    let row = null;
    if (parts.length >= 6 && isLetter(parts[5])) {            // Q | A | B | C | D | Correct | Explanation?
      row = { question: parts[0], optionA: parts[1], optionB: parts[2], optionC: parts[3], optionD: parts[4], optionE: '', correctAnswer: parts[5].toUpperCase(), explanation: parts.slice(6).join(' | ') };
    } else if (parts.length >= 7 && isLetter(parts[6])) {     // Q | A | B | C | D | E | Correct | Explanation?
      row = { question: parts[0], optionA: parts[1], optionB: parts[2], optionC: parts[3], optionD: parts[4], optionE: parts[5], correctAnswer: parts[6].toUpperCase(), explanation: parts.slice(7).join(' | ') };
    }
    if (!row || !row.question || !row.optionA || !row.optionB || !row.optionC || !row.optionD || (row.correctAnswer === 'E' && !row.optionE)) { skipped++; return; }
    parsed.push(row);
    added++;
  });

  if (added === 0) { toast('No valid rows found. Check the format: 6 fields (4 options) or 7 fields (5 options) separated by |.', 'error'); return; }
  // Replace a single still-empty starter row if present, otherwise append.
  if (qeRows.length === 1 && !qeRows[0].question) qeRows = parsed;
  else qeRows = qeRows.concat(parsed);
  renderQeRows();
  document.getElementById('qeBulkText').value = '';
  toast(`Added ${added} question(s)${skipped > 0 ? `, skipped ${skipped} malformed line(s)` : ''}.`, 'success');
});

document.getElementById('questionEditorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('questionEditorSaveBtn');

  const cleaned = qeRows.filter(q => q.question.trim());
  if (cleaned.length === 0) { toast('Add at least one complete question.', 'error'); return; }
  for (let i = 0; i < cleaned.length; i++) {
    const q = cleaned[i];
    if (!q.optionA.trim() || !q.optionB.trim() || !q.optionC.trim() || !q.optionD.trim()) {
      toast(`Question ${i + 1} is missing an option (A–D are required, E is optional).`, 'error');
      return;
    }
    if (q.correctAnswer === 'E' && !String(q.optionE || '').trim()) {
      toast(`Question ${i + 1}: correct answer is E but Option E is empty.`, 'error');
      return;
    }
  }

  const settingsPayload = {
    subject: document.getElementById('qeSubject').value.trim(),
    semester: document.getElementById('qeSemester').value,
    quizType: document.getElementById('qeQuizType').value,
    durationMinutes: document.getElementById('qeDuration').value,
    expiryDate: document.getElementById('qeExpiryDate').value,
    expiryTime: document.getElementById('qeExpiryTime').value,
    allowMultipleAttempts: document.getElementById('qeAllowMultiple').checked,
    randomizeQuestions: document.getElementById('qeRandomizeQ').checked,
    randomizeOptions: document.getElementById('qeRandomizeO').checked
  };

  setBtnLoading(btn, true);
  let res;
  if (qeMode === 'create') {
    const quizName = document.getElementById('qeQuizName').value.trim();
    if (!quizName) { setBtnLoading(btn, false); toast('Enter a quiz name.', 'error'); return; }
    res = await apiCall(API_ACTIONS.createQuiz, { quizName, questions: JSON.stringify(cleaned), ...settingsPayload, ...adminAuthParams() });
  } else {
    let targetQuizName = qeEditingQuizName;
    const typedName = document.getElementById('qeQuizName').value.trim();

    if (typedName && typedName !== qeEditingQuizName) {
      const renameRes = await apiCall(API_ACTIONS.renameQuiz, { oldQuizName: qeEditingQuizName, newQuizName: typedName, ...adminAuthParams() });
      if (!renameRes.success) { setBtnLoading(btn, false); toast(renameRes.message || 'Could not rename the quiz.', 'error'); return; }
      targetQuizName = typedName;
    }

    res = await apiCall(API_ACTIONS.updateQuizQuestions, { quizName: targetQuizName, questions: JSON.stringify(cleaned), ...adminAuthParams() });
    if (res.success) {
      const settingsRes = await apiCall(API_ACTIONS.updateQuizSettings, { quizName: targetQuizName, ...settingsPayload, ...adminAuthParams() });
      if (!settingsRes.success) res = settingsRes;
    }
  }
  setBtnLoading(btn, false);

  if (res.success) {
    toast(res.message || 'Saved.', 'success');
    closeModal('questionEditorModal');
    loadAdminQuizzes(); loadAdminQuizzes('adminReviewTable');
  } else toast(res.message || 'Could not save the quiz.', 'error');
});

/* ============================================================================
   ADMIN: QUIZ REVIEW WORKFLOW
   ============================================================================ */
const REVIEW_STATUS_BADGE = {
  Draft: 'deactivated', UnderReview: 'pending', ChangesRequired: 'inactive',
  Approved: 'pending', Published: 'published', Rejected: 'rejected'
};
const REVIEW_STATUS_LABEL = {
  Draft: 'Draft', UnderReview: 'Under Review', ChangesRequired: 'Changes Required',
  Approved: 'Approved', Published: 'Published', Rejected: 'Rejected'
};

async function loadAdminReview() {
  const el = document.getElementById('adminReviewTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const quizzes = res.data.quizzes || [];
  if (quizzes.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No quiz tabs detected</h4></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Quiz</th><th>Status</th><th>Note</th><th>Actions</th></tr></thead><tbody>
    ${quizzes.map(q => {
      const status = q.EffectiveReviewStatus || 'Draft';
      return `<tr>
        <td>${escapeHtml(q.QuizName)}</td>
        <td>${badge(REVIEW_STATUS_LABEL[status] || status, REVIEW_STATUS_BADGE[status] || 'pending')} ${q.expired ? badge('Expired', 'rejected') : ''}</td>
        <td>${q.ReviewNote ? escapeHtml(q.ReviewNote) : '—'}</td>
        <td class="row-actions">${renderReviewActions(q.QuizName, status)}</td>
      </tr>`;
    }).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-review-action]').forEach(btn => {
    btn.addEventListener('click', () => handleReviewAction(btn.dataset.reviewAction, btn.dataset.name));
  });
}

function renderReviewActions(quizName, status) {
  const n = escapeHtml(quizName);
  const actions = [];
  if (status === 'Draft') actions.push(`<button class="btn btn-outline btn-sm" data-review-action="UnderReview" data-name="${n}">Submit for Review</button>`);
  if (status === 'UnderReview') {
    actions.push(`<button class="btn btn-success btn-sm" data-review-action="Approved" data-name="${n}">Approve</button>`);
    actions.push(`<button class="btn btn-outline btn-sm" data-review-action="ChangesRequired" data-name="${n}">Request Changes</button>`);
    actions.push(`<button class="btn btn-danger btn-sm" data-review-action="Rejected" data-name="${n}">Reject</button>`);
  }
  if (status === 'ChangesRequired') actions.push(`<button class="btn btn-outline btn-sm" data-review-action="UnderReview" data-name="${n}">Resubmit for Review</button>`);
  if (status === 'Approved') actions.push(`<button class="btn btn-primary btn-sm" data-review-action="publish" data-name="${n}">Publish</button>`);
  if (status === 'Published') actions.push(`<button class="btn btn-outline btn-sm" data-review-action="unpublish" data-name="${n}">Unpublish</button>`);
  if (status === 'Rejected') actions.push(`<button class="btn btn-outline btn-sm" data-review-action="Draft" data-name="${n}">Reopen as Draft</button>`);
  actions.push(`<button class="btn btn-ghost btn-sm" data-review-action="settings" data-name="${n}">Settings</button>`);
  return actions.join('');
}

async function handleReviewAction(action, quizName) {
  if (action === 'settings') {
    const res = await apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams());
    const q = res.success ? (res.data.quizzes || []).find(x => x.QuizName === quizName) : null;
    if (q) openQuizSettingsModal(quizName, q);
    return;
  }
  if (action === 'ChangesRequired') {
    const note = prompt('Note for the quiz creator (what needs to change)?', '');
    const res = await apiCall(API_ACTIONS.requestChanges, { quizName, reviewNote: note || '', ...adminAuthParams() });
    if (res.success) { toast('Changes requested.', 'success'); loadAdminReview(); } else toast(res.message || 'Action failed.', 'error');
    return;
  }
  if (action === 'publish') {
    const res = await apiCall(API_ACTIONS.publishQuiz, { quizName, ...adminAuthParams() });
    if (res.success) { toast('Quiz published.', 'success'); loadAdminReview(); } else toast(res.message || 'Action failed.', 'error');
    return;
  }
  if (action === 'unpublish') {
    const res = await apiCall(API_ACTIONS.unpublishQuiz, { quizName, ...adminAuthParams() });
    if (res.success) { toast('Quiz unpublished.', 'success'); loadAdminReview(); } else toast(res.message || 'Action failed.', 'error');
    return;
  }
  // Draft / UnderReview / Approved / Rejected via the generic reviewQuiz action
  const ok = await confirmModal('Confirm status change', `Set this quiz to "${REVIEW_STATUS_LABEL[action] || action}"?`);
  if (!ok) return;
  const res = await apiCall(API_ACTIONS.reviewQuiz, { quizName, reviewStatus: action, ...adminAuthParams() });
  if (res.success) { toast('Status updated.', 'success'); loadAdminReview(); } else toast(res.message || 'Action failed.', 'error');
}
document.getElementById('refreshReviewBtn').addEventListener('click', loadAdminReview);

/* ============================================================================
   ADMIN: RESULTS
   ============================================================================ */
async function loadAdminResults() {
  const el = document.getElementById('adminResultsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAllResults, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  renderAdminResultsTable(res.data.results || []);
}
function renderAdminResultsTable(rows) {
  const el = document.getElementById('adminResultsTable');
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No results yet</h4></div>`; return; }
  el.innerHTML = `<table><thead><tr><th>Student</th><th>Quiz</th><th>Score</th><th>Percentage</th><th>Date</th><th>Time</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(r => `<tr>
      <td>${escapeHtml(r.StudentName)}</td>
      <td>${escapeHtml(r.QuizName)}</td>
      <td>${escapeHtml(r.Score)}/${escapeHtml(r.TotalQuestions)}</td>
      <td>${fmtPct(r.Percentage)}</td>
      <td>${escapeHtml(r.Date)}</td>
      <td>${escapeHtml(r.Time)}</td>
      <td class="row-actions">
        <button class="btn btn-ghost btn-sm" data-action="view-result" data-id="${escapeHtml(r.ResultID)}">View Details</button>
        <button class="btn btn-danger btn-sm" data-action="delete-result" data-id="${escapeHtml(r.ResultID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="view-result"]').forEach(btn => {
    btn.addEventListener('click', () => openReportModal(rows.find(x => x.ResultID === btn.dataset.id)));
  });

  el.querySelectorAll('[data-action="delete-result"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete this result?', 'This permanently removes the student\'s attempt from Results. This cannot be undone.');
      if (!ok) return;
      const res = await apiCall(API_ACTIONS.deleteResult, { resultId: btn.dataset.id, ...adminAuthParams() });
      if (res.success) { toast('Result deleted.', 'success'); loadAdminResults(); }
      else toast(res.message || 'Could not delete result.', 'error');
    });
  });
}

document.getElementById('resultsSearchInput').addEventListener('input', debounce(async (e) => {
  const q = e.target.value.trim();
  if (!q) { loadAdminResults(); return; }
  const res = await apiCall(API_ACTIONS.searchStudentResults, { query: q, ...adminAuthParams() });
  if (res.success) renderAdminResultsTable(res.data.results || []);
}, 250));

/* ============================================================================
   ADMIN: ANALYTICS
   ============================================================================ */
async function loadAdminAnalytics() {
  const classEl = document.getElementById('classAnalyticsTable');
  const quizEl = document.getElementById('quizAnalyticsTable');
  const topEl = document.getElementById('topStudentsTable');
  classEl.innerHTML = quizEl.innerHTML = topEl.innerHTML = `<div class="empty-state">Loading…</div>`;

  const [classRes, quizRes, resultsRes] = await Promise.all([
    apiCall(API_ACTIONS.getClassAnalytics, adminAuthParams()),
    apiCall(API_ACTIONS.getQuizAnalytics, adminAuthParams()),
    apiCall(API_ACTIONS.getAllResults, adminAuthParams())
  ]);

  if (classRes.success) {
    const rows = classRes.data.classAnalytics || [];
    document.getElementById('classAnalyticsChart').innerHTML = rows.length
      ? buildBarChartSVG('Average score by class', rows.map(r => r.className), rows.map(r => Math.round(r.averagePercentage * 10) / 10), { max: 100, format: v => v + '%' })
      : '';
    classEl.innerHTML = rows.length === 0 ? `<div class="empty-state"><h4>No data yet</h4></div>` :
      `<table><thead><tr><th>Class</th><th>Students</th><th>Attempts</th><th>Average</th><th>Highest</th><th>Lowest</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${escapeHtml(r.className)}</td><td>${r.totalStudents}</td><td>${r.totalAttempts}</td><td>${fmtPct(r.averagePercentage)}</td><td>${fmtPct(r.highestPercentage)}</td><td>${fmtPct(r.lowestPercentage)}</td></tr>`).join('')}
      </tbody></table>`;
  } else classEl.innerHTML = `<div class="empty-state">${escapeHtml(classRes.message)}</div>`;

  if (quizRes.success) {
    const rows = quizRes.data.quizAnalytics || [];
    document.getElementById('quizAnalyticsChart').innerHTML = rows.length
      ? buildBarChartSVG('Average score by quiz', rows.map(r => r.quizName), rows.map(r => Math.round(r.averagePercentage * 10) / 10), { max: 100, format: v => v + '%', color: 'var(--color-gold)' })
      : '';
    quizEl.innerHTML = rows.length === 0 ? `<div class="empty-state"><h4>No data yet</h4></div>` :
      `<table><thead><tr><th>Quiz</th><th>Attempts</th><th>Average</th><th>Highest</th><th>Lowest</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${escapeHtml(r.quizName)}</td><td>${r.totalAttempts}</td><td>${fmtPct(r.averagePercentage)}</td><td>${fmtPct(r.highestPercentage)}</td><td>${fmtPct(r.lowestPercentage)}</td></tr>`).join('')}
      </tbody></table>`;
  } else quizEl.innerHTML = `<div class="empty-state">${escapeHtml(quizRes.message)}</div>`;

  if (resultsRes.success) {
    const results = resultsRes.data.results || [];
    const byStudent = {};
    results.forEach(r => {
      const key = r.StudentID;
      if (!byStudent[key]) byStudent[key] = { name: r.StudentName, total: 0, count: 0 };
      byStudent[key].total += Number(r.Percentage) || 0;
      byStudent[key].count += 1;
    });
    const top = Object.values(byStudent)
      .map(s => ({ name: s.name, avg: s.total / s.count, attempts: s.count }))
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 10);
    document.getElementById('topStudentsChart').innerHTML = top.length
      ? buildBarChartSVG('Top 10 students by average score', top.map(s => s.name), top.map(s => Math.round(s.avg * 10) / 10), { max: 100, format: v => v + '%', color: 'var(--color-success)' })
      : '';
    topEl.innerHTML = top.length === 0 ? `<div class="empty-state"><h4>No data yet</h4></div>` :
      `<table><thead><tr><th>#</th><th>Student</th><th>Average</th><th>Attempts</th></tr></thead><tbody>
        ${top.map((s, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(s.name)}</td><td>${fmtPct(s.avg)}</td><td>${s.attempts}</td></tr>`).join('')}
      </tbody></table>`;
  }
}

/* ============================================================================
   ADMIN: ANNOUNCEMENTS
   ============================================================================ */
async function loadAdminAnnouncements() {
  const el = document.getElementById('adminAnnouncementsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAnnouncements, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.announcements || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No announcements yet</h4></div>`; return; }
  el.innerHTML = `<table><thead><tr><th>Title</th><th>Message</th><th>Status</th><th>Date</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(a => `<tr>
      <td>${escapeHtml(a.Title)}</td>
      <td>${escapeHtml(a.Message)}</td>
      <td>${badge(a.Status, statusBadgeClass(a.Status))}</td>
      <td>${escapeHtml(a.Date)}</td>
      <td class="row-actions">
        <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(a.AnnouncementID)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(a.AnnouncementID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = rows.find(r => r.AnnouncementID === btn.dataset.id);
      document.getElementById('announcementModalTitle').textContent = 'Edit Announcement';
      document.getElementById('announcementId').value = a.AnnouncementID;
      document.getElementById('announcementTitle').value = a.Title;
      document.getElementById('announcementMessage').value = a.Message;
      document.getElementById('announcementStatus').value = a.Status;
      openModal('announcementModal');
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete announcement?', 'This cannot be undone.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteAnnouncement, { announcementId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('Announcement deleted.', 'success'); loadAdminAnnouncements(); }
      else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}
document.getElementById('newAnnouncementBtn').addEventListener('click', () => {
  document.getElementById('announcementModalTitle').textContent = 'New Announcement';
  document.getElementById('announcementForm').reset();
  document.getElementById('announcementId').value = '';
  openModal('announcementModal');
});
document.getElementById('announcementCancelBtn').addEventListener('click', () => closeModal('announcementModal'));
document.getElementById('announcementForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('announcementId').value;
  const btn = document.getElementById('announcementSaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    title: document.getElementById('announcementTitle').value.trim(),
    message: document.getElementById('announcementMessage').value.trim(),
    status: document.getElementById('announcementStatus').value,
    ...adminAuthParams()
  };
  const res = id
    ? await apiCall(API_ACTIONS.updateAnnouncement, { announcementId: id, ...payload })
    : await apiCall(API_ACTIONS.createAnnouncement, payload);
  setBtnLoading(btn, false);
  if (res.success) {
    toast(id ? 'Announcement updated.' : 'Announcement created.', 'success');
    closeModal('announcementModal');
    loadAdminAnnouncements();
  } else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: CONTACTS (CRUD)
   ============================================================================ */
async function loadAdminContacts() {
  const el = document.getElementById('adminContactsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getContacts, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.contacts || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No contacts yet</h4><p>Add one so it shows on the public Contact page.</p></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>WhatsApp</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(c => `<tr>
      <td>${escapeHtml(c.Name)}</td>
      <td>${escapeHtml(c.Role)}</td>
      <td>${escapeHtml(c.Phone)}</td>
      <td>${escapeHtml(c.WhatsApp)}</td>
      <td>${escapeHtml(c.Email)}</td>
      <td>${badge(c.Status, statusBadgeClass(c.Status))}</td>
      <td class="row-actions">
        <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(c.ContactID)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(c.ContactID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = rows.find(r => r.ContactID === btn.dataset.id);
      document.getElementById('contactModalTitle').textContent = 'Edit Contact';
      document.getElementById('contactId').value = c.ContactID;
      document.getElementById('contactName').value = c.Name || '';
      document.getElementById('contactRole').value = c.Role || '';
      document.getElementById('contactPhone').value = c.Phone || '';
      document.getElementById('contactWhatsapp').value = c.WhatsApp || '';
      document.getElementById('contactEmail').value = c.Email || '';
      document.getElementById('contactStatus').value = c.Status || 'Active';
      openModal('contactModal');
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete contact?', 'This cannot be undone.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteContact, { contactId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('Contact deleted.', 'success'); loadAdminContacts(); } else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}
document.getElementById('newContactBtn').addEventListener('click', () => {
  document.getElementById('contactModalTitle').textContent = 'New Contact';
  document.getElementById('contactForm').reset();
  document.getElementById('contactId').value = '';
  openModal('contactModal');
});
document.getElementById('contactCancelBtn').addEventListener('click', () => closeModal('contactModal'));
document.getElementById('contactForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('contactId').value;
  const btn = document.getElementById('contactSaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    name: document.getElementById('contactName').value.trim(),
    role: document.getElementById('contactRole').value.trim(),
    phone: document.getElementById('contactPhone').value.trim(),
    whatsapp: document.getElementById('contactWhatsapp').value.trim(),
    email: document.getElementById('contactEmail').value.trim(),
    status: document.getElementById('contactStatus').value,
    ...adminAuthParams()
  };
  const res = id
    ? await apiCall(API_ACTIONS.updateContact, { contactId: id, ...payload })
    : await apiCall(API_ACTIONS.createContact, payload);
  setBtnLoading(btn, false);
  if (res.success) { toast(id ? 'Contact updated.' : 'Contact created.', 'success'); closeModal('contactModal'); loadAdminContacts(); }
  else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: GALLERY (CRUD)
   ============================================================================ */
let galleryPhotoData = '';
document.getElementById('galleryPhotoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    galleryPhotoData = await resizeImageFile(file, 900, 0.82);
    document.getElementById('galleryPhotoPreview').src = galleryPhotoData;
  } catch (err) { toast('Could not read that image.', 'error'); }
});

async function loadAdminGallery() {
  const el = document.getElementById('adminGalleryTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getGallery, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.gallery || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No photos yet</h4><p>Add one to show it on the public gallery.</p></div>`; return; }

  el.innerHTML = `<table><thead><tr><th></th><th>Title</th><th>Category</th><th>Sort</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(g => `<tr>
      <td><img class="table-thumb" src="${escapeHtml(g.ImageUrl)}" alt=""></td>
      <td>${escapeHtml(g.Title)}</td>
      <td>${escapeHtml(g.Category)}</td>
      <td>${escapeHtml(String(g.SortOrder ?? 0))}</td>
      <td>${badge(g.Status, statusBadgeClass(g.Status))}</td>
      <td class="row-actions">
        <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(g.GalleryID)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(g.GalleryID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = rows.find(r => r.GalleryID === btn.dataset.id);
      galleryPhotoData = g.ImageUrl || '';
      document.getElementById('galleryModalTitle').textContent = 'Edit Photo';
      document.getElementById('galleryId').value = g.GalleryID;
      document.getElementById('galleryPhotoPreview').src = g.ImageUrl || '';
      document.getElementById('galleryTitle').value = g.Title || '';
      document.getElementById('galleryCategory').value = g.Category || '';
      document.getElementById('galleryCaption').value = g.Caption || '';
      document.getElementById('gallerySortOrder').value = g.SortOrder ?? 0;
      document.getElementById('galleryStatus').value = g.Status || 'Active';
      openModal('galleryModal');
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete photo?', 'This cannot be undone.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteGalleryItem, { galleryId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('Photo deleted.', 'success'); loadAdminGallery(); } else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}
document.getElementById('newGalleryBtn').addEventListener('click', () => {
  galleryPhotoData = '';
  document.getElementById('galleryModalTitle').textContent = 'New Photo';
  document.getElementById('galleryForm').reset();
  document.getElementById('galleryId').value = '';
  document.getElementById('galleryPhotoPreview').src = '';
  openModal('galleryModal');
});
document.getElementById('galleryCancelBtn').addEventListener('click', () => closeModal('galleryModal'));
document.getElementById('galleryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('galleryId').value;
  if (!galleryPhotoData) { toast('Please upload a photo.', 'error'); return; }
  const btn = document.getElementById('gallerySaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    title: document.getElementById('galleryTitle').value.trim(),
    imageUrl: galleryPhotoData,
    category: document.getElementById('galleryCategory').value.trim(),
    caption: document.getElementById('galleryCaption').value.trim(),
    sortOrder: document.getElementById('gallerySortOrder').value,
    status: document.getElementById('galleryStatus').value,
    ...adminAuthParams()
  };
  const res = id
    ? await apiCall(API_ACTIONS.updateGalleryItem, { galleryId: id, ...payload })
    : await apiCall(API_ACTIONS.createGalleryItem, payload);
  setBtnLoading(btn, false);
  if (res.success) { toast(id ? 'Photo updated.' : 'Photo added.', 'success'); closeModal('galleryModal'); loadAdminGallery(); }
  else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: ADVERTISEMENTS (CRUD)
   ============================================================================ */
let advertisementPhotoData = '';
document.getElementById('advertisementPhotoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    advertisementPhotoData = await resizeImageFile(file, 1000, 0.82);
    document.getElementById('advertisementPhotoPreview').src = advertisementPhotoData;
  } catch (err) { toast('Could not read that image.', 'error'); }
});

async function loadAdminAdvertisements() {
  const el = document.getElementById('adminAdvertisementsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAdvertisements, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.advertisements || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No advertisements yet</h4><p>Add one to show it on the public site.</p></div>`; return; }

  el.innerHTML = `<table><thead><tr><th></th><th>Title</th><th>Start</th><th>End</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(a => `<tr>
      <td><img class="table-thumb" src="${escapeHtml(a.ImageUrl)}" alt=""></td>
      <td>${escapeHtml(a.Title)}</td>
      <td>${escapeHtml(a.StartDate) || '—'}</td>
      <td>${escapeHtml(a.EndDate) || '—'}</td>
      <td>${badge(a.Status, statusBadgeClass(a.Status))}</td>
      <td class="row-actions">
        <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(a.AdID)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(a.AdID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = rows.find(r => r.AdID === btn.dataset.id);
      advertisementPhotoData = a.ImageUrl || '';
      document.getElementById('advertisementModalTitle').textContent = 'Edit Advertisement';
      document.getElementById('advertisementId').value = a.AdID;
      document.getElementById('advertisementPhotoPreview').src = a.ImageUrl || '';
      document.getElementById('advertisementTitle').value = a.Title || '';
      document.getElementById('advertisementLinkUrl').value = a.LinkUrl || '';
      document.getElementById('advertisementStartDate').value = a.StartDate || '';
      document.getElementById('advertisementEndDate').value = a.EndDate || '';
      document.getElementById('advertisementSortOrder').value = a.SortOrder ?? 0;
      document.getElementById('advertisementStatus').value = a.Status || 'Active';
      openModal('advertisementModal');
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete advertisement?', 'This cannot be undone.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteAdvertisement, { adId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('Advertisement deleted.', 'success'); loadAdminAdvertisements(); } else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}
document.getElementById('newAdvertisementBtn').addEventListener('click', () => {
  advertisementPhotoData = '';
  document.getElementById('advertisementModalTitle').textContent = 'New Advertisement';
  document.getElementById('advertisementForm').reset();
  document.getElementById('advertisementId').value = '';
  document.getElementById('advertisementPhotoPreview').src = '';
  openModal('advertisementModal');
});
document.getElementById('advertisementCancelBtn').addEventListener('click', () => closeModal('advertisementModal'));
document.getElementById('advertisementForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('advertisementId').value;
  if (!advertisementPhotoData) { toast('Please upload a banner image.', 'error'); return; }
  const btn = document.getElementById('advertisementSaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    title: document.getElementById('advertisementTitle').value.trim(),
    imageUrl: advertisementPhotoData,
    linkUrl: document.getElementById('advertisementLinkUrl').value.trim(),
    startDate: document.getElementById('advertisementStartDate').value,
    endDate: document.getElementById('advertisementEndDate').value,
    sortOrder: document.getElementById('advertisementSortOrder').value,
    status: document.getElementById('advertisementStatus').value,
    ...adminAuthParams()
  };
  const res = id
    ? await apiCall(API_ACTIONS.updateAdvertisement, { adId: id, ...payload })
    : await apiCall(API_ACTIONS.createAdvertisement, payload);
  setBtnLoading(btn, false);
  if (res.success) { toast(id ? 'Advertisement updated.' : 'Advertisement created.', 'success'); closeModal('advertisementModal'); loadAdminAdvertisements(); }
  else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: FAQS (CRUD)
   ============================================================================ */
async function loadAdminFaqs() {
  const el = document.getElementById('adminFaqsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getFaqs, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.faqs || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No FAQs yet</h4><p>Add one to show it on the public site.</p></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Question</th><th>Category</th><th>Sort</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(f => `<tr>
      <td>${escapeHtml(f.Question)}</td>
      <td>${escapeHtml(f.Category)}</td>
      <td>${escapeHtml(String(f.SortOrder ?? 0))}</td>
      <td>${badge(f.Status, statusBadgeClass(f.Status))}</td>
      <td class="row-actions">
        <button class="btn btn-outline btn-sm" data-action="edit" data-id="${escapeHtml(f.FaqID)}">Edit</button>
        <button class="btn btn-danger btn-sm" data-action="delete" data-id="${escapeHtml(f.FaqID)}">Delete</button>
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = rows.find(r => r.FaqID === btn.dataset.id);
      document.getElementById('faqModalTitle').textContent = 'Edit FAQ';
      document.getElementById('faqId').value = f.FaqID;
      document.getElementById('faqQuestion').value = f.Question || '';
      document.getElementById('faqAnswer').value = f.Answer || '';
      document.getElementById('faqCategory').value = f.Category || '';
      document.getElementById('faqSortOrder').value = f.SortOrder ?? 0;
      document.getElementById('faqStatus').value = f.Status || 'Active';
      openModal('faqModal');
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete FAQ?', 'This cannot be undone.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteFaq, { faqId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('FAQ deleted.', 'success'); loadAdminFaqs(); } else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}
document.getElementById('newFaqBtn').addEventListener('click', () => {
  document.getElementById('faqModalTitle').textContent = 'New FAQ';
  document.getElementById('faqForm').reset();
  document.getElementById('faqId').value = '';
  openModal('faqModal');
});
document.getElementById('faqCancelBtn').addEventListener('click', () => closeModal('faqModal'));
document.getElementById('faqForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('faqId').value;
  const btn = document.getElementById('faqSaveBtn');
  setBtnLoading(btn, true);
  const payload = {
    question: document.getElementById('faqQuestion').value.trim(),
    answer: document.getElementById('faqAnswer').value.trim(),
    category: document.getElementById('faqCategory').value.trim(),
    sortOrder: document.getElementById('faqSortOrder').value,
    status: document.getElementById('faqStatus').value,
    ...adminAuthParams()
  };
  const res = id
    ? await apiCall(API_ACTIONS.updateFaq, { faqId: id, ...payload })
    : await apiCall(API_ACTIONS.createFaq, payload);
  setBtnLoading(btn, false);
  if (res.success) { toast(id ? 'FAQ updated.' : 'FAQ added.', 'success'); closeModal('faqModal'); loadAdminFaqs(); }
  else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: BRANDING (singleton settings)
   ============================================================================ */
let brandLogoData = '';
let brandFaviconData = '';
document.getElementById('brandLogoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    brandLogoData = await resizeImageFile(file, 400, 0.85);
    document.getElementById('brandLogoPreview').src = brandLogoData;
    applyLogoEverywhere(brandLogoData); // instant preview across the whole site; click Save to keep it permanently
  } catch (err) { toast('Could not read that image.', 'error'); }
});
document.getElementById('brandFaviconInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    brandFaviconData = await resizeImageFile(file, 96, 0.9);
    document.getElementById('brandFaviconPreview').src = brandFaviconData;
  } catch (err) { toast('Could not read that image.', 'error'); }
});

async function loadAdminBranding() {
  const res = await apiCall(API_ACTIONS.getBranding, adminAuthParams());
  if (!res.success) { toast(res.message || 'Could not load branding.', 'error'); return; }
  const b = res.data.branding || {};
  brandLogoData = b.LogoUrl || '';
  brandFaviconData = b.FaviconUrl || '';
  document.getElementById('brandSiteName').value = b.SiteName || '';
  document.getElementById('brandTagline').value = b.Tagline || '';
  if (b.LogoUrl) document.getElementById('brandLogoPreview').src = b.LogoUrl; else document.getElementById('brandLogoPreview').removeAttribute('src');
  document.getElementById('brandFaviconPreview').src = b.FaviconUrl || '';
  document.getElementById('brandPrimaryColor').value = b.PrimaryColor || '';
  document.getElementById('brandAccentColor').value = b.AccentColor || '';
  document.getElementById('brandContactEmail').value = b.ContactEmail || '';
  document.getElementById('brandContactPhone').value = b.ContactPhone || '';
  document.getElementById('brandAddress').value = b.Address || '';
  document.getElementById('brandFacebookUrl').value = b.FacebookUrl || '';
  document.getElementById('brandInstagramUrl').value = b.InstagramUrl || '';
  document.getElementById('brandYoutubeUrl').value = b.YoutubeUrl || '';
}
document.getElementById('brandingForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('brandingSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.updateBranding, {
    siteName: document.getElementById('brandSiteName').value.trim(),
    tagline: document.getElementById('brandTagline').value.trim(),
    logoUrl: brandLogoData,
    faviconUrl: brandFaviconData,
    primaryColor: document.getElementById('brandPrimaryColor').value.trim(),
    accentColor: document.getElementById('brandAccentColor').value.trim(),
    contactEmail: document.getElementById('brandContactEmail').value.trim(),
    contactPhone: document.getElementById('brandContactPhone').value.trim(),
    address: document.getElementById('brandAddress').value.trim(),
    facebookUrl: document.getElementById('brandFacebookUrl').value.trim(),
    instagramUrl: document.getElementById('brandInstagramUrl').value.trim(),
    youtubeUrl: document.getElementById('brandYoutubeUrl').value.trim(),
    ...adminAuthParams()
  });
  setBtnLoading(btn, false);
  if (res.success) { toast('Branding updated.', 'success'); applyBranding(); }
  else toast(res.message || 'Save failed.', 'error');
});

document.getElementById('brandLogoRemove').addEventListener('click', async () => {
  if (!brandLogoData && !document.getElementById('brandLogoPreview').getAttribute('src')) { toast('There is no custom logo to remove.', 'warning'); return; }
  brandLogoData = '';
  document.getElementById('brandLogoPreview').removeAttribute('src');
  document.getElementById('brandLogoInput').value = '';
  const res = await apiCall(API_ACTIONS.updateBranding, { logoUrl: '', ...adminAuthParams() });
  if (res.success) { applyLogoEverywhere(''); toast('Custom logo removed.', 'success'); } else toast(res.message || 'Could not remove the logo.', 'error');
});

/* ============================================================================
   ADMIN: ADMIN MANAGEMENT (Super Admin only)
   ============================================================================ */
async function loadAdminManagement() {
  const el = document.getElementById('adminManagementTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAdmins, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.admins || [];
  const me = Session.getAdmin();

  el.innerHTML = `<table><thead><tr><th>Admin</th><th>Email</th><th>Role</th><th>Permissions</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(a => `<tr>
      <td><div class="table-name-cell"><img class="avatar-sm" src="${photoOrDefault(a.Photo)}" alt=""> ${escapeHtml(a.Name)}</div></td>
      <td>${escapeHtml(a.Email)}</td>
      <td>${escapeHtml(a.Role)}</td>
      <td>${escapeHtml(a.Permissions) || '—'}</td>
      <td>${badge(a.Status, statusBadgeClass(a.Status))}</td>
      <td class="row-actions">
        ${a.Status !== 'Active' ? `<button class="btn btn-success btn-sm" data-action="approve" data-id="${escapeHtml(a.AdminID)}">Approve</button>` : ''}
        ${a.Status !== 'Rejected' ? `<button class="btn btn-danger btn-sm" data-action="reject" data-id="${escapeHtml(a.AdminID)}">Reject</button>` : ''}
        ${a.Status === 'Active' ? `<button class="btn btn-outline btn-sm" data-action="deactivate" data-id="${escapeHtml(a.AdminID)}">Deactivate</button>` : ''}
        <button class="btn btn-ghost btn-sm" data-action="permissions" data-id="${escapeHtml(a.AdminID)}">Edit Permissions</button>
        ${me && me.adminId !== a.AdminID ? `<button class="btn btn-danger btn-sm" data-action="remove" data-id="${escapeHtml(a.AdminID)}">Remove</button>` : ''}
      </td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="approve"]').forEach(btn => btn.addEventListener('click', () => handleAdminAction('approveAdmin', btn.dataset.id, 'approve')));
  el.querySelectorAll('[data-action="reject"]').forEach(btn => btn.addEventListener('click', () => handleAdminAction('rejectAdmin', btn.dataset.id, 'reject')));
  el.querySelectorAll('[data-action="deactivate"]').forEach(btn => btn.addEventListener('click', () => handleAdminAction('setAdminStatus', btn.dataset.id, 'deactivate', { status: 'Inactive' })));
  el.querySelectorAll('[data-action="remove"]').forEach(btn => btn.addEventListener('click', () => handleAdminAction('removeAdmin', btn.dataset.id, 'remove')));
  el.querySelectorAll('[data-action="permissions"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = rows.find(r => r.AdminID === btn.dataset.id);
      openAdminEditModal(a);
    });
  });
}

async function handleAdminAction(actionName, adminId, label, extra = {}) {
  const ok = await confirmModal(`Confirm ${label}`, `Are you sure you want to ${label} this admin?`);
  if (!ok) return;
  const res = await apiCall(API_ACTIONS[actionName], { adminId, ...extra, ...adminAuthParams() });
  if (res.success) { toast(res.message || 'Updated.', 'success'); loadAdminManagement(); } else toast(res.message || 'Action failed.', 'error');
}

document.getElementById('newAdminBtn').addEventListener('click', () => openAdminEditModal(null));

function openAdminEditModal(admin) {
  const form = document.getElementById('adminEditForm');
  form.reset();
  document.querySelectorAll('.perm-check').forEach(c => c.checked = false);

  if (admin) {
    document.getElementById('adminEditModalTitle').textContent = 'Edit Permissions — ' + admin.Name;
    document.getElementById('adminEditId').value = admin.AdminID;
    document.getElementById('adminEditName').value = admin.Name;
    document.getElementById('adminEditEmail').value = admin.Email;
    document.getElementById('adminEditRole').value = String(admin.Role || '').toLowerCase().includes('super') ? 'SuperAdmin' : 'Admin';
    document.getElementById('adminEditNameField').classList.add('hidden');
    document.getElementById('adminEditEmailField').classList.add('hidden');
    document.getElementById('adminEditPasswordField').classList.add('hidden');
    document.getElementById('adminEditPassword').required = false;
    const perms = String(admin.Permissions || '').split(',').map(s => s.trim());
    document.querySelectorAll('.perm-check').forEach(c => { c.checked = perms.includes(c.value); });
  } else {
    document.getElementById('adminEditModalTitle').textContent = 'Add Admin';
    document.getElementById('adminEditId').value = '';
    document.getElementById('adminEditRole').value = 'Admin';
    document.getElementById('adminEditNameField').classList.remove('hidden');
    document.getElementById('adminEditEmailField').classList.remove('hidden');
    document.getElementById('adminEditPasswordField').classList.remove('hidden');
    document.getElementById('adminEditPassword').required = true;
  }
  openModal('adminEditModal');
}
document.getElementById('adminEditCancelBtn').addEventListener('click', () => closeModal('adminEditModal'));
document.getElementById('adminEditForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('adminEditId').value;
  const btn = document.getElementById('adminEditSaveBtn');
  setBtnLoading(btn, true);
  const permissions = Array.from(document.querySelectorAll('.perm-check:checked')).map(c => c.value);
  const role = document.getElementById('adminEditRole').value;

  let res;
  if (id) {
    res = await apiCall(API_ACTIONS.updateAdminPermissions, { adminId: id, permissions: permissions.join(','), role, ...adminAuthParams() });
  } else {
    res = await apiCall(API_ACTIONS.createAdmin, {
      name: document.getElementById('adminEditName').value.trim(),
      email: document.getElementById('adminEditEmail').value.trim(),
      password: document.getElementById('adminEditPassword').value,
      role, permissions: permissions.join(','),
      ...adminAuthParams()
    });
  }
  setBtnLoading(btn, false);
  if (res.success) { toast(id ? 'Permissions updated.' : 'Admin created — pending approval.', 'success'); closeModal('adminEditModal'); loadAdminManagement(); }
  else toast(res.message || 'Save failed.', 'error');
});

/* ============================================================================
   ADMIN: PROFILE (editable)
   ============================================================================ */
let adminProfilePhotoData = '';
function loadAdminProfile() {
  const a = Session.getAdmin();
  adminProfilePhotoData = a.photo || '';
  document.getElementById('adminProfilePhotoPreview').src = photoOrDefault(a.photo);
  document.getElementById('adminProfileName').value = a.name || '';
  document.getElementById('adminProfileEmail').value = a.email || '';
  document.getElementById('adminProfileRole').value = a.role || '';
  document.getElementById('adminProfilePassword').value = '';
  document.getElementById('adminProfileFormMsg').classList.add('hidden');
}
document.getElementById('adminProfilePhotoInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    adminProfilePhotoData = await resizeImageFile(file);
    document.getElementById('adminProfilePhotoPreview').src = adminProfilePhotoData;
  } catch { toast('Could not read that image.', 'error'); }
});
document.getElementById('adminProfileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('adminProfileSaveBtn');
  setBtnLoading(btn, true);
  const payload = { name: document.getElementById('adminProfileName').value.trim(), photo: adminProfilePhotoData, ...adminAuthParams() };
  const pw = document.getElementById('adminProfilePassword').value;
  if (pw) payload.newPassword = pw;

  const res = await apiCall(API_ACTIONS.updateAdminProfile, payload);
  setBtnLoading(btn, false);
  const msg = document.getElementById('adminProfileFormMsg');
  if (res.success) {
    const a = Session.getAdmin();
    Session.setAdmin({ ...a, name: payload.name, photo: payload.photo });
    applyAdminSessionToUI();
    msg.textContent = 'Profile updated.';
    msg.classList.remove('hidden');
    toast('Profile updated.', 'success');
  } else toast(res.message || 'Could not update profile.', 'error');
});

/* ============================================================================
   NAVY STAMP (SVG, vector — always crisp, never blurry, at any zoom/print size)
   Reused on certificates and on result receipts, per the brief.
   ============================================================================ */
let stampSeq = 0;
function navyStampSVG(size = 130) {
  const id = `stamp-${Date.now()}-${stampSeq++}`;
  const r = size / 2;
  return `
  <svg class="navy-stamp" width="${size}" height="${size}" viewBox="0 0 130 130" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <path id="${id}-top" d="M 15,65 A 50,50 0 0 1 115,65" fill="none"/>
      <path id="${id}-bottom" d="M 115,68 A 50,50 0 0 1 15,68" fill="none"/>
    </defs>
    <g transform="rotate(-8 65 65)">
      <circle cx="65" cy="65" r="62" fill="none" stroke="#1E3A8A" stroke-width="2.5"/>
      <circle cx="65" cy="65" r="54" fill="none" stroke="#1E3A8A" stroke-width="1.2"/>
      <circle cx="65" cy="65" r="4" fill="#1E3A8A"/>
      <path d="M48 66 L59 77 L83 51" fill="none" stroke="#1E3A8A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <text font-family="Sora, sans-serif" font-size="11.5" font-weight="700" fill="#1E3A8A" letter-spacing="1.5">
        <textPath href="#${id}-top" startOffset="50%" text-anchor="middle">ARY QUIZE BANK</textPath>
      </text>
      <text font-family="Sora, sans-serif" font-size="9.5" font-weight="700" fill="#1E3A8A" letter-spacing="3">
        <textPath href="#${id}-bottom" startOffset="50%" text-anchor="middle">★ OFFICIAL SEAL ★</textPath>
      </text>
    </g>
  </svg>`;
}

/* ============================================================================
   LEADERBOARD (score desc, ties broken by faster completion time)
   ============================================================================ */
async function populateLeaderboardQuizSelect(selectId, quizzes) {
  const sel = document.getElementById(selectId);
  sel.innerHTML = quizzes.map(q => `<option value="${escapeHtml(q.quizName || q.QuizName)}">${escapeHtml(q.quizName || q.QuizName)}</option>`).join('');
}

async function loadStudentLeaderboard() {
  const res = await apiCall(API_ACTIONS.getQuizzes, { studentId: Session.getStudent().studentId });
  const quizzes = res.success ? (res.data.quizzes || []) : [];
  const sel = document.getElementById('studentLeaderboardQuizSelect');
  if (quizzes.length === 0) { document.getElementById('studentLeaderboardList').innerHTML = `<div class="empty-state"><h4>No published quizzes yet</h4></div>`; sel.innerHTML = ''; return; }
  await populateLeaderboardQuizSelect('studentLeaderboardQuizSelect', quizzes);
  renderLeaderboardForSelect('studentLeaderboardQuizSelect', 'studentLeaderboardList');
  sel.onchange = () => renderLeaderboardForSelect('studentLeaderboardQuizSelect', 'studentLeaderboardList');
}

async function loadAdminLeaderboard() {
  const res = await apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams());
  const quizzes = res.success ? (res.data.quizzes || []) : [];
  const sel = document.getElementById('adminLeaderboardQuizSelect');
  if (quizzes.length === 0) { document.getElementById('adminLeaderboardList').innerHTML = `<div class="empty-state"><h4>No quizzes yet</h4></div>`; sel.innerHTML = ''; return; }
  await populateLeaderboardQuizSelect('adminLeaderboardQuizSelect', quizzes);
  renderLeaderboardForSelect('adminLeaderboardQuizSelect', 'adminLeaderboardList');
  sel.onchange = () => renderLeaderboardForSelect('adminLeaderboardQuizSelect', 'adminLeaderboardList');
}

async function renderLeaderboardForSelect(selectId, listId) {
  const quizName = document.getElementById(selectId).value;
  const listEl = document.getElementById(listId);
  if (!quizName) { listEl.innerHTML = `<div class="empty-state"><h4>No quiz selected</h4></div>`; return; }
  listEl.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getLeaderboard, { quizName });
  if (!res.success) { listEl.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.leaderboard || [];
  if (rows.length === 0) { listEl.innerHTML = `<div class="empty-state"><h4>No attempts yet</h4></div>`; return; }

  listEl.className = 'leaderboard-list';
  listEl.innerHTML = rows.map(r => {
    const topClass = r.rank === 1 ? 'is-top1' : r.rank === 2 ? 'is-top2' : r.rank === 3 ? 'is-top3' : '';
    const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : '';
    return `
    <div class="leaderboard-row ${topClass}">
      <div class="leaderboard-rank">${medal || r.rank}</div>
      <div class="leaderboard-name">
        <img class="avatar-sm" src="${photoOrDefault(r.photo)}" alt="">
        <span>${escapeHtml(r.studentName)}</span>
      </div>
      <div class="leaderboard-meta">
        <span><strong>${fmtPct(r.percentage)}</strong></span>
        <span>${escapeHtml(r.score)}/${escapeHtml(r.totalQuestions)}</span>
        ${r.timeTakenSeconds !== null ? `<span><strong>${formatDuration(r.timeTakenSeconds)}</strong></span>` : ''}
      </div>
    </div>`;
  }).join('');
}

/* ============================================================================
   NOTIFICATIONS — in-app + browser Notification API while the app is open.
   (True push-to-a-closed-app needs a Firebase/service-worker backend, which
   this Sheets-based stack doesn't have — see the setup notes.)
   ============================================================================ */
let notifPollHandle = null;

function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function startNotificationPolling() {
  stopNotificationPolling();
  checkForNewNotifications(); // immediate check on login
  notifPollHandle = setInterval(checkForNewNotifications, 25000);
}
function stopNotificationPolling() { if (notifPollHandle) clearInterval(notifPollHandle); notifPollHandle = null; }

async function checkForNewNotifications() {
  const s = Session.getStudent();
  if (!s) return;
  const res = await apiCall(API_ACTIONS.getNotifications, { studentId: s.studentId, className: s.className || '' });
  if (!res.success) return;
  const rows = res.data.notifications || [];
  const lastSeenKey = `aryLastNotifSeen_${s.studentId}`;
  const lastSeen = localStorage.getItem(lastSeenKey) || '';
  const unseen = rows.filter(r => `${r.CreatedDate} ${r.CreatedTime}` > lastSeen);

  document.getElementById('studentNotifDot')?.classList.toggle('hidden', unseen.length === 0);
  document.getElementById('studentNotifBellDot')?.classList.toggle('hidden', unseen.length === 0);

  if (unseen.length > 0) {
    const latest = unseen[0];
    showInAppAlert(latest.Title, latest.Message);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification(latest.Title, { body: latest.Message, icon: DEFAULT_AVATAR }); } catch { /* ignore */ }
    }
  }
}

function showInAppAlert(title, message) {
  const el = document.createElement('div');
  el.className = 'in-app-alert';
  el.innerHTML = `<h4>🔔 ${escapeHtml(title)}</h4><p>${escapeHtml(message)}</p>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

async function loadStudentNotifications() {
  const s = Session.getStudent();
  const el = document.getElementById('studentNotificationsList');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getNotifications, { studentId: s.studentId, className: s.className || '' });
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.notifications || [];
  el.innerHTML = rows.length === 0
    ? `<div class="empty-state"><h4>No notifications yet</h4></div>`
    : rows.map(n => `<div class="announcement-item"><h4>${escapeHtml(n.Title)}</h4><p>${escapeHtml(n.Message)}</p><time>${escapeHtml(n.CreatedDate)} · ${escapeHtml(n.CreatedTime)}</time></div>`).join('');

  // Mark everything up to the newest as seen, and clear the bell dot.
  if (rows.length > 0) {
    localStorage.setItem(`aryLastNotifSeen_${s.studentId}`, `${rows[0].CreatedDate} ${rows[0].CreatedTime}`);
    document.getElementById('studentNotifDot')?.classList.add('hidden');
    document.getElementById('studentNotifBellDot')?.classList.add('hidden');
  }
}

async function loadAdminNotifications() {
  const el = document.getElementById('adminNotificationsTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAllNotificationsAdmin, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const rows = res.data.notifications || [];
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>No notifications sent yet</h4></div>`; return; }

  el.innerHTML = `<table><thead><tr><th>Title</th><th>Message</th><th>Sent to</th><th>Date</th><th>Actions</th></tr></thead><tbody>
    ${rows.map(n => `<tr>
      <td>${escapeHtml(n.Title)}</td>
      <td>${escapeHtml(n.Message)}</td>
      <td>${n.TargetType === 'All' ? 'All Students' : n.TargetType === 'Class' ? 'Class: ' + escapeHtml(n.TargetValue) : 'Student: ' + escapeHtml(n.TargetValue)}</td>
      <td>${escapeHtml(n.CreatedDate)} ${escapeHtml(n.CreatedTime)}</td>
      <td class="row-actions"><button class="btn btn-danger btn-sm" data-action="delete-notif" data-id="${escapeHtml(n.NotificationID)}">Delete</button></td>
    </tr>`).join('')}
  </tbody></table>`;

  el.querySelectorAll('[data-action="delete-notif"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirmModal('Delete notification?', 'Students will no longer see this.');
      if (!ok) return;
      const res2 = await apiCall(API_ACTIONS.deleteNotification, { notificationId: btn.dataset.id, ...adminAuthParams() });
      if (res2.success) { toast('Notification deleted.', 'success'); loadAdminNotifications(); }
      else toast(res2.message || 'Delete failed.', 'error');
    });
  });
}

document.getElementById('newNotificationBtn').addEventListener('click', () => {
  document.getElementById('notificationForm').reset();
  document.getElementById('notifTargetValueField').classList.add('hidden');
  openModal('notificationModal');
});
document.getElementById('notificationCancelBtn').addEventListener('click', () => closeModal('notificationModal'));
document.getElementById('notifTargetType').addEventListener('change', (e) => {
  const field = document.getElementById('notifTargetValueField');
  const label = document.getElementById('notifTargetValueLabel');
  if (e.target.value === 'All') { field.classList.add('hidden'); }
  else {
    field.classList.remove('hidden');
    label.textContent = e.target.value === 'Class' ? 'Class name (e.g. BSN-3A)' : 'Student ID';
  }
});
document.getElementById('notificationForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('notificationSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.createNotification, {
    title: document.getElementById('notifTitle').value.trim(),
    message: document.getElementById('notifMessage').value.trim(),
    targetType: document.getElementById('notifTargetType').value,
    targetValue: document.getElementById('notifTargetValue').value.trim(),
    ...adminAuthParams()
  });
  setBtnLoading(btn, false);
  if (res.success) { toast('Notification sent.', 'success'); closeModal('notificationModal'); loadAdminNotifications(); }
  else toast(res.message || 'Could not send notification.', 'error');
});

/* ============================================================================
   ADMIN: STUDENT PERFORMANCE PANEL (screenshot / PDF / Gmail / WhatsApp)
   ============================================================================ */
let currentPerfStudentId = null;
let currentPerfStudent = null;

async function loadStudentPerformance(studentId) {
  currentPerfStudentId = studentId;
  document.getElementById('perfCaptureArea').innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getStudentPerformance, { studentId, ...adminAuthParams() });
  if (!res.success) { document.getElementById('perfCaptureArea').innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  const d = res.data;
  currentPerfStudent = d.profile;

  document.getElementById('perfStudentName').textContent = d.profile.Name + ' — Performance';
  document.getElementById('perfCaptureArea').innerHTML = `
    <div id="perfStamp" class="result-receipt-stamp"></div>
    <div class="welcome-banner">
      <img id="perfPhoto" class="avatar-lg" src="${photoOrDefault(d.profile.Photo)}" alt="">
      <div>
        <h2 id="perfName">${escapeHtml(d.profile.Name)}</h2>
        <p class="section-sub">${escapeHtml(d.profile.Class || '')} · ${escapeHtml(d.profile.Email)}</p>
      </div>
    </div>
    <div class="stat-grid" id="perfStatGrid">
      <div class="stat-card"><div class="stat-label">Quizzes Attempted</div><div class="stat-value">${d.attempts}</div></div>
      <div class="stat-card"><div class="stat-label">Average Score</div><div class="stat-value">${fmtPct(d.averagePercentage)}</div></div>
      <div class="stat-card"><div class="stat-label">Best Result</div><div class="stat-value">${d.bestResult ? fmtPct(d.bestResult.Percentage) : '—'}</div><div class="stat-sub">${d.bestResult ? escapeHtml(d.bestResult.QuizName) : ''}</div></div>
      <div class="stat-card"><div class="stat-label">Weakest Result</div><div class="stat-value">${d.worstResult ? fmtPct(d.worstResult.Percentage) : '—'}</div><div class="stat-sub">${d.worstResult ? escapeHtml(d.worstResult.QuizName) : ''}</div></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>All Results</h3></div>
      <div class="table-wrap">${d.results.length === 0 ? `<div class="empty-state"><h4>No attempts yet</h4></div>` : `
        <table><thead><tr><th>Quiz</th><th>Score</th><th>Percentage</th><th>Date</th><th>Action</th></tr></thead><tbody>
          ${d.results.map(r => `<tr><td>${escapeHtml(r.QuizName)}</td><td>${escapeHtml(r.Score)}/${escapeHtml(r.TotalQuestions)}</td><td>${fmtPct(r.Percentage)}</td><td>${escapeHtml(r.Date)}</td><td><button class="btn btn-ghost btn-sm" data-view-perf-result="${escapeHtml(r.ResultID)}">View Details</button></td></tr>`).join('')}
        </tbody></table>`}
      </div>
    </div>
  `;
  document.getElementById('perfStamp').innerHTML = navyStampSVG(72);
  document.getElementById('perfCaptureArea').querySelectorAll('[data-view-perf-result]').forEach(btn => {
    btn.addEventListener('click', () => openReportModal(d.results.find(x => x.ResultID === btn.dataset.viewPerfResult)));
  });
}

document.getElementById('perfScreenshotBtn').addEventListener('click', () => {
  if (!currentPerfStudent) return;
  downloadElementAsImage('perfCaptureArea', `${currentPerfStudent.Name}-performance.png`);
});

document.getElementById('perfPdfBtn').addEventListener('click', async () => {
  if (!currentPerfStudent) return;
  const btn = document.getElementById('perfPdfBtn');
  setBtnLoading(btn, true);
  try {
    await downloadPerformancePdf(`${currentPerfStudent.Name}-performance-report.pdf`);
  } finally {
    setBtnLoading(btn, false);
  }
});

// Renders the performance panel into a high-resolution PNG, then embeds that
// image into a landscape PDF page — the PDF stays sharp because the source
// capture is scaled up (scale:3) before being placed at native size.
async function buildPerformancePdfBlob() {
  const canvas = await html2canvas(document.getElementById('perfCaptureArea'), { backgroundColor: '#ffffff', scale: 3 });
  const imgData = canvas.toDataURL('image/png');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: [canvas.width / 3, canvas.height / 3] });
  pdf.addImage(imgData, 'PNG', 0, 0, canvas.width / 3, canvas.height / 3);
  return pdf;
}
async function downloadPerformancePdf(filename) {
  const pdf = await buildPerformancePdfBlob();
  pdf.save(filename);
}
async function performancePdfDataUrl() {
  const pdf = await buildPerformancePdfBlob();
  return pdf.output('datauristring');
}

document.getElementById('perfEmailBtn').addEventListener('click', () => {
  if (!currentPerfStudent) { toast('Open a student\'s performance first.', 'warning'); return; }
  document.getElementById('emailModalTarget').textContent = `${currentPerfStudent.Name} (${currentPerfStudent.Email})`;
  document.getElementById('emailSubject').value = 'Your ARY Quize Bank Performance Report';
  document.getElementById('emailMessage').value = `Hi ${currentPerfStudent.Name},\n\nHere is your latest performance summary from ARY Quize Bank.`;
  document.getElementById('emailForm').dataset.mode = 'performance';
  openModal('emailModal');
});
document.getElementById('emailCancelBtn').addEventListener('click', () => closeModal('emailModal'));
document.getElementById('emailForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('emailSendBtn');
  setBtnLoading(btn, true);
  try {
    const imageDataUrl = await elementToImageDataUrl('perfCaptureArea');
    const res = await apiCall(API_ACTIONS.sendResultEmail, {
      studentId: currentPerfStudentId, imageDataUrl,
      subject: document.getElementById('emailSubject').value.trim(),
      message: document.getElementById('emailMessage').value.trim(),
      ...adminAuthParams()
    });
    if (res.success) { toast(res.message || 'Emailed.', 'success'); closeModal('emailModal'); }
    else toast(res.message || 'Could not send email.', 'error');
  } catch {
    toast('Could not capture the screenshot to send.', 'error');
  } finally {
    setBtnLoading(btn, false);
  }
});

// WhatsApp: no free API can auto-send an attachment without the user tapping
// Send themselves. On mobile this uses the native Share Sheet (pick WhatsApp,
// image is pre-attached); on desktop it falls back to downloading the image
// plus opening WhatsApp Web with a prefilled message.
document.getElementById('perfWhatsappBtn').addEventListener('click', async () => {
  if (!currentPerfStudent) { toast('Open a student\'s performance first.', 'warning'); return; }
  await shareImageViaWhatsapp('perfCaptureArea', `${currentPerfStudent.Name}-performance.png`, `${currentPerfStudent.Name}'s performance report — ARY Quize Bank`);
});

async function shareImageViaWhatsapp(elementId, filename, caption) {
  try {
    const canvas = await html2canvas(document.getElementById(elementId), { backgroundColor: '#ffffff', scale: 2 });
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], filename, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: caption });
    } else {
      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast('Image downloaded — attach it manually in the WhatsApp chat that just opened.', 'default');
      window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank');
    }
  } catch (err) {
    toast('Could not prepare the image to share.', 'error');
  }
}

/* ============================================================================
   CERTIFICATE SYSTEM (Certificates & Achievements)
   ============================================================================ */
const CERT_TITLES = {
  QuizTopPerformer: 'CERTIFICATE OF ACHIEVEMENT',
  OverallTopPerformer: 'CERTIFICATE OF ACHIEVEMENT',
  SubjectExcellence: 'CERTIFICATE OF EXCELLENCE',
  SpecialAchievement: 'CERTIFICATE OF SPECIAL ACHIEVEMENT'
};
const CERT_TYPE_LABEL = {
  QuizTopPerformer: 'Top Performer', OverallTopPerformer: 'Overall Top Performer',
  SubjectExcellence: 'Subject Excellence', SpecialAchievement: 'Special Achievement'
};

// Original professional red-ink "VERIFIED" stamp — circular, slightly rotated,
// double ring, star accents, faint ink-texture via SVG turbulence filter so it
// reads as a real stamp rather than a plain red circle.
function redVerifiedStampSVG(size = 130) {
  const id = 'inkTex' + Math.random().toString(36).slice(2, 8);
  return `
  <svg width="${size}" height="${size}" viewBox="0 0 200 200" style="transform:rotate(-11deg);">
    <defs>
      <filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.72  0 0 0 0 0.08  0 0 0 0 0.08  0 0 0 0.35 0"/><feComposite operator="in" in2="SourceGraphic"/></filter>
      <path id="${id}c" d="M100,26 a74,74 0 1,1 -0.1,0" />
    </defs>
    <g fill="none" stroke="#B3121B" stroke-width="3" opacity="0.92">
      <circle cx="100" cy="100" r="88"/>
      <circle cx="100" cy="100" r="76"/>
    </g>
    <g fill="#B3121B" opacity="0.92">
      ${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${100 + 82 * Math.cos(a * Math.PI / 180)}" cy="${100 + 82 * Math.sin(a * Math.PI / 180)}" r="2.6"/>`).join('')}
    </g>
    <text font-family="Georgia, serif" font-size="21" font-weight="700" fill="#B3121B" opacity="0.92" letter-spacing="2">
      <textPath href="#${id}c" startOffset="3%">ARY QUIZ BANK • VERIFIED •</textPath>
    </text>
    <text x="100" y="94" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="800" fill="#B3121B" opacity="0.94">VERIFIED</text>
    <text x="100" y="118" text-anchor="middle" font-family="Georgia, serif" font-size="12" font-weight="600" fill="#B3121B" opacity="0.9" letter-spacing="3">ARY QUIZ BANK</text>
    <circle cx="100" cy="100" r="88" fill="#B3121B" filter="url(#${id})" opacity="0.5"/>
  </svg>`;
}

// Laurel wreath — a row of small leaf pairs curving up along an arc,
// used on either side of the certificate photo. mirror=true flips it for
// the right-hand side.
function certLaurelSVG(mirror) {
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const angle = -95 + t * 150; // sweep from bottom to top
    const rad = angle * Math.PI / 180;
    const r = 58 + t * 4;
    const cx = 70 + r * Math.cos(rad);
    const cy = 150 + r * Math.sin(rad);
    const scale = 0.65 + t * 0.5;
    const rot = angle + 90;
    leaves.push(`<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(2)})">
      <ellipse cx="0" cy="0" rx="15" ry="7" fill="#C9A227"/>
      <ellipse cx="0" cy="0" rx="15" ry="7" fill="none" stroke="#8F701A" stroke-width="0.8"/>
    </g>`);
  }
  return `<svg width="90" height="170" viewBox="0 0 140 220" style="${mirror ? 'transform:scaleX(-1);' : ''}">
    <path d="M70,205 Q20,150 30,80 Q38,30 70,10" fill="none" stroke="#C9A227" stroke-width="3"/>
    ${leaves.join('')}
  </svg>`;
}

// Top-right medallion badge — scalloped coin edge, crown + stars, two-line
// caption, ribbon tails beneath.
function certMedallionSVG() {
  const id = 'med' + Math.random().toString(36).slice(2, 8);
  return `
  <svg width="150" height="190" viewBox="0 0 200 240">
    <defs><path id="${id}" d="M100,38 a62,62 0 1,1 -0.1,0"/></defs>
    <polygon points="70,150 70,232 100,208 130,232 130,150" fill="#14235E"/>
    <polygon points="70,150 70,232 85,220 85,150" fill="#C9A227" opacity="0.85"/>
    <polygon points="115,150 115,220 130,232 130,150" fill="#C9A227" opacity="0.85"/>
    <circle cx="100" cy="100" r="72" fill="#C9A227"/>
    <circle cx="100" cy="100" r="72" fill="none" stroke="#8F701A" stroke-width="3" stroke-dasharray="7 5"/>
    <circle cx="100" cy="100" r="60" fill="#14235E"/>
    <circle cx="100" cy="100" r="60" fill="none" stroke="#C9A227" stroke-width="2"/>
    <text x="100" y="66" text-anchor="middle" font-size="20" fill="#C9A227">&#128081;</text>
    <text font-family="Georgia, serif" font-size="12.5" font-weight="800" fill="#fff" letter-spacing="1.5">
      <textPath href="#${id}" startOffset="15%">EXCELLENCE</textPath>
    </text>
    <text x="100" y="112" text-anchor="middle" font-family="Georgia, serif" font-size="10.5" font-weight="700" fill="#fff" letter-spacing="1">IN EDUCATION</text>
    <text x="100" y="132" text-anchor="middle" font-size="13" fill="#C9A227" letter-spacing="4">&#9733;&#9733;&#9733;</text>
  </svg>`;
}

// Small navy line icons for the certificate info bar.
function certIconSVG(name) {
  const paths = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trophy: '<path d="M8 4h8v4a4 4 0 0 1-8 0V4Z"/><path d="M8 5H5a2 2 0 0 0 2 4M16 5h3a2 2 0 0 1-2 4"/><path d="M12 12v3M9 19h6M10 19v-2a2 2 0 0 1 4 0v2"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20V13"/>',
    cap: '<path d="M12 4 2 9l10 5 10-5-10-5Z"/><path d="M6 11.5V17a6 3 0 0 0 12 0v-5.5"/>'
  };
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1E3A8A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</svg>`;
}

// Small graduation-cap-over-open-book crest for the certificate header,
// mirrors the site logo mark in vector form.
function certLogoCrestSVG() {
  return `<svg width="52" height="52" viewBox="0 0 52 52">
    <path d="M26 8 6 17l20 9 20-9-20-9Z" fill="#14235E"/>
    <path d="M14 20.5v8c0 3 5.4 5.5 12 5.5s12-2.5 12-5.5v-8" fill="none" stroke="#14235E" stroke-width="2"/>
    <circle cx="42" cy="19" r="1.6" fill="#14235E"/>
    <path d="M42 19v9" stroke="#14235E" stroke-width="1.6"/>
    <path d="M10 38c3-3 9-3 16-3s13 0 16 3" fill="none" stroke="#B3121B" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}

// Same crest, smaller and in white, for the dark footer bar.
function certLogoCrestSmallSVG() {
  return `<svg width="28" height="28" viewBox="0 0 52 52">
    <path d="M26 8 6 17l20 9 20-9-20-9Z" fill="#fff"/>
    <path d="M14 20.5v8c0 3 5.4 5.5 12 5.5s12-2.5 12-5.5v-8" fill="none" stroke="#fff" stroke-width="2"/>
  </svg>`;
}

// Decorative navy+gold ribbon-fold accent for each of the four corners of
// the certificate border. Rotated/mirrored per-corner via CSS on the wrapper.
function certCornerRibbonSVG() {
  return `<svg width="120" height="120" viewBox="0 0 120 120">
    <polygon points="0,0 120,0 0,120" fill="#14235E"/>
    <polygon points="0,0 46,0 0,46" fill="#C9A227"/>
    <polygon points="0,0 26,0 0,26" fill="#14235E"/>
    <line x1="0" y1="34" x2="34" y2="0" stroke="#8F701A" stroke-width="2" opacity="0.6"/>
    <line x1="0" y1="58" x2="58" y2="0" stroke="#0B1730" stroke-width="1.5" opacity="0.5"/>
  </svg>`;
}

// Builds the certificate artwork as an off-DOM node so it can be captured at
// high resolution regardless of what's currently on screen. Uses only vector
// (SVG icons, CSS borders, web-font text) so nothing in it can look blurry.
function buildCertificateNode(cert, signatures, qrDataUrl) {
  signatures = signatures || {};
  const positionLabel = (CERT_TYPE_LABEL[cert.CertificateType] || cert.CertificateType || '').toUpperCase();
  const focusLine = cert.QuizName || cert.Subject || 'ARY Quize Bank';
  const sigBlock = (imgKey, nameVal, role) => `
    <div class="cert-sig-col">
      ${signatures[imgKey] ? `<img class="cert-sig-img" src="${signatures[imgKey]}" alt="">` : `<span class="sig-script">${escapeHtml(nameVal || role)}</span>`}
      <div class="cert-sig-line"></div>
      <strong>${escapeHtml(nameVal || '')}</strong>
      <small>${role}</small>
    </div>`;

  const wrap = document.createElement('div');
  wrap.className = 'certificate-sheet';
  wrap.innerHTML = `
    <div class="certificate-border">
      <div class="cert-corner cert-corner-tl">${certCornerRibbonSVG()}</div>
      <div class="cert-corner cert-corner-tr">${certCornerRibbonSVG()}</div>
      <div class="cert-corner cert-corner-bl">${certCornerRibbonSVG()}</div>
      <div class="cert-corner cert-corner-br">${certCornerRibbonSVG()}</div>

      <div class="cert-header-row">
        <div class="cert-header-left">
          ${certLogoCrestSVG()}
          <div>
            <div class="cert-brand-word"><span class="navy">ARY</span> <span class="red">QUIZE BANK</span></div>
            <div class="cert-brand-tag">Learn &nbsp;•&nbsp; Practice &nbsp;•&nbsp; Achieve Excellence</div>
          </div>
        </div>
        <div class="cert-header-divider"></div>
        <div class="cert-header-right">
          <p>Empowering Future Nurses<br>Through Knowledge</p>
          <div class="cert-header-rule"></div>
          <span>BSN &nbsp;|&nbsp; Nursing Education &nbsp;|&nbsp; Academic Excellence</span>
        </div>
      </div>

      <div class="cert-medallion">${certMedallionSVG()}</div>

      <div class="cert-side-left">
        <span class="cert-side-label">Certificate Type:</span>
        <div class="cert-type-pill">${escapeHtml(CERT_TYPE_LABEL[cert.CertificateType] || cert.CertificateType)}</div>
        <span class="cert-side-label" style="margin-top:16px;">Certificate ID:</span>
        <div class="cert-id-box">${escapeHtml(cert.CertificateID)}</div>
      </div>

      <div class="cert-side-right">
        <p class="cert-quote">&ldquo;Small steps in learning<br>lead to big dreams<br>in life.&rdquo;</p>
        <div class="cert-header-rule" style="margin:10px auto;"></div>
        ${qrDataUrl ? `<img class="cert-qr-img" src="${qrDataUrl}" alt="Scan to verify">` : ''}
        <span class="cert-qr-caption">Scan to Verify</span>
        <span class="cert-qr-sub">Certificate ID</span>
      </div>

      <div class="cert-center">
        <h1 class="cert-title-main">CERTIFICATE</h1>
        <p class="cert-title-sub">OF ACHIEVEMENT</p>
        <div class="cert-header-rule"></div>
        <p class="certificate-presented">THIS CERTIFICATE IS PROUDLY PRESENTED TO</p>

        <div class="cert-photo-row">
          ${certLaurelSVG(false)}
          <div class="certificate-photo-frame"><img src="${photoOrDefault(cert.StudentPhoto)}" alt=""></div>
          ${certLaurelSVG(true)}
        </div>

        <div class="certificate-name">${escapeHtml(cert.StudentName)}</div>

        <p class="certificate-body">
          has demonstrated outstanding performance and dedication in
          <strong>${escapeHtml(focusLine)}</strong> and has secured the position of
        </p>
        <p class="cert-position-line">${escapeHtml(positionLabel)}</p>
        <p class="certificate-body">in the ARY Quiz Bank platform.</p>
        <p class="cert-encourage">${escapeHtml(cert.AchievementText || 'Your hard work, commitment and passion for learning are truly commendable. Keep striving for excellence!')}</p>

        <div class="cert-info-bar">
          <div><span>${certIconSVG('calendar')}</span><div><strong>Issue Date</strong><em>${escapeHtml(cert.IssuedDate || '')}</em></div></div>
          <div><span>${certIconSVG('trophy')}</span><div><strong>Rank / Position</strong><em>${!isEmptyVal(cert.Rank) ? '#' + escapeHtml(cert.Rank) : '—'}</em></div></div>
          <div><span>${certIconSVG('chart')}</span><div><strong>Score / Percentage</strong><em>${!isEmptyVal(cert.Percentage) ? escapeHtml(cert.Percentage) + '%' : (!isEmptyVal(cert.Score) && !isEmptyVal(cert.TotalQuestions) ? escapeHtml(cert.Score) + '/' + escapeHtml(cert.TotalQuestions) : '—')}</em></div></div>
          <div><span>${certIconSVG('cap')}</span><div><strong>Quiz / Subject</strong><em>${escapeHtml(cert.QuizName || cert.Subject || '—')}</em></div></div>
        </div>

        <div class="certificate-signatures">
          ${sigBlock('FounderSignature', cert.FounderName || signatures.FounderName, 'Founder')}
          ${sigBlock('MentorSignature', cert.MentorName || signatures.MentorName, 'Mentor')}
          ${sigBlock('AdminSignature', cert.AdminName, 'Admin')}
        </div>
      </div>

      <div class="cert-stamp-wrap">${redVerifiedStampSVG(105)}</div>

      <div class="cert-footer-bar">
        <div class="cert-footer-left">${certLogoCrestSmallSVG()} <div><strong>ARY Quiz Bank</strong><span>Learn • Practice • Achieve Excellence</span></div></div>
        <div class="cert-footer-center">
          <span>🌐 www.aryquizebank.com</span>
          <span>✉ info@aryquizebank.com</span>
        </div>
        <div class="cert-footer-right"><em>Better Students</em><strong>Brighter Future</strong></div>
      </div>
    </div>
  `;
  wrap.style.position = 'fixed';
  wrap.style.left = '-9999px';
  wrap.style.top = '0';
  document.body.appendChild(wrap);
  return wrap;
}

async function makeCertQrDataUrl(certId) {
  try {
    const verifyUrl = `${location.origin}${location.pathname}?verify=${encodeURIComponent(certId)}`;
    return await QRCode.toDataURL(verifyUrl, { width: 240, margin: 1, color: { dark: '#14235E', light: '#FFFFFF' } });
  } catch { return null; }
}

async function downloadCertificateImage(cert) {
  const sigRes = await apiCall(API_ACTIONS.getSignatures, {});
  const qr = await makeCertQrDataUrl(cert.CertificateID);
  const node = buildCertificateNode(cert, sigRes.data ? sigRes.data.signatures : {}, qr);
  try {
    const canvas = await html2canvas(node.querySelector('.certificate-border'), { backgroundColor: '#ffffff', scale: 3 });
    const link = document.createElement('a');
    link.download = `${cert.StudentName}-certificate.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  } finally {
    node.remove();
  }
}

async function downloadCertificatePdf(cert) {
  const sigRes = await apiCall(API_ACTIONS.getSignatures, {});
  const qr = await makeCertQrDataUrl(cert.CertificateID);
  const node = buildCertificateNode(cert, sigRes.data ? sigRes.data.signatures : {}, qr);
  try {
    const canvas = await html2canvas(node.querySelector('.certificate-border'), { backgroundColor: '#ffffff', scale: 3 });
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [canvas.width / 3, canvas.height / 3] });
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width / 3, canvas.height / 3);
    pdf.save(`${cert.StudentName}-certificate.pdf`);
  } finally {
    node.remove();
  }
}

function renderCertificateCards(container, rows, isAdmin) {
  if (!rows || rows.length === 0) { container.innerHTML = `<div class="empty-state"><h4>No certificates yet</h4></div>`; return; }
  container.className = 'quiz-grid';
  container.innerHTML = rows.map(c => `
    <div class="quiz-card">
      <div class="quiz-card-top">
        <h3>${escapeHtml(CERT_TITLES[c.CertificateType] || 'Certificate')}</h3>
      </div>
      <p class="section-sub" style="margin:0;">${escapeHtml((c.AchievementText || '').slice(0, 90))}${(c.AchievementText || '').length > 90 ? '…' : ''}</p>
      <div class="quiz-meta-row"><span>📅 ${escapeHtml(c.IssuedDate)}</span></div>
      <div class="row-actions">
        <button class="btn btn-outline btn-sm" data-cert-action="image" data-id="${escapeHtml(c.CertificateID)}">Download Image</button>
        <button class="btn btn-outline btn-sm" data-cert-action="pdf" data-id="${escapeHtml(c.CertificateID)}">Download PDF</button>
        ${isAdmin ? `<button class="btn btn-danger btn-sm" data-cert-action="revoke" data-id="${escapeHtml(c.CertificateID)}">Revoke</button>` : ''}
      </div>
    </div>
  `).join('');

  container.querySelectorAll('[data-cert-action]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const cert = rows.find(c => c.CertificateID === btn.dataset.id);
      if (btn.dataset.certAction === 'image') downloadCertificateImage(cert);
      if (btn.dataset.certAction === 'pdf') downloadCertificatePdf(cert);
      if (btn.dataset.certAction === 'revoke') {
        const ok = await confirmModal('Revoke this certificate?', 'The student will no longer see it.');
        if (!ok) return;
        const res = await apiCall(API_ACTIONS.deleteCertificate, { certificateId: cert.CertificateID, ...adminAuthParams() });
        if (res.success) { toast('Certificate revoked.', 'success'); loadAdminCertificates(); }
        else toast(res.message || 'Could not revoke.', 'error');
      }
    });
  });
}

async function loadStudentCertificates() {
  const s = Session.getStudent();
  const el = document.getElementById('studentCertificatesGrid');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getStudentCertificates, { studentId: s.studentId });
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  renderCertificateCards(el, res.data.certificates, false);
}

async function loadAdminCertificates() {
  const el = document.getElementById('adminCertificatesGrid');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  const res = await apiCall(API_ACTIONS.getAllCertificatesAdmin, adminAuthParams());
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  renderCertificateCards(el, res.data.certificates, true);
}

/* ---------------------------------------------------------------------------
   EMAIL CENTER
--------------------------------------------------------------------------- */
let emailSelectedStudentIds = [];

function currentEmailAudiencePayload() {
  const type = document.getElementById('emailAudienceType').value;
  const payload = { audienceType: type, ...adminAuthParams() };
  if (type === 'one' || type === 'multiple') payload.studentIds = emailSelectedStudentIds;
  if (type === 'class') payload.className = document.getElementById('emailClassName').value.trim();
  if (type === 'topPerformers') payload.topN = document.getElementById('emailTopN').value;
  if (type === 'nonAttempters') payload.quizName = document.getElementById('emailQuizName').value;
  return payload;
}

async function updateEmailAudienceCount() {
  const countEl = document.getElementById('emailAudienceCount');
  countEl.textContent = 'Checking recipients…';
  const res = await apiCall(API_ACTIONS.previewEmailAudience, currentEmailAudiencePayload());
  countEl.textContent = res.success ? `${res.data.count} recipient(s) will receive this email.` : (res.message || 'Could not preview recipients.');
}

document.getElementById('emailAudienceType').addEventListener('change', async (e) => {
  const type = e.target.value;
  document.getElementById('emailStudentPickerField').classList.toggle('hidden', type !== 'one' && type !== 'multiple');
  document.getElementById('emailClassField').classList.toggle('hidden', type !== 'class');
  document.getElementById('emailTopNField').classList.toggle('hidden', type !== 'topPerformers');
  document.getElementById('emailQuizField').classList.toggle('hidden', type !== 'nonAttempters');
  if (type === 'nonAttempters') {
    const sel = document.getElementById('emailQuizName');
    if (!sel.options.length) {
      const res = await apiCall(API_ACTIONS.getAllQuizzesAdmin, adminAuthParams());
      const quizzes = res.success ? res.data.quizzes || [] : [];
      sel.innerHTML = quizzes.map(q => `<option value="${escapeHtml(q.QuizName)}">${escapeHtml(q.QuizName)}</option>`).join('');
    }
  }
  updateEmailAudienceCount();
});
document.getElementById('emailQuizName').addEventListener('change', updateEmailAudienceCount);
document.getElementById('emailClassName').addEventListener('change', updateEmailAudienceCount);
document.getElementById('emailTopN').addEventListener('change', updateEmailAudienceCount);

const EMAIL_TEMPLATES = {
  testAnnouncement: {
    subject: 'New Test Available: {quiz}',
    message: 'Hi {name},\n\nA new test is now available on ARY Quize Bank: "{quiz}".\n\nLog in to your student dashboard and attempt it before the deadline.\n\nGood luck!\nARY Quize Bank Team'
  },
  topPerformer: {
    subject: 'Congratulations on Your Top Performance! 🏆',
    message: 'Hi {name},\n\nCongratulations! You have been recognized as a top performer on ARY Quize Bank. Your dedication and hard work are truly commendable.\n\nKeep up the excellent work — a certificate is on its way to your account.\n\nBest regards,\nARY Quize Bank Team'
  },
  reminderNonAttempt: {
    subject: 'Reminder: You Haven\'t Attempted "{quiz}" Yet',
    message: 'Hi {name},\n\nWe noticed you haven\'t attempted "{quiz}" yet. Please log in to your student dashboard and complete it as soon as possible.\n\nIf you\'re facing any issues, feel free to reach out.\n\nBest regards,\nARY Quize Bank Team'
  }
};
document.getElementById('emailTemplate').addEventListener('change', (e) => {
  const tpl = EMAIL_TEMPLATES[e.target.value];
  if (!tpl) return;
  const quizName = document.getElementById('emailQuizName').value || '{quiz}';
  document.getElementById('emailCenterSubject').value = tpl.subject.replace(/\{quiz\}/g, quizName);
  document.getElementById('emailCenterMessage').value = tpl.message.replace(/\{quiz\}/g, quizName);
});

document.getElementById('emailStudentSearchInput').addEventListener('input', async (e) => {
  const q = e.target.value.trim().toLowerCase();
  const resultEl = document.getElementById('emailStudentSearchResult');
  if (q.length < 2) { resultEl.innerHTML = ''; return; }
  if (!allStudentsCache || allStudentsCache.length === 0) {
    const res = await apiCall(API_ACTIONS.getStudents, adminAuthParams());
    if (res.success) allStudentsCache = res.data.students;
  }
  const matches = (allStudentsCache || []).filter(s => `${s.Name} ${s.Email} ${s.StudentID}`.toLowerCase().includes(q)).slice(0, 6);
  resultEl.innerHTML = matches.map(s => `<div class="search-result-row" data-pick="${escapeHtml(s.StudentID)}">${escapeHtml(s.Name)} — ${escapeHtml(s.Email)}</div>`).join('');
  resultEl.querySelectorAll('[data-pick]').forEach(row => {
    row.addEventListener('click', () => {
      const type = document.getElementById('emailAudienceType').value;
      if (type === 'one') emailSelectedStudentIds = [row.dataset.pick];
      else if (!emailSelectedStudentIds.includes(row.dataset.pick)) emailSelectedStudentIds.push(row.dataset.pick);
      renderEmailSelectedStudents();
      resultEl.innerHTML = '';
      document.getElementById('emailStudentSearchInput').value = '';
      updateEmailAudienceCount();
    });
  });
});
function renderEmailSelectedStudents() {
  const el = document.getElementById('emailSelectedStudents');
  const chosen = (allStudentsCache || []).filter(s => emailSelectedStudentIds.includes(s.StudentID));
  el.innerHTML = chosen.map(s => `<span class="chip is-active">${escapeHtml(s.Name)} <a href="#" data-remove="${escapeHtml(s.StudentID)}">✕</a></span>`).join('');
  el.querySelectorAll('[data-remove]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      emailSelectedStudentIds = emailSelectedStudentIds.filter(id => id !== a.dataset.remove);
      renderEmailSelectedStudents();
      updateEmailAudienceCount();
    });
  });
}

document.getElementById('emailCenterForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('emailCenterSendBtn');
  const payload = {
    ...currentEmailAudiencePayload(),
    subject: document.getElementById('emailCenterSubject').value.trim(),
    message: document.getElementById('emailCenterMessage').value.trim()
  };
  setBtnLoading(btn, true);
  try {
    const res = await apiCall(API_ACTIONS.sendBulkEmail, payload);
    if (res.success) { toast(res.message, 'success'); e.target.reset(); emailSelectedStudentIds = []; renderEmailSelectedStudents(); }
    else toast(res.message || 'Could not send.', 'error');
  } finally { setBtnLoading(btn, false); }
});
let certActiveTab = 'eligibility';
let certEligibilityCache = [];
let certSelectedIds = new Set();

document.querySelectorAll('#certTabRow .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#certTabRow .chip').forEach(c => c.classList.remove('is-active'));
    chip.classList.add('is-active');
    certActiveTab = chip.dataset.certTab;
    document.getElementById('certEligibilityPane').classList.toggle('hidden', certActiveTab !== 'eligibility' && certActiveTab !== 'approved');
    document.getElementById('certGeneratedPane').classList.toggle('hidden', certActiveTab !== 'generated');
    document.getElementById('certSignaturesPane').classList.toggle('hidden', certActiveTab !== 'signatures');
    document.getElementById('certBulkGenerateBtn').classList.toggle('hidden', certActiveTab !== 'approved');
    document.getElementById('certBulkApproveBtn').classList.toggle('hidden', certActiveTab !== 'eligibility');
    document.getElementById('certBulkRejectBtn').classList.toggle('hidden', certActiveTab === 'generated' || certActiveTab === 'signatures');
    if (certActiveTab === 'eligibility') loadCertEligibility('PendingReview');
    else if (certActiveTab === 'approved') loadCertEligibility('Approved');
    else if (certActiveTab === 'generated') loadAdminCertificates();
    else if (certActiveTab === 'signatures') loadSignatures();
  });
});

async function loadCertEligibility(status) {
  const el = document.getElementById('certEligibilityTable');
  el.innerHTML = `<div class="empty-state">Loading…</div>`;
  certSelectedIds = new Set();
  const res = await apiCall(API_ACTIONS.getCertificateEligibility, { status, ...adminAuthParams() });
  if (!res.success) { el.innerHTML = `<div class="empty-state">${escapeHtml(res.message)}</div>`; return; }
  certEligibilityCache = res.data.eligibility;
  renderCertEligibilityTable();
}

function renderCertEligibilityTable() {
  const el = document.getElementById('certEligibilityTable');
  const rows = certEligibilityCache;
  if (rows.length === 0) { el.innerHTML = `<div class="empty-state"><h4>Nothing here</h4><p>Run an eligibility scan to detect candidates.</p></div>`; return; }
  el.innerHTML = `<table><thead><tr>
      <th><input type="checkbox" id="certSelectAll"></th>
      <th>Student</th><th>Certificate Type</th><th>Quiz / Subject</th><th>Rank</th><th>Score / %</th><th>Reason</th>
    </tr></thead><tbody>
    ${rows.map(r => `
      <tr>
        <td><input type="checkbox" class="cert-row-check" value="${escapeHtml(r.EligibilityID)}"></td>
        <td><div class="table-name-cell"><img class="avatar-sm" src="${photoOrDefault(r.StudentPhoto)}" alt=""> ${escapeHtml(r.StudentName)}</div></td>
        <td>${escapeHtml(CERT_TYPE_LABEL[r.CertificateType] || r.CertificateType)}</td>
        <td>${escapeHtml(r.QuizName || r.Subject || '—')}</td>
        <td>${isEmptyVal(r.Rank) ? '—' : '#' + escapeHtml(r.Rank)}</td>
        <td>${!isEmptyVal(r.Score) ? escapeHtml(r.Score) + '/' + escapeHtml(r.TotalQuestions) + ' · ' : ''}${!isEmptyVal(r.Percentage) ? escapeHtml(r.Percentage) + '%' : ''}</td>
        <td class="section-sub" style="margin:0;max-width:220px;">${escapeHtml(r.EligibilityReason || '')}</td>
      </tr>`).join('')}
  </tbody></table>`;

  document.getElementById('certSelectAll').addEventListener('change', (e) => {
    document.querySelectorAll('.cert-row-check').forEach(cb => { cb.checked = e.target.checked; toggleCertSelected(cb.value, e.target.checked); });
  });
  document.querySelectorAll('.cert-row-check').forEach(cb => {
    cb.addEventListener('change', () => toggleCertSelected(cb.value, cb.checked));
  });
}
function toggleCertSelected(id, checked) { if (checked) certSelectedIds.add(id); else certSelectedIds.delete(id); }

document.getElementById('runEligibilityScanBtn').addEventListener('click', async () => {
  const btn = document.getElementById('runEligibilityScanBtn');
  setBtnLoading(btn, true);
  try {
    const res = await apiCall(API_ACTIONS.runEligibilityScan, adminAuthParams());
    if (res.success) { toast(res.message, 'success'); loadCertEligibility(certActiveTab === 'approved' ? 'Approved' : 'PendingReview'); }
    else toast(res.message || 'Scan failed.', 'error');
  } finally { setBtnLoading(btn, false); }
});

document.getElementById('certBulkApproveBtn').addEventListener('click', async () => {
  if (certSelectedIds.size === 0) { toast('Select at least one candidate.', 'warning'); return; }
  const res = await apiCall(API_ACTIONS.approveEligibility, { eligibilityIds: [...certSelectedIds], ...adminAuthParams() });
  if (res.success) { toast(res.message, 'success'); loadCertEligibility('PendingReview'); } else toast(res.message || 'Could not approve.', 'error');
});
document.getElementById('certBulkRejectBtn').addEventListener('click', async () => {
  if (certSelectedIds.size === 0) { toast('Select at least one candidate.', 'warning'); return; }
  const ok = await confirmModal('Reject selected candidate(s)?', 'They will not receive a certificate for this.');
  if (!ok) return;
  const res = await apiCall(API_ACTIONS.rejectEligibility, { eligibilityIds: [...certSelectedIds], ...adminAuthParams() });
  if (res.success) { toast(res.message, 'success'); loadCertEligibility(certActiveTab === 'approved' ? 'Approved' : 'PendingReview'); } else toast(res.message || 'Could not reject.', 'error');
});
document.getElementById('certBulkGenerateBtn').addEventListener('click', async () => {
  if (certSelectedIds.size === 0) { toast('Select at least one approved candidate.', 'warning'); return; }
  const ok = await confirmModal('Generate certificates for selected candidate(s)?', 'Each will get a unique Certificate ID and become downloadable.');
  if (!ok) return;
  const btn = document.getElementById('certBulkGenerateBtn');
  setBtnLoading(btn, true);
  try {
    const res = await apiCall(API_ACTIONS.generateCertificatesFromEligibility, { eligibilityIds: [...certSelectedIds], ...adminAuthParams() });
    if (res.success) { toast(res.message, 'success'); loadCertEligibility('Approved'); } else toast(res.message || 'Could not generate.', 'error');
  } finally { setBtnLoading(btn, false); }
});

async function loadSignatures() {
  const res = await apiCall(API_ACTIONS.getSignatures, {});
  const sig = (res.data && res.data.signatures) || {};
  document.getElementById('sigFounderName').value = sig.FounderName || '';
  document.getElementById('sigMentorName').value = sig.MentorName || '';
}
document.getElementById('signaturesForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const founderFile = document.getElementById('sigFounderFile').files[0];
  const mentorFile = document.getElementById('sigMentorFile').files[0];
  const adminFile = document.getElementById('sigAdminFile').files[0];
  const payload = { founderName: document.getElementById('sigFounderName').value.trim(), mentorName: document.getElementById('sigMentorName').value.trim(), ...adminAuthParams() };
  if (founderFile) payload.founderSignature = await resizeImageFile(founderFile, 260, 0.85);
  if (mentorFile) payload.mentorSignature = await resizeImageFile(mentorFile, 260, 0.85);
  if (adminFile) payload.adminSignature = await resizeImageFile(adminFile, 260, 0.85);
  const res = await apiCall(API_ACTIONS.saveSignatures, payload);
  if (res.success) toast(res.message, 'success'); else toast(res.message || 'Could not save.', 'error');
});

document.getElementById('newCertificateBtn').addEventListener('click', async () => {
  document.getElementById('certificateForm').reset();
  document.getElementById('certStudentSearchResult').innerHTML = '';
  document.getElementById('certSelectedStudentId').value = '';
  const admin = Session.getAdmin();
  document.getElementById('certAdminName').value = admin ? admin.name : '';
  openModal('certificateModal');
});
document.getElementById('certificateCancelBtn').addEventListener('click', () => closeModal('certificateModal'));

document.getElementById('certStudentSearchBtn').addEventListener('click', async () => {
  const query = document.getElementById('certStudentSearchInput').value.trim().toLowerCase();
  const resultEl = document.getElementById('certStudentSearchResult');
  if (!query) return;
  const res = await apiCall(API_ACTIONS.getStudents, adminAuthParams());
  if (!res.success) { resultEl.innerHTML = `<p class="form-error">${escapeHtml(res.message)}</p>`; return; }
  const matches = (res.data.students || []).filter(s => `${s.Name} ${s.Email} ${s.StudentID}`.toLowerCase().includes(query)).slice(0, 6);
  resultEl.innerHTML = matches.length === 0 ? `<p class="field-hint">No students matched.</p>` : matches.map(s => `
    <div class="cert-student-pick" data-id="${escapeHtml(s.StudentID)}" data-name="${escapeHtml(s.Name)}" data-class="${escapeHtml(s.Class)}">
      <img class="avatar-sm" src="${photoOrDefault(s.Photo)}" alt=""> <span>${escapeHtml(s.Name)} — ${escapeHtml(s.Class)}</span>
    </div>`).join('');
  resultEl.querySelectorAll('.cert-student-pick').forEach(row => {
    row.addEventListener('click', () => {
      document.getElementById('certSelectedStudentId').value = row.dataset.id;
      document.getElementById('certSelectedStudentLabel').textContent = `Selected: ${row.dataset.name} (${row.dataset.class})`;
      document.getElementById('certSemester').value = document.getElementById('certSemester').value || '';
    });
  });
});

document.getElementById('certificateForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const studentId = document.getElementById('certSelectedStudentId').value;
  if (!studentId) { toast('Search and select a student first.', 'warning'); return; }
  const btn = document.getElementById('certificateSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.issueCertificate, {
    studentId,
    certificateType: document.getElementById('certType').value,
    quizName: document.getElementById('certQuizName').value.trim(),
    subject: document.getElementById('certSubject').value.trim(),
    rank: document.getElementById('certRank').value.trim(),
    percentage: document.getElementById('certPercentage').value.trim(),
    program: document.getElementById('certProgram').value.trim(),
    semester: document.getElementById('certSemester').value.trim(),
    shift: document.getElementById('certShift').value.trim(),
    rollNo: document.getElementById('certRollNo').value.trim(),
    achievementText: document.getElementById('certAchievement').value.trim(),
    score: document.getElementById('certScore').value.trim(),
    totalQuizzes: document.getElementById('certTotalQuizzes').value.trim(),
    mentorName: document.getElementById('certMentorName').value.trim(),
    adminName: document.getElementById('certAdminName').value.trim(),
    ...adminAuthParams()
  });
  setBtnLoading(btn, false);
  if (res.success) { toast('Certificate issued.', 'success'); closeModal('certificateModal'); loadAdminCertificates(); }
  else toast(res.message || 'Could not issue certificate.', 'error');
});

/* ============================================================================
   INIT — restore session on load
   ============================================================================ */
async function renderVerifyPage(certificateId) {
  const card = document.getElementById('verifyCard');
  card.innerHTML = `<div class="empty-state">Checking certificate…</div>`;
  const res = await apiCall(API_ACTIONS.verifyCertificate, { certificateId });
  if (!res.success) {
    card.innerHTML = `
      <div class="empty-state">
        <h4>✗ Certificate Not Found or Invalid</h4>
        <p>${escapeHtml(res.message || '')}</p>
      </div>`;
    return;
  }
  const c = res.data.certificate;
  card.innerHTML = `
    <div style="text-align:center;">
      <img class="avatar-lg" src="${photoOrDefault(c.StudentPhoto)}" alt="" style="margin-bottom:10px;">
      <h2 style="color:var(--color-success);margin-bottom:2px;">✓ VERIFIED – ARY QUIZ BANK</h2>
      <p class="section-sub">This certificate is authentic.</p>
    </div>
    <div class="report-doc-meta" style="margin-top:18px;">
      <div><span>Student</span>${escapeHtml(c.StudentName)}</div>
      <div><span>Certificate Type</span>${escapeHtml(CERT_TYPE_LABEL[c.CertificateType] || c.CertificateType)}</div>
      ${c.QuizName ? `<div><span>Quiz</span>${escapeHtml(c.QuizName)}</div>` : ''}
      ${c.Subject ? `<div><span>Subject</span>${escapeHtml(c.Subject)}</div>` : ''}
      <div><span>Issue Date</span>${escapeHtml(c.IssuedDate)}</div>
      <div><span>Certificate ID</span>${escapeHtml(c.CertificateID)}</div>
      <div><span>Status</span>${escapeHtml(c.Status)}</div>
    </div>
    <p class="section-sub" style="margin-top:14px;">${escapeHtml(c.AchievementText || '')}</p>
  `;
}

/* ---------------------------------------------------------------------------
   FORGOT PASSWORD — 6-digit OTP flow (email -> OTP -> new password), shared
   by both Student and Admin login. All three steps live in one modal.
--------------------------------------------------------------------------- */
let fpResetId = '';
let fpRole = 'student';
let fpResendTimer = null;

function fpShowStep(step) {
  ['fpStepEmail', 'fpStepOtp', 'fpStepPassword'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById(step).classList.remove('hidden');
}
function fpStartResendCooldown() {
  const btn = document.getElementById('fpResendBtn');
  let seconds = 45;
  btn.disabled = true;
  const tick = () => {
    btn.textContent = seconds > 0 ? `Resend code (${seconds}s)` : 'Resend code';
    if (seconds <= 0) { btn.disabled = false; clearInterval(fpResendTimer); }
    seconds--;
  };
  tick();
  if (fpResendTimer) clearInterval(fpResendTimer);
  fpResendTimer = setInterval(tick, 1000);
}

document.querySelectorAll('[data-forgot-password]').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    fpRole = link.dataset.forgotPassword;
    fpResetId = '';
    document.getElementById('forgotPasswordForm').reset();
    document.getElementById('fpOtpForm').reset();
    document.getElementById('fpPasswordForm').reset();
    ['forgotPasswordError', 'fpOtpError', 'fpPasswordError'].forEach(id => document.getElementById(id).classList.add('hidden'));
    fpShowStep('fpStepEmail');
    openModal('forgotPasswordModal');
  });
});
document.getElementById('forgotPasswordCancelBtn').addEventListener('click', () => { clearInterval(fpResendTimer); closeModal('forgotPasswordModal'); });
document.getElementById('fpOtpCancelBtn').addEventListener('click', () => { clearInterval(fpResendTimer); closeModal('forgotPasswordModal'); });
document.getElementById('fpPasswordCancelBtn').addEventListener('click', () => { clearInterval(fpResendTimer); closeModal('forgotPasswordModal'); });

// Step 1: email -> send OTP
document.getElementById('forgotPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('forgotPasswordSendBtn');
  const errEl = document.getElementById('forgotPasswordError');
  errEl.classList.add('hidden');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.requestPasswordReset, {
    email: document.getElementById('forgotPasswordEmail').value.trim(),
    role: fpRole
  });
  setBtnLoading(btn, false);
  if (!res.success) { errEl.textContent = res.message || 'Something went wrong.'; errEl.classList.remove('hidden'); return; }
  fpResetId = res.data.resetId;
  document.getElementById('fpOtpEmailLabel').textContent = document.getElementById('forgotPasswordEmail').value.trim();
  document.getElementById('fpOtpInput').value = '';
  fpShowStep('fpStepOtp');
  fpStartResendCooldown();
});

// Step 2: verify OTP
document.getElementById('fpOtpForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('fpOtpVerifyBtn');
  const errEl = document.getElementById('fpOtpError');
  errEl.classList.add('hidden');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.verifyOtp, { resetId: fpResetId, otp: document.getElementById('fpOtpInput').value.trim() });
  setBtnLoading(btn, false);
  if (!res.success) { errEl.textContent = res.message || 'Incorrect code.'; errEl.classList.remove('hidden'); return; }
  clearInterval(fpResendTimer);
  fpShowStep('fpStepPassword');
});
document.getElementById('fpResendBtn').addEventListener('click', async () => {
  const btn = document.getElementById('fpResendBtn');
  const errEl = document.getElementById('fpOtpError');
  errEl.classList.add('hidden');
  const res = await apiCall(API_ACTIONS.resendOtp, { resetId: fpResetId });
  if (!res.success) { errEl.textContent = res.message || 'Could not resend code.'; errEl.classList.remove('hidden'); return; }
  toast('A new code has been sent.', 'success');
  fpStartResendCooldown();
});

// Step 3: set new password
document.getElementById('fpPasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('fpPasswordError');
  errEl.classList.add('hidden');
  const pw = document.getElementById('fpNewPassword').value;
  const pw2 = document.getElementById('fpConfirmPassword').value;
  if (pw !== pw2) { errEl.textContent = 'Passwords do not match.'; errEl.classList.remove('hidden'); return; }
  const btn = document.getElementById('fpPasswordSaveBtn');
  setBtnLoading(btn, true);
  const res = await apiCall(API_ACTIONS.completePasswordReset, { resetId: fpResetId, newPassword: pw });
  setBtnLoading(btn, false);
  if (!res.success) { errEl.textContent = res.message || 'Something went wrong.'; errEl.classList.remove('hidden'); return; }
  closeModal('forgotPasswordModal');
  toast('Password updated — you can log in now.', 'success');
});

(function init() {
  document.getElementById('regPhotoPreview').src = DEFAULT_AVATAR;
  applyBranding();
  initAdBar();

  const verifyId = new URLSearchParams(location.search).get('verify');
  if (verifyId) { navigate('verify'); renderVerifyPage(verifyId); return; }

  const student = Session.getStudent();
  const admin = Session.getAdmin();
  if (student) {
    applyStudentSessionToUI();
    navigate('student-dashboard');
    requestNotificationPermission();
    startNotificationPolling();
  }
  else if (admin) { applyAdminSessionToUI(); navigate('admin-dashboard'); }
  else navigate('home');
})();
