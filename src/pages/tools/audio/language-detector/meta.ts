import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('audio', {
  i18n: {
    name: 'audio:languageDetector.title',
    description: 'audio:languageDetector.description',
    shortDescription: 'audio:languageDetector.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'language-detector',
  icon: 'mdi:translate',
  keywords: [
    'Audio Language Detector',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
