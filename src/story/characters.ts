import type { VillagerId } from '../systems/types';

export interface VillagerProfile {
  id: VillagerId;
  name: string;
  title: string;
  color: string;
  nameplateBg: string;
  borderColor: string;
  favoriteCrops: string[];
  bio: string;
  perkSummary: (hearts: number) => string;
}

export const VILLAGERS: Record<VillagerId, VillagerProfile> = {
  mei: {
    id: 'mei',
    name: 'Mei',
    title: 'The Botanist',
    color: '#3f7d52',
    nameplateBg: '#eaf7ec',
    borderColor: '#69ad7c',
    favoriteCrops: ['lavender', 'moonberry', 'sunblossom', 'carrot'],
    bio: 'Gentle, easily flustered herbalist keeping watch over the fading Ancient Heart-Tree — and quietly falling for the newcomer reviving Cloverhollow’s soil.',
    perkSummary: (h) =>
      `-${Math.min(35, Math.round(h * 3.5))}% seed cost · +${Math.round(h * 3)}% hybrid pollination`,
  },
  barnaby: {
    id: 'barnaby',
    name: 'Barnaby',
    title: 'The Carpenter',
    color: '#9e5623',
    nameplateBg: '#fdf0e2',
    borderColor: '#d4864b',
    favoriteCrops: ['pumpkin', 'turnip', 'apple', 'corn'],
    bio: 'Warm-hearted builder at the west Timber Workshop who crafts beds, sprinklers, and dream greenhouses.',
    perkSummary: (h) =>
      `-${Math.min(40, h * 4)}% cost on beds, sprinklers, beehives & greenhouse`,
  },
  sora: {
    id: 'sora',
    name: 'Sora',
    title: 'The Merchant',
    color: '#4c5f9e',
    nameplateBg: '#eef1fc',
    borderColor: '#7a8ed1',
    favoriteCrops: ['strawberry', 'peach', 'sunflower', 'trufflerose'],
    bio: 'Clever traveler tending her striped stall in Oakhaven Market Square with rare seeds and tea stories.',
    perkSummary: (h) =>
      `+${h * 4}% market sell prices${h >= 3 ? ' · Exotic contracts unlocked' : ' · Exotic contracts at ♥3'}`,
  },
  kiki: {
    id: 'kiki',
    name: 'Kiki',
    title: 'The Forager',
    color: '#b0425c',
    nameplateBg: '#fdecef',
    borderColor: '#de7891',
    favoriteCrops: ['blueberry', 'melon', 'tomato', 'ambersquash'],
    bio: 'Spirited mushroom-beret explorer wandering the mossy trail to the Heart-Tree Pond.',
    perkSummary: (h) =>
      h >= 4
        ? 'Auto-waters dry beds & gifts compost/mystery seeds'
        : h >= 2
          ? 'Auto-waters dry beds · Gifts unlocked at ♥4'
          : 'Unlocks auto-watering helper at ♥2',
  },
};

export const VILLAGER_ORDER: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
