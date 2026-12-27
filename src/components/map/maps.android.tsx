import {
  createContext,
  use,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { colors, fontSize, spacing } from '@/theme';

import { webMapPage } from './webMapPage';

// Android haritası. react-native-maps ile aynı adları ve özellikleri sunar (yalnızca kullandıklarımızı);
// böylece ekranlar hangi haritanın çizildiğini bilmek zorunda kalmaz.
// Harita bir WebView içinde çalışır: buradan komut gönderilir (send), oradan haber gelir (handleMessage).

export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};
type LatLng = { latitude: number; longitude: number };
type CoordinateEvent = { nativeEvent: { coordinate: LatLng; action?: string } };

/** Pinin görünüşü: fotoğraflı balon, numaralı durak ya da düz pin. */
// uri null ise kilit simgesi, boşsa ('') yalnızca balon çizilir.
export type MarkerLook =
  | { kind: 'photo'; uri: string | null; count?: number }
  | { kind: 'number'; number: number }
  | { kind: 'pin' };

type MarkerProps = {
  identifier?: string;
  coordinate: LatLng;
  look?: MarkerLook;
  draggable?: boolean;
  onPress?: () => void;
  onDragEnd?: (event: CoordinateEvent) => void;
  pinColor?: string;
};

type Registry = {
  setMarker: (id: string, marker: MarkerProps | null) => void;
  setLine: (points: LatLng[]) => void;
};
const RegistryContext = createContext<Registry | null>(null);

type MapHandle = {
  animateToRegion: (region: Region, duration?: number) => void;
  fitToCoordinates: (points: LatLng[], options?: { edgePadding?: Padding }) => void;
  takeSnapshot: () => Promise<string>;
};
type Padding = { top: number; right: number; bottom: number; left: number };

type MapProps = {
  ref?: Ref<MapHandle>;
  style?: StyleProp<ViewStyle>;
  initialRegion?: Region;
  scrollEnabled?: boolean;
  onMapReady?: () => void;
  onMapLoaded?: () => void;
  onRegionChangeComplete?: (region: Region) => void;
  onPress?: (event: CoordinateEvent) => void;
  children?: ReactNode;
};

const TURKEY: Region = { latitude: 39, longitude: 35, latitudeDelta: 12, longitudeDelta: 20 };

const boxOf = (r: Region) => ({
  west: Math.max(-180, r.longitude - r.longitudeDelta / 2),
  east: Math.min(180, r.longitude + r.longitudeDelta / 2),
  south: Math.max(-85, r.latitude - r.latitudeDelta / 2),
  north: Math.min(85, r.latitude + r.latitudeDelta / 2),
});

