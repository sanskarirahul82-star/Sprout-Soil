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
    bio: 'Gentle herbalist cataloging every cross-pollinated bloom in Cloverhollow.',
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
    bio: 'Warm-hearted builder who repairs cottages, sprinklers, and dream greenhouses.',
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
    bio: 'Clever traveler with a sunlit awning, keen nose for rare crops, and tea stories.',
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
    bio: 'Spirited mushroom-beret explorer who whispers to rain clouds and fireflies.',
    perkSummary: (h) =>
      h >= 4
        ? 'Auto-waters dry beds & gifts compost/mystery seeds'
        : h >= 2
          ? 'Auto-waters dry beds · Gifts unlocked at ♥4'
          : 'Unlocks auto-watering helper at ♥2',
  },
};

export const VILLAGER_ORDER: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
