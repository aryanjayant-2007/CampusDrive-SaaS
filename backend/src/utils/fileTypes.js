import path from 'node:path';

export const ALLOWED_FILE_TYPES = {
  pdf: {
    mimes: ['application/pdf'],
    category: 'document',
    magic: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  },
  doc: {
    mimes: ['application/msword', 'application/octet-stream'],
    category: 'document',
    magic: [[0xd0, 0xcf, 0x11, 0xe0]], // OLE Compound
  },
  docx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
    ],
    category: 'document',
    magic: [[0x50, 0x4b, 0x03, 0x04]], // ZIP/OOXML
  },
  xls: {
    mimes: ['application/vnd.ms-excel', 'application/octet-stream'],
    category: 'spreadsheet',
    magic: [[0xd0, 0xcf, 0x11, 0xe0]],
  },
  xlsx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/zip',
    ],
    category: 'spreadsheet',
    magic: [[0x50, 0x4b, 0x03, 0x04]],
  },
  ppt: {
    mimes: ['application/vnd.ms-powerpoint', 'application/octet-stream'],
    category: 'presentation',
    magic: [[0xd0, 0xcf, 0x11, 0xe0]],
  },
  pptx: {
    mimes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/zip',
    ],
    category: 'presentation',
    magic: [[0x50, 0x4b, 0x03, 0x04]],
  },
  jpg: {
    mimes: ['image/jpeg'],
    category: 'image',
    magic: [[0xff, 0xd8, 0xff]],
  },
  jpeg: {
    mimes: ['image/jpeg'],
    category: 'image',
    magic: [[0xff, 0xd8, 0xff]],
  },
  png: {
    mimes: ['image/png'],
    category: 'image',
    magic: [[0x89, 0x50, 0x4e, 0x47]],
  },
  svg: {
    mimes: ['image/svg+xml'],
    category: 'image',
    magic: null, // validated with XML/safety check
  },
  mp4: {
    mimes: ['video/mp4'],
    category: 'video',
    magic: null, // ISO BMFF ftyp box checked separately
  },
  txt: {
    mimes: ['text/plain'],
    category: 'text',
    magic: null,
  },
  zip: {
    mimes: ['application/zip', 'application/x-zip-compressed'],
    category: 'archive',
    magic: [
      [0x50, 0x4b, 0x03, 0x04],
      [0x50, 0x4b, 0x05, 0x06],
      [0x50, 0x4b, 0x07, 0x08],
    ],
  },
};

export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED_FILE_TYPES);

export const getFileExtension = (filename = '') =>
  path.extname(filename).replace(/^\./, '').toLowerCase();

const matchesMagic = (buffer, signatures) => {
  if (!buffer || buffer.length === 0) return false;
  return signatures.some((sig) =>
    sig.every((byte, idx) => buffer.length > idx && buffer[idx] === byte)
  );
};

const isSafeSvgContent = (buffer) => {
  const content = buffer.toString('utf8');
  if (!/<svg[\s>]/i.test(content)) return { ok: false, reason: 'Invalid SVG markup' };
  const dangerousPatterns = [
    /<script[\s>]/i,
    /\bon[a-z]+\s*=/i,
    /javascript\s*:/i,
    /<foreignObject[\s>]/i,
    /<iframe[\s>]/i,
    /<object[\s>]/i,
    /<embed[\s>]/i,
  ];
  for (const pattern of dangerousPatterns) {
    if (pattern.test(content)) {
      return { ok: false, reason: 'SVG contains disallowed active scripting content' };
    }
  }
  return { ok: true };
};

const isValidMp4Header = (buffer) => {
  if (!buffer || buffer.length < 12) return false;
  return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
};

/**
 * Validates file extension, declared MIME type, and basic binary signature.
 */
export const validateUploadedFile = (file) => {
  const ext = getFileExtension(file?.originalname || '');
  const spec = ALLOWED_FILE_TYPES[ext];

  if (!spec) {
    return {
      valid: false,
      error: `File type ".${ext || 'unknown'}" is not allowed. Supported formats: ${ALLOWED_EXTENSIONS.join(', ').toUpperCase()}.`,
    };
  }

  const declaredMime = (file.mimetype || '').toLowerCase();
  if (declaredMime && !spec.mimes.includes(declaredMime)) {
    return {
      valid: false,
      error: `MIME type "${declaredMime}" does not match ".${ext}" file extension.`,
    };
  }

  const buffer = file.buffer;
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Empty files are not permitted.' };
  }

  if (ext === 'svg') {
    const svgCheck = isSafeSvgContent(buffer);
    if (!svgCheck.ok) return { valid: false, error: svgCheck.reason };
  } else if (ext === 'mp4') {
    if (!isValidMp4Header(buffer)) {
      return { valid: false, error: 'File content does not match a valid MP4 video signature.' };
    }
  } else if (spec.magic && !matchesMagic(buffer, spec.magic)) {
    return {
      valid: false,
      error: `File signature does not match the ".${ext}" format.`,
    };
  }

  const safeMime =
    declaredMime === 'application/octet-stream' ? spec.mimes[0] : declaredMime || spec.mimes[0];

  return {
    valid: true,
    extension: ext,
    mimeType: safeMime,
    category: spec.category,
  };
};
