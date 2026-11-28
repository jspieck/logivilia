// Avatar images by key (shared/userSettings.json `avatars`).
import bear from '@/assets/bear.svg'
import cat from '@/assets/cat.svg'
import chicken from '@/assets/chicken.svg'
import fox from '@/assets/fox.svg'
import owl from '@/assets/owl.svg'
import frog from '@/assets/frog.svg'
import hedgehog from '@/assets/hedgehog.svg'
import penguin from '@/assets/penguin.svg'

export const AVATAR_URLS = { bear, cat, chicken, fox, owl, frog, hedgehog, penguin }

/** Image URL for an avatar key; the bear for unknown keys. */
export const avatarUrl = key => AVATAR_URLS[key] || bear
