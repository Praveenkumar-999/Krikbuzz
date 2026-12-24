export interface FormatCareerLine {
  matches: number;
  runs: number | null;
  average: number | null;
  strikeRate?: number | null;
  hundreds?: number;
  fifties?: number;
  highest?: string;
  wickets: number;
  bowlingAvg?: number | null;
  economy?: number | null;
  bestBowling?: string;
}

export interface PlayerCareerBio {
  name: string;
  country: string;
  role: string;
  battingStyle: string;
  bowlingStyle: string;
  born: string;
  jerseyNumber: number | null;
  image?: string;
  summary: string;
  signatureShots: string[];
  international: {
    test: FormatCareerLine | null;
    odi: FormatCareerLine | null;
    t20i: FormatCareerLine | null;
  };
  leagues: {
    ipl: FormatCareerLine | null;
    note?: string;
  };
  domestic: {
    firstClass: FormatCareerLine | null;
    listA: FormatCareerLine | null;
  };
}

const f = (
  matches: number,
  runs: number | null,
  average: number | null,
  wickets: number,
  extra?: Partial<FormatCareerLine>
): FormatCareerLine => ({
  matches,
  runs,
  average,
  wickets,
  ...extra,
});

export const PLAYER_CAREER_DB: Record<string, PlayerCareerBio> = {
  // === INDIA (IND) ===
  'virat kohli': {
    name: 'Virat Kohli',
    country: 'India',
    role: 'Top-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Nov 5, 1988 • Delhi',
    jerseyNumber: 18,
    image: '/images/kohli-hero.jpg',
    summary:
      'Premier all-format run accumulator, record ODI century-maker (51 tons), and prolific IPL run-scorer for Royal Challengers Bengaluru.',
    signatureShots: ['Cover Drive', 'Flick off Wrists', 'Chase Pacing', 'Lofted Extra Cover'],
    international: {
      test: f(123, 9230, 46.85, 0, { strikeRate: 55.75, hundreds: 30, fifties: 31, highest: '254*' }),
      odi: f(325, 14181, 58.12, 5, { strikeRate: 93.35, hundreds: 51, fifties: 74, highest: '183' }),
      t20i: f(125, 4188, 48.7, 4, { strikeRate: 137.04, hundreds: 1, fifties: 38, highest: '122*' }),
    },
    leagues: {
      ipl: f(283, 8661, 37.2, 4, { strikeRate: 134.8, hundreds: 9, fifties: 60, highest: '113*' }),
      note: 'Highest all-time IPL run-getter (Royal Challengers Bengaluru)',
    },
    domestic: {
      firstClass: f(156, 11485, 48.05, 3, { hundreds: 37, fifties: 39, highest: '254*' }),
      listA: f(363, 15500, 58.74, 5, { hundreds: 57, fifties: 80, highest: '183' }),
    },
  },
  'rohit sharma': {
    name: 'Rohit Sharma',
    country: 'India',
    role: 'Opening Batter & Former Captain',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Apr 30, 1987 • Nagpur',
    jerseyNumber: 45,
    image: '/images/rohit-hero.jpg',
    summary:
      'Powerplay enforcer holding the highest individual ODI score (264), five T20I hundreds, and five IPL titles.',
    signatureShots: ['Pull Shot', 'Inside-Out Loft', 'Front-foot Sweep', 'Pick-up Six'],
    international: {
      test: f(67, 4301, 40.57, 2, { hundreds: 12, fifties: 18, highest: '212' }),
      odi: f(299, 12470, 49.28, 9, { hundreds: 37, fifties: 63, highest: '264' }),
      t20i: f(159, 4231, 32.05, 1, { strikeRate: 140.8, hundreds: 5, fifties: 32, highest: '121*' }),
    },
    leagues: {
      ipl: f(281, 7329, 29.79, 15, { strikeRate: 132.92, hundreds: 2, fifties: 49, highest: '109*' }),
      note: 'Mumbai Indians • 5× IPL Champion',
    },
    domestic: {
      firstClass: f(129, 9318, 49.04, 24, { hundreds: 29, fifties: 38, highest: '309*' }),
      listA: f(372, 14867, 47.35, 31, { hundreds: 41, fifties: 76, highest: '264' }),
    },
  },
  'yashasvi jaiswal': {
    name: 'Yashasvi Jaiswal',
    country: 'India',
    role: 'Opening Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Dec 28, 2001 • Suriyawan, UP',
    jerseyNumber: 64,
    summary:
      'Attacking left-hand opener with Test double centuries and prolific Ranji/Vijay Hazare numbers for Mumbai.',
    signatureShots: ['Slashing Cut', 'Slog Sweep', 'Straight Loft', 'Uppercut'],
    international: {
      test: f(33, 2719, 46.88, 0, { hundreds: 7, fifties: 14, highest: '214' }),
      odi: f(6, 285, 71.25, 0, { hundreds: 2, fifties: 0, highest: '116' }),
      t20i: f(23, 723, 36.15, 0, { strikeRate: 164.32, hundreds: 1, fifties: 5, highest: '100' }),
    },
    leagues: {
      ipl: f(83, 2593, 33.68, 0, { strikeRate: 152.8, hundreds: 2, fifties: 18, highest: '124' }),
    },
    domestic: {
      firstClass: f(59, 5354, 68.04, 0, { hundreds: 19, fifties: 19, highest: '265' }),
      listA: f(46, 2371, 64.08, 7, { hundreds: 10, fifties: 8, highest: '203' }),
    },
  },
  'suryakumar yadav': {
    name: 'Suryakumar Yadav',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Sep 14, 1990 • Mumbai',
    jerseyNumber: 63,
    summary:
      '360-degree white-ball match-winner with a T20I strike rate above 167 and over 5,700 First-Class runs for Mumbai.',
    signatureShots: ['Supla Whip', 'Lap Scoop', 'Inside-Out Slice', 'Square Flick'],
    international: {
      test: f(1, 8, 8.0, 0, { highest: '8' }),
      odi: f(37, 773, 25.76, 0, { strikeRate: 105.75, hundreds: 0, fifties: 4 }),
      t20i: f(113, 3272, 36.35, 0, { strikeRate: 167.0, hundreds: 4, fifties: 25, highest: '117' }),
    },
    leagues: {
      ipl: f(179, 4581, 33.68, 0, { strikeRate: 148.59, hundreds: 2, fifties: 31, highest: '103*' }),
    },
    domestic: {
      firstClass: f(86, 5758, 42.33, 24, { hundreds: 14, fifties: 30, highest: '200' }),
      listA: f(148, 3704, 32.21, 5, { hundreds: 3, fifties: 21, highest: '134' }),
    },
  },
  'rishabh pant': {
    name: 'Rishabh Pant',
    country: 'India',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Oct 4, 1997 • Roorkee',
    jerseyNumber: 17,
    summary:
      'Counter-attacking Test match-winner, fast-scoring keeper-batter, and Ranji triple-centurion (308).',
    signatureShots: ['One-Handed Six', 'Falling Ramp', 'Reverse Sweep', 'Crack through Covers'],
    international: {
      test: f(54, 3876, 44.55, 0, { strikeRate: 74.32, hundreds: 9, fifties: 21, highest: '159*' }),
      odi: f(31, 871, 33.5, 0, { strikeRate: 106.22, hundreds: 1, fifties: 5 }),
      t20i: f(76, 1209, 23.25, 0, { strikeRate: 127.4, hundreds: 0, fifties: 3 }),
    },
    leagues: {
      ipl: f(139, 3865, 33.61, 0, { strikeRate: 146.79, hundreds: 2, fifties: 20, highest: '128*' }),
    },
    domestic: {
      firstClass: f(81, 5877, 45.91, 0, { hundreds: 13, fifties: 32, highest: '308' }),
      listA: f(74, 2001, 32.8, 0, { hundreds: 2, fifties: 13, highest: '135' }),
    },
  },
  'hardik pandya': {
    name: 'Hardik Pandya',
    country: 'India',
    role: 'Pace All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Oct 11, 1993 • Choryasi',
    jerseyNumber: 33,
    summary:
      'Explosive finisher and seam bowling all-rounder across ODIs, T20Is, and IPL.',
    signatureShots: ['Flat-bat Down Ground', 'Back-foot Punch', 'Heavy Bouncer', 'Cross-seam Cutter'],
    international: {
      test: f(11, 532, 31.29, 17, { hundreds: 1, fifties: 4 }),
      odi: f(94, 1904, 32.83, 91, { strikeRate: 110.89, economy: 5.6 }),
      t20i: f(138, 2288, 28.25, 114, { strikeRate: 145.92, economy: 8.34 }),
    },
    leagues: {
      ipl: f(162, 2955, 27.88, 82, { strikeRate: 146.29, economy: 9.36, bestBowling: '5/36' }),
    },
    domestic: {
      firstClass: f(29, 1351, 30.02, 48, { economy: 3.3, bowlingAvg: 30.96, bestBowling: '5/28' }),
      listA: f(120, 2457, 32.76, 113, { bowlingAvg: 35.53, bestBowling: '4/24' }),
    },
  },
  'ravindra jadeja': {
    name: 'Ravindra Jadeja',
    country: 'India',
    role: 'All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    born: 'Dec 6, 1988 • Navagam Ghed',
    jerseyNumber: 8,
    summary:
      'Elite Test all-rounder with 350+ Test wickets, nearly 600 First-Class scalps, and three First-Class triple tons.',
    signatureShots: ['Arm Ball', 'Square Cut', 'Sword Celebration Cut', 'Darting Flat Spin'],
    international: {
      test: f(91, 4160, 37.82, 356, { bowlingAvg: 25.3, economy: 2.59 }),
      odi: f(215, 2936, 32.26, 236, { economy: 4.91 }),
      t20i: f(74, 515, null, 54, { strikeRate: 127.16, economy: 7.13 }),
    },
    leagues: {
      ipl: f(268, 3526, 29.14, 180, { strikeRate: 130.64, economy: 7.71, bestBowling: '5/16' }),
    },
    domestic: {
      firstClass: f(153, 8550, 44.53, 596, { bowlingAvg: 24.52, economy: 2.57, bestBowling: '7/31' }),
      listA: f(267, 4042, 33.13, 299, { bowlingAvg: 34.81, bestBowling: '5/33' }),
    },
  },
  'axar patel': {
    name: 'Axar Patel',
    country: 'India',
    role: 'Spin All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    born: 'Jan 20, 1994 • Anand',
    jerseyNumber: 20,
    summary:
      'Sub-20 Test bowling average at home paired with vital lower-middle order runs and T20I match-winning spells.',
    signatureShots: ['Skiddy Arm Ball', 'Slog over Long-On', 'Stump-to-Stump Accuracy'],
    international: {
      test: f(15, 688, 34.4, 57, { bowlingAvg: 19.67 }),
      odi: f(79, 992, null, 86, {}),
      t20i: f(116, 829, null, 116, { bowlingAvg: 23.51 }),
    },
    leagues: {
      ipl: f(176, 2089, null, 139, { strikeRate: 133.74, economy: 7.41, bestBowling: '4/21' }),
    },
    domestic: {
      firstClass: f(57, 2517, 35.96, 197, { bowlingAvg: 25.26, bestBowling: '7/54' }),
      listA: f(179, 3042, 30.42, 214, { bowlingAvg: 29.82, bestBowling: '6/43' }),
    },
  },
  'kuldeep yadav': {
    name: 'Kuldeep Yadav',
    country: 'India',
    role: 'Left-arm Wrist Spinner',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm wrist spin',
    born: 'Dec 14, 1994 • Unnao',
    jerseyNumber: 23,
    summary:
      'Attacking wrist-spinner boasting a 14.20 T20I bowling average and 200+ ODI wickets.',
    signatureShots: ['Sharp Googly', 'Flighted Dip', 'Wrong-un Drift'],
    international: {
      test: f(19, null, null, 80, { bowlingAvg: 23.36 }),
      odi: f(126, null, null, 201, { bowlingAvg: 27.69 }),
      t20i: f(56, null, null, 98, { bowlingAvg: 14.2 }),
    },
    leagues: {
      ipl: f(110, null, null, 112, { bowlingAvg: 27.95, economy: 8.26, bestBowling: '4/14' }),
    },
    domestic: {
      firstClass: f(54, 1227, null, 199, { bowlingAvg: 29.37, bestBowling: '6/50' }),
      listA: f(148, 345, null, 239, { bowlingAvg: 26.96, bestBowling: '6/25' }),
    },
  },
  'jasprit bumrah': {
    name: 'Jasprit Bumrah',
    country: 'India',
    role: 'Pace Spearhead',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Dec 6, 1993 • Ahmedabad',
    jerseyNumber: 93,
    summary:
      'Generational all-format fast bowler with ~20 Test average, 6.53 T20I economy, and razor-sharp death yorkers.',
    signatureShots: ['145kmh Toe-Crushing Yorker', 'Late Inswing', 'Dipping Slower Ball'],
    international: {
      test: f(54, null, null, 241, { bowlingAvg: 20.18, economy: 2.76, bestBowling: '9/86' }),
      odi: f(94, null, null, 156, { bowlingAvg: 23.94, economy: 4.61, bestBowling: '6/19' }),
      t20i: f(100, null, null, 126, { bowlingAvg: 18.21, economy: 6.53, bestBowling: '4/15' }),
    },
    leagues: {
      ipl: f(158, null, null, 187, { bowlingAvg: 23.75, economy: 7.34, bestBowling: '5/10' }),
    },
    domestic: {
      firstClass: f(81, null, null, 108, { bowlingAvg: 21.63, economy: 2.72, bestBowling: '6/50' }),
      listA: f(116, null, null, 175, { bowlingAvg: 23.5, economy: 4.7 }),
    },
  },
  'mohammed siraj': {
    name: 'Mohammed Siraj',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Mar 13, 1994 • Hyderabad',
    jerseyNumber: 73,
    summary:
      'Relentless new-ball swing and scramble-seam spearhead with over 300 First-Class wickets.',
    signatureShots: ['Wobble-Seam Nipper', 'Outswinger at Pace', 'Aggressive Yorking Spell'],
    international: {
      test: f(48, null, null, 144, { bowlingAvg: 29.63 }),
      odi: f(52, null, null, 79, { bowlingAvg: 25.65 }),
      t20i: f(17, null, null, 17, { bowlingAvg: 28.29 }),
    },
    leagues: {
      ipl: f(125, null, null, 128, { bowlingAvg: 30.55, economy: 8.78, bestBowling: '4/17' }),
    },
    domestic: {
      firstClass: f(85, 526, null, 302, { bowlingAvg: 25.2, bestBowling: '8/59' }),
      listA: f(97, 209, null, 162, { bowlingAvg: 24.33, bestBowling: '6/21' }),
    },
  },

  // === SRI LANKA (SL) ===
  'pathum nissanka': {
    name: 'Pathum Nissanka',
    country: 'Sri Lanka',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'May 18, 1998 • Galle',
    jerseyNumber: 18,
    summary:
      'First Sri Lankan ODI double-centurion (210*) and consistent three-format top-order anchor.',
    signatureShots: ['Square Cut', 'Backfoot Cover Drive', 'Check Loft'],
    international: {
      test: f(19, 1310, 42.25, 0, { hundreds: 4, fifties: 7, highest: '187' }),
      odi: f(79, 2999, 41.08, 0, { hundreds: 7, fifties: 19, highest: '210' }),
      t20i: f(94, 2699, 30.67, 0, { hundreds: 2, fifties: 19, highest: '107' }),
    },
    leagues: {
      ipl: f(10, 278, 27.8, 0, { strikeRate: 158.86, fifties: 2 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'kusal mendis': {
    name: 'Kusal Mendis',
    country: 'Sri Lanka',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Feb 2, 1995 • Moratuwa',
    jerseyNumber: 13,
    summary:
      '5,000+ Test runs and 5,500+ ODI runs as Sri Lanka’s marquee top-order stroke-maker.',
    signatureShots: ['Pull over Midwicket', 'Lofted Inside-Out', 'Whip off Pads'],
    international: {
      test: f(77, 5040, 37.06, 0, { hundreds: 11, fifties: 24, highest: '245' }),
      odi: f(167, 5524, 36.83, 0, { hundreds: 9, fifties: 37, highest: '143' }),
      t20i: f(112, 2791, 26.58, 0, { strikeRate: 130.79, fifties: 21, highest: '87' }),
    },
    leagues: {
      ipl: f(1, 20, 20.0, 0, { strikeRate: 200.0, highest: '20' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'charith asalanka': {
    name: 'Charith Asalanka',
    country: 'Sri Lanka',
    role: 'Middle-order Batter & Captain',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jun 29, 1997 • Elpitiya',
    jerseyNumber: 72,
    summary:
      'Sri Lanka’s white-ball captain averaging ~42 in ODIs with part-time off-spin utility.',
    signatureShots: ['Deep Midwicket Pull', 'Reverse Paddle', 'Off-Spin Variations'],
    international: {
      test: f(3, 88, 14.67, 0, { highest: '29' }),
      odi: f(83, 2750, 42.0, 19, { hundreds: 5, fifties: 17, highest: '127' }),
      t20i: f(74, 1400, 22.5, 7, { strikeRate: 125.0, fifties: 6 }),
    },
    leagues: {
      ipl: null,
      note: 'Has not debuted in the IPL (plays LPL & ILT20)',
    },
    domestic: { firstClass: null, listA: null },
  },
  'sadeera samarawickrama': {
    name: 'Sadeera Samarawickrama',
    country: 'Sri Lanka',
    role: 'Middle-order Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Aug 30, 1995 • Colombo',
    jerseyNumber: 28,
    summary:
      'Busy middle-order stabilizer adept at rotating strike against spin.',
    signatureShots: ['Lap Sweep', 'Square Cut', 'Late Dab to Third Man'],
    international: {
      test: f(9, 308, 23.69, 0, { highest: '104*' }),
      odi: f(55, 1456, 32.36, 0, { highest: '108' }),
      t20i: f(19, 310, 19.38, 0, { highest: '61*' }),
    },
    leagues: {
      ipl: null,
      note: 'Has not played in the IPL',
    },
    domestic: { firstClass: null, listA: null },
  },
  'angelo mathews': {
    name: 'Angelo Mathews',
    country: 'Sri Lanka',
    role: 'All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Jun 2, 1987 • Colombo',
    jerseyNumber: 69,
    summary:
      'Veteran Sri Lankan icon with 8,214 Test runs (44.40 avg) and nearly 6,000 ODI runs + 126 wickets.',
    signatureShots: ['On-Drive', 'Death-over Cutter', 'Straight Six'],
    international: {
      test: f(119, 8214, 44.4, 33, { hundreds: 16, fifties: 45, highest: '200', bowlingAvg: 54.48, bestBowling: '4/44' }),
      odi: f(226, 5916, 40.24, 126, { hundreds: 3, fifties: 40, highest: '139*', bowlingAvg: 32.61, bestBowling: '6/20' }),
      t20i: f(90, 1416, 27.76, 45, { fifties: 6, highest: '81*', bowlingAvg: 30.86, bestBowling: '3/16' }),
    },
    leagues: {
      ipl: f(49, 724, 24.13, 27, { fifties: 1, highest: '65*', bowlingAvg: 39.96, bestBowling: '4/19' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'dasun shanaka': {
    name: 'Dasun Shanaka',
    country: 'Sri Lanka',
    role: 'Pace All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Sep 9, 1991 • Negombo',
    jerseyNumber: 7,
    summary:
      'Power-hitter with 2,075 T20I runs and 50 T20I wickets across 140 caps.',
    signatureShots: ['Long-on Cleared Six', 'Seam-up Off-cutter'],
    international: {
      test: f(6, 140, 14.0, 13, { highest: '66', bowlingAvg: 33.15 }),
      odi: f(77, 1500, 24.0, 30, { hundreds: 2, fifties: 6, highest: '108*' }),
      t20i: f(140, 2075, 20.54, 50, { strikeRate: 129.44, fifties: 9 }),
    },
    leagues: {
      ipl: f(10, 89, 12.71, 1, { strikeRate: 123.61, highest: '29' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'wanindu hasaranga': {
    name: 'Wanindu Hasaranga',
    country: 'Sri Lanka',
    role: 'Leg-spin All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Jul 29, 1997 • Galle',
    jerseyNumber: 49,
    summary:
      'Premier T20I wicket-taker (163 wickets at 16.24 avg) armed with a lethal wrong-un.',
    signatureShots: ['Deceptive Googly', 'Skiddy Legbreak', 'Counter-attacking Cut'],
    international: {
      test: f(4, 196, 28.0, 4, { fifties: 1, highest: '59', economy: 3.59, bestBowling: '4/171' }),
      odi: f(74, 1212, 24.24, 114, { fifties: 6, highest: '80', bowlingAvg: 26.39, economy: 5.19, bestBowling: '7/19' }),
      t20i: f(101, 869, 13.37, 163, { strikeRate: 125.4, fifties: 2, bowlingAvg: 16.24, economy: 7.1, bestBowling: '4/9' }),
    },
    leagues: {
      ipl: f(37, 81, 5.4, 46, { strikeRate: 92.05, bowlingAvg: 24.33, economy: 8.41, bestBowling: '5/18' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'maheesh theekshana': {
    name: 'Maheesh Theekshana',
    country: 'Sri Lanka',
    role: 'Mystery Off-spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Aug 1, 2000 • Colombo',
    jerseyNumber: 61,
    summary:
      'Powerplay and death-over carrom-ball specialist with sub-4.6 ODI economy.',
    signatureShots: ['Carrom Ball', 'Firing Yorker-Length Off-break'],
    international: {
      test: f(2, 59, 19.67, 5, { bowlingAvg: 37.6, economy: 3.09, bestBowling: '2/28' }),
      odi: f(62, 353, 16.81, 82, { bowlingAvg: 28.02, economy: 4.58, bestBowling: '4/25' }),
      t20i: f(89, 149, 5.32, 87, { bowlingAvg: 27.7, economy: 7.22, bestBowling: '3/17' }),
    },
    leagues: {
      ipl: f(38, 17, 5.67, 36, { bowlingAvg: 33.53, economy: 8.27, bestBowling: '4/33' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'dushmantha chameera': {
    name: 'Dushmantha Chameera',
    country: 'Sri Lanka',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Jan 11, 1992 • Ragama',
    jerseyNumber: 5,
    summary:
      '145km/h Sri Lankan quick with 100 T20I wickets.',
    signatureShots: ['Steep Hard-Length Bouncer', 'Late Tail-in'],
    international: {
      test: f(12, null, null, 32, { bowlingAvg: 41.28, economy: 3.92, bestBowling: '5/47' }),
      odi: f(60, null, null, 72, { bowlingAvg: 35.5, economy: 5.64, bestBowling: '5/16' }),
      t20i: f(83, null, null, 100, { bowlingAvg: 24.77, economy: 8.22, bestBowling: '5/24' }),
    },
    leagues: {
      ipl: f(20, null, null, 13, { bowlingAvg: 47.77, economy: 9.7, bestBowling: '2/17' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'matheesha pathirana': {
    name: 'Matheesha Pathirana',
    country: 'Sri Lanka',
    role: 'Death Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast (sling)',
    born: 'Dec 18, 2002 • Kandy',
    jerseyNumber: 99,
    summary:
      'Sling-arm death-overs specialist with an 18.30 T20I bowling average and 47 IPL scalps.',
    signatureShots: ['150kmh Slinging Yorker', 'Wide-of-Crease Slow Dip'],
    international: {
      test: null,
      odi: f(12, 11, 2.2, 17, { bowlingAvg: 36.24, economy: 7.28, bestBowling: '4/32' }),
      t20i: f(28, 19, 3.17, 40, { bowlingAvg: 18.3, economy: 8.43, bestBowling: '4/24' }),
    },
    leagues: {
      ipl: f(33, 0, null, 47, { bowlingAvg: 21.81, economy: 8.66, bestBowling: '4/28' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'dilshan madushanka': {
    name: 'Dilshan Madushanka',
    country: 'Sri Lanka',
    role: 'Left-arm Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Left-arm fast-medium',
    born: 'Sep 18, 2000 • Hungama',
    jerseyNumber: 98,
    summary:
      'Left-arm powerplay swing bowler who claimed 65 ODI wickets at 25.02 avg.',
    signatureShots: ['Inswinging Yorker to Right-Handers', 'Cross-seam Cut'],
    international: {
      test: f(2, 0, null, 3, { economy: 4.44 }),
      odi: f(36, 39, 9.75, 65, { bowlingAvg: 25.02, bestBowling: '5/34' }),
      t20i: f(22, 2, null, 20, { bowlingAvg: 33.75, economy: 9.48, bestBowling: '3/24' }),
    },
    leagues: {
      ipl: f(1, 0, null, 1, { bowlingAvg: 36.0, economy: 9.0, bestBowling: '1/36' }),
    },
    domestic: { firstClass: null, listA: null },
  },

  // === AUSTRALIA (AUS) ===
  'travis head': {
    name: 'Travis Head',
    country: 'Australia',
    role: 'Top-order Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Dec 29, 1993 • Adelaide',
    jerseyNumber: 62,
    summary:
      'Fearless left-hander striking at 170+ in the IPL and 13 Test centuries for Australia.',
    signatureShots: ['Cut off Front Foot', 'Pick-up Pull', 'Powerplay Assault'],
    international: {
      test: f(70, 4863, 42.66, 16, { hundreds: 13, fifties: 20, highest: '175', bowlingAvg: 41.94 }),
      odi: f(87, 3280, 42.6, 28, { hundreds: 8, fifties: 18, highest: '154', bowlingAvg: 41.5 }),
      t20i: f(53, 1335, 28.4, 1, { fifties: 6, highest: '91' }),
    },
    leagues: {
      ipl: f(53, 1556, 32.42, 3, { strikeRate: 170.05, hundreds: 1, fifties: 10, highest: '102' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'mitchell marsh': {
    name: 'Mitchell Marsh',
    country: 'Australia',
    role: 'Batting All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Oct 20, 1991 • Attadale',
    jerseyNumber: 8,
    summary:
      'Hard-hitting top-order all-rounder with 2,600 T20I runs and 125+ international wickets.',
    signatureShots: ['Heavy Straight Hit', 'Short-arm Pull', 'Wicket-to-Wicket Seam'],
    international: {
      test: f(46, 2083, null, 51, {}),
      odi: f(108, 3448, null, 57, {}),
      t20i: f(93, 2600, null, 17, {}),
    },
    leagues: {
      ipl: f(68, 1855, null, 37, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'steve smith': {
    name: 'Steve Smith',
    country: 'Australia',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Jun 2, 1989 • Kogarah',
    jerseyNumber: 49,
    summary:
      'Over 11,000 Test runs at 55.29 avg with 37 Test hundreds and 5,800 ODI runs.',
    signatureShots: ['Shuffle Across Stumps Whip', 'Leave & Counter-Punch'],
    international: {
      test: f(127, 11003, 55.29, 19, { hundreds: 37, fifties: 45, highest: '239', bowlingAvg: 53.05 }),
      odi: f(170, 5800, 43.28, 28, { hundreds: 12, fifties: 35, highest: '164', bowlingAvg: 34.68 }),
      t20i: f(67, 1094, 24.86, 17, { fifties: 5, highest: '90', bowlingAvg: 22.18 }),
    },
    leagues: {
      ipl: f(103, 2485, 34.04, 0, { strikeRate: 128.09, hundreds: 1, fifties: 11, highest: '101' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'glenn maxwell': {
    name: 'Glenn Maxwell',
    country: 'Australia',
    role: 'Batting All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Oct 14, 1988 • Kew',
    jerseyNumber: 32,
    summary:
      'Inventor of the reverse-hit with 5 T20I hundreds, 201* in ODIs, and 154+ T20I strike rate.',
    signatureShots: ['Switch Hit', 'Reverse Sweep for Six', 'Flat Off-Break'],
    international: {
      test: f(7, 339, 26.08, 8, { hundreds: 1, highest: '104' }),
      odi: f(149, 3990, 33.81, 77, { strikeRate: 126.71, hundreds: 4, fifties: 23, highest: '201*' }),
      t20i: f(130, 2897, 28.97, 51, { strikeRate: 154.42, hundreds: 5, fifties: 12, highest: '145*', bowlingAvg: 29.71 }),
    },
    leagues: {
      ipl: f(141, 2819, 23.89, 41, { strikeRate: 155.15, fifties: 18, highest: '95', bowlingAvg: 34.46 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'marcus stoinis': {
    name: 'Marcus Stoinis',
    country: 'Australia',
    role: 'Pace All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Aug 16, 1989 • Perth',
    jerseyNumber: 17,
    summary:
      'White-ball powerhouse hitting at 146+ in T20Is and 2,242 IPL runs alongside seam overs.',
    signatureShots: ['Down-the-Ground Power', 'Back-of-Hand Slower Ball'],
    international: {
      test: null,
      odi: f(71, 1495, 26.7, 48, { strikeRate: 93.97, hundreds: 1, fifties: 6, highest: '146*', economy: 6.0 }),
      t20i: f(87, 1416, 30.78, 53, { strikeRate: 146.28, fifties: 6, highest: '78', bowlingAvg: 25.23, economy: 8.86 }),
    },
    leagues: {
      ipl: f(122, 2242, 28.74, 46, { strikeRate: 147.5, hundreds: 1, fifties: 10, highest: '124', economy: 9.93 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'tim david': {
    name: 'Tim David',
    country: 'Australia',
    role: 'Finisher',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Mar 16, 1996 • Singapore',
    jerseyNumber: 21,
    summary:
      'Death-overs destroyer striking at 177.08 in the IPL and 165.83 in T20Is.',
    signatureShots: ['Full-Extension Cleared Straight Six', 'Low Full-Toss Whip'],
    international: {
      test: null,
      odi: f(4, 45, 11.25, 1, { strikeRate: 84.91, highest: '35' }),
      t20i: f(79, 1723, 32.5, 5, { strikeRate: 165.83, hundreds: 1, fifties: 9, highest: '102*' }),
    },
    leagues: {
      ipl: f(66, 1151, 32.89, 0, { strikeRate: 177.08, fifties: 2, highest: '70' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'josh inglis': {
    name: 'Josh Inglis',
    country: 'Australia',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Mar 4, 1995 • Leeds, UK',
    jerseyNumber: 48,
    summary:
      'Three-format Australian international keeper-batter with hundreds in Test, ODI, and T20I cricket.',
    signatureShots: ['360-Scoop', 'Pull off Short Ball'],
    international: {
      test: f(6, 290, 32.22, 0, { hundreds: 2, highest: '102' }),
      odi: f(43, 1100, 30.55, 0, { hundreds: 2, fifties: 6, highest: '120*' }),
      t20i: f(49, 1033, 26.48, 0, { hundreds: 2, fifties: 2, highest: '110' }),
    },
    leagues: {
      ipl: f(17, null, null, 0, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'pat cummins': {
    name: 'Pat Cummins',
    country: 'Australia',
    role: 'Fast Bowler & Captain',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'May 8, 1993 • Westmead',
    jerseyNumber: 30,
    summary:
      'World-champion captain and pace spearhead with ~330 Test wickets at 22.5 avg.',
    signatureShots: ['Heavy Back-of-a-Length Seam', 'Off-Cutter', 'Calm Tail-end Hit'],
    international: {
      test: f(77, 1715, 16.7, 329, { fifties: 4, highest: '64*', bowlingAvg: 22.6, bestBowling: '6/23' }),
      odi: f(91, 548, 14.42, 143, { highest: '37', bowlingAvg: 28.9, bestBowling: '5/70' }),
      t20i: f(57, 158, 10.53, 66, { bowlingAvg: 23.57, bestBowling: '3/15' }),
    },
    leagues: {
      ipl: f(80, 642, 19.45, 87, { strikeRate: 152.49, fifties: 3, bowlingAvg: 30.8, economy: 8.89 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'mitchell starc': {
    name: 'Mitchell Starc',
    country: 'Australia',
    role: 'Left-arm Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm fast',
    born: 'Jan 30, 1990 • Baulkham Hills',
    jerseyNumber: 56,
    summary:
      '460 Test wickets and 247 ODI wickets powered by 148km/h late inswing.',
    signatureShots: ['Late Inswinging Yorker', 'Across-Body Angle'],
    international: {
      test: f(110, 2527, 19.59, 460, { fifties: 13, highest: '99', bowlingAvg: 25.97, bestBowling: '7/58' }),
      odi: f(132, 610, 11.96, 247, { fifties: 1, highest: '52', bowlingAvg: 23.96, bestBowling: '6/28' }),
      t20i: f(65, 98, 9.8, 79, { bowlingAvg: 23.81, bestBowling: '4/20' }),
    },
    leagues: {
      ipl: f(58, 111, 9.25, 76, { bowlingAvg: 22.87, economy: 8.8, bestBowling: '5/35' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'adam zampa': {
    name: 'Adam Zampa',
    country: 'Australia',
    role: 'Leg-spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Mar 31, 1992 • Shellharbour',
    jerseyNumber: 88,
    summary:
      'Australia’s white-ball wicket machine with 207 ODI wickets and 153 T20I wickets.',
    signatureShots: ['Flat Wrong-un', 'Drifting Legbreak'],
    international: {
      test: null,
      odi: f(129, 435, 9.89, 207, { bowlingAvg: 29.96, economy: 5.56, bestBowling: '5/35' }),
      t20i: f(118, 80, 4.71, 153, { bowlingAvg: 20.35, economy: 7.36, bestBowling: '5/19' }),
    },
    leagues: {
      ipl: f(22, 15, 3.0, 31, { bowlingAvg: 21.03, economy: 8.38, bestBowling: '6/19' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'josh hazlewood': {
    name: 'Josh Hazlewood',
    country: 'Australia',
    role: 'Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Jan 8, 1991 • Tamworth',
    jerseyNumber: 38,
    summary:
      'Relentless line-and-length metrenome with 313 Test wickets (24.10 avg) and 72 IPL scalps.',
    signatureShots: ['Top-of-Off Seam', 'Steep Tennis-Ball Bounce'],
    international: {
      test: f(81, 586, 11.26, 313, { bowlingAvg: 24.1, bestBowling: '6/49' }),
      odi: f(99, 137, 13.7, 148, { bowlingAvg: 27.67, bestBowling: '6/52' }),
      t20i: f(60, 29, 9.66, 79, { bowlingAvg: 21.26, bestBowling: '4/12' }),
    },
    leagues: {
      ipl: f(52, 19, null, 72, { bowlingAvg: 23.47, economy: 8.62, bestBowling: '4/12' }),
    },
    domestic: { firstClass: null, listA: null },
  },

  // === ENGLAND (ENG) ===
  'phil salt': {
    name: 'Phil Salt',
    country: 'England',
    role: 'Opening Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Aug 28, 1996 • Bodelwyddan',
    jerseyNumber: 61,
    summary:
      'Explosive powerplay opener striking at 163.75 in T20Is and 174.48 in the IPL.',
    signatureShots: ['Powerplay Pull', 'Flat-batted Cut over Point'],
    international: {
      test: null,
      odi: f(33, 988, 31.87, 0, { strikeRate: 114.75, hundreds: 1, fifties: 5, highest: '122' }),
      t20i: f(65, 1852, 34.94, 0, { strikeRate: 163.75, hundreds: 4, fifties: 10, highest: '141' }),
    },
    leagues: {
      ipl: f(40, 1258, 34.0, 0, { strikeRate: 174.48, fifties: 12, highest: '89' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'jos buttler': {
    name: 'Jos Buttler',
    country: 'England',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Sep 8, 1990 • Taunton',
    jerseyNumber: 63,
    summary:
      'Seven IPL centuries, 5,600+ ODI runs at 115 SR, and 4,384 T20I runs at 150.14 SR.',
    signatureShots: ['Scoop Behind Keeper', 'Front-foot Pull over Deep Square'],
    international: {
      test: f(57, 2907, 31.95, 0, { strikeRate: 54.19, hundreds: 2, fifties: 18, highest: '152' }),
      odi: f(204, 5678, 39.16, 0, { strikeRate: 115.53, hundreds: 11, fifties: 30, highest: '162' }),
      t20i: f(163, 4384, 34.79, 0, { strikeRate: 150.14, hundreds: 2, fifties: 30, highest: '131' }),
    },
    leagues: {
      ipl: f(138, 4646, 39.71, 0, { strikeRate: 149.73, hundreds: 7, fifties: 28, highest: '124' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'will jacks': {
    name: 'Will Jacks',
    country: 'England',
    role: 'Batting All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Nov 21, 1998 • Chertsey',
    jerseyNumber: 22,
    summary:
      'Dynamic top-order hitter with an IPL hundred at 158.84 career IPL strike rate.',
    signatureShots: ['Straight Long-Off Six', 'Handy Powerplay Off-Spin'],
    international: {
      test: f(6, 234, 21.27, 12, { highest: '47', bowlingAvg: 46.17 }),
      odi: f(36, 1068, 38.14, 18, { highest: '94', bowlingAvg: 43.39 }),
      t20i: f(49, 687, 21.47, 24, { highest: '53*', bowlingAvg: 21.96 }),
    },
    leagues: {
      ipl: f(28, 602, 27.36, 10, { strikeRate: 158.84, hundreds: 1, fifties: 2, bowlingAvg: 31.4 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'harry brook': {
    name: 'Harry Brook',
    country: 'England',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Feb 22, 1999 • Keighley',
    jerseyNumber: 88,
    summary:
      'Triple-centurion averaging 51.70 in Tests and striking at 165.59 in T20Is.',
    signatureShots: ['Step-Down Straight Hit', 'Late Cut', 'Aggressive Pull'],
    international: {
      test: f(42, 3619, 51.7, 0, { hundreds: 10, fifties: 20, highest: '317' }),
      odi: f(51, 1805, 38.4, 0, { hundreds: 4, fifties: 8, highest: '202' }),
      t20i: f(75, 1795, 35.9, 0, { strikeRate: 165.59, hundreds: 2, fifties: 9 }),
    },
    leagues: {
      ipl: f(11, 190, 21.11, 0, { strikeRate: 123.38, hundreds: 1, highest: '100' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'liam livingstone': {
    name: 'Liam Livingstone',
    country: 'England',
    role: 'All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak & offbreak',
    born: 'Aug 4, 1993 • Barrow-in-Furness',
    jerseyNumber: 23,
    summary:
      'Monster six-hitter who also bowls both off-spin and leg-spin.',
    signatureShots: ['Huge Midwicket Six', 'Dual-Spin Variations'],
    international: { test: null, odi: null, t20i: null },
    leagues: { ipl: null },
    domestic: { firstClass: null, listA: null },
  },
  'sam curran': {
    name: 'Sam Curran',
    country: 'England',
    role: 'All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm medium-fast',
    born: 'Jun 3, 1998 • Northampton',
    jerseyNumber: 58,
    summary:
      'T20 World Cup 2022 Player of the Tournament with 176 international wickets and nearly 1,000 IPL runs.',
    signatureShots: ['Wide Death Yorker', 'Left-Arm Swing', 'Slog over Cow Corner'],
    international: {
      test: f(24, 815, 24.7, 47, { fifties: 3, highest: '78', bowlingAvg: 35.51, economy: 3.24, bestBowling: '4/58' }),
      odi: f(51, 791, 22.6, 49, { fifties: 2, highest: '95*', bowlingAvg: 40.83, economy: 6.33, bestBowling: '5/48' }),
      t20i: f(85, 859, 23.21, 80, { strikeRate: 132.15, fifties: 3, highest: '58', bowlingAvg: 26.2, economy: 8.58, bestBowling: '5/10' }),
    },
    leagues: {
      ipl: f(64, 997, 24.93, 59, { strikeRate: 136.39, fifties: 6, highest: '88', bowlingAvg: 34.46, economy: 9.74, bestBowling: '4/11' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'moeen ali': {
    name: 'Moeen Ali',
    country: 'England',
    role: 'Spin All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jun 18, 1987 • Birmingham',
    jerseyNumber: 18,
    summary:
      'Over 6,600 international runs, 366 international wickets, and 11,500+ First-Class runs.',
    signatureShots: ['Effortless Pick-up over Midwicket', 'Drifting Off-Break'],
    international: {
      test: f(68, 3094, null, 204, {}),
      odi: f(138, 2355, null, 111, {}),
      t20i: f(92, 1229, null, 51, {}),
    },
    leagues: { ipl: null },
    domestic: {
      firstClass: f(202, 11514, null, 391, {}),
      listA: null,
    },
  },
  'chris woakes': {
    name: 'Chris Woakes',
    country: 'England',
    role: 'Fast-Medium All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Mar 2, 1989 • Birmingham',
    jerseyNumber: 19,
    summary:
      'Nearly 400 international wickets and over 3,700 international runs across formats.',
    signatureShots: ['Text-Book Outswinger', 'Straight Lofted Drive'],
    international: {
      test: f(62, 2034, 25.11, 192, { hundreds: 1, fifties: 7, highest: '137*', bowlingAvg: 29.61, economy: 3.04, bestBowling: '6/17' }),
      odi: f(122, 1524, 23.81, 173, { fifties: 6, highest: '95*', bowlingAvg: 30.01, economy: 5.43, bestBowling: '6/45' }),
      t20i: f(33, 147, 16.33, 31, { strikeRate: 125.64, bowlingAvg: 26.51, economy: 8.07, bestBowling: '3/4' }),
    },
    leagues: {
      ipl: f(21, 78, 13.0, 30, { strikeRate: 101.3, bowlingAvg: 21.93, economy: 8.97, bestBowling: '3/6' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'jofra archer': {
    name: 'Jofra Archer',
    country: 'England',
    role: 'Express Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Apr 1, 1995 • Bridgetown',
    jerseyNumber: 22,
    summary:
      '90mph+ pace weapon with 224 international wickets and 84 IPL scalps at 8.22 economy.',
    signatureShots: ['150kmh Heavy Bouncer', 'Ripping Yorker'],
    international: {
      test: f(24, 370, 12.13, 84, { fifties: 1, bowlingAvg: 28.9, bestBowling: '6/45' }),
      odi: f(45, 239, 15.93, 73, { bowlingAvg: 27.27, bestBowling: '6/40' }),
      t20i: f(51, 129, 11.72, 68, { bowlingAvg: 23.0, bestBowling: '4/33' }),
    },
    leagues: {
      ipl: f(68, 326, 13.04, 84, { strikeRate: 144.89, bowlingAvg: 25.73, economy: 8.22, bestBowling: '3/15' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'adil rashid': {
    name: 'Adil Rashid',
    country: 'England',
    role: 'Leg-spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Feb 17, 1988 • Bradford',
    jerseyNumber: 95,
    summary:
      '244 ODI wickets and 175 T20I wickets anchored by one of world cricket’s finest googlies.',
    signatureShots: ['Slow Loop Googly', 'Wide Slider'],
    international: {
      test: f(19, null, null, 60, { bowlingAvg: 39.83, economy: 3.76, bestBowling: '5/49' }),
      odi: f(165, null, null, 244, { bowlingAvg: 31.79, economy: 5.65, bestBowling: '5/27' }),
      t20i: f(158, null, null, 175, { bowlingAvg: 23.61, economy: 7.56, bestBowling: '4/2' }),
    },
    leagues: {
      ipl: f(3, null, null, 2, { bowlingAvg: 45.5, economy: 9.1, bestBowling: '2/23' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'mark wood': {
    name: 'Mark Wood',
    country: 'England',
    role: 'Express Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Jan 11, 1990 • Ashington',
    jerseyNumber: 33,
    summary:
      'Pure rocket pace reaching 155km/h across all formats with 253 international wickets.',
    signatureShots: ['96mph Short Skiddy Pace', 'Firing In-Ducking Yorker'],
    international: {
      test: f(38, null, null, 119, { bowlingAvg: 30.79, economy: 3.33, bestBowling: '6/37' }),
      odi: f(70, null, null, 80, { bowlingAvg: 40.82, economy: 5.59, bestBowling: '4/33' }),
      t20i: f(38, null, null, 54, { bowlingAvg: 20.24, economy: 8.45, bestBowling: '3/9' }),
    },
    leagues: {
      ipl: f(5, null, null, 11, { bowlingAvg: 16.27, economy: 8.95, bestBowling: '5/14' }),
    },
    domestic: { firstClass: null, listA: null },
  },

  // === SOUTH AFRICA (SA) ===
  'quinton de kock': {
    name: 'Quinton de Kock',
    country: 'South Africa',
    role: 'Opening Wicketkeeper-Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Dec 17, 1992 • Johannesburg',
    jerseyNumber: 12,
    summary:
      'Attacking left-handed keeper with 7,222 ODI runs, 3,300 Test runs, and 3,441 IPL runs.',
    signatureShots: ['Short-arm Pick-up Pull', 'Whip over Midwicket'],
    international: {
      test: f(54, 3300, 38.82, 0, { highest: '141*' }),
      odi: f(165, 7222, 45.0, 0, {}),
      t20i: f(110, 3095, 30.95, 0, { highest: '115' }),
    },
    leagues: {
      ipl: f(118, 3441, null, 0, { strikeRate: 134.94, highest: '140*' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'reeza hendricks': {
    name: 'Reeza Hendricks',
    country: 'South Africa',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Aug 14, 1989 • Kimberley',
    jerseyNumber: 17,
    summary:
      'Stylish South African T20I opener with 2,504 T20I runs (HS 117) and 974 ODI runs.',
    signatureShots: ['Clip off Pads', 'Back-foot Punch through Point'],
    international: {
      test: null,
      odi: f(38, 974, 27.05, 0, { hundreds: 1, fifties: 7, highest: '102' }),
      t20i: f(90, 2504, 28.78, 0, { strikeRate: 129.21, hundreds: 1, fifties: 18, highest: '117' }),
    },
    leagues: { ipl: null, note: 'Has not played in the IPL (plays SA20 / global leagues)' },
    domestic: { firstClass: null, listA: null },
  },
  'aiden markram': {
    name: 'Aiden Markram',
    country: 'South Africa',
    role: 'Top-order Batter & Captain',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Oct 4, 1994 • Centurion',
    jerseyNumber: 4,
    summary:
      'Three-format leader with 8 Test tons, 2,723 ODI runs, and nearly 2,000 T20I runs.',
    signatureShots: ['Upright On-Drive', 'Tidy Powerplay Off-Spin'],
    international: {
      test: f(55, 3427, 35.32, 1, { hundreds: 8, fifties: 15, highest: '152' }),
      odi: f(88, 2723, 36.3, 9, { strikeRate: 97.9, hundreds: 4, fifties: 14, highest: '175' }),
      t20i: f(77, 1966, 31.7, 9, { strikeRate: 147.6, fifties: 14, highest: '86*' }),
    },
    leagues: {
      ipl: f(69, 1671, 30.38, 0, { strikeRate: 135.52, fifties: 10, highest: '68' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'heinrich klaasen': {
    name: 'Heinrich Klaasen',
    country: 'South Africa',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Jul 30, 1991 • Pretoria',
    jerseyNumber: 45,
    summary:
      'Destructive spin hitter boasting a 166.72 IPL strike rate and 117.06 ODI strike rate.',
    signatureShots: ['Back-foot Six down the Ground', 'Inside-Out vs Spin'],
    international: {
      test: f(4, 104, 13.0, 0, { highest: '35' }),
      odi: f(60, 2141, 43.69, 0, { strikeRate: 117.06, hundreds: 4, fifties: 11, highest: '174' }),
      t20i: f(58, 1000, 23.25, 0, { strikeRate: 141.84, fifties: 5, highest: '81' }),
    },
    leagues: {
      ipl: f(64, 2104, 42.08, 0, { strikeRate: 166.72, hundreds: 2, fifties: 13, highest: '105' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'david miller': {
    name: 'David Miller',
    country: 'South Africa',
    role: 'Finisher',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jun 10, 1989 • Pietermaritzburg',
    jerseyNumber: 10,
    summary:
      'White-ball finishing great with 4,620 ODI runs, 2,804 T20I runs, and 3,288 IPL runs.',
    signatureShots: ['Clean Swing through V', 'High Backlift Pull'],
    international: {
      test: null,
      odi: f(179, 4620, 42.0, 0, { strikeRate: 103.31, hundreds: 7, fifties: 24, highest: '139' }),
      t20i: f(140, 2804, 33.78, 0, { strikeRate: 141.4, hundreds: 2, fifties: 9, highest: '106*' }),
    },
    leagues: {
      ipl: f(152, 3288, 35.74, 0, { strikeRate: 139.5, hundreds: 1, fifties: 14, highest: '101' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'tristan stubbs': {
    name: 'Tristan Stubbs',
    country: 'South Africa',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Aug 14, 2000 • Knysna',
    jerseyNumber: 30,
    summary:
      'All-format Proteas talent averaging 39.20 at 151.23 SR in the IPL alongside two Test centuries.',
    signatureShots: ['Reverse Lap', 'Power Lofts vs Pace'],
    international: {
      test: f(15, 792, 30.46, 0, { hundreds: 2, fifties: 3, highest: '122' }),
      odi: f(20, 625, 36.76, 0, { hundreds: 2, fifties: 4, highest: '136' }),
      t20i: f(53, 986, 30.81, 0, { strikeRate: 133.2, fifties: 2, highest: '76' }),
    },
    leagues: {
      ipl: f(46, 980, 39.2, 4, { strikeRate: 151.23, fifties: 5, highest: '71*' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'marco jansen': {
    name: 'Marco Jansen',
    country: 'South Africa',
    role: 'Pace All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Left-arm fast',
    born: 'May 1, 2000 • Klerksdorp',
    jerseyNumber: 70,
    summary:
      '6’8” left-arm quick with 109 Test wickets at 21.23 avg (best 7/13) and lower-order power.',
    signatureShots: ['Steep High-Release Bounce', 'Swinging Full Length'],
    international: {
      test: f(26, 897, 27.18, 109, { fifties: 7, bowlingAvg: 21.23, bestBowling: '7/13' }),
      odi: f(34, 647, 26.95, 52, { fifties: 3, bowlingAvg: 33.78, bestBowling: '5/39' }),
      t20i: f(30, 268, null, 33, { highest: '55*', bowlingAvg: 29.75, bestBowling: '4/22' }),
    },
    leagues: {
      ipl: f(21, null, null, 25, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'keshav maharaj': {
    name: 'Keshav Maharaj',
    country: 'South Africa',
    role: 'Left-arm Spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    born: 'Feb 7, 1990 • Durban',
    jerseyNumber: 16,
    summary:
      'South Africa’s premier Test spinner with 220 Test wickets and 4.74 ODI economy.',
    signatureShots: ['Flight & Overspin', 'Drifting Arm Ball'],
    international: {
      test: f(63, 1369, 15.55, 220, { fifties: 6, bowlingAvg: 29.55, bestBowling: '9/129' }),
      odi: f(61, null, null, 83, { bowlingAvg: 29.89, economy: 4.74, bestBowling: '5/33' }),
      t20i: f(54, null, null, 55, { bowlingAvg: 26.3, economy: 7.52, bestBowling: '3/24' }),
    },
    leagues: {
      ipl: f(3, null, null, 2, { economy: 6.5 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'kagiso rabada': {
    name: 'Kagiso Rabada',
    country: 'South Africa',
    role: 'Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'May 25, 1995 • Johannesburg',
    jerseyNumber: 25,
    summary:
      'Strike pace icon with 362 Test wickets at 21.87 avg and 148 IPL wickets at 22.69 avg.',
    signatureShots: ['Heavy Seam-Up In-Nipper', '145kmh Yorker'],
    international: {
      test: f(76, 1176, 12.78, 362, { bowlingAvg: 21.87, economy: 3.35, bestBowling: '7/112' }),
      odi: f(106, 401, 14.85, 168, { bowlingAvg: 27.45, economy: 5.08, bestBowling: '6/16' }),
      t20i: f(79, 184, 14.15, 83, { bowlingAvg: 28.65, economy: 8.41, bestBowling: '3/18' }),
    },
    leagues: {
      ipl: f(101, 262, 12.48, 148, { bowlingAvg: 22.69, economy: 8.8, bestBowling: '4/21' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'anrich nortje': {
    name: 'Anrich Nortje',
    country: 'South Africa',
    role: 'Express Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Nov 16, 1993 • Uitenhage',
    jerseyNumber: 20,
    summary:
      '150km/h express quick with 80+ Test wickets, 56 T20I wickets, and 61 IPL scalps.',
    signatureShots: ['High-Octane Speed Seam', 'Cross-seam Slower Ball'],
    international: {
      test: f(22, null, null, 80, { bowlingAvg: 26.18, bestBowling: '6/56' }),
      odi: f(23, null, null, 39, { bowlingAvg: 25.97, bestBowling: '4/51' }),
      t20i: f(47, null, null, 56, { bowlingAvg: 21.19, economy: 7.29, bestBowling: '4/7' }),
    },
    leagues: {
      ipl: f(49, null, null, 61, { bowlingAvg: 27.8, economy: 9.09, bestBowling: '3/33' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'tabraiz shamsi': {
    name: 'Tabraiz Shamsi',
    country: 'South Africa',
    role: 'Left-arm Wrist Spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Left-arm wrist spin',
    born: 'Feb 18, 1990 • Johannesburg',
    jerseyNumber: 90,
    summary:
      '89 T20I wickets at 20.90 avg and 7.40 economy.',
    signatureShots: ['Wrong-un', 'Round-the-Wicket Slider'],
    international: {
      test: f(2, null, null, 6, { bowlingAvg: 46.33, bestBowling: '3/91' }),
      odi: f(55, null, null, 73, { bowlingAvg: 34.38, economy: 5.58, bestBowling: '5/49' }),
      t20i: f(70, null, null, 89, { bowlingAvg: 20.9, economy: 7.4, bestBowling: '5/24' }),
    },
    leagues: {
      ipl: f(5, null, null, 3, { economy: 9.05 }),
    },
    domestic: { firstClass: null, listA: null },
  },

  // === IPL STARS & INDIAN DOMESTIC (MI, CSK, RCB, KKR, MUM, KAR) ===
  'ms dhoni': {
    name: 'MS Dhoni',
    country: 'India',
    role: 'Wicketkeeper-Batter & Icon',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Jul 7, 1981 • Ranchi',
    jerseyNumber: 7,
    summary:
      '10,773 ODI runs at 50.57 avg, 5,243 IPL runs, and three ICC trophies as captain.',
    signatureShots: ['Helicopter Shot', 'Lightning Stumping', 'Ice-Cold Last-Over Finish'],
    international: {
      test: f(90, 4876, 38.09, 0, { hundreds: 6, fifties: 33 }),
      odi: f(350, 10773, 50.57, 1, { hundreds: 10, fifties: 73 }),
      t20i: f(98, 1617, 37.6, 0, { strikeRate: 126.13, fifties: 2 }),
    },
    leagues: {
      ipl: f(260, 5243, 39.12, 0, { strikeRate: 137.54, fifties: 24 }),
    },
    domestic: {
      firstClass: f(131, 7038, 36.84, 0, { hundreds: 9, fifties: 47 }),
      listA: null,
    },
  },
  'kl rahul': {
    name: 'KL Rahul',
    country: 'India',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Apr 18, 1992 • Bengaluru',
    jerseyNumber: 1,
    summary:
      'All-format Indian classy stroke-maker with 13 Test tons, 51.73 ODI avg, and 5,815 IPL runs.',
    signatureShots: ['Whip off Pads', 'Inside-Out Loft', 'Text-Book Cover Drive'],
    international: {
      test: f(71, 4424, 37.49, 0, { hundreds: 13, fifties: 21 }),
      odi: f(104, 3570, 51.73, 0, { hundreds: 9, fifties: 20 }),
      t20i: f(72, 2265, 37.75, 0, { strikeRate: 139.21, hundreds: 2, fifties: 22 }),
    },
    leagues: {
      ipl: f(160, 5815, 46.15, 0, { strikeRate: 139.15, hundreds: 4, fifties: 48 }),
    },
    domestic: {
      firstClass: f(124, 9237, 45.05, 0, { hundreds: 26, fifties: 42 }),
      listA: null,
    },
  },
  'shreyas iyer': {
    name: 'Shreyas Iyer',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Dec 6, 1994 • Mumbai',
    jerseyNumber: 96,
    summary:
      'Champion IPL & Mumbai skipper with 45.45 ODI average, 4,229+ IPL runs, and 6,408 FC runs.',
    signatureShots: ['Spin-Targeting Loft', 'Flat Pull'],
    international: {
      test: f(14, 811, 36.86, 0, { hundreds: 1, fifties: 5 }),
      odi: f(82, 3136, 45.45, 0, { hundreds: 5, fifties: 24 }),
      t20i: f(77, 1820, 31.38, 0, { strikeRate: 141.9, hundreds: 1, fifties: 11 }),
    },
    leagues: {
      ipl: f(147, 4229, 35.84, 0, { strikeRate: 136.73, hundreds: 1, fifties: 31 }),
    },
    domestic: {
      firstClass: f(83, 6408, 47.82, 0, { hundreds: 15, fifties: 33 }),
      listA: null,
    },
  },
  'ishan kishan': {
    name: 'Ishan Kishan',
    country: 'India',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Jul 18, 1998 • Patna',
    jerseyNumber: 32,
    summary:
      'ODI 210 double-centurion with 3,600 IPL runs and 2,016 T20I runs.',
    signatureShots: ['Slog Sweep over Midwicket', 'Pull off Quick Bowlers'],
    international: {
      test: f(2, 78, 78.0, 0, { fifties: 1, highest: '52*' }),
      odi: f(33, 1140, 42.3, 0, { strikeRate: 103.06, hundreds: 2, fifties: 7, highest: '210' }),
      t20i: f(69, 2016, 31.02, 0, { strikeRate: 149.22, hundreds: 1, fifties: 14, highest: '103' }),
    },
    leagues: {
      ipl: f(134, 3600, 30.25, 0, { strikeRate: 143.54, hundreds: 1, fifties: 23, highest: '106' }),
    },
    domestic: {
      firstClass: f(65, 4100, 41.0, 0, { hundreds: 10, highest: '273' }),
      listA: f(122, 4197, 39.22, 0, { strikeRate: 99.62, hundreds: 8, highest: '210' }),
    },
  },
  'tilak varma': {
    name: 'Tilak Varma',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Nov 8, 2002 • Hyderabad',
    jerseyNumber: 9,
    summary:
      'Two T20I hundreds averaging 43.11 alongside 57+ First-Class average for Hyderabad.',
    signatureShots: ['Pick-up Flick over Square', 'Sweep vs Spinners'],
    international: {
      test: null,
      odi: f(5, 68, 22.66, 0, { fifties: 1 }),
      t20i: f(75, 1940, 43.11, 2, { strikeRate: 147.28, hundreds: 2, fifties: 11 }),
    },
    leagues: {
      ipl: f(69, 1883, 36.21, 0, { strikeRate: 144.07, hundreds: 1, fifties: 10 }),
    },
    domestic: {
      firstClass: f(25, 1828, 57.12, 8, { hundreds: 8, highest: '121' }),
      listA: f(55, 2360, 49.0, 12, { hundreds: 7, highest: '156*' }),
    },
  },
  'naman dhir': {
    name: 'Naman Dhir',
    country: 'India',
    role: 'All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Dec 31, 1999 • Ambala',
    jerseyNumber: 19,
    summary:
      'Emerging Indian finisher with 710 IPL runs across 37 matches plus international white-ball caps.',
    signatureShots: ['Loft over Extra Cover', 'Darted Off-Break'],
    international: {
      test: null,
      odi: f(8, 90, null, 3, {}),
      t20i: f(10, 176, null, 5, {}),
    },
    leagues: {
      ipl: f(37, 710, null, 7, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'nehal wadhera': {
    name: 'Nehal Wadhera',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Sep 4, 2000 • Ludhiana',
    jerseyNumber: 12,
    summary:
      'Clean-hitting left-hand middle-order batter with 784 IPL runs.',
    signatureShots: ['Slog Sweep', 'Crack past Point'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(48, 784, null, 0, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'tim seifert': {
    name: 'Tim Seifert',
    country: 'New Zealand',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Dec 14, 1994 • Whanganui',
    jerseyNumber: 43,
    summary:
      'T20 specialist with 2,408 T20I runs at 146.74 strike rate for New Zealand.',
    signatureShots: ['Lap over Short Fine', 'Straight Ramp'],
    international: {
      test: null,
      odi: f(9, 169, 24.14, 0, { highest: '58' }),
      t20i: f(95, 2408, 30.87, 0, { strikeRate: 146.74, highest: '97*' }),
    },
    leagues: {
      ipl: f(6, 45, 7.5, 0, { strikeRate: 109.76, highest: '21' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'romario shepherd': {
    name: 'Romario Shepherd',
    country: 'West Indies',
    role: 'Pace All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Nov 26, 1994 • Georgetown',
    jerseyNumber: 16,
    summary:
      'Brutal finisher striking at 175.16 in IPL alongside 82 T20I wickets.',
    signatureShots: ['Power Cleared Long-On', 'Heavy Length Seam'],
    international: {
      test: null,
      odi: f(42, 455, 17.5, 34, { strikeRate: 104.36, fifties: 1, highest: '50', bowlingAvg: 42.06, economy: 5.49, bestBowling: '3/37' }),
      t20i: f(85, 950, 27.94, 82, { strikeRate: 147.29, fifties: 1, highest: '52*', bowlingAvg: 29.37, economy: 10.17, bestBowling: '5/20' }),
    },
    leagues: {
      ipl: f(33, 268, 24.36, 17, { strikeRate: 175.16, fifties: 1, highest: '53', bowlingAvg: 41.53, economy: 11.77, bestBowling: '3/54' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'gerald coetzee': {
    name: 'Gerald Coetzee',
    country: 'South Africa',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Oct 2, 2000 • Bloemfontein',
    jerseyNumber: 62,
    summary:
      'Aggressive South African pace threat averaging 24.15 with the ball in ODIs.',
    signatureShots: ['Skiddy Bouncer', 'Late Tail Seam'],
    international: {
      test: f(5, 68, 9.71, 15, { bowlingAvg: 27.13, economy: 3.99, bestBowling: '3/37' }),
      odi: f(16, 63, 7.88, 34, { bowlingAvg: 24.15, economy: 6.41, bestBowling: '4/44' }),
      t20i: f(18, 128, 10.67, 22, { bowlingAvg: 25.91, economy: 9.24, bestBowling: '3/31' }),
    },
    leagues: {
      ipl: f(14, 31, 5.17, 15, { bowlingAvg: 31.47, economy: 10.37, bestBowling: '4/34' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'piyush chawla': {
    name: 'Piyush Chawla',
    country: 'India',
    role: 'Leg-spinner',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Dec 24, 1988 • Aligarh',
    jerseyNumber: 3,
    summary:
      'Veteran World Cup winner with 446 First-Class wickets and one of IPL’s top all-time wicket-takers.',
    signatureShots: ['Stealthy Googly', 'Skiddy Flighted Legbreak'],
    international: {
      test: f(3, 6, null, 7, {}),
      odi: f(25, 38, null, 32, {}),
      t20i: f(7, 0, null, 4, {}),
    },
    leagues: { ipl: null },
    domestic: {
      firstClass: f(137, 5486, null, 446, {}),
      listA: null,
    },
  },
  'shreyas gopal': {
    name: 'Shreyas Gopal',
    country: 'India',
    role: 'Leg-spin All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Sep 4, 1993 • Bengaluru',
    jerseyNumber: 19,
    summary:
      'Karnataka Ranji stalwart with ~280+ FC wickets, ~3,800+ FC runs, and an IPL hat-trick.',
    signatureShots: ['Deceptive Wrong-un', 'Clean Lower-Order Sweep'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(52, 180, 12.86, 52, { strikeRate: 106.51, highest: '24', bowlingAvg: 25.94, economy: 8.16, bestBowling: '4/16' }),
    },
    domestic: {
      firstClass: f(94, 3840, 34.4, 284, { hundreds: 6, fifties: 17, highest: '161', bowlingAvg: 28.4, economy: 3.48 }),
      listA: f(81, 1070, 29.0, 126, { fifties: 4, highest: '64', bowlingAvg: 24.9, economy: 5.15, bestBowling: '5/19' }),
    },
  },
  'akash madhwal': {
    name: 'Akash Madhwal',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Nov 25, 1993 • Roorkee',
    jerseyNumber: 5,
    summary:
      'Holds best bowling figures by an uncapped player in IPL history (5/5 vs LSG).',
    signatureShots: ['Pinpoint Death Yorker', 'Wide-of-Crease Cutter'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(17, 8, null, 23, { economy: 10.06, bestBowling: '5/5' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'nuwan thushara': {
    name: 'Nuwan Thushara',
    country: 'Sri Lanka',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast (sling)',
    born: 'Aug 6, 1994 • Elpitiya',
    jerseyNumber: 53,
    summary:
      'Sling-action T20I threat with 41 T20I scalps including a 5/20 haul.',
    signatureShots: ['Low-Release Inswing Yorker', 'Round-Arm Slower'],
    international: {
      test: null,
      odi: null,
      t20i: f(36, 12, null, 41, { economy: 8.23, bestBowling: '5/20' }),
    },
    leagues: {
      ipl: f(8, 0, null, 9, { economy: 9.43, bestBowling: '3/19' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'ruturaj gaikwad': {
    name: 'Ruturaj Gaikwad',
    country: 'India',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jan 31, 1997 • Pune',
    jerseyNumber: 31,
    summary:
      'Orange Cap winner with 2,839 IPL runs and an extraordinary 57+ List A average (21 tons).',
    signatureShots: ['Graceful Inside-Out Loft', 'Text-Book Straight Drive'],
    international: {
      test: f(2, 25, 12.5, 0, {}),
      odi: f(14, 352, 32.0, 0, { hundreds: 1, fifties: 1 }),
      t20i: f(23, 633, 39.56, 0, { strikeRate: 135.64, hundreds: 1, fifties: 4 }),
    },
    leagues: {
      ipl: f(85, 2839, 38.36, 0, { strikeRate: 135.64, hundreds: 2, fifties: 20 }),
    },
    domestic: {
      firstClass: f(47, 3370, 44.9, 0, { hundreds: 9, highest: '195' }),
      listA: f(108, 5440, 57.5, 0, { strikeRate: 100.4, hundreds: 21, highest: '220*' }),
    },
  },
  'devon conway': {
    name: 'Devon Conway',
    country: 'New Zealand',
    role: 'Opening Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Jul 8, 1991 • Johannesburg',
    jerseyNumber: 88,
    summary:
      'Double-centurion on Test debut with over 3,100 Test runs and 10,442 First-Class runs.',
    signatureShots: ['Check Cover Drive', 'Sweep past Square'],
    international: {
      test: f(40, 3127, null, 0, {}),
      odi: f(43, 1692, null, 0, {}),
      t20i: f(69, 1839, null, 0, {}),
    },
    leagues: { ipl: null },
    domestic: {
      firstClass: f(151, 10442, null, 9, {}),
      listA: null,
    },
  },
  'ajinkya rahane': {
    name: 'Ajinkya Rahane',
    country: 'India',
    role: 'Top-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Jun 6, 1988 • Ashwi KD',
    jerseyNumber: 27,
    summary:
      '85 Tests (5,077 runs), 205 First-Class games (14,209 runs), and 5,000+ IPL runs.',
    signatureShots: ['Back-foot Punch', 'Loft over Mid-On vs Pace'],
    international: {
      test: f(85, 5077, 38.46, 0, { hundreds: 12, fifties: 26 }),
      odi: f(90, 2962, 35.26, 0, { hundreds: 3, fifties: 24 }),
      t20i: f(20, 375, 20.83, 0, { fifties: 1 }),
    },
    leagues: {
      ipl: f(185, 5000, 30.0, 1, { hundreds: 2 }),
    },
    domestic: {
      firstClass: f(205, 14209, 44.96, 1, { hundreds: 42, fifties: 59 }),
      listA: null,
    },
  },
  'shivam dube': {
    name: 'Shivam Dube',
    country: 'India',
    role: 'All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Jun 26, 1993 • Mumbai',
    jerseyNumber: 25,
    summary:
      'Spin-destroying left-hander with 2,129 IPL runs at 145.42 SR and 1,178 T20I runs at nearly 150 SR.',
    signatureShots: ['Standing Straight Six vs Spin', 'Cross-seam Cutter'],
    international: {
      test: null,
      odi: f(6, 43, 8.6, 3, { strikeRate: 87.76, highest: '25', bowlingAvg: 55.0, economy: 5.53 }),
      t20i: f(82, 1178, 28.05, 40, { strikeRate: 149.87, fifties: 6, highest: '66', bowlingAvg: 27.15, economy: 9.7, bestBowling: '3/4' }),
    },
    leagues: {
      ipl: f(92, 2129, 31.31, 6, { strikeRate: 145.42, fifties: 10, bowlingAvg: 46.17, economy: 10.79 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'sameer rizvi': {
    name: 'Sameer Rizvi',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Dec 6, 2003 • Meerut',
    jerseyNumber: 1,
    summary:
      'Clean-striking UP middle-order batter with 424 IPL runs at 144.71 SR.',
    signatureShots: ['Lofted Slog Sweep', 'Extra-Cover Drive'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(24, 424, 30.29, 0, { strikeRate: 144.71, fifties: 3, highest: '90' }),
    },
    domestic: {
      firstClass: f(9, 152, 11.69, 0, { highest: '30' }),
      listA: f(22, 480, 39.0, 0, { hundreds: 1, fifties: 4, highest: '105' }),
    },
  },
  'shardul thakur': {
    name: 'Shardul Thakur',
    country: 'India',
    role: 'Bowling All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Oct 16, 1991 • Palghar',
    jerseyNumber: 54,
    summary:
      'Golden-arm partnership breaker and Mumbai Ranji leader with 300+ First-Class wickets.',
    signatureShots: ['Knuckle-Ball', 'Wicket-Taking Short Ball', 'Lower-Order Hook'],
    international: {
      test: f(11, 331, 20.68, 31, { fifties: 4, bowlingAvg: 28.09 }),
      odi: f(47, 329, 17.31, 65, { bowlingAvg: 31.1, bestBowling: '4/37' }),
      t20i: f(25, 69, null, 33, { bowlingAvg: 23.39, economy: 9.15 }),
    },
    leagues: {
      ipl: f(95, 300, null, 100, {}),
    },
    domestic: {
      firstClass: f(95, 2828, 31.77, 315, { bowlingAvg: 26.5 }),
      listA: f(110, 950, null, 165, { bowlingAvg: 27.3, economy: 5.73 }),
    },
  },
  'deepak chahar': {
    name: 'Deepak Chahar',
    country: 'India',
    role: 'Swing Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    born: 'Aug 7, 1992 • Agra',
    jerseyNumber: 90,
    summary:
      'Powerplay swing ace who owns 6/7 in T20Is and 8/10 in First-Class cricket.',
    signatureShots: ['Two-Way New-Ball Swing', 'Slower Back-of-Hand'],
    international: {
      test: null,
      odi: f(13, 204, 40.8, 16, { fifties: 2, bowlingAvg: 28.25, bestBowling: '3/27' }),
      t20i: f(25, null, null, 31, { bowlingAvg: 24.13, economy: 8.31, bestBowling: '6/7' }),
    },
    leagues: {
      ipl: f(81, 100, null, 76, { bestBowling: '4/13' }),
    },
    domestic: {
      firstClass: f(57, 1250, 19.53, 156, { bowlingAvg: 33.65, bestBowling: '8/10' }),
      listA: f(67, 750, null, 95, { bowlingAvg: 27.58, economy: 5.35 }),
    },
  },
  'tushar deshpande': {
    name: 'Tushar Deshpande',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    born: 'May 15, 1995 • Mumbai',
    jerseyNumber: 97,
    summary:
      '55 IPL wickets alongside 97 First-Class scalps for Mumbai.',
    signatureShots: ['Hard-Length Hit-the-Deck Seam', 'Wide Cutter'],
    international: {
      test: null,
      odi: null,
      t20i: f(2, 0, null, 2, {}),
    },
    leagues: {
      ipl: f(53, 54, null, 55, {}),
    },
    domestic: {
      firstClass: f(36, 511, null, 97, {}),
      listA: f(40, 51, null, 51, {}),
    },
  },
  'rajat patidar': {
    name: 'Rajat Patidar',
    country: 'India',
    role: 'Top-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jun 1, 1993 • Indore',
    jerseyNumber: 97,
    summary:
      'Spin destroyer striking at 164.49 in IPL cricket alongside 16+ First-Class tons for Madhya Pradesh.',
    signatureShots: ['Inside-Out Drive over Spin', 'Whipped Six over Midwicket'],
    international: {
      test: f(3, 63, 10.5, 0, { highest: '32' }),
      odi: f(1, 22, 22.0, 0, { strikeRate: 137.5, highest: '22' }),
      t20i: null,
    },
    leagues: {
      ipl: f(57, 1612, 33.58, 0, { strikeRate: 164.49, highest: '112' }),
    },
    domestic: {
      firstClass: f(65, 4590, 45.5, 0, { hundreds: 16, highest: '205*' }),
      listA: f(68, 2390, 37.6, 0, { strikeRate: 98.4, hundreds: 4, highest: '158' }),
    },
  },
  'jitesh sharma': {
    name: 'Jitesh Sharma',
    country: 'India',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Oct 22, 1993 • Amravati',
    jerseyNumber: 99,
    summary:
      'Fearless Indian finisher with 16 T20I caps, 71 IPL matches, and 1,533 List A runs.',
    signatureShots: ['Uppercut over Third Man', 'Square Cut'],
    international: {
      test: null,
      odi: null,
      t20i: f(16, 162, null, 0, {}),
    },
    leagues: {
      ipl: f(71, 1000, null, 0, {}),
    },
    domestic: {
      firstClass: f(18, 661, null, 0, {}),
      listA: f(56, 1533, null, 0, {}),
    },
  },
  'krunal pandya': {
    name: 'Krunal Pandya',
    country: 'India',
    role: 'All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    born: 'Mar 24, 1991 • Ahmedabad',
    jerseyNumber: 24,
    summary:
      'Experienced match-winner with 1,982 IPL runs and 107 IPL wickets at 7.57 economy.',
    signatureShots: ['Skiddy Bouncer-Style Dart', 'Clean Sweep vs Spin'],
    international: {
      test: null,
      odi: f(5, 130, 65.0, 2, { highest: '58*', bowlingAvg: 111.5, bestBowling: '1/26' }),
      t20i: f(19, 124, 24.8, 15, { highest: '26*', bowlingAvg: 36.93, economy: 8.11, bestBowling: '4/36' }),
    },
    leagues: {
      ipl: f(158, 1982, 23.32, 107, { strikeRate: 133.83, highest: '86', economy: 7.57, bestBowling: '4/45' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'bhuvneshwar kumar': {
    name: 'Bhuvneshwar Kumar',
    country: 'India',
    role: 'Swing Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    born: 'Feb 5, 1990 • Meerut',
    jerseyNumber: 15,
    summary:
      'Two-time Purple Cap winner with 294 international wickets, 231 First-Class wickets, and 180+ IPL scalps.',
    signatureShots: ['Banana Outswing', 'Laser Knuckle-Ball Yorker'],
    international: {
      test: f(21, 552, null, 63, { fifties: 3, bowlingAvg: 26.09, bestBowling: '6/82' }),
      odi: f(121, 552, null, 141, { bowlingAvg: 35.11, economy: 5.08, bestBowling: '5/42' }),
      t20i: f(87, null, null, 90, { bowlingAvg: 23.1, economy: 6.96, bestBowling: '5/4' }),
    },
    leagues: {
      ipl: f(176, 300, null, 181, {}),
    },
    domestic: {
      firstClass: f(72, 2440, 26.6, 231, { bowlingAvg: 25.5, economy: 2.8 }),
      listA: f(176, 1259, null, 230, { bowlingAvg: 29.81, economy: 4.83 }),
    },
  },
  'yash dayal': {
    name: 'Yash Dayal',
    country: 'India',
    role: 'Left-arm Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm fast-medium',
    born: 'Dec 13, 1997 • Prayagraj',
    jerseyNumber: 13,
    summary:
      'Left-arm powerplay and death bowler with 41 IPL wickets and 87 First-Class scalps.',
    signatureShots: ['Left-Arm Swing Across Righty', 'Calm Last-Over Yorker'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(43, 4, null, 41, {}),
    },
    domestic: {
      firstClass: f(31, 395, null, 87, {}),
      listA: f(23, 54, null, 36, {}),
    },
  },
  'suyash sharma': {
    name: 'Suyash Sharma',
    country: 'India',
    role: 'Leg-spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'May 15, 2003 • Delhi',
    jerseyNumber: 5,
    summary:
      'Rapid-arm-speed mystery spinner with 27 IPL wickets across 39 appearances.',
    signatureShots: ['Flat Pace Googly', 'High-Speed Slider'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(39, 0, null, 27, { economy: 8.89, bestBowling: '3/17' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'sunil narine': {
    name: 'Sunil Narine',
    country: 'West Indies',
    role: 'Spin All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'May 26, 1988 • Arima',
    jerseyNumber: 74,
    summary:
      'Three-time IPL MVP / superstar with 207 IPL wickets at 6.79 economy and ~1,820 IPL runs at 165.30 SR.',
    signatureShots: ['Knuckle Carrom Ball', 'Powerplay Pinch-Hit Six'],
    international: {
      test: f(6, 40, 8.0, 21, { highest: '22*', bowlingAvg: 40.52, economy: 3.09, bestBowling: '6/91' }),
      odi: f(65, 363, 11.0, 92, { highest: '36', bowlingAvg: 26.46, economy: 4.12, bestBowling: '6/27' }),
      t20i: f(51, 155, 10.33, 52, { strikeRate: 112.31, bowlingAvg: 21.25, economy: 6.01, bestBowling: '4/12' }),
    },
    leagues: {
      ipl: f(202, 1820, 17.33, 207, { strikeRate: 165.3, hundreds: 1, fifties: 7, bowlingAvg: 25.42, economy: 6.79, bestBowling: '5/19' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'venkatesh iyer': {
    name: 'Venkatesh Iyer',
    country: 'India',
    role: 'Batting All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Dec 25, 1994 • Indore',
    jerseyNumber: 25,
    summary:
      'Playoff match-winner with 1,677 IPL runs and ~1,840 First-Class runs for Madhya Pradesh.',
    signatureShots: ['Check Straight Six', 'High-Arm Cut'],
    international: {
      test: null,
      odi: f(2, 24, null, 0, {}),
      t20i: f(9, 133, null, 5, {}),
    },
    leagues: {
      ipl: f(68, 1677, null, 3, {}),
    },
    domestic: {
      firstClass: f(31, 1840, 38.4, 18, { highest: '174' }),
      listA: f(57, 1656, 38.1, 30, { strikeRate: 101.5, highest: '198' }),
    },
  },
  'rinku singh': {
    name: 'Rinku Singh',
    country: 'India',
    role: 'Finisher',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Oct 12, 1997 • Aligarh',
    jerseyNumber: 35,
    summary:
      '59.32 First-Class average for UP paired with 155.10 T20I strike rate and last-over heroics.',
    signatureShots: ['Down-the-Ground Cleared Six', 'Extra-Cover Whip'],
    international: {
      test: null,
      odi: f(2, 55, 27.5, 0, {}),
      t20i: f(48, 702, 36.94, 0, { strikeRate: 155.1, fifties: 3 }),
    },
    leagues: {
      ipl: f(73, 1394, 34.0, 0, { strikeRate: 145.97, fifties: 7 }),
    },
    domestic: {
      firstClass: f(57, 4034, 59.32, 0, { hundreds: 11, fifties: 23, highest: '176' }),
      listA: f(74, 2536, 51.3, 0, { strikeRate: 101.17, hundreds: 2, highest: '106' }),
    },
  },
  'andre russell': {
    name: 'Andre Russell',
    country: 'West Indies',
    role: 'Power All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Apr 29, 1988 • Kingston',
    jerseyNumber: 12,
    summary:
      '2,651 IPL runs at a 174.18 strike rate plus 123 IPL wickets.',
    signatureShots: ['100m Six over Long-On', 'Heavy Short-of-Length Seam'],
    international: {
      test: f(1, 2, 2.0, 1, { highest: '2', bowlingAvg: 104.0, economy: 4.52, bestBowling: '1/73' }),
      odi: f(56, 1034, 27.21, 70, { strikeRate: 130.22, fifties: 4, highest: '92', bowlingAvg: 31.84, economy: 5.84, bestBowling: '4/35' }),
      t20i: f(86, 1122, 22.0, 61, { strikeRate: 163.79, fifties: 3, highest: '71', bowlingAvg: 31.45, economy: 9.42, bestBowling: '3/19' }),
    },
    leagues: {
      ipl: f(140, 2651, 28.2, 123, { strikeRate: 174.18, fifties: 12, bowlingAvg: 23.28, economy: 9.51, bestBowling: '5/15' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'ramandeep singh': {
    name: 'Ramandeep Singh',
    country: 'India',
    role: 'Finishing All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Apr 13, 1997 • Chandigarh',
    jerseyNumber: 17,
    summary:
      'Explosive lower-order hitter and agile boundary fielder with 299 IPL runs at 145.85 SR.',
    signatureShots: ['Slog over Midwicket', 'Medium-Pace Seam'],
    international: {
      test: null,
      odi: null,
      t20i: f(2, 15, 15.0, 1, { strikeRate: 250.0, highest: '15', economy: 12.6 }),
    },
    leagues: {
      ipl: f(39, 299, 18.69, 7, { strikeRate: 145.85, highest: '35', economy: 10.07, bestBowling: '3/20' }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'harshit rana': {
    name: 'Harshit Rana',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Dec 22, 2001 • Delhi',
    jerseyNumber: 22,
    summary:
      'All-format Indian fast bowler with 26 ODI wickets, 16 T20I wickets, and 40 IPL scalps.',
    signatureShots: ['Deceptive Slow Cutter', 'Hard-Length Seamer'],
    international: {
      test: f(2, 7, 2.33, 4, { bowlingAvg: 50.75, economy: 4.51 }),
      odi: f(14, 124, 24.8, 26, { highest: '52', bowlingAvg: 27.38, economy: 6.22 }),
      t20i: f(14, 101, 14.42, 16, { highest: '35', bowlingAvg: 25.5, economy: 9.71 }),
    },
    leagues: {
      ipl: f(33, 59, 9.83, 40, { highest: '34', bowlingAvg: 25.72, economy: 9.51 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'varun chakaravarthy': {
    name: 'Varun Chakaravarthy',
    country: 'India',
    role: 'Mystery Spinner',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm legbreak',
    born: 'Aug 29, 1991 • Bidar',
    jerseyNumber: 29,
    summary:
      '76 T20I wickets at 17.71 avg and 111 IPL wickets at ~7.70 economy.',
    signatureShots: ['Over-Spin Carrom Ball', 'Fast Wrong-un'],
    international: {
      test: null,
      odi: f(4, null, null, 10, { bowlingAvg: 19.0 }),
      t20i: f(50, null, null, 76, { bowlingAvg: 17.71 }),
    },
    leagues: {
      ipl: f(94, null, null, 111, { economy: 7.7 }),
    },
    domestic: { firstClass: null, listA: null },
  },
  'vaibhav arora': {
    name: 'Vaibhav Arora',
    country: 'India',
    role: 'Swing Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Dec 14, 1997 • Ambala',
    jerseyNumber: 2,
    summary:
      'Powerplay new-ball swing specialist with 47 IPL wickets in 43 matches.',
    signatureShots: ['Late Outswinger', 'Early Seam Nip'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(43, 10, null, 47, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'spencer johnson': {
    name: 'Spencer Johnson',
    country: 'Australia',
    role: 'Left-arm Fast Bowler',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm fast',
    born: 'Dec 16, 1995 • Adelaide',
    jerseyNumber: 55,
    summary:
      'Left-arm 148km/h Australian quick with 21 T20I wickets in 13 games (best 5/26).',
    signatureShots: ['Express Left-Arm Angle', 'Late Reverse'],
    international: {
      test: null,
      odi: f(10, 48, 16.0, 11, { economy: 5.3, bestBowling: '3/42' }),
      t20i: f(13, 0, null, 21, { economy: 8.0, bestBowling: '5/26' }),
    },
    leagues: {
      ipl: f(12, 8, null, 7, { economy: 10.33 }),
    },
    domestic: { firstClass: null, listA: null },
  },

  // === DOMESTIC RANJI STARS (MUM & KAR) ===
  'prithvi shaw': {
    name: 'Prithvi Shaw',
    country: 'India',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Nov 9, 1999 • Thane',
    jerseyNumber: 100,
    summary:
      'Ranji triple-centurion (379) with 5,301 FC runs, 3,818 List A runs at 53.03 avg, and 1,892 IPL runs.',
    signatureShots: ['Flashy Square Cut', 'Walk-Down Punch'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(79, 1892, 23.95, 0, { strikeRate: 147.81, fifties: 14, highest: '99' }),
    },
    domestic: {
      firstClass: f(70, 5301, 44.92, 0, { hundreds: 14, fifties: 23, highest: '379' }),
      listA: f(76, 3818, 53.03, 0, { hundreds: 11, fifties: 17, highest: '244' }),
    },
  },
  'ayush mhatre': {
    name: 'Ayush Mhatre',
    country: 'India',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jul 16, 2007 • Virar, Mumbai',
    jerseyNumber: 14,
    summary:
      'Prodigious Mumbai teenager striking at 183.75 in the IPL with First-Class and List A centuries (HS 181).',
    signatureShots: ['Crack through Covers', 'Fearless Pick-up Six'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(13, 441, 33.92, 0, { strikeRate: 183.75, fifties: 3, highest: '94' }),
    },
    domestic: {
      firstClass: f(12, 606, 31.1, 0, { hundreds: 2, fifties: 1, highest: '176' }),
      listA: f(15, 702, 50.2, 0, { hundreds: 2, fifties: 3, highest: '181' }),
    },
  },
  'siddhesh lad': {
    name: 'Siddhesh Lad',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'May 23, 1992 • Mumbai',
    jerseyNumber: 9,
    summary:
      'Crisis-situation Mumbai Ranji stalwart with ~5,750 FC runs and 15 FC centuries.',
    signatureShots: ['Back-foot Defend & Drive', 'Sweep against Left-arm Spin'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(1, 15, 15.0, 0, { strikeRate: 115.38, highest: '15' }),
    },
    domestic: {
      firstClass: f(84, 5750, 44.5, 0, { hundreds: 15, fifties: 31, highest: '170' }),
      listA: f(56, 1571, 41.34, 0, { hundreds: 4, fifties: 6, highest: '129' }),
    },
  },
  'shams mulani': {
    name: 'Shams Mulani',
    country: 'India',
    role: 'Spin All-rounder',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    born: 'Mar 13, 1997 • Mumbai',
    jerseyNumber: 71,
    summary:
      'Premier Mumbai Ranji spin spearhead with ~222 FC wickets at 23.8 avg alongside ~1,950 FC runs.',
    signatureShots: ['Tight Finger-Spin Loop', 'Gritty Sweep'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(2, 1, 1.0, 0, { strikeRate: 100.0, highest: '1*', economy: 11.4 }),
    },
    domestic: {
      firstClass: f(47, 1948, 30.5, 222, { hundreds: 1, fifties: 16, highest: '100*', bowlingAvg: 23.85, bestBowling: '7/94' }),
      listA: f(45, 593, 28.0, 65, { fifties: 2, highest: '75', bowlingAvg: 28.9 }),
    },
  },
  'hardik tamore': {
    name: 'Hardik Tamore',
    country: 'India',
    role: 'Wicketkeeper-Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Wicketkeeper',
    born: 'Oct 20, 1997 • Mumbai',
    jerseyNumber: 20,
    summary:
      'Reliable Mumbai Ranji Trophy gloveman with 3 First-Class hundreds.',
    signatureShots: ['Cut Behind Square', 'Sharp Leg-side Stumping'],
    international: { test: null, odi: null, t20i: null },
    leagues: { ipl: null, note: 'Uncapped domestic keeper — has not debuted in IPL' },
    domestic: {
      firstClass: f(22, 771, 25.7, 0, { hundreds: 3, fifties: 2, highest: '115' }),
      listA: f(26, 495, 30.93, 0, { fifties: 4, highest: '93' }),
    },
  },
  'tanush kotian': {
    name: 'Tanush Kotian',
    country: 'India',
    role: 'Off-spin All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Oct 16, 1998 • Mumbai',
    jerseyNumber: 77,
    summary:
      'Ranji Trophy MVP averaging ~41 with the bat (~2,540 runs) and 25.5 with the ball (~182 FC wickets).',
    signatureShots: ['Crisp Backfoot Drive', 'Flighted Off-break'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(1, 24, 24.0, 0, { strikeRate: 77.42, highest: '24' }),
    },
    domestic: {
      firstClass: f(52, 2538, 41.2, 182, { hundreds: 2, fifties: 16, highest: '120*', bowlingAvg: 25.5, bestBowling: '8/81' }),
      listA: f(31, 226, 25.0, 25, { highest: '39*', bowlingAvg: 44.0, bestBowling: '4/31' }),
    },
  },
  'mohit avasthi': {
    name: 'Mohit Avasthi',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    born: 'Nov 18, 1992 • Mumbai',
    jerseyNumber: 34,
    summary:
      'Mumbai red-ball pace workhorse with ~114 First-Class wickets at ~23.5 avg.',
    signatureShots: ['Upright Seam Inswing', 'Bounce off Hard Length'],
    international: { test: null, odi: null, t20i: null },
    leagues: { ipl: null, note: 'Domestic specialist — has not debuted in IPL' },
    domestic: {
      firstClass: f(37, 621, 17.82, 114, { fifties: 4, highest: '69', bowlingAvg: 23.5, bestBowling: '7/52' }),
      listA: f(18, 22, 4.9, 33, { bowlingAvg: 22.0, bestBowling: '4/28' }),
    },
  },
  'royston dias': {
    name: 'Royston Dias',
    country: 'India',
    role: 'Left-arm Medium-Fast',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm medium-fast',
    born: 'Jan 30, 1993 • Vasai',
    jerseyNumber: 11,
    summary:
      'Left-arm Mumbai domestic bowler with 28 List A scalps and 26 First-Class matches.',
    signatureShots: ['Left-arm Angle Across', 'Tight White-ball Economy'],
    international: { test: null, odi: null, t20i: null },
    leagues: { ipl: null, note: 'Has not debuted in an official IPL match' },
    domestic: {
      firstClass: f(26, 197, 16.41, 40, { highest: '46*' }),
      listA: f(23, 49, 49.0, 28, { highest: '24*', economy: 5.18, bestBowling: '4/64' }),
    },
  },
  'mayank agarwal': {
    name: 'Mayank Agarwal',
    country: 'India',
    role: 'Opening Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Feb 16, 1991 • Bengaluru',
    jerseyNumber: 16,
    summary:
      'Double-centurion in Test cricket (243), Karnataka skipper, and 7,500+ First-Class runs.',
    signatureShots: ['Step-Down Hit vs Spin', 'Text-Book Cover Drive'],
    international: {
      test: f(21, 1488, 41.33, 0, { hundreds: 4, fifties: 6, highest: '243' }),
      odi: f(5, 86, 17.2, 0, {}),
      t20i: null,
    },
    leagues: {
      ipl: f(125, 2600, null, 0, { hundreds: 1, fifties: 12 }),
    },
    domestic: {
      firstClass: f(105, 7500, 48.0, 0, { hundreds: 20 }),
      listA: null,
    },
  },
  'devdutt padikkal': {
    name: 'Devdutt Padikkal',
    country: 'India',
    role: 'Top-order Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jul 7, 2000 • Edappal',
    jerseyNumber: 37,
    summary:
      'Graceful left-hander with an IPL century and 2,500+ FC runs for Karnataka.',
    signatureShots: ['High-Elbow Straight Drive', 'Flick through Midwicket'],
    international: {
      test: f(2, 60, null, 0, {}),
      odi: f(2, 50, null, 0, {}),
      t20i: f(2, 38, null, 0, {}),
    },
    leagues: {
      ipl: f(64, 1550, null, 0, { hundreds: 1, fifties: 9 }),
    },
    domestic: {
      firstClass: f(36, 2500, 44.0, 0, { hundreds: 7 }),
      listA: null,
    },
  },
  'karun nair': {
    name: 'Karun Nair',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Dec 6, 1991 • Jodhpur',
    jerseyNumber: 69,
    summary:
      'Test triple-centurion (303* vs England) averaging 62.33 in Tests alongside 7,500+ FC runs.',
    signatureShots: ['Late Cut', 'Cover Drive', 'Sweep Shot'],
    international: {
      test: f(6, 374, 62.33, 0, { hundreds: 1, highest: '303*' }),
      odi: f(2, 46, 23.0, 0, {}),
      t20i: null,
    },
    leagues: {
      ipl: f(76, 1496, null, 0, { fifties: 10 }),
    },
    domestic: {
      firstClass: f(105, 7500, 48.0, 0, { hundreds: 20 }),
      listA: null,
    },
  },
  'r smaran': {
    name: 'Smaran Ravichandran (R Smaran)',
    country: 'India',
    role: 'Left-hand Middle-order Batter',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Jul 27, 2003 • Bengaluru',
    jerseyNumber: 29,
    summary:
      'Prolific Karnataka prodigy averaging 70+ in First-Class cricket (7–8 tons, HS 227) and 50+ in List A.',
    signatureShots: ['On-Rise Cover Drive', 'Patient Spin Accumulation'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(6, 19, 6.33, 0, { strikeRate: 76.0, highest: '9' }),
    },
    domestic: {
      firstClass: f(20, 1850, 72.8, 0, { hundreds: 7, fifties: 5, highest: '227' }),
      listA: f(20, 713, 54.5, 0, { hundreds: 3, fifties: 3, highest: '115' }),
    },
  },
  'manish pandey': {
    name: 'Manish Pandey',
    country: 'India',
    role: 'Middle-order Batter',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Sep 10, 1989 • Nainital',
    jerseyNumber: 21,
    summary:
      'First Indian IPL centurion (114*), 4,012 IPL runs, and ~7,973 FC runs at 50.78 avg.',
    signatureShots: ['Whip through Midwicket', 'Lofted Extra Cover Drive'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(180, 4012, 29.5, 0, { strikeRate: 121.83, hundreds: 1, fifties: 22, highest: '114*' }),
    },
    domestic: {
      firstClass: f(118, 7973, 50.78, 0, { hundreds: 25, fifties: 32, highest: '238' }),
      listA: f(192, 6310, 45.39, 0, { hundreds: 10, fifties: 39, highest: '142*' }),
    },
  },
  'krishnappa gowtham': {
    name: 'Krishnappa Gowtham',
    country: 'India',
    role: 'Off-spin All-rounder',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm offbreak',
    born: 'Oct 20, 1988 • Bengaluru',
    jerseyNumber: 4,
    summary:
      'Karnataka off-spinner with 116 First-Class wickets and clean lower-order power hitting.',
    signatureShots: ['Over-Spin Bounce', 'Clean Slog Six'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(36, 80, null, 21, { strikeRate: 140.0, highest: '23', bowlingAvg: 38.48, economy: 8.24, bestBowling: '2/12' }),
    },
    domestic: {
      firstClass: f(32, 737, 18.89, 116, { hundreds: 1, fifties: 2, highest: '149', bowlingAvg: 25.56, bestBowling: '7/72' }),
      listA: f(32, 400, 21.05, 51, { fifties: 1, highest: '57*', bowlingAvg: 25.62, bestBowling: '5/28' }),
    },
  },
  'vidwath kaverappa': {
    name: 'Vidwath Kaverappa',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    born: 'Feb 25, 1999 • Gondibedu, Coorg',
    jerseyNumber: 65,
    summary:
      'Lethal Karnataka seam spearhead averaging ~20 in First-Class (100+ wickets) and ~17 in List A.',
    signatureShots: ['New-Ball Nip-Backer', 'Corridor Outswinger'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(1, 0, null, 2, { bowlingAvg: 18.0, economy: 9.0, bestBowling: '2/36' }),
    },
    domestic: {
      firstClass: f(27, 148, 7.8, 101, { highest: '37', bowlingAvg: 20.5, economy: 2.66, bestBowling: '7/53' }),
      listA: f(22, 29, 12.0, 44, { highest: '19', bowlingAvg: 17.4, economy: 4.33, bestBowling: '5/17' }),
    },
  },
  'prasidh krishna': {
    name: 'Prasidh Krishna',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    born: 'Feb 19, 1996 • Bengaluru',
    jerseyNumber: 24,
    summary:
      'High-arm-release speedster with 50 ODI wickets (26.62 avg) and 25 Test scalps.',
    signatureShots: ['Heavy Hit-the-Deck Bounce', 'Skiddy Seamer'],
    international: {
      test: f(7, 10, 2.0, 25, { bowlingAvg: 34.08, economy: 4.63 }),
      odi: f(28, 2, 0.66, 50, { bowlingAvg: 26.62 }),
      t20i: f(8, 2, null, 9, { bowlingAvg: 38.56, economy: 11.19 }),
    },
    leagues: {
      ipl: f(78, null, null, 55, {}),
    },
    domestic: { firstClass: null, listA: null },
  },
  'vyshak vijaykumar': {
    name: 'Vyshak Vijaykumar',
    country: 'India',
    role: 'Fast Bowler',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    born: 'Jan 31, 1997 • Bengaluru',
    jerseyNumber: 13,
    summary:
      'Karnataka pace spearhead with 112 First-Class wickets (plus an FC century) and 26 IPL scalps.',
    signatureShots: ['Wide-Crease Knuckle Ball', 'Yorker Slower Blend'],
    international: { test: null, odi: null, t20i: null },
    leagues: {
      ipl: f(26, 16, 8.0, 26, { strikeRate: 100.0, highest: '13*', bowlingAvg: 34.85, economy: 10.47, bestBowling: '3/20' }),
    },
    domestic: {
      firstClass: f(30, 553, 16.3, 112, { hundreds: 1, fifties: 1, highest: '103*', bowlingAvg: 24.75, economy: 3.16, bestBowling: '5/59' }),
      listA: f(27, 111, 20.2, 39, { fifties: 1, highest: '54', bowlingAvg: 33.7, economy: 6.03, bestBowling: '4/22' }),
    },
  },
};

export function getPlayerCareerBio(name: string): PlayerCareerBio {
  const key = name.trim().toLowerCase();
  const exact = PLAYER_CAREER_DB[key];
  if (exact) return exact;

  const partial = Object.entries(PLAYER_CAREER_DB).find(
    ([k, v]) => key.includes(k) || k.includes(key) || v.name.toLowerCase().includes(key)
  );
  if (partial) return partial[1];

  return {
    name,
    country: 'Active Squad Member',
    role: 'Squad Cricketer',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Active bowler',
    born: 'Registered Squad',
    jerseyNumber: null,
    summary:
      'Live match telemetry below is computed strictly from persisted PostgreSQL ball records. Full career split for this player has not been indexed yet.',
    signatureShots: ['Live Match Focus'],
    international: { test: null, odi: null, t20i: null },
    leagues: { ipl: null, note: 'Career archive not indexed for this player' },
    domestic: { firstClass: null, listA: null },
  };
}
