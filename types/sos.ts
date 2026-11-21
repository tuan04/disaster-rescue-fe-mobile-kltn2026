export interface UpdateSOSRequest {
  id: string;
  reporterPhone?: string;
  content?: string;
  status?: "SAFE";
}

export interface SOSRequestPayload {
  reporterPhone: string;
  content: string;
  latitude: number;
  longitude: number;
}

export interface SOSResponse {
  id: string;
  reporterPhone?: string;
  content?: string;
  latitude?: number;
  longitude?: number;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SOSFormValues {
  reporterPhone: string;
  content: string;
  latitude: number;
  longitude: number;
  locationAddress?: string;
}

export interface GoongPrediction {
  place_id: string;
  description: string;
  structured_formatting?: {
    main_text?: string;
    secondary_text?: string;
  };
  plus_code?: {
    compound_code?: string;
    global_code?: string;
  };
  compound?: {
    commune?: string;
    district?: string;
    province?: string;
  };
  has_children?: boolean;
  types?: string[];
  deprecated_description?: string;
}

export interface GoongGeocodeLocation {
  lat: number;
  lng: number;
}

export interface GoongGeocodeResult {
  place_id: string;
  formatted_address: string;
  geometry: {
    location: GoongGeocodeLocation;
    boundary?: any;
  };
  plus_code?: {
    compound_code?: string;
    global_code?: string;
  };
  compound?: {
    commune?: string;
    district?: string;
    province?: string;
  };
  name?: string;
  address?: string;
  types?: string[];
}
