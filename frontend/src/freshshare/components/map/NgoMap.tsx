import { useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";

import { formatDistance } from "@/lib/utils";
import type { NgoMatch } from "@/types";

// Leaflet's default marker icons reference image paths that don't resolve
// under Vite's bundling; rebuild them from the package's own asset URLs.
const defaultIcon = L.icon({
  iconUrl: new URL("leaflet/dist/images/marker-icon.png", import.meta.url).href,
  iconRetinaUrl: new URL("leaflet/dist/images/marker-icon-2x.png", import.meta.url).href,
  shadowUrl: new URL("leaflet/dist/images/marker-shadow.png", import.meta.url).href,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const originIcon = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#16a34a;border:3px solid white;box-shadow:0 0 0 2px #16a34a;"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

interface NgoMapProps {
  originLat: number;
  originLng: number;
  matches: NgoMatch[];
  selectedNgoId?: string;
  onSelectNgo?: (ngoId: string) => void;
}

export function NgoMap({ originLat, originLng, matches, selectedNgoId, onSelectNgo }: NgoMapProps) {
  const center = useMemo<[number, number]>(() => [originLat, originLng], [originLat, originLng]);

  return (
    <div className="h-96 w-full overflow-hidden rounded-lg">
      <MapContainer center={center} zoom={12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={center} icon={originIcon}>
          <Popup>Donation location</Popup>
        </Marker>
        {matches.map((match) => (
          <Marker
            key={match.ngo_id}
            position={[match.latitude, match.longitude]}
            icon={defaultIcon}
            eventHandlers={{ click: () => onSelectNgo?.(match.ngo_id) }}
            opacity={selectedNgoId && selectedNgoId !== match.ngo_id ? 0.6 : 1}
          >
            <Popup>
              <p className="font-medium">{match.organization_name}</p>
              <p className="text-xs text-gray-500">{formatDistance(match.distance_km)} away</p>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