export default function MapView(props: MapProps) {
  const { ref, style, initialRegion, scrollEnabled = true, children } = props;
  const webRef = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const markers = useRef(new Map<string, MarkerProps>());
  const line = useRef<LatLng[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const snapshots = useRef<{ resolve: (image: string) => void; reject: (e: Error) => void }[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Sayfa bir kez hazırlanır; sonraki değişiklikler komutla gider, harita baştan yüklenmez
  const [html] = useState(() =>
    webMapPage({
      box: boxOf(initialRegion ?? TURKEY),
      interactive: scrollEnabled,
      color: colors.primary,
    }),
  );

  function send(command: { type: string; [key: string]: unknown }) {
    if (ready.current) webRef.current?.injectJavaScript(`window.run(${JSON.stringify(command)}); true;`);
  }

  function flush() {
    const list = [...markers.current].map(([id, m]) => ({
      id,
      latitude: m.coordinate.latitude,
      longitude: m.coordinate.longitude,
      draggable: !!m.draggable,
      look: m.look ?? { kind: 'pin' },
    }));
    send({ type: 'markers', list });
    send({ type: 'line', points: line.current.map((p) => [p.longitude, p.latitude]) });
  }

  // Bir çizimde onlarca pin değişebilir; hepsini tek mesajda gönder
  function flushSoon() {
    clearTimeout(flushTimer.current);
    flushTimer.current = setTimeout(flush, 0);
  }

  const latest = useRef({ flushSoon });
  useEffect(() => {
    latest.current = { flushSoon };
  });
  useEffect(() => () => clearTimeout(flushTimer.current), []);

  const registry = useMemo<Registry>(
    () => ({
      setMarker(id, marker) {
        if (marker) markers.current.set(id, marker);
        else markers.current.delete(id);
        latest.current.flushSoon();
      },
      setLine(points) {
        line.current = points;
        latest.current.flushSoon();
      },
    }),
    [],
  );

  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration = 500) =>
      send({ type: 'fit', box: boxOf(region), padding: 0, duration }),
    fitToCoordinates(points, options) {
      const lats = points.map((p) => p.latitude);
      const lngs = points.map((p) => p.longitude);
      const box = {
        west: Math.min(...lngs),
        east: Math.max(...lngs),
        south: Math.min(...lats),
        north: Math.max(...lats),
      };
      send({ type: 'fit', box, padding: options?.edgePadding ?? 0, duration: 500 });
    },
    takeSnapshot: () =>
      new Promise((resolve, reject) => {
        snapshots.current.push({ resolve, reject });
        send({ type: 'snapshot' });
      }),
  }));

  function handleMessage(event: WebViewMessageEvent) {
    const message = JSON.parse(event.nativeEvent.data);
    switch (message.type) {
      case 'ready':
        ready.current = true;
        flush();
        props.onMapReady?.();
        break;
      case 'loaded':
        props.onMapLoaded?.();
        break;
      case 'failed':
        console.warn('[harita]', message.reason);
        setFailed(true);
        break;
      case 'region':
        props.onRegionChangeComplete?.(message.region);
        break;
      case 'press':
        props.onPress?.({
          nativeEvent: { coordinate: { latitude: message.latitude, longitude: message.longitude } },
        });
        break;
      case 'markerPress':
        markers.current.get(message.id)?.onPress?.();
        break;
      case 'dragEnd':
        markers.current.get(message.id)?.onDragEnd?.({
          nativeEvent: { coordinate: { latitude: message.latitude, longitude: message.longitude } },
        });
        break;
      case 'snapshot':
        for (const { resolve, reject } of snapshots.current.splice(0)) {
          if (message.image) resolve(message.image);
          else reject(new Error(message.error));
        }
        break;
    }
  }

  function retry() {
    ready.current = false;
    setFailed(false);
    setAttempt((n) => n + 1);
  }

  return (
    <RegistryContext value={registry}>
      <View style={[styles.wrap, style]} pointerEvents={scrollEnabled || failed ? 'auto' : 'none'}>
        <WebView<object>
          key={attempt}
          ref={webRef}
          source={{ html, baseUrl: 'file:///android_asset/' }}
          originWhitelist={['*']}
          allowFileAccess // pinlerdeki fotoğraflar telefonun kendi klasöründen okunur
          onMessage={handleMessage}
          onShouldStartLoadWithRequest={({ url }) => {
            if (!url.startsWith('http')) return true;
            void Linking.openURL(url); // kaynak yazısındaki bağlantılar tarayıcıda açılsın
            return false;
          }}
          onRenderProcessGone={retry}
          setSupportMultipleWindows={false}
          overScrollMode="never"
          nestedScrollEnabled
          style={styles.web}
        />
        {failed && (
          <Pressable accessibilityRole="button" onPress={retry} style={styles.failed}>
            <Text style={styles.failedText}>
              Harita yüklenemedi. İnternetini kontrol edip tekrar denemek için dokun.
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </RegistryContext>
  );
}

let nextId = 0;

/** Ekrana bir şey çizmez; pini haritaya bildirir. */
export function Marker(props: MarkerProps) {
  const registry = use(RegistryContext);
  const [fallbackId] = useState(() => `marker-${nextId++}`);
  const id = props.identifier ?? fallbackId;

  useEffect(() => {
    registry?.setMarker(id, props);
  });
  useEffect(() => () => registry?.setMarker(id, null), [registry, id]);
  return null;
}

/** Rota çizgisi. Harita başına bir tane. */
export function Polyline({ coordinates }: { coordinates: LatLng[] }) {
  const registry = use(RegistryContext);
  useEffect(() => {
    registry?.setLine(coordinates);
  }, [registry, coordinates]);
  useEffect(() => () => registry?.setLine([]), [registry]);
  return null;
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: '#EFEAE2' },
  web: { flex: 1, backgroundColor: 'transparent' },
  failed: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  failedText: { textAlign: 'center', fontSize: fontSize.body, lineHeight: 22, color: colors.textMuted },
});
