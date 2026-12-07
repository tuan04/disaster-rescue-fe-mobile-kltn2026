import { store, type AppDispatch } from "@/store";
import { setHeading, setIsRealLocation, setLoading, setLocation, setPermissionState } from "@/store/locationSlice";
import * as Location from "expo-location";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useDispatch } from "react-redux";

let refreshLocation: (() => Promise<boolean>) | null = null;

export async function triggerLocationRefresh(): Promise<boolean> {
  return refreshLocation ? refreshLocation() : false;
}

export function useForegroundLocationWatcher() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    let disposed = false;
    let generation = 0;
    let lastHeading = 0;
    let lastHeadingTime = 0;
    let position: Location.LocationSubscription | undefined;
    let heading: Location.LocationSubscription | undefined;
    let pending: Promise<boolean> | undefined;
    let cancelFix: (() => void) | undefined;

    function stopWatching() {
      generation++;
      pending = undefined;
      cancelFix?.();
      cancelFix = undefined;
      position?.remove();
      heading?.remove();
      position = undefined;
      heading = undefined;
    }

    async function acquire(id: number): Promise<boolean> {
      const current = () => !disposed && generation === id;
      const publish = (loc: Location.LocationObject) => {
        if (!current()) return;
        const { latitude, longitude, speed } = loc.coords;
        dispatch(setLocation({ coords: { latitude, longitude }, speed: Math.round(Math.max(0, speed ?? 0) * 3.6) }));
      };
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (!current()) return false;
        if (!enabled) {
          stopWatching();
          dispatch(setIsRealLocation(false));
          return false;
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!current()) return false;
        const granted = status === "granted";
        dispatch(setPermissionState({ hasPermission: granted, permissionDenied: !granted }));
        if (!granted) {
          stopWatching();
          dispatch(setIsRealLocation(false));
          return false;
        }

        const cached = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
        if (!current()) return false;
        if (cached) publish(cached);

        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<null>((resolve) => {
          cancelFix = () => resolve(null);
          timer = setTimeout(cancelFix, 8000);
        });
        const fix = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), timeout,
        ]).catch(() => null).finally(() => {
          clearTimeout(timer);
          if (current()) cancelFix = undefined;
        });
        if (!current()) return false;
        if (fix) publish(fix);

        if (!position) {
          const sub = await Location.watchPositionAsync(
            { accuracy: Location.Accuracy.High, timeInterval: 2500, distanceInterval: 3 },
            publish,
          ).catch(() => undefined);
          if (!current()) {
            sub?.remove();
            return false;
          }
          position = sub;
        }
        if (!heading) {
          const sub = await Location.watchHeadingAsync(({ trueHeading, magHeading }) => {
            if (!current()) return;
            const rawHeading = trueHeading >= 0 ? trueHeading : magHeading;
            if (!Number.isFinite(rawHeading) || rawHeading < 0) return;
            const angle = ((Math.round(rawHeading) % 360) + 360) % 360;
            const now = Date.now();
            const angularDiff = Math.abs(((angle - lastHeading + 540) % 360) - 180);
            if (angularDiff >= 5 && now - lastHeadingTime >= 250) {
              lastHeading = angle;
              lastHeadingTime = now;
              dispatch(setHeading(angle));
            }
          }).catch(() => undefined);
          if (!current()) {
            sub?.remove();
            return false;
          }
          heading = sub;
        }
        return Boolean(fix || cached);
      } catch {
        return false;
      }
    }

    function refresh(): Promise<boolean> {
      if (pending) return pending;
      const id = generation;
      pending = acquire(id).finally(() => {
        if (id === generation) pending = undefined;
      });
      return pending;
    }

    refreshLocation = refresh;
    dispatch(setLoading(true));
    void refresh().finally(() => { if (!disposed) dispatch(setLoading(false)); });
    const appState = AppState.addEventListener("change", async (state) => {
      if (state !== "active") return;
      const id = generation;
      const [enabled, perm] = await Promise.all([
        Location.hasServicesEnabledAsync(), Location.getForegroundPermissionsAsync(),
      ]);
      if (disposed || id !== generation) return;
      const granted = perm.status === "granted";
      if (!enabled || !granted) {
        stopWatching();
        dispatch(setPermissionState({ hasPermission: granted, permissionDenied: !granted }));
        dispatch(setIsRealLocation(false));
      } else if (!position || !store.getState().location.isRealLocation) {
        void refresh();
      }
    });
    return () => {
      disposed = true;
      appState.remove();
      refreshLocation = null;
      stopWatching();
    };
  }, [dispatch]);
}
