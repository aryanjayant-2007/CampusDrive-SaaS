import { SUPPORTED_EXTENSIONS } from './constants';

export const isValidEmail = (email) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(email || '').trim());

export const getExtensionFromName = (name = '') => {
  const parts = String(name).split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

export const isSupportedFile = (file) => {
  const ext = getExtensionFromName(file?.name);
  return SUPPORTED_EXTENSIONS.includes(ext);
};

export const extractErrorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  error?.message ||
  fallback;
