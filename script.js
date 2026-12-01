'use strict';
/* HELPDESK PRO – modules: Config, Store, Toast, Charts, UI, App */

const Config = {
  KEY: 'helpdeskpro.tickets.v1', THEME: 'helpdeskpro.theme',
  CATS: ['Hardware', 'Software', 'Network', 'Account & Access', 'Email', 'Printer'],
  DEPTS: ['Finance', 'HR', 'Sales', 'Marketing', 'Operations', 'Engineering', 'Legal'],
  STATUS: { open: 'Open', progress: 'In Progress', resolved: 'Resolved' }
};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = iso => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/* ---------- Store (LocalStorage) ---------- */
const Store = {
  tickets: [],
  load() {
    try { const raw = localStorage.getItem(Config.KEY); this.tickets = raw ? JSON.parse(raw) : null; } catch { this.tickets = null; }
    if (!Array.isArray(this.tickets)) this.reset();
  },
  save() { try { localStorage.setItem(Config.KEY, JSON.stringify(this.tickets)); } catch { Toast.show('Storage unavailable', 'warn'); } },
  nextId() {
    const max = this.tickets.reduce((m, t) => Math.max(m, parseInt(t.id.split('-')[1], 10) || 0), 1000);
    return 'HD-' + (max + 1);
  },
  add(data) { const t = { id: this.nextId(), ...data, status: 'open', createdAt: new Date().toISOString() }; this.tickets.unshift(t); this.save(); return t; },
  update(id, patch) { const t = this.get(id); if (t) { Object.assign(t, patch); this.save(); } return t; },
  remove(id) { this.tickets = this.tickets.filter(t => t.id !== id); this.save(); },
  get(id) { return this.tickets.find(t => t.id === id); },
  reset() {
    const h = n => new Date(Date.now() - n * 36e5).toISOString();
    const d = [
      ['Budi Santoso', 'Finance', 'Printer', 'High', 'open', 'Printer lantai 2 macet, laporan akhir bulan tidak bisa dicetak.', 3],
      ['Siti Rahma', 'HR', 'Account & Access', 'Medium', 'progress', 'Akun karyawan baru belum bisa login ke HRIS.', 9],
      ['Andi Pratama', 'Engineering', 'Network', 'High', 'progress', 'Koneksi VPN sering terputus saat meeting online.', 20],
      ['Dewi Lestari', 'Marketing', 'Software', 'Low', 'resolved', 'Install Adobe Acrobat untuk review dokumen kampanye.', 30],
      ['Rizky Fauzan', 'Sales', 'Email', 'Medium', 'open', 'Email tidak bisa mengirim lampiran lebih dari 10 MB.', 5],
      ['Maya Putri', 'Operations', 'Hardware', 'High', 'open', 'Laptop tidak menyala setelah update, layar hitam.', 1],
      ['Fajar Nugroho', 'Legal', 'Account & Access', 'Low', 'resolved', 'Reset password akun Windows yang terkunci.', 52],
      ['Lina Marlina', 'Finance', 'Software', 'Medium', 'progress', 'Aplikasi akuntansi sangat lambat saat membuka laporan.', 14],
      ['Hendra Wijaya', 'Engineering', 'Network', 'Low', 'resolved', 'Permintaan akses Wi-Fi tamu untuk vendor.', 70],
      ['Rina Kartika', 'HR', 'Hardware', 'Medium', 'open', 'Mouse dan keyboard nirkabel tidak terdeteksi.', 7]
    ];
    this.tickets = d.map((x, i) => ({ id: 'HD-' + (1010 - i), reporter: x[0], dept: x[1], category: x[2], priority: x[3], status: x[4], description: x[5], createdAt: h(x[6]) }));
    this.save();
  }
};

/* ---------- Toast ---------- */
const Toast = {
  show(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast ' + type; el.textContent = msg;
    $('#toasts').append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2800);
  }
};

