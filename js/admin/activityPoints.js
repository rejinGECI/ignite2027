// Activity Point Management — admin module
import { escapeHtml } from '../utils/helpers.js';
import {
    doc, getDoc, collection, query, where, getDocs, runTransaction
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import {
    AP_SEGMENTS,
    AP_ACTIVITIES,
    ensureActivityPoints,
    getActivityById,
    getSegmentById,
    computeEntryPoints,
    activityPointTotals,
    apStatusLabel,
    entryApStatus,
    activityPointsWritePayload
} from '../utils/activityPointsConfig.js?v=ap3';

export function createAdminActivityPointsModule(app) {
    return {
        async loadActivityPointsAdmin() {
            if (!app.isAdmin) return;
            const el = document.getElementById('activity-points-admin-content');
            if (!el) return;
            const tab = app._apAdminTab || 'pending';
            el.innerHTML = `
                <div class="ap-admin">
                    <div class="seminar-admin-tabs ap-admin-tabs">
                        <button type="button" class="seminar-admin-tab ${tab === 'pending' ? 'active' : ''}" data-ap-tab="pending">
                            <i class="fas fa-inbox"></i> Pending verification
                        </button>
                        <button type="button" class="seminar-admin-tab ${tab === 'students' ? 'active' : ''}" data-ap-tab="students">
                            <i class="fas fa-users"></i> Students &amp; points
                        </button>
                        <button type="button" class="seminar-admin-tab ${tab === 'overview' ? 'active' : ''}" data-ap-tab="overview">
                            <i class="fas fa-chart-pie"></i> Overview
                        </button>
                    </div>
                    <div id="ap-admin-panel"><p class="form-hint">Loading…</p></div>
                </div>`;
            document.querySelectorAll('[data-ap-tab]').forEach(btn => {
                btn.addEventListener('click', () => {
                    app._apAdminTab = btn.dataset.apTab;
                    this.loadActivityPointsAdmin();
                });
            });
            try {
                const rows = await this.fetchActivityPointStudents({ force: true });
                const panel = document.getElementById('ap-admin-panel');
                if (!panel) return;
                if (tab === 'overview') panel.innerHTML = this.renderActivityPointsOverview(rows);
                else if (tab === 'students') panel.innerHTML = this.renderActivityPointsStudents(rows);
                else panel.innerHTML = this.renderActivityPointsPending(rows);
                this.bindActivityPointsAdminSearch();
            } catch (err) {
                console.error(err);
                const panel = document.getElementById('ap-admin-panel');
                if (panel) panel.innerHTML = `<p class="error-message">Could not load activity points.${err?.message ? ` (${escapeHtml(err.message)})` : ''}</p>`;
            }
        },

        async fetchActivityPointStudents({ force = false } = {}) {
            const cache = app._apStudentsCache;
            if (!force && cache?.rows?.length && (Date.now() - (cache.at || 0)) < 60000) {
                return cache.rows;
            }
            const usersSnap = await getDocs(query(collection(window.firebaseDb, 'users'), where('role', '==', 'student')));
            const rows = await Promise.all(usersSnap.docs.map(async (userDoc) => {
                const u = userDoc.data();
                const dataSnap = await getDoc(doc(window.firebaseDb, 'userData', userDoc.id));
                const userData = dataSnap.exists() ? dataSnap.data() : {};
                const store = ensureActivityPoints(userData);
                const totals = activityPointTotals(store);
                return {
                    id: userDoc.id,
                    name: u.name || u.username || 'Unknown',
                    ktuid: u.username || '',
                    store,
                    totals,
                    pendingCount: (store.entries || []).filter(e => entryApStatus(e) === 'submitted').length,
                    entryCount: (store.entries || []).length
                };
            }));
            rows.sort((a, b) => a.name.localeCompare(b.name));
            app._apStudentsCache = { rows, at: Date.now() };
            return rows;
        },

        invalidateActivityPointCaches() {
            app._apStudentsCache = null;
        },

        bindActivityPointsAdminSearch() {
            const search = document.getElementById('ap-admin-search');
            if (!search || search.dataset.bound) return;
            search.dataset.bound = 'true';
            search.addEventListener('input', () => this.filterActivityPointsAdminTable());
            const filter = document.getElementById('ap-admin-filter');
            if (filter && !filter.dataset.bound) {
                filter.dataset.bound = 'true';
                filter.addEventListener('change', () => this.filterActivityPointsAdminTable());
            }
        },

        filterActivityPointsAdminTable() {
            const term = (document.getElementById('ap-admin-search')?.value || '').toLowerCase().trim();
            const filter = document.getElementById('ap-admin-filter')?.value || '';
            document.querySelectorAll('.ap-admin-row').forEach(row => {
                const hay = row.dataset.search || '';
                const flags = (row.dataset.flags || '').split(/\s+/);
                const matchesSearch = !term || hay.includes(term);
                const matchesFilter = !filter || flags.includes(filter);
                row.style.display = matchesSearch && matchesFilter ? '' : 'none';
            });
        },

        renderActivityPointsOverview(rows) {
            const n = rows.length;
            const met = rows.filter(r => r.totals.approved.met).length;
            const pendingItems = rows.reduce((s, r) => s + r.pendingCount, 0);
            const below = n - met;
            const avg = n ? Math.round(rows.reduce((s, r) => s + r.totals.approved.total, 0) / n) : 0;
            const segTotals = {};
            AP_SEGMENTS.forEach(s => { segTotals[s.id] = 0; });
            rows.forEach(r => {
                AP_SEGMENTS.forEach(s => {
                    segTotals[s.id] += r.totals.approved.bySegment[s.id] || 0;
                });
            });

            return `
                <div class="ap-overview-actions">
                    <button type="button" class="btn btn-secondary" onclick="app.invalidateActivityPointCaches(); app.loadActivityPointsAdmin()">
                        <i class="fas fa-sync"></i> Refresh
                    </button>
                    <button type="button" class="btn btn-primary" onclick="app.exportActivityPointsExcel()">
                        <i class="fas fa-file-excel"></i> Excel
                    </button>
                    <button type="button" class="btn btn-secondary" onclick="app.exportActivityPointsCsv()">
                        <i class="fas fa-file-csv"></i> CSV
                    </button>
                    <button type="button" class="btn btn-secondary" onclick="app.generateActivityPointsPdf()">
                        <i class="fas fa-file-pdf"></i> PDF
                    </button>
                </div>
                <div class="seminar-cons-stat-grid">
                    <div class="seminar-cons-stat-card seminar-cons-stat-muted" disabled>
                        <span class="seminar-cons-stat-value">${n}</span>
                        <span class="seminar-cons-stat-label">Students</span>
                    </div>
                    <div class="seminar-cons-stat-card seminar-cons-stat-ok" disabled>
                        <span class="seminar-cons-stat-value">${met}</span>
                        <span class="seminar-cons-stat-label">Requirement met</span>
                    </div>
                    <div class="seminar-cons-stat-card seminar-cons-stat-danger" disabled>
                        <span class="seminar-cons-stat-value">${below}</span>
                        <span class="seminar-cons-stat-label">Below requirement</span>
                    </div>
                    <div class="seminar-cons-stat-card seminar-cons-stat-info" disabled>
                        <span class="seminar-cons-stat-value">${pendingItems}</span>
                        <span class="seminar-cons-stat-label">Pending items</span>
                    </div>
                    <div class="seminar-cons-stat-card seminar-cons-stat-muted" disabled>
                        <span class="seminar-cons-stat-value">${avg}</span>
                        <span class="seminar-cons-stat-label">Avg approved pts</span>
                    </div>
                </div>
                <div class="ap-card" style="margin-top:1rem;">
                    <h3>Approved points by KTU category</h3>
                    <div class="ap-segment-grid">
                        ${AP_SEGMENTS.map(s => `
                            <div class="ap-segment-card" style="cursor:default;">
                                <i class="fas ${s.icon}"></i>
                                <strong>${escapeHtml(s.label)}</strong>
                                <span>${segTotals[s.id]} pts</span>
                            </div>`).join('')}
                    </div>
                    <p class="form-hint">Official student totals use <strong>admin-approved</strong> points only, after KTU per-activity caps.</p>
                </div>`;
        },

        renderActivityPointsPending(rows) {
            const groups = rows.map(r => {
                const pending = (r.store.entries || [])
                    .filter(e => entryApStatus(e) === 'submitted')
                    .sort((a, b) => String(a.submittedAt || a.updatedAt || '').localeCompare(String(b.submittedAt || b.updatedAt || '')));
                return { student: r, pending };
            }).filter(g => g.pending.length > 0);
            const totalPending = groups.reduce((s, g) => s + g.pending.length, 0);

            return `
                <div class="ap-toolbar">
                    <input type="search" id="ap-admin-search" class="form-input search-input" placeholder="Search student, KTU ID, or activity…">
                    <button type="button" class="btn btn-secondary" onclick="app.invalidateActivityPointCaches(); app.loadActivityPointsAdmin()">
                        <i class="fas fa-sync"></i> Refresh
                    </button>
                </div>
                <p class="form-hint">${totalPending} activit${totalPending === 1 ? 'y' : 'ies'} from ${groups.length} student${groups.length === 1 ? '' : 's'} waiting for verification. Each submitted item is listed — Approve uses the KTU table value unless you override.</p>
                ${groups.length ? groups.map(({ student, pending }) => `
                    <section class="ap-review-group ap-admin-row"
                        data-search="${escapeHtml(`${student.name} ${student.ktuid} ${pending.map(e => `${e.activityId} ${e.title || ''}`).join(' ')}`.toLowerCase())}"
                        data-flags="pending">
                        <header class="ap-review-group-head">
                            <div>
                                <strong>${escapeHtml(student.name)}</strong>
                                <span class="form-hint" style="margin:0;">${escapeHtml(student.ktuid)} · approved ${student.totals.approved.total}/${student.totals.approved.required} · ${pending.length} pending · ${student.entryCount} total</span>
                            </div>
                            <button type="button" class="btn btn-sm btn-secondary" onclick="app.openActivityPointStudent('${escapeHtml(student.id)}')">All of this student</button>
                        </header>
                        ${pending.map(entry => this.renderAdminPendingCard(student, entry, true)).join('')}
                    </section>`).join('') : '<p class="empty-state">Nothing pending. Nice — you are up to date.</p>'}`;
        },

        renderAdminPendingCard(student, entry, nested = false) {
            const activity = getActivityById(entry.activityId);
            const claimed = computeEntryPoints(activity, entry);
            const details = this.apEntryDetailLine(entry, activity);
            return `
                <article class="ap-review-card${nested ? '' : ' ap-admin-row'}"
                    data-search="${escapeHtml(`${student.name} ${student.ktuid} ${activity?.label || ''} ${entry.title || ''}`.toLowerCase())}"
                    data-flags="pending">
                    <header>
                        <div>
                            <strong>${escapeHtml(activity?.label || entry.activityId)}</strong>
                            ${entry.title ? `<div class="form-hint" style="margin:0;">${escapeHtml(entry.title)}</div>` : ''}
                        </div>
                        <span class="badge badge-submitted">Pending</span>
                    </header>
                    ${nested ? '' : `<p class="form-hint">${escapeHtml(student.name)} · ${escapeHtml(student.ktuid)}</p>`}
                    <p class="form-hint">${escapeHtml(details)}</p>
                    <p>Claimed <strong>${claimed}</strong> pts · Cap ${activity?.maxPoints ?? '—'}${activity?.winMax ? ` / win ${activity.winMax}` : ''}</p>
                    ${entry.certificateUrl ? `<p><a href="${escapeHtml(entry.certificateUrl)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt"></i> Open certificate / proof</a></p>` : '<p class="form-hint">No proof link</p>'}
                    ${entry.notes ? `<p class="form-hint">Student note: ${escapeHtml(entry.notes)}</p>` : ''}
                    <div class="ap-review-actions">
                        ${this.renderApCategorySelect(entry)}
                        <input type="number" class="form-input" id="ap-award-${escapeHtml(entry.id)}" min="0" max="80" step="1" value="${claimed}" title="Awarded points" style="max-width:7rem;">
                        <button type="button" class="btn btn-sm btn-primary" onclick="app.adminDecideActivityPoint('${escapeHtml(student.id)}','${escapeHtml(entry.id)}','approved')">
                            <i class="fas fa-check"></i> Approve
                        </button>
                        <button type="button" class="btn btn-sm btn-danger" onclick="app.adminDecideActivityPoint('${escapeHtml(student.id)}','${escapeHtml(entry.id)}','rejected')">
                            <i class="fas fa-times"></i> Reject
                        </button>
                        <button type="button" class="btn btn-sm btn-secondary" onclick="app.adminDecideActivityPoint('${escapeHtml(student.id)}','${escapeHtml(entry.id)}','needs_revision')">
                            <i class="fas fa-undo"></i> Send back
                        </button>
                        ${nested ? '' : `<button type="button" class="btn btn-sm btn-secondary" onclick="app.openActivityPointStudent('${escapeHtml(student.id)}')">All of this student</button>`}
                    </div>
                </article>`;
        },

        apEntryDetailLine(entry, activity) {
            const bits = [];
            if (entry.level) bits.push(`Level ${entry.level}`);
            if (entry.prize) bits.push(entry.prize);
            if (entry.role) bits.push(entry.role);
            if (entry.electedRole) bits.push(entry.electedRole);
            if (entry.nccBonus === 'c_cert') bits.push('C certificate bonus');
            if (entry.nssBonus === 'university') bits.push('NSS university extra');
            if (entry.nssBonus === 'national') bits.push('NSS national extra');
            if (entry.recognition) bits.push('recognition extra');
            if (entry.durationDays) bits.push(`${entry.durationDays} days`);
            if (entry.semester) bits.push(entry.semester);
            if (entry.date) bits.push(entry.date);
            if (activity?.minDuration) bits.push(`min ${activity.minDuration}`);
            return bits.join(' · ') || 'No extra details';
        },

        renderActivityPointsStudents(rows) {
            const selectedId = app._apAdminStudentId;
            const selected = rows.find(r => r.id === selectedId);
            const table = rows.map((r, idx) => {
                const flags = [
                    r.totals.approved.met ? 'met' : 'below',
                    r.pendingCount ? 'pending' : '',
                    r.store.isLateralEntry ? 'lateral' : 'regular'
                ].filter(Boolean).join(' ');
                return `
                    <tr class="ap-admin-row ${selectedId === r.id ? 'is-selected' : ''}"
                        data-search="${escapeHtml(`${r.name} ${r.ktuid}`.toLowerCase())}"
                        data-flags="${flags}">
                        <td>${idx + 1}</td>
                        <td>
                            <button type="button" class="ap-linkish" onclick="app.openActivityPointStudent('${escapeHtml(r.id)}')">
                                <strong>${escapeHtml(r.name)}</strong>
                            </button>
                            <div class="form-hint" style="margin:0;">${escapeHtml(r.ktuid)}</div>
                        </td>
                        <td>${r.store.isLateralEntry ? 'Lateral (75)' : 'Regular (100)'}</td>
                        <td><strong>${r.totals.approved.total}</strong> / ${r.totals.approved.required}</td>
                        <td>${r.pendingCount}</td>
                        <td>${r.totals.approved.met ? '<span class="badge badge-approved">Met</span>' : '<span class="badge badge-submitted">In progress</span>'}</td>
                    </tr>`;
            }).join('');

            return `
                <div class="ap-toolbar">
                    <input type="search" id="ap-admin-search" class="form-input search-input" placeholder="Search by name or KTU ID…">
                    <select id="ap-admin-filter" class="form-input">
                        <option value="">All students</option>
                        <option value="pending">Has pending items</option>
                        <option value="met">Requirement met</option>
                        <option value="below">Below requirement</option>
                        <option value="lateral">Lateral entry</option>
                    </select>
                    <button type="button" class="btn btn-primary" onclick="app.exportActivityPointsExcel()"><i class="fas fa-file-excel"></i> Excel</button>
                    <button type="button" class="btn btn-secondary" onclick="app.exportActivityPointsCsv()"><i class="fas fa-file-csv"></i> CSV</button>
                    <button type="button" class="btn btn-secondary" onclick="app.generateActivityPointsPdf()"><i class="fas fa-file-pdf"></i> PDF</button>
                </div>
                <div class="ap-admin-split">
                    <div class="seminar-cons-wrap">
                        <table class="seminar-cons-table ap-students-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Student</th>
                                    <th>Type</th>
                                    <th>Approved</th>
                                    <th>Pending</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>${table || '<tr><td colspan="6">No students</td></tr>'}</tbody>
                        </table>
                    </div>
                    <div id="ap-admin-student-detail" class="ap-card">
                        ${selected ? this.renderAdminStudentDetail(selected) : '<p class="form-hint">Select a student to verify their activities and see category-wise points.</p>'}
                    </div>
                </div>`;
        },

        renderAdminStudentDetail(row) {
            const { store, totals } = row;
            const entries = [...(store.entries || [])].sort((a, b) =>
                String(b.submittedAt || b.updatedAt || '').localeCompare(String(a.submittedAt || a.updatedAt || ''))
            );
            const cat = AP_SEGMENTS.map(s =>
                `<span class="ap-chip">${escapeHtml(s.label)} <strong>${totals.approved.bySegment[s.id] || 0}</strong></span>`
            ).join('');

            const cards = entries.length
                ? entries.map(e => this.renderAdminStudentEntry(row, e)).join('')
                : '<p class="empty-state">This student has not added any activities yet.</p>';

            return `
                <div class="ap-detail-head">
                    <h3>${escapeHtml(row.name)}</h3>
                    <p class="form-hint">${escapeHtml(row.ktuid)} · ${store.isLateralEntry ? 'Lateral entry (75)' : 'Regular (100)'}</p>
                    <p class="ap-hero-score" style="font-size:1.4rem;"><strong>${totals.approved.total}</strong><span> / ${totals.approved.required} approved</span></p>
                    <div class="ap-chip-row">${cat}</div>
                    <label class="ap-lateral">
                        <input type="checkbox" ${store.isLateralEntry ? 'checked' : ''} onchange="app.adminSetActivityPointLateral('${escapeHtml(row.id)}', this.checked)">
                        Mark as lateral entry (75 points)
                    </label>
                </div>
                ${cards}`;
        },

        renderAdminStudentEntry(row, entry) {
            const activity = getActivityById(entry.activityId);
            const status = entryApStatus(entry);
            const claimed = computeEntryPoints(activity, entry);
            const awarded = entry.awardedPoints != null && entry.awardedPoints !== '' ? entry.awardedPoints : claimed;
            const canReview = status === 'submitted' || status === 'approved';
            return `
                <article class="ap-entry ap-entry-${escapeHtml(status)}">
                    <header>
                        <div>
                            <strong>${escapeHtml(activity?.label || entry.activityId)}</strong>
                            <div class="form-hint" style="margin:0;">${escapeHtml(entry.title || '')} · ${escapeHtml(this.apEntryDetailLine(entry, activity))}</div>
                        </div>
                        <span class="badge badge-${escapeHtml(status === 'needs_revision' ? 'needs_revision' : status)}">${escapeHtml(apStatusLabel(status))}</span>
                    </header>
                    <p>Claimed ${claimed} · Awarded/preview ${awarded}</p>
                    ${entry.certificateUrl ? `<p><a href="${escapeHtml(entry.certificateUrl)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt"></i> Proof</a></p>` : '<p class="form-hint">No proof link</p>'}
                    ${entry.adminFeedback ? `<p class="form-hint">Last comment: ${escapeHtml(entry.adminFeedback)}</p>` : ''}
                    ${this.apEditHistoryLine(entry)}
                    ${status === 'approved' ? this.renderApprovedEntryEditor(row, entry, activity, awarded) : canReview ? `
                        <div class="ap-review-actions">
                            ${this.renderApCategorySelect(entry)}
                            <input type="number" class="form-input" id="ap-award-${escapeHtml(entry.id)}" min="0" max="80" step="1" value="${awarded}" title="Awarded points" style="max-width:7rem;">
                            <button type="button" class="btn btn-sm btn-primary" onclick="app.adminDecideActivityPoint('${escapeHtml(row.id)}','${escapeHtml(entry.id)}','approved')">Approve</button>
                            <button type="button" class="btn btn-sm btn-danger" onclick="app.adminDecideActivityPoint('${escapeHtml(row.id)}','${escapeHtml(entry.id)}','rejected')">Reject</button>
                            <button type="button" class="btn btn-sm btn-secondary" onclick="app.adminDecideActivityPoint('${escapeHtml(row.id)}','${escapeHtml(entry.id)}','needs_revision')">Send back</button>
                        </div>` : ''}
                </article>`;
        },

        apCategoryOptions(selectedId) {
            return AP_SEGMENTS.map(seg => {
                const opts = AP_ACTIVITIES.filter(a => a.segment === seg.id).map(a =>
                    `<option value="${escapeHtml(a.id)}" ${a.id === selectedId ? 'selected' : ''}>${escapeHtml(a.label)} (max ${a.winMax || a.maxPoints || 0})</option>`
                ).join('');
                return `<optgroup label="${escapeHtml(seg.label)}">${opts}</optgroup>`;
            }).join('') + (selectedId && !getActivityById(selectedId)
                ? `<option value="${escapeHtml(selectedId)}" selected>${escapeHtml(selectedId)} (unknown)</option>`
                : '');
        },

        renderApCategorySelect(entry) {
            return `<select class="form-input ap-cat-select" id="ap-cat-${escapeHtml(entry.id)}" title="Category (change it if the student chose the wrong one)">${this.apCategoryOptions(entry.activityId)}</select>`;
        },

        apEditHistoryLine(entry) {
            const edits = Array.isArray(entry.adminEdits) ? entry.adminEdits : [];
            if (!edits.length) return '';
            const last = edits[edits.length - 1];
            const from = getActivityById(last.fromActivityId)?.label || last.fromActivityId;
            const to = getActivityById(last.toActivityId)?.label || last.toActivityId;
            const parts = [];
            if (last.fromActivityId !== last.toActivityId) parts.push(`category ${from} → ${to}`);
            if (last.fromPoints !== last.toPoints) parts.push(`marks ${last.fromPoints} → ${last.toPoints}`);
            const when = last.at ? new Date(last.at).toLocaleString() : '';
            return `<p class="form-hint ap-edit-history"><i class="fas fa-pen"></i> Changed by admin${edits.length > 1 ? ` (${edits.length} times)` : ''}: ${escapeHtml(parts.join(', ') || 'no change')}${last.by ? ` · ${escapeHtml(last.by)}` : ''}${when ? ` · ${escapeHtml(when)}` : ''}</p>`;
        },

        renderApprovedEntryEditor(row, entry, activity, awarded) {
            const sid = escapeHtml(row.id);
            const eid = escapeHtml(entry.id);
            const max = activity ? (activity.winMax || activity.maxPoints || 80) : 80;
            return `
                <div class="ap-review-actions">
                    <button type="button" class="btn btn-sm btn-primary" onclick="app.toggleApprovedActivityEditor('${eid}', true)">
                        <i class="fas fa-pen"></i> Edit category / marks
                    </button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="app.adminDecideActivityPoint('${sid}','${eid}','rejected')">Reject</button>
                    <button type="button" class="btn btn-sm btn-secondary" onclick="app.adminDecideActivityPoint('${sid}','${eid}','needs_revision')">Send back</button>
                </div>
                <div class="ap-approved-editor" id="ap-edit-${eid}" hidden>
                    <label class="form-label" for="ap-edit-cat-${eid}">Category</label>
                    <select class="form-input" id="ap-edit-cat-${eid}" onchange="app.onApprovedActivityCategoryChange('${eid}')">
                        ${this.apCategoryOptions(entry.activityId)}
                    </select>
                    <label class="form-label" for="ap-edit-pts-${eid}">Marks awarded</label>
                    <div class="ap-review-actions">
                        <input type="number" class="form-input" id="ap-edit-pts-${eid}" min="0" max="80" step="1" value="${escapeHtml(String(awarded))}" style="max-width:7rem;">
                        <span class="form-hint" id="ap-edit-max-${eid}" style="margin:0;">Max for this activity: ${max}</span>
                    </div>
                    <label class="form-label" for="ap-edit-note-${eid}">Note for the student (optional)</label>
                    <input type="text" class="form-input" id="ap-edit-note-${eid}" placeholder="e.g. Moved to the correct category">
                    <div class="ap-review-actions">
                        <button type="button" class="btn btn-sm btn-primary" onclick="app.adminUpdateApprovedActivityPoint('${sid}','${eid}')">
                            <i class="fas fa-save"></i> Save changes
                        </button>
                        <button type="button" class="btn btn-sm btn-secondary" onclick="app.toggleApprovedActivityEditor('${eid}', false)">Cancel</button>
                    </div>
                </div>`;
        },

        toggleApprovedActivityEditor(entryId, open) {
            const panel = document.getElementById(`ap-edit-${entryId}`);
            if (panel) panel.hidden = !open;
        },

        onApprovedActivityCategoryChange(entryId) {
            const select = document.getElementById(`ap-edit-cat-${entryId}`);
            const hint = document.getElementById(`ap-edit-max-${entryId}`);
            const activity = getActivityById(select?.value);
            if (hint) hint.textContent = `Max for this activity: ${activity ? (activity.winMax || activity.maxPoints || 80) : 80}`;
        },

        async adminUpdateApprovedActivityPoint(studentId, entryId) {
            if (!app.isAdmin) return;
            const newActivityId = document.getElementById(`ap-edit-cat-${entryId}`)?.value;
            const points = parseFloat(document.getElementById(`ap-edit-pts-${entryId}`)?.value);
            const note = (document.getElementById(`ap-edit-note-${entryId}`)?.value || '').trim();
            const newActivity = getActivityById(newActivityId);
            if (!newActivity) {
                alert('Choose a category.');
                return;
            }
            if (!Number.isFinite(points) || points < 0) {
                alert('Enter the marks to award (0 or more).');
                return;
            }
            const hardMax = Math.max(newActivity.winMax || 0, newActivity.maxPoints || 0, 80);
            if (points > hardMax) {
                alert(`Marks cannot be more than ${hardMax} for this activity.`);
                return;
            }
            try {
                await this.updateStudentActivityPoints(studentId, store => {
                    const entry = (store.entries || []).find(e => e.id === entryId);
                    if (!entry) throw new Error('Activity not found');
                    if (entryApStatus(entry) !== 'approved') throw new Error('Only approved activities can be edited here.');
                    const fromPoints = entry.awardedPoints != null && entry.awardedPoints !== ''
                        ? parseFloat(entry.awardedPoints)
                        : computeEntryPoints(getActivityById(entry.activityId), entry);
                    if (entry.activityId === newActivityId && fromPoints === points && !note) {
                        throw new Error('Nothing changed.');
                    }
                    const at = new Date().toISOString();
                    entry.adminEdits = [...(Array.isArray(entry.adminEdits) ? entry.adminEdits : []), {
                        at,
                        by: app.currentUser?.displayName || app.currentUser?.email || 'Admin',
                        fromActivityId: entry.activityId,
                        toActivityId: newActivityId,
                        fromPoints,
                        toPoints: points
                    }];
                    entry.activityId = newActivityId;
                    entry.awardedPoints = points;
                    if (note) entry.adminFeedback = note;
                    entry.reviewedAt = at;
                });
            } catch (err) {
                alert(err.message || 'Could not save the changes.');
            }
        },

        async openActivityPointStudent(studentId) {
            app._apAdminTab = 'students';
            app._apAdminStudentId = studentId;
            this.invalidateActivityPointCaches();
            await this.loadActivityPointsAdmin();
            document.getElementById('ap-admin-student-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },

        async adminSetActivityPointLateral(studentId, checked) {
            await this.updateStudentActivityPoints(studentId, store => {
                store.isLateralEntry = Boolean(checked);
            });
        },

        async adminDecideActivityPoint(studentId, entryId, decision) {
            const awardEl = document.getElementById(`ap-award-${entryId}`);
            let awarded = awardEl ? parseFloat(awardEl.value) : NaN;
            const newActivityId = document.getElementById(`ap-cat-${entryId}`)?.value || '';
            if (decision === 'approved') {
                if (!Number.isFinite(awarded) || awarded < 0) {
                    alert('Enter the points to award (0 or more).');
                    return;
                }
            }
            let feedback = '';
            if (decision === 'rejected' || decision === 'needs_revision') {
                const raw = prompt(decision === 'rejected'
                    ? 'Reason for rejection (shown to student):'
                    : 'What should the student change?');
                if (raw === null) return;
                feedback = raw.trim() || (decision === 'rejected'
                    ? 'Please update the activity and proof.'
                    : 'Please revise and resubmit.');
            } else {
                feedback = prompt('Optional note for the student:') || '';
            }

            try {
                await this.updateStudentActivityPoints(studentId, store => {
                    const entry = (store.entries || []).find(e => e.id === entryId);
                    if (!entry) throw new Error('Activity not found');
                    const activity = getActivityById(entry.activityId);
                    const hardMax = Math.max(activity?.winMax || 0, activity?.maxPoints || 0, 80);
                    if (decision === 'approved') {
                        if (newActivityId && newActivityId !== entry.activityId && getActivityById(newActivityId)) {
                            const fromPoints = computeEntryPoints(activity, entry);
                            const newActivity = getActivityById(newActivityId);
                            const newMax = Math.max(newActivity.winMax || 0, newActivity.maxPoints || 0, 80);
                            if (awarded > newMax) awarded = newMax;
                            entry.adminEdits = [...(Array.isArray(entry.adminEdits) ? entry.adminEdits : []), {
                                at: new Date().toISOString(),
                                by: app.currentUser?.displayName || app.currentUser?.email || 'Admin',
                                fromActivityId: entry.activityId,
                                toActivityId: newActivityId,
                                fromPoints,
                                toPoints: awarded
                            }];
                            entry.activityId = newActivityId;
                        }
                        if (awarded > hardMax) {
                            awarded = hardMax;
                        }
                        entry.status = 'approved';
                        entry.awardedPoints = awarded;
                    } else {
                        entry.status = decision;
                        entry.awardedPoints = null;
                    }
                    entry.adminFeedback = feedback;
                    entry.reviewedAt = new Date().toISOString();
                });
            } catch (err) {
                alert(err.message || 'Could not save the decision.');
            }
        },

        async updateStudentActivityPoints(studentId, updater) {
            const ref = doc(window.firebaseDb, 'userData', studentId);
            await runTransaction(window.firebaseDb, async (transaction) => {
                const snap = await transaction.get(ref);
                const data = snap.exists() ? snap.data() : {};
                const store = ensureActivityPoints({ activityPoints: data.activityPoints });
                updater(store);
                const payload = activityPointsWritePayload(store);
                store.entries = Object.values(payload.entries);
                if (!snap.exists()) {
                    transaction.set(ref, { activityPoints: payload });
                } else {
                    transaction.update(ref, {
                        'activityPoints.isLateralEntry': payload.isLateralEntry,
                        'activityPoints.entries': payload.entries
                    });
                }
            });
            this.invalidateActivityPointCaches();
            await this.loadActivityPointsAdmin();
        },

        apCsvCell(value) {
            const s = value == null ? '' : String(value);
            if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
            return s;
        },

        async exportActivityPointsCsv() {
            const rows = await this.fetchActivityPointStudents({ force: true });
            const header = ['Sl. No.', 'Student', 'KTU ID', 'Type', 'Required', 'Approved', 'Pending claimed', 'Met',
                ...AP_SEGMENTS.map(s => s.label)];
            const lines = [header.map(c => this.apCsvCell(c)).join(',')];
            rows.forEach((r, i) => {
                lines.push([
                    i + 1, r.name, r.ktuid,
                    r.store.isLateralEntry ? 'Lateral' : 'Regular',
                    r.totals.approved.required,
                    r.totals.approved.total,
                    r.totals.pending.total,
                    r.totals.approved.met ? 'Yes' : 'No',
                    ...AP_SEGMENTS.map(s => r.totals.approved.bySegment[s.id] || 0)
                ].map(c => this.apCsvCell(c)).join(','));
            });
            const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `activity-points-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(a.href);
        },

        async exportActivityPointsExcel() {
            if (typeof XLSX === 'undefined') {
                alert('Excel library not loaded. Refresh the page.');
                return;
            }
            const rows = await this.fetchActivityPointStudents({ force: true });
            const summary = [
                ['Student', 'KTU ID', 'Type', 'Required', 'Approved', 'Pending', 'Met',
                    ...AP_SEGMENTS.map(s => s.label)]
            ];
            rows.forEach(r => {
                summary.push([
                    r.name, r.ktuid,
                    r.store.isLateralEntry ? 'Lateral' : 'Regular',
                    r.totals.approved.required,
                    r.totals.approved.total,
                    r.totals.pending.total,
                    r.totals.approved.met ? 'Yes' : 'No',
                    ...AP_SEGMENTS.map(s => r.totals.approved.bySegment[s.id] || 0)
                ]);
            });
            const detail = [['Student', 'KTU ID', 'Activity', 'Category', 'Title', 'Status', 'Claimed', 'Awarded', 'Level', 'Proof URL', 'Admin comment']];
            rows.forEach(r => {
                (r.store.entries || []).forEach(e => {
                    const act = getActivityById(e.activityId);
                    detail.push([
                        r.name, r.ktuid, act?.label || e.activityId, getSegmentById(act?.segment)?.label || '',
                        e.title || '', apStatusLabel(entryApStatus(e)),
                        computeEntryPoints(act, e),
                        entryApStatus(e) === 'approved' ? (e.awardedPoints ?? computeEntryPoints(act, e)) : '',
                        e.level || '', e.certificateUrl || '', e.adminFeedback || ''
                    ]);
                });
            });
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Student totals');
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detail), 'All activities');
            XLSX.writeFile(wb, `Activity_Points_${new Date().toISOString().slice(0, 10)}.xlsx`);
        },

        async generateActivityPointsPdf() {
            const rows = await this.fetchActivityPointStudents({ force: true });
            const met = rows.filter(r => r.totals.approved.met).length;
            const tableRows = rows.map((r, idx) => `
                <tr style="background:${idx % 2 ? '#f8fafc' : '#fff'};">
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${idx + 1}</td>
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(r.name)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(r.ktuid)}</td>
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${r.store.isLateralEntry ? 'Lateral' : 'Regular'}</td>
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:700;">${r.totals.approved.total} / ${r.totals.approved.required}</td>
                    <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${r.totals.approved.met ? 'Met' : 'In progress'}</td>
                </tr>`).join('');
            const html = `
                <!DOCTYPE html><html><head><meta charset="UTF-8"><title>Activity Points</title>
                <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Lato:wght@400;600&display=swap" rel="stylesheet">
                </head><body>
                <div style="max-width:900px;margin:20px auto;padding:20px;font-family:Lato,sans-serif;">
                    <div style="text-align:center;margin-bottom:24px;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
                        <div style="font-family:Montserrat,sans-serif;font-weight:700;letter-spacing:1px;">DEPARTMENT OF INFORMATION TECHNOLOGY</div>
                        <div style="font-family:Montserrat,sans-serif;font-weight:700;">GOVERNMENT ENGINEERING COLLEGE IDUKKI</div>
                        <div style="margin-top:12px;font-size:22px;font-weight:700;">KTU Activity Points — Consolidated</div>
                        <p>Approved points only. Regular students need 100; lateral entry 75. ${met} of ${rows.length} students have met the requirement.</p>
                    </div>
                    <table style="width:100%;border-collapse:collapse;">
                        <thead><tr>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">#</th>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">Student</th>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">KTU ID</th>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">Type</th>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">Approved</th>
                            <th style="text-align:left;padding:8px;background:#f8fafc;">Status</th>
                        </tr></thead>
                        <tbody>${tableRows}</tbody>
                    </table>
                </div></body></html>`;
            await app.generatePDFReport(html, { groupName: 'Activity Points' }, { name: 'KTU Activity Points Consolidated' });
        }
    };
}
