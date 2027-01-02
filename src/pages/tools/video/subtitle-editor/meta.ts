import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('video', {
  i18n: {
    name: 'video:subtitleEditor.title',
    description: 'video:subtitleEditor.description',
    shortDescription: 'video:subtitleEditor.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'subtitle-editor',
  icon: 'mdi:subtitles-outline',
  keywords: [
    'Subtitle Editor',
    'SRT',
    'WebVTT',
    'VTT',
    'sync subtitles',
    'shift timestamps',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
