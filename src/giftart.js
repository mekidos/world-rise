// Mini pictures for the thank-you banner: one fitting picture for every gift of the price list (by name), a colour tier by coin value.
const E = {
  'a shard of hope': '💎', 'alien pet': '👽', basketball: '🏀', 'birthday cake': '🎂', 'blow a kiss': '😘', 'blue lightning': '⚡', 'cake slice': '🍰', chili: '🌶️', clapperboard: '🎬',
  'club cheers': '🥂', coffee: '☕', coldy: '🥶', 'community heart': '💞', cool: '😎', 'cool love': '🥰', 'dolce vita': '🍝', 'eye for an eye': '👁️', 'flame heart': '❤️‍🔥', 'frozen tulip': '🧊',
  gg: '🎮', 'gingerbread heart': '🍪', 'give it all': '🤲', 'glow stick': '🪄', 'go popular': '📈', 'guardian wings': '🪽', 'halloween mood': '🎃', 'happy twinkle': '✨', heart: '❤️',
  'heart me': '💗', 'heart puff': '💖', 'ice cream cone': '🍦', 'lightning bolt': '⚡', 'little acorn': '🌰', 'live fest 26': '🎪', 'love ksa': '🇸🇦', 'love you so much': '😍',
  'luve cheer': '📣', 'luvx cheer': '📣', 'mamma mia': '🍕', mantap: '👍', 'mate melody': '🧉', 'metal tulip': '🌷', 'mirwas beat': '🥁', 'morning bloom': '🌼', 'music album': '💿',
  'music on stage': '🎤', 'my first rose': '🌹', oldies: '📻', 'orange juice': '🧃', 'palm of protection': '🖐️', pop: '🍿', rainbow: '🌈', 'rainbow tulip': '🌷', rose: '🌹',
  'sea shell': '🐚', slay: '💅', starfish: '⭐', 'steven wingman': '🕴️', 'tennis love': '🎾', tiktok: '🎵', 'tom the tomato': '🍅', 'treasure clover': '🍀', tulip: '🌷',
  'welcome dallah': '☕', 'white dove': '🕊️', 'white rose': '🤍', 'wink charm': '😉', 'wink wink': '😜', 'yellow lightning': '⚡', "you're awesome": '🙌',
  'team bracelet': '📿', 'thumbs up': '👍', 'brown paw': '🐾', 'choc chip cookie': '🍪', 'encore ticket': '🎟️', 'finger heart': '🫰', 'golden player': '🏆', 'hello traveler': '🧳',
  'i’m blue': '💙', "i'm blue": '💙', 'love in scent': '🌸', 'name shoutout': '📢', overreact: '🤯', peach: '🍑', 'pumpkin pie': '🥧', rocket: '🚀', 'spinning soccer': '⚽', tofu: '🧈',
  'wave firework': '🎆', 'divine fingers': '🤞', applause: '👏', 'cheer you up': '🥳', 'club power': '💪', 'super popular': '🌟', rosa: '🌺', 'curious twinkle': '🌠', 'tiny diny': '🦕',
  'tucker the turkey': '🦃', perfume: '🧴', 'huh?': '❓', 'little kisses': '💋', doughnut: '🍩', 'hat and mustache': '🎩', 'paper crane': '🕊️', cap: '🧢', 'hand heart': '🫶',
  confetti: '🎊', sunglasses: '🕶️', 'love you': '💕', corgi: '🐕', 'money gun': '💸', swan: '🦢', train: '🚆', galaxy: '🌌', 'whale diving': '🐋', 'private jet': '🛩️', 'sports car': '🏎️',
  interstellar: '🪐', 'a fun house': '🎡', 'arabian cheetah': '🐆', 'rosa nebula': '🌌', stadium: '🏟️', 'white tiger': '🐅', 'amusement park': '🎢', 'jet car': '🚀', 'shell castle': '🐚',
  'rust vs world': '🤖', 'super car': '🚗', 'fantastic fly love': '🦋', 'fly love': '🦋', masquerade: '🎭', 'mount olympus': '🏛️', 'castle fantasy': '🏰', gyeongbokgung: '🏯',
  'ice kingdom': '❄️', 'premium shuttle': '🚀', spark: '🎇', 'tiktok shuttle': '🚀', 'legacy in bloom': '🌸', 'level ship': '🚢', 'pop out': '🎈', 'black tiger': '🐆', "siren's aria": '🧜',
  'infinite heart': '♾️', 'adam’s dream': '🌠', "adam's dream": '🌠', phoenix: '🔥', 'rin the snowborn': '⛄', 't-rex': '🦖', 'villainy slain': '⚔️', 'dragon flame': '🐲', lion: '🦁',
  'live legends': '👑', 'winter king': '🤴', 'community legends': '👑', gorilla: '🦍', 'live pro face-off': '🥊', 'magic rod': '🪄', 'sam the whale': '🐳', 'leon and lion': '🦁', zeus: '⚡',
  'tiktok universe+': '🌌', 'thunder falcon': '🦅', 'tiktok stars': '🌟', 'fire phoenix': '🔥', pegasus: '🦄', 'the fair king': '👑', "yuki's vigilance": '🦊', 'tiktok universe': '🌌', 'tiktok wonderland': '🎠'
};
const KEY = [[/rose|tulip|bloom|flower/i, '🌹'], [/heart|love|kiss/i, '❤️'], [/lion|tiger|cheetah/i, '🦁'], [/dragon/i, '🐲'], [/car|jet/i, '🏎️'], [/crown|king|queen|legend/i, '👑'], [/universe|galaxy|nebula|star/i, '🌌'], [/whale/i, '🐋'], [/castle/i, '🏰']];
export const isKnownGift = name => Object.prototype.hasOwnProperty.call(E, String(name || '').trim().toLowerCase());      // (the price list: only these gifts get a thank-you banner)
export function giftEmoji(name) { const n = String(name || '').trim().toLowerCase(); if (E[n]) return E[n]; for (const [re, e] of KEY) if (re.test(n)) return e; return '🎁'; }
/** 1 = under 10 coins ... 5 = 10,000 coins and more */
export function giftTier(coins) { return coins >= 10000 ? 5 : coins >= 1000 ? 4 : coins >= 100 ? 3 : coins >= 10 ? 2 : 1; }
