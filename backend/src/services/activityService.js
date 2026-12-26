/**
 * Non-blocking audit logger for organization & platform actions.
 * Failures are logged to stderr so audit write hiccups don't corrupt user flows.
 */
export const logActivity = async (supabase, {
  organizationId = null,
  actorId = null,
  action,
  entityType,
  entityId = null,
  entityName = null,
  metadata = {},
  req = null,
}) => {
  try {
    const ipAddress = req
      ? (req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || null)
      : null;
    const userAgent = req ? (req.headers['user-agent']?.slice(0, 300) || null) : null;

    const { error } = await supabase.from('activity_logs').insert({
      organization_id: organizationId,
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_name: entityName ? String(entityName).slice(0, 255) : null,
      metadata,
      ip_address: ipAddress,
      user_agent: userAgent,
    });

    if (error && process.env.NODE_ENV !== 'test') {
      console.error('[activity_logs] insert failed:', error.message);
    }
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[activity_logs] unexpected error:', err.message);
    }
  }
};
