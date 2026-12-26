export const SUPPORTED_EXTENSIONS = [
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'jpg', 'jpeg', 'png', 'svg', 'mp4', 'txt', 'zip',
];

export const ACCEPT_FILE_ATTR = SUPPORTED_EXTENSIONS.map((e) => `.${e}`).join(',');

export const FILE_CATEGORIES = [
  { value: 'all', label: 'All Types' },
  { value: 'document', label: 'Documents' },
  { value: 'spreadsheet', label: 'Spreadsheets' },
  { value: 'presentation', label: 'Presentations' },
  { value: 'image', label: 'Images' },
  { value: 'video', label: 'Videos' },
  { value: 'text', label: 'Text' },
  { value: 'archive', label: 'Archives' },
];

export const CATEGORY_COLORS = {
  document: '#4f46e5',
  spreadsheet: '#10b981',
  presentation: '#f59e0b',
  image: '#06b6d4',
  video: '#8b5cf6',
  archive: '#64748b',
  text: '#3b82f6',
  other: '#94a3b8',
};

export const FOLDER_COLORS = [
  '#4F46E5',
  '#2563EB',
  '#0891B2',
  '#059669',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#DB2777',
];

export const ACTION_LABELS = {
  'file.uploaded': 'uploaded',
  'file.downloaded': 'downloaded',
  'file.previewed': 'previewed',
  'file.renamed': 'renamed',
  'file.moved': 'moved',
  'file.updated': 'updated',
  'file.trashed': 'moved to trash',
  'file.restored': 'restored',
  'file.permanently_deleted': 'permanently deleted',
  'file.shared': 'shared',
  'file.link_created': 'created share link for',
  'file.share_revoked': 'revoked share link',
  'folder.created': 'created folder',
  'folder.updated': 'updated folder',
  'folder.deleted': 'deleted folder',
  'member.added': 'added member',
  'member.invited': 'invited',
  'member.joined': 'joined organization',
  'member.removed': 'removed member',
  'member.role_updated': 'changed role for',
  'member.invitation_revoked': 'revoked invite for',
  'organization.created': 'created organization',
  'organization.updated': 'updated settings for',
  'organization.suspended': 'suspended organization',
  'organization.admin_updated': 'updated organization plan/quota',
};
