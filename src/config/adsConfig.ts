export type AdProvider = 'none' | 'monetag' | 'adsense';

export type AdSlotName =
  | 'homeTop'
  | 'categoryTop'
  | 'toolTop'
  | 'toolBottom'
  | 'railLeft'
  | 'railRight';

export interface AdsConfig {
  provider: AdProvider;
  // Set true locally to visualize reserved ad spaces without loading live ads
  showPlaceholders: boolean;
  monetagZoneId: string;
  monetagScriptUrl: string;
  adsensePublisherId: string;
  adsenseSlots: Partial<Record<AdSlotName, string>>;
}

export const adsConfig: AdsConfig = {
  provider: 'none',
  showPlaceholders: false,
  monetagZoneId: '',
  monetagScriptUrl: '',
  adsensePublisherId: 'ca-pub-8833004324469113',
  adsenseSlots: {}
};
