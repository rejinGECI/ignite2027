// Activity Point Management — student module
import { escapeHtml } from '../utils/helpers.js';
import { runTransaction } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import {
    AP_SEGMENTS,
    AP_LEVELS,
    AP_PRIZES,
    AP_ROLES,
    AP_ELECTED_ROLES,
    AP_SEMESTERS,
    ensureActivityPoints,
    getActivityById,
    getSegmentById,
    activitiesForSegment,
    newActivityPointId,
    computeEntryPoints,
    activityPointTotals,
    apStatusLabel,
    isApEditable,
    isApRemovable,
    entryApStatus,
    activityPointsWritePayload,
    docsHint
} from '../utils/activityPointsConfig.js?v=ap3';

export function createActivityPointsModule(app) {
    return {
        ensureActivityPointsStore(data) {
            return ensureActivityPoints(data);
        },

        async mutateActivityPoints(mutator) {
            const ref = await app.getUserDataRef();
            if (!ref) return null;
            let next = null;
            await runTransaction(window.firebaseDb, async (transaction) => {
                const snap = await transaction.get(ref);
                const data = snap.exists() ? snap.data() : {};
                const store = ensureActivityPoints({ activityPoints: data.activityPoints });
                mutator(store);
                const payload = activityPointsWritePayload(store);
                store.entries = Object.values(payload.entries);
                next = store;
                if (!snap.exists()) {
                    transaction.set(ref, { activityPoints: payload });
                } else {
                    transaction.update(ref, {
                        'activityPoints.isLateralEntry': payload.isLateralEntry,
                        'activityPoints.entries': payload.entries
                    });
                }
            });
            return next;
        },

        async loadActivityPoints() {
            const el = document.getElementById('activity-points-content');
            if (!el) return;
            const data = await app.getUserData();
            if (!data) return;
            const store = this.ensureActivityPointsStore(data);
            el.innerHTML = this.renderActivityPointsPage(store);
            this.refreshActivityPointPreview();
        },

        renderActivityPointsPage(store) {
            const totals = activityPointTotals(store);
            const required = totals.approved.required;
            const approved = totals.approved.total;
            const pending = totals.pending.total;
            const pct = Math.min(100, Math.round((approved / required) * 100));
            const filter = app._apListFilter || 'all';
            const segmentFilter = app._apSegmentFilter || 'all';
            const form = this.renderActivityPointForm(store);
            const list = this.renderActivityPointList(store, filter, segmentFilter);

            const metBadge = totals.approved.met
                ? '<span class="badge badge-approved">Requirement met</span>'
                : `<span class="badge badge-submitted">${required - approved} more approved points needed</span>`;

            return `
                <div class="ap-page">
                    <div class="ap-hero">
                        <div class="ap-hero-main">
                            <div class="ap-hero-score">
                                <strong>${approved}</strong>
                                <span>/ ${required}</span>
                            </div>
                            <div class="ap-hero-copy">
                                <h3>Approved activity points</h3>
                                <p>KTU requires <strong>${required}</strong> points
                                    (${store.isLateralEntry ? 'lateral entry from S3' : 'regular B.Tech'}) on a pass/fail basis.
                                    These two credits are not included in CGPA.</p>
                                ${metBadge}
                            </div>
                        </div>
                        <div class="ap-progress-wrap">
                            <div class="ap-progress-bar"><span style="width:${pct}%"></span></div>
                            <div class="ap-progress-meta">
                                <span>Approved <strong>${approved}</strong></span>
                                <span>Pending review <strong>${pending}</strong></span>
                                <span>If pending approved ≈ <strong>${totals.claimed.total}</strong></span>
                            </div>
                        </div>
                        <label class="ap-lateral">
                            <input type="checkbox" ${store.isLateralEntry ? 'checked' : ''} onchange="app.toggleActivityPointLateral(this.checked)">
                            I joined as <strong>lateral entry</strong> (from 3rd semester) — 75 points required
                        </label>
                    </div>

                    <div class="ap-segment-grid">
                        ${AP_SEGMENTS.map(s => {
                            const pts = totals.approved.bySegment[s.id] || 0;
                            return `
                                <button type="button" class="ap-segment-card ${app._apFormSegment === s.id ? 'is-active' : ''}"
                                    onclick="app.pickActivityPointSegment('${s.id}')">
                                    <i class="fas ${s.icon}"></i>
                                    <strong>${escapeHtml(s.label)}</strong>
                                    <span>${pts} approved</span>
                                </button>`;
                        }).join('')}
                    </div>

                    <div class="ap-layout">
                        <section class="ap-card" id="ap-form-card">
                            <h3><i class="fas fa-plus-circle"></i> ${app._apEditingId ? 'Update activity' : 'Add an activity'}</h3>
                            <p class="form-hint">Pick a category, then the activity. Points update as you fill the form. Add a certificate / proof link before submitting.</p>
                            ${form}
                        </section>
                        <section class="ap-card">
                            <div class="ap-list-head">
                                <h3><i class="fas fa-list"></i> My activities</h3>
                                <div class="ap-list-filters">
                                    <button type="button" class="btn btn-sm btn-secondary" onclick="app.filterActivityPointSegment('all')">All categories</button>
                                    <select class="form-input" onchange="app.filterActivityPointList(this.value)">
                                        <option value="all" ${filter === 'all' ? 'selected' : ''}>All status</option>
                                        <option value="draft" ${filter === 'draft' ? 'selected' : ''}>Drafts</option>
                                        <option value="submitted" ${filter === 'submitted' ? 'selected' : ''}>Pending review</option>
                                        <option value="approved" ${filter === 'approved' ? 'selected' : ''}>Approved</option>
                                        <option value="rejected" ${filter === 'rejected' ? 'selected' : ''}>Rejected / needs edit</option>
                                    </select>
                                </div>
                            </div>
                            <p class="form-hint">You can remove a submitted activity until admin approves it. Approved items stay on your record.</p>
                            ${list}
                        </section>
                    </div>
                </div>`;
        },

        renderActivityPointForm(store) {
            const segmentId = app._apFormSegment || AP_SEGMENTS[0].id;
            const activities = activitiesForSegment(segmentId);
            const defaultAct = activities[0]?.id;
            const activityId = activities.some(a => a.id === app._apFormActivity)
                ? app._apFormActivity
                : defaultAct;
            const activity = getActivityById(activityId);
            const editing = (store.entries || []).find(e => e.id === app._apEditingId) || null;
            const v = (key, fallback = '') => {
                if (editing && app._apFormSeeded) return editing[key] ?? fallback;
                return fallback;
            };

            const options = activities.map(a =>
                `<option value="${a.id}" ${a.id === activityId ? 'selected' : ''}>${escapeHtml(a.sl)}. ${escapeHtml(a.label)}</option>`
            ).join('');

            const extra = this.renderActivityPointDynamicFields(activity, editing);

            return `
                <div class="ap-form">
                    <input type="hidden" id="ap-edit-id" value="${escapeHtml(app._apEditingId || '')}">
                    <div class="form-group">
                        <label><strong>Category</strong></label>
                        <select id="ap-segment" class="form-input" onchange="app.pickActivityPointSegment(this.value)">
                            ${AP_SEGMENTS.map(s =>
                                `<option value="${s.id}" ${s.id === segmentId ? 'selected' : ''}>${escapeHtml(s.label)}</option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label><strong>Activity</strong></label>
                        <select id="ap-activity" class="form-input" onchange="app.pickActivityPointActivity(this.value)">
                            ${options}
                        </select>
                        ${activity?.hint ? `<p class="form-hint">${escapeHtml(activity.hint)}</p>` : ''}
                        <p class="form-hint">Proof typically: ${escapeHtml(docsHint(activity) || 'Certificate')}.
                            ${activity?.minDuration ? ` Minimum duration: ${escapeHtml(activity.minDuration)}.` : ''}
                            Cap for this activity: <strong>${activity?.maxPoints || 0}</strong>${activity?.winMax ? ` (up to ${activity.winMax} for Level IV/V winners)` : ''}.</p>
                    </div>
                    <div class="form-group">
                        <label><strong>Title / short description</strong></label>
                        <input type="text" id="ap-title" class="form-input" maxlength="160"
                            value="${escapeHtml(v('title'))}"
                            placeholder="e.g. College sports meet — 100 m, IEEE workshop">
                    </div>
                    ${extra}
                    <div class="ap-form-row">
                        <div class="form-group">
                            <label><strong>Semester</strong></label>
                            <select id="ap-semester" class="form-input">
                                <option value="">Select</option>
                                ${AP_SEMESTERS.map(s =>
                                    `<option value="${s}" ${v('semester') === s ? 'selected' : ''}>${s}</option>`
                                ).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label><strong>Date / period</strong></label>
                            <input type="text" id="ap-date" class="form-input" value="${escapeHtml(v('date'))}" placeholder="e.g. 2025-03 or AY 2024-25">
                        </div>
                    </div>
                    <div class="form-group">
                        <label><strong>Certificate / proof link (URL)</strong></label>
                        <input type="url" id="ap-cert-url" class="form-input" value="${escapeHtml(v('certificateUrl'))}"
                            placeholder="https://drive.google.com/..." oninput="app.refreshActivityPointPreview()">
                    </div>
                    <div class="form-group">
                        <label>Notes for admin (optional)</label>
                        <textarea id="ap-notes" class="form-input" rows="2" placeholder="Any extra detail the reviewer should know">${escapeHtml(v('notes'))}</textarea>
                    </div>
                    <div class="ap-preview" id="ap-preview">This activity: <strong>0</strong> points</div>
                    <div class="ap-form-actions">
                        <button type="button" class="btn btn-secondary" onclick="app.saveActivityPointEntry(false)">
                            <i class="fas fa-save"></i> Save draft
                        </button>
                        <button type="button" class="btn btn-primary" onclick="app.saveActivityPointEntry(true)">
                            <i class="fas fa-paper-plane"></i> Submit for verification
                        </button>
                        ${app._apEditingId ? `<button type="button" class="btn btn-secondary" onclick="app.cancelActivityPointEdit()">Cancel edit</button>` : ''}
                    </div>
                </div>`;
        },

        renderActivityPointDynamicFields(activity, editing) {
            if (!activity) return '';
            const sel = (val, cur) => val === cur ? 'selected' : '';
            const checked = (on) => on ? 'checked' : '';
            let html = '';

            if (activity.needsLevel) {
                html += `
                    <div class="form-group">
                        <label><strong>Level</strong></label>
                        <select id="ap-level" class="form-input" onchange="app.refreshActivityPointPreview()">
                            ${AP_LEVELS.map(l => `<option value="${l.id}" ${sel(l.id, editing?.level || 'I')}>${escapeHtml(l.label)}</option>`).join('')}
                        </select>
                    </div>`;
            }
            if (activity.needsPrize) {
                html += `
                    <div class="form-group">
                        <label><strong>Result</strong></label>
                        <select id="ap-prize" class="form-input" onchange="app.refreshActivityPointPreview()">
                            ${AP_PRIZES.map(p => `<option value="${p.id}" ${sel(p.id, editing?.prize || 'participation')}>${escapeHtml(p.label)}</option>`).join('')}
                        </select>
                    </div>`;
            }
            if (activity.needsRole) {
                html += `
                    <div class="form-group">
                        <label><strong>Role</strong></label>
                        <select id="ap-role" class="form-input" onchange="app.refreshActivityPointPreview()">
                            ${AP_ROLES.map(r => `<option value="${r.id}" ${sel(r.id, editing?.role || 'volunteer')}>${escapeHtml(r.label)}</option>`).join('')}
                        </select>
                    </div>`;
            }
            if (activity.needsElectedRole) {
                html += `
                    <div class="form-group">
                        <label><strong>Position</strong></label>
                        <select id="ap-elected-role" class="form-input" onchange="app.refreshActivityPointPreview()">
                            ${AP_ELECTED_ROLES.map(r => `<option value="${r.id}" ${sel(r.id, editing?.electedRole || 'other')}>${escapeHtml(r.label)}</option>`).join('')}
                        </select>
                    </div>`;
            }
            if (activity.scoring?.type === 'ncc') {
                html += `
                    <label class="ap-check">
                        <input type="checkbox" id="ap-ncc-bonus" ${checked(editing?.nccBonus === 'c_cert')} onchange="app.refreshActivityPointPreview()">
                        C certificate / outstanding performance (extra up to 20, overall cap 80)
                    </label>`;
            }
            if (activity.scoring?.type === 'nss') {
                html += `
                    <div class="form-group">
                        <label><strong>NSS additional recognition</strong></label>
                        <select id="ap-nss-bonus" class="form-input" onchange="app.refreshActivityPointPreview()">
                            <option value="" ${sel('', editing?.nssBonus || '')}>None (base 60)</option>
                            <option value="university" ${sel('university', editing?.nssBonus)}>University Best Volunteer / NIC / Pre-RD Parade (extra up to 10, cap 70)</option>
                            <option value="national" ${sel('national', editing?.nssBonus)}>State/National Best Volunteer / RD Parade / IYEP (extra up to 20, cap 80)</option>
                        </select>
                    </div>`;
            }
            if (activity.needsRecognition) {
                html += `
                    <label class="ap-check">
                        <input type="checkbox" id="ap-recognition" ${checked(Boolean(editing?.recognition))} onchange="app.refreshActivityPointPreview()">
                        Certificate of recognition (extra ${activity.scoring.recognition} points)
                    </label>`;
            }
            if (activity.needsDays) {
                html += `
                    <div class="form-group">
                        <label><strong>Duration (full days)</strong></label>
                        <input type="number" id="ap-duration-days" class="form-input" min="1" max="365"
                            value="${escapeHtml(String(editing?.durationDays || ''))}"
                            placeholder="Minimum 5" oninput="app.refreshActivityPointPreview()">
                    </div>`;
            }
            if (activity.minDuration && !activity.needsDays) {
                html += `
                    <label class="ap-check">
                        <input type="checkbox" id="ap-met-duration" ${checked(Boolean(editing?.metDuration))}>
                        I completed the minimum duration (${escapeHtml(activity.minDuration)})
                    </label>`;
            }
            return html;
        },

        collectActivityPointForm() {
            const activityId = document.getElementById('ap-activity')?.value;
            const activity = getActivityById(activityId);
            const title = document.getElementById('ap-title')?.value.trim() || '';
            const entry = {
                activityId,
                title,
                level: document.getElementById('ap-level')?.value || '',
                prize: document.getElementById('ap-prize')?.value || '',
                role: document.getElementById('ap-role')?.value || '',
                electedRole: document.getElementById('ap-elected-role')?.value || '',
                nccBonus: document.getElementById('ap-ncc-bonus')?.checked ? 'c_cert' : '',
                nssBonus: document.getElementById('ap-nss-bonus')?.value || '',
                recognition: Boolean(document.getElementById('ap-recognition')?.checked),
                durationDays: document.getElementById('ap-duration-days')?.value || '',
                metDuration: Boolean(document.getElementById('ap-met-duration')?.checked),
                semester: document.getElementById('ap-semester')?.value || '',
                date: document.getElementById('ap-date')?.value.trim() || '',
                certificateUrl: document.getElementById('ap-cert-url')?.value.trim() || '',
                notes: document.getElementById('ap-notes')?.value.trim() || ''
            };
            const points = computeEntryPoints(activity, entry);
            return { activity, entry, points };
        },

        refreshActivityPointPreview() {
            const box = document.getElementById('ap-preview');
            if (!box) return;
            const { activity, entry, points } = this.collectActivityPointForm();
            if (!activity) {
                box.innerHTML = 'Choose an activity to see points.';
                return;
            }
            let extra = '';
            if (activity.scoring?.type === 'ncc' && entry.nccBonus === 'c_cert') extra = ' + up to 20 bonus (cap 80)';
            if (activity.scoring?.type === 'nss' && entry.nssBonus === 'university') extra = ' + up to 10 bonus (cap 70)';
            if (activity.scoring?.type === 'nss' && entry.nssBonus === 'national') extra = ' + up to 20 bonus (cap 80)';
            if (activity.scoring?.type === 'internship' && points === 0) {
                extra = ' — enter at least 5 full days';
            }
            box.innerHTML = `This activity: <strong>${points}</strong> points${extra}. Overall cap for <em>${escapeHtml(activity.label)}</em> is ${activity.maxPoints}${activity.winMax ? ` (or ${activity.winMax} for Level IV/V winners)` : ''}.`;
        },

        pickActivityPointSegment(segmentId) {
            app._apFormSegment = segmentId;
            app._apSegmentFilter = segmentId;
            const acts = activitiesForSegment(segmentId);
            if (!app._apEditingId || !acts.some(a => a.id === app._apFormActivity)) {
                app._apFormActivity = acts[0]?.id || '';
                app._apFormSeeded = false;
            }
            this.loadActivityPoints();
        },

        pickActivityPointActivity(activityId) {
            app._apFormActivity = activityId;
            app._apFormSeeded = false;
            this.loadActivityPoints();
        },

        filterActivityPointList(value) {
            app._apListFilter = value;
            this.loadActivityPoints();
        },

        filterActivityPointSegment(value) {
            app._apSegmentFilter = value;
            this.loadActivityPoints();
        },

        renderActivityPointList(store, filter, segmentFilter) {
            let entries = [...(store.entries || [])].sort((a, b) =>
                String(b.submittedAt || b.updatedAt || '').localeCompare(String(a.submittedAt || a.updatedAt || ''))
            );
            if (filter && filter !== 'all') {
                if (filter === 'rejected') {
                    entries = entries.filter(e => ['rejected', 'needs_revision'].includes(entryApStatus(e)));
                } else {
                    entries = entries.filter(e => entryApStatus(e) === filter);
                }
            }
            if (segmentFilter && segmentFilter !== 'all') {
                entries = entries.filter(e => getActivityById(e.activityId)?.segment === segmentFilter);
            }
            if (!entries.length) {
                return '<p class="empty-state">No activities in this view yet. Add one from the form.</p>';
            }
            return `<div class="ap-entry-list">${entries.map(e => this.renderActivityPointEntry(e)).join('')}</div>`;
        },

        renderActivityPointEntry(entry) {
            const activity = getActivityById(entry.activityId);
            const status = entryApStatus(entry);
            const unit = computeEntryPoints(activity, entry);
            const awarded = status === 'approved' && entry.awardedPoints != null && entry.awardedPoints !== ''
                ? entry.awardedPoints
                : unit;
            const seg = getSegmentById(activity?.segment);
            const canEdit = isApEditable(status);
            const canRemove = isApRemovable(status);
            const meta = [];
            if (entry.level) meta.push(`Level ${entry.level}`);
            if (entry.prize && entry.prize !== 'participation') meta.push(AP_PRIZES.find(p => p.id === entry.prize)?.label || entry.prize);
            if (entry.role) meta.push(AP_ROLES.find(r => r.id === entry.role)?.label || entry.role);
            if (entry.electedRole) meta.push(AP_ELECTED_ROLES.find(r => r.id === entry.electedRole)?.label || entry.electedRole);
            if (entry.semester) meta.push(entry.semester);
            if (entry.date) meta.push(entry.date);

            return `
                <article class="ap-entry ap-entry-${escapeHtml(status)}">
                    <header>
                        <div>
                            <strong>${escapeHtml(activity?.label || entry.activityId)}</strong>
                            <div class="form-hint" style="margin:0;">${escapeHtml(seg?.label || '')}${entry.title ? ` · ${escapeHtml(entry.title)}` : ''}</div>
                        </div>
                        <span class="badge badge-${escapeHtml(status === 'needs_revision' ? 'needs_revision' : status)}">${escapeHtml(apStatusLabel(status))}</span>
                    </header>
                    <p class="ap-entry-meta">${meta.map(m => escapeHtml(m)).join(' · ') || '—'}</p>
                    <p class="ap-entry-points">
                        ${status === 'approved' ? `Approved <strong>${awarded}</strong> pts` : `Claimed <strong>${unit}</strong> pts`}
                    </p>
                    ${entry.certificateUrl ? `<p class="form-hint"><a href="${escapeHtml(entry.certificateUrl)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt"></i> Open proof</a></p>` : '<p class="form-hint">No certificate link</p>'}
                    ${entry.adminFeedback ? `<p class="seminar-topic-feedback"><i class="fas fa-comment"></i> <strong>Admin:</strong> ${escapeHtml(entry.adminFeedback)}</p>` : ''}
                    <div class="ap-entry-actions">
                        ${canEdit ? `<button type="button" class="btn btn-sm btn-primary" onclick="app.editActivityPointEntry('${escapeHtml(entry.id)}')"><i class="fas fa-edit"></i> Edit &amp; resubmit</button>` : ''}
                        ${canRemove ? `<button type="button" class="btn btn-sm btn-danger" onclick="app.deleteActivityPointEntry('${escapeHtml(entry.id)}')"><i class="fas fa-trash"></i> ${status === 'draft' ? 'Delete' : 'Remove'}</button>` : ''}
                    </div>
                </article>`;
        },

        async toggleActivityPointLateral(checked) {
            await this.mutateActivityPoints((store) => {
                store.isLateralEntry = Boolean(checked);
            });
            await this.loadActivityPoints();
        },

        async editActivityPointEntry(id) {
            const data = await app.getUserData();
            if (!data) return;
            const store = this.ensureActivityPointsStore(data);
            const entry = (store.entries || []).find(e => e.id === id);
            if (!entry || !isApEditable(entryApStatus(entry))) {
                alert('This activity cannot be edited now.');
                return;
            }
            const activity = getActivityById(entry.activityId);
            app._apEditingId = id;
            app._apFormSegment = activity?.segment || 'professional';
            app._apFormActivity = entry.activityId;
            app._apFormSeeded = true;
            await this.loadActivityPoints();
            document.getElementById('ap-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            this.refreshActivityPointPreview();
        },

        cancelActivityPointEdit() {
            app._apEditingId = null;
            app._apFormSeeded = false;
            this.loadActivityPoints();
        },

        async deleteActivityPointEntry(id) {
            const data = await app.getUserData();
            if (!data) return;
            const preview = this.ensureActivityPointsStore(data);
            const current = (preview.entries || []).find(e => e.id === id);
            const status = current ? entryApStatus(current) : '';
            if (!current || !isApRemovable(status)) {
                alert('Approved activities cannot be removed.');
                return;
            }
            const label = getActivityById(current.activityId)?.label || 'this activity';
            const question = status === 'draft'
                ? `Delete this draft (${label})?`
                : status === 'submitted'
                    ? `Remove "${label}" from admin verification? It will leave the pending list.`
                    : `Remove "${label}" from your activity list?`;
            if (!confirm(question)) return;
            try {
                await this.mutateActivityPoints((store) => {
                    const entry = store.entries.find(e => e.id === id);
                    if (!entry || !isApRemovable(entryApStatus(entry))) {
                        throw new Error('Approved activities cannot be removed.');
                    }
                    store.entries = store.entries.filter(e => e.id !== id);
                });
            } catch (err) {
                alert(err.message || 'Could not remove the activity.');
                return;
            }
            if (app._apEditingId === id) {
                app._apEditingId = null;
                app._apFormSeeded = false;
            }
            await this.loadActivityPoints();
        },

        async saveActivityPointEntry(submit) {
            if (this._apSaving) return;
            const { activity, entry, points } = this.collectActivityPointForm();
            if (!activity) { alert('Choose an activity.'); return; }
            if (activity.needsLevel && !entry.level) { alert('Select the event level.'); return; }
            if (activity.needsRole && !entry.role) { alert('Select your role.'); return; }
            if (activity.needsElectedRole && !entry.electedRole) { alert('Select the elected position.'); return; }
            if (activity.needsDays) {
                const days = parseInt(entry.durationDays, 10) || 0;
                if (days < 5) {
                    alert('Industrial training / internship must be at least 5 full days to earn points.');
                    return;
                }
            }
            if (submit) {
                if (activity.requiresCertificate && !entry.certificateUrl) {
                    alert('A certificate link is required for this activity.');
                    return;
                }
                if (entry.certificateUrl) {
                    try { new URL(entry.certificateUrl); } catch (e) {
                        alert('Enter a valid certificate URL (include https://).');
                        return;
                    }
                } else if (!confirm('No certificate / proof link added. Submit anyway? Admin may reject without proof.')) {
                    return;
                }
                if (points <= 0) {
                    alert('This activity currently computes to 0 points. Check level, duration, or other fields.');
                    return;
                }
            } else if (entry.certificateUrl) {
                try { new URL(entry.certificateUrl); } catch (e) {
                    alert('Certificate URL looks invalid. Include https:// or leave it blank for a draft.');
                    return;
                }
            }

            const editing = Boolean(app._apFormSeeded);
            const editId = editing
                ? (document.getElementById('ap-edit-id')?.value || app._apEditingId || '').trim()
                : '';
            app._apEditingId = null;
            app._apFormSeeded = false;
            const hid = document.getElementById('ap-edit-id');
            if (hid) hid.value = '';

            this._apSaving = true;
            try {
                const store = await this.mutateActivityPoints((current) => {
                    const existing = editId ? current.entries.find(e => e.id === editId) : null;
                    if (existing && !isApEditable(entryApStatus(existing))) {
                        throw new Error('This activity is already submitted or approved. Add a new activity instead of overwriting it.');
                    }
                    const now = new Date().toISOString();
                    const payload = {
                        ...(existing || {}),
                        ...entry,
                        id: existing?.id || newActivityPointId(),
                        activityId: activity.id,
                        computedPoints: points,
                        status: submit ? 'submitted' : 'draft',
                        adminFeedback: submit ? '' : (existing?.adminFeedback || ''),
                        awardedPoints: submit ? null : (existing?.awardedPoints ?? null),
                        updatedAt: now,
                        submittedAt: submit ? now : (existing?.submittedAt || null),
                        reviewedAt: submit ? null : existing?.reviewedAt || null
                    };
                    if (existing) {
                        const idx = current.entries.findIndex(e => e.id === existing.id);
                        current.entries[idx] = payload;
                    } else {
                        current.entries.push(payload);
                    }
                });
                const count = store?.entries?.length || 0;
                alert(submit
                    ? `Submitted for admin verification (${points} pts claimed). You now have ${count} activit${count === 1 ? 'y' : 'ies'} on your list.`
                    : `Draft saved. You now have ${count} activit${count === 1 ? 'y' : 'ies'} on your list.`);
                await this.loadActivityPoints();
            } catch (err) {
                console.error(err);
                alert(err?.message ? `Could not save: ${err.message}` : 'Could not save the activity. Please try again.');
            } finally {
                this._apSaving = false;
            }
        }
    };
}
