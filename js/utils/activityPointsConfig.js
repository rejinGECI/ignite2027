// KTU Activity Points — catalog, scoring, and caps
// Source: Rules for Assigning Student Activity Points (KTU)

export const AP_REQUIRED_REGULAR = 100;
export const AP_REQUIRED_LATERAL = 75;

export const AP_LEVELS = [
    { id: 'I', label: 'Level I — College' },
    { id: 'II', label: 'Level II — Zonal' },
    { id: 'III', label: 'Level III — State / University' },
    { id: 'IV', label: 'Level IV — National' },
    { id: 'V', label: 'Level V — International' }
];

export const AP_PRIZES = [
    { id: 'participation', label: 'Participation' },
    { id: 'first', label: 'First prize' },
    { id: 'second', label: 'Second prize' },
    { id: 'third', label: 'Third prize' }
];

export const AP_ROLES = [
    { id: 'core', label: 'Core coordinator' },
    { id: 'sub', label: 'Sub coordinator' },
    { id: 'volunteer', label: 'Volunteer' }
];

export const AP_ELECTED_ROLES = [
    { id: 'chairman', label: 'Chairman' },
    { id: 'secretary', label: 'Secretary' },
    { id: 'other', label: 'Other council member' }
];

export const AP_SEMESTERS = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

export const AP_DOC_LABELS = {
    a: 'Certificate',
    b: 'Letter from authorities',
    c: 'Appreciation / recognition letter',
    d: 'Documentary evidence',
    e: 'Legal proof',
    f: 'Others (specify)'
};

const LEVEL_SPORTS = { I: 8, II: 15, III: 25, IV: 40, V: 60 };
const PRIZE_SPORTS = {
    first: { I: 10, II: 10, III: 10, IV: 20, V: 20 },
    second: { I: 8, II: 8, III: 8, IV: 16, V: 16 },
    third: { I: 5, II: 5, III: 5, IV: 12, V: 12 }
};
const LEVEL_CULTURAL = { I: 8, II: 12, III: 20, IV: 40, V: 60 };
const LEVEL_TECHFEST = { I: 10, II: 20, III: 30, IV: 40, V: 50 };
const LEVEL_SOCIETY = { I: 10, II: 15, III: 20, IV: 30, V: 40 };
const ROLE_POINTS = { core: 15, sub: 10, volunteer: 5 };
const ELECTED_POINTS = { chairman: 30, secretary: 25, other: 15 };

export const AP_SEGMENTS = [
    { id: 'national', label: 'National Initiatives', icon: 'fa-flag', hint: 'NCC / NSS (2-year programme)' },
    { id: 'sports', label: 'Sports & Games', icon: 'fa-running', hint: 'College → International, with prize bonuses' },
    { id: 'cultural', label: 'Cultural Activities', icon: 'fa-music', hint: 'Music, performing arts, literary arts' },
    { id: 'professional', label: 'Professional Self Initiatives', icon: 'fa-laptop-code', hint: 'MOOC, papers, internships, tech fests' },
    { id: 'entrepreneurship', label: 'Entrepreneurship & Innovation', icon: 'fa-lightbulb', hint: 'Startups, patents, prototypes' },
    { id: 'leadership', label: 'Leadership & Management', icon: 'fa-users', hint: 'Coordinator / elected roles' }
];