/* ---------- Charts ---------- */
const Charts = {
  status: null, cat: null,
  init() {
    if (typeof Chart === 'undefined') return; // CDN offline: app still works
    this.status = new Chart($('#chStatus'), { type: 'doughnut',
      data: { labels: Object.values(Config.STATUS), datasets: [{ data: [], backgroundColor: ['#e5484d', '#d98a0b', '#16a34a'], borderWidth: 0 }] },
      options: { maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom' } } } });
    this.cat = new Chart($('#chCat'), { type: 'bar',
      data: { labels: Config.CATS, datasets: [{ label: 'Tickets', data: [], backgroundColor: '#2563eb', borderRadius: 8 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(128,150,190,.15)' } }, x: { grid: { display: false } } } } });
    this.theme();
  },
  theme() {
    if (!this.status) return;
    Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
    this.status.update(); this.cat.update();
  },
  update() {
    if (!this.status) return;
    const T = Store.tickets;
    this.status.data.datasets[0].data = Object.keys(Config.STATUS).map(s => T.filter(t => t.status === s).length);
    this.cat.data.datasets[0].data = Config.CATS.map(c => T.filter(t => t.category === c).length);
    this.status.update(); this.cat.update();
  }
};

/* ---------- UI ---------- */
const UI = {
  filters: { q: '', status: '', priority: '' },
  editingId: null,

  options(sel, list) { sel.innerHTML = list.map(o => `<option>${esc(o)}</option>`).join(''); },

  filtered() {
    const { q, status, priority } = this.filters, s = q.trim().toLowerCase();
    return Store.tickets.filter(t =>
      (!status || t.status === status) && (!priority || t.priority === priority) &&
      (!s || [t.id, t.reporter, t.dept, t.category, t.description].join(' ').toLowerCase().includes(s)));
  },

  renderStats() {
    const c = k => Store.tickets.filter(t => t.status === k).length;
    $('#stTotal').textContent = Store.tickets.length;
    $('#stOpen').textContent = c('open'); $('#stProg').textContent = c('progress'); $('#stRes').textContent = c('resolved');
    $('#navCount').textContent = Store.tickets.length;
  },

  renderRecent() {
    const list = Store.tickets.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    $('#recent').innerHTML = list.length ? list.map(t => `<li data-id="${t.id}"><b class="tid">${t.id}</b><span class="d">${esc(t.description)}</span><span class="badge p-${t.priority}">${t.priority}</span></li>`).join('')
      : '<li class="d">No tickets yet.</li>';
  },

  renderTable() {
    const rows = this.filtered();
    $('#empty').hidden = rows.length > 0;
    $('table').hidden = rows.length === 0;
    $('#tbody').innerHTML = rows.map(t => `
      <tr data-id="${t.id}">
        <td><span class="tid">${t.id}</span><div class="desc" title="${esc(t.description)}">${esc(t.description)}</div></td>
        <td>${esc(t.reporter)}<small>${esc(t.dept)}</small></td>
        <td>${esc(t.category)}</td>
        <td><span class="badge p-${t.priority}">${t.priority}</span></td>
        <td><select class="st ${t.status}" data-act="status" aria-label="Status ${t.id}">
          ${Object.entries(Config.STATUS).map(([k, v]) => `<option value="${k}" ${k === t.status ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td>${fmt(t.createdAt)}</td>
        <td><div class="acts">
          <button class="icon-btn" data-act="view" title="Details">👁</button>
          <button class="icon-btn" data-act="edit" title="Edit">✎</button>
          <button class="icon-btn del" data-act="del" title="Delete">🗑</button></div></td>
      </tr>`).join('');
  },

  refresh() { this.renderStats(); this.renderRecent(); this.renderTable(); Charts.update(); },

  /* --- form modal --- */
  openForm(id = null) {
    const f = $('#ticketForm'); f.reset(); this.clearErrors();
    this.editingId = id;
    $('#formTitle').textContent = id ? 'Edit ticket ' + id : 'New ticket';
    $('#btnSave').textContent = id ? 'Save changes' : 'Create ticket';
    if (id) { const t = Store.get(id); f.reporter.value = t.reporter; f.dept.value = t.dept; f.category.value = t.category; f.priority.value = t.priority; f.description.value = t.description; }
    $('#formModal').showModal(); f.reporter.focus();
  },
  clearErrors() { $$('#ticketForm .err').forEach(e => e.textContent = ''); $$('#ticketForm .invalid').forEach(e => e.classList.remove('invalid')); },
  validate(f) {
    this.clearErrors();
    const rules = [
      ['reporter', v => v.trim().length >= 3 || 'Name must be at least 3 characters.'],
      ['dept', v => !!v || 'Select a department.'],
      ['category', v => !!v || 'Select a category.'],
      ['description', v => v.trim().length >= 10 || 'Describe the problem in at least 10 characters.']
    ];
    let ok = true;
    rules.forEach(([n, fn]) => { const r = fn(f[n].value); if (r !== true) { ok = false; f[n].classList.add('invalid'); const e = f[n].parentElement.querySelector('.err'); if (e) e.textContent = r; } });
    return ok;
  },
  submitForm(e) {
    e.preventDefault();
    const f = e.target; if (!this.validate(f)) return;
    const data = { reporter: f.reporter.value.trim(), dept: f.dept.value, category: f.category.value, priority: f.priority.value, description: f.description.value.trim() };
    if (this.editingId) { Store.update(this.editingId, data); Toast.show(`Ticket ${this.editingId} updated`); }
    else { const t = Store.add(data); Toast.show(`Ticket ${t.id} created`); }
    $('#formModal').close(); this.refresh();
  },

  /* --- detail modal --- */
  openDetail(id) {
    const t = Store.get(id); if (!t) return;
    $('#detailBody').innerHTML = `
      <div class="m-head"><h2>${t.id}</h2><button class="icon-btn" data-close>✕</button></div>
      <span class="badge p-${t.priority}">${t.priority} priority</span>
      <div class="kv"><span>Status</span><b>${Config.STATUS[t.status]}</b>
        <span>Reporter</span><b>${esc(t.reporter)}</b><span>Department</span><b>${esc(t.dept)}</b>
        <span>Category</span><b>${esc(t.category)}</b><span>Created</span><b>${fmt(t.createdAt)}</b>
        <span>Description</span><div>${esc(t.description)}</div></div>
      <div class="m-foot"><button class="btn ghost" data-close>Close</button><button class="btn primary" id="dEdit">Edit ticket</button></div>`;
    $('#dEdit').onclick = () => { $('#detailModal').close(); this.openForm(id); };
    $('#detailModal').showModal();
  },

  /* --- confirm (promise-based) --- */
  confirmDelete(text) {
    return new Promise(res => {
      const m = $('#confirmModal'); $('#confirmText').textContent = text;
      const done = v => { m.close(); res(v); };
      $('#cYes').onclick = () => done(true); $('#cNo').onclick = () => done(false);
      m.addEventListener('cancel', () => res(false), { once: true });
      m.showModal();
    });
  },

  async onTableClick(e) {
    const btn = e.target.closest('[data-act]'); if (!btn || btn.tagName === 'SELECT') return;
    const id = btn.closest('tr').dataset.id, act = btn.dataset.act;
    if (act === 'view') this.openDetail(id);
    if (act === 'edit') this.openForm(id);
    if (act === 'del' && await this.confirmDelete(`Ticket ${id} akan dihapus permanen. Lanjutkan?`)) {
      Store.remove(id); this.refresh(); Toast.show(`Ticket ${id} deleted`, 'warn');
    }
  },

  showView(v) {
    $$('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
    $$('.nav-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $('#pageTitle').textContent = v === 'tickets' ? 'Ticket Management' : 'Dashboard';
    this.closeSidebar();
  },
  closeSidebar() { $('#sidebar').classList.remove('open'); },

  setTheme(t) {
    document.documentElement.dataset.theme = t;
    $('#btnTheme').textContent = t === 'dark' ? '☀' : '☾';
    try { localStorage.setItem(Config.THEME, t); } catch {}
    Charts.theme();
  },

  clock() {
    const n = new Date();
    $('#clockTime').textContent = n.toLocaleTimeString('en-GB');
    $('#clockDate').textContent = n.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
};

/* ---------- App bootstrap ---------- */
const App = {
  init() {
    Store.load();
    UI.options($('[name=dept]'), Config.DEPTS); UI.options($('[name=category]'), Config.CATS);
    let theme = 'light';
    try { theme = localStorage.getItem(Config.THEME) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch {}
    Charts.init(); UI.setTheme(theme); UI.refresh();
    UI.clock(); setInterval(() => UI.clock(), 1000);
    this.bind();
  },
  bind() {
    $$('.nav-item[data-view]').forEach(b => b.onclick = () => UI.showView(b.dataset.view));
    const openNew = () => { UI.closeSidebar(); UI.openForm(); };
    ['#btnNew', '#btnNewSide', '#btnEmptyNew'].forEach(s => $(s).onclick = openNew);
    $('#btnMenu').onclick = () => $('#sidebar').classList.add('open');
    $('#scrim').onclick = () => UI.closeSidebar();
    $('#btnTheme').onclick = () => UI.setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    $('#ticketForm').onsubmit = e => UI.submitForm(e);
    $('#fSearch').oninput = e => { UI.filters.q = e.target.value; UI.renderTable(); };
    $('#fStatus').onchange = e => { UI.filters.status = e.target.value; UI.renderTable(); };
    $('#fPrio').onchange = e => { UI.filters.priority = e.target.value; UI.renderTable(); };
    $('#tbody').addEventListener('click', e => UI.onTableClick(e));
    $('#tbody').addEventListener('change', e => {
      if (e.target.dataset.act !== 'status') return;
      const id = e.target.closest('tr').dataset.id;
      Store.update(id, { status: e.target.value });
      Toast.show(`${id} → ${Config.STATUS[e.target.value]}`); UI.refresh();
    });
    $('#recent').addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (li) UI.openDetail(li.dataset.id); });
    document.addEventListener('click', e => {
      if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
      else if (e.target.tagName === 'DIALOG' && e.target.id !== 'confirmModal') e.target.close(); // click backdrop
    });
    $('#btnReset').onclick = async () => {
      if (!await UI.confirmDelete('Semua data tiket akan diganti dengan data demo. Lanjutkan?')) return;
      Store.reset(); UI.filters = { q: '', status: '', priority: '' };
      $('#fSearch').value = $('#fStatus').value = $('#fPrio').value = '';
      UI.refresh(); Toast.show('Demo data restored');
    };
  }
};
document.addEventListener('DOMContentLoaded', () => App.init());
