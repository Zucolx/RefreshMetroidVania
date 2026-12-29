// Números del juego, en metros y segundos. Salen de RE·IMAGE (24 px = 1 m) y se
// retocan solo donde el 3D lo pide (ver PRESETS). El panel de ajustes (Tab)
// modifica este objeto en vivo: todo el código lo lee en cada paso.

export const PX = 1 / 24;

export const CONFIG = {
  // Velocidad de la acción (como en RE·IMAGE: no cambia las alturas de salto).
  general: { speed: 0.8 },
  physics: { gravity: 62, maxFall: 40 },
  body: { radius: 0.38, height: 1.7 },
  player: {
    maxHp: 100,
    runSpeed: 9.5, groundAccel: 90, airAccel: 48, turnRate: 16,
    jumpVel: 21.5, doubleJumpVel: 20, jumpCut: 0.45,
    coyoteTime: 0.1, jumpBuffer: 0.12, maxAirJumps: 1,
    invulnTime: 1, hurtKnockback: 11,
  },
  highJump: { minCharge: 0.6, maxCharge: 1.3, minVel: 27, maxVel: 36, waveRadius: 7, waveDamage: 30, waveKnock: 18 },
  dash: { speed: 30, duration: 0.18, cooldown: 0.45, airDashes: 1 },
  sprint: { speedMult: 1.35, jumpMult: 1.12, keepTime: 0.15 },
  pogo: { bounceVel: 20, damage: 14, range: 2.5 },
  sword: {
    damage1: 12, damage2: 12, damage3: 20,
    duration1: 0.29, duration2: 0.29, duration3: 0.42,
    comboWindow: 0.4, buffer: 0.3,
    range: 2.6, knockback: 9, lunge: 6.5,
    magnetRange: 4.2, magnetAngle: 75,
    chargeDelay: 0.3, chargeTime: 0.9,
    crescentDamage: 40, crescentSpeed: 28, crescentRange: 23,
    manaOnHit: 0.5, hitstop: 0.05,
  },
  upArc: { duration: 0.32, damage: 11, range: 2.5, lift: 15 },
  guard: {
    maxTime: 5, throwTime: 1, bounces: 3, moveMult: 0.5, cooldown: 0.8, blockArc: 75,
    throwSpeed: 32, throwRange: 16.5, returnSpeed: 40, throwDamage: 28, returnDamage: 14,
    skateSpeed: 21, skateDamage: 20, skateWaveRadius: 5, skateStun: 1.2, skateTurn: 2.2,
  },
  /** Monturas del dash a tope. `assist`: cuánto esquivan solas los troncos y postes. */
  ride: { assist: 1, hoverSpeed: 22, hoverTurn: 2.6, hoverHeight: 1.05, hoverFall: 6, hoverJump: 19, surfSpeed: 22, surfTurn: 2.5, slipSpeed: 22, slipTurn: 2.7 },
  magic: {
    maxMana: 15, regenBase: 0.25, regenStill: 1.5, stillDelay: 0.4,
    meditateDelay: 3, meditateMana: 3, meditateHp: 10, meditateHpCap: 0.75, meditateMinHp: 0.45,
    boltCost: 1, boltCooldown: 0.5, boltDamage: 15, boltSpeed: 32,
    chargedCost: 3, chargedDamage: 45, chargedSpeed: 26, chargeTime: 0.6,
    shieldCost: 5, shieldDuration: 4, shieldRadius: 1.6,
    explosionCost: 5, explosionDamage: 70, explosionRadius: 7.5,
  },
  potion: { heal: 0.5, max: 3, cooldown: 1 },
  rest: { healTo: 0.5, regen: 45 },
  shop: { potion: 30, shard: 150, shardHp: 5, shardMax: 8 },
  coins: { magnet: 4.6, life: 20 },
  world: { bellTime: 14, sleep: 62 },
  amulets: {
    waterMult: 1.6, fireOrbs: 3, fireDamage: 35, fireRadius: 4.5, fireSpeed: 21,
    earthFall: 6, earthRadius: 5.8, earthDamage: 25, earthShield: 2,
    mudEvery: 1.5, mudRadius: 1.4, mudTime: 4, mudDps: 9,
    sandDamage: 55, sandRadius: 7.5, whirlTime: 4, whirlRadius: 3.4, whirlDps: 14,
    windDash: 1.25, windTime: 1.15, windSprint: 1.5, glideFall: 3.4,
  },
  // Relevo del equipo (S) y mejoras de estrellas
  swap: { cooldown: 3, benchRegen: 2, invuln: 0.7, quakeRadius: 7.5, quakeDamage: 22, tornadoDamage: 10, tornadoRadius: 5.5, bombDamage: 20, bombRadius: 3.4, flaskDamage: 13, flaskRadius: 3 },
  stars: { damage: [1, 1.2, 1.45], pace: [1, 0.92, 0.84], cost: [100, 200] },
  mage: {
    sparkDamage: 9, sparkFinalDamage: 15, sparkSpeed: 28, sparkRange: 17, castTime: 0.24, comboWindow: 0.45, sparkRadius: 0.42, sparkSeek: 3.6, morphChance: 0.05,
    chargeDelay: 0.3, chargeTime: 0.9, butterflies: 7, butterflyDamage: 10, butterflySpeed: 18, butterflySpread: 0.9,
    windRange: 7, windBounce: 26, windDamage: 8, gustRadius: 4.4, trailMax: 8, trailInterval: 0.08,
  },
  fairies: { duration: 20, cooldown: 8, fireRate: 0.32, range: 17, damage: 8, heal: 4, chargedMult: 2 },
  artificer: {
    whip1: 10, whip2: 10, whip3: 16, whipRange: 4.8, whipTime: 0.34, comboWindow: 0.45,
    chargeDelay: 0.3, aimTime: 0.3, bouncerSpeed: 19, bouncerGravity: 34, bouncerBounces: 3, bouncerFuse: 2.4, bouncerDamage: 40, bouncerRadius: 4.2, bouncerBoost: 30,
    bombDamage: 22, bombRadius: 3, bombBoost: 30, bombCooldown: 0.35,
    hookRange: 19, hookSpeed: 78, hookCooldown: 0.18, zipSpeed: 40, pullSpeed: 40, assaultSpeed: 46, assaultDamage: 28, assaultSplash: 18, grabDamage: 18,
    swingLength: 3.4, swingPump: 34, swingMax: 30, swingBoost: 1.15, swingLift: 17, hangTime: 0.6,
    rocketSpeed: 25, rocketStart: 34, rocketTurn: 2.1, rocketDamage: 30, rocketRadius: 4.2,
    aimHold: 0.2, aimAir: 1.6, throwRange: 14, throwSpeed: 26, throwDamage: 30, wallDamage: 26, slamDamage: 22, slamRadius: 3.6,
  },
  alchemist: {
    damage: 9, radius: 1.7, bigDamage: 15, bigRadius: 2.6, castTime: 0.27, comboWindow: 0.45, range: 16, speed: 19, gravity: 34, charmChance: 0.05, charmTime: 8, charmDamage: 14, charmElite: 25,
    chargeDelay: 0.3, chargeTime: 0.7, acidDamage: 16, puddle: 2.7, puddleTime: 5, puddleDps: 12,
    dropDamage: 14, boost: 29, dropCooldown: 0.35, cloudRadius: 3.6, cloudDamage: 10,
    skinTime: 4.5, skinCooldown: 5, holdTime: 0.4, stoneTaken: 0.5, etherDamage: 1.5, vaporEvery: 0.09, vaporRadius: 1.1, vaporTime: 1.8, vaporDps: 8,
  },
  /** Slime Rosa: brocha, baldazo y ondas de color. */
  painter: {
    stroke1: 11, stroke3: 17, range: 2.8, time: 0.3, time3: 0.4, comboWindow: 0.42, drops: 3, dropDamage: 3, dropSpeed: 15,
    chargeDelay: 0.3, chargeTime: 0.65, bucketDamage: 34, bucketRadius: 3, bucketRange: 16, speed: 18, gravity: 34,
    cycle: 0.5, cooldown: 1.4, waveSpeed: 22, waveRange: 15, redDamage: 36, redRadius: 3.4, greenDamage: 12, greenRadius: 3, cloudRadius: 2.7, cloudTime: 4.5, cloudDps: 10,
    blueRadius: 2.6, freeze: 5, eliteSlow: 3, shatter: 1.35, floe: 1.75, floeGap: 2.5, floeTime: 9,
    blobEvery: 0.1, blobRadius: 0.9, blobTime: 3, blobDps: 8, crashRadius: 3.8, crashDamage: 18,
  },
  /** Slime Metálico: metal líquido y electricidad (cifras de RE·IMAGE en metros). */
  metal: {
    jab: 11, smash: 14, spin: 18, up: 12, jabTime: 0.28, smashTime: 0.34, spinTime: 0.42, comboWindow: 0.4, jabRange: 4.6, smashRange: 3.4, spinRange: 3.2,
    chargeDelay: 0.3, chargeTime: 0.6, orbSpeed: 6.2, orbTime: 4, orbCooldown: 6, orbRadius: 7.2, orbTargets: 3, orbEvery: 0.35, orbDamage: 8, orbBossMult: 0.6, absorbBonus: 1, coilStun: 0.25, coilStunTime: 0.9, paintBonus: 1.5,
    ballSpeed: 36, ballDamage: 16, ballBounce: 23, groundBounce: 17, shockRadius: 2.6, shockDamage: 8,
    wallSlide: 2.8, wallJump: 14, wallUp: 20.5, zipSpeed: 46, zipTime: 0.19, zipDamage: 12, zipCooldown: 0.7, paralyzeChance: 0.15, paralyzeTime: 1.5,
    surfSpeed: 23.5, surfTurn: 2.7, surfDamage: 10, entryDamage: 16, entryRadius: 4.4,
  },
  /** Esgrimista (cifras de RE·IMAGE en metros). */
  duelist: {
    cut: 8, poke: 12, cutTime: 0.19, pokeTime: 0.25, comboWindow: 0.4, reach: 3, pokeExtra: 0.7,
    chargeDelay: 0.3, chargeTime: 0.6, thrustDamage: 40, thrustSpeed: 34, thrustTime: 0.21, thrustReach: 2.6, crit: 0.25, phantoms: 3, phantom: 15, phantomDelay: 0.25, phantomGap: 0.18,
    stanceTime: 0.5, stanceCooldown: 1.2, counterCooldown: 0.35, counterInvuln: 0.45, counter: 32, counterRange: 24,
    broomSpeed: 25, broomTurn: 2.7, joust: 16,
  },
  /** Lobo-Dragón (cifras de RE·IMAGE en metros). */
  wolfdragon: {
    claw1: 11, claw2: 11, claw3: 16, time: 0.25, time3: 0.36, comboWindow: 0.42, reach: 2.6, lift: 13,
    heat: 14, heatPogo: 10, heatDelay: 2.5, heatCool: 20, furyTime: 6, furySpeed: 1.25, burn: 6, burnTime: 2.5,
    chargeDelay: 0.3, chargeTime: 0.55, flameTime: 1.2, flameDps: 34, flameRange: 5.6, flameHalf: 0.5, flameMove: 0.35, furyFlame: 1.35,
    pounceSpeed: 21, pounceUp: 13, pounceTime: 0.62, grabTime: 0.45, bite: 7, pounceCooldown: 1.2, holdTime: 0.8, bigReach: 1.45, bigMult: 1.8, bigHeat: 35,
    climb: 7.2, climbJump: 13, climbUp: 19,
    runSpeed: 24, runTurn: 2.8, runDamage: 14, trailEvery: 2.3, trailRadius: 1, trailTime: 1.6, trailDps: 8,
    entryDamage: 18, entryRadius: 5,
  },
  /** Sunny (cifras de RE·IMAGE en metros). */
  clockmaker: {
    damage1: 8, damage3: 13, duration1: 0.28, duration3: 0.4, comboWindow: 0.42, range: 2.75, /** Parte del golpe que se repite, y cuándo. */ echo: 0.5, echoDelay: 0.3,
    chargeDelay: 0.28, chargeTime: 0.5, strike: 20, bubbleRadius: 4.4, bubbleTime: 3.6, bubbleReach: 9, /** Velocidad de los disparos enemigos dentro de la burbuja. */ bubbleShots: 0.25,
    needle: 14, needleBounce: 19, markTime: 5, markCooldown: 5, rewindInvuln: 0.6,
    gearSpeed: 23, gearTurn: 2.4, gearDamage: 14, stasisLife: 2.6, stasis: 1.4, enterSlow: 2.4,
  },
  sunny: {
    damage1: 11, damage3: 17, duration1: 0.27, duration2: 0.27, duration3: 0.36, comboWindow: 0.4, range: 2.75,
    chargeDelay: 0.25, chargeTime: 0.35, crossDamage: 22, crossTime: 0.4, crossRange: 3.6, crossLunge: 11,
    shotDamage: 8, shotSpeed: 44, shotRange: 23, shotTime: 0.3, recoil: 17,
    cannonTime: 0.95, cannonDamage: 44, cannonRadius: 3.2, cannonSpeed: 30, cannonGravity: 13, cannonRange: 24, cannonRecoil: 13,
    swapTime: 0.26, swapCooldown: 0.4, parrotDamage: 14, parrotSpeed: 23, parrotTargets: 3, parrotRange: 20,
    waveSpeed: 24, waveTurn: 2.7, waveDamage: 16,
  },
  hazards: { spike: 15, lava: 25, water: 0 },
  /** Amuleto de magma: la lava se enfría bajo los pies. */
  basalt: { size: 1.7, gap: 1.5, time: 2.6 },
  geyser: { every: 5, warn: 1.1, blow: 0.8, damage: 26 },
  /** Vagoneta de la mina. */
  cart: { start: 7, cruise: 15.5, min: 9, max: 23, slope: 13, jump: 15.5, gravity: 40, reach: 3.4, lamp: 6 },
  /** Nadar: `deep` es la hondura a la que se deja de hacer pie y `float`, lo que queda bajo el agua. */
  swim: { deep: 0.95, float: 1.14, speed: 5.6, fast: 8.2, accel: 26, jump: 19.5, lip: 1.5 },
  /** `auto`: el enfoque elige solo al enemigo que importa y la cámara lo encuadra. */
  lock: { range: 24, loseRange: 34, tapTime: 0.22, auto: true, autoRange: 17, keep: 0.65, linger: 1.6,
    /** El modo apuntado se activa al atacar con alguien cerca, o tras estar un rato junto al mismo enemigo. */
    engageRange: 14, engageTime: 5, dwellRange: 7.5, dwellTime: 4 },
  enemies: {
    meleeStunChance: 0.05, meleeStunTime: 2, meleeStunCooldown: 10,
    knockScale: 0.45, respawnDelay: 20, attackTokens: 1, frozen: false,
    /** Todo lo que lanzan vuela así de rápido: misma parábola, menos tiempo para apartarse. */ shotSpeed: 1.4,
  },
  /** Fiereza de todas las tierras, y la de casa, algo más suave (ver `Fierce`). */
  fierce: { sight: 1.45, speed: 1.2, haste: 1.8, warn: 0.88, tokens: 3, pack: 17 }, homeFierce: { sight: 1.2, speed: 1.08, haste: 1.3, warn: 0.95, tokens: 2, pack: 11 },
  /** Inteligencia común (sim/enemies/mind.ts): probabilidad de esquivar tajos y disparos, cada cuánto, separación al rodear (radianes) y su velocidad, prisa ante un descuido, segundos que se aparta quien recibe sin poder llegar, cuánto adelantan el tiro y prisa de los jefes. */
  mind: { dodge: 0.34, shots: 0.36, dodgeEvery: 3.8, groupEvery: 0.8, spread: 0.95, flank: 3.6, punish: 2.2, shy: 1.7, lead: 0.55, boss: 1.12 },
  /** Fiereza del Valle: vista, carrera, prisa por volver a atacar, aviso antes del golpe, cuántos atacan a la vez y hasta dónde se llaman unos a otros. */
  valleyFierce: { sight: 1.5, speed: 1.28, haste: 2.1, warn: 0.82, tokens: 3, pack: 18 },
  /** Bajo la mirada del Ojo (tierra protegida, sin su amuleto): cuánto del daño les llega, cuánto pegan de más y su fiereza. */
  gaze: { guard: 0.3, hit: 1.9, /** Cuánto les empujan y aturden los golpes. */ poise: 0.35, /** Cada cuánto señala a quien anda sin amuleto, desde dónde acuden, cuántos a la vez, cuántos juntos como mucho, cuánto dura y cuánto más lejos persiguen. */ first: 3.5, every: 5.5, call: 60, send: 3, most: 7, hunt: 16, reach: 2.6, /** Velocidad al ir a buscaros (a pie se corre a 9,5), la de los pesados y a qué distancia dejan de correr y pelean. */ run: 12, heavy: 10.4, near: 12, fierce: { sight: 2.1, speed: 1.5, haste: 2.7, warn: 0.68, tokens: 5, pack: 30 } },
  /** Cristales despiertos: metros por segundo a los que echan a quien se acerque. */
  ward: { push: 15 },
  patroller: { hp: 45, speed: 3.2, contactDamage: 10, /** Veces más deprisa cuando carga (solo en tierras fieras). */ charge: 2.1 },
  wolf: { hp: 68, speed: 10.5, circleSpeed: 4.5, aggroRange: 18, leashRange: 32, biteDamage: 12, contactDamage: 0, biteRange: 2.6, windup: 0.34, biteCooldown: 1.1, howlChance: 0.25, howlScale: 1.3 },
  shooter: { hp: 60, speed: 7, range: 26, keepDistance: 13, evadeRange: 7.5, fireRate: 1.5, telegraph: 0.45, projSpeed: 16, projDamage: 12, hopVel: 17, dodgeChance: 0.6 },
  // Bosque mágico (cifras de RE·IMAGE en metros)
  treant: { hp: 120, speed: 1.7, revealRange: 8.5, range: 21, throwCooldown: 2.2, berryDamage: 14, berryBounces: 3, contactDamage: 12 },
  spider: { hp: 35, range: 15, webCooldown: 3.2, eggCooldown: 2.2, webTime: 2, hideTime: 9, contactDamage: 10 },
  spiderling: { hp: 8, speed: 6.2, contactDamage: 5, max: 6, life: 25 },
  fairy: { hp: 1, range: 12.5, drain: 1.5, waveDamage: 10, waveCooldown: 1.6, dodgeChance: 0.15 },
  // Valle del castillo
  blackFairy: { hp: 1, range: 14, drain: 3.4, waveDamage: 14, waveCooldown: 1.2, dodgeChance: 0.4 },
  orc: { hp: 130, speed: 4.4, range: 20, leash: 34, axeRange: 2.3, axeDamage: 18, axeCooldown: 1, windup: 0.5, rockDamage: 14, rockCooldown: 2.8, callChance: 0.18, /** Carrera de lejos (solo en tierras fieras). */ rush: 1.55 },
  orcChief: { hp: 820, scale: 1.55, axeDamage: 20, leapDamage: 24, leapRadius: 4.8, leapCooldown: 6.5, leapRest: 1.3 },
  // Pantano
  goblin: { hp: 58, speed: 6.6, range: 14, leash: 32, reach: 2.1, damage: 12, windup: 0.42, cooldown: 1.1 },
  greenSlime: { hp: 48, smallHp: 16, hop: 7, jump: 13, every: 0.75, range: 12.5, damage: 9, smallDamage: 5 },
  bigSlime: { hp: 900, scale: 2.7, slam: 22, touch: 10, radius: 4.8, rest: 1.3, shed: 3 },
  /** Poseídos por la mirada del Ojo: cuántos hay según las salas vencidas, y en qué se notan. */
  possessed: { perArena: 0.06, max: 0.3, hpMult: 1.6, shardEvery: 3.4, shardRange: 13, shardSpeed: 9.5, shardDamage: 9, coins: 2 },
  bug: { hp: 24, range: 14, dive: 20, windup: 0.42, damage: 6, suck: 3, latch: 2.6, rest: 0.8, cooldown: 2.6 },
  // Asentamiento slime
  scrapbot: { hp: 46, range: 15, leash: 34, speed: 6.4, damage: 11, radius: 1.7, mark: 0.5, rest: 1.1, cooldown: 1.7, openMult: 1.8 },
  scrapBoss: { hp: 700, scale: 2.1, damage: 18, radius: 4, rest: 1.5, nova: 9, novaDamage: 9 },
  sparkgob: { hp: 44, range: 17, leash: 36, speed: 6.8, keep: 9, damage: 9, aim: 0.55, cooldown: 2, ballSpeed: 15, fuse: 1, blast: 2.7, blastDamage: 14, blastFoes: 26 },
  /** Mecha Goblin: cifras de RE·IMAGE en metros, con más vida porque aquí peleáis tres. */
  mecha: { hp: 2700, speed: 3.9, huntSpeed: 7.4, contactDamage: 12, pounceDamage: 22, pounceRadius: 5, sweepDamage: 20, sweepRange: 6.2, netSpeed: 16, missileDamage: 12, overloadDamage: 12, scanEvery: 7, adaptTime: 9, adaptTimeRage: 7, rebootTime: 3.2, rebootRage: 2.4, rebootMult: 2, antiMagic: 0.15, armor: 0.3, electricMult: 0.6, shockDamage: 10 },
  // Bosque espinoso
  bramble: { hp: 34, damage: 8, burn: 0.9, spread: 0.26, reach: 4.1, regrow: 14 },
  vinetreant: { hp: 110, speed: 1.5, reveal: 8.5, range: 12, reach: 10.5, speedOut: 46, damage: 14, windup: 0.72, cooldown: 2.4 },
  palegob: { hp: 40, range: 18, leash: 30, walk: 4, run: 8.4, keep: 10, flee: 6, aim: 0.42, cooldown: 1.6, damage: 9, speedOut: 18 },
  /** La bruja: cifras de RE·IMAGE en metros, con más vida porque aquí peleáis tres. */
  witch: { hp: 2500, height: 5.6, chain: 2.5, cageHits: 3, fallTime: 3.2, fallMult: 1.5, seedDamage: 8, maxBrambles: 5, fireSpeed: 14, fireDamage: 19, potionDamage: 22, potionRadius: 3, poisonDamage: 9, poisonRadius: 2.2, poisonTime: 5, thornDamage: 20, thornRadius: 1.8, thornWarn: 0.75, swoopSpeed: 20, swoopDamage: 24, allyThrust: 32, allyBlock: 1.4 },
  // Volcán
  volcano: { fireTaken: 0.55, waterTaken: 1.5 },
  lizard: { hp: 44, range: 14, leash: 32, keep: 3.4, speed: 6.4, jump: 10, every: 0.62, reach: 4.8, half: 0.42, windup: 0.42, flameTime: 0.6, damage: 11, choke: 1.7, chokeChance: 0.1, openMult: 1.5, cooldown: 1.8 },
  golem: { hp: 170, range: 13, leash: 24, speed: 1.7, aura: 2.1, auraDamage: 9, windup: 0.85, slamRadius: 3.1, damage: 18, rest: 1.2, cooldown: 2.4, fuse: 2, blast: 5, blastDamage: 26, blastFoes: 45 },
  hyena: { hp: 60, range: 16, leash: 34, speed: 8.6, reach: 2.5, windup: 0.32, damage: 12, cooldown: 1.2, dashWarn: 0.5, dashSpeed: 19, dashTime: 0.6, dashDamage: 17, dashCooldown: 4 },
  /** Gran Lagarto: cifras de RE·IMAGE en metros, con más vida porque aquí peleáis tres. */
  fatlizard: { hp: 2850, scale: 1.3, speed: 3.4, armor: 0.35, openMult: 1.5, rollSpeed: 18.5, rollDamage: 19, wall: 16.6, trailEvery: 2.4, trailRadius: 1.15, trailTime: 3.2, trailDamage: 9, dizzy: 2.6, inhale: 1, flameTime: 1.7, flameRange: 12, flameHalf: 0.36, flameDamage: 15, pant: 1.7, douseTime: 3.4, flopTime: 0.85, flopRadius: 5.2, flopDamage: 18, flopRest: 1, ringSpeed: 11, ringDamage: 12, ringRange: 16, rockRadius: 1.9, rockDamage: 14, tailWarn: 0.55, tailReach: 5.4, tailDamage: 15 },
  ember: { radius: 4.2, damage: 22, rest: 7 },
  thorns: { damage: 18, time: 3, radius: 1.9, dps: 14, cooldown: 0.6 },
  coil: { hits: 4, cycle: 4.4, live: 2.4, shock: 9 },
  bubble: { speed: 4.6, gap: 7.5 },
  slick: { run: 0.5, ride: 0.42 },
  // Claro de las hadas
  // Páramo rocoso
  armadillo: { hp: 52, range: 14, leash: 34, speed: 2.6, curl: 0.42, roll: 2.4, rollSpeed: 15.5, bounces: 3, damage: 14, armor: 0.25, dizzy: 1.5, cooldown: 1.5, /** Lanzado de un golpe. */ bowlSpeed: 24, bowlTime: 1.7, bowlDamage: 34 },
  troll: { hp: 185, range: 15, leash: 32, speed: 3.8, reach: 3, damage: 17, sweepWarn: 0.46, slamWarn: 0.7, slamRadius: 4, slamDamage: 20, cooldown: 1.4, regen: 6, regenDelay: 3 },
  eagle: { hp: 32, range: 20, leash: 42, high: 7, orbit: 7.5, speed: 10.5, warn: 0.48, dive: 1.1, damage: 13, cooldown: 2.4, down: 1.7 },
  /** Escorpión gigante: cifras de RE·IMAGE en metros, con más vida porque aquí peleáis tres. */
  scorpion: { hp: 3300, speed: 9.4, rageMult: 1.28, reach: 5, pinchWarn: 0.44, pinchDamage: 19, markTime: 0.98, markLock: 0.18, stingReach: 11.5, stingRadius: 1.35, stingDamage: 22, stuck: 1.5, openMult: 1.5, digSpeed: 10.6, tremble: 0.56, burstRadius: 4.9, burstDamage: 22, rest: 0.7, dazed: 1.5, venomDamage: 11, roam: 15.6 },
  moth: { hp: 30, range: 13, lightRange: 24, dive: 19, damage: 9, windup: 0.5, cooldown: 2.4, rest: 0.8 },
  moonMoth: { hp: 640, scale: 2.5, range: 60, lightRange: 60, dive: 23, damage: 16, gustDamage: 12, windup: 0.6, cooldown: 1.6, rest: 2.6 },
  fencer: { hp: 420, speed: 7.5, reach: 2.9, damage: 9, lungeDamage: 15, block: 0.5 },
  weaver: { hp: 520, scale: 1.9, slamDamage: 20, slamRadius: 5, slamCooldown: 5, downTime: 2.4, mark: 0.65, roam: 11 },
  // Puerto Salitre
  pirata: { hp: 64, range: 16, leash: 36, speed: 6.9, reach: 2.2, damage: 13, windup: 0.36, leapDamage: 15, leapRange: 9.5, cooldown: 0.85 },
  canonero: { hp: 120, range: 26, speed: 2.4, turn: 1.55, aim: 0.62, cooldown: 2.3, ballSpeed: 15, ballDamage: 17, blast: 2, backMult: 1.7 },
  pirana: { hp: 14, range: 15, leap: 8, swim: 6.4, gravity: 34, warn: 0.42, cooldown: 2, damage: 9 },
  bosun: { hp: 620, scale: 1.45 },
  tiburon: { hp: 1000, rageMult: 1.25, swim: 21, hunt: 13, bite: 16, leap: 6.4, contact: 15, anchor: 15, rifle: 13, shot: 27, aim: 0.85, reload: 0.46, warn: 0.75, charge: 22, chargeDamage: 20, stunned: 3.4, openMult: 1.8, window: 3, piranhaWarn: 0.8 },
  // Amuleto de las mareas: burbujas y buceo
  tides: { bubbles: 3, bubbleDamage: 5, bubbleSpeed: 15, bubbleRange: 11, trap: 1.5, again: 14, /** Hay que tener esta agua debajo para sumergirse. */ depth: 1.9 },
  dive: { speed: 6.6, fast: 9.6, accel: 22, dash: 19, turn: 9, volley: 0.34, bubble: 12 },
  /** La capitana Sunny como jefa. `roll`: probabilidad de esquivar un golpe; `openMult`: daño que recibe sin aire. */
  sunnyBoss: { hp: 2100, speed: 8.6, slash: 14, cross: 17, crossReach: 3.2, counter: 16, warn: 0.42, thrustWarn: 0.6, thrustTime: 0.36, thrustSpeed: 27, thrust: 21, shot: 9, shotSpeed: 19, cannon: 20, cannonSpeed: 16, cannonWarn: 0.95, bird: 11, birdSpeed: 14, birdEvery: 9, roll: 0.5, rollShots: 0.4, rollEvery: 1.8, tired: 2.1, openMult: 1.7, overboard: 8 },
  /** Titiritero: hilos de seda que atan, drenan y envuelven (cifras de RE·IMAGE en metros). */
  puppeteer: {
    reach: 4.2, damage1: 10, damage3: 14, duration1: 0.26, duration3: 0.3, comboWindow: 0.42, pullKnock: 5,
    chargeDelay: 0.3, chargeTime: 0.5, loomDist: 2.9, loomRadius: 2.9, loomTime: 3, loomSlow: 0.25, loomTick: 1,
    maxThreads: 3, maxTied: 5, threadTime: 6, /** Lo que frena cada hilo. */ threadSlow: 0.1, breakRange: 17.5, drainDamage: 2, drainHeal: 1, drainMax: 4, /** El drenaje no cura por encima de esta parte de la vida. */ drainCap: 0.75, drainBossMult: 0.5,
    cocoonTime: 8, feedHp: 12, feedMana: 2, burstRadius: 3.4, burstDamage: 8, burstThreads: 2,
    diveRange: 6.2, diveSpeed: 62, dive: 12, bounce: 20, spikeMult: 1.3, waveRadius: 2.6, wave: 10,
    /** Mantener la habilidad más que esto corta los hilos. */ holdTime: 0.35, pullCooldown: 1.5, pullSpeed: 26, pullStun: 0.7, cutCooldown: 3, cutPerThread: 8, /** Desde dónde alcanza un cerrojo. */ unbolt: 3.4,
    weave: 15, weaveRehit: 0.6, weaveGap: 1.1, weaveLife: 1.4, entry: 16, entryRadius: 4.6,
  },
  // Gran Teatro de Marionetas
  marioneta: { hp: 78, range: 14, lose: 26, slow: 2.6, jerk: 15, jerkTime: 0.24, windup: 0.34, reach: 2.9, damage: 13, starDamage: 19 },
  sombra: { hp: 105, range: 15, lose: 26, delay: 0.5, speed: 4.4, patience: 2.2, windup: 0.18, reach: 2.7, damage: 14, lunge: 21, lungeDamage: 16, bolt: 11, boltSpeed: 15 },
  mascara: { hp: 44, range: 15, lose: 26, speed: 6.2, keep: 7, every: 2.3, windup: 0.42, shot: 11, damage: 11, dodge: 0.4 },
  payaso: { hp: 72, trigger: 3.2, lose: 15, windup: 0.3, reach: 3.3, damage: 17, dizzy: 1.15, hop: 7.5, openMult: 1.5 },
  prima: { hp: 620, scale: 1.45 },
  titere: {
    hp: 2800, speed: 5, frenzy: 9.2, headAt: 0.6, openMult: 1.6, rest: 0.34, reach: 5.6,
    warn: 0.6, /** Cuánto antes del golpe brilla la garra. */ parryAt: 0.2, /** Salto atrás tras una cadena. */ hop: 0.45, slam: 26, /** Salto con las garras. */ leapWarn: 0.46, pounce: 25, leap: 28, crash: 0.55, downTime: 1.9, spinWarn: 0.62, spinTime: 0.86, spinReach: 5.2, spin: 25,
    // Duelo de paradas: las tuyas le rompen la postura; con las garras cruzadas para él
    poise: 3, poiseTime: 3, recoil: 0.62, press: 2.5, guardTime: 1.5, guardBreak: 22, breakTime: 1.6, riposteWarn: 0.36, riposte: 32, back: 18,
    headSpeed: 24, headRange: 16, head: 23, batted: 130, threadSpeed: 25, threadRange: 14, reel: 3.3, struggle: 10, struggleRage: 13, chomp: 38, staggerTime: 2.1,
    hang: 10.5, drop: 34, dropRadius: 4.7, sack: 16, rainEvery: 6.5, rainRage: 4.6,
  },
  // La casa de la bruja
  frasco: { hp: 22, range: 13, lose: 26, speed: 7.4, fuse: 0.62, radius: 3.4, damage: 17, batted: 46, poolRadius: 2.4, poolTime: 4.5, poolDamage: 8 },
  cepillo: { hp: 74, range: 15, lose: 28, walk: 4.6, windup: 0.55, speed: 21, time: 0.85, damage: 17, down: 1.7, openMult: 1.6 },
  gato: {
    hp: 2050, /** Rondando. */ walk: 4, chase: 10.6, sight: 21, speed: 5.4, fury: 7.4, openMult: 1.7, rest: 0.5, reach: 5.8, warn: 0.62, parryAt: 0.2, swat: 25, slam: 32, crouch: 0.58, leap: 26, leapTime: 0.5, leapMax: 13, pounce: 31, ring: 4.8, shock: 15,
    sweepWarn: 0.62, sweepTime: 0.55, sweepReach: 5.9, sweep: 18, biteWarn: 0.52, lunge: 25, bite: 33, ballSpeed: 16, ball: 15, eyes: 0.85, ambush: 0.52, crash: 2.4, poise: 3, poiseTime: 3, recoil: 0.6, yarn: { range: 7, every: 13, time: 2.3 },
  },
  /** Trastos del teatro: trampillas, focos y cuerdas. */
  theater: { trapClosed: 3.6, trapWarn: 0.8, trapOpen: 1.8, spotRange: 1.5, spotShake: 0.5, spotRadius: 1.3, spotDamage: 15, spotRespawn: 7, ropeRest: 2.5, ropeTime: 1.3 },
  /** Amuleto de los hilos. */ threads: { slow: 1.8, every: 2.6, radius: 6, pull: 9 },
  // Castillo del vampiro
  bat: { hp: 34, range: 11, swoopTime: 0.95, restTime: 1.5, screechDamage: 10, screechSpeed: 13, contactDamage: 9 },
  /** `sight`: media apertura de tu mirada (radianes); `form`: segundos que tarda en tomar forma a tu espalda; `escape`: cuánto te supera si huyes corriendo; `anger`: probabilidad de que embista al mirarlo. */
  ghost: { hp: 62, range: 12, lose: 24, sight: 1.25, form: 0.9, speed: 0.8, escape: 1.12, anger: 0.4, nerve: 1.8, dazed: 1.3, contact: 13, charge: 15, chargeDamage: 19 },
  armor: { hp: 190, speed: 3.7, range: 9.5, reach: 2.7, windup: 0.44, thrust: 18, slam: 26, slamRadius: 3, slamEvery: 4.2, charge: 0.55, air: 0.66, counter: 0.3, counterEvery: 2.6, riposte: 0.36, counterDamage: 14 },
  conde: { hp: 2500, speed: 5.4, warn: 0.56, reach: 4.1, slash: 17, thrustWarn: 0.6, thrustSpeed: 25, thrust: 23, air: 0.6, slam: 21, slamRadius: 3.6, counter: 18, moon: 13, handsTime: 7.5, handsEvery: 20, long: 1.25, short: 0.72, handWidth: 0.5, hand: 15, tired: 2.8, openMult: 1.6, echo: 0.85 },
  drops: { marioneta: [3, 6], sombra: [5, 9], mascara: [3, 6], payaso: [4, 7], titere: [110, 130], frasco: [2, 4], cepillo: [4, 7], gato: [110, 130], bat: [3, 5], ghost: [5, 9], armor: [9, 15], conde: [100, 120], sunny: [0, 0], weaver: [40, 40], patroller: [2, 4], wolf: [4, 7], shooter: [3, 6], treant: [6, 10], spider: [3, 6], spiderling: [0, 1], fairy: [2, 4], blackFairy: [4, 6], moth: [2, 4], goblin: [3, 6], greenSlime: [2, 4], bug: [2, 3], orc: [8, 14], scrapbot: [3, 6], sparkgob: [4, 7], mecha: [60, 70], vinetreant: [6, 10], palegob: [3, 6], witch: [70, 80], lizard: [3, 6], golem: [8, 13], hyena: [4, 7], fatlizard: [80, 90], armadillo: [4, 7], troll: [10, 16], eagle: [4, 7], scorpion: [80, 95], pirata: [4, 7], canonero: [7, 11], pirana: [2, 3], tiburon: [90, 110] } as Record<string, [number, number]>,
  camera: {
    distance: 6.6, height: 1.45, pitch: 0.2, fov: 58,
    follow: 1.5, recenter: 9, lockFollow: 5.5, manualHold: 1.6,
    sensitivity: 1, invertY: false, shake: 1,
    /** Al quedarse quieto un rato, la cámara da la vuelta para ver la animación de descanso. */ idle: true,
    // Combate: más lejos y desde más arriba, para ver a los que rodean
    combatDistance: 9.6, combatPitch: 0.46, combatSpread: 3.4, combatFollow: 2.4, combatIn: 2.6, combatOut: 0.9,
    hookFollow: 1.8,
  },
  render: { quality: 'alta' as 'baja' | 'media' | 'alta', auto: true, outline: 0.022 },
  /** Mapa de pantalla: fijo al norte, giratorio con la vista u oculto. */
  map: { mode: 'fijo' as 'no' | 'fijo' | 'gira' },
  audio: { volume: 0.8, muted: false, music: 0.55, sfx: 0.8, voice: 0.8 },
  debug: { godMode: false, infiniteMana: false, showHitboxes: false, showInfo: false },
};

