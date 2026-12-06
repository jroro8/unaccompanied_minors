// ============================================================
// THE STORY — edit this file to add inside jokes, people,
// places, and new scenes. The game plays SCRIPT top to bottom.
//
// Step types:
//   {t:'card',  title, sub, lines:[...]}           story text
//   {t:'enc',   e:{who, spr, bg, lines, choices}}  encounter
//   {t:'stage', id:'airport'|'aisle'|'weevil'}     action level
//
// Choice kinds:
//   k:'C' = JD CONFRONTS    k:'R' = JENNIFER RETRACTS
//   k:'T' = trivia (set ok:true on correct answers)
//   heart:1 gives a heart back, pts:n gives points
// ============================================================

const STAGES = {
  airport: {
    name: 'STAGE 1: INDIANAPOLIS INTL',
    len: 2600,
    goal: 'TOSS QUARTERS INTO PAYPHONES TO CALL HOME. GRAB YOUR SHOT RECORDS. DODGE MAMA JULIE.',
    ammo: 'quarter', target: 'phone', targetMsg: 'COLLECT CALL!',
    hazards: ['suitcase', 'biz', 'puddle', 'momskate'],
    pickups: ['vaxcard', 'brad', 'lollipop'],
    bg: 'airport'
  },
  aisle: {
    name: 'STAGE 2: THE AISLE',
    len: 2800,
    goal: 'SERVE PEANUTS TO EVERY RAISED HAND. DODGE FEET, THE FLIGHT ATTENDANT, AND THE DRINK CART.',
    ammo: 'peanut', target: 'hand', targetMsg: 'PEANUTS SERVED!', missMsg: 'LOOKS LIKE YOU LOST YOUR NUTS THERE!',
    hazards: ['foot', 'cart', 'attendant', 'foot'],
    pickups: ['derek', 'wings'],
    bg: 'aisle'
  },
  dfw: {
    name: 'STAGE 3: THE DFW LAYOVER',
    len: 3000,
    goal: 'HOURS TO KILL. ZERO GROWN-UPS. CALL MOM COLLECT FROM EVERY PAYPHONE AND MAKE YOUR CONNECTION.',
    ammo: 'quarter', target: 'phone', targetMsg: 'COLLECT CALL TO INDY!',
    hazards: ['suitcase', 'biz', 'cart', 'attendant'],
    pickups: ['wings', 'derek', 'brad'],
    bg: 'dfw'
  },
  weevil: {
    name: 'STAGE 4: THE BOLL WEEVIL',
    len: 2800,
    goal: 'FEED QUARTERS TO THE BROKEN ARCADE GAMES. DODGE POOL BALLS, ANTS, AND SCHOONERS OF BUD. FIND DAD.',
    ammo: 'quarter', target: 'arcade', targetMsg: 'IT ATE YOUR QUARTER!',
    hazards: ['ball', 'ants', 'schooner', 'ball'],
    pickups: ['chips', 'brad', 'derek'],
    bg: 'weevil'
  },
  kitchen: {
    name: 'STAGE 5: THE ANT WAR',
    len: 3000,
    goal: 'SPRAY EVERY ANT HILL ALONG THE BASEBOARDS. DODGE THE ANT ARMY. DO NOT GET IN DAD\'S WAY.',
    ammo: 'spray', target: 'anthill', targetMsg: 'ANT HILL SPRAYED!',
    hazards: ['ants', 'ants', 'dadwalk', 'ants'],
    pickups: ['brad', 'derek'],
    pickMsgs: { brad: 'BRAD BRINGS BACKUP SPRAY! +1 HEART', derek: 'DEREK STOMPS ANTS TO THE MISFITS! PUNK MODE!' },
    bg: 'kitchen'
  },
  punk: {
    name: 'STAGE 8: NIGHT OUT WITH DEREK',
    len: 3200,
    goal: 'STAPLE SHOW FLYERS TO EVERY TELEPHONE POLE. DODGE SKATERS, THE MOSH PIT, AND SECURITY.',
    ammo: 'flyer', target: 'pole', targetMsg: 'FLYER POSTED!',
    hazards: ['skater', 'mosh', 'guard', 'skater'],
    pickups: ['derek', 'brad', 'derek'],
    pickMsgs: { brad: 'BRAD COVERS FOR YOU! +1 HEART', derek: 'DEREK STARTS A SING-ALONG! PUNK MODE!' },
    bg: 'street'
  }
};

