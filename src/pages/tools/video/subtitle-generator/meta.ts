import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('video', {
  i18n: {
    name: 'video:subtitleGenerator.title',
    description: 'video:subtitleGenerator.description',
    shortDescription: 'video:subtitleGenerator.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'subtitle-generator',
  icon: 'mdi:closed-caption-outline',
  keywords: [
    'Subtitle Generator',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