export const AP_ACTIVITIES = [
    {
        id: 'ncc', sl: 1, segment: 'national', label: 'NCC',
        scoring: { type: 'ncc', base: 60 },
        maxPoints: 60, bonusMax: 80,
        minDuration: '2 years', docs: ['a', 'b'],
        hint: '60 points after the 2-year programme. C certificate / outstanding performance: extra up to 20 (cap 80).'
    },
    {
        id: 'nss', sl: 2, segment: 'national', label: 'NSS',
        scoring: { type: 'nss', base: 60 },
        maxPoints: 60, bonusMax: 80,
        minDuration: '2 years', docs: ['a', 'b'],
        hint: '60 points after the 2-year programme. University volunteer / NIC / Pre-RD: extra up to 10 (cap 70). State/National volunteer / RD / IYEP: extra up to 20 (cap 80).'
    },
    {
        id: 'sports', sl: 3, segment: 'sports', label: 'Sports',
        scoring: { type: 'level_prize', participation: LEVEL_SPORTS, prizes: PRIZE_SPORTS },
        maxPoints: 60, winMax: 80, needsLevel: true, needsPrize: true,
        minDuration: '1 year', docs: ['a'],
        hint: 'Participation by level, plus prize bonus. Cap 60; Level IV/V winners can go up to 80.'
    },
    {
        id: 'games', sl: 4, segment: 'sports', label: 'Games',
        scoring: { type: 'level_prize', participation: LEVEL_SPORTS, prizes: PRIZE_SPORTS },
        maxPoints: 60, winMax: 80, needsLevel: true, needsPrize: true,
        minDuration: '1 year', docs: ['a'],
        hint: 'Participation by level, plus prize bonus. Cap 60; Level IV/V winners can go up to 80.'
    },
    {
        id: 'music', sl: 5, segment: 'cultural', label: 'Music',
        scoring: { type: 'level_prize', participation: LEVEL_CULTURAL, prizes: PRIZE_SPORTS },
        maxPoints: 60, winMax: 80, needsLevel: true, needsPrize: true,
        minDuration: '1 year', docs: ['a']
    },
    {
        id: 'performing_arts', sl: 6, segment: 'cultural', label: 'Performing arts',
        scoring: { type: 'level_prize', participation: LEVEL_CULTURAL, prizes: PRIZE_SPORTS },
        maxPoints: 60, winMax: 80, needsLevel: true, needsPrize: true,
        minDuration: '1 year', docs: ['a']
    },
    {
        id: 'literary_arts', sl: 7, segment: 'cultural', label: 'Literary arts',
        scoring: { type: 'level_prize', participation: LEVEL_CULTURAL, prizes: PRIZE_SPORTS },
        maxPoints: 60, winMax: 80, needsLevel: true, needsPrize: true,
        minDuration: '1 year', docs: ['a']
    },
    {
        id: 'tech_fest', sl: 8, segment: 'professional', label: 'Tech Fest / Tech Quiz',
        scoring: { type: 'level', levels: LEVEL_TECHFEST },
        maxPoints: 50, needsLevel: true, docs: ['a']
    },
    {
        id: 'mooc', sl: 9, segment: 'professional', label: 'MOOC with final assessment certificate',
        scoring: { type: 'fixed', points: 50 },
        maxPoints: 50, requiresCertificate: true, docs: ['a'],
        hint: 'Final assessment certificate is required.'
    },
    {
        id: 'professional_competitions', sl: 10, segment: 'professional',
        label: 'Competitions by professional societies (IEEE, IET, ASME, SAE, NASA, etc.)',
        scoring: { type: 'level', levels: LEVEL_SOCIETY },
        maxPoints: 40, needsLevel: true, docs: ['a']
    },
    {
        id: 'conference_iit', sl: 11, segment: 'professional',
        label: 'Full-time conference / seminar / exhibition / workshop / STTP at IITs / NITs',
        scoring: { type: 'fixed', points: 15 },
        maxPoints: 30, docs: ['a']
    },
    {
        id: 'conference_ktu', sl: 11, segment: 'professional',
        label: 'Full-time conference / seminar / exhibition / workshop / STTP at KTU or affiliated institutes',
        scoring: { type: 'fixed', points: 6 },
        maxPoints: 12, docs: ['a']
    },
    {
        id: 'paper_iit', sl: 12, segment: 'professional',
        label: 'Paper presentation / publication at IITs / NITs',
        scoring: { type: 'paper', points: 20, recognition: 10 },
        maxPoints: 40, needsRecognition: true, docs: ['a'],
        hint: 'Extra 10 points if you have a certificate of recognition.'
    },
    {
        id: 'paper_ktu', sl: 12, segment: 'professional',
        label: 'Paper presentation / publication at KTU or affiliated institutes',
        scoring: { type: 'paper', points: 8, recognition: 2 },
        maxPoints: 16, needsRecognition: true, docs: ['a'],
        hint: 'Extra 2 points if you have a certificate of recognition.'
    },
    {
        id: 'poster_iit', sl: 13, segment: 'professional',
        label: 'Poster presentation at IITs / NITs',
        scoring: { type: 'paper', points: 10, recognition: 10 },
        maxPoints: 20, needsRecognition: true, docs: ['a'],
        hint: 'Extra 10 points if you have a certificate of recognition.'
    },
    {
        id: 'poster_ktu', sl: 13, segment: 'professional',
        label: 'Poster presentation at KTU or affiliated institutes',
        scoring: { type: 'paper', points: 4, recognition: 2 },
        maxPoints: 8, needsRecognition: true, docs: ['a'],
        hint: 'Extra 2 points if you have a certificate of recognition.'
    },
    {
        id: 'industrial_training', sl: 14, segment: 'professional',
        label: 'Industrial training / Internship (at least 5 full days)',
        scoring: { type: 'internship', points: 20, minDays: 5 },
        maxPoints: 20, needsDays: true, docs: ['a', 'b'],
        hint: 'Counts only if the internship is at least 5 full days.'
    },
    {
        id: 'industrial_visits', sl: 15, segment: 'professional',
        label: 'Industrial / exhibition visits',
        scoring: { type: 'fixed', points: 5 },
        maxPoints: 10, docs: ['a', 'b', 'd']
    },
    {
        id: 'foreign_language', sl: 16, segment: 'professional',
        label: 'Foreign language skill (TOEFL / IELTS / BEC etc.)',
        scoring: { type: 'fixed', points: 50 },
        maxPoints: 50, requiresCertificate: true, docs: ['a']
    },
    {
        id: 'startup', sl: 17, segment: 'entrepreneurship',
        label: 'Start-up company — legally registered',
        scoring: { type: 'fixed', points: 60 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'patent_filed', sl: 18, segment: 'entrepreneurship',
        label: 'Patent — Filed',
        scoring: { type: 'fixed', points: 30 },
        maxPoints: 60, docs: ['d'],
        hint: 'If the same patent later publishes or is licensed, record the highest stage rather than stacking all stages.'
    },
    {
        id: 'patent_published', sl: 19, segment: 'entrepreneurship',
        label: 'Patent — Published',
        scoring: { type: 'fixed', points: 35 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'patent_approved', sl: 20, segment: 'entrepreneurship',
        label: 'Patent — Approved',
        scoring: { type: 'fixed', points: 50 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'patent_licensed', sl: 21, segment: 'entrepreneurship',
        label: 'Patent — Licensed',
        scoring: { type: 'fixed', points: 80 },
        maxPoints: 80, docs: ['d']
    },
    {
        id: 'prototype', sl: 22, segment: 'entrepreneurship',
        label: 'Prototype developed and tested',
        scoring: { type: 'fixed', points: 60 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'product_awards', sl: 23, segment: 'entrepreneurship',
        label: 'Awards for products developed',
        scoring: { type: 'fixed', points: 60 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'innovative_tech', sl: 24, segment: 'entrepreneurship',
        label: 'Innovative technologies developed and used by industries / users',
        scoring: { type: 'fixed', points: 60 },
        maxPoints: 60, docs: ['d']
    },
    {
        id: 'venture_capital', sl: 25, segment: 'entrepreneurship',
        label: 'Venture capital funding for innovative ideas / products',
        scoring: { type: 'fixed', points: 80 },
        maxPoints: 80, docs: ['d']
    },
    {
        id: 'startup_employment', sl: 26, segment: 'entrepreneurship',
        label: 'Startup employment (jobs to two persons, ≥ ₹15,000 / month each)',
        scoring: { type: 'fixed', points: 80 },
        maxPoints: 80, docs: ['d']
    },
    {
        id: 'societal_innovations', sl: 27, segment: 'entrepreneurship',
        label: 'Societal innovations',
        scoring: { type: 'fixed', points: 50 },
        maxPoints: 50, docs: ['d']
    },
    {
        id: 'student_societies', sl: 28, segment: 'leadership',
        label: 'Student professional societies (IEEE, IET, ASME, SAE, NASA, etc.)',
        scoring: { type: 'role', roles: ROLE_POINTS },
        maxPoints: 40, needsRole: true, docs: ['d']
    },
    {
        id: 'college_associations', sl: 29, segment: 'leadership',
        label: 'College association chapters (Mechanical, Civil, Electrical, etc.)',
        scoring: { type: 'role', roles: ROLE_POINTS },
        maxPoints: 40, needsRole: true, docs: ['d']
    },
    {
        id: 'festival_events', sl: 30, segment: 'leadership',
        label: 'Festival & technical events (college approved)',
        scoring: { type: 'role', roles: ROLE_POINTS },
        maxPoints: 40, needsRole: true, docs: ['d']
    },
    {
        id: 'hobby_clubs', sl: 31, segment: 'leadership',
        label: 'Hobby clubs',
        scoring: { type: 'role', roles: ROLE_POINTS },
        maxPoints: 40, needsRole: true, docs: ['d']
    },
    {
        id: 'elected_representatives', sl: 32, segment: 'leadership',
        label: 'Elected student representatives',
        scoring: { type: 'elected', roles: ELECTED_POINTS },
        maxPoints: 60, needsElectedRole: true, docs: ['d']
    }
];

const ACTIVITY_MAP = Object.fromEntries(AP_ACTIVITIES.map(a => [a.id, a]));
const SEGMENT_MAP = Object.fromEntries(AP_SEGMENTS.map(s => [s.id, s]));

export function getActivityById(id) {
    return ACTIVITY_MAP[id] || null;
}

export function getSegmentById(id) {
    return SEGMENT_MAP[id] || null;
}

export function activitiesForSegment(segmentId) {
    return AP_ACTIVITIES.filter(a => a.segment === segmentId);
}

export function newActivityPointId() {
    return `ap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getDefaultActivityPoints() {
    return {
        isLateralEntry: false,
        entries: []
    };
}

export function normalizeApEntries(raw) {
    let list = [];
    if (Array.isArray(raw)) {
        list = raw.filter(e => e && typeof e === 'object' && !Array.isArray(e));
    } else if (raw && typeof raw === 'object') {
        list = Object.values(raw).filter(e => e && typeof e === 'object' && !Array.isArray(e));
    }
    const byId = new Map();
    const anonymous = [];
    list.forEach(e => {
        if (e.id) {
            const prev = byId.get(e.id);
            if (!prev || String(e.updatedAt || e.submittedAt || '') >= String(prev.updatedAt || prev.submittedAt || '')) {
                byId.set(e.id, e);
            }
        } else {
            anonymous.push(e);
        }
    });
    return [...byId.values(), ...anonymous];
}

export function toApEntriesMap(entries) {
    const map = {};
    normalizeApEntries(entries).forEach((e, idx) => {
        if (!e || typeof e !== 'object') return;
        const id = e.id || `ap_recovered_${idx}`;
        map[id] = e.id ? e : { ...e, id };
    });
    return map;
}

export function activityPointsWritePayload(store) {
    return {
        isLateralEntry: Boolean(store?.isLateralEntry),
        entries: toApEntriesMap(store?.entries)
    };
}

export function ensureActivityPoints(data) {
    if (!data || typeof data !== 'object') {
        return getDefaultActivityPoints();
    }
    if (!data.activityPoints || typeof data.activityPoints !== 'object' || Array.isArray(data.activityPoints)) {
        data.activityPoints = getDefaultActivityPoints();
    }
    data.activityPoints.entries = normalizeApEntries(data.activityPoints.entries);
    if (typeof data.activityPoints.isLateralEntry !== 'boolean') {
        data.activityPoints.isLateralEntry = Boolean(data.activityPoints.isLateralEntry);
    }
    return data.activityPoints;
}

export function requiredActivityPoints(store) {
    return store?.isLateralEntry ? AP_REQUIRED_LATERAL : AP_REQUIRED_REGULAR;
}

export function normalizeApStatus(status, entry) {
    if (status) return status;
    if (entry?.submittedAt) return 'submitted';
    return 'draft';
}

export function entryApStatus(entry) {
    return normalizeApStatus(entry?.status, entry);
}

export function apStatusLabel(status) {
    const map = {
        draft: 'Draft',
        submitted: 'Pending review',
        approved: 'Approved',
        rejected: 'Rejected',
        needs_revision: 'Needs edit'
    };
    return map[normalizeApStatus(status)] || status;
}

export function isApEditable(status) {
    const s = normalizeApStatus(status);
    return s === 'draft' || s === 'rejected' || s === 'needs_revision';
}

export function isApRemovable(status) {
    return normalizeApStatus(status) !== 'approved';
}

export function computeEntryPoints(activity, entry) {
    if (!activity || !entry) return 0;
    const scoring = activity.scoring || {};
    const type = scoring.type;

    if (type === 'fixed') return scoring.points || 0;

    if (type === 'level') {
        return scoring.levels?.[entry.level] || 0;
    }

    if (type === 'level_prize') {
        const part = scoring.participation?.[entry.level] || 0;
        const prizeKey = entry.prize && entry.prize !== 'participation' ? entry.prize : null;
        const bonus = prizeKey ? (scoring.prizes?.[prizeKey]?.[entry.level] || 0) : 0;
        return part + bonus;
    }

    if (type === 'role') {
        return scoring.roles?.[entry.role] || 0;
    }

    if (type === 'elected') {
        return scoring.roles?.[entry.electedRole] || 0;
    }

    if (type === 'ncc' || type === 'nss') {
        return scoring.base || 0;
    }

    if (type === 'internship') {
        const days = parseInt(entry.durationDays, 10) || 0;
        return days >= (scoring.minDays || 5) ? (scoring.points || 0) : 0;
    }

    if (type === 'paper') {
        const extra = entry.recognition ? (scoring.recognition || 0) : 0;
        return (scoring.points || 0) + extra;
    }

    return 0;
}

function entryUnitPoints(activity, entry) {
    if (entry.status === 'approved' && entry.awardedPoints != null && entry.awardedPoints !== '') {
        const n = parseFloat(entry.awardedPoints);
        return Number.isFinite(n) ? Math.max(0, n) : 0;
    }
    return computeEntryPoints(activity, entry);
}

function nssBonusCap(entries) {
    let extra = 0;
    let cap = 60;
    entries.forEach(e => {
        if (e.nssBonus === 'national') {
            extra = Math.max(extra, 20);
            cap = Math.max(cap, 80);
        } else if (e.nssBonus === 'university') {
            extra = Math.max(extra, 10);
            cap = Math.max(cap, 70);
        }
    });
    return { extra, cap };
}

function nccBonusCap(entries) {
    const hasC = entries.some(e => e.nccBonus === 'c_cert');
    return hasC ? { extra: 20, cap: 80 } : { extra: 0, cap: 60 };
}

function hasLevel45Win(entries) {
    return entries.some(e => {
        const prize = e.prize && e.prize !== 'participation';
        return prize && (e.level === 'IV' || e.level === 'V');
    });
}

export function capForActivity(activity, entries) {
    if (!activity) return 0;
    if (activity.id === 'ncc') return nccBonusCap(entries).cap;
    if (activity.id === 'nss') return nssBonusCap(entries).cap;
    if (activity.winMax && hasLevel45Win(entries)) return activity.winMax;
    return activity.maxPoints || 0;
}

export function summarizeActivityGroup(activity, entries) {
    const raw = entries.reduce((sum, e) => sum + entryUnitPoints(activity, e), 0);
    let bonus = 0;
    let cap = capForActivity(activity, entries);
    if (activity.id === 'ncc') bonus = nccBonusCap(entries).extra;
    if (activity.id === 'nss') bonus = nssBonusCap(entries).extra;
    const uncapped = raw + bonus;
    const awarded = Math.min(uncapped, cap);
    return { raw, bonus, cap, awarded, uncapped, count: entries.length };
}

export function summarizeActivityPoints(store, { statuses } = {}) {
    const entries = (store?.entries || []).filter(e => {
        if (!statuses) return true;
        return statuses.includes(entryApStatus(e));
    });

    const byActivity = {};
    entries.forEach(e => {
        if (!byActivity[e.activityId]) byActivity[e.activityId] = [];
        byActivity[e.activityId].push(e);
    });

    const groups = [];
    let total = 0;
    Object.keys(byActivity).forEach(id => {
        const activity = getActivityById(id);
        const group = summarizeActivityGroup(activity, byActivity[id]);
        groups.push({
            activityId: id,
            activity,
            segment: activity?.segment || 'professional',
            ...group
        });
        total += group.awarded;
    });

    const bySegment = {};
    AP_SEGMENTS.forEach(s => { bySegment[s.id] = 0; });
    groups.forEach(g => {
        if (!bySegment[g.segment]) bySegment[g.segment] = 0;
        bySegment[g.segment] += g.awarded;
    });

    const required = requiredActivityPoints(store);
    return {
        total,
        required,
        remaining: Math.max(0, required - total),
        met: total >= required,
        groups,
        bySegment,
        entryCount: entries.length
    };
}

export function activityPointTotals(store) {
    const approved = summarizeActivityPoints(store, { statuses: ['approved'] });
    const pending = summarizeActivityPoints(store, { statuses: ['submitted'] });
    const claimed = summarizeActivityPoints(store, { statuses: ['approved', 'submitted'] });
    const all = summarizeActivityPoints(store);
    return { approved, pending, claimed, all };
}

export function docsHint(activity) {
    return (activity?.docs || []).map(c => AP_DOC_LABELS[c] || c).join(' / ');
}
