import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('audio', {
  i18n: {
    name: 'audio:speechToText.title',
    description: 'audio:speechToText.description',
    shortDescription: 'audio:speechToText.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'speech-to-text',
  icon: 'mdi:microphone-outline',
  keywords: [
    'Speech to Text',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
