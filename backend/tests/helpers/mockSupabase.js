import crypto from 'node:crypto';

/**
 * In-memory Supabase mock for automated backend API & tenant-isolation tests.
 * Supports auth.getUser, chained from().select/insert/update/delete,
 * eq/is/in/ilike/or/order/range/single/maybeSingle, storage, and quota RPCs.
 */
export const createMockSupabase = (seed = {}) => {
  const tables = {
    profiles: structuredClone(seed.profiles || []),
    organizations: structuredClone(seed.organizations || []),
    organization_members: structuredClone(seed.organization_members || []),
    folders: structuredClone(seed.folders || []),
    files: structuredClone(seed.files || []),
    file_shares: structuredClone(seed.file_shares || []),
    invitations: structuredClone(seed.invitations || []),
    activity_logs: structuredClone(seed.activity_logs || []),
  };

  const tokens = seed.tokens || {};
  const storageObjects = new Map();

  const matchesOr = (row, expr) => {
    const clauses = expr.split(',');
    return clauses.some((clause) => {
      const [col, op, val] = clause.split('.');
      if (op === 'eq') return String(row[col]) === String(val);
      return false;
    });
  };

  const applyJoin = (table, row) => {
    const copy = structuredClone(row);
    if (table === 'organization_members') {
      copy.organizations = tables.organizations.find((o) => o.id === row.organization_id) || null;
      copy.profile = tables.profiles.find((p) => p.id === row.user_id) || null;
    }
    if (table === 'files') {
      copy.owner = tables.profiles.find((p) => p.id === row.owner_id) || null;
      copy.folder = tables.folders.find((f) => f.id === row.folder_id) || null;
    }
    if (table === 'file_shares') {
      copy.file = tables.files.find((f) => f.id === row.file_id) || null;
      copy.organization = tables.organizations.find((o) => o.id === row.organization_id) || null;
      copy.sharer = tables.profiles.find((p) => p.id === row.shared_by) || null;
      copy.recipient = tables.profiles.find((p) => p.id === row.shared_with_user_id) || null;
    }
    if (table === 'activity_logs') {
      copy.actor = tables.profiles.find((p) => p.id === row.actor_id) || null;
      copy.organization = tables.organizations.find((o) => o.id === row.organization_id) || null;
    }
    return copy;
  };

  const buildQuery = (tableName) => {
    let op = 'select';
    let payload = null;
    let filters = [];
    let orderCfg = null;
    let rangeCfg = null;
    let headOnly = false;
    let wantsCount = false;

    const execute = () => {
      const rows = tables[tableName];
      if (!rows) {
        return { data: null, error: { message: `Unknown table: ${tableName}` }, count: 0 };
      }

      if (op === 'insert') {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => {
          const now = new Date().toISOString();
          const record = {
            id: item.id || crypto.randomUUID(),
            created_at: now,
            updated_at: now,
            is_deleted: tableName === 'files' || tableName === 'folders' ? false : item.is_deleted,
            storage_used_bytes: tableName === 'organizations' ? 0 : item.storage_used_bytes,
            storage_limit_bytes: tableName === 'organizations' ? 536870912 : item.storage_limit_bytes,
            max_file_size_bytes: tableName === 'organizations' ? 26214400 : item.max_file_size_bytes,
            allow_public_links: tableName === 'organizations' ? true : item.allow_public_links,
            default_link_expiry_hours: tableName === 'organizations' ? 72 : item.default_link_expiry_hours,
            ...structuredClone(item),
          };
          rows.push(record);
          return record;
        });
        return {
          data: Array.isArray(payload) ? inserted.map((r) => applyJoin(tableName, r)) : applyJoin(tableName, inserted[0]),
          error: null,
        };
      }

      const matched = rows.filter((row) => filters.every((fn) => fn(row)));

      if (op === 'update') {
        const updated = matched.map((row) => {
          Object.assign(row, structuredClone(payload), { updated_at: new Date().toISOString() });
          return applyJoin(tableName, row);
        });
        return { data: updated, error: null, count: updated.length };
      }

      if (op === 'delete') {
        const removed = [];
        tables[tableName] = rows.filter((row) => {
          const hit = filters.every((fn) => fn(row));
          if (hit) removed.push(row);
          return !hit;
        });
        return { data: removed, error: null, count: removed.length };
      }

      let result = matched.map((r) => applyJoin(tableName, r));
      const totalCount = result.length;

      if (orderCfg) {
        const { col, ascending } = orderCfg;
        result.sort((a, b) => {
          const av = a[col] ?? '';
          const bv = b[col] ?? '';
          if (av < bv) return ascending ? -1 : 1;
          if (av > bv) return ascending ? 1 : -1;
          return 0;
        });
      }

      if (rangeCfg) {
        result = result.slice(rangeCfg.from, rangeCfg.to + 1);
      }

      return {
        data: headOnly ? null : result,
        error: null,
        count: wantsCount ? totalCount : undefined,
      };
    };

    const builder = {
      select(_cols, opts = {}) {
        if (opts.head) headOnly = true;
        if (opts.count === 'exact') wantsCount = true;
        return builder;
      },
      insert(data) {
        op = 'insert';
        payload = data;
        return builder;
      },
      update(data) {
        op = 'update';
        payload = data;
        return builder;
      },
      delete() {
        op = 'delete';
        return builder;
      },
      eq(col, val) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      is(col, val) {
        filters.push((row) => (val === null ? row[col] == null : row[col] === val));
        return builder;
      },
      in(col, vals) {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      ilike(col, pattern) {
        const regex = new RegExp(
          '^' + String(pattern).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$',
          'i'
        );
        filters.push((row) => regex.test(String(row[col] || '')));
        return builder;
      },
      or(expr) {
        filters.push((row) => matchesOr(row, expr));
        return builder;
      },
      order(col, { ascending = true } = {}) {
        orderCfg = { col, ascending };
        return builder;
      },
      range(from, to) {
        rangeCfg = { from, to };
        return builder;
      },
      limit(count) {
        rangeCfg = { from: 0, to: count - 1 };
        return builder;
      },
      async maybeSingle() {
        const res = execute();
        if (res.error) return res;
        const item = Array.isArray(res.data) ? res.data[0] || null : res.data || null;
        return { data: item, error: null };
      },
      async single() {
        const res = execute();
        if (res.error) return res;
        const item = Array.isArray(res.data) ? res.data[0] : res.data;
        if (!item) return { data: null, error: { message: 'Row not found' } };
        return { data: item, error: null };
      },
      then(resolve, reject) {
        return Promise.resolve(execute()).then(resolve, reject);
      },
    };

    return builder;
  };

  return {
    __tables: tables,
    __storage: storageObjects,
    auth: {
      async getUser(token) {
        const user = tokens[token];
        if (!user) return { data: { user: null }, error: { message: 'Invalid JWT' } };
        return { data: { user }, error: null };
      },
    },
    from: buildQuery,
    storage: {
      from(bucket) {
        return {
          async upload(path, buffer, opts) {
            storageObjects.set(`${bucket}/${path}`, { buffer, opts });
            return { data: { path }, error: null };
          },
          async remove(paths) {
            for (const p of paths) storageObjects.delete(`${bucket}/${p}`);
            return { data: paths, error: null };
          },
          async createSignedUrl(path, expiresIn) {
            return {
              data: {
                signedUrl: `https://mock-storage.local/${bucket}/${encodeURIComponent(path)}?expires=${expiresIn}`,
              },
              error: null,
            };
          },
        };
      },
    },
    async rpc(fnName, args) {
      if (fnName === 'reserve_organization_storage') {
        const org = tables.organizations.find((o) => o.id === args.p_org_id);
        if (!org) return { data: null, error: { message: 'Organization not found' } };
        const used = Number(org.storage_used_bytes || 0);
        const limit = Number(org.storage_limit_bytes || 0);
        if (used + Number(args.p_bytes) > limit) {
          return {
            data: [
              {
                allowed: false,
                storage_used_bytes: used,
                storage_limit_bytes: limit,
                remaining_bytes: Math.max(limit - used, 0),
              },
            ],
            error: null,
          };
        }
        org.storage_used_bytes = used + Number(args.p_bytes);
        return {
          data: [
            {
              allowed: true,
              storage_used_bytes: org.storage_used_bytes,
              storage_limit_bytes: limit,
              remaining_bytes: Math.max(limit - org.storage_used_bytes, 0),
            },
          ],
          error: null,
        };
      }
      if (fnName === 'release_organization_storage') {
        const org = tables.organizations.find((o) => o.id === args.p_org_id);
        if (!org) return { data: 0, error: null };
        org.storage_used_bytes = Math.max(0, Number(org.storage_used_bytes || 0) - Number(args.p_bytes));
        return { data: org.storage_used_bytes, error: null };
      }
      return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
    },
  };
};
