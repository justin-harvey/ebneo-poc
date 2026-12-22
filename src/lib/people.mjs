// The Team page's people, in groups. Used by Studio when saving and by the build.

const text = (v) => (typeof v === 'string' ? v.trim() : '');

// Accepts a handle, an @handle or a profile address. Returns '' if it is none of those.
export function xHandle(value) {
  const m = text(value).match(/^(?:(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/)?@?([A-Za-z0-9_]{1,15})(?:[/?#].*)?$/i);
  return m ? m[1] : '';
}

export function linkedinSlug(value) {
  const m = text(value).match(/^(?:(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/)?([^\s/?#:@]+)(?:[/?#].*)?$/i);
  return m && !/^(?:[a-z]{2,3}\.)?linkedin\.com$/i.test(m[1]) ? m[1] : '';
}

const isLinkedin = (v) => /linkedin\.com\/in\//i.test(text(v));

function cleanMember(m) {
  // Some LinkedIn addresses were entered in the X field.
  const linkedin = text(m?.linkedin) || (isLinkedin(m?.x) ? m.x : '');
  return {
    name: text(m?.name), role: text(m?.role), aff: text(m?.aff),
    x: isLinkedin(m?.x) ? '' : xHandle(m?.x), linkedin: linkedinSlug(linkedin),
  };
}

export function cleanPeople(content) {
  const groups = Array.isArray(content?.groups) ? content.groups : [];
  return {
    groups: groups.map((g) => ({
      name: text(g?.name),
      members: (Array.isArray(g?.members) ? g.members : []).map(cleanMember),
    })),
  };
}

// The first thing an editor must fix before saving, or null.
export function peopleProblem(content) {
  const seen = new Set();
  for (const g of content.groups) {
    const name = text(g.name);
    if (!name) return 'Every group needs a name.';
    if (seen.has(name.toLowerCase())) return `Two groups are called “${name}”. Please give each its own name.`;
    seen.add(name.toLowerCase());
    for (const m of g.members) {
      const who = text(m.name);
      if (!who) return `Someone in “${name}” has no name. Add it, or remove that person.`;
      if (text(m.x) && !isLinkedin(m.x) && !xHandle(m.x)) return `The X handle for ${who} doesn’t look right. Use the part after the @, like ebneo.`;
      if (text(m.linkedin) && !linkedinSlug(m.linkedin)) return `The LinkedIn address for ${who} doesn’t look right. Paste the address of their profile page.`;
    }
  }
  if (!content.groups.some((g) => g.members.length)) return 'The Team page needs at least one person.';
  return null;
}
