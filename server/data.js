/* Land Record Rails — prototype data.
   Real: district, revenue-circle and village names (Census 2011), Assam land units,
   land classes, patta types, the ULPIN length. Synthetic: every person, plot number,
   area, order number and organisation. */
module.exports = (() => {

  // ---- Real reference data ----
  const UNITS = { sqftPerBigha: 14400, kathaPerBigha: 5, lessaPerKatha: 20, bighaPerHa: 7.475 };

  const LAND_CLASS = {
    sali: 'Sali (salitoli)',
    lahi: 'Lahi (lahitoli)',
    basti: 'Basti (homestead)',
    bari: 'Bari (garden land)',
    faringati: 'Faringati',
    roopit: 'Roopit'
  };

  const PATTA = { periodic: 'Periodic (myadi) patta', annual: 'Annual (eksonia) patta' };

  const GEO = {
    Lakhimpur: {
      script: 'Assamese',
      circles: ['North Lakhimpur', 'Bihpuria', 'Narayanpur', 'Naobaicha', 'Kadam', 'Subansiri', 'Dhakuakhana'],
      pilot: 'North Lakhimpur',
      villages: ['Ajaraguri', 'Amguri', 'Bagalijan', 'Bahadur Mout', 'Chaboti', 'Kumarkata', 'Moidamia', 'Tinikuria Sonari']
    },
    Hailakandi: {
      script: 'Bengali',
      circles: ['Hailakandi', 'Lala', 'Katlicherra', 'Algapur'],
      pilot: 'Hailakandi',
      villages: ['Bahadurpur Pt I', 'Balikandi Grant', 'Barjurai', 'Bashdahar Pt I', 'Borhailakandi Pt II', 'Chandpur', 'Dakhin Sonapur Pt I']
    }
  };

  // ---- Synthetic people (no real person) ----
  const HOLDERS = [
    { id: 'H1', name: 'Rupa Gogoi', rel: 'D/o Late Dilip Gogoi', village: 'Bagalijan', district: 'Lakhimpur', lang: 'as', mobile: '98XXXXX214', gender: 'F' },
    { id: 'H2', name: 'Jogen Hazarika', rel: 'S/o Late Tileswar Hazarika', village: 'Chaboti', district: 'Lakhimpur', lang: 'as', mobile: '94XXXXX870', gender: 'M' },
    { id: 'H3', name: 'Mamoni Hazarika', rel: 'W/o Jogen Hazarika', village: 'Chaboti', district: 'Lakhimpur', lang: 'as', mobile: '70XXXXX133', gender: 'F' },
    { id: 'H4', name: 'Bhaskar Pegu', rel: 'S/o Ramesh Pegu', village: 'Ajaraguri', district: 'Lakhimpur', lang: 'as', mobile: '88XXXXX902', gender: 'M' },
    { id: 'H5', name: 'Pranjal Bora', rel: 'S/o Hemanta Bora', village: 'Moidamia', district: 'Lakhimpur', lang: 'as', mobile: '96XXXXX451', gender: 'M' },
    { id: 'H6', name: 'Abdul Karim Laskar', rel: 'S/o Late Abdul Hai Laskar', village: 'Bashdahar Pt I', district: 'Hailakandi', lang: 'bn', mobile: '97XXXXX318', gender: 'M' },
    { id: 'H7', name: 'Nirmal Chandra Das', rel: 'S/o Late Haripada Das', village: 'Chandpur', district: 'Hailakandi', lang: 'bn', mobile: '91XXXXX046', gender: 'M' },
    { id: 'H8', name: 'Saleha Begum Barbhuiya', rel: 'W/o Late Anwar Hussain Barbhuiya', village: 'Barjurai', district: 'Hailakandi', lang: 'bn', mobile: '60XXXXX775', gender: 'F' },
    { id: 'H9', name: 'Subrata Nath', rel: 'S/o Late Gopal Nath', village: 'Balikandi Grant', district: 'Hailakandi', lang: 'bn', mobile: '93XXXXX529', gender: 'M' }
  ];

  // ---- Synthetic parcels on real villages ----
  // area as [bigha, katha, lessa]
  const PARCELS = [
    { id: 'P1', ulpin: 'AS08NL3104G245', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Bagalijan', lot: 'Lot 2',
      dag: '245', oldDag: '112', patta: '45', pattaType: 'periodic', area: [2, 4, 0], cls: 'sali',
      holders: [{ id: null, name: 'Dilip Gogoi', rel: 'S/o Late Bhaben Gogoi', share: '1/1', deceased: '2021' }],
      charges: [], pending: [{ type: 'Mutation by inheritance', by: 'Rupa Gogoi', filed: '2027-07-08', ref: 'MB4/NL/2027/1182' }],
      chapterX: false, history: true, stale: true },
    { id: 'P2', ulpin: 'AS08NL3104G318', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Bagalijan', lot: 'Lot 2',
      dag: '318', patta: '77', pattaType: 'periodic', area: [1, 2, 5], cls: 'sali',
      holders: [{ id: 'H1', name: 'Rupa Gogoi', rel: 'D/o Late Dilip Gogoi', share: '1/1' }],
      charges: [], pending: [], chapterX: false },
    { id: 'P3', ulpin: 'AS08NL3107C091', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Chaboti', lot: 'Lot 5',
      dag: '91', patta: '23', pattaType: 'periodic', area: [0, 3, 10], cls: 'bari',
      holders: [{ id: 'H2', name: 'Jogen Hazarika', rel: 'S/o Late Tileswar Hazarika', share: '1/1' }],
      charges: [], pending: [], chapterX: false },
    { id: 'P4', ulpin: 'AS08NL3107C204', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Chaboti', lot: 'Lot 5',
      dag: '204', patta: '23', pattaType: 'periodic', area: [3, 1, 0], cls: 'lahi',
      holders: [{ id: 'H2', name: 'Jogen Hazarika', rel: 'S/o Late Tileswar Hazarika', share: '1/2' },
                { id: 'H3', name: 'Mamoni Hazarika', rel: 'W/o Jogen Hazarika', share: '1/2' }],
      charges: [], pending: [], chapterX: false },
    { id: 'P5', ulpin: 'AS08NL3101A056', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Ajaraguri', lot: 'Lot 1',
      dag: '56', patta: '9', pattaType: 'periodic', area: [3, 0, 0], cls: 'sali',
      holders: [{ id: 'H4', name: 'Bhaskar Pegu', rel: 'S/o Ramesh Pegu', share: '1/1' }],
      charges: [], pending: [], chapterX: true, history: true, illustrativeBelt: true },
    { id: 'P6', ulpin: 'AS08NL3108M012', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Moidamia', lot: 'Lot 7',
      dag: '12', patta: '4', pattaType: 'periodic', area: [22, 0, 0], cls: 'roopit',
      holders: [{ id: 'H5', name: 'Pranjal Bora', rel: 'S/o Hemanta Bora', share: '1/1' }],
      charges: [], pending: [], chapterX: false },
    { id: 'P7', ulpin: 'AS22HK2104B133', district: 'Hailakandi', circle: 'Hailakandi', village: 'Bashdahar Pt I', lot: 'Lot 3',
      dag: '133', patta: '61', pattaType: 'periodic', area: [1, 0, 0], cls: 'sali',
      holders: [{ id: 'H6', name: 'Abdul Karim Laskar', rel: 'S/o Late Abdul Hai Laskar', share: '1/1' }],
      charges: [{ type: 'Crop-loan charge', with: 'Barak Valley Co-operative Bank (demo)', since: '2025-11-04' }],
      pending: [], chapterX: false },
    { id: 'P8', ulpin: 'AS22HK2106C057', district: 'Hailakandi', circle: 'Hailakandi', village: 'Chandpur', lot: 'Lot 1',
      dag: '57', patta: '12', pattaType: 'periodic', area: [2, 1, 10], cls: 'faringati',
      holders: [{ id: 'H7', name: 'Nirmal Chandra Das', rel: 'S/o Late Haripada Das', share: '1/1' }],
      charges: [], pending: [], chapterX: false, history: true },
    { id: 'P9', ulpin: 'AS22HK2103J020', district: 'Hailakandi', circle: 'Hailakandi', village: 'Barjurai', lot: 'Lot 4',
      dag: '20', patta: '8', pattaType: 'annual', area: [0, 1, 5], cls: 'basti',
      holders: [{ id: 'H8', name: 'Saleha Begum Barbhuiya', rel: 'W/o Late Anwar Hussain Barbhuiya', share: '1/1' }],
      charges: [], pending: [], chapterX: false },
    { id: 'P10', ulpin: 'AS22HK2102G301', district: 'Hailakandi', circle: 'Hailakandi', village: 'Balikandi Grant', lot: 'Lot 6',
      dag: '301', patta: '15', pattaType: 'periodic', area: [18, 2, 0], cls: 'sali',
      holders: [{ id: 'H9', name: 'Subrata Nath', rel: 'S/o Late Gopal Nath', share: '1/1' }],
      charges: [], pending: [], chapterX: false },
    // decoy record: exists only to catch scraping
    { id: 'P99', ulpin: 'AS08NL3199Z999', district: 'Lakhimpur', circle: 'North Lakhimpur', village: 'Amguri', lot: 'Lot 9',
      dag: '999', patta: '99', pattaType: 'periodic', area: [1, 0, 0], cls: 'sali',
      holders: [{ id: null, name: 'Decoy record', rel: '', share: '1/1' }], charges: [], pending: [], chapterX: false, decoy: true }
  ];

  // ---- Purposes (closed list) and the fields each may receive ----
  const FIELDS = {
    ulpin: { label: 'ULPIN', tier: 0 }, location: { label: 'District, circle, village, dag', tier: 0 },
    area: { label: 'Area (bigha-katha-lessa)', tier: 0 }, land_class: { label: 'Land class', tier: 0 },
    is_recorded_holder: { label: 'Is the applicant a recorded holder? (yes/no)', tier: 1 },
    share: { label: 'Applicant’s share', tier: 1 }, holder_name: { label: 'Recorded holder names', tier: 1 },
    patta_type: { label: 'Patta type', tier: 1 }, charges: { label: 'Recorded charges (yes/no + lender)', tier: 1 },
    pending: { label: 'Pending applications on the plot', tier: 1 }, chapter_x: { label: 'In a notified tribal belt or block?', tier: 1 },
    within_limit: { label: 'Holding under 2 ha? (yes/no only)', tier: 1 }, history: { label: 'Chain of title back to 1996', tier: 3 }
  };

  const PURPOSES = {
    P01: { name: 'Crop loan (KCC) check', as: 'শস্য ঋণ', bn: 'শস্য ঋণ', fields: ['ulpin', 'location', 'area', 'land_class', 'is_recorded_holder', 'share', 'charges', 'pending'], maxHours: 72, kind: 'one-time' },
    P02: { name: 'Land-secured loan', as: 'মাটি বন্ধকী ঋণ', bn: 'জমি বন্ধকী ঋণ', fields: ['ulpin', 'location', 'area', 'land_class', 'is_recorded_holder', 'share', 'patta_type', 'charges', 'pending', 'chapter_x'], maxHours: 24 * 365, kind: 'monitoring' },
    P03: { name: 'Change alerts for the holder', as: 'সতৰ্কবাণী', bn: 'সতর্কবার্তা', fields: ['ulpin', 'location', 'pending'], maxHours: 24 * 365, kind: 'alerts' },
    P04: { name: 'Due diligence for a sale', as: 'বিক্ৰীৰ পৰীক্ষা', bn: 'বিক্রয়ের যাচাই', fields: ['ulpin', 'location', 'area', 'holder_name', 'share', 'patta_type', 'charges', 'pending', 'chapter_x'], maxHours: 24 * 7, kind: 'one-time' },
    P05: { name: 'Title history (Time Machine)', as: 'মালিকানাৰ ইতিহাস', bn: 'মালিকানার ইতিহাস', fields: ['ulpin', 'location', 'history'], maxHours: 72, kind: 'one-time', tier: 3 },
    P06: { name: 'Scheme eligibility check', as: 'আঁচনিৰ যোগ্যতা', bn: 'প্রকল্পের যোগ্যতা', fields: ['ulpin', 'within_limit'], maxHours: 72, kind: 'one-time' }
  };

  // ---- Synthetic organisations, all on identical terms ----
  const LICENSEES = [
    { id: 'L1', name: 'Brahmaputra Rural Bank (demo)', kind: 'Lender', purposes: ['P01', 'P02'], status: 'Active', quota: 500, certified: '2027-04-02', smallHolderService: true },
    { id: 'L2', name: 'Barak Valley Co-operative Bank (demo)', kind: 'Lender', purposes: ['P01', 'P02'], status: 'Active', quota: 500, certified: '2027-04-09', smallHolderService: true },
    { id: 'L3', name: 'KhetiCredit (demo fintech)', kind: 'Fintech', purposes: ['P01', 'P06'], status: 'Active', quota: 300, certified: '2027-04-21', smallHolderService: false },
    { id: 'L4', name: 'DagCheck Legal (demo legal-tech)', kind: 'Legal-tech', purposes: ['P04', 'P05'], status: 'Active', quota: 200, certified: '2027-05-03', smallHolderService: false },
    { id: 'L5', name: 'Krishak Sahay (demo government app)', kind: 'Government app', purposes: ['P03', 'P06'], status: 'Active', quota: 300, certified: '2027-05-06', smallHolderService: true },
    { id: 'L6', name: 'SurveyMitra (demo applicant)', kind: 'Surveyor app', purposes: ['P04'], status: 'Sandbox', quota: 0, certified: null, smallHolderService: false }
  ];

  // ---- Time Machine ledgers (synthetic events on the parcels above) ----
  // Each lineage node is a dag valid between dates. Events change node states.
  const HISTORY = {
    P1: {
      title: 'Bagalijan, North Lakhimpur · today dag 245',
      script: 'Assamese',
      nodes: [
        { id: 'd112', dag: '112 (old)', from: '1996-01-01', to: '2004-11-20' },
        { id: 'd245', dag: '245', from: '2004-11-20', to: null },
        { id: 'd246', dag: '246', from: '2004-11-20', to: '2005-02-08' }
      ],
      edges: [{ from: 'd112', to: 'd245', kind: 'split' }, { from: 'd112', to: 'd246', kind: 'split' }],
      events: [
        { id: 'E1', type: 'Jamabandi entry', effective: '1996-03-12', order: '1996-03-12', entered: '2017-08-03', node: 'd112',
          state: { holders: 'Bhaben Gogoi (S/o Late Kamal Gogoi), 1/1', area: [3, 0, 0], cls: 'sali', patta: '45 · periodic' },
          src: 'Jamabandi register, vol. 3, p. 41', srcText: 'দাগ নং ১১২ · পট্টা নং ৪৫ · ভবেন গগৈ · ৩ বিঘা', readers: 2, grade: 'A' },
        { id: 'G1', type: 'Gap: register not traced', effective: '1999-01-01', until: '2003-12-31', node: 'd112', gap: true,
          src: 'Volumes for 1999–2003 not found in the Circle Office record room. Bridged: the 2004 resurvey list names the same holder as the 1996 entry', grade: 'B' },
        { id: 'E2', type: 'Resurvey: old dag 112 split', effective: '2004-11-20', order: '2004-11-20', entered: '2017-08-03', node: 'd245',
          state: { holders: 'Bhaben Gogoi, 1/1', area: [2, 4, 0], cls: 'sali', patta: '45 · periodic' },
          also: { node: 'd246', state: { holders: 'Bhaben Gogoi, 1/1', area: [0, 1, 0], cls: 'sali', patta: '45 · periodic' } },
          src: 'Resurvey old-to-new dag list, Lot 2', srcText: 'পুৰণি দাগ ১১২ → নতুন দাগ ২৪৫, ২৪৬', readers: 2, grade: 'B' },
        { id: 'E3', type: 'Acquired for road (dag 246)', effective: '2005-02-08', order: '2005-02-08', entered: '2017-08-03', node: 'd246',
          state: { holders: 'Government (PWD road)', area: [0, 1, 0], cls: 'sali', patta: '—' },
          src: 'Land acquisition order LA/12/2005 (sample)', readers: 2, grade: 'A' },
        { id: 'E4', type: 'Mutation by inheritance', effective: '2008-09-30', order: '2009-06-15', entered: '2011-01-10', node: 'd245',
          state: { holders: 'Dilip Gogoi (S/o Late Bhaben Gogoi), 1/1', area: [2, 4, 0], cls: 'sali', patta: '45 · periodic' },
          src: 'Mutation case MC 233/2009 (sample)', srcText: 'উত্তৰাধিকাৰ সূত্ৰে নামজাৰী · দিলীপ গগৈ', readers: 2, grade: 'A',
          note: 'Effective on the date of death, ordered nine months later, typed in two years after that. The three dates stay separate.' },
        { id: 'E5', type: 'Digitised on Dharitree', effective: '2017-08-03', order: '2017-08-03', entered: '2017-08-03', node: 'd245',
          state: { holders: 'Dilip Gogai (spelling as typed), 1/1', area: [2, 4, 0], cls: 'sali', patta: '45 · periodic' },
          src: 'Dharitree migration batch NL-17-08', readers: 2, grade: 'A', flag: 'Name typed as “Gogai”' },
        { id: 'E6', type: 'Name correction', effective: '2023-05-19', order: '2023-05-19', entered: '2023-05-19', node: 'd245',
          state: { holders: 'Dilip Gogoi (S/o Late Bhaben Gogoi), 1/1', area: [2, 4, 0], cls: 'sali', patta: '45 · periodic' },
          src: 'Mission Basundhara name-correction order (sample)', readers: 2, grade: 'A' }
      ],
      unrecorded: 'Dilip Gogoi died in 2021. The record still names him. Rupa Gogoi filed for inheritance mutation on 8 Jul 2027 under Mission Basundhara 4.0.'
    },
    P8: {
      title: 'Chandpur, Hailakandi · dag 57',
      script: 'Bengali',
      nodes: [{ id: 'd57', dag: '57', from: '1996-01-01', to: null }],
      edges: [],
      events: [
        { id: 'E1', type: 'Jamabandi entry', effective: '1997-04-02', order: '1997-04-02', entered: '2018-02-14', node: 'd57',
          state: { holders: 'Haripada Das (S/o Late Gour Das), 1/1', area: [2, 2, 0], cls: 'faringati', patta: '12 · periodic' },
          src: 'Jamabandi register, vol. 1, p. 88', srcText: 'দাগ নং ৫৭ · পাট্টা নং ১২ · হরিপদ দাস · ২ বিঘা ২ কাঠা', readers: 2, grade: 'A' },
        { id: 'E2', type: 'Chitha shows a different area', effective: '2001-09-10', order: '2001-09-10', entered: '2018-02-14', node: 'd57',
          state: { holders: 'Haripada Das, 1/1', area: [2, 1, 10], cls: 'faringati', patta: '12 · periodic' },
          src: 'Chitha (field register), 2001', srcText: 'দাগ ৫৭ · ২ বিঘা ১ কাঠা ১০ লেছা', readers: 2, grade: 'D',
          flag: 'Area drops by 10 lessa with no order explaining it. Sent to the Circle Office.' },
        { id: 'E3', type: 'Mutation by inheritance', effective: '2011-12-03', order: '2012-05-21', entered: '2018-02-14', node: 'd57',
          state: { holders: 'Nirmal Chandra Das (S/o Late Haripada Das), 1/1', area: [2, 1, 10], cls: 'faringati', patta: '12 · periodic' },
          src: 'Mutation case MC 517/2012 (sample)', readers: 2, grade: 'A' },
        { id: 'E4', type: 'Digitised on Dharitree', effective: '2018-02-14', order: '2018-02-14', entered: '2018-02-14', node: 'd57',
          state: { holders: 'Nirmal Chandra Das, 1/1', area: [2, 1, 10], cls: 'faringati', patta: '12 · periodic' },
          src: 'Dharitree migration batch HK-18-02', readers: 2, grade: 'A' }
      ],
      unrecorded: null
    },
    P5: {
      title: 'Ajaraguri, North Lakhimpur · dag 56 (belt status illustrative)',
      script: 'Assamese',
      nodes: [{ id: 'd56', dag: '56', from: '1996-01-01', to: null }],
      edges: [],
      events: [
        { id: 'E1', type: 'Jamabandi entry', effective: '1996-07-01', order: '1996-07-01', entered: '2017-09-11', node: 'd56',
          state: { holders: 'Ramesh Pegu, 1/1', area: [4, 0, 0], cls: 'sali', patta: '9 · periodic' },
          src: 'Jamabandi register, vol. 2, p. 17', readers: 2, grade: 'A' },
        { id: 'E2', type: 'Registered sale of 1 bigha', effective: '2012-03-15', order: '2012-03-15', entered: '2017-09-11', node: 'd56',
          state: { holders: 'Ramesh Pegu, 1/1 (3 bigha); 1 bigha sold to a trading firm', area: [3, 0, 0], cls: 'sali', patta: '9 · periodic' },
          src: 'Sale deed no. 1450/2012 (sample)', readers: 2, grade: 'B',
          flag: 'Transfer after notification to a buyer outside the protected classes. Held for officer review.' },
        { id: 'E3', type: 'Mutation by gift', effective: '2019-01-22', order: '2019-02-10', entered: '2019-02-10', node: 'd56',
          state: { holders: 'Bhaskar Pegu (S/o Ramesh Pegu), 1/1', area: [3, 0, 0], cls: 'sali', patta: '9 · periodic' },
          src: 'Mutation case MC 88/2019 (sample)', readers: 2, grade: 'A' }
      ],
      unrecorded: null
    }
  };

  return { UNITS, LAND_CLASS, PATTA, GEO, HOLDERS, PARCELS, FIELDS, PURPOSES, LICENSEES, HISTORY };
})();
