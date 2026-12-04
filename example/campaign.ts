import { compileCampaign, type CampaignDefinition } from '../src';

export const exampleDefinition = {
  id: 'river-crossing',
  width: 760,
  height: 380,
  rules: { startingGold: 150, baseHealth: 12, waveReward: 45 },
  towers: {
    bolt: { cost: 60, damage: 4, range: 115, interval: .35 },
    mortar: { cost: 90, damage: 11, range: 155, interval: .8 },
  },
  enemies: {
    raider: { health: 8, speed: 100, reward: 7, breach: 1 },
    carrier: { health: 26, speed: 72, reward: 13, breach: 2 },
  },
  maps: [
    {
      id: 'ford', name: 'The Ford',
      routes: [[[25, 190], [206, 190], [310, 100], [492, 100], [591, 190], [733, 190]]],
      sites: [[130, 145], [233, 238], [355, 155], [469, 54], [550, 135], [641, 241]],
      waves: [
        { name: 'Scouts', groups: [{ enemy: 'raider', lane: 0, count: 5, start: 0, interval: .7 }] },
        { name: 'Crossing', groups: [
          { enemy: 'raider', lane: 0, count: 7, start: 0, interval: .65 },
          { enemy: 'carrier', lane: 0, count: 3, start: 2, interval: 1.1 },
        ] },
      ],
    },
    {
      id: 'bridge', name: 'Twin Bridges',
      routes: [
        [[25, 82], [186, 82], [309, 137], [485, 137], [580, 190], [733, 190]],
        [[25, 300], [193, 300], [310, 241], [477, 241], [580, 190], [733, 190]],
      ],
      sites: [[131, 125], [151, 255], [338, 190], [500, 187], [601, 246], [668, 145]],
      waves: [
        { name: 'Two fronts', groups: [
          { enemy: 'raider', lane: 0, count: 6, start: 0, interval: .8 },
          { enemy: 'raider', lane: 1, count: 6, start: .4, interval: .8 },
        ] },
        { name: 'Heavy column', groups: [
          { enemy: 'carrier', lane: 0, count: 4, start: 0, interval: 1.2 },
          { enemy: 'raider', lane: 1, count: 10, start: .4, interval: .5 },
        ] },
      ],
    },
  ],
} satisfies CampaignDefinition;

export const example = compileCampaign(exampleDefinition);
