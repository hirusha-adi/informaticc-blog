import { readFileSync } from 'node:fs'
import { icons as logos } from '@iconify-json/logos'
import { icons as brands } from '@iconify-json/simple-icons'

const icons = new Map()
export function icon(name) {
  if (!icons.has(name)) {
    const file = new URL(`../node_modules/lucide-static/icons/${name}.svg`, import.meta.url)
    const svg = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/, '')
    icons.set(name, svg.replace('<svg', '<svg aria-hidden="true"'))
  }
  return icons.get(name)
}

export function brand(name, set = brands) {
  const { body, width = set.width, height = set.height } = set.icons[name]
  return `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}">${body}</svg>`
}

// Editorial thumbnails use existing product marks, post photos or Lucide icons.
// New articles fall back to their topic without requiring a cover in front matter.
const covers = {
  'vmware-on-arch': ['arch', 'archlinux'],
  'cheap-image-hosting': ['photos', 'google-photos-2020'],
  'arch-nvidia-support-lost': ['gpu', 'image-1.png'],
  sweetners: ['rose', 'candy'],
  'common-drug-terms': ['blue', 'pill'],
  'linux-basics': ['amber', 'linux'],
  'metasploit-beginners-guide': ['blue', 'metasploit'],
  'debian-live-disable-password-policy': ['rose', 'debian'],
  'windows-aero-shake': ['blue', 'windows10'],
  'windows-apps-without-microsoft-store': ['blue', 'windows'],
  'shared-home-folders': ['violet', 'folder-sync'],
  'cron-tutorial': ['mint', 'calendar-clock'],
  'custom-systemd-services': ['blue', 'settings'],
  'ultimate-i3wm-guide': ['violet', 'panels-top-left'],
  'github-security-vuln-scam': ['violet', 'github'],
  'crowdstike-fix': ['rose', 'monitor-cog'],
  'wacom-tablet-guide-for-linux': ['mint', 'wacom'],
  'windows-7-in-2024': ['blue', 'windowsxp'],
  'linux-how-to-use-ocs-url': ['amber', 'palette'],
  beeper: ['blue', 'messages-square'],
  'linux-cinnamon-windows-xp-theme': ['mint', 'linuxmint'],
  'kali-nvidia-driver-setup': ['blue', 'kalilinux'],
  'arch-linux-aur-guide': ['arch', 'archlinux'],
  'common-ubuntu-packages': ['amber', 'ubuntu'],
  'ssh-setup': ['blue', 'terminal'],
  'geonode-api-wrapper': ['blue', 'python'],
}
const topics = {
  security: ['mint', 'shield-check'], 'data-breach': ['rose', 'shield-alert'],
  hacking: ['violet', 'network'], linux: ['amber', 'linux'],
  study: ['blue', 'graduation-cap'], school: ['mint', 'book-open'],
}

export function cover(post) {
  const [tone, symbol] = covers[post.slug] || post.tags.map(tag => topics[tag]).find(Boolean) || ['mint', 'file-text']
  let content
  if (symbol.endsWith('.png')) content = `<img src="${post.assetBase}/${symbol}" loading="lazy" alt="">`
  else if (symbol === 'google-photos-2020') content = brand(symbol, logos)
  else if (brands.icons[symbol]) content = brand(symbol)
  else content = icon(symbol)
  return `<div class="cover cover-${tone}" aria-hidden="true">${content}</div>`
}
