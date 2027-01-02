import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('string', {
  i18n: {
    name: 'string:indianTransliterator.title',
    description: 'string:indianTransliterator.description',
    shortDescription: 'string:indianTransliterator.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'indian-transliterator',
  icon: 'mdi:translate',
  keywords: ['Indian Transliterator', 'hinglish', 'hindi', 'roman', 'indic'],
  component: lazy(() => import('../../../../voice/Voice'))
});
