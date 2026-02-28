export interface EBirdObservation {
  speciesCode: string;
  comName: string;
  sciName: string;
  locName: string;
  obsDt: string;
  howMany: number;
  lat: number;
  lng: number;
  obsValid: boolean;
  obsReviewed: boolean;
  subId: string;
}

export interface BirdSighting {
  speciesCode: string;
  comName: string;
  sciName: string;
  locName: string;
  obsDt: string;
  howMany: number;
  lat: number;
  lng: number;
  rarity: "common" | "notable";
  ageHours: number;
  opacity: number;
}

export interface BirdSightingFeature {
  type: "Feature";
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: BirdSighting;
}

export interface BirdSightingsGeoJSON {
  type: "FeatureCollection";
  features: BirdSightingFeature[];
}

export interface BirdInfo {
  summary: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  wikiUrl: string;
  description: string;
}

export interface BirdAudio {
  audioUrl: string;
  recordist: string;
  licenseUrl: string;
  duration: string;
  type: string;
}

export interface BirdAudioEmpty {
  audioUrl: null;
}

export interface XenoCantoRecording {
  id: string;
  gen: string;
  sp: string;
  en: string;
  rec: string;
  cnt: string;
  loc: string;
  lat: string;
  lng: string;
  type: string;
  q: string;
  length: string;
  file: string;
  lic: string;
  sono: { small: string; med: string; large: string; full: string };
}

export interface XenoCantoResponse {
  numRecordings: string;
  numSpecies: string;
  page: number;
  numPages: number;
  recordings: XenoCantoRecording[];
}

export interface WikipediaSummary {
  title: string;
  extract: string;
  extract_html: string;
  description: string;
  thumbnail?: { source: string; width: number; height: number };
  originalimage?: { source: string; width: number; height: number };
  content_urls: {
    desktop: { page: string };
    mobile: { page: string };
  };
}
