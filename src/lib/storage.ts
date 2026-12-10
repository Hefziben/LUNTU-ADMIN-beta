import { supabase } from './supabase';

const ADMIN_MEDIA_BUCKET = 'admin-media';
const AVATARS_BUCKET = 'avatars';
const DOCUMENTS_BUCKET = 'documents';

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function uploadAdminMedia(file: File, folder = 'general'): Promise<string> {
  const ext = file.name.split('.').pop() || 'png';
  const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${sanitizeFileName(ext)}`;

  const { error: uploadError } = await supabase.storage
    .from(ADMIN_MEDIA_BUCKET)
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (uploadError) {
    // Fallback to avatars bucket if admin-media is unavailable
    const { error: fallbackError } = await supabase.storage
      .from(AVATARS_BUCKET)
      .upload(filePath, file, { upsert: true, contentType: file.type });
    if (fallbackError) throw fallbackError;
    const { data: fallbackData } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(filePath);
    return fallbackData.publicUrl;
  }

  const { data } = supabase.storage.from(ADMIN_MEDIA_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function uploadAvatar(file: File, prefix = 'user'): Promise<string> {
  const ext = file.name.split('.').pop() || 'png';
  const filePath = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${sanitizeFileName(ext)}`;

  const { error } = await supabase.storage
    .from(AVATARS_BUCKET)
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (error) throw error;
  const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function uploadCoachDocument(
  file: File,
  coachKey: string,
  docType: 'id_card' | 'certificate'
): Promise<string> {
  const ext = file.name.split('.').pop() || 'pdf';
  const safeKey = sanitizeFileName(coachKey || 'unassigned');
  const filePath = `coach-documents/${safeKey}/${docType}-${Date.now()}.${sanitizeFileName(ext)}`;

  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (error) throw error;
  const { data } = supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * Resolves a coach/verification document URL or storage path into a fresh signed URL
 * when it belongs to the Supabase `documents` bucket, with graceful fallback.
 */
export async function getDocumentSignedUrl(urlOrPath: string | null | undefined): Promise<string | null> {
  if (!urlOrPath) return null;

  let storagePath: string | null = null;

  if (!urlOrPath.startsWith('http://') && !urlOrPath.startsWith('https://') && !urlOrPath.startsWith('data:')) {
    storagePath = urlOrPath.replace(/^\/+/, '');
  } else {
    const match = urlOrPath.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/documents\/([^?]+)/);
    if (match && match[1]) {
      storagePath = decodeURIComponent(match[1]);
    }
  }

  if (!storagePath) {
    return urlOrPath;
  }

  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(storagePath, 3600);

  if (error || !data?.signedUrl) {
    const { data: pub } = supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(storagePath);
    return pub?.publicUrl || urlOrPath;
  }

  return data.signedUrl;
}