export type Config = typeof CONFIG;
export const DEFAULTS: Config = structuredClone(CONFIG);

// Dos puntos de partida para comparar en el panel de ajustes.
export const PRESETS: Record<string, { label: string; values: Record<string, number> }> = {
  tres: { label: '3D recomendado', values: {} },
  original: {
    label: 'Cifras de RE·IMAGE',
    values: {
      'physics.gravity': 100, 'physics.maxFall': 46, 'player.runSpeed': 12.5, 'player.groundAccel': 133, 'player.airAccel': 92,
      'player.jumpVel': 31.7, 'player.doubleJumpVel': 29.2, 'highJump.minCharge': 1, 'highJump.maxCharge': 2,
      'highJump.minVel': 39.6, 'highJump.maxVel': 54, 'dash.speed': 37.5, 'pogo.bounceVel': 30, 'guard.skateSpeed': 27.5,
    },
  },
};

// Ajustes del panel: [ruta, nombre, mín, máx, paso].
export type Tunable = [string, string, number, number, number];
export const TUNABLES: { group: string; items: Tunable[] }[] = [
  { group: 'General', items: [['general.speed', 'Velocidad de la acción', 0.4, 1.3, 0.05]] },
  { group: 'Movimiento', items: [
    ['player.runSpeed', 'Correr (m/s)', 4, 18, 0.5], ['player.groundAccel', 'Aceleración en suelo', 20, 200, 5],
    ['player.airAccel', 'Aceleración en el aire', 5, 150, 5], ['player.turnRate', 'Rapidez al girar', 4, 40, 1],
    ['sprint.speedMult', 'Sprint (×)', 1, 2, 0.05],
  ] },
  { group: 'Salto', items: [
    ['physics.gravity', 'Gravedad', 20, 140, 2], ['player.jumpVel', 'Fuerza de salto', 8, 40, 0.5],
    ['player.doubleJumpVel', 'Doble salto', 8, 40, 0.5], ['player.jumpCut', 'Corte al soltar', 0.1, 1, 0.05],
    ['highJump.maxVel', 'Salto alto', 20, 60, 1], ['highJump.maxCharge', 'Carga del salto alto (s)', 0.5, 3, 0.1],
    ['pogo.bounceVel', 'Rebote (pogo)', 8, 40, 0.5],
  ] },
  { group: 'Dash', items: [
    ['dash.speed', 'Velocidad', 12, 60, 1], ['dash.duration', 'Duración (s)', 0.08, 0.4, 0.01],
    ['dash.cooldown', 'Espera (s)', 0, 1.5, 0.05], ['guard.skateSpeed', 'Patineta de escudo', 10, 40, 1],
    ['guard.skateTurn', 'Giro de la patineta', 0.5, 6, 0.1], ['ride.hoverSpeed', 'Levitación de la Maga', 10, 40, 1], ['ride.surfSpeed', 'Ola del Alquimista', 10, 40, 1], ['ride.assist', 'Monturas: esquivar solas', 0, 2, 0.1],
  ] },
  { group: 'Espada', items: [
    ['sword.range', 'Alcance (m)', 1, 5, 0.1], ['sword.duration1', 'Tajo 1 y 2 (s)', 0.12, 0.6, 0.01],
    ['sword.duration3', 'Giro (s)', 0.2, 0.8, 0.01], ['sword.lunge', 'Paso al atacar', 0, 16, 0.5],
    ['sword.magnetRange', 'Ayuda: distancia', 0, 8, 0.2], ['sword.magnetAngle', 'Ayuda: ángulo', 0, 180, 5],
    ['sword.hitstop', 'Pausa de impacto (s)', 0, 0.2, 0.01], ['sword.chargeTime', 'Carga (s)', 0.2, 2, 0.05],
  ] },
  { group: 'Maga', items: [
    ['mage.sparkDamage', 'Chispa: daño', 1, 40, 1], ['mage.castTime', 'Chispa: ritmo (s)', 0.1, 0.8, 0.02], ['mage.sparkSpeed', 'Chispa: velocidad', 8, 60, 1], ['mage.windBounce', 'Ráfaga: impulso', 10, 45, 1], ['fairies.fireRate', 'Hadas: cadencia (s)', 0.1, 1.5, 0.02],
  ] },
  { group: 'Artificiero', items: [
    ['artificer.whip1', 'Cadena: daño', 1, 40, 1], ['artificer.whipTime', 'Cadena: ritmo (s)', 0.15, 0.8, 0.02], ['artificer.hookRange', 'Gancho: alcance', 8, 40, 1], ['artificer.zipSpeed', 'Gancho: velocidad', 10, 80, 1],
    ['artificer.swingPump', 'Balanceo: impulso', 0, 80, 2], ['artificer.swingLift', 'Balanceo: salto', 5, 35, 1], ['artificer.rocketSpeed', 'Carrera cohete', 12, 45, 1], ['artificer.throwRange', 'Lanzar: alcance', 4, 30, 1],
  ] },
  { group: 'Alquimista', items: [
    ['alchemist.damage', 'Frasco: daño', 1, 40, 1], ['alchemist.castTime', 'Frasco: ritmo (s)', 0.1, 0.8, 0.02], ['alchemist.puddleDps', 'Ácido: daño por segundo', 0, 40, 1], ['alchemist.skinTime', 'Transmutación (s)', 1, 15, 0.5], ['alchemist.boost', 'Frasco inestable: impulso', 10, 45, 1],
  ] },
  { group: 'Slime Metálico', items: [
    ['metal.jab', 'Puñetazo: daño', 1, 40, 1], ['metal.jabRange', 'Puñetazo: alcance', 2, 8, 0.2], ['metal.zipSpeed', 'Impulso: velocidad', 15, 90, 1], ['metal.zipCooldown', 'Impulso: recarga (s)', 0, 4, 0.05], ['metal.orbDamage', 'Esfera Tesla: daño por rayo', 1, 40, 1], ['metal.orbCooldown', 'Esfera Tesla: recarga (s)', 0, 20, 0.5], ['metal.surfSpeed', 'Surf: velocidad', 10, 45, 1],
  ] },
  { group: 'Lobo-Dragón', items: [
    ['wolfdragon.claw1', 'Zarpazo: daño', 1, 40, 1], ['wolfdragon.time', 'Zarpazo: ritmo (s)', 0.12, 0.6, 0.01], ['wolfdragon.heat', 'Calor por golpe', 1, 60, 1], ['wolfdragon.furyTime', 'Furia ígnea (s)', 1, 20, 0.5], ['wolfdragon.flameDps', 'Lanzallamas: daño por segundo', 1, 100, 1], ['wolfdragon.pounceSpeed', 'Zarpada: velocidad', 8, 45, 1], ['wolfdragon.runSpeed', 'Carrera a cuatro patas', 10, 45, 1],
  ] },
  { group: 'Titiritero', items: [
    ['puppeteer.damage1', 'Seda: daño', 1, 40, 1], ['puppeteer.reach', 'Seda: alcance', 1.5, 9, 0.1], ['puppeteer.threadTime', 'Hilos: duración (s)', 1, 15, 0.5], ['puppeteer.threadSlow', 'Hilos: frenado por hilo', 0, 0.3, 0.01], ['puppeteer.drainDamage', 'Drenaje: daño por hilo', 0, 10, 0.5], ['puppeteer.drainCap', 'Drenaje: cura hasta (×vida)', 0.1, 1, 0.05], ['puppeteer.cocoonTime', 'Capullo: duración (s)', 1, 20, 0.5], ['puppeteer.feedHp', 'Capullo: vida al alimentarse', 0, 50, 1], ['puppeteer.loomTime', 'Telar: duración (s)', 0.5, 8, 0.25], ['puppeteer.pullCooldown', 'Tirón: recarga (s)', 0, 10, 0.1], ['puppeteer.cutPerThread', 'Corte: daño por hilo', 0, 40, 1],
  ] },
  { group: 'Gran Teatro', items: [
    ['marioneta.hp', 'Marioneta: vida', 5, 400, 1], ['sombra.hp', 'Actor sombra: vida', 5, 400, 1], ['sombra.delay', 'Actor sombra: retraso (s)', 0.1, 2, 0.05], ['mascara.dodge', 'Máscara: esquiva', 0, 1, 0.05], ['payaso.damage', 'Payaso: puñetazo', 1, 60, 1], ['titere.hp', 'Títere Gigante: vida', 300, 6000, 50], ['titere.slam', 'Títere Gigante: manotazo', 1, 60, 1], ['titere.struggle', 'Títere Gigante: pulsaciones para soltarse', 1, 30, 1], ['frasco.damage', 'Frasco: estallido', 1, 60, 1], ['cepillo.hp', 'Cepillo: vida', 5, 400, 1], ['gato.hp', 'Gato: vida', 300, 6000, 50], ['gato.swat', 'Gato: zarpazo', 1, 60, 1], ['gato.chase', 'Gato: carrera al rondar', 2, 20, 0.2], ['gato.sight', 'Gato: hasta dónde ve', 5, 60, 1], ['theater.trapClosed', 'Trampillas: tiempo cerradas (s)', 0.5, 10, 0.1],
  ] },
  { group: 'Relojero', items: [
    ['clockmaker.damage1', 'Llave: daño', 1, 40, 1], ['clockmaker.duration1', 'Llave: ritmo (s)', 0.12, 0.6, 0.01], ['clockmaker.echo', 'Eco: parte del golpe', 0, 2, 0.05], ['clockmaker.echoDelay', 'Eco: retraso (s)', 0.05, 1.5, 0.05], ['clockmaker.bubbleRadius', 'Burbuja: radio', 1.5, 9, 0.1], ['clockmaker.bubbleTime', 'Burbuja: duración (s)', 0.5, 9, 0.1], ['clockmaker.markTime', 'Marca: segundos para volver', 1, 12, 0.5], ['clockmaker.gearSpeed', 'Engranaje: velocidad', 10, 45, 1],
  ] },
  { group: 'Castillo del vampiro', items: [
    ['bat.hp', 'Murciélago: vida', 5, 200, 1], ['ghost.hp', 'Fantasma: vida', 5, 300, 1], ['ghost.anger', 'Fantasma: se enfada al mirarlo', 0, 1, 0.05], ['ghost.nerve', 'Fantasma: cuánto aguanta la mirada (s)', 0.5, 6, 0.1], ['armor.hp', 'Armadura: vida', 20, 600, 5], ['armor.counter', 'Armadura: devuelve el golpe', 0, 1, 0.05], ['conde.hp', 'Conde: vida', 300, 6000, 50], ['conde.slash', 'Conde: daño del tajo', 1, 60, 1], ['conde.long', 'Conde: velocidad de las agujas', 0.3, 3, 0.05],
  ] },
  { group: 'Sunny', items: [
    ['sunny.damage1', 'Espada: daño', 1, 40, 1], ['sunny.duration1', 'Espada: ritmo (s)', 0.12, 0.6, 0.01], ['sunny.shotDamage', 'Carabina: daño', 1, 40, 1], ['sunny.shotTime', 'Carabina: ritmo (s)', 0.1, 0.8, 0.02], ['sunny.cannonDamage', 'Cañón de mano: daño', 5, 120, 1], ['sunny.cannonTime', 'Cañón de mano: carga (s)', 0.2, 2, 0.05], ['sunny.parrotDamage', 'Loro: daño', 1, 40, 1], ['sunny.waveSpeed', 'Ola: velocidad', 10, 45, 1],
  ] },
  { group: 'Equipo y amuletos', items: [['swap.cooldown', 'Espera del relevo (s)', 0, 10, 0.5], ['amulets.glideFall', 'Planeo: caída (m/s)', 1, 10, 0.2]] },
  { group: 'Cámara', items: [
    ['camera.distance', 'Distancia', 3, 14, 0.2], ['camera.height', 'Altura', 0.5, 3, 0.05], ['camera.pitch', 'Inclinación', -0.1, 0.9, 0.02],
    ['camera.fov', 'Campo de visión', 40, 90, 1], ['camera.follow', 'Giro automático', 0, 5, 0.1],
    ['camera.combatDistance', 'Combate: distancia', 4, 18, 0.2], ['camera.combatPitch', 'Combate: inclinación', 0, 1.1, 0.02], ['camera.combatFollow', 'Combate: giro automático', 0, 8, 0.2],
    ['camera.lockFollow', 'Giro al fijar', 1, 14, 0.5], ['camera.sensitivity', 'Sensibilidad manual', 0.2, 3, 0.1], ['camera.shake', 'Temblor', 0, 2, 0.1],
  ] },
  { group: 'Modo apuntado', items: [['lock.engageRange', 'Distancia al atacar', 4, 24, 1], ['lock.engageTime', 'Dura sin atacar (s)', 1, 15, 0.5], ['lock.dwellTime', 'Esperar junto a uno (s)', 1, 12, 0.5], ['lock.dwellRange', 'Distancia al esperar', 2, 15, 0.5]] },
  { group: 'Enemigos', items: [
    ['wolf.speed', 'Lobo: velocidad', 3, 18, 0.5], ['wolf.windup', 'Lobo: aviso (s)', 0.1, 1, 0.02], ['wolf.biteDamage', 'Lobo: daño', 0, 50, 1],
    ['shooter.fireRate', 'Tirador: cadencia (s)', 0.4, 4, 0.1], ['shooter.projSpeed', 'Tirador: proyectil', 5, 40, 1],
    ['treant.throwCooldown', 'Treant: cadencia (s)', 0.6, 5, 0.1], ['spider.webTime', 'Araña: enredo (s)', 0, 5, 0.1], ['fairy.drain', 'Hada: maná por segundo', 0, 5, 0.1],
    ['orc.axeDamage', 'Orco: hacha', 0, 50, 1], ['orcChief.hp', 'Caudillo: vida', 100, 2000, 20], ['weaver.hp', 'Tejedora: vida', 100, 2000, 20], ['moonMoth.hp', 'Polilla lunar: vida', 100, 2000, 20], ['bigSlime.hp', 'Gran Slime: vida', 100, 2000, 20], ['mecha.hp', 'Mecha Goblin: vida', 200, 4000, 50], ['witch.hp', 'Bruja: vida', 200, 4000, 50], ['scrapBoss.hp', 'Chatarrón: vida', 100, 2000, 20], ['fatlizard.hp', 'Gran Lagarto: vida', 200, 4000, 50], ['tiburon.hp', 'Domatiburones: vida', 200, 5000, 50], ['pirata.hp', 'Pirata: vida', 10, 300, 2], ['canonero.hp', 'Cañonero: vida', 20, 500, 5], ['scorpion.hp', 'Escorpión: vida', 200, 4000, 50], ['troll.hp', 'Troll: vida', 20, 600, 5], ['troll.regen', 'Troll: vida que recupera por segundo', 0, 30, 1], ['armadillo.bowlSpeed', 'Armadillo lanzado: velocidad', 8, 45, 1], ['fencer.hp', 'Esgrimista: vida', 100, 1500, 20],
    ['enemies.attackTokens', 'Atacan a la vez', 1, 6, 1], ['enemies.shotSpeed', 'Proyectiles enemigos: velocidad', 0.5, 2.5, 0.05], ['fierce.sight', 'Todos: hasta dónde te ven', 0.5, 2.5, 0.05], ['fierce.speed', 'Todos: carrera', 0.5, 2, 0.05], ['fierce.haste', 'Todos: prisa por atacar', 0.5, 3, 0.05], ['fierce.warn', 'Todos: aviso antes del golpe', 0.5, 1.5, 0.05], ['fierce.tokens', 'Todos: atacan a la vez', 1, 6, 1], ['fierce.pack', 'Todos: se avisan entre ellos (m)', 0, 40, 1], ['mind.dodge', 'Esquivan tus golpes', 0, 1, 0.02], ['mind.shots', 'Esquivan tus disparos', 0, 1, 0.02], ['mind.flank', 'Ganas de rodearte', 0, 8, 0.2], ['mind.lead', 'Adelantan el disparo', 0, 1, 0.05], ['valleyFierce.sight', 'Valle: hasta dónde te ven', 0.5, 2.5, 0.05], ['valleyFierce.speed', 'Valle: carrera', 0.5, 2, 0.05], ['valleyFierce.haste', 'Valle: prisa por atacar', 0.5, 3, 0.05], ['valleyFierce.warn', 'Valle: aviso antes del golpe', 0.5, 1.5, 0.05], ['valleyFierce.tokens', 'Valle: atacan a la vez', 1, 6, 1], ['valleyFierce.pack', 'Valle: se avisan entre ellos (m)', 0, 40, 1], ['enemies.respawnDelay', 'Reaparecen (s)', 2, 90, 1],
  ] },
];

type Tree = Record<string, Record<string, unknown>>;
export function getPath(path: string, from: unknown = CONFIG): number {
  const [a, b] = path.split('.');
  return (from as Tree)[a][b] as number;
}
export function setPath(path: string, value: number): void {
  const [a, b] = path.split('.');
  (CONFIG as unknown as Tree)[a][b] = value;
  // Los dos primeros tajos comparten deslizador.
  if (path === 'sword.duration1') CONFIG.sword.duration2 = value;
}
export function applyPreset(id: string): void {
  for (const g of TUNABLES) for (const [p] of g.items) if (!p.startsWith('camera.')) setPath(p, getPath(p, DEFAULTS));
  for (const [p, v] of Object.entries(PRESETS.original.values)) setPath(p, id === 'original' ? v : getPath(p, DEFAULTS));
}
// Lo que se aparta de los valores por defecto (para guardarlo).
export function overrides(): Record<string, number> {
  const out: Record<string, number> = {};
  const paths = new Set([...TUNABLES.flatMap((g) => g.items.map((i) => i[0])), ...Object.keys(PRESETS.original.values)]);
  for (const p of paths) if (getPath(p) !== getPath(p, DEFAULTS)) out[p] = getPath(p);
  return out;
}
