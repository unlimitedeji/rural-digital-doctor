import { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Tap } from '@/components/Tap';
import { Button, Loading, Message } from '@/components/ui';
import { useProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@/lib/useQuery';
import { colors, fonts, icon, radius, space, tabular } from '@/lib/theme';

type Hub = { id: string; name: string; address: string | null; town: string | null; state: string | null; phone: string | null; lat: number | null; lng: number | null; opening_hours: string | null };

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/**
 * Find the nearest LanDu health hub. With location allowed, hubs are sorted by distance (the
 * location stays on the phone and is never sent to LanDu). Without it, hubs in your state come first.
 */
export default function FindHub() {
  const { profile } = useProfile();
  const { data, error, loading, reload } = useQuery(() => supabase.rpc('public_health_hubs'), [], { onFocus: false });
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    Location.getForegroundPermissionsAsync().then(async (p) => {
      if (p.granted) {
        const pos = await Location.getLastKnownPositionAsync();
        if (pos) setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      }
    });
  }, []);

  async function useMyLocation() {
    setAsked(true);
    const p = await Location.requestForegroundPermissionsAsync();
    if (!p.granted) return;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  }

  const hubs = useMemo(() => {
    const list = ((data ?? []) as Hub[]).map((h) => ({ ...h, distance: here && h.lat != null && h.lng != null ? km(here, { lat: h.lat, lng: h.lng }) : null }));
    const myState = (profile?.state ?? '').toLowerCase();
    return list.sort((a, b) => {
      if (a.distance != null && b.distance != null) return a.distance - b.distance;
      if (a.distance != null) return -1;
      if (b.distance != null) return 1;
      const sa = (a.state ?? '').toLowerCase() === myState ? 0 : 1;
      const sb = (b.state ?? '').toLowerCase() === myState ? 0 : 1;
      return sa - sb || (a.state ?? '').localeCompare(b.state ?? '');
    });
  }, [data, here, profile?.state]);

  if (loading && !data) return <Loading />;
  if (error) return <Message title="Couldn't load hubs" text={error} onAction={reload} />;

  const openMap = (h: Hub) => {
    const label = encodeURIComponent(h.name);
    const url = h.lat != null && h.lng != null
      ? Platform.OS === 'ios' ? `maps:0,0?q=${label}@${h.lat},${h.lng}` : `geo:${h.lat},${h.lng}?q=${h.lat},${h.lng}(${label})`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([h.name, h.address, h.town, h.state].filter(Boolean).join(', '))}`;
    Linking.openURL(url);
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={hubs}
      keyExtractor={(h) => h.id}
      ListHeaderComponent={
        <View style={{ gap: space.md }}>
          <Text style={styles.lead}>
            At a health hub, a trained worker helps you see a doctor by video, checks your blood pressure and other vital signs, and takes cash. You don't need a phone.
          </Text>
          {!here ? (
            <Button label={asked ? 'Location is off: allow it in Settings' : 'Use my location to sort by distance'} variant="outline" onPress={useMyLocation} />
          ) : (
            <Text style={styles.hint}>Sorted by distance from you. Your location stays on this phone.</Text>
          )}
        </View>
      }
      ListEmptyComponent={<Text style={[styles.hint, { textAlign: 'center', marginTop: space.xl }]}>No health hubs are open yet. Check back soon.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.icon}>
              <Ionicons name="storefront" size={icon.md} color={colors.brand} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.hint}>{[item.address, item.town, item.state].filter(Boolean).join(', ') || 'Address coming soon'}</Text>
              {item.opening_hours ? <Text style={styles.hint}>Open {item.opening_hours}</Text> : null}
            </View>
            {item.distance != null ? <Text style={styles.distance}>{item.distance < 10 ? item.distance.toFixed(1) : Math.round(item.distance)} km</Text> : null}
          </View>
          <View style={styles.actions}>
            <Tap feedback="dim" onPress={() => openMap(item)} style={styles.action} accessibilityLabel={`Directions to ${item.name}`}>
              <Ionicons name="navigate" size={icon.sm} color={colors.brand} />
              <Text style={styles.actionText}>Directions</Text>
            </Tap>
            {item.phone ? (
              <Tap feedback="dim" onPress={() => Linking.openURL(`tel:${item.phone}`)} style={styles.action} accessibilityLabel={`Call ${item.name}`}>
                <Ionicons name="call" size={icon.sm} color={colors.brand} />
                <Text style={styles.actionText}>Call</Text>
              </Tap>
            ) : null}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { padding: space.lg, gap: space.md, paddingBottom: 48 },
  lead: { fontSize: 15, fontFamily: fonts.body, color: colors.ink, lineHeight: 22 },
  hint: { fontSize: 13, fontFamily: fonts.body, color: colors.muted, lineHeight: 19 },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: space.md, gap: space.md },
  cardTop: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandTint, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontFamily: fonts.bold, color: colors.ink },
  distance: { fontSize: 15, fontFamily: fonts.bold, color: colors.brand, ...tabular },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.brandTint },
  actionText: { fontSize: 14, fontFamily: fonts.semibold, color: colors.brand },
});
