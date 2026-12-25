// Keep the original editorial order for posts without an explicit choice.
const defaults = [
  'ultimate-i3wm-guide', 'cheap-image-hosting', 'basic-server-hardening',
  'windows-aero-shake', 'cron-tutorial', 'wacom-tablet-guide-for-linux',
]

export function isFeatured(slug, fields) {
  return typeof fields?.featured === 'boolean' ? fields.featured : defaults.includes(slug)
}

export function selectFeatured(posts) {
  // Stable sorting keeps new picks in the feed's newest-first order.
  const rank = post => post.featured === true ? -1 : defaults.indexOf(post.slug)
  return posts.filter(post => !post.draft && !post.hidden && isFeatured(post.slug, post))
    .sort((a, b) => rank(a) - rank(b))
}
