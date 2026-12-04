/**
 * Forsko Firebase-to-Supabase Drop-in Bridge
 * Project: https://uclookxhtjabjwsfumce.supabase.co
 */
(function () {
  const SUPABASE_URL = "https://uclookxhtjabjwsfumce.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_WAsV6958w_kNnDUr7jo5fQ_NLO2eZJy";

  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  window.forskoSupabase = sb;

  const listeners = new Map();

  function addListener(key, fn) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return () => listeners.get(key)?.delete(fn);
  }

  function notify(key) {
    const set = listeners.get(key);
    if (set) set.forEach(fn => fn());
  }

  function makeTs(iso) {
    const d = iso ? new Date(iso) : new Date();
    return { toDate: () => d };
  }

  function cleanValue(v) {
    if (v && typeof v === 'object' && v.__type === 'serverTimestamp') {
      return new Date().toISOString();
    }
    return v;
  }

  function mapFieldName(field) {
    const map = {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      examYear: 'exam_year',
      fileUrl: 'file_url',
      driveLink: 'file_url',
      examTitle: 'exam_title',
      pdfUrl: 'pdf_url',
      cardId: 'card_id',
      desc: 'description'
    };
    return map[field] || field;
  }

  function rowToDoc(table, row, idVal) {
    if (!row) return { exists: false, id: idVal, data: () => undefined };
    let out = { ...row };
    if (table === 'site_settings') {
      out = { ...(row.value || {}) };
    } else if (table === 'card_comments') {
      out = {
        name: row.name,
        text: row.text,
        pinned: !!row.pinned,
        createdAt: makeTs(row.created_at)
      };
    } else if (table === 'live_updates') {
      out = {
        title: row.title,
        desc: row.description,
        badge: row.badge,
        link: row.link,
        date: row.date,
        createdAt: makeTs(row.created_at)
      };
    } else if (table === 'student_contributions') {
      out = {
        name: row.name,
        semester: row.semester,
        subject: row.subject,
        examYear: row.exam_year,
        fileUrl: row.file_url,
        driveLink: row.file_url,
        approved: !!row.approved,
        createdAt: makeTs(row.created_at)
      };
    } else if (table === 'verified_contributors') {
      out = {
        name: row.name,
        semester: row.semester,
        badge: row.badge,
        contribution: row.contribution,
        createdAt: makeTs(row.created_at)
      };
    } else if (table === 'live_pyqs') {
      out = {
        sem: row.sem,
        subject: row.subject,
        examTitle: row.exam_title,
        year: row.year,
        status: row.status,
        pdfUrl: row.pdf_url,
        updatedAt: makeTs(row.updated_at)
      };
    }
    return {
      exists: true,
      id: idVal || row.id || row.key,
      data: () => out
    };
  }

  function docToRow(table, docId, payload, isUpdate = false) {
    const p = payload || {};
    if (table === 'live_updates') {
      const r = {
        title: p.title,
        description: p.desc ?? p.description ?? '',
        badge: p.badge ?? 'new',
        link: p.link ?? '#',
        date: p.date ?? ''
      };
      if (!isUpdate) r.created_at = cleanValue(p.createdAt) || new Date().toISOString();
      return r;
    }
    if (table === 'student_contributions') {
      return {
        ...(p.name !== undefined && { name: p.name }),
        ...(p.semester !== undefined && { semester: p.semester }),
        ...(p.subject !== undefined && { subject: p.subject }),
        ...((p.examYear ?? p.exam_year) !== undefined && { exam_year: p.examYear ?? p.exam_year }),
        ...((p.fileUrl ?? p.driveLink) !== undefined && { file_url: p.fileUrl ?? p.driveLink }),
        ...(p.approved !== undefined && { approved: !!p.approved })
      };
    }
    if (table === 'verified_contributors') {
      return {
        name: p.name,
        semester: p.semester,
        badge: p.badge || 'verified',
        contribution: p.contribution
      };
    }
    if (table === 'live_pyqs') {
      return {
        id: docId,
        sem: p.sem,
        subject: p.subject,
        exam_title: p.examTitle ?? p.exam_title,
        year: p.year,
        status: p.status,
        pdf_url: p.pdfUrl ?? p.pdf_url,
        updated_at: new Date().toISOString()
      };
    }
    if (table === 'cards_data') {
      const r = { id: docId, updated_at: new Date().toISOString() };
      if (typeof p.likes === 'number') r.likes = p.likes;
      if (p.title !== undefined) r.title = p.title;
      if (p.cat !== undefined) r.cat = p.cat;
      if (p.sem !== undefined) r.sem = p.sem;
      return r;
    }
    if (table === 'card_comments') {
      const r = {};
      if (p.name !== undefined) r.name = p.name;
      if (p.text !== undefined) r.text = p.text;
      if (p.pinned !== undefined) r.pinned = !!p.pinned;
      return r;
    }
    return p;
  }

  function makeQuerySnapshot(docs) {
    return {
      size: docs.length,
      empty: docs.length === 0,
      docs,
      forEach(fn) { docs.forEach(fn); }
    };
  }

  function createDocRef(table, docId, parentColRef, cardIdForComments = null) {
    const listenKey = cardIdForComments
      ? `card_comments:${cardIdForComments}:${docId}`
      : `${table}:${docId}`;

    const ref = {
      id: docId,
      parent: parentColRef,
      collection(subName) {
        if (table === 'cards_data' && subName === 'comments') {
          return createColRef('card_comments', ref, docId);
        }
        throw new Error(`Unsupported subcollection: ${table}/${subName}`);
      },
      async get() {
        if (table === 'site_settings') {
          const { data, error } = await sb.from('site_settings').select('*').eq('key', docId).maybeSingle();
          if (error) throw error;
          const d = rowToDoc(table, data, docId);
          d.ref = ref;
          return d;
        }
        const { data, error } = await sb.from(table).select('*').eq('id', docId).maybeSingle();
        if (error) throw error;
        const d = rowToDoc(table, data, docId);
        d.ref = ref;
        return d;
      },
      onSnapshot(onNext, onError) {
        const run = async () => {
          try {
            const snap = await ref.get();
            onNext(snap);
          } catch (err) {
            if (onError) onError(err);
          }
        };
        run();
        return addListener(listenKey, run);
      },
      async set(payload, opts = {}) {
        if (table === 'cards_data' && payload && payload.likes && payload.likes.__type === 'increment') {
          const { error } = await sb.rpc('adjust_card_like', {
            p_card_id: docId,
            p_delta: payload.likes.value
          });
          if (error) throw error;
          notify(`cards_data:${docId}`);
          notify(`col:cards_data`);
          return;
        }
        if (table === 'site_settings') {
          const cleaned = {};
          Object.keys(payload || {}).forEach(k => { cleaned[k] = cleanValue(payload[k]); });
          let nextVal = cleaned;
          if (opts.merge) {
            const cur = await ref.get();
            nextVal = { ...(cur.exists ? cur.data() : {}), ...cleaned };
          }
          const { error } = await sb.from('site_settings').upsert({
            key: docId,
            value: nextVal,
            updated_at: new Date().toISOString()
          });
          if (error) throw error;
          notify(`site_settings:${docId}`);
          return;
        }
        const row = docToRow(table, docId, payload, false);
        const { error } = await sb.from(table).upsert(row);
        if (error) throw error;
        notify(listenKey);
        notify(`col:${table}`);
      },
      async update(payload) {
        const row = docToRow(table, docId, payload, true);
        const { error } = await sb.from(table).update(row).eq('id', docId);
        if (error) throw error;
        notify(listenKey);
        if (cardIdForComments) notify(`col:card_comments:${cardIdForComments}`);
        notify(`col:${table}`);
      },
      async delete() {
        const { error } = await sb.from(table).delete().eq('id', docId);
        if (error) throw error;
        notify(listenKey);
        if (cardIdForComments) notify(`col:card_comments:${cardIdForComments}`);
        notify(`col:${table}`);
      }
    };
    return ref;
  }

  function createColRef(table, parentDocRef = null, cardIdForComments = null, opts = {}) {
    const colKey = cardIdForComments ? `col:card_comments:${cardIdForComments}` : `col:${table}`;

    const col = {
      id: table === 'card_comments' ? 'comments' : table,
      parent: parentDocRef,
      doc(docId) {
        return createDocRef(table, docId, col, cardIdForComments);
      },
      where(field, op, value) {
        return createColRef(table, parentDocRef, cardIdForComments, {
          ...opts,
          wheres: [...(opts.wheres || []), { field, op, value }]
        });
      },
      orderBy(field, dir = 'asc') {
        return createColRef(table, parentDocRef, cardIdForComments, { ...opts, orderBy: { field, dir } });
      },
      limit(n) {
        return createColRef(table, parentDocRef, cardIdForComments, { ...opts, limit: n });
      },
      async get() {
        let q = sb.from(table).select('*');
        if (cardIdForComments) q = q.eq('card_id', cardIdForComments);

        (opts.wheres || []).forEach(w => {
          const f = mapFieldName(w.field);
          if (w.op === '==') q = q.eq(f, w.value);
          else if (w.op === '!=') q = q.neq(f, w.value);
          else if (w.op === 'in' && Array.isArray(w.value)) q = q.in(f, w.value);
        });

        if (opts.orderBy) {
          q = q.order(mapFieldName(opts.orderBy.field), { ascending: opts.orderBy.dir !== 'desc' });
        }
        if (opts.limit) q = q.limit(opts.limit);

        const { data, error } = await q;
        if (error) throw error;

        const docs = (data || []).map(row => {
          const idVal = row.id || row.key;
          const d = rowToDoc(table, row, idVal);
          const ownerCardId = table === 'card_comments' ? row.card_id : cardIdForComments;
          const ownerParent = table === 'card_comments' && !parentDocRef
            ? createDocRef('cards_data', row.card_id, createColRef('cards_data'))
            : parentDocRef;
          const ownerCol = table === 'card_comments' && !parentDocRef
            ? createColRef('card_comments', ownerParent, row.card_id)
            : col;
          d.ref = createDocRef(table, idVal, ownerCol, ownerCardId);
          return d;
        });
        return makeQuerySnapshot(docs);
      },
      onSnapshot(onNext, onError) {
        const run = async () => {
          try {
            const snap = await col.get();
            onNext(snap);
          } catch (err) {
            if (onError) onError(err);
          }
        };
        run();
        return addListener(colKey, run);
      },
      async add(payload) {
        if (table === 'card_comments') {
          const row = {
            card_id: cardIdForComments,
            name: payload.name || 'Anonymous',
            text: payload.text || '',
            pinned: !!payload.pinned
          };
          const { data, error } = await sb.from('card_comments').insert(row).select().single();
          if (error) throw error;
          notify(`col:card_comments:${cardIdForComments}`);
          notify(`col:card_comments`);
          return createDocRef('card_comments', data.id, col, cardIdForComments);
        }
        const row = docToRow(table, null, payload, false);
        const { data, error } = await sb.from(table).insert(row).select().single();
        if (error) throw error;
        notify(`col:${table}`);
        return createDocRef(table, data.id, col);
      }
    };
    return col;
  }

  const dbInstance = {
    collection(name) {
      return createColRef(name);
    },
    collectionGroup(name) {
      if (name === 'comments') return createColRef('card_comments');
      return createColRef(name);
    },
    batch() {
      const ops = [];
      return {
        delete(docRef) { ops.push(() => docRef.delete()); },
        async commit() { await Promise.all(ops.map(fn => fn())); }
      };
    }
  };

  window.firebase = {
    apps: [{}],
    initializeApp() { return {}; },
    firestore: Object.assign(() => dbInstance, {
      FieldValue: {
        increment: (n) => ({ __type: 'increment', value: n }),
        serverTimestamp: () => ({ __type: 'serverTimestamp' })
      }
    })
  };
})();