// What each pickup does
const PICKUPS = {
  vaxcard:  { msg: 'FOUND YOUR SHOT RECORDS! +200', pts: 200 },
  lollipop: { msg: 'FREE NURSE LOLLIPOP! +200', pts: 200 },
  wings:  { msg: 'PILOT WINGS PIN! +500', pts: 500 },
  brad:   { msg: 'BRAD BRINGS YOU A BAND-AID! +1 HEART', heart: 1 },
  derek:  { msg: 'DEREK CRANKS THE MISFITS! PUNK MODE!', punk: 300 },
  chips:  { msg: 'FREE CHIPS! +1 HEART', heart: 1 }
};

const SCRIPT = [
  { t: 'title' },

  { t: 'card', title: 'INDIANAPOLIS', sub: 'SOMETIME IN THE 1990S', lines: [
    'Two kids. Two flights. Zero adults.',
    'JD (blond flat top, 100% attitude) and JENNIFER (scrunchie, 100% apologies) are flying UNACCOMPANIED from Indianapolis to Dad in San Diego.',
    'Jennifer speaks ONLY in Dave Matthews Band song titles. Nobody knows why.',
    'Mom booked it herself. It has a layover in Dallas. A LONG layover.',
    'What could possibly go wrong?'
  ]},

  { t: 'enc', e: {
    who: 'MAMA JULIE', spr: 'mom', bg: '#3c3c9c',
    lines: [
      'MOM rolls up to the curb on roller skates with a cold one in each hand.',
      '"Bye babies! Tell your father I said NOTHING. I gotta get back - I\'m making forty pounds of chili for the VFW!"',
      'Wait. Weren\'t we supposed to get our shots before the trip? All of our vaccination appointments?',
      '"...The WHAT?"'
    ],
    choices: [
      { k: 'C', l: 'JD: "MOM. YOU FORGOT ALL OUR SHOTS. AGAIN."', pts: 300,
        res: 'Mama Julie gasps, cracks a third beer, and skates off into traffic yelling "HALF BREED!" Nobody knows why. +300' },
      { k: 'R', l: 'JEN: "\'What Would You Say\'... it\'s fine! We hate needles anyway!"', heart: 1,
        res: 'Mom gives you a big hug that smells like chili. +1 HEART. JD rolls his eyes so hard his flat top tilts.' }
    ]
  }},

  { t: 'stage', id: 'airport' },

  { t: 'card', title: 'NOW BOARDING', sub: 'IND -> DFW', lines: [
    'You made it to the gate! The flight attendant pins plastic wings on you and hangs an UNACCOMPANIED MINOR pouch around your neck.',
    'You are seated in row 13. Directly behind 12C.',
    'The man in 12C turns around.'
  ]},

  { t: 'enc', e: {
    who: 'MAN IN 12C', spr: 'faceA', spr2: 'faceB', bg: '#0000a8',
    lines: [
      'He has a wild look in his eyes. He turns away. He turns back.',
      'He is... a different guy now? Same guy? Different face??',
      'He leans over the seat and whispers a line from Face/Off.',
      'EXPERT BONUS! WHO SAYS: "You can\'t tell Lazarro, and you can\'t tell your wife."'
    ],
    choices: [
      { k: 'T', l: 'HOLLIS MILLER', ok: true, pts: 1000, res: 'CORRECT! +1000. Deep cover. Nobody can know. Not even 12C.' },
      { k: 'T', l: 'TITO BIONDI', res: 'Nope. Tito is loyal, but that\'s not his line.' },
      { k: 'T', l: 'DR. MALCOLM WALSH', res: 'Nope. The surgeon has other things on his mind. Like faces.' },
      { k: 'T', l: 'EVE ARCHER', res: 'Nope. She is the wife they can\'t tell.' }
    ]
  }},

  { t: 'enc', e: {
    who: 'MAN IN 12C', spr: 'faceB', spr2: 'faceA', bg: '#0000a8',
    lines: [
      'He swaps again. JD squints at him. "Who even ARE you, dude?"',
      'EXPERT BONUS! Where do they send Archer once he has Castor\'s face?'
    ],
    choices: [
      { k: 'T', l: 'EREWHON PRISON', ok: true, pts: 1000, res: 'CORRECT! +1000. "Nowhere," backwards. Magnetic boots not included.' },
      { k: 'T', l: 'PELICAN BAY', res: 'Nope. Real prison, wrong movie.' },
      { k: 'T', l: 'LERNER AIRFIELD', res: 'Nope - that\'s a different Cage movie. Wrong plane, too.' },
      { k: 'T', l: 'THE ROCK', res: 'Nope - also a different Cage movie. He gets around.' }
    ]
  }},

  { t: 'stage', id: 'aisle' },

  { t: 'card', title: 'DALLAS / FORT WORTH', sub: 'THE LAYOVER', lines: [
    'You land at DFW. Your connecting flight to San Diego leaves in... a very long time.',
    'The airline lady who was supposed to watch you is on her break. Forever.',
    'Somewhere in the terminal, a man yells "FLIGHT DELAYED!" Nobody knows which flight. Everyone panics anyway.',
    'You have a pocket full of quarters, a row of payphones, and no supervision.'
  ]},

  { t: 'dial', name: 'STAGE 3: PAYPHONE PRANK', banner: '1-800-ABCDEFG',
    intro: 'YOU HAVE SEEN THE COMMERCIAL A THOUSAND TIMES. DIAL 1-800-ABCDEFG FROM THE PAYPHONE. LETTERS ARE NUMBERS! FINISH BEFORE THE AIRLINE LADY GETS BACK.',
    rounds: [
      { number: '1-800-ABCDEFG', time: 30, res: '"Hooked on Phonics, how can I help you?" JD hangs up. He has never laughed harder in his life.' },
      { number: '1-800-ABCDEFG', time: 20, res: 'The operator asks if your parents are around. You explain they are in two different states. She sighs.' },
      { number: '1-800-ABCDEFG', time: 14, res: '"You kids AGAIN?" She puts you on hold. The hold music is incredible. You stay on for 40 minutes.' }
    ] },

  { t: 'enc', e: {
    who: 'THE LAST PACK OF SPREE', spr: 'spree', bg: '#3c3c9c',
    lines: [
      'With her last leftover quarter, Jennifer buys the LAST pack of Spree in the vending machine.',
      'She opens it. Slowly. JD stares at her. The flat top quivers.'
    ],
    choices: [
      { k: 'C', l: 'JD: "Give me a Spree, bitch."', pts: 300,
        res: 'Jennifer hands over exactly ONE Spree. It\'s a green one. Nobody wants the green one. +300' },
      { k: 'R', l: 'JEN: "\'Too Much\'! Okay! Okay! Take them all! Sorry!"', heart: 1,
        res: 'JD eats the entire pack in one handful and does not say thank you. +1 HEART' }
    ]
  }},

  { t: 'card', title: 'NOW BOARDING', sub: 'DFW -> SAN', lines: [
    'You made your connection! Barely. Your UM pouch is sticky now.',
    'Someone yelled "FLIGHT DELAYED!" four more times on the way to the gate. It was never delayed.',
    'You sink into row 13 for the last leg.',
    'The man in 12C turns around.'
  ]},

  { t: 'enc', e: {
    who: 'MAN IN 12C (AGAIN)', spr: 'conair', bg: '#0000a8',
    lines: [
      'Second flight. Somehow, 12C is on this one too. Now he has long hair, a white tank top, and a stuffed bunny.',
      'He says he just wants to get home to his little girl.',
      'EXPERT BONUS! What is the name of the prison plane in Con Air?'
    ],
    choices: [
      { k: 'T', l: 'THE JAILBIRD', ok: true, pts: 1000, res: 'CORRECT! +1000. He gently puts the bunny back in the box.' },
      { k: 'T', l: 'THE BIRDCAGE', res: 'Nope. That\'s a Robin Williams movie.' },
      { k: 'T', l: 'THE CON BIRD', res: 'Nope. Close, but Cyrus is disappointed in you.' },
      { k: 'T', l: 'FREEDOM ONE', res: 'Nope. Sounds right, isn\'t.' }
    ]
  }},

  { t: 'card', title: 'SAN DIEGO, CA', sub: 'WHEELS DOWN', lines: [
    'You land at Lindbergh Field. Nobody is at the gate.',
    'Nobody is at baggage claim.',
    'Last known location of Dad: THE BOLL WEEVIL.'
  ]},

  { t: 'pinball', name: 'STAGE 4: BROWN SUGAR FI' },

  { t: 'enc', e: {
    who: 'MAN AT THE BAR', spr: 'bearsuit', bg: '#2c1c0c',
    lines: [
      'A man at the bar is wearing a full bear suit. He is swatting at bees nobody else can see.',
      'He keeps shouting about bees. Very specifically: NOT the bees.',
      'EXPERT BONUS! What is the name of his character in The Wicker Man (2006)?'
    ],
    choices: [
      { k: 'T', l: 'EDWARD MALUS', ok: true, pts: 1000, res: 'CORRECT! +1000. He nods, then screams at a bee.' },
      { k: 'T', l: 'SERGEANT HOWIE', res: 'Nope - that\'s the 1973 original. Close, though!' },
      { k: 'T', l: 'EDWARD WOODWARD', res: 'Nope - that\'s the ACTOR from the 1973 original. Sneaky.' },
      { k: 'T', l: 'LORD SUMMERISLE', res: 'Nope. In 2006 it\'s SISTER Summersisle anyway.' }
    ]
  }},

  { t: 'enc', e: {
    who: 'DAD (JIM)', spr: 'dad', bg: '#1c1c1c',
    lines: [
      'In the back room, a car club meeting is in full swing. Fourteen guys. One folding table. Zero cars inside.',
      'Past the pool tables, the broken arcade games, and the car club, a VERY tall shadow rises from a barstool.',
      'It\'s DAD. A schooner of Bud in one hand. A can of ant spray in the other.',
      '"Oh. You made it. I guess I\'ll just... keep waiting here. Like I always do."',
      'He sprays an ant. "There\'s a thing in the back called FRIENDS. Don\'t touch it."'
    ],
    choices: [
      { k: 'C', l: 'JD: "Dad. WE waited at the gate for an HOUR."', pts: 500,
        res: 'Dad takes a long, slow sip of Bud. "Hm." It is the most emotion he has shown since 1987. +500' },
      { k: 'R', l: 'JEN: "\'Crash Into Me\', Dad! Sorry we\'re here!"', heart: 1,
        res: 'Dad pats your head like an ant he has decided to spare. +1 HEART' }
    ]
  }},

  { t: 'card', title: 'DAD\'S HOUSE', sub: '3:30 PM', lines: [
    'Dad\'s house is big. It is beautiful. It is made almost entirely of windows. Very different from Mom\'s.',
    'Something is moving across the kitchen floor in a long black line.',
    'Dad hands you a can of ant spray without a word. Bedtime is at 4:45 PM. There is no time to waste.'
  ]},

  { t: 'stage', id: 'kitchen' },

  { t: 'enc', e: {
    who: 'DAD (JIM)', spr: 'dad', bg: '#5c2c08',
    lines: [
      'Dad surveys the battlefield. He nudges one surviving ant with his toe.',
      '"Well. You missed one. But I guess that\'s... fine."',
      'He walks away. He turns back. "Good job," he almost says.'
    ],
    choices: [
      { k: 'C', l: 'JD: "We got like TWO HUNDRED ants, Dad."', pts: 500,
        res: 'A very long pause. "Two hundred and ONE would have been nice." He falls asleep in his recliner with NASCAR on. +500' },
      { k: 'R', l: 'JEN: "\'Ants Marching\'! Sorry! We\'ll get that last one!"', heart: 1,
        res: 'You get it. Dad nods once. It is the proudest you have ever seen him. +1 HEART' }
    ]
  }},

  { t: 'card', title: 'THE PARK', sub: 'SATURDAY MORNING', lines: [
    'Dad drives everyone to the park with a bag of PVC pipe and zero instructions.',
    'Forty-five minutes of silent assembly later: a field goal. Mostly.',
    'Brad holds. Derek heckles. Dad watches from a lawn chair with his arms crossed.'
  ]},

  { t: 'kick', name: 'STAGE 6: THE PVC FIELD GOAL', dists: [20, 30, 35, 40, 50] },

  { t: 'enc', e: {
    who: 'A WASP?!', spr: 'wasp', bg: '#58d854',
    lines: [
      'Mid-celebration, Jennifer freezes. She is CERTAIN a wasp is crawling up her leg.',
      'She shrieks Dave Matthews Band song titles at full volume: "\'CRUSH\'! \'TOO MUCH\'! \'CRASH INTO ME\'!"',
      'Derek is crying laughing. Brad is already sketching. Dad does not look up from his lawn chair.'
    ],
    choices: [
      { k: 'C', l: 'JD: "Jen. It\'s a BLADE OF GRASS."', pts: 300,
        res: 'It was a blade of grass. To this day, Jennifer maintains it was a wasp. +300' },
      { k: 'R', l: 'JEN: "\'Don\'t Drink the Water\'!!! Sorry! It was DEFINITELY a wasp!"', heart: 1,
        res: 'There was no wasp. Brad\'s sketch, "Jennifer vs. The Wasp That Wasn\'t," hangs in Dad\'s hallway for years. +1 HEART' }
    ]
  }},

  { t: 'enc', e: {
    who: 'DAD (JIM)', spr: 'dad', bg: '#00a800',
    lines: [
      'Dad folds up his lawn chair with great ceremony.',
      '"Brad could hit it from fifty when he was your age. Just saying."'
    ],
    choices: [
      { k: 'C', l: 'JD: "Dad. Brad is standing RIGHT THERE."', pts: 300,
        res: 'Brad gives a tiny wave. Dad looks at the PVC goal like it betrayed him. +300' },
      { k: 'R', l: 'JEN: "\'Two Step\'! Sorry, Dad! We\'ll practice!"', heart: 1,
        res: 'Dad nods and leaves the PVC field goal up "for practice." It stays there for eleven years. +1 HEART' }
    ]
  }},

  { t: 'card', title: 'DAD\'S JACUZZI', sub: 'SATURDAY AFTERNOON', lines: [
    'Back at the house of many windows, Dad\'s rolling pin is at the bottom of the jacuzzi.',
    'The one he uses to flatten chicken cutlets for his chicken cordon bleu. Dinner is in jeopardy.',
    'Nobody knows how they got there. Dad will not discuss it.',
    'The jacuzzi is... a LOT deeper than it looks. JD takes a big breath.',
    'Jennifer, from the edge, very seriously: "\'Don\'t Drink the Water\'."'
  ]},

  { t: 'dive', name: 'STAGE 7: THE JACUZZI', item: 'DAD\'S ROLLING PIN', spr: 'rollingpin' },

  { t: 'card', title: 'DAD\'S JACUZZI', sub: 'MISSION ACCOMPLISHED', lines: [
    'JD surfaces, gasping, rolling pin held high like a trophy.',
    'Dad takes them without looking up. "That\'s been down there since Tuesday. The cutlets have been... thick."'
  ]},

  { t: 'card', title: 'SAN DIEGO', sub: 'SATURDAY NIGHT', lines: [
    'Dad has been asleep since 4:45 PM. Like always.',
    'A pebble hits one of the many, many windows. Then another.',
    'It\'s DEREK. Red bandana. Leather jacket. Big trouble-making grin.'
  ]},

  { t: 'enc', e: {
    who: 'DEREK', spr: 'derek', bg: '#1c1c1c',
    lines: [
      'Derek has a boombox on his shoulder, blasting the Misfits at a very irresponsible volume.',
      '"All-ages show downtown. Dad will never know. Probably."'
    ],
    choices: [
      { k: 'C', l: 'JD: "Let\'s GO."', pts: 300,
        res: 'JD is out the window before Derek finishes the sentence. Flat top fully at attention. +300' },
      { k: 'R', l: 'JEN: "\'Where Are You Going\'?! Does Dad know?"', heart: 1,
        res: 'Derek laughs so hard he has to sit down on the lawn. He gives you his spare bandana anyway. +1 HEART' }
    ]
  }},

  { t: 'dial', name: 'BONUS STAGE: THE ALARM', theme: 'alarm', banner: 'ENTER THE CODE', hintBanner: 'DEREK\'S SIGN: 4181', label: 'ALARM PANEL',
    intro: 'DAD\'S HOUSE HAS A SECURITY SYSTEM. AND A LOT OF WINDOWS. DEREK IS WAITING OUTSIDE. YOU KNOW THE CODE... RIGHT? PUNCH IT IN BEFORE THE SIREN WAKES DAD.',
    okTitle: 'SYSTEM DISARMED!', caught: 'THE SIREN GOES OFF! DAD SITS UP, SAYS "HM," AND GOES BACK TO SLEEP. -1 HEART.',
    doneTitle: 'YOU\'RE OUT!', doneText: 'THE DOOR CLICKS SHUT BEHIND YOU. DEREK IS ALREADY ON THE CURB.',
    rounds: [
      { number: '4181', time: 20, res: 'BEEP BEEP. Dad snores. NASCAR does another lap. You slip out the front door.' }
    ] },

  { t: 'stage', id: 'punk' },

  { t: 'enc', e: {
    who: 'BRAD', spr: 'brad', bg: '#0000a8',
    lines: [
      'Headlights. A car pulls up to the curb outside the show.',
      'It\'s BRAD. Older. Handsome. Wholesome. Sketchbook on the dashboard.',
      '"Get in. Dad woke up and he is VERY quietly upset. But first we eat."'
    ],
    choices: [
      { k: 'C', l: 'JD: "Derek said it was FINE."', pts: 300,
        res: 'Derek, from the sidewalk: "I did NOT say that." Brad sketches all of you at every red light on the way home. +300' },
      { k: 'R', l: 'JEN: "\'Satellite\'! Sorry, Brad! Thank you, Brad!"', heart: 1,
        res: 'Brad says it\'s okay. He says he knows a place. +1 HEART' }
    ]
  }},

  { t: 'enc', e: {
    who: 'HOSTESS', spr: 'hostess', bg: '#00a800',
    lines: [
      'TIERRA SANTA MEXICAN CAFE. Brad holds the door. Derek is still humming the Misfits.',
      'The hostess grabs four menus and gives you a look. "It is VERY late, mijos. Does your dad know you are here?"'
    ],
    choices: [
      { k: 'C', l: 'JD: "Nope. We just got back from a punk show."', pts: 300,
        res: 'She laughs, shakes her head, and gives you the big booth anyway. Derek tips her in show flyers. +300' },
      { k: 'R', l: 'JEN: "\'Typical Situation\'! Sorry! Can we just have chips?"', heart: 1,
        res: 'Chips, salsa, and four Shirley Temples on the house. Best night ever. +1 HEART' }
    ]
  }},

  { t: 'enc', e: {
    who: 'MAN IN THE NEXT BOOTH', spr: 'treasure', bg: '#00a800',
    lines: [
      'Somehow, the man from seat 12C is in the next booth. He has a rolled-up piece of very old paper and a lemon.',
      'He leans over and calmly explains that he is going to steal the Declaration of Independence. He says it like it is a completely normal Saturday plan.',
      'EXPERT BONUS! In National Treasure, what is his character\'s full name?'
    ],
    choices: [
      { k: 'T', l: 'BENJAMIN FRANKLIN GATES', ok: true, pts: 1000, res: 'CORRECT! +1000. He squeezes the lemon onto the paper. Nothing happens. It is a Tierra Santa menu.' },
      { k: 'T', l: 'PATRICK HENRY GATES', res: 'Nope - that\'s his dad. Very disappointed dad energy.' },
      { k: 'T', l: 'JOHN ADAMS GATES', res: 'Nope - that\'s his grandpa. Wrong founding father.' },
      { k: 'T', l: 'THOMAS JEFFERSON GATES', res: 'Nope. Sounds right. Isn\'t. History is hard.' }
    ]
  }},

  { t: 'card', title: 'BACK AT DAD\'S', sub: 'SUNDAY, 2 AM', lines: [
    'Derek plugs in the 64 and blows into the cartridge. Twice.',
    'Four controllers. Proximity mines only. Nobody is allowed to pick the short guy with the hat.',
    'JD leans in way too close to the TV, and... FWOOMP. He falls right in.'
  ]},

  { t: 'mines', name: 'STAGE 9: PROXIMITY MINES' },

  { t: 'card', title: 'CHANNEL CHANGE!', sub: 'BZZZT', lines: [
    'Somebody sits on the remote.',
    'JD and Jennifer land behind two podiums under VERY bright lights.',
    'A voice booms from nowhere...'
  ]},

  // ---- GAME SHOW: add or replace questions here! a = the right answer ----
  { t: 'show', questions: [
    { q: 'Where did Derek and Brad take dance classes?', a: 'MR. BENJAMIN\'S', choices: ['MR. BENJAMIN\'S', 'MISS PATTY\'S', 'ARTHUR MURRAY', 'THE VFW'] },
    { q: 'What is the mascot of Brad\'s college?', a: 'THE BANANA SLUG', choices: ['THE BANANA SLUG', 'THE SEA LION', 'THE SAND CRAB', 'THE FIGHTING ARTICHOKE'] },
    { q: 'Dad "helped" Derek with a papier-mache school project. A grown man clearly made it. What was it?', a: 'AN AZTEC WEAPON', choices: ['AN AZTEC WEAPON', 'A VOLCANO', 'A PINATA', 'THE SOLAR SYSTEM'] },
    { q: 'Name the Vons clerk Mom supposedly cheated with. (She did not.)', a: 'DAN', choices: ['DAN', 'STAN', 'RON', 'GARY'] },
    { q: 'Dad\'s OTL team with Poppy and Ankle Bob was called...', a: 'THE MUFF BOBS', choices: ['THE MUFF BOBS', 'THE ANKLE BOBS', 'THE POPPY SEEDS', 'THE BOB SQUAD'] },
    { q: 'On the plane, JD told people Jennifer was...', a: 'CHANDRA LEVY', choices: ['CHANDRA LEVY', 'JONBENET RAMSEY', 'NATALEE HOLLOWAY', 'JENNIFER ROBERTS'] },
    { q: 'What was the name of Mama Julie\'s first and only horse?', a: 'RED', choices: ['RED', 'COCO', 'DOLLY', 'BUTTERSCOTCH'] }
  ]},

  { t: 'card', title: 'HAPPY BIRTHDAY', sub: 'JD!', lines: [
    'JD, this whole game is your birthday present.',
    'Two kids. Two flights. Zero adults. Somehow we turned out fine. Mostly.',
    '\'Everyday\' I\'m glad you\'re my brother.',
    'Love, Jennifer. (Still sorry about the Spree.)'
  ]},

  { t: 'end' }
];
