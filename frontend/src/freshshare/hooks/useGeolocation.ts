import { useEffect, useState } from "react";

interface GeolocationState {
  latitude: number | null;
  longitude: number | null;
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
}

const DEFAULT_LAT = Number(import.meta.env.VITE_MAP_DEFAULT_LAT ?? 20.5937);
const DEFAULT_LNG = Number(import.meta.env.VITE_MAP_DEFAULT_LNG ?? 78.9629);

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    status: "idle",
    error: null,
  });

  useEffect(() => {
    if (!navigator.geolocation) {
      setState({ latitude: DEFAULT_LAT, longitude: DEFAULT_LNG, status: "error", error: "Geolocation not supported." });
      return;
    }

    setState((prev) => ({ ...prev, status: "loading" }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          status: "success",
          error: null,
        });
      },
      (error) => {
        setState({
          latitude: DEFAULT_LAT,
          longitude: DEFAULT_LNG,
          status: "error",
          error: error.message,
        });
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  return state;
}
