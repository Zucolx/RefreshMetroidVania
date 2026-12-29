// Lo que ocurre en la simulación y el render, el sonido y la interfaz quieren
// saber. La simulación solo los emite: funciona igual sin nadie escuchando.
export type EventType =
  | 'jump' | 'doubleJump' | 'highJump' | 'land' | 'dash' | 'sprint' | 'step' | 'skate' | 'skateEnd' | 'crash'
  | 'swing' | 'charged' | 'chargeReady' | 'hit' | 'parry' | 'cut' | 'pogo' | 'kill'
  | 'guardUp' | 'guardDown' | 'block' | 'throw' | 'shieldBounce' | 'catch'
  | 'bolt' | 'boltCharged' | 'magicShield' | 'explosion' | 'reflect' | 'fizzle' | 'noMana' | 'shockwave'
  | 'gaze' | 'ward' | 'wake' | 'hurt' | 'hazard' | 'ko' | 'respawn' | 'potion' | 'rest' | 'meditate' | 'recovered' | 'denied'
  | 'alert' | 'howl' | 'bite' | 'aim' | 'shoot' | 'enemySpawn' | 'stun' | 'lock' | 'unlock' | 'text' | 'recenter'
  | 'coin' | 'pickup' | 'chest' | 'crystal' | 'bell' | 'bounce' | 'wind' | 'wisp' | 'web' | 'pop' | 'splash' | 'swim' | 'ember' | 'phantom' | 'spikes' | 'brew' | 'talk' | 'next' | 'door' | 'buy' | 'sonic' | 'reveal'
  | 'swap' | 'entry' | 'relay' | 'spark' | 'burst' | 'gust' | 'glide' | 'fairies' | 'whip' | 'bomb' | 'blast' | 'hook' | 'latch' | 'release' | 'rocket' | 'fire' | 'burn' | 'break' | 'quake' | 'morph' | 'arena' | 'wave' | 'star'
  | 'hover' | 'surf' | 'sight' | 'hurl' | 'slam' | 'compass'
  | 'paint' | 'croak'
  | 'zap' | 'hoop' | 'bubble'
  | 'seed' | 'lantern' | 'racer'
  | 'cart' | 'geyser' | 'basalt' | 'clonk' | 'bowl' | 'sandburst' | 'furrow' | 'shell'
  | 'clank' | 'tick' | 'timebubble' | 'rewind'
  | 'trap' | 'laugh' | 'threads' | 'snap' | 'jack' | 'scene' | 'clap' | 'dread'
  | 'spray' | 'dive' | 'beacon' | 'weapon' | 'rifle' | 'cannon' | 'parrot'
  | 'mate' | 'idle'
  | 'skin' | 'charm' | 'puddle' | 'relic' | 'toll'
  | 'toast' | 'banner' | 'tip' | 'quest' | 'omen';
export interface GameEvent { type: EventType; x: number; y: number; z: number; a?: number; r?: number; text?: string; color?: string; kind?: string; /** Otro extremo (rayos). */ to?: { x: number; y: number; z: number } }
