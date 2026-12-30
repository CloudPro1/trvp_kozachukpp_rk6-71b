const INITIAL_CATALOG = [
  { code: 'S01', name: 'Вокзал',       x: 90,  y: 210 },
  { code: 'S02', name: 'Площадь Мира', x: 220, y: 110 },
  { code: 'S03', name: 'Центр',        x: 380, y: 140 },
  { code: 'S04', name: 'Университет',  x: 540, y: 110 },
  { code: 'S05', name: 'Парк Победы',  x: 670, y: 200 },
  { code: 'S06', name: 'Заводская',    x: 630, y: 330 },
  { code: 'S07', name: 'Стадион',      x: 470, y: 340 },
  { code: 'S08', name: 'Театр',        x: 310, y: 300 },
  { code: 'S09', name: 'Больница',     x: 150, y: 320 },
  { code: 'S10', name: 'Депо',         x: 90,  y: 390 },
  { code: 'S11', name: 'Рынок',        x: 380, y: 225 },
  { code: 'S12', name: 'Набережная',   x: 540, y: 230 }
];

const INITIAL_ADJACENCY = {
  S01: ['S02', 'S09'],
  S02: ['S03', 'S01', 'S08'],
  S03: ['S04', 'S11', 'S02'],
  S04: ['S05', 'S12', 'S03'],
  S05: ['S06', 'S04'],
  S06: ['S07', 'S12'],
  S07: ['S08', 'S11', 'S06'],
  S08: ['S09', 'S03', 'S07', 'S11'],
  S09: ['S01', 'S10', 'S08'],
  S10: ['S09'],
  S11: ['S03', 'S12', 'S08'],
  S12: ['S05', 'S04', 'S11']
};

const INITIAL_ROUTES = [
  {
    id: 'route-101',
    number: 1,
    stops: [
      { id: 'rs-1001', stopCode: 'S01' },
      { id: 'rs-1002', stopCode: 'S02' },
      { id: 'rs-1003', stopCode: 'S03' },
      { id: 'rs-1004', stopCode: 'S04' },
      { id: 'rs-1005', stopCode: 'S05' }
    ]
  },
  {
    id: 'route-102',
    number: 7,
    stops: [
      { id: 'rs-2001', stopCode: 'S03' },
      { id: 'rs-2002', stopCode: 'S11' },
      { id: 'rs-2003', stopCode: 'S12' },
      { id: 'rs-2004', stopCode: 'S04' },
      { id: 'rs-2005', stopCode: 'S03' }
    ]
  },
  {
    id: 'route-103',
    number: 14,
    stops: [
      { id: 'rs-3001', stopCode: 'S10' },
      { id: 'rs-3002', stopCode: 'S09' },
      { id: 'rs-3003', stopCode: 'S08' },
      { id: 'rs-3004', stopCode: 'S07' },
      { id: 'rs-3005', stopCode: 'S06' }
    ]
  }
];

module.exports = { INITIAL_CATALOG, INITIAL_ADJACENCY, INITIAL_ROUTES };
