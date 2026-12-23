// Loading and saving site_content documents (migration 0009): the People and Pages tabs.
import { supabase } from './supabaseClient.js';

const COLUMNS = 'content,updated_at';

export async function loadContent(key) {
  const { data, error } = await supabase.from('site_content').select(COLUMNS).eq('key', key).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('This page’s content could not be found.');
  return data;
}

// Matching updated_at stops this from overwriting a newer save by somebody else.
export async function saveContent(key, content, seen) {
  const { data, error } = await supabase.from('site_content')
    .update({ content }).eq('key', key).eq('updated_at', seen).select(COLUMNS).maybeSingle();
  if (error) throw new Error(`Not saved: ${error.message}`);
  if (!data) throw new Error('Not saved: someone else has changed this page since you opened it. Note your changes, click “Undo my changes” to load the latest version, then make them again.');
  return data;
}